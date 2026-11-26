"""
Database Layer for tech.performance
Supports:
1. High-Performance Local SQLite with WAL mode, parameterized queries, and strict multi-tenant isolation.
2. Direct Visual Inspection via DB Browser for SQLite, VS Code SQLite extension, or Supabase dashboard.
3. Supabase REST sync / fallback when SUPABASE_URL and SUPABASE_KEY are provided.
"""

import sqlite3
import json
from datetime import datetime
from typing import List, Dict, Any, Optional
import requests

from app.core.config import settings
from app.core.security import hash_password, encrypt_sensitive_data, decrypt_sensitive_data


def _sync_supabase(table: str, data: Any):
    """Safely syncs data record to Supabase PostgREST endpoint if credentials are provided."""
    if not settings.SUPABASE_URL or not settings.SUPABASE_KEY:
        return
    try:
        clean_url = str(settings.SUPABASE_URL).rstrip("/")
        url = f"{clean_url}/rest/v1/{table}"
        headers = {
            "apikey": settings.SUPABASE_KEY,
            "Authorization": f"Bearer {settings.SUPABASE_KEY}",
            "Content-Type": "application/json",
            "Prefer": "resolution=merge-duplicates"
        }
        payload = data if isinstance(data, list) else [data]
        requests.post(url, headers=headers, json=payload, timeout=2.5)
    except Exception:
        pass


def get_db_connection() -> sqlite3.Connection:
    """Returns a SQLite connection with row_factory as Row and foreign keys enabled."""
    conn = sqlite3.connect(str(settings.SQLITE_DB_PATH), check_same_thread=False)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA journal_mode = WAL;")
    conn.execute("PRAGMA foreign_keys = ON;")
    return conn


def init_db():
    """Initializes tables and seeds default admin account."""
    with get_db_connection() as conn:
        cursor = conn.cursor()

        # 1. Users Table
        cursor.execute("""
            CREATE TABLE IF NOT EXISTS users (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                email TEXT UNIQUE NOT NULL,
                hashed_password TEXT NOT NULL,
                role TEXT NOT NULL DEFAULT 'client',
                tenant_id TEXT,
                created_at TEXT NOT NULL
            );
        """)

        # 2. Tenants Table
        cursor.execute("""
            CREATE TABLE IF NOT EXISTS tenants (
                id TEXT PRIMARY KEY,
                name TEXT NOT NULL,
                category TEXT NOT NULL,
                system_type TEXT NOT NULL,
                bundle TEXT,
                system_config TEXT,
                created_at TEXT NOT NULL
            );
        """)

        # 3. Inventory Table (Strictly isolated by tenant_id)
        cursor.execute("""
            CREATE TABLE IF NOT EXISTS inventory (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                tenant_id TEXT NOT NULL,
                name TEXT NOT NULL,
                price REAL,
                stock_status TEXT NOT NULL DEFAULT 'in_stock',
                category TEXT,
                substitute TEXT,
                extra TEXT,
                updated_at TEXT NOT NULL,
                UNIQUE(tenant_id, name)
            );
        """)

        # 4. Orders Table (Captured orders from chat & web)
        cursor.execute("""
            CREATE TABLE IF NOT EXISTS orders (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                tenant_id TEXT NOT NULL,
                customer_name TEXT,
                customer_phone TEXT NOT NULL,
                customer_address TEXT,
                items_summary TEXT NOT NULL,
                total_amount REAL DEFAULT 0.0,
                status TEXT NOT NULL DEFAULT 'pending',
                created_at TEXT NOT NULL
            );
        """)

        # 5. Chat Logs Table
        cursor.execute("""
            CREATE TABLE IF NOT EXISTS chat_logs (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                tenant_id TEXT NOT NULL,
                sender TEXT NOT NULL,
                message TEXT NOT NULL,
                detected_intent TEXT,
                created_at TEXT NOT NULL
            );
        """)

        conn.commit()

        # Seed default super admin if not exists
        default_admin = "admin@tech.performance"
        cursor.execute("SELECT id FROM users WHERE email = ?", (default_admin,))
        if not cursor.fetchone():
            default_pass = hash_password("Admin@123456")
            cursor.execute(
                "INSERT INTO users (email, hashed_password, role, tenant_id, created_at) VALUES (?, ?, ?, ?, ?)",
                (default_admin, default_pass, "super_admin", "admin-tenant", datetime.utcnow().isoformat())
            )
            conn.commit()


# ==============================================================================
# User Management
# ==============================================================================

def get_user_by_email(email: str) -> Optional[Dict[str, Any]]:
    clean_email = email.strip().lower()
    with get_db_connection() as conn:
        cursor = conn.cursor()
        cursor.execute("SELECT * FROM users WHERE email = ?", (clean_email,))
        row = cursor.fetchone()
        return dict(row) if row else None


