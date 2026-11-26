"""
Admin & Analytics Router
Serves Super Admin overview, tenant listings, captured orders, and sales analytics.
"""

from typing import Optional
from fastapi import APIRouter, HTTPException, status, Depends

from app.core.security import require_super_admin, get_current_user
from app.db.database import (
    get_admin_metrics,
    get_orders,
    get_db_connection,
    get_all_tenants,
)

router = APIRouter(prefix="/api/admin", tags=["Admin & Analytics"])


@router.get("/overview")
def admin_overview(user: dict = Depends(require_super_admin)):
    """
    Super Admin endpoint: returns platform tenants, message volumes, and estimated MRR.
    Strictly protected by require_super_admin.
    """
    metrics = get_admin_metrics()
    return metrics


@router.get("/orders")
def list_captured_orders(
    tenant_id: Optional[str] = None,
    user: dict = Depends(get_current_user)
):
    """
    Returns captured orders.
    Super Admins can see all orders; merchants see only their tenant orders.
    """
    if user.get("role") != "super_admin":
        tenant_id = user.get("tenant_id")
    
    orders = get_orders(tenant_id=tenant_id, limit=200)
    return {
        "status": "success",
        "count": len(orders),
        "orders": orders
    }


@router.get("/stats")
def sales_and_activity_stats(
    tenant_id: Optional[str] = None,
    user: dict = Depends(get_current_user)
):
    """
    Returns weekly and monthly sales, orders, and message statistics for dashboards.
    """
    is_admin = user.get("role") == "super_admin"
    resolved_tenant = None if is_admin and not tenant_id else (tenant_id or user.get("tenant_id"))

    with get_db_connection() as conn:
        cursor = conn.cursor()

        # Total Orders
        if resolved_tenant:
            cursor.execute("SELECT COUNT(*) as count, COALESCE(SUM(total_amount), 0) as total_revenue FROM orders WHERE tenant_id = ?", (resolved_tenant,))
        else:
            cursor.execute("SELECT COUNT(*) as count, COALESCE(SUM(total_amount), 0) as total_revenue FROM orders")
        order_stats = cursor.fetchone()

        # Messages this week and month
        if resolved_tenant:
            cursor.execute("SELECT COUNT(*) as count FROM chat_logs WHERE tenant_id = ?", (resolved_tenant,))
        else:
            cursor.execute("SELECT COUNT(*) as count FROM chat_logs")
        chat_stats = cursor.fetchone()

        # Top requested items or queries
        if resolved_tenant:
            cursor.execute("""
                SELECT message, COUNT(*) as freq FROM chat_logs
                WHERE tenant_id = ? AND sender = 'user'
                GROUP BY message ORDER BY freq DESC LIMIT 5
            """, (resolved_tenant,))
        else:
            cursor.execute("""
                SELECT message, COUNT(*) as freq FROM chat_logs
                WHERE sender = 'user'
                GROUP BY message ORDER BY freq DESC LIMIT 5
            """)
        top_queries = [dict(r) for r in cursor.fetchall()]

    return {
        "status": "success",
        "tenant_id": resolved_tenant or "all",
        "orders_count": order_stats["count"] if order_stats else 0,
        "total_revenue": order_stats["total_revenue"] if order_stats else 0.0,
        "total_messages": chat_stats["count"] if chat_stats else 0,
        "top_inquiries": top_queries
    }
