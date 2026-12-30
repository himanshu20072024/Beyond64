import { useEffect, useRef, Fragment } from "react"

export default function MoveHistory({ moves, go, index, initial }) {
  const ref = useRef(null)
  const fields = initial?.split(" ")
  const first = Number(fields?.[5] || 1)
  const offset = fields?.[1] === "b" ? 1 : 0
  useEffect(() => {
    const list = ref.current
    if (!list) return
    if (!go) list.scrollTop = list.scrollHeight
    else {
      const button = list.querySelector('[aria-pressed="true"]')
      list.scrollTop = button
        ? button.getBoundingClientRect().top -
          list.getBoundingClientRect().top +
          list.scrollTop -
          list.clientHeight / 2
        : 0
    }
  }, [moves.length, index, go])
  if (!moves.length) return <p>Moves will appear here.</p>
  return (
    <div ref={ref} className="moves">
      {offset === 1 && (
        <>
          <small>{first}.</small>
          <span>…</span>
        </>
      )}
      {moves.map(({ san, icon, color, label }, i) => (
        <Fragment key={i}>
          {(i + offset) % 2 === 0 && <small>{(i + offset) / 2 + first}.</small>}
          {go ? (
            <button aria-pressed={index === i + 1} onClick={() => go(i + 1)}>
              {san}{" "}
              {icon && (
                <b aria-hidden="true" title={label} style={{ color }}>
                  {icon}
                </b>
              )}
            </button>
          ) : (
            <span>{san}</span>
          )}
        </Fragment>
      ))}
    </div>
  )
}
