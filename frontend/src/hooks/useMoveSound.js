import { useEffect, useRef, useState } from "react"

let context

// A short filtered noise burst makes a dry wood click. No audio files are sent.
function click() {
  if (context?.state !== "running") return
  const length = Math.floor(context.sampleRate * 0.065)
  const noise = context.createBuffer(1, length, context.sampleRate)
  const samples = noise.getChannelData(0)
  for (let i = 0; i < length; i++) {
    samples[i] = (Math.random() * 2 - 1) * Math.exp((-7 * i) / length)
  }
  const source = context.createBufferSource()
  source.buffer = noise
  const filter = context.createBiquadFilter()
  filter.type = "bandpass"
  filter.frequency.value = 1050
  filter.Q.value = 2
  source.connect(filter).connect(context.destination)
  source.start()
}

export default function useMoveSound(count) {
  const previous = useRef(count)
  const [enabled, toggle] = useState(localStorage.getItem("move-sound") === "on")
  useEffect(() => {
    if (!enabled) return
    function unlock() {
      context ??= new AudioContext()
      context.resume()
    }
    document.addEventListener("pointerdown", unlock)
    document.addEventListener("keydown", unlock)
    return () => {
      document.removeEventListener("pointerdown", unlock)
      document.removeEventListener("keydown", unlock)
    }
  }, [enabled])
  useEffect(() => {
    if (enabled && count > previous.current) click()
    previous.current = count
  }, [count, enabled])
  function change() {
    if (!enabled) {
      context ??= new AudioContext()
      context.resume().then(click)
    }
    localStorage.setItem("move-sound", enabled ? "off" : "on")
    toggle(!enabled)
  }
  return [enabled, change]
}
