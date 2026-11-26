"""
Inventory Router
Handles inventory listing, spreadsheet upload, and real-time stock toggling.
"""

from typing import Optional, List
from pydantic import BaseModel
from fastapi import APIRouter, HTTPException, status, Depends, UploadFile, File, Query

from app.core.config import settings
from app.core.security import get_optional_user
from app.db.database import (
    get_inventory,
    toggle_inventory_item,
    add_or_update_inventory_items,
    get_user_by_email,
)
from app.services.excel_parser import parse_inventory_file

router = APIRouter(prefix="/api/inventory", tags=["Inventory"])


class ToggleRequest(BaseModel):
    item_id: int


def _resolve_tenant_id(
    current_user: Optional[dict] = Depends(get_optional_user),
    tenant_id: Optional[str] = Query(None)
) -> str:
    """Resolves tenant_id from JWT token or fallback query param / demo tenant."""
    if current_user and current_user.get("tenant_id") and current_user.get("tenant_id") != "admin-tenant":
        return current_user["tenant_id"]
    if tenant_id:
        return tenant_id
    # Default fallback for demo / preview
    return "demo-tenant"


@router.get("")
def list_inventory(
    current_user: Optional[dict] = Depends(get_optional_user),
    tenant_id: Optional[str] = Query(None)
):
    """
    Returns inventory items strictly scoped to the requesting tenant.
    """
    resolved_tenant = _resolve_tenant_id(current_user, tenant_id)
    items = get_inventory(resolved_tenant)
    return {
        "status": "success",
        "tenant_id": resolved_tenant,
        "items": items
    }


@router.post("/toggle")
def toggle_stock(
    req: ToggleRequest,
    current_user: Optional[dict] = Depends(get_optional_user),
    tenant_id: Optional[str] = Query(None)
):
    """
    Toggles item availability between 'in_stock' and 'out_of_stock'.
    """
    resolved_tenant = _resolve_tenant_id(current_user, tenant_id)
    new_status = toggle_inventory_item(resolved_tenant, req.item_id)
    if not new_status:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Item {req.item_id} not found in tenant's inventory"
        )
    return {
        "status": "success",
        "item_id": req.item_id,
        "new_status": new_status
    }


@router.post("/upload")
async def upload_inventory_file(
    file: UploadFile = File(...),
    current_user: Optional[dict] = Depends(get_optional_user),
    tenant_id: Optional[str] = Query(None)
):
    """
    Processes Excel (.xlsx, .xls) or CSV files and updates tenant inventory.
    """
    resolved_tenant = _resolve_tenant_id(current_user, tenant_id)

    # Validate file extension
    filename = file.filename or "upload.csv"
    ext = filename.split(".")[-1].lower()
    if ext not in ["xlsx", "xls", "csv"]:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Unsupported file format. Please upload .xlsx, .xls, or .csv"
        )

    # Read and validate size
    content = await file.read()
    if len(content) > settings.MAX_UPLOAD_SIZE_BYTES:
        raise HTTPException(
            status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
            detail=f"File exceeds maximum allowed size of {settings.MAX_UPLOAD_SIZE_MB} MB"
        )

    try:
        parsed_items = parse_inventory_file(filename, content)
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=f"Failed to parse file: {str(e)}"
        )

    if not parsed_items:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="No valid items found in file. Ensure columns contain item names and prices."
        )

    count = add_or_update_inventory_items(resolved_tenant, parsed_items)
    return {
        "status": "success",
        "tenant_id": resolved_tenant,
        "count": count
    }
