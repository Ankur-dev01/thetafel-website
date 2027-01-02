'use client'

import { useEffect, useRef, type ReactNode, type RefObject } from 'react'
import Image from 'next/image'
import s from './hero.module.css'

/*
 * Brings the photographed hand to life. hand.webp is split into phone.webp, which stays rigid, and
 * hand-skin.webp, the hand behind it, which a small shader bends: the fingers shift their grip, the
 * index finger taps the back of the phone, the thumb presses when the app changes screen, and the
 * whole arm sways a little. Until that is ready, without WebGL and with reduced motion, the plain
 * photo shows. Coordinates below are pixels of hand-skin.webp.
 */

const SKIN = { w: 1060, h: 974 }
/** Extra rows under the photo, so the sway never shows where the arm is cut off. */
const SLEEVE = 60

const VERTEX = `attribute vec2 a;varying vec2 p;uniform vec2 size;
void main(){p=vec2(a.x*.5+.5,.5-a.y*.5)*size;gl_Position=vec4(a,0,1);}`

// For every pixel: how much each finger moves it, then read the photo from where it came from.
// g holds index, middle, ring and little finger: 0 is the grip of the photo, 1 is clearly lifted.
const FRAGMENT = `precision highp float;varying vec2 p;uniform sampler2D m;uniform vec2 photo;uniform vec4 g;uniform float thumb;
vec2 turn(vec2 q,vec2 c,float r){vec2 d=q-c;float s=sin(r),k=cos(r);return vec2(k*d.x-s*d.y,s*d.x+k*d.y)-d;}
void main(){
  float left=1.-smoothstep(330.,480.,p.x);
  // the two creases between the curled fingers, measured from them: below is positive
  float c1=p.y-472.+.45*max(0.,123.-p.x),c2=p.y-607.+.35*max(0.,80.-p.x);
  vec2 d=vec2(0.);
  d+=turn(p,vec2(330.,215.),.105*g.x)*left*(1.-smoothstep(228.,282.,p.y));
  float under1=smoothstep(-12.,12.,c1),under2=smoothstep(-12.,12.,c2);
  float f2=smoothstep(246.,278.,p.y)*(1.-under1)*left,f3=under1*(1.-under2)*left,f4=under2*(1.-smoothstep(690.,850.,p.y))*left;
  d+=(turn(p,vec2(230.,430.),.05*g.y)+vec2(-15.,-5.)*g.y)*f2;
  d+=(turn(p,vec2(230.,570.),.045*g.z)+vec2(-15.,-3.)*g.z)*f3;
  d+=(turn(p,vec2(230.,690.),.04*g.w)+vec2(-13.,-1.)*g.w)*f4;
  float t=smoothstep(560.,760.,p.x)*(1.-smoothstep(150.,640.,p.y));
  d+=turn(p,vec2(800.,640.),thumb*.045)*t;
  vec2 u=(p-d)/photo;
  float inside=step(0.,u.x)*step(u.x,1.)*step(0.,u.y);
  gl_FragColor=texture2D(m,vec2(u.x,min(u.y,.999)))*inside;
}`

const smooth = (x: number) => {
  const t = Math.min(1, Math.max(0, x))
  return t * t * (3 - 2 * t)
}
/** 0 to 1 and back to 0: starts at `from`, takes `rise` seconds up and `fall` seconds down. */
const bump = (t: number, from: number, rise: number, fall: number) => smooth((t - from) / rise) * (1 - smooth((t - from - rise) / fall))

/** What the fingers do, in a loop of this many seconds. Slow waves underneath keep it from looking like one. */
const LOOP = 11
function grip(time: number) {
  const t = time % LOOP
  const drift = (speed: number, shift: number) => 0.5 + 0.5 * Math.sin(time * speed + shift)
  // First the fingers roll over the edge one after another and take hold again, later the index finger taps twice.
  const roll = (n: number) => bump(t, 1.6 + n * 0.15, 0.34, 0.5)
  const taps = bump(t, 6.4, 0.24, 0.16) + bump(t, 6.86, 0.22, 0.18)
  return {
    index: 0.16 * drift(0.9, 0) + 0.75 * roll(0) + taps,
    middle: 0.2 * drift(0.8, 1.1) + 0.95 * roll(1),
    ring: 0.2 * drift(0.8, 2) + roll(2),
    little: 0.22 * drift(0.8, 2.9) + roll(3),
    thumb: 0.35 * Math.sin(time * 0.7) + 0.5 * bump(t, 1.5, 0.5, 0.9),
  }
}

type Props = {
  alt: string
  /** Shown on the phone; a change makes the thumb press. */
  screen: number
  posRef: RefObject<number>
  still: boolean
  children: ReactNode
}

