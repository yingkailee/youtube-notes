import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { createRoom } from "./api.js";

export default function CreateRoom() {
  const [name, setName] = useState("");
  const [videoUrl, setVideoUrl] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const navigate = useNavigate();

  async function handleSubmit(e) {
    e.preventDefault();
    setLoading(true);
    setError("");
    try {
      const room = await createRoom(name, videoUrl);
      navigate(`/room/${room.invite_code}`, {
        state: { roomId: room.id, displayName: displayName.trim() || "Host" },
      });
    } catch {
      setError("Failed to create room. Check the YouTube URL.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="page">
      <div className="card">
        <h1>Create Study Room</h1>
        <form onSubmit={handleSubmit}>
          <label>
            Room Name
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Algorithms Midterm"
              required
            />
          </label>
          <label>
            Your Name
            <input
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              placeholder="Anonymous"
            />
          </label>
          <label>
            YouTube URL
            <input
              value={videoUrl}
              onChange={(e) => setVideoUrl(e.target.value)}
              placeholder="https://youtube.com/watch?v=..."
              required
            />
          </label>
          {error && <p className="error">{error}</p>}
          <button type="submit" disabled={loading}>
            {loading ? "Creating..." : "Create Room"}
          </button>
        </form>
        <p className="link">
          Have an invite code? <a href="/join">Join a room</a>
        </p>
      </div>
    </div>
  );
}
