import { useState } from "react";
import { useNavigate } from "react-router-dom";

export default function JoinRoom() {
  const [inviteCode, setInviteCode] = useState("");
  const [displayName, setDisplayName] = useState("");
  const navigate = useNavigate();

  function handleSubmit(e) {
    e.preventDefault();
    const code = inviteCode.trim().toUpperCase();
    if (code && displayName.trim()) {
      navigate(`/room/${code}`, {
        state: { displayName: displayName.trim() },
      });
    }
  }

  return (
    <div className="page">
      <div className="card">
        <h1>Join Room</h1>
        <form onSubmit={handleSubmit}>
          <label>
            Invite Code
            <input
              value={inviteCode}
              onChange={(e) => setInviteCode(e.target.value.toUpperCase())}
              placeholder="AB12CD"
              required
              maxLength={6}
            />
          </label>
          <label>
            Display Name
            <input
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              placeholder="Yingkai"
              required
            />
          </label>
          <button type="submit">Join</button>
        </form>
        <p className="link">
          Want to host? <a href="/">Create a room</a>
        </p>
      </div>
    </div>
  );
}
