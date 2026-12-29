import { useEffect, useRef, Fragment } from "react"

export default function MoveHistory({ moves, go, index }) {
  const ref = useRef(null)
  useEffect(() => {
    const list = ref.current
    if (list) list.scrollTop = list.scrollHeight
  }, [moves.length])
  if (!moves.length) return <p>Moves will appear here.</p>
  return (
    <div ref={ref} className="moves">
      {moves.map(({ san }, i) => (
        <Fragment key={i}>
          {i % 2 === 0 && <small>{i / 2 + 1}.</small>}
          {go ? (
            <button aria-pressed={index === i + 1} onClick={() => go(i + 1)}>
              {san}
            </button>
          ) : (
            <span>{san}</span>
          )}
        </Fragment>
      ))}
    </div>
  )
}
