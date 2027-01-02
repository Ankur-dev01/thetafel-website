'use client'

import { useEffect, useRef, type RefObject } from 'react'
import Image from 'next/image'
import { createFluid, REACH, type Fluid } from './fluid'
import s from './hero.module.css'

const VERTEX = 'attribute vec2 a;varying vec2 v;void main(){v=a*.5+.5;gl_Position=vec4(a,0,1);}'

// The background image itself, slowly bent by two long waves and carried along by the liquid that the
// cursor stirs (fluid.ts). `y` is the scroll position in screens, `g` the liquid's grid.
const FRAGMENT = `precision highp float;varying vec2 v;uniform sampler2D m,f;uniform vec2 c,g;uniform float t,y;
vec3 pool(vec2 p){
  // The grid is coarse: weigh 16 cells, in four reads, for a surface without corners.
  p=p*g-.5;vec2 i=floor(p),a=p-i,b=1.-a;
  vec2 w0=b*b*b/6.,w1=2./3.-.5*a*a*(2.-a),w3=a*a*a/6.,w2=1.-w0-w1-w3,s0=w0+w1,s1=w2+w3;
  vec2 p0=(i-.5+w1/s0)/g,p1=(i+1.5+w3/s1)/g;
  return (texture2D(f,p0).xyz*s0.x+texture2D(f,vec2(p1.x,p0.y)).xyz*s1.x)*s0.y
    +(texture2D(f,vec2(p0.x,p1.y)).xyz*s0.x+texture2D(f,p1).xyz*s1.x)*s1.y;
}
void main(){
  vec2 u=vec2(v.x,1.-v.y);
  vec3 q=pool(u);
  vec2 e=1.5/g;
  vec2 slope=vec2(pool(u+vec2(e.x,0.)).z-pool(u-vec2(e.x,0.)).z,pool(u+vec2(0.,e.y)).z-pool(u-vec2(0.,e.y)).z);
  u+=(q.xy-.50196)*2.*REACH*vec2(1.,g.x/g.y);
  vec2 w=vec2(sin(u.y*3.1+t*.42)+.6*sin(u.x*2.3-u.y*2.-t*.31),cos(u.x*2.7+t*.36)+.6*sin(u.y*3.7+u.x*1.6+t*.27));
  u=.5+(u-.5)*c/1.2+w*.036+vec2(0.,y*.05);
  vec3 k=texture2D(m,u).rgb*(1.+.05*sin(t*.5+u.x*3.));
  k+=vec3(.62,.15,.02)*q.z*q.z*.55+vec3(1.,.5,.2)*max(0.,dot(slope,vec2(.5,.86)))*.35;
  float n=fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453);
  gl_FragColor=vec4(k+(n-.5)*.014,1.);
}`.replace('REACH', REACH.toFixed(2))

/** Screens scrolled after which the opening section covers the gradient completely. */
const HIDDEN_AFTER = 3.5
/** Drawn below full resolution: the image is a blur, so nobody can tell, and it keeps phones cool. */
const RESOLUTION = 0.75

/** Cells along the longest side of the liquid's grid. */
const CELLS = 84

type Props = { posRef: RefObject<number>; still: boolean }

