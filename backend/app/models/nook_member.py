from datetime import datetime
from typing import TYPE_CHECKING
from sqlalchemy import DateTime, ForeignKey, UniqueConstraint, func
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base

if TYPE_CHECKING:
    from app.models.user import User
    from app.models.nook import Nook


class NookMember(Base):
    __tablename__ = "nook_members"

    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)
    nook_id: Mapped[int] = mapped_column(
        ForeignKey("nooks.id", ondelete="CASCADE"),
        index=True,
        nullable=False,
    )
    user_id: Mapped[int] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"),
        index=True,
        nullable=False,
    )
    joined_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        nullable=False,
    )

    # Unique constraint: a user can only be a member of a nook once
    __table_args__ = (
        UniqueConstraint("nook_id", "user_id", name="uq_nook_member_nook_user"),
    )

    # Relationships
    nook: Mapped["Nook"] = relationship("Nook", back_populates="members")
    user: Mapped["User"] = relationship("User", back_populates="memberships")

    def __repr__(self) -> str:
        return f"<NookMember id={self.id} nook_id={self.nook_id} user_id={self.user_id}>"
