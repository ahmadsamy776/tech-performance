"""
Onboarding Router
Handles tenant creation, sector configuration, and starter inventory population.
"""

import re
from typing import Optional, Dict, Any, List
from pydantic import BaseModel, Field
from fastapi import APIRouter, HTTPException, status, Depends

from app.core.security import get_optional_user
from app.db.database import (
    create_or_update_tenant,
    add_or_update_inventory_items,
    update_user_tenant,
    get_user_by_email,
)

router = APIRouter(prefix="/api/onboarding", tags=["Onboarding"])


STARTER_CATALOGS = {
    "pharmacy": [
        {"name": "Panadol Extra", "price": 45.0, "stock_status": "out_of_stock", "substitute": "Adol 500mg", "category": "Pain Relief"},
        {"name": "Adol 500mg", "price": 25.0, "stock_status": "in_stock", "substitute": "", "category": "Pain Relief"},
        {"name": "Congestal Tablets", "price": 35.0, "stock_status": "in_stock", "substitute": "", "category": "Cold & Flu"},
        {"name": "Cataflam 50mg", "price": 52.0, "stock_status": "in_stock", "substitute": "", "category": "Anti-inflammatory"},
        {"name": "Augmentin 1g", "price": 110.0, "stock_status": "out_of_stock", "substitute": "Curam 1g", "category": "Antibiotic"},
        {"name": "Curam 1g", "price": 95.0, "stock_status": "in_stock", "substitute": "", "category": "Antibiotic"},
    ],
    "restaurant": [
        {"name": "Double Smash Cheeseburger", "price": 140.0, "stock_status": "in_stock", "category": "Burgers"},
        {"name": "Crispy Chicken Ranch", "price": 130.0, "stock_status": "in_stock", "category": "Burgers"},
        {"name": "French Fries Large", "price": 45.0, "stock_status": "in_stock", "category": "Sides"},
        {"name": "Mozzarella Sticks", "price": 65.0, "stock_status": "in_stock", "category": "Appetizers"},
        {"name": "Pepsi Can", "price": 20.0, "stock_status": "in_stock", "category": "Drinks"},
    ],
    "gaming": [
        {"name": "PlayStation Network $20 USA Card", "price": 1050.0, "stock_status": "in_stock", "extra": "Instant Code via InstaPay", "category": "Digital Cards"},
        {"name": "PlayStation Network $50 USA Card", "price": 2550.0, "stock_status": "in_stock", "extra": "Instant Code via InstaPay", "category": "Digital Cards"},
        {"name": "Steam Wallet $10 Global Card", "price": 520.0, "stock_status": "in_stock", "extra": "Global Key", "category": "Digital Cards"},
        {"name": "Xbox Game Pass Ultimate 1 Month", "price": 450.0, "stock_status": "in_stock", "extra": "Digital Code", "category": "Subscriptions"},
        {"name": "Razer DeathAdder Essential Mouse", "price": 890.0, "stock_status": "out_of_stock", "substitute": "Logitech G102 Lightsync", "category": "Hardware"},
        {"name": "Logitech G102 Lightsync", "price": 920.0, "stock_status": "in_stock", "extra": "Gaming Mouse", "category": "Hardware"},
    ],
    "retail": [
        {"name": "Wireless Bluetooth Earbuds", "price": 450.0, "stock_status": "in_stock", "category": "Electronics"},
        {"name": "Fast Charger 30W Type-C", "price": 280.0, "stock_status": "in_stock", "category": "Accessories"},
        {"name": "Heavy Duty Phone Case", "price": 150.0, "stock_status": "in_stock", "category": "Accessories"},
    ]
}


class SetupRequest(BaseModel):
    business_name: str = Field(..., min_length=2)
    category: str = Field(..., pattern="^(pharmacy|restaurant|gaming|retail|other)$")
    system_type: str
    bundle: Optional[str] = "growth"
    data_source: Optional[Dict[str, Any]] = None


def _slugify(text: str) -> str:
    cleaned = re.sub(r"[^\w\s-]", "", text.strip().lower())
    return re.sub(r"[-\s]+", "-", cleaned) or "tenant"


@router.post("/setup")
def setup_onboarding(
    req: SetupRequest,
    current_user: Optional[dict] = Depends(get_optional_user)
):
    """
    Creates/updates tenant business settings and seeds starter data.
    """
    # Create tenant_id based on user or business name
    if current_user and current_user.get("tenant_id") and current_user.get("tenant_id") != "admin-tenant":
        tenant_id = current_user["tenant_id"]
    else:
        slug = _slugify(req.business_name)
        tenant_id = f"tenant-{slug}"

    tenant = create_or_update_tenant(
        tenant_id=tenant_id,
        name=req.business_name.strip(),
        category=req.category,
        system_type=req.system_type,
        bundle=req.bundle or "growth",
        system_config=req.data_source
    )

    # Link tenant to authenticated user
    if current_user and current_user.get("sub"):
        try:
            update_user_tenant(current_user["sub"], tenant_id)
        except Exception:
            pass

    # If manual items were passed in data_source, populate them
    items_to_seed = []
    if req.data_source and "items" in req.data_source and isinstance(req.data_source["items"], list):
        items_to_seed = req.data_source["items"]
    elif req.category in STARTER_CATALOGS:
        # Seed realistic sector-tailored starter catalog
        items_to_seed = STARTER_CATALOGS[req.category]

    if items_to_seed:
        add_or_update_inventory_items(tenant_id, items_to_seed)

    return {
        "status": "success",
        "tenant_id": tenant_id,
        "business_name": req.business_name,
        "category": req.category,
        "bundle": req.bundle
    }