def create_user(email: str, hashed_pass: str, role: str = "client", tenant_id: Optional[str] = None) -> Dict[str, Any]:
    clean_email = email.strip().lower()
    now = datetime.utcnow().isoformat()
    with get_db_connection() as conn:
        cursor = conn.cursor()
        cursor.execute(
            "INSERT INTO users (email, hashed_password, role, tenant_id, created_at) VALUES (?, ?, ?, ?, ?)",
            (clean_email, hashed_pass, role, tenant_id, now)
        )
        user_id = cursor.lastrowid
        conn.commit()
        _sync_supabase("users", {
            "email": clean_email,
            "hashed_password": hashed_pass,
            "role": role,
            "tenant_id": tenant_id,
            "created_at": now
        })
        return {
            "id": user_id,
            "email": clean_email,
            "role": role,
            "tenant_id": tenant_id,
            "created_at": now
        }


def update_user_tenant(email: str, tenant_id: str):
    with get_db_connection() as conn:
        cursor = conn.cursor()
        cursor.execute("UPDATE users SET tenant_id = ? WHERE email = ?", (tenant_id, email.strip().lower()))
        conn.commit()


# ==============================================================================
# Tenant Management
# ==============================================================================

def create_or_update_tenant(
    tenant_id: str,
    name: str,
    category: str,
    system_type: str,
    bundle: str = "",
    system_config: Optional[Dict[str, Any]] = None
) -> Dict[str, Any]:
    now = datetime.utcnow().isoformat()
    # Encrypt sensitive tokens inside config if present
    encrypted_config_str = "{}"
    if system_config:
        safe_copy = dict(system_config)
        if "token" in safe_copy:
            safe_copy["token"] = encrypt_sensitive_data(str(safe_copy["token"]))
        encrypted_config_str = json.dumps(safe_copy)

    with get_db_connection() as conn:
        cursor = conn.cursor()
        cursor.execute("""
            INSERT INTO tenants (id, name, category, system_type, bundle, system_config, created_at)
            VALUES (?, ?, ?, ?, ?, ?, ?)
            ON CONFLICT(id) DO UPDATE SET
                name = excluded.name,
                category = excluded.category,
                system_type = excluded.system_type,
                bundle = excluded.bundle,
                system_config = excluded.system_config;
        """, (tenant_id, name, category, system_type, bundle, encrypted_config_str, now))
        conn.commit()
        _sync_supabase("tenants", {
            "id": tenant_id,
            "name": name,
            "category": category,
            "system_type": system_type,
            "bundle": bundle,
            "system_config": encrypted_config_str,
            "created_at": now
        })
    return {
        "id": tenant_id,
        "name": name,
        "category": category,
        "system_type": system_type,
        "bundle": bundle,
        "created_at": now
    }


def get_tenant(tenant_id: str) -> Optional[Dict[str, Any]]:
    with get_db_connection() as conn:
        cursor = conn.cursor()
        cursor.execute("SELECT * FROM tenants WHERE id = ?", (tenant_id,))
        row = cursor.fetchone()
        if not row:
            return None
        t = dict(row)
        if t.get("system_config"):
            try:
                cfg = json.loads(t["system_config"])
                if "token" in cfg:
                    cfg["token"] = decrypt_sensitive_data(cfg["token"])
                t["system_config"] = cfg
            except Exception:
                t["system_config"] = {}
        return t


def get_all_tenants() -> List[Dict[str, Any]]:
    with get_db_connection() as conn:
        cursor = conn.cursor()
        cursor.execute("SELECT * FROM tenants ORDER BY created_at DESC")
        rows = cursor.fetchall()
        result = []
        for r in rows:
            t = dict(r)
            # Count messages for this tenant
            cursor.execute("SELECT COUNT(*) as msg_count FROM chat_logs WHERE tenant_id = ?", (t["id"],))
            msg_res = cursor.fetchone()
            t["messages"] = msg_res["msg_count"] if msg_res else 0
            t["total_messages"] = t["messages"]
            result.append(t)
        return result


# ==============================================================================
# Inventory Management (Strict Tenant Isolation)
# ==============================================================================

def get_inventory(tenant_id: str) -> List[Dict[str, Any]]:
    """Returns all inventory items belonging strictly to tenant_id."""
    with get_db_connection() as conn:
        cursor = conn.cursor()
        cursor.execute(
            "SELECT * FROM inventory WHERE tenant_id = ? ORDER BY id ASC",
            (tenant_id,)
        )
        return [dict(r) for r in cursor.fetchall()]


def toggle_inventory_item(tenant_id: str, item_id: int) -> Optional[str]:
    """Toggles stock status between in_stock and out_of_stock."""
    with get_db_connection() as conn:
        cursor = conn.cursor()
        cursor.execute(
            "SELECT stock_status FROM inventory WHERE tenant_id = ? AND id = ?",
            (tenant_id, item_id)
        )
        row = cursor.fetchone()
        if not row:
            return None
        current_status = row["stock_status"]
        new_status = "out_of_stock" if current_status == "in_stock" else "in_stock"
        cursor.execute(
            "UPDATE inventory SET stock_status = ?, updated_at = ? WHERE tenant_id = ? AND id = ?",
            (new_status, datetime.utcnow().isoformat(), tenant_id, item_id)
        )
        conn.commit()
        return new_status


