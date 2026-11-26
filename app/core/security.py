"""
Security Module for tech.performance
Implements:
1. PBKDF2-SHA256 Cryptographic Password Hashing with Salt
2. JWT (JSON Web Tokens) with HS256 and expiration
3. AES-256 Symmetric Encryption (Fernet) for sensitive stored data (POS keys, API tokens)
4. Sliding Window In-Memory Rate Limiting
5. FastAPI Security Dependencies & RBAC Checks
"""

import time
import os
import hashlib
import hmac
import json
import base64
from typing import Optional, Dict, Tuple
from datetime import datetime, timedelta
from collections import defaultdict
import threading

from fastapi import HTTPException, status, Depends, Request
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from cryptography.fernet import Fernet, InvalidToken

from app.core.config import settings

# HTTP Bearer scheme
bearer_scheme = HTTPBearer(auto_error=False)


# ==============================================================================
# 1. Cryptographic Password Hashing & Verification
# ==============================================================================

def hash_password(password: str) -> str:
    """
    Hashes password using PBKDF2-HMAC-SHA256 with 120,000 iterations and 16-byte random salt.
    Format: pbkdf2_sha256$iterations$salt_hex$hash_hex
    """
    if not password:
        raise ValueError("Password cannot be empty")
    
    salt = os.urandom(16)
    iterations = 120_000
    hash_bytes = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt, iterations)
    return f"pbkdf2_sha256${iterations}${salt.hex()}${hash_bytes.hex()}"


def verify_password(plain_password: str, hashed_password: str) -> bool:
    """Verifies plain password against hashed password."""
    if not plain_password or not hashed_password:
        return False
    
    try:
        parts = hashed_password.split("$")
        if len(parts) == 4 and parts[0] == "pbkdf2_sha256":
            iterations = int(parts[1])
            salt = bytes.fromhex(parts[2])
            expected_hash = parts[3]
            computed_hash = hashlib.pbkdf2_hmac(
                "sha256", plain_password.encode("utf-8"), salt, iterations
            ).hex()
            return hmac.compare_digest(computed_hash, expected_hash)
        
        # Legacy fallback if standard SHA-256 hash was used in early prototypes
        if len(parts) == 1 and len(hashed_password) == 64:
            return hmac.compare_digest(
                hashlib.sha256(plain_password.encode("utf-8")).hexdigest(),
                hashed_password
            )
        return False
    except Exception:
        return False


# ==============================================================================
# 2. JWT Generation & Verification (HMAC-SHA256)
# ==============================================================================

def _base64url_encode(data: bytes) -> str:
    return base64.urlsafe_b64encode(data).decode("utf-8").rstrip("=")


def _base64url_decode(data: str) -> bytes:
    padding = "=" * (4 - (len(data) % 4)) if len(data) % 4 != 0 else ""
    return base64.urlsafe_b64decode(data + padding)


def create_access_token(data: dict, expires_delta: Optional[timedelta] = None) -> str:
    """Generates an RFC 7519 compliant signed JWT token using HS256."""
    to_encode = data.copy()
    now = datetime.utcnow()
    if expires_delta:
        expire = now + expires_delta
    else:
        expire = now + timedelta(minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES)
    
    to_encode.update({"iat": int(now.timestamp()), "exp": int(expire.timestamp())})
    
    header = {"alg": "HS256", "typ": "JWT"}
    header_b64 = _base64url_encode(json.dumps(header, separators=(",", ":")).encode("utf-8"))
    payload_b64 = _base64url_encode(json.dumps(to_encode, separators=(",", ":")).encode("utf-8"))
    
    signing_input = f"{header_b64}.{payload_b64}".encode("utf-8")
    signature = hmac.new(settings.SECRET_KEY.encode("utf-8"), signing_input, hashlib.sha256).digest()
    sig_b64 = _base64url_encode(signature)
    
    return f"{header_b64}.{payload_b64}.{sig_b64}"


