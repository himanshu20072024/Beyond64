import { House, LockKeyhole, Menu, X } from "lucide-react"
import { NavLink, Link, useLocation } from "react-router-dom"
import { useState } from "react"
import { useSelector } from "react-redux"

const links = [
  ["/", House, "Home"], ["/rooms", LockKeyhole, "Private Rooms"]
]

export default function Navbar() {
  const online = useSelector(state => state.online)
  const error = useSelector(state => state.error)
  const room = useSelector(state => state.room)
  const [open, setOpen] = useState(false)
  const path = useLocation().pathname
  return <>
    {open && <button aria-label="Dismiss menu" className="scrim" onClick={() => setOpen(false)}/>}
    <aside className={open ? "open" : ""}>
      <Link className="brand" to="/" onClick={() => setOpen(false)}><img src="/knight.svg" alt=""/>Beyond<span>64</span></Link>
      <nav>{links.map(([to, Icon, label]) =>
        <NavLink key={to} to={to} onClick={() => setOpen(false)}><Icon/>{label}</NavLink>
      )}</nav>
    </aside>
    <header>
      <button className="menu icon" aria-label="Toggle navigation" onClick={() => setOpen(!open)}>{open ? <X/> : <Menu/>}</button>
      <b>{links.find(([to]) => to === path)?.[2] || "Beyond64"}</b>
      {room && path !== "/rooms" && <Link className="accent" to="/rooms">Return to room</Link>}
      <div role="status" className="row ml-auto"><i className={online ? "dot" : ""}/>{error || (online === null ? "Connecting…" : online + " online")}</div>
    </header>
  </>
}