def add_or_update_inventory_items(tenant_id: str, items: List[Dict[str, Any]]) -> int:
    """Inserts or updates multiple items for a tenant."""
    now = datetime.utcnow().isoformat()
    count = 0
    with get_db_connection() as conn:
        cursor = conn.cursor()
        for it in items:
            name = str(it.get("name", "")).strip()
            if not name:
                continue
            price = it.get("price")
            try:
                price = float(price) if price is not None and str(price).strip() != "" else None
            except (ValueError, TypeError):
                price = None
            
            stock_status = it.get("stock_status", "in_stock")
            category = it.get("category", "")
            substitute = it.get("substitute", "")
            extra = it.get("extra", "")

            cursor.execute("""
                INSERT INTO inventory (tenant_id, name, price, stock_status, category, substitute, extra, updated_at)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?)
                ON CONFLICT(tenant_id, name) DO UPDATE SET
                    price = excluded.price,
                    stock_status = excluded.stock_status,
                    category = excluded.category,
                    substitute = excluded.substitute,
                    extra = excluded.extra,
                    updated_at = excluded.updated_at;
            """, (tenant_id, name, price, stock_status, category, substitute, extra, now))
            count += 1
        conn.commit()
        supabase_items = [
            {
                "tenant_id": tenant_id,
                "name": str(it.get("name", "")).strip(),
                "price": float(it["price"]) if it.get("price") is not None and str(it["price"]).strip() != "" else None,
                "stock_status": it.get("stock_status", "in_stock"),
                "category": it.get("category", ""),
                "substitute": it.get("substitute", ""),
                "extra": it.get("extra", ""),
                "updated_at": now
            }
            for it in items if str(it.get("name", "")).strip()
        ]
        if supabase_items:
            _sync_supabase("inventory", supabase_items)
    return count


# ==============================================================================
# Orders & Sales Management
# ==============================================================================

def create_order(
    tenant_id: str,
    customer_phone: str,
    items_summary: str,
    total_amount: float = 0.0,
    customer_name: Optional[str] = None,
    customer_address: Optional[str] = None
) -> int:
    now = datetime.utcnow().isoformat()
    with get_db_connection() as conn:
        cursor = conn.cursor()
        cursor.execute("""
            INSERT INTO orders (tenant_id, customer_name, customer_phone, customer_address, items_summary, total_amount, status, created_at)
            VALUES (?, ?, ?, ?, ?, ?, 'pending', ?)
        """, (tenant_id, customer_name, customer_phone, customer_address, items_summary, total_amount, now))
        conn.commit()
        order_id = cursor.lastrowid
        _sync_supabase("orders", {
            "tenant_id": tenant_id,
            "customer_name": customer_name,
            "customer_phone": customer_phone,
            "customer_address": customer_address,
            "items_summary": items_summary,
            "total_amount": total_amount,
            "status": "pending",
            "created_at": now
        })
        return order_id


def get_orders(tenant_id: Optional[str] = None, limit: int = 100) -> List[Dict[str, Any]]:
    with get_db_connection() as conn:
        cursor = conn.cursor()
        if tenant_id:
            cursor.execute(
                "SELECT * FROM orders WHERE tenant_id = ? ORDER BY id DESC LIMIT ?",
                (tenant_id, limit)
            )
        else:
            cursor.execute(
                "SELECT * FROM orders ORDER BY id DESC LIMIT ?",
                (limit,)
            )
        return [dict(r) for r in cursor.fetchall()]


# ==============================================================================
# Chat Logging & Metrics
# ==============================================================================

def log_chat_message(tenant_id: str, sender: str, message: str, intent: Optional[str] = "general"):
    now = datetime.utcnow().isoformat()
    with get_db_connection() as conn:
        cursor = conn.cursor()
        cursor.execute(
            "INSERT INTO chat_logs (tenant_id, sender, message, detected_intent, created_at) VALUES (?, ?, ?, ?, ?)",
            (tenant_id, sender, message, intent, now)
        )
        conn.commit()
        _sync_supabase("chat_logs", {
            "tenant_id": tenant_id,
            "sender": sender,
            "message": message,
            "detected_intent": intent,
            "created_at": now
        })


def get_chat_count(tenant_id: Optional[str] = None) -> int:
    with get_db_connection() as conn:
        cursor = conn.cursor()
        if tenant_id:
            cursor.execute("SELECT COUNT(*) as cnt FROM chat_logs WHERE tenant_id = ?", (tenant_id,))
        else:
            cursor.execute("SELECT COUNT(*) as cnt FROM chat_logs")
        row = cursor.fetchone()
        return row["cnt"] if row else 0


def get_admin_metrics() -> Dict[str, Any]:
    """Calculates platform-level overview metrics for Super Admin."""
    tenants = get_all_tenants()
    total_messages = get_chat_count()

    # Plan prices (matching frontend admin.js: starter: 499, growth: 1299, pro: 2499)
    plan_prices = {"starter": 499, "growth": 1299, "pro": 2499}
    estimated_mrr = sum(plan_prices.get(t.get("bundle", "starter"), 499) for t in tenants)

    return {
        "tenants": tenants,
        "total_tenants": len(tenants),
        "total_messages": total_messages,
        "estimated_mrr": estimated_mrr
    }
