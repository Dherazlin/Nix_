"""
Routes for Joa Nook management.
Enforces permanent Host/Owner status from Nook.owner_id in Neon PostgreSQL.
"""
from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import or_, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.database import get_db
from app.dependencies import get_current_user
from app.models.nook import Nook
from app.models.nook_member import NookMember
from app.models.user import User
from app.schemas.nook import (
    NookActionResponse,
    NookCreate,
    NookDeleteResponse,
    NookListOut,
    NookListResponse,
    NookMemberItem,
    NookOut,
    NookResponse,
    UserSummary,
)

router = APIRouter(prefix="/nooks", tags=["nooks"])


def _build_nook_out(nook: Nook, current_user: User) -> NookOut:
    """
    Construct NookOut payload.
    Host status is derived strictly from nook.owner_id.
    """
    is_host = bool(current_user.id == nook.owner_id)
    role = "Host" if is_host else "Member"

    host_summary = UserSummary(
        id=nook.owner.id,
        name=nook.owner.username,
        email=nook.owner.email,
    )

    # Permanent host is always in the member list with role "Host"
    members_list: List[NookMemberItem] = [
        NookMemberItem(
            user_id=nook.owner.id,
            name=nook.owner.username,
            email=nook.owner.email,
            role="Host",
            is_host=True,
            isHost=True,
            joined_at=nook.created_at.isoformat() if nook.created_at else None,
        )
    ]

    for m in (nook.members or []):
        if m.user_id != nook.owner_id and m.user is not None:
            members_list.append(
                NookMemberItem(
                    user_id=m.user.id,
                    name=m.user.username,
                    email=m.user.email,
                    role="Member",
                    is_host=False,
                    isHost=False,
                    joined_at=m.joined_at.isoformat() if m.joined_at else None,
                )
            )

    return NookOut(
        id=nook.id,
        roomId=str(nook.id),
        name=nook.name,
        title=nook.name,
        description=nook.description,
        owner_id=nook.owner_id,
        host=host_summary,
        created_at=nook.created_at.isoformat() if nook.created_at else "",
        role=role,
        is_host=is_host,
        isHost=is_host,
        status="live",
        members=members_list,
        participants=members_list,
    )


async def _get_nook_or_404(nook_id: int, db: AsyncSession) -> Nook:
    result = await db.execute(
        select(Nook)
        .options(
            selectinload(Nook.owner),
            selectinload(Nook.members).selectinload(NookMember.user),
        )
        .where(Nook.id == nook_id)
    )
    nook = result.scalar_one_or_none()
    if not nook:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Nook with ID {nook_id} not found",
        )
    return nook


