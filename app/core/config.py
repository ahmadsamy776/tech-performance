"""
Core Configuration Module for tech.performance
Handles environment loading, security parameters, database connections, and path resolution.
"""

from pathlib import Path
from typing import List, Optional
import os
from dotenv import load_dotenv

# Resolve Paths
BASE_DIR = Path(__file__).resolve().parent.parent.parent
ENV_PATH = BASE_DIR / ".env"

# Load .env file
load_dotenv(dotenv_path=ENV_PATH)


class Settings:
    # Environment & Server
    ENVIRONMENT: str = os.getenv("ENVIRONMENT", "development")
    DEBUG: bool = os.getenv("DEBUG", "True").lower() in ("true", "1", "yes")
    HOST: str = os.getenv("HOST", "127.0.0.1")
    PORT: int = int(os.getenv("PORT", "8000"))

    # Security Keys
    SECRET_KEY: str = os.getenv(
        "SECRET_KEY", "change-me-to-a-very-secure-random-64-character-string"
    )
    ALGORITHM: str = os.getenv("ALGORITHM", "HS256")
    ACCESS_TOKEN_EXPIRE_MINUTES: int = int(
        os.getenv("ACCESS_TOKEN_EXPIRE_MINUTES", "1440")
    )
    ENCRYPTION_KEY: str = os.getenv("ENCRYPTION_KEY", "")

    # Super Admin Configuration
    _raw_admin_emails: str = os.getenv(
        "ADMIN_EMAILS", "admin@tech.performance,partner@tech.performance"
    )
    ADMIN_EMAILS: List[str] = [
        email.strip().lower()
        for email in _raw_admin_emails.split(",")
        if email.strip()
    ]

    # CORS Allowed Origins
    _raw_cors: str = os.getenv(
        "CORS_ORIGINS",
        "http://localhost:8000,http://127.0.0.1:8000,http://localhost:5500,http://127.0.0.1:5500,http://localhost:3000",
    )
    CORS_ORIGINS: List[str] = [
        origin.strip() for origin in _raw_cors.split(",") if origin.strip()
    ]

    # Database
    SUPABASE_URL: Optional[str] = os.getenv("SUPABASE_URL") or None
    SUPABASE_KEY: Optional[str] = os.getenv("SUPABASE_KEY") or None
    SQLITE_DB_PATH: Path = BASE_DIR / os.getenv(
        "SQLITE_DB_PATH", "data/tech_performance.db"
    )

    # Google Gemini AI
    GEMINI_API_KEY: Optional[str] = os.getenv("GEMINI_API_KEY") or None
    GEMINI_MODEL: str = os.getenv("GEMINI_MODEL", "gemini-2.5-flash")

    # Uploads
    MAX_UPLOAD_SIZE_MB: int = int(os.getenv("MAX_UPLOAD_SIZE_MB", "5"))
    MAX_UPLOAD_SIZE_BYTES: int = MAX_UPLOAD_SIZE_MB * 1024 * 1024
    UPLOADS_DIR: Path = BASE_DIR / "data" / "uploads"

    @classmethod
    def is_admin_email(cls, email: str) -> bool:
        """Check if an email qualifies as Super Admin."""
        clean = email.strip().lower()
        return clean in cls.ADMIN_EMAILS or clean.startswith("admin@")


settings = Settings()

# Ensure required directories exist
settings.SQLITE_DB_PATH.parent.mkdir(parents=True, exist_ok=True)
settings.UPLOADS_DIR.mkdir(parents=True, exist_ok=True)
