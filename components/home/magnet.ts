import { pull, spring } from './spring'

const FRAME = 1000 / 60

/** Lets a button lean towards the mouse when it comes near, and spring back when it leaves. Returns the clean-up. */
export function magnet(button: HTMLElement) {
  const x = spring()
  const y = spring()
  let goal = { x: 0, y: 0 }
  let frame = 0
  let last = 0

  const tick = (now: number) => {
    // Fixed steps, so the springs feel the same on a 60 Hz and a 120 Hz screen.
    const steps = Math.min(4, Math.floor((now - last) / FRAME + 0.1))
    if (steps < 1) {
      frame = requestAnimationFrame(tick)
      return
    }
    last = Math.max(last + steps * FRAME, now - FRAME)
    let busy = false
    for (let n = 0; n < steps; n++) {
      const a = pull(x, goal.x, 0.1, 0.76, 0.02)
      const b = pull(y, goal.y, 0.1, 0.76, 0.02)
      busy = a || b
    }
    // Not `transform`, which the button uses for being pressed.
    button.style.translate = x.at || y.at ? `${x.at.toFixed(2)}px ${y.at.toFixed(2)}px` : ''
    frame = busy ? requestAnimationFrame(tick) : 0
  }
  const onMove = (e: PointerEvent) => {
    if (e.pointerType !== 'mouse') return
    const box = button.getBoundingClientRect()
    const dx = e.clientX - (box.left + box.width / 2 - x.at)
    const dy = e.clientY - (box.top + box.height / 2 - y.at)
    const near = Math.abs(dx) < box.width / 2 + 50 && Math.abs(dy) < box.height / 2 + 50
    const to = near ? { x: dx * 0.16, y: dy * 0.28 } : { x: 0, y: 0 }
    if (to.x === goal.x && to.y === goal.y) return
    goal = to
    if (frame) return
    last = performance.now() - FRAME
    frame = requestAnimationFrame(tick)
  }

  window.addEventListener('pointermove', onMove, { passive: true })
  return () => {
    cancelAnimationFrame(frame)
    window.removeEventListener('pointermove', onMove)
    button.style.translate = ''
  }
}
