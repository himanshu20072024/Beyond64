import { useEffect, useRef, useState } from "react"
import { message } from "../../services/api"

export function Modal({ title, close, children }) {
  const ref = useRef(null)
  useEffect(() => {
    const dialog = ref.current
    dialog.showModal()
    return () => dialog.close()
  }, [])
  return (
    <dialog ref={ref} onCancel={close} aria-label={title}>
      <h2>{title}</h2>
      {children}
      <button className="secondary w-full" onClick={close}>
        Close
      </button>
    </dialog>
  )
}

export function Form({ submit, label, children }) {
  const [error, setError] = useState("")
  const [busy, setBusy] = useState(false)
  async function save(event) {
    event.preventDefault()
    if (busy) return
    setError("")
    setBusy(true)
    try {
      await submit(Object.fromEntries(new FormData(event.currentTarget)))
    } catch (error) {
      setError(message(error))
    } finally {
      setBusy(false)
    }
  }
  return (
    <form className="stack" onSubmit={save}>
      {children}
      {error && <p role="alert">{error}</p>}
      <button className="primary" disabled={busy}>
        {busy ? "Please wait…" : label}
      </button>
    </form>
  )
}

export function Field({ label, ...props }) {
  return (
    <label>
      {label}
      <input required {...props} />
    </label>
  )
}

export function Colours() {
  return (
    <label>
      Preferred colour
      <select name="colour">
        <option value="random">Any available</option>
        <option value="w">White</option>
        <option value="b">Black</option>
      </select>
    </label>
  )
}

export function toast(text) {
  window.dispatchEvent(new CustomEvent("notice", { detail: text }))
}

export function Notice() {
  const [text, setText] = useState("")
  useEffect(() => {
    let timer
    function show({ detail }) {
      setText(detail)
      clearTimeout(timer)
      timer = setTimeout(() => setText(""), 3800)
    }
    window.addEventListener("notice", show)
    return () => {
      clearTimeout(timer)
      window.removeEventListener("notice", show)
    }
  }, [])
  return (
    text && (
      <div role="alert" className="notice">
        {text}
      </div>
    )
  )
}