/** Hero background. Without WebGL, or when reduced motion is requested, the plain image stays. */
export default function HeroGradient({ posRef, still }: Props) {
  const imageRef = useRef<HTMLImageElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = canvasRef.current
    const image = imageRef.current
    if (still || !canvas || !image) return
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
    const crop = gl.getUniformLocation(program, 'c')
    const time = gl.getUniformLocation(program, 't')
    const scrolled = gl.getUniformLocation(program, 'y')
    const grid = gl.getUniformLocation(program, 'g')
    gl.uniform1i(gl.getUniformLocation(program, 'm'), 0)
    gl.uniform1i(gl.getUniformLocation(program, 'f'), 1)

    let frame = 0
    let last = 0
    let ready = false
    let onScreen = false
    let cancelled = false
    let texture: WebGLTexture | null = null
    let fluid: Fluid | null = null
    /** Where the cursor was, in parts of the background, and when. */
    let was: { x: number; y: number; at: number } | null = null

    const smooth = () => {
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
    }
    const surface = gl.createTexture()
    gl.activeTexture(gl.TEXTURE1)
    gl.bindTexture(gl.TEXTURE_2D, surface)
    smooth()
    gl.activeTexture(gl.TEXTURE0)

    const pour = (width: number, height: number) => {
      const cell = Math.max(width, height) / CELLS
      const nx = Math.round(width / cell)
      const ny = Math.round(height / cell)
      if (fluid?.nx !== nx || fluid.ny !== ny) fluid = createFluid(nx, ny)
      gl.uniform2f(grid, nx, ny)
      show()
    }
    const show = () => {
      if (!fluid) return
      gl.activeTexture(gl.TEXTURE1)
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, fluid.nx, fluid.ny, 0, gl.RGBA, gl.UNSIGNED_BYTE, fluid.picture())
      gl.activeTexture(gl.TEXTURE0)
    }

    const onMove = (e: PointerEvent) => {
      const box = canvas.getBoundingClientRect()
      const now = { x: (e.clientX - box.left) / box.width, y: (e.clientY - box.top) / box.height, at: e.timeStamp }
      const gap = was ? (now.at - was.at) / 1000 : 1
      if (fluid && was && gap < 0.4) {
        const [nx, ny] = [fluid.nx, fluid.ny]
        const time = Math.max(gap, 0.008)
        let px = ((now.x - was.x) * nx) / time
        let py = ((now.y - was.y) * ny) / time
        const speed = Math.hypot(px, py)
        const most = CELLS * 0.9
        if (speed > most) {
          px *= most / speed
          py *= most / speed
        }
        fluid.stir(was.x * nx, was.y * ny, now.x * nx, now.y * ny, px, py, CELLS * 0.062, Math.min(0.3, speed / CELLS * 0.35))
      }
      was = now
    }
    const onDown = (e: PointerEvent) => {
      const box = canvas.getBoundingClientRect()
      fluid?.drop(((e.clientX - box.left) / box.width) * fluid.nx, ((e.clientY - box.top) / box.height) * fluid.ny, CELLS * 0.085, CELLS * 1.1)
    }
    const stage = canvas.closest('section')
    stage?.addEventListener('pointermove', onMove, { passive: true })
    stage?.addEventListener('pointerdown', onDown, { passive: true })

    const paint = (now: number) => {
      frame = requestAnimationFrame(paint)
      if (posRef.current > HIDDEN_AFTER) return
      // The slow waves are fine at 30 pictures a second, the liquid needs all of them.
      if (!fluid?.moving() && now - last < 30) return
      const passed = Math.min((now - last) / 1000, 0.05)
      last = now
      const w = Math.max(1, Math.round(canvas.clientWidth * RESOLUTION))
      const h = Math.max(1, Math.round(canvas.clientHeight * RESOLUTION))
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w
        canvas.height = h
        gl.viewport(0, 0, w, h)
        pour(w, h)
      }
      if (fluid?.moving()) {
        fluid.step(passed)
        show()
      }
      const screen = w / h
      const picture = image.naturalWidth / image.naturalHeight
      gl.uniform2f(crop, Math.min(1, screen / picture), Math.min(1, picture / screen))
      gl.uniform1f(time, now / 1000)
      gl.uniform1f(scrolled, posRef.current)
      gl.drawArrays(gl.TRIANGLES, 0, 3)
      canvas.style.opacity = '1'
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

    // A phone can drop the WebGL context while the page is in the background: show the image again.
    const lost = () => {
      ready = false
      canvas.style.opacity = '0'
      update()
    }
    canvas.addEventListener('webglcontextlost', lost)

    image
      .decode()
      .then(() => {
        if (cancelled || gl.isContextLost()) return
        texture = gl.createTexture()
        gl.bindTexture(gl.TEXTURE_2D, texture)
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, image)
        smooth()
        ready = true
        update()
      })
      .catch(() => {})

    return () => {
      cancelled = true
      cancelAnimationFrame(frame)
      observer.disconnect()
      canvas.removeEventListener('webglcontextlost', lost)
      stage?.removeEventListener('pointermove', onMove)
      stage?.removeEventListener('pointerdown', onDown)
      canvas.style.opacity = ''
      gl.deleteTexture(texture)
      gl.deleteTexture(surface)
      gl.deleteBuffer(buffer)
      shaders.forEach((shader) => gl.deleteShader(shader))
      gl.deleteProgram(program)
    }
  }, [posRef, still])

  return (
    <div className={s.bg} data-testid="hero-bg">
      <Image ref={imageRef} src="/images/home/hero/bg.webp" alt="" fill sizes="100vw" unoptimized loading="eager" fetchPriority="high" />
      <canvas ref={canvasRef} aria-hidden="true" />
    </div>
  )
}
