import string
import random
from datetime import datetime, timezone

from sqlalchemy import Column, String, Text, Integer, DateTime, ForeignKey
from sqlalchemy.orm import relationship

from database import Base


def generate_room_code():
    return "".join(random.choices(string.ascii_uppercase + string.digits, k=6))


def generate_room_id():
    return "".join(random.choices(string.ascii_lowercase + string.digits, k=12))


class Room(Base):
    __tablename__ = "rooms"

    id = Column(String, primary_key=True, default=generate_room_id)
    name = Column(String, nullable=False)
    invite_code = Column(String, unique=True, nullable=False, default=generate_room_code)
    video_url = Column(String, nullable=False)
    created_at = Column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc))

    notes = relationship("Note", back_populates="room", cascade="all, delete-orphan")


class Note(Base):
    __tablename__ = "notes"

    id = Column(Integer, primary_key=True, autoincrement=True)
    room_id = Column(String, ForeignKey("rooms.id"), nullable=False)
    timestamp = Column(Integer, nullable=False)
    content = Column(Text, nullable=False)
    author = Column(String, nullable=False)
    created_at = Column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc))

    room = relationship("Room", back_populates="notes")
