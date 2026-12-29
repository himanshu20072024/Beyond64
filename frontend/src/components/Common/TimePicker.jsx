import { Zap, Timer, Rabbit } from "lucide-react"
import { category, presets } from "../../utils/time"

export default function TimePicker({ value, onChange }) {
  return (
    <div className="times">
      {presets.map((item) => {
        const speed = category(item)
        const Icon = { Bullet: Zap, Blitz: Rabbit, Rapid: Timer }[speed]
        return (
          <button
            key={item}
            onClick={() => onChange(item)}
            type="button"
            aria-pressed={value === item}
          >
            <b>{item.replace("+", " + ")}</b>
            <span>
              <Icon />
              {speed}
            </span>
          </button>
        )
      })}
    </div>
  )
}
