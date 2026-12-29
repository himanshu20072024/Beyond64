import { useEffect, useRef } from "react"
import { useSelector } from "react-redux"
import Settings from "./pages/Settings"
import Leaderboard from "./pages/Leaderboard"
import History from "./pages/History"
import Analysis from "./pages/Analysis"
import Play from "./pages/Play"
import { Notifications } from "./components/Common/Challenges"
import { useNavigate, Routes, Route, Navigate } from "react-router-dom"
import { Notice } from "./components/Common"
import Navbar from "./components/Navbar"
import Login from "./pages/Login"
import Register from "./pages/Register"
import Profile from "./pages/Profile"
import Home from "./pages/Home"
import Rooms from "./pages/Rooms"

export default function App() {
  const navigate = useNavigate()
  const room = useSelector((s) => s.room)
  const current = useRef(null)
  useEffect(() => {
    if (room?.id && room.id !== current.current && room.type !== "private" && !room.game?.result)
      navigate("/rooms")
    current.current = room?.id
  }, [room, navigate])
  return (
    <>
      <Navbar />
      <main>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/play" element={<Play />} />
          <Route path="/friends" element={<Play key="friend" direct />} />
          <Route path="/rooms" element={<Rooms />} />
          <Route path="/history" element={<History />} />
          <Route path="/leaderboard" element={<Leaderboard />} />
          <Route path="/settings" element={<Settings />} />
          <Route path="/analysis/:id?" element={<Analysis />} />
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
          <Route path="/profile/:username?" element={<Profile />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
      <Notifications />
      <Notice />
    </>
  )
}
