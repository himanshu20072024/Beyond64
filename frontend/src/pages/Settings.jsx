import { useState } from "react"
import { animationSpeed, speeds } from "../components/ChessBoard/motion"

export default function Settings() {
  const [speed, setSpeed] = useState(animationSpeed)
  const [theme, setTheme] = useState(localStorage.getItem("board") || "pine")
  const [coordinates, setCoordinates] = useState(localStorage.getItem("coordinates") !== "off")
  return (
    <section className="panel stack">
      <h1>Settings</h1>
      <label>
        Board colour
        <select
          value={theme}
          onChange={(event) => {
            const value = event.target.value
            document.documentElement.dataset.board = value
            localStorage.setItem("board", value)
            setTheme(value)
          }}
        >
          <option value="pine">Pine</option>
          <option value="ocean">Ocean</option>
          <option value="walnut">Walnut</option>
        </select>
      </label>
      <label>
        Animation speed
        <select
          value={speed}
          onChange={(event) => {
            setSpeed(event.target.value)
            localStorage.setItem("piece-speed", event.target.value)
          }}
        >
          {Object.keys(speeds).map((name) => (
            <option key={name}>{name}</option>
          ))}
        </select>
      </label>
      <small>Reduced motion on your device turns off piece animations.</small>
      <label className="row">
        <input
          type="checkbox"
          checked={coordinates}
          onChange={(event) => {
            const value = event.target.checked
            document.documentElement.dataset.coordinates = value ? "on" : "off"
            localStorage.setItem("coordinates", value ? "on" : "off")
            setCoordinates(value)
          }}
        />{" "}
        Show coordinates
      </label>
      <p>Board preferences are saved in this browser.</p>
    </section>
  )
}
