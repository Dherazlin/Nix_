"""
Pydantic schemas for Nook request/response payloads.
"""
from typing import Optional, List
from pydantic import BaseModel, Field, model_validator


# ── Request bodies ────────────────────────────────────────────

class NookCreate(BaseModel):
    name: Optional[str] = Field(None, max_length=100)
    title: Optional[str] = Field(None, max_length=100)  # alias for frontend
    description: Optional[str] = None
    category: Optional[str] = None
    privacy: Optional[str] = None

    @model_validator(mode="after")
    def validate_name_or_title(self):
        resolved_name = (self.name or self.title or "").strip()
        if not resolved_name:
            raise ValueError("Nook name or title is required")
        self.name = resolved_name
        return self


# ── Response payloads ─────────────────────────────────────────

class UserSummary(BaseModel):
    id: int
    name: str
    email: str

    model_config = {"from_attributes": True}


class NookMemberItem(BaseModel):
    user_id: int
    name: str
    email: str
    role: str           # "Host" or "Member"
    is_host: bool
    isHost: bool
    joined_at: Optional[str] = None


class NookOut(BaseModel):
    id: int
    roomId: str
    name: str
    title: str
    description: Optional[str] = None
    owner_id: int
    host: UserSummary
    created_at: str
    role: str           # "Host" or "Member" for the current requesting user
    is_host: bool
    isHost: bool
    status: str = "live"
    members: List[NookMemberItem] = []
    participants: List[NookMemberItem] = []  # alias for frontend VideoGrid/MeetingRoom


class NookListOut(BaseModel):
    id: int
    roomId: str
    name: str
    title: str
    description: Optional[str] = None
    owner_id: int
    host: UserSummary
    created_at: str
    role: str
    is_host: bool
    isHost: bool
    status: str = "live"
    members_count: int = 1


class NookActionResponse(BaseModel):
    success: bool = True
    message: str
    role: str
    nook: Optional[NookOut] = None
    meeting: Optional[NookOut] = None


class NookResponse(BaseModel):
    success: bool = True
    nook: NookOut
    meeting: NookOut  # alias for frontend compatibility


class NookListResponse(BaseModel):
    success: bool = True
    nooks: List[NookListOut]
    meetings: List[NookListOut]  # alias for frontend compatibility


class NookDeleteResponse(BaseModel):
    success: bool = True
    message: str = "Nook deleted successfully"
