import { useEffect, useState, useRef, useCallback } from "react";
import { useParams, useLocation } from "react-router-dom";
import YouTube from "react-youtube";
import { getRoom, getNotes, wsUrl } from "./api.js";

function formatTime(seconds) {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${m}:${s.toString().padStart(2, "0")}`;
}

export default function Room() {
  const { inviteCode } = useParams();
  const location = useLocation();
  const [room, setRoom] = useState(null);
  const [notes, setNotes] = useState([]);
  const [users, setUsers] = useState([]);
  const [displayName, setDisplayName] = useState("");
  const [error, setError] = useState("");
  const [newNoteContent, setNewNoteContent] = useState("");
  const [editingId, setEditingId] = useState(null);
  const [editContent, setEditContent] = useState("");
  const [currentTime, setCurrentTime] = useState(0);
  const playerRef = useRef(null);
  const wsRef = useRef(null);
  const intervalRef = useRef(null);

  const seekTo = useCallback((seconds) => {
    if (playerRef.current) {
      playerRef.current.seekTo(seconds, true);
    }
  }, []);

  useEffect(() => {
    const state = location.state || {};
    const dn = state.displayName || "";
    setDisplayName(dn);

    getRoom(inviteCode)
      .then(async (r) => {
        setRoom(r);
        const n = await getNotes(r.id);
        setNotes(n);
        connectWs(r.id, dn);
      })
      .catch(() => setError("Room not found. Check your invite code."));

    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
      if (wsRef.current) wsRef.current.close();
    };
  }, [inviteCode]);

  useEffect(() => {
    intervalRef.current = setInterval(() => {
      if (playerRef.current) {
        const t = playerRef.current.getCurrentTime();
        setCurrentTime(Math.floor(t));
      }
    }, 500);
    return () => clearInterval(intervalRef.current);
  }, []);

  function connectWs(roomId, name) {
    const ws = new WebSocket(wsUrl(roomId));
    ws.onopen = () => {
      ws.send(JSON.stringify({ type: "join", display_name: name || "Anonymous" }));
    };
    ws.onmessage = (event) => {
      const msg = JSON.parse(event.data);
      if (msg.type === "users") {
        setUsers(msg.users);
      } else if (msg.type === "note_created") {
        setNotes((prev) => {
          if (prev.find((n) => n.id === msg.note.id)) return prev;
          return [...prev, msg.note].sort((a, b) => a.timestamp - b.timestamp);
        });
      } else if (msg.type === "note_updated") {
        setNotes((prev) =>
          prev.map((n) =>
            n.id === msg.note_id ? { ...n, content: msg.content } : n
          )
        );
      }
    };
    ws.onclose = () => {
      setTimeout(() => connectWs(roomId, name), 2000);
    };
    wsRef.current = ws;
  }

  function addNote() {
    if (!newNoteContent.trim()) return;
    const msg = {
      type: "create_note",
      timestamp: currentTime,
      content: newNoteContent.trim(),
      author: displayName || "Anonymous",
    };
    wsRef.current.send(JSON.stringify(msg));
    setNewNoteContent("");
  }

  function startEdit(note) {
    setEditingId(note.id);
    setEditContent(note.content);
  }

  function saveEdit(noteId) {
    if (!editContent.trim()) return;
    wsRef.current.send(
      JSON.stringify({
        type: "update_note",
        note_id: noteId,
        content: editContent.trim(),
      })
    );
    setEditingId(null);
  }

  function handleKeyDown(e, action) {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      action();
    }
  }

  if (error) {
    return (
      <div className="page">
        <div className="card">
          <h1>Error</h1>
          <p>{error}</p>
          <a href="/">Create a room</a> or <a href="/join">try again</a>
        </div>
      </div>
    );
  }

  if (!room) {
    return (
      <div className="page">
        <div className="card">
          <h1>Loading...</h1>
        </div>
      </div>
    );
  }

  const videoId = room.video_url.split("/embed/")[1];

  return (
    <div className="room-layout">
      <div className="video-section">
        <div className="room-header">
          <h1>{room.name}</h1>
          <span className="invite-badge">
            Code: {room.invite_code}
          </span>
        </div>
        <div className="player-wrapper">
          <YouTube
            videoId={videoId}
            opts={{
              height: "100%",
              width: "100%",
              playerVars: { autoplay: 1, rel: 0 },
            }}
            onReady={(e) => { playerRef.current = e.target; }}
            className="youtube-player"
          />
        </div>
      </div>

      <div className="sidebar">
        <div className="users-panel">
          <h2>Online ({users.length})</h2>
          <ul>
            {users.map((u, i) => (
              <li key={i}>{u}</li>
            ))}
          </ul>
        </div>

        <div className="notes-panel">
          <h2>Notes</h2>
          <div className="add-note">
            <small>Current: {formatTime(currentTime)}</small>
            <div className="add-note-row">
              <input
                value={newNoteContent}
                onChange={(e) => setNewNoteContent(e.target.value)}
                onKeyDown={(e) => handleKeyDown(e, addNote)}
                placeholder={`Note at ${formatTime(currentTime)}...`}
              />
              <button onClick={addNote}>Add</button>
            </div>
          </div>
          <div className="notes-list">
            {notes.map((note) => (
              <div key={note.id} className="note">
                <button
                  className="timestamp"
                  onClick={() => seekTo(note.timestamp)}
                >
                  {formatTime(note.timestamp)}
                </button>
                {editingId === note.id ? (
                  <div className="note-edit">
                    <textarea
                      value={editContent}
                      onChange={(e) => setEditContent(e.target.value)}
                      onKeyDown={(e) =>
                        handleKeyDown(e, () => saveEdit(note.id))
                      }
                      rows={2}
                    />
                    <div className="note-actions">
                      <button onClick={() => saveEdit(note.id)}>Save</button>
                      <button onClick={() => setEditingId(null)}>Cancel</button>
                    </div>
                  </div>
                ) : (
                  <div className="note-body" onClick={() => startEdit(note)}>
                    <p>{note.content}</p>
                    <span className="note-author">{note.author}</span>
                  </div>
                )}
              </div>
            ))}
            {notes.length === 0 && (
              <p className="empty">No notes yet. Add one above!</p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
