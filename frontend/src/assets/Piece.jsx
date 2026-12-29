const silhouettes = {
  p: <path d="M17 39C17 32 26 32 26 24a10 10 0 1 1 12 0c0 8 9 8 9 15l-4 4 6 8H15l6-8z" />,
  r: <path d="M13 9h9v8h6V9h8v8h6V9h9v15l-8 6 2 15 5 6H14l5-6 2-15-8-6z" />,
  b: (
    <>
      <circle cx="32" cy="9" r="4" />
      <path d="M17 51l5-9-2-3 3-4c-13-10 1-21 9-26 9 6 22 17 9 26l3 4-2 3 6 9z" />
    </>
  ),
  n: <path d="M13 51c1-10 7-14 15-20l-5-1-10 7-6-6 9-14 4-2-1-9 9 5C47 7 55 32 50 51z" />,
  q: (
    <>
      <path d="M13 51l6-10L9 17l14 11 1-16 8 16 8-16 1 16 14-11-10 24 6 10z" />
      {[
        [9, 16],
        [23, 11],
        [41, 11],
        [55, 16],
      ].map(([x, y]) => (
        <circle key={x} cx={x} cy={y} r="3.4" />
      ))}
    </>
  ),
  k: (
    <>
      <path d="M32 5v14m-6-9h12" fill="none" strokeWidth="4" />
      <path d="M14 51l6-11C-2 23 19 12 27 24c-3-5 0-10 5-10s8 5 5 10c9-12 29-1 7 16l6 11z" />
    </>
  ),
}

const details = {
  p: "M22 41h20",
  r: "M16 24h32M21 30h22M20 44h24",
  n: "M18 22l5-2-3 4zM28 31q6-3 7-9M31 14q15 6 14 25M12 31l2-2",
  k: "M22 38q10-5 20 0M22 43q10-5 20 0M32 30v-9",
  b: "M34 19l-6 10M26 23l9 5M23 36h18M23 41h18",
  q: "M20 36q12-5 24 0M21 41q11-5 22 0M20 46q12-5 24 0",
}

export default function Piece({ type, color }) {
  const white = color === "w"
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 64 64"
      fill={white ? "#fff6dd" : "#263137"}
      stroke="#131c20"
      strokeWidth="2.6"
      strokeLinejoin="round"
      strokeLinecap="round"
    >
      {silhouettes[type]}
      <path d="M16 49h32q5 1 5 8H11q0-7 5-8Z" />
      <path
        d={details[type]}
        fill="none"
        stroke={white ? "#283236" : "#c0c9c4"}
        strokeWidth="2.2"
      />
      <path d="M17 53h30" stroke={white ? "#d3c4a5" : "#68777a"} strokeWidth="2" />
    </svg>
  )
}
