import {
  Settings,
  ChartNoAxesCombined,
  Trophy,
  History,
  Swords,
  UserRoundPlus,
  House,
  LockKeyhole,
  Menu,
  UserRound,
  LogOut,
} from "lucide-react"
import { NavLink, Link, useLocation } from "react-router-dom"
import { useState } from "react"
import { useSelector } from "react-redux"
import { authenticate, message } from "../../services/api"
import { Avatar } from "../../pages/Profile"
import { toast } from "../Common"

const links = [
  ["/", House, "Home"],
  ["/play", Swords, "Play Online"],
  ["/rooms", LockKeyhole, "Private Rooms"],
  ["/friends", UserRoundPlus, "Challenge Friend"],
  ["/analysis", ChartNoAxesCombined, "Analysis"],
  ["/history", History, "Match History"],
  ["/leaderboard", Trophy, "Leaderboard"],
  ["/profile", UserRound, "Profile"],
  ["/settings", Settings, "Settings"],
]

export default function Navbar() {
  const online = useSelector((state) => state.online)
  const error = useSelector((state) => state.error)
  const room = useSelector((state) => state.room)
  const user = useSelector((state) => state.user)
  const [open, setOpen] = useState(false)
  const path = useLocation().pathname
  async function logout() {
    if (!confirm("Log out of Beyond64?")) return
    try {
      await authenticate("logout")
    } catch (error) {
      toast(message(error))
    }
  }
  return (
    <>
      {open && (
        <button aria-label="Dismiss menu" className="scrim" onClick={() => setOpen(false)} />
      )}
      <aside className={open ? "open" : ""} onKeyDown={(e) => e.key === "Escape" && setOpen(false)}>
        <Link className="brand" to="/" onClick={() => setOpen(false)}>
          <img src="/knight.svg" alt="" />
          Beyond<span>64</span>
        </Link>
        <nav>
          {links.map(([to, Icon, label]) => (
            <NavLink
              key={to}
              to={to}
              className={({ isActive }) =>
                [
                  isActive ? "active" : "",
                  ["/analysis", "/profile"].includes(to) ? "group-start" : "",
                ].join(" ")
              }
              onClick={() => setOpen(false)}
            >
              <Icon />
              {label}
            </NavLink>
          ))}
        </nav>
        {user && !user.guest && (
          <button className="icon mt-auto" onClick={logout}>
            <LogOut />
            Log out
          </button>
        )}
      </aside>
      <header>
        <button className="menu icon" aria-label="Toggle navigation" onClick={() => setOpen(!open)}>
          <Menu />
        </button>
        <b className="page-title">{links.find(([to]) => to === path)?.[2] || "Beyond64"}</b>
        <Link className="mobile-brand" to="/">
          <img src="/knight.svg" alt="" />
          Beyond<span>64</span>
        </Link>
        {room && path !== "/rooms" && (
          <Link className="accent" to="/rooms">
            Return to room
          </Link>
        )}
        <div role="status" className="row ml-auto">
          <i className={online ? "dot" : ""} />
          {error || (online === null ? "Connecting…" : online + " online")}
        </div>
        {user &&
          (user.guest ? (
            !room && (
              <>
                <Link className="login" to="/login">
                  Log in
                </Link>
                <Link className="primary small" to="/register">
                  Sign up
                </Link>
              </>
            )
          ) : (
            <Link className="row" to="/profile">
              <Avatar user={user} />
              <b className="hidden md:block">{user.username}</b>
            </Link>
          ))}
      </header>
    </>
  )
}