@router.post("", response_model=NookResponse, status_code=status.HTTP_201_CREATED)
async def create_nook(
    body: NookCreate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """
    POST /api/nooks — Authenticated user creates a Nook.
    The creator is permanently set as Nook.owner_id.
    """
    nook = Nook(
        name=body.name,
        description=body.description,
        owner_id=current_user.id,
    )
    db.add(nook)
    await db.flush()  # Populates nook.id

    # Add creator to membership table
    owner_member = NookMember(
        nook_id=nook.id,
        user_id=current_user.id,
    )
    db.add(owner_member)
    await db.commit()

    # Re-fetch with relationships loaded
    full_nook = await _get_nook_or_404(nook.id, db)
    out = _build_nook_out(full_nook, current_user)
    return NookResponse(success=True, nook=out, meeting=out)


@router.get("", response_model=NookListResponse, status_code=status.HTTP_200_OK)
async def get_accessible_nooks(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """
    GET /api/nooks — Authenticated user gets their accessible Nooks (owned or member).
    """
    stmt = (
        select(Nook)
        .outerjoin(NookMember, Nook.id == NookMember.nook_id)
        .where(
            or_(
                Nook.owner_id == current_user.id,
                NookMember.user_id == current_user.id,
            )
        )
        .options(
            selectinload(Nook.owner),
            selectinload(Nook.members).selectinload(NookMember.user),
        )
        .distinct()
        .order_by(Nook.created_at.desc())
    )
    result = await db.execute(stmt)
    nooks = result.scalars().all()

    items: List[NookListOut] = []
    for nook in nooks:
        is_host = bool(nook.owner_id == current_user.id)
        role = "Host" if is_host else "Member"
        # Unique members count including owner
        unique_uids = {nook.owner_id}
        for m in (nook.members or []):
            unique_uids.add(m.user_id)

        items.append(
            NookListOut(
                id=nook.id,
                roomId=str(nook.id),
                name=nook.name,
                title=nook.name,
                description=nook.description,
                owner_id=nook.owner_id,
                host=UserSummary(
                    id=nook.owner.id,
                    name=nook.owner.username,
                    email=nook.owner.email,
                ),
                created_at=nook.created_at.isoformat() if nook.created_at else "",
                role=role,
                is_host=is_host,
                isHost=is_host,
                status="live",
                members_count=len(unique_uids),
            )
        )

    return NookListResponse(success=True, nooks=items, meetings=items)


@router.get("/{nook_id}", response_model=NookResponse, status_code=status.HTTP_200_OK)
async def get_nook_details(
    nook_id: int,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """
    GET /api/nooks/{id} — Get Nook details if user is owner or member.
    """
    nook = await _get_nook_or_404(nook_id, db)

    is_owner = (nook.owner_id == current_user.id)
    is_member = any(m.user_id == current_user.id for m in (nook.members or []))

    if not is_owner and not is_member:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Access denied. You are not a member or owner of this Nook. Please join first.",
        )

    out = _build_nook_out(nook, current_user)
    return NookResponse(success=True, nook=out, meeting=out)


@router.post("/{nook_id}/join", response_model=NookActionResponse, status_code=status.HTTP_200_OK)
async def join_nook(
    nook_id: int,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """
    POST /api/nooks/{id}/join — Authenticated user joins as Member.
    Enforces:
    - Creator remains permanent Host/Owner
    - Joining user can NEVER become Owner
    - Duplicate membership is prevented (409 Conflict)
    - If Owner calls join, returns 400 Bad Request
    """
    nook = await _get_nook_or_404(nook_id, db)

    # Owner cannot join as a member
    if nook.owner_id == current_user.id:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="You are the host of this Nook and cannot join as a member",
        )

    # Check if duplicate membership
    existing_member = await db.execute(
        select(NookMember).where(
            NookMember.nook_id == nook_id,
            NookMember.user_id == current_user.id,
        )
    )
    if existing_member.scalar_one_or_none() is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="User is already a member of this Nook",
        )

    # Add as Member
    new_member = NookMember(
        nook_id=nook_id,
        user_id=current_user.id,
    )
    db.add(new_member)
    await db.commit()

    # Re-fetch with loaded members
    updated_nook = await _get_nook_or_404(nook_id, db)
    out = _build_nook_out(updated_nook, current_user)

    return NookActionResponse(
        success=True,
        message="Joined Nook successfully as Member",
        role="Member",
        nook=out,
        meeting=out,
    )


@router.post("/{nook_id}/leave", response_model=NookActionResponse, status_code=status.HTTP_200_OK)
async def leave_nook(
    nook_id: int,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """
    POST /api/nooks/{id}/leave — Authenticated user leaves.
    Enforces:
    - Host CANNOT leave their own Nook. They must delete it instead.
    - Members can leave normally, removing their NookMember row.
    """
    nook = await _get_nook_or_404(nook_id, db)

    # Host cannot leave the Nook
    if nook.owner_id == current_user.id:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Hosts cannot leave their own Nook. You must delete the Nook instead.",
        )

    # Non-owner member leaves
    member_rec = await db.execute(
        select(NookMember).where(
            NookMember.nook_id == nook_id,
            NookMember.user_id == current_user.id,
        )
    )
    existing = member_rec.scalar_one_or_none()
    if not existing:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="User is not a member of this Nook",
        )

    await db.delete(existing)
    await db.commit()

    return NookActionResponse(
        success=True,
        message="Left Nook successfully",
        role="Member",
        nook=None,
        meeting=None,
    )


@router.delete("/{nook_id}", response_model=NookDeleteResponse, status_code=status.HTTP_200_OK)
async def delete_nook(
    nook_id: int,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """
    DELETE /api/nooks/{id} — Owner-only. Deletes the Nook and removes its memberships.
    """
    nook = await _get_nook_or_404(nook_id, db)

    if nook.owner_id != current_user.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only the Host can delete this Nook",
        )

    await db.delete(nook)
    await db.commit()

    return NookDeleteResponse(
        success=True,
        message="Nook deleted successfully",
    )
