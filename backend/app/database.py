"""
Database connection for Nix.

Reads DATABASE_URL from backend/.env (or environment variables).
Connects to PostgreSQL on Neon via SQLAlchemy async engine (asyncpg).
Never hardcodes credentials here.
"""

import os
from pathlib import Path
from urllib.parse import urlparse, parse_qs, urlencode, urlunparse
from dotenv import load_dotenv

from sqlalchemy.ext.asyncio import create_async_engine, async_sessionmaker, AsyncSession
from sqlalchemy.orm import DeclarativeBase

# ---------------------------------------------------------------------------
# Load backend/.env (or root .env fallback)
# ---------------------------------------------------------------------------
_backend_dir = Path(__file__).resolve().parent.parent
_backend_env = _backend_dir / ".env"
_root_env = _backend_dir.parent / ".env"

if _backend_env.exists() and _backend_env.stat().st_size > 0:
    load_dotenv(dotenv_path=_backend_env, override=True)
elif _root_env.exists() and _root_env.stat().st_size > 0:
    load_dotenv(dotenv_path=_root_env, override=True)
elif _backend_env.exists():
    load_dotenv(dotenv_path=_backend_env, override=True)
else:
    load_dotenv()


# ---------------------------------------------------------------------------
# Declarative Base — all ORM models inherit from this
# ---------------------------------------------------------------------------
class Base(DeclarativeBase):
    pass


# ---------------------------------------------------------------------------
# URL Helper
# ---------------------------------------------------------------------------
def get_database_url() -> tuple[str, dict]:
    """
    Returns (asyncpg-compatible URL, connect_args).

    Neon connection strings include 'sslmode=require' and 'channel_binding=require'
    in the query string. asyncpg does not accept these as connection parameters —
    it expects ssl to be passed via connect_args={"ssl": True}.

    This function:
    - Normalises the scheme to postgresql+asyncpg
    - Strips 'sslmode' and 'channel_binding' from the URL query
    - Returns connect_args={"ssl": True} whenever sslmode was present
    """
    raw = os.getenv("DATABASE_URL", "").strip()
    if not raw:
        raise RuntimeError(
            "DATABASE_URL environment variable is not set. "
            "Please configure it in backend/.env"
        )

    parsed = urlparse(raw)

    # Normalise scheme for asyncpg
    if parsed.scheme in ("postgresql", "postgres"):
        parsed = parsed._replace(scheme="postgresql+asyncpg")

    # Extract and clean query params asyncpg cannot handle
    query = parse_qs(parsed.query)
    had_ssl = bool(query.pop("sslmode", None))
    query.pop("channel_binding", None)

    clean_url = urlunparse(parsed._replace(query=urlencode(query, doseq=True)))
    connect_args = {"ssl": True} if had_ssl else {}

    return clean_url, connect_args


# ---------------------------------------------------------------------------
# Engine & Session Factory
# ---------------------------------------------------------------------------
engine = None
AsyncSessionLocal = None


def get_engine():
    """Lazily initialise and return the async engine."""
    global engine, AsyncSessionLocal
    if engine is None:
        db_url, connect_args = get_database_url()
        engine = create_async_engine(
            db_url,
            connect_args=connect_args,


            echo=os.getenv("DB_ECHO", "false").lower() == "true",
            pool_pre_ping=True,
        )
        AsyncSessionLocal = async_sessionmaker(
            bind=engine,
            class_=AsyncSession,
            expire_on_commit=False,
        )
    return engine


# ---------------------------------------------------------------------------
# Dependency: yields a database session for each request
# ---------------------------------------------------------------------------
async def get_db() -> AsyncSession:
    global AsyncSessionLocal
    if AsyncSessionLocal is None:
        get_engine()
    async with AsyncSessionLocal() as session:
        yield session
