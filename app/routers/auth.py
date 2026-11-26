"""
Authentication Router
Handles Registration, Login, JWT Issuance, and Profile verification.
"""

from typing import Optional
from pydantic import BaseModel, EmailStr, Field
from fastapi import APIRouter, HTTPException, status, Request, Depends

from app.core.config import settings
from app.core.security import (
    hash_password,
    verify_password,
    create_access_token,
    get_current_user,
    enforce_rate_limit,
)
from app.db.database import get_user_by_email, create_user, get_tenant

router = APIRouter(prefix="/api/auth", tags=["Authentication"])


class AuthRequest(BaseModel):
    email: EmailStr
    password: str = Field(..., min_length=6, description="Password must be at least 6 characters")


class AuthResponse(BaseModel):
    status: str
    token: str
    role: str
    user: dict


@router.post("/register", response_model=AuthResponse)
def register(req: AuthRequest, request: Request):
    """
    Registers a new user account.
    If email belongs to ADMIN_EMAILS, assigns 'super_admin' role, otherwise 'client'.
    """
    enforce_rate_limit(request, max_requests=15, window_seconds=60)
    
    clean_email = req.email.strip().lower()
    existing = get_user_by_email(clean_email)
    if existing:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="An account with this email already exists"
        )

    # Determine role
    role = "super_admin" if settings.is_admin_email(clean_email) else "client"
    hashed = hash_password(req.password)
    
    # Auto-generate a starter tenant_id for merchants
    tenant_id = f"tenant-{clean_email.split('@')[0]}" if role == "client" else "admin-tenant"
    
    user = create_user(
        email=clean_email,
        hashed_pass=hashed,
        role=role,
        tenant_id=tenant_id
    )

    token = create_access_token({"sub": clean_email, "role": role, "tenant_id": tenant_id})
    return {
        "status": "success",
        "token": token,
        "role": role,
        "user": {
            "id": user["id"],
            "email": clean_email,
            "role": role,
            "tenant_id": tenant_id
        }
    }


@router.post("/login", response_model=AuthResponse)
def login(req: AuthRequest, request: Request):
    """
    Authenticates user and returns signed JWT token.
    Enforces rate-limiting against brute force attacks.
    """
    enforce_rate_limit(request, max_requests=20, window_seconds=60)

    clean_email = req.email.strip().lower()
    user = get_user_by_email(clean_email)
    if not user or not verify_password(req.password, user["hashed_password"]):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Incorrect email or password"
        )

    # Ensure admin emails always keep super_admin role
    role = "super_admin" if settings.is_admin_email(clean_email) else user["role"]
    tenant_id = user.get("tenant_id") or f"tenant-{clean_email.split('@')[0]}"

    token = create_access_token({"sub": clean_email, "role": role, "tenant_id": tenant_id})
    return {
        "status": "success",
        "token": token,
        "role": role,
        "user": {
            "id": user["id"],
            "email": clean_email,
            "role": role,
            "tenant_id": tenant_id
        }
    }


@router.get("/me")
def get_profile(current_user: dict = Depends(get_current_user)):
    """Returns authenticated profile data."""
    email = current_user.get("sub")
    user = get_user_by_email(email)
    if not user:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found")
    
    tenant = get_tenant(user.get("tenant_id", "")) if user.get("tenant_id") else None
    return {
        "status": "success",
        "user": {
            "id": user["id"],
            "email": user["email"],
            "role": user["role"],
            "tenant_id": user["tenant_id"],
            "tenant": tenant
        }
    }
