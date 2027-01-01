'use client'

import { useEffect, useRef, type RefObject } from 'react'
import Image from 'next/image'
import s from './hero.module.css'

const VERTEX = 'attribute vec2 a;varying vec2 v;void main(){v=a*.5+.5;gl_Position=vec4(a,0,1);}'

// The background image itself, slowly bent by two long waves. `y` is the scroll position in screens.
const FRAGMENT = `precision highp float;varying vec2 v;uniform sampler2D m;uniform vec2 c;uniform float t,y;
void main(){
  vec2 u=vec2(v.x,1.-v.y);
  vec2 w=vec2(sin(u.y*3.1+t*.42)+.6*sin(u.x*2.3-u.y*2.-t*.31),cos(u.x*2.7+t*.36)+.6*sin(u.y*3.7+u.x*1.6+t*.27));
  u=.5+(u-.5)*c/1.2+w*.036+vec2(0.,y*.05);
  vec3 k=texture2D(m,u).rgb*(1.+.05*sin(t*.5+u.x*3.));
  float n=fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453);
  gl_FragColor=vec4(k+(n-.5)*.014,1.);
}`

/** Screens scrolled after which the opening section covers the gradient completely. */
const HIDDEN_AFTER = 3.5
/** Drawn below full resolution: the image is a blur, so nobody can tell, and it keeps phones cool. */
const RESOLUTION = 0.75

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

    let frame = 0
    let last = 0
    let ready = false
    let onScreen = false
    let cancelled = false
    let texture: WebGLTexture | null = null

    const paint = (now: number) => {
      frame = requestAnimationFrame(paint)
      if (now - last < 30 || posRef.current > HIDDEN_AFTER) return
      last = now
      const w = Math.max(1, Math.round(canvas.clientWidth * RESOLUTION))
      const h = Math.max(1, Math.round(canvas.clientHeight * RESOLUTION))
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w
        canvas.height = h
        gl.viewport(0, 0, w, h)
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
      canvas.style.opacity = ''
      gl.deleteTexture(texture)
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
