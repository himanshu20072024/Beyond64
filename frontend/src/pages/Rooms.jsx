import { presets, parseTime } from "../utils/time"
import Game from "./Game"
import { useState } from "react"
import { useSelector } from "react-redux"
import { DoorOpen, Plus, LockKeyhole } from "lucide-react"
import { Form, Field, Colours } from "../components/Common"
import { Lobby } from "../components/Room"
import { send } from "../services/socket"

export default function Rooms() {
  const room = useSelector((state) => state.room)
  const [create, setCreate] = useState(true)
  const [preset, setPreset] = useState("10+0")
  const [mode, setMode] = useState("standard")
  if (room?.game) return <Game key={room.game.id} room={room} />
  if (room) return <Lobby room={room} />
  async function submit(values) {
    const common = { colour: values.colour, consent: !!values.consent }
    if (create)
      await send("room:create", {
        ...common,
        name: values.name,
        mode,
        playerPassword: values.playerPassword,
        spectatorPassword: values.spectatorPassword,
        control: { minutes: Number(values.minutes), increment: Number(values.increment) },
      })
    else await send("room:join", { ...common, id: values.id, password: values.password })
  }
  return (
    <section className="panel stack">
      <div className="eyebrow">
        <LockKeyhole size={16} />
        Private rooms
      </div>
      <h1>Play with friends</h1>
      <div className="pair">
        <button aria-pressed={create} onClick={() => setCreate(true)}>
          <Plus />
          Create Room
        </button>
        <button aria-pressed={!create} onClick={() => setCreate(false)}>
          <DoorOpen />
          Enter Room
        </button>
      </div>
      <Form
        key={String(create)}
        submit={submit}
        label={create ? "Create private room" : "Join room"}
      >
        {create ? (
          <>
            <Field label="Room name" name="name" minLength={2} maxLength={48} />
            <div className="pair">
              <Field
                label="Player password"
                name="playerPassword"
                type="password"
                minLength={4}
                autoComplete="new-password"
              />
              <Field
                label="Spectator password"
                name="spectatorPassword"
                type="password"
                minLength={4}
                autoComplete="new-password"
              />
            </div>
            <label>
              Time control
              <select value={preset} onChange={(e) => setPreset(e.target.value)}>
                {presets.map((value) => (
                  <option key={value}>{value}</option>
                ))}
                <option>Custom</option>
              </select>
            </label>
            <div className="pair" key={preset}>
              <Field
                label="Minutes per side"
                type="number"
                name="minutes"
                defaultValue={parseTime(preset === "Custom" ? "10+0" : preset).minutes}
                readOnly={preset !== "Custom"}
                min="1"
                max="180"
              />
              <Field
                label="Increment (seconds)"
                type="number"
                name="increment"
                defaultValue={parseTime(preset === "Custom" ? "10+0" : preset).increment}
                readOnly={preset !== "Custom"}
                min="0"
                max="60"
              />
            </div>
            <label>
              Match mode
              <select value={mode} onChange={(e) => setMode(e.target.value)}>
                <option value="standard">Standard · Unrated</option>
                <option value="assisted">Engine assisted · Unrated</option>
              </select>
            </label>
          </>
        ) : (
          <>
            <Field label="Room ID" name="id" placeholder="ABCD-2345" maxLength={9} />
            <Field label="Room password" name="password" type="password" autoComplete="off" />
            <p>The password determines whether you play or watch.</p>
          </>
        )}
        <Colours />
        {(!create || mode === "assisted") && (
          <label className="row">
            <input type="checkbox" name="consent" required={create} />I agree to both players using
            Stockfish in engine-assisted matches.
          </label>
        )}
      </Form>
    </section>
  )
}
