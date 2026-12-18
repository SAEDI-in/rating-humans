from datetime import datetime
from app.models.identity import tstz, utcnow
import uuid

from sqlalchemy import ForeignKey, String, UniqueConstraint
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column

from app.db import Base
from app.models.identity import uuid_pk


class HumanVote(Base):
    __tablename__ = 'human_votes'
    id: Mapped[uuid.UUID] = uuid_pk()
    identity_id: Mapped[uuid.UUID] = mapped_column(ForeignKey('identities.id'), nullable=False)
    pair: Mapped[str] = mapped_column(String(41), server_default='messi:ronaldo')
    category: Mapped[str] = mapped_column(String(30), nullable=False)
    choice: Mapped[str] = mapped_column(String(20), nullable=False)
    __table_args__ = (UniqueConstraint('pair', 'identity_id', 'category', name='uq_human_vote_pair'),)


class HumanRating(Base):
    __tablename__ = 'human_ratings'
    identity_id: Mapped[uuid.UUID] = mapped_column(ForeignKey('identities.id'), primary_key=True)
    player: Mapped[str] = mapped_column(String(20), primary_key=True, index=True)
    score: Mapped[int]
    author: Mapped[str | None] = mapped_column(String(80))
    comment: Mapped[str] = mapped_column(String(500))
    updated_at: Mapped[datetime] = tstz(default=utcnow)


class Personality(Base):
    __tablename__ = 'personalities'
    id: Mapped[str] = mapped_column(String(20), primary_key=True)
    name: Mapped[str] = mapped_column(String(300))
    data: Mapped[dict] = mapped_column(JSONB)
    updated_at: Mapped[datetime] = tstz(default=utcnow)
