import { Routes, Route, Navigate } from "react-router-dom"
import { Notice } from "./components/Common"
import Navbar from "./components/Navbar"
import Home from "./pages/Home"
import Rooms from "./pages/Rooms"

export default function App() {
  return <>
    <Navbar/>
    <main>
      <Routes>
        <Route path="/" element={<Home/>}/>
        <Route path="/rooms" element={<Rooms/>}/>
        <Route path="*" element={<Navigate to="/" replace/>}/>
      </Routes>
    </main>
    <Notice/>
  </>
}
