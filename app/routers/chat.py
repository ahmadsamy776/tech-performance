"""
Chat Router
Handles AI Assistant conversations, widget queries, and conversation logs.
"""

from typing import Optional
from pydantic import BaseModel, Field
from fastapi import APIRouter, HTTPException, status, Request, Depends

from app.core.security import enforce_rate_limit, get_optional_user
from app.services.ai_agent import generate_ai_reply
from app.db.database import get_db_connection

router = APIRouter(prefix="/api/chat", tags=["Chat"])


class ChatRequest(BaseModel):
    tenant_id: str = Field(..., description="Unique ID of merchant tenant")
    message: str = Field(..., min_length=1, max_length=1000, description="Customer inquiry")


class ChatResponse(BaseModel):
    reply: str
    tenant_id: str


@router.post("", response_model=ChatResponse)
def handle_chat(req: ChatRequest, request: Request):
    """
    Public and Widget endpoint: processes customer inquiries and returns AI replies.
    Protected by rate limiter against abuse.
    """
    enforce_rate_limit(request, max_requests=40, window_seconds=60)

    clean_message = req.message.strip()
    if not clean_message:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Message cannot be empty"
        )

    reply = generate_ai_reply(tenant_id=req.tenant_id, message=clean_message)
    return {
        "reply": reply,
        "tenant_id": req.tenant_id
    }


@router.get("/history")
def get_chat_history(
    tenant_id: Optional[str] = None,
    limit: int = 50,
    current_user: Optional[dict] = Depends(get_optional_user)
):
    """
    Returns recent conversation logs for a tenant.
    """
    resolved_tenant = tenant_id
    if not resolved_tenant and current_user:
        resolved_tenant = current_user.get("tenant_id")
    if not resolved_tenant:
        resolved_tenant = "demo-tenant"

    with get_db_connection() as conn:
        cursor = conn.cursor()
        cursor.execute(
            "SELECT id, sender, message, detected_intent, created_at FROM chat_logs WHERE tenant_id = ? ORDER BY id DESC LIMIT ?",
            (resolved_tenant, limit)
        )
        logs = [dict(r) for r in cursor.fetchall()]

    return {
        "status": "success",
        "tenant_id": resolved_tenant,
        "count": len(logs),
        "history": logs
    }
