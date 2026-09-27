"""
Pydantic schemas for auth request/response payloads.
"""
from pydantic import BaseModel, Field


# ── Request bodies ────────────────────────────────────────────

class RegisterRequest(BaseModel):
    name: str = Field(..., min_length=1, max_length=100)
    email: str = Field(..., pattern=r"^[^@\s]+@[^@\s]+\.[^@\s]+$", max_length=255)
    password: str = Field(..., min_length=6)


class LoginRequest(BaseModel):
    email: str = Field(..., max_length=255)
    password: str


# ── Response bodies ───────────────────────────────────────────

class UserOut(BaseModel):
    id: int
    name: str          # maps from username
    email: str

    model_config = {"from_attributes": True}


class AuthResponse(BaseModel):
    success: bool = True
    token: str
    user: UserOut


class MeResponse(BaseModel):
    success: bool = True
    user: UserOut
