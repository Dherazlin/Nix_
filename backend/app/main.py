from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from contextlib import asynccontextmanager
import os

from app.database import engine, Base, get_engine
import app.models  # Registers User, Nook, NookMember with Base.metadata
from app.routes import health, auth, nooks
from app.websocket import websocket_router


@asynccontextmanager
async def lifespan(app: FastAPI):
    # Ensure database tables are created on startup for all registered models.
    eng = get_engine()
    async with eng.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
    yield
    await eng.dispose()


# ---------------------------------------------------------------------------
# App
# ---------------------------------------------------------------------------
app = FastAPI(
    title="Nix API",
    description="Nix backend — FastAPI + PostgreSQL",
    version="0.1.0",
    lifespan=lifespan,
)

# ---------------------------------------------------------------------------
# CORS
# ---------------------------------------------------------------------------
# In production, restrict this to your deployed frontend URL via the
# ALLOWED_ORIGINS environment variable.
_raw_origins = os.getenv("ALLOWED_ORIGINS", "http://localhost:5173")
allowed_origins = [o.strip().rstrip("/") for o in _raw_origins.split(",") if o.strip()]

app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ---------------------------------------------------------------------------
# Routers
# ---------------------------------------------------------------------------
app.include_router(health.router, prefix="/api")
app.include_router(auth.router, prefix="/api")
app.include_router(nooks.router, prefix="/api")
app.include_router(websocket_router, prefix="/api")
app.include_router(websocket_router)
