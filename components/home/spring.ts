/** Small springs shared by the homepage's hover and card movements. */
export type Spring = { at: number; speed: number }

export const spring = (at = 0): Spring => ({ at, speed: 0 })

/** One 60 Hz step towards `goal`; returns true while the spring is still moving. */
export function pull(s: Spring, goal: number, stiffness: number, damping: number, rest: number) {
  s.speed = (s.speed + (goal - s.at) * stiffness) * damping
  s.at += s.speed
  if (Math.abs(s.speed) > rest || Math.abs(goal - s.at) > rest) return true
  s.at = goal
  s.speed = 0
  return false
}
