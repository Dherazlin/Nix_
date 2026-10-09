from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import text
import os

from app.database import get_db

router = APIRouter(tags=["health"])


@router.get("/health")
async def health_check(db: AsyncSession = Depends(get_db)):
    """
    Health check endpoint.
    Returns server status and verifies the PostgreSQL connection.
    """
    db_status = "unknown"
    db_error = None

    try:
        await db.execute(text("SELECT 1"))
        db_status = "connected"
    except Exception as exc:
        db_status = "error"
        db_error = str(exc)

    return {
        "status": "ok",
        "service": "nix-api",
        "environment": os.getenv("ENV", "development"),
        "database": {
            "status": db_status,
            **({"error": db_error} if db_error else {}),
        },
    }