export default function HeroHand({ alt, screen, posRef, still, children }: Props) {
  const swayRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const pressedRef = useRef(-10)
  const shownRef = useRef(screen)

  useEffect(() => {
    if (shownRef.current === screen) return
    shownRef.current = screen
    pressedRef.current = performance.now() / 1000
  }, [screen])

  useEffect(() => {
    const sway = swayRef.current
    const canvas = canvasRef.current
    if (still || !sway || !canvas) return
    const gl = canvas.getContext('webgl', { antialias: false })
    if (!gl) return

    const program = gl.createProgram()
    const shaders = ([[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]] as const).map(([type, source]) => {
      const shader = gl.createShader(type)
      if (!shader) return null
      gl.shaderSource(shader, source)
      gl.compileShader(shader)
      gl.attachShader(program, shader)
      return shader
    })
    gl.linkProgram(program)
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return
    gl.useProgram(program)
    const buffer = gl.createBuffer()
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW)
    const corner = gl.getAttribLocation(program, 'a')
    gl.enableVertexAttribArray(corner)
    gl.vertexAttribPointer(corner, 2, gl.FLOAT, false, 0, 0)
    gl.viewport(0, 0, canvas.width, canvas.height)
    gl.uniform2f(gl.getUniformLocation(program, 'size'), SKIN.w, SKIN.h + SLEEVE)
    gl.uniform2f(gl.getUniformLocation(program, 'photo'), SKIN.w, SKIN.h)
    const fingers = gl.getUniformLocation(program, 'g')
    const thumb = gl.getUniformLocation(program, 'thumb')

    let frame = 0
    let start = 0
    let last = 0
    let ready = false
    let onScreen = false
    let cancelled = false
    let texture: WebGLTexture | null = null

    const paint = (now: number) => {
      frame = requestAnimationFrame(paint)
      // Rests before the phone opens, because the next section is clipped to the phone's exact place.
      const amount = 1 - smooth((posRef.current - 2.2) / 0.25)
      if (now - last < 15 || (amount === 0 && !last)) return
      last = amount === 0 ? 0 : now
      start ||= now
      const time = (now - start) / 1000
      const level = amount * smooth(time / 1.5)
      const press = bump(now / 1000, pressedRef.current, 0.13, 0.5)
      const g = grip(time)
      gl.uniform4f(fingers, g.index * level, g.middle * level, g.ring * level, g.little * level)
      gl.uniform1f(thumb, (g.thumb - press * 1.3) * level)
      gl.drawArrays(gl.TRIANGLES, 0, 3)
      const turn = 0.42 * Math.sin(time * 0.62) + 0.16 * Math.sin(time * 1.27 + 1) + 0.22 * press
      const lift = 0.1 * Math.sin(time * 0.9 + 0.6)
      sway.style.transform = level ? `translateY(${(lift * level).toFixed(3)}%) rotate(${(turn * level).toFixed(3)}deg)` : ''
      sway.classList.add(s.alive)
    }
    const update = () => {
      cancelAnimationFrame(frame)
      frame = ready && onScreen ? requestAnimationFrame(paint) : 0
    }
    const observer = new IntersectionObserver(([entry]) => {
      onScreen = entry?.isIntersecting ?? false
      update()
    })
    observer.observe(canvas)
    const lost = () => {
      ready = false
      sway.classList.remove(s.alive)
      sway.style.transform = ''
      update()
    }
    canvas.addEventListener('webglcontextlost', lost)

    const skin = new window.Image()
    skin.src = '/images/home/hero/hand-skin.webp'
    const phone = sway.querySelector<HTMLImageElement>('[data-phone]')
    Promise.all([skin.decode(), phone?.decode()])
      .then(() => {
        if (cancelled || gl.isContextLost()) return
        texture = gl.createTexture()
        gl.bindTexture(gl.TEXTURE_2D, texture)
        gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true)
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, skin)
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
        ready = true
        update()
      })
      .catch(() => {})

    return () => {
      cancelled = true
      cancelAnimationFrame(frame)
      observer.disconnect()
      canvas.removeEventListener('webglcontextlost', lost)
      sway.classList.remove(s.alive)
      sway.style.transform = ''
      gl.deleteTexture(texture)
      gl.deleteBuffer(buffer)
      shaders.forEach((shader) => gl.deleteShader(shader))
      gl.deleteProgram(program)
    }
  }, [posRef, still])

  return (
    <div ref={swayRef} className={s.sway} data-testid="hero-hand">
      <Image src="/images/home/hero/hand.webp" alt={alt} width={2122} height={1414} unoptimized preload className={s.photo} />
      <canvas ref={canvasRef} width={SKIN.w} height={SKIN.h + SLEEVE} className={s.skin} aria-hidden="true" />
      <Image src="/images/home/hero/phone.webp" alt="" width={2122} height={1414} unoptimized loading="eager" className={s.phone} data-phone="" />
      {children}
    </div>
  )
}
