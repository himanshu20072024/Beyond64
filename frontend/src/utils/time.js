export const presets = ["1+0", "2+1", "3+0", "3+2", "5+0", "5+3", "10+0", "15+10", "30+0"]
export function parseTime(value) {
  const [minutes, increment] = value.split("+").map(Number)
  return { minutes, increment }
}
export function category(value) {
  const { minutes, increment } = parseTime(value)
  const seconds = minutes * 60 + 40 * increment
  return seconds < 180 ? "Bullet" : seconds < 600 ? "Blitz" : "Rapid"
}
