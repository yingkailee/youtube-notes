from pydantic import BaseModel
from datetime import datetime


class CreateRoomRequest(BaseModel):
    name: str
    video_url: str


class RoomResponse(BaseModel):
    id: str
    name: str
    invite_code: str
    video_url: str
    created_at: datetime


class JoinRoomRequest(BaseModel):
    display_name: str


class NoteResponse(BaseModel):
    id: int
    room_id: str
    timestamp: int
    content: str
    author: str
    created_at: datetime


class CreateNoteRequest(BaseModel):
    timestamp: int
    content: str
    author: str


class UpdateNoteRequest(BaseModel):
    content: str
