"""
tech.performance — Enterprise Backend Main Application
FastAPI application entry point with CORS, routers, static widget serving, and lifecycle management.
"""

from pathlib import Path
from contextlib import asynccontextmanager
from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from fastapi.responses import JSONResponse

from app.core.config import settings
from app.db.database import init_db
from app.routers import auth, onboarding, inventory, chat, admin


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Lifecycle manager: initializes database and tables on startup."""
    init_db()
    yield


app = FastAPI(
    title="tech.performance API",
    description="Multi-Tenant AI Support Platform for Egyptian Enterprises (Pharmacies, Restaurants, Gaming, Retail)",
    version="1.0.0",
    docs_url="/docs",
    redoc_url="/redoc",
    lifespan=lifespan
)

# CORS Middleware configuration
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"] if settings.DEBUG else settings.CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Mount static files for the embeddable chat widget script
STATIC_DIR = Path(__file__).resolve().parent / "static"
if STATIC_DIR.exists():
    app.mount("/static", StaticFiles(directory=str(STATIC_DIR)), name="static")

# Include Routers
app.include_router(auth.router)
app.include_router(onboarding.router)
app.include_router(inventory.router)
app.include_router(chat.router)
app.include_router(admin.router)


@app.get("/", tags=["General"])
def root():
    return {
        "name": "tech.performance API",
        "status": "online",
        "environment": settings.ENVIRONMENT,
        "version": "1.0.0",
        "docs": "/docs",
        "supported_sectors": ["pharmacy", "restaurant", "gaming", "retail"]
    }


@app.get("/health", tags=["General"])
def health_check():
    return {"status": "healthy", "service": "tech.performance-backend"}


@app.exception_handler(Exception)
async def global_exception_handler(request: Request, exc: Exception):
    return JSONResponse(
        status_code=500,
        content={"status": "error", "message": "An internal server error occurred", "detail": str(exc) if settings.DEBUG else None}
    )
