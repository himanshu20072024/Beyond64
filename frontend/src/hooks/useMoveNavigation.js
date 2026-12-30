import { useEffect } from "react"

export default function useMoveNavigation(index, total, go, enabled = true) {
  useEffect(() => {
    if (!enabled) return
    function navigate(e) {
      // A focused square has its own arrow navigation for keyboard play.
      if (
        e.defaultPrevented ||
        e.ctrlKey ||
        e.altKey ||
        e.metaKey ||
        e.target.closest("input,textarea,select,[contenteditable],dialog") ||
        document.querySelector("dialog[open]")
      )
        return
      const next = { ArrowLeft: index - 1, ArrowRight: index + 1, Home: 0, End: total }[e.key]
      if (next == null) return
      e.preventDefault()
      go(Math.max(0, Math.min(total, next)))
    }
    window.addEventListener("keydown", navigate)
    return () => window.removeEventListener("keydown", navigate)
  }, [index, total, go, enabled])
}
