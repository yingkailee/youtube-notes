export async function createRoom(name, videoUrl) {
  const res = await fetch("/api/rooms", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name, video_url: videoUrl }),
  });
  if (!res.ok) throw new Error("Failed to create room");
  return res.json();
}

export async function getRoom(inviteCode) {
  const res = await fetch(`/api/rooms/${inviteCode}`);
  if (!res.ok) throw new Error("Room not found");
  return res.json();
}

export async function getNotes(roomId) {
  const res = await fetch(`/api/rooms/${roomId}/notes`);
  if (!res.ok) throw new Error("Failed to fetch notes");
  return res.json();
}

export function wsUrl(roomId) {
  const protocol = location.protocol === "https:" ? "wss:" : "ws:";
  return `${protocol}//${location.host}/ws/${roomId}`;
}