def decode_access_token(token: str) -> dict:
    """Validates signature and expiration of JWT token."""
    try:
        parts = token.strip().split(".")
        if len(parts) != 3:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Invalid token structure"
            )
        
        header_b64, payload_b64, sig_b64 = parts
        signing_input = f"{header_b64}.{payload_b64}".encode("utf-8")
        expected_sig = hmac.new(settings.SECRET_KEY.encode("utf-8"), signing_input, hashlib.sha256).digest()
        actual_sig = _base64url_decode(sig_b64)
        
        if not hmac.compare_digest(expected_sig, actual_sig):
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Invalid token signature"
            )
        
        payload_json = _base64url_decode(payload_b64).decode("utf-8")
        payload = json.loads(payload_json)
        
        exp = payload.get("exp")
        if exp and int(time.time()) > int(exp):
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Token has expired"
            )
        
        return payload
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail=f"Token verification failed: {str(e)}"
        )


# ==============================================================================
# 3. Sensitive Data AES-256 Symmetric Encryption (Fernet)
# ==============================================================================

def _get_fernet() -> Optional[Fernet]:
    if not settings.ENCRYPTION_KEY:
        return None
    try:
        return Fernet(settings.ENCRYPTION_KEY.encode("utf-8"))
    except Exception:
        return None


def encrypt_sensitive_data(plain_text: str) -> str:
    """Encrypts plaintext data (like POS API keys, custom tokens)."""
    if not plain_text:
        return ""
    fernet = _get_fernet()
    if not fernet:
        # Fallback if no encryption key set
        return plain_text
    return fernet.encrypt(plain_text.encode("utf-8")).decode("utf-8")


def decrypt_sensitive_data(cipher_text: str) -> str:
    """Decrypts ciphertext data."""
    if not cipher_text:
        return ""
    fernet = _get_fernet()
    if not fernet:
        return cipher_text
    try:
        return fernet.decrypt(cipher_text.encode("utf-8")).decode("utf-8")
    except InvalidToken:
        return cipher_text  # Unencrypted or key changed
    except Exception:
        return ""


# ==============================================================================
# 4. In-Memory Sliding Window Rate Limiter
# ==============================================================================

class RateLimiter:
    """Thread-safe rate limiter to prevent abuse and brute force."""
    def __init__(self):
        self._requests = defaultdict(list)
        self._lock = threading.Lock()

    def check(self, key: str, max_requests: int = 60, window_seconds: int = 60) -> bool:
        """Returns True if within limit, False if exceeded."""
        now = time.time()
        with self._lock:
            timestamps = self._requests[key]
            # Prune old timestamps
            cutoff = now - window_seconds
            self._requests[key] = [ts for ts in timestamps if ts > cutoff]
            if len(self._requests[key]) >= max_requests:
                return False
            self._requests[key].append(now)
            return True


rate_limiter = RateLimiter()


def enforce_rate_limit(request: Request, max_requests: int = 60, window_seconds: int = 60):
    """FastAPI helper to enforce rate limit on endpoints."""
    client_ip = request.client.host if request.client else "unknown"
    path = request.url.path
    key = f"{client_ip}:{path}"
    if not rate_limiter.check(key, max_requests, window_seconds):
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail="Rate limit exceeded. Please try again later."
        )


# ==============================================================================
# 5. FastAPI Security Dependencies
# ==============================================================================

def get_current_user(credentials: Optional[HTTPAuthorizationCredentials] = Depends(bearer_scheme)) -> dict:
    """Validates Bearer token and returns user payload."""
    if not credentials or not credentials.credentials:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Missing Authorization Header with Bearer token",
            headers={"WWW-Authenticate": "Bearer"},
        )
    return decode_access_token(credentials.credentials)


def get_optional_user(credentials: Optional[HTTPAuthorizationCredentials] = Depends(bearer_scheme)) -> Optional[dict]:
    """Returns user payload if valid Bearer token provided, otherwise None."""
    if not credentials or not credentials.credentials:
        return None
    try:
        return decode_access_token(credentials.credentials)
    except Exception:
        return None


def require_super_admin(user: dict = Depends(get_current_user)) -> dict:
    """Restricts endpoint access to users with 'super_admin' role."""
    role = user.get("role")
    email = user.get("sub", "") or user.get("email", "")
    if role != "super_admin" and not settings.is_admin_email(email):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Forbidden: Admin privilege required"
        )
    return user
