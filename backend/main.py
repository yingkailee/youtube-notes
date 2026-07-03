import json
from contextlib import asynccontextmanager

from fastapi import FastAPI, Depends, HTTPException, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy.orm import Session

from database import Base, engine, SessionLocal, get_db
from models import Room, Note
from schemas import CreateRoomRequest, RoomResponse, NoteResponse


@asynccontextmanager
async def lifespan(app: FastAPI):
    Base.metadata.create_all(bind=engine)
    yield


app = FastAPI(lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://127.0.0.1:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


def extract_youtube_id(url: str) -> str:
    for prefix in ["youtu.be/", "youtube.com/watch?v=", "youtube.com/embed/"]:
        if prefix in url:
            return url.split(prefix)[-1].split("&")[0].split("?")[0]
    return url


@app.post("/api/rooms", response_model=RoomResponse)
def create_room(req: CreateRoomRequest, db: Session = Depends(get_db)):
    video_id = extract_youtube_id(req.video_url)
    embed_url = f"https://www.youtube.com/embed/{video_id}"
    room = Room(name=req.name, video_url=embed_url)
    db.add(room)
    db.commit()
    db.refresh(room)
    return room


@app.get("/api/rooms/{invite_code}", response_model=RoomResponse)
def get_room(invite_code: str, db: Session = Depends(get_db)):
    room = db.query(Room).filter(Room.invite_code == invite_code.upper()).first()
    if not room:
        raise HTTPException(404, "Room not found")
    return room


@app.get("/api/rooms/{room_id}/notes", response_model=list[NoteResponse])
def get_notes(room_id: str, db: Session = Depends(get_db)):
    return db.query(Note).filter(Note.room_id == room_id).order_by(Note.timestamp).all()


# --- WebSocket ---

class ConnectionManager:
    def __init__(self):
        self.rooms: dict[str, dict[WebSocket, str]] = {}

    async def disconnect(self, room_id: str, ws: WebSocket):
        if room_id in self.rooms:
            self.rooms[room_id].pop(ws, None)
            if not self.rooms[room_id]:
                del self.rooms[room_id]
            else:
                await self.broadcast_users(room_id)

    async def broadcast_users(self, room_id: str):
        if room_id not in self.rooms:
            return
        users = list(self.rooms[room_id].values())
        message = json.dumps({"type": "users", "users": users})
        for ws in self.rooms[room_id]:
            try:
                await ws.send_text(message)
            except Exception:
                pass

    async def broadcast_note_event(self, room_id: str, event: dict, sender: WebSocket):
        if room_id not in self.rooms:
            return
        message = json.dumps(event)
        for ws in self.rooms[room_id]:
            if ws != sender:
                try:
                    await ws.send_text(message)
                except Exception:
                    pass


manager = ConnectionManager()


@app.websocket("/ws/{room_id}")
async def websocket_endpoint(ws: WebSocket, room_id: str):
    db = SessionLocal()
    display_name = None
    try:
        await ws.accept()
        data = await ws.receive_text()
        msg = json.loads(data)
        if msg.get("type") != "join":
            await ws.close(1008, "First message must be join")
            return
        display_name = msg.get("display_name", "Anonymous")
        if room_id not in manager.rooms:
            manager.rooms[room_id] = {}
        manager.rooms[room_id][ws] = display_name
        await manager.broadcast_users(room_id)

        while True:
            data = await ws.receive_text()
            msg = json.loads(data)
            msg_type = msg.get("type")

            if msg_type == "create_note":
                note = Note(
                    room_id=room_id,
                    timestamp=msg["timestamp"],
                    content=msg["content"],
                    author=msg["author"],
                )
                db.add(note)
                db.commit()
                db.refresh(note)
                event = {
                    "type": "note_created",
                    "note": {
                        "id": note.id,
                        "room_id": note.room_id,
                        "timestamp": note.timestamp,
                        "content": note.content,
                        "author": note.author,
                        "created_at": note.created_at.isoformat(),
                    },
                }
                await manager.broadcast_note_event(room_id, event, ws)
                await ws.send_text(json.dumps(event))

            elif msg_type == "update_note":
                note = db.query(Note).filter(Note.id == msg["note_id"]).first()
                if note:
                    note.content = msg["content"]
                    db.commit()
                    event = {
                        "type": "note_updated",
                        "note_id": note.id,
                        "content": note.content,
                    }
                    await manager.broadcast_note_event(room_id, event, ws)
                    await ws.send_text(json.dumps(event))

    except WebSocketDisconnect:
        pass
    except Exception as e:
        print(f"WebSocket error: {e}")
    finally:
        db.close()
        if room_id and display_name:
            await manager.disconnect(room_id, ws)
