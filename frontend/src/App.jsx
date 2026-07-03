import { Routes, Route } from "react-router-dom";
import CreateRoom from "./CreateRoom.jsx";
import JoinRoom from "./JoinRoom.jsx";
import Room from "./Room.jsx";

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<CreateRoom />} />
      <Route path="/join" element={<JoinRoom />} />
      <Route path="/room/:inviteCode" element={<Room />} />
    </Routes>
  );
}
