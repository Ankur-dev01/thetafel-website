import { LOGO_BAR, LOGO_LEFT, LOGO_RIGHT } from '@/components/brand/logoMotion'
import { CUTLERY_SIZE, DISH_SIZE, layFork, layKnife, serveText, type Relief } from './relief'

/**
 * One plate, one cloche and the light on them: the 3D scene behind the last part of the homepage
 * (FinalScene.tsx), in plain WebGL. Lengths are in plate radii, the middle of the plate is 0, 0 and the
 * table is y = 0. Nothing here moves by itself: aim() sets up the camera and the cloche, spot() tells where a
 * point of the scene is on the screen, draw() draws it.
 */

export type Lid = { x: number; y: number; z: number; /** How far it tips back and sideways, in radians. */ pitch: number; roll: number }
export type View = {
  /** The canvas, in CSS px. */
  width: number
  height: number
  /** Where the middle of the plate is on it, and the plate's radius. */
  x: number
  y: number
  radius: number
  /** How high the camera stands, in degrees: 0 is eye level, 90 is straight above. And how far away. */
  height3d: number
  distance: number
  lid: Lid
}
export type Light = {
  /** The size of the lamp's light on the table. Large is daylight: everything is white. */
  pool: number
  /** From day, 0, to lamplight, 1. */
  night: number
  /** All the light, 0 is black. */
  power: number
  /** The orange of the button on the plate. */
  glow: number
  /** Turns the room that is mirrored in the metal. */
  look: readonly [number, number]
  /** Which of the dishes is on the plate, or -1, and how much it still trembles. */
  dish: number
  tremble: number
  clock: number
  /** How far the fork and knife are laid beside the plate, 0 to 1, and how far each is picked up. */
  laid: number
  lift: readonly [number, number]
  /** Where the lamp of the evening hangs over the table, and where the dish is touched and how much, both from above. */
  lamp: readonly [number, number]
  touch: readonly [number, number, number]
}
export type Cloche = {
  size: (width: number, height: number, density: number) => void
  aim: (view: View) => void
  spot: (point: Vector, onLid?: boolean) => { x: number; y: number; /** px per plate radius there */ scale: number }
  draw: (light: Light) => void
  /** Makes dish `i` out of a short text. Takes a moment, so not while things are moving. */
  cook: (i: number, text: string, font: string) => void
}
export type Vector = readonly [number, number, number]

/* ---------- Shapes: outlines turned around a standing axis ---------- */

const SIDES = 144
type Outline = { r: number; y: number; nr: number; ny: number }[]
type Corner = readonly [r: number, y: number]

/** A smooth line through the points (Catmull-Rom), with the direction its surface faces. */
function line(points: Corner[], parts: number, turned = false): Outline {
  const outline: Outline = []
  const at = (i: number) => points[Math.max(0, Math.min(points.length - 1, i))]
  for (let i = 0; i < points.length - 1; i++) {
    const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)]
    for (let k = 0; k < parts + (i === points.length - 2 ? 1 : 0); k++) {
      const t = k / parts
      const place = (n: 0 | 1) => 0.5 * (2 * b[n] + (c[n] - a[n]) * t + (2 * a[n] - 5 * b[n] + 4 * c[n] - d[n]) * t * t + (3 * b[n] - a[n] - 3 * c[n] + d[n]) * t ** 3)
      const slope = (n: 0 | 1) => c[n] - a[n] + 2 * (2 * a[n] - 5 * b[n] + 4 * c[n] - d[n]) * t + 3 * (3 * b[n] - a[n] - 3 * c[n] + d[n]) * t * t
      const length = (Math.hypot(slope(0), slope(1)) || 1) * (turned ? -1 : 1)
      outline.push({ r: Math.max(0, place(0)), y: place(1), nr: slope(1) / length, ny: -slope(0) / length })
    }
  }
  return outline
}

const arc = (r: number, y: number, wide: number, high: number, from: number, to: number, parts: number) =>
  Array.from({ length: parts + 1 }, (_, i): Corner => {
    const angle = from + ((to - from) * i) / parts
    return [r + wide * Math.cos(angle), y + high * Math.sin(angle)]
  })

const PLATE = line([
  [0, 0.04], [0.3, 0.04], [0.6, 0.04], [0.7, 0.041], [0.765, 0.05], [0.82, 0.071], [0.9, 0.098], [0.96, 0.115],
  [0.99, 0.12], [1.003, 0.112], [0.992, 0.1], [0.93, 0.082], [0.8, 0.046], [0.68, 0.012], [0.63, 0], [0.58, 0],
], 6, true)

/** The height of the cloche, without its knob. */
const TOP = 0.625
/** Where its edge is; the part of it that the texts disappear behind. */
export const LID_EDGE = 0.872
const DOME = line(Array.from({ length: 40 }, (_, i): Corner => {
  const angle = ((i / 39) * Math.PI) / 2
  return [0.842 * Math.max(0, Math.cos(angle)) ** 0.82, 0.052 + 0.575 * Math.sin(angle) ** 0.97]
}), 1)
const EDGE = line(arc(0.85, 0.026, 0.022, 0.026, -Math.PI, Math.PI, 18), 1)
const STEM = line([[0.128, TOP + 0.001], [0.12, TOP + 0.007], [0.09, TOP + 0.014], [0.05, TOP + 0.022], [0.032, TOP + 0.04], [0.03, TOP + 0.062], [0.04, TOP + 0.078]], 5)
const KNOB = line(arc(0, TOP + 0.132, 0.072, 0.062, -1.35, 1.57, 22), 1)

function build() {
  const points: number[] = []
  const faces: number[] = []
  const turn = (outline: Outline) => {
    const first = points.length / 6
    const count = outline.length
    for (let side = 0; side <= SIDES; side++) {
      const angle = (side / SIDES) * Math.PI * 2
      const c = Math.cos(angle)
      const z = Math.sin(angle)
      for (const { r, y, nr, ny } of outline) points.push(r * c, y, r * z, nr * c, ny, nr * z)
    }
    for (let side = 0; side < SIDES; side++) {
      for (let k = 0; k < count - 1; k++) {
        const a = first + side * count + k
        const b = a + count
        faces.push(a, a + 1, b, b, a + 1, b + 1)
      }
    }
  }
  const part = (...outlines: Outline[]) => {
    const from = faces.length
    outlines.forEach(turn)
    return { from, count: faces.length - from }
  }
  const parts = { plate: part(PLATE), lid: part(DOME, EDGE), knob: part(STEM, KNOB) }
  return { parts, points: new Float32Array(points), faces: new Uint32Array(faces) }
}

/* ---------- Shaders ---------- */

const KIND = { plate: 0, lid: 1, knob: 2 }

const HEAD = `#version 300 es
precision highp float;precision highp int;
uniform vec3 uRight,uUp,uBack,uTarget,uAt;uniform mat3 uTurn;uniform vec4 uLens;uniform vec2 uLook;
uniform float uDist,uPool,uNight,uPower,uGlow;
`

const SHARED = `${HEAD}
uniform sampler2D uLogo,uDish,uDishHigh;uniform float uServed,uTremble,uClock;uniform vec2 uLamp;uniform vec3 uTouch;out vec4 color;
const vec3 ORANGE=vec3(1.,.431,.051);
vec3 lin(vec3 c){return pow(c,vec3(2.2));}
// The brand's gradient, white, peach, orange, deep red, black: red carries furthest, then green, then blue, each
// fading along its own soft curve. So there is nowhere a step between two colours.
vec3 ramp(float t){return exp(-vec3(pow(t/1.72,4.),pow(t/1.,2.),pow(t/.62,2.)));}
vec3 table(float r){return mix(ramp(min(r,12.)/uPool),vec3(1),smoothstep(5.,22.,uPool));}
vec3 sun(){return normalize(mix(vec3(-.42,1.,-.3),vec3(.4,1.,-.44),uNight));}
// In lamplight a shadow is never grey: blue goes first, then green, and red stays.
vec3 warm(float dark){return pow(vec3(.42,.11,.03),vec3(dark));}
// How much of the light the cloche takes away at p.
float shade(vec3 p){
  vec3 l=sun(),c=uAt+uTurn*vec3(0,.3,0)-p;
  float a=dot(c,l);
  if(a<0.)return 0.;
  float d=length(c-l*a),b=.1+.3*max(uAt.y,0.)+.12*a;
  return (1.-smoothstep(.82-b,.84+b,d))*mix(.62,.5,uNight)/(1.+.5*max(uAt.y,0.));
}
float panel(vec2 q,vec2 c,vec2 h,float s){vec2 d=abs(q-c)-h;return smoothstep(s,-s,max(d.x,d.y));}
// The room that is mirrored in the metal: the gradient standing up, a large soft lamp and two narrow lights.
vec3 room(vec3 d){
  float s=sin(uLook.x),c=cos(uLook.x);d.xz=mat2(c,-s,s,c)*d.xz;
  s=sin(uLook.y);c=cos(uLook.y);d.yz=mat2(c,-s,s,c)*d.yz;
  vec3 o=lin(ramp(mix(.12,.8,uNight)+clamp(d.y,0.,1.)*2.2))*mix(1.,.8,uNight);
  vec2 q=d.xz/max(d.y,.08);
  o+=vec3(1.,.97,.93)*panel(q,vec2(-.95,.35),vec2(.5,.8),.1)*mix(1.5,.35,smoothstep(-1.3,-.35,q.x))*step(0.,d.y);
  float az=atan(d.x,d.z);
  o+=vec3(1.,.93,.84)*smoothstep(.075,.05,abs(az-1.02))*smoothstep(.04,.1,d.y)*smoothstep(.86,.7,d.y)*1.3;
  o+=vec3(1.,.6,.3)*smoothstep(.03,.012,abs(az+1.75))*smoothstep(.02,.1,d.y)*smoothstep(.9,.6,d.y)*.8;
  return o;
}
vec3 inside(float h){return lin(ramp(.28+pow(clamp(h,0.,1.),.9)*1.02));}
vec3 metal(vec3 p,vec3 n,vec3 v){
  vec3 d=reflect(-v,n),c;
  if(d.y<-.001){
    // It looks down: at the plate, its orange line, or the table.
    float t=(p.y-.06)/-d.y,r=length(p.xz+d.xz*t);
    c=lin(table(r))*mix(.8,1.,uNight);
    if(r<1.)c=mix(mix(c,vec3(.93,.9,.87),.9),lin(ORANGE),smoothstep(.01,.0,abs(r-.953)));
    else c*=mix(.35,1.,smoothstep(1.,1.25,r));
    c*=mix(.3,1.,smoothstep(0.,.3,t));
    c=mix(c,room(vec3(d.x,.001,d.z)),smoothstep(mix(2.,1.1,uNight),mix(9.,3.5,uNight),r));
  }else c=room(d);
  return c*mix(vec3(.9,.85,.82),vec3(1),pow(1.-max(dot(n,v),0.),5.));
}
// Back to screen colours; going out, the light gets warmer. A trace of noise keeps the gradients smooth.
vec3 finish(vec3 c){
  c=pow(clamp(c,0.,1.),vec3(1./2.2))*uPower*vec3(1.,mix(.35,1.,uPower),mix(.05,1.,uPower));
  return c+(fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)-.5)/200.*step(.002,uPower);
}
`

const TABLE_VERTEX = `#version 300 es
in vec2 aAt;out vec2 vAt;void main(){vAt=aAt;gl_Position=vec4(aAt,.9999,1);}`

const TABLE_FRAGMENT = `${SHARED}in vec2 vAt;uniform sampler2D uFork,uForkHigh,uKnife,uKnifeHigh;uniform float uLaid;uniform vec2 uLift;
float hash(vec2 p){return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5453);}
float noise(vec2 p){vec2 i=floor(p),f=p-i;f=f*f*f*(f*(f*6.-15.)+10.);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}
// A piece of cutlery: metal where it lies, and its shadow beside it.
void lay(sampler2D drawing,sampler2D high,vec2 at,float lift,vec3 p,vec3 v,inout vec3 c){
  vec2 size=vec2(${CUTLERY_SIZE.width.toFixed(2)},${CUTLERY_SIZE.height.toFixed(2)}),q=(p.xz-at)/size+.5;
  if(any(lessThan(q,vec2(-.2)))||any(greaterThan(q,vec2(1.2))))return;
  float s=sin(lift*.05),k=cos(lift*.05);
  q=(mat2(k,-s,s,k)*(p.xz-at)/(1.+.035*lift))/size+.5;
  vec2 o=sun().xz/size;
  float dark=.55*textureLod(drawing,q+o*(.05+.07*lift),2.5+lift).r+.35*textureLod(drawing,q+o*(.1+.1*lift),4.).r;
  c*=mix(vec3(1),vec3(.2,.09,.05),clamp(dark,0.,.85));
  float w=fwidth(q.x)*.7,on=smoothstep(.5-min(.45,w*60.),.5+min(.45,w*60.),texture(drawing,q).r);
  if(on<=0.)return;
  vec2 e=vec2(1.5/256.,1.5/1024.);
  vec2 g=vec2(textureLod(high,q+vec2(e.x,0),0.).r-textureLod(high,q-vec2(e.x,0),0.).r,textureLod(high,q+vec2(0,e.y),0.).r-textureLod(high,q-vec2(0,e.y),0.).r)/(2.*e*size);
  g*=min(.6,.78/max(length(g),.001)); // never so steep that the edge mirrors the table
  c=mix(c,metal(vec3(p.x,.08,p.z),normalize(vec3(-g.x-.16,1.,-g.y+.42*sin(q.y*5.2-1.))),v)*mix(vec3(1),lin(table(length(p.xz)*.8)),.5)*(1.-.6*shade(p)),on);
}
void main(){
  vec3 d=uRight*(vAt.x-uLens.z)/uLens.x+uUp*(vAt.y-uLens.w)/uLens.y-uBack,eye=uTarget+uBack*uDist,c;
  if(d.y<0.){
    vec3 p=eye+d*(eye.y/-d.y);
    float r=length(p.xz);
    c=lin(table(length(p.xz-uLamp*uNight)));
    if(uNight>0.){
      // Threads of linen, none quite like the next.
      float fine=smoothstep(.012,.004,fwidth(p.x));
      float light=1.+.08*fine*(noise(p.xz*vec2(11.,210.))+noise(p.xz*vec2(210.,11.)+40.)-1.);
      c*=mix(1.,light,uNight);
    }
    // The plate's shadow: close under it, and a soft one beside it. In lamplight shadows stay warm.
    float dark=(1.-smoothstep(.72,1.1,length(p.xz+sun().xz*.09)))*.5+(1.-smoothstep(.62,.99,r))*.4;
    dark+=(1.-smoothstep(.5,1.75,length(p.xz+sun().xz*.35)))*.14*(1.-uNight);
    dark+=(1.-smoothstep(.72,1.5,length(p.xz+sun().xz*.34)))*.7*uNight;
    dark=max(dark,shade(p)*.8);
    c*=mix(mix(vec3(1),vec3(.093,.043,.026),clamp(dark,0.,1.)),warm(dark*1.5),uNight);
    if(uLaid>0.){
      vec3 v=normalize(-d);
      lay(uFork,uForkHigh,vec2(-1.2,(uLaid-1.)*3.2-.03*uLift.x),uLift.x,p,v,c);
      lay(uKnife,uKnifeHigh,vec2(1.17,(1.-uLaid)*3.2-.03*uLift.y),uLift.y,p,v,c);
    }
  }else c=lin(table(12.));
  color=vec4(finish(c),1);
}`

const SOLID_VERTEX = `${HEAD}in vec3 aPos,aNor;uniform int uKind;out vec3 vPos,vNor,vObj;
void main(){
  vObj=vPos=aPos;vNor=aNor;
  if(uKind>0){vPos=uTurn*aPos+uAt;vNor=uTurn*aNor;}
  vec3 q=vPos-uTarget;
  float z=uDist-dot(q,uBack);
  gl_Position=vec4(dot(q,uRight)*uLens.x+uLens.z*z,dot(q,uUp)*uLens.y+uLens.w*z,1.0033*z-.2,z);
}`

const SOLID_FRAGMENT = `${SHARED}in vec3 vPos,vNor,vObj;uniform int uKind;
vec3 china(vec3 p,vec3 n,vec3 v){
  float r=length(p.xz);
  vec3 l=sun();
  float lit=mix(.7,1.,smoothstep(-.3,.95,dot(n,l)));
  float turned=smoothstep(.66,.94,dot(n,l))*uNight+1.-uNight;
  vec3 c=vec3(1.,.985,.96)*lit*mix(vec3(.78,.64,.54),vec3(1),turned)*lin(mix(vec3(1),ramp(length(p.xz-uLamp*uNight)/max(uPool,1.3)),.08));
  c*=mix(vec3(1),mix(vec3(.3,.18,.12),vec3(.74,.5,.3),clamp(uAt.y*3.,0.,1.)),shade(p));
  // Orange light from what is served.
  vec2 o=p.xz*vec2(1.5,2.6);
  c=mix(c,c*vec3(1.,.5,.2),uGlow*.75*exp(-dot(o,o)*1.6));
  // The dish: letters of orange glaze. First their shadow, warm where light has come through them.
  vec2 q=p.xz/${DISH_SIZE.toFixed(2)}+.5;
  float on=0.;vec3 glaze=vec3(0),up=n;
  if(uServed>0.&&n.y>0.&&max(abs(q.x-.5),abs(q.y-.5))<.5){
    // Where it is touched the letters swell.
    vec2 near=p.xz-uTouch.xy;
    q-=near*uTouch.z*.17*exp(-dot(near,near)*11.)/${DISH_SIZE.toFixed(2)};
    vec2 side=l.xz/${DISH_SIZE.toFixed(2)};
    float close=textureLod(uDish,q+side*.03,2.5).r,wide=textureLod(uDish,q+side*.085,4.5).r;
    c*=warm((close*.95+wide*.6)*uServed);
    // It trembles like jelly when it is uncovered or touched: its top more than its foot.
    vec2 e=vec2(1.5/512.,0);
    float soft=min(.45,fwidth(q.x)*512.);
    float high=textureLod(uDishHigh,q,0.).r;
    q+=uTremble*vec2(sin(p.z*7.+uClock*21.),cos(p.x*6.+uClock*18.))*(.004+high*.12);
    on=smoothstep(.5-soft,.5+soft,texture(uDish,q).r)*uServed;
    high=textureLod(uDishHigh,q,0.).r;
    vec2 g=vec2(textureLod(uDishHigh,q+e.xy,0.).r-textureLod(uDishHigh,q-e.xy,0.).r,textureLod(uDishHigh,q+e.yx,0.).r-textureLod(uDishHigh,q-e.yx,0.).r)/(2.*e.x*${DISH_SIZE.toFixed(2)});
    up=normalize(vec3(-g.x*.9,1.,-g.y*.9));
    float deep=smoothstep(.0,.019,high);
    glaze=mix(vec3(1.,.26,.02),vec3(.74,.065,.0),deep);
    // Light falls in on one side, and glows on the other.
    float into=dot(up.xz,-l.xz);
    glaze*=.62+.5*smoothstep(-.2,.95,dot(up,l));
    glaze+=vec3(1.,.28,.02)*.5*smoothstep(.0,.6,into)*(1.-.35*deep);
    vec3 d=reflect(-v,up);
    d.xz+=uLook*.5;
    vec2 w=d.xz/max(d.y,.1);
    glaze+=vec3(1.,.95,.88)*(panel(w,vec2(.6,-.68),vec2(.36,.4),.08)*1.05+panel(w,vec2(-.95,.7),vec2(.2,.5),.16)*.25);
  }
  // The glaze mirrors the room, and the cloche: the ray against half an egg.
  vec3 d=reflect(-v,n),m=mix(vec3(.95,.9,.84),room(d)*.9,mix(.3,1.,uNight)),size=vec3(.84,.59,.84);
  vec3 from=(transpose(uTurn)*(p-uAt)-vec3(0,.04,0)),along=transpose(uTurn)*d,f=from/size,a=along/size;
  float A=dot(a,a),B=dot(f,a),C=dot(f,f)-1.,D=B*B-A*C;
  if(D>0.){
    D=sqrt(D);
    float t=(-B-D)/A;
    vec3 h=from+along*t;
    if(t>0.&&h.y>0.)m=vec3(.05,.02,.01)+.5*room(reflect(d,normalize(uTurn*(h/(size*size)))));
    else{
      t=(-B+D)/A;h=from+along*t;
      if(t>0.&&h.y>0.)m=mix(m,inside(h.y/size.y*.36)*vec3(1.,1.02,.9),1.-smoothstep(.7,.8,r));
    }
  }
  c=mix(c,m,clamp(.045+.8*pow(1.-max(dot(n,v),0.),4.),0.,.75));
  c=mix(c,mix(glaze,room(reflect(-v,up)),.06+.5*pow(1.-max(dot(up,v),0.),4.)),on);
  // The line around the edge, and the logo on the rim.
  float w=fwidth(r),mark=smoothstep(.948-w,.948,r)*smoothstep(.96+w,.96,r)*step(0.,n.y);
  vec2 g=(p.xz-vec2(0,.872))/.062;
  if(max(abs(g.x),abs(g.y))<1.)mark=max(mark,texture(uLogo,g*.5+.5).a*uNight);
  return mix(c,lin(ORANGE)*lit*mix(.7,1.,turned),mark);
}
void main(){
  vec3 v=normalize(uTarget+uBack*uDist-vPos),n=normalize(vNor),c;
  if(uKind==${KIND.plate})c=china(vPos,dot(n,v)<0.?-n:n,v);
  else if(uKind==${KIND.lid}&&!gl_FrontFacing){
    n=-n;
    float h=(vObj.y-.05)/.575;
    vec3 d=reflect(-v,n);
    c=inside(h)*mix(.72,1.12,smoothstep(-.2,.9,dot(n,normalize(vec3(.2,-.5,.9)))));
    c+=.1*room(vec3(d.x,abs(d.y),d.z))*vec3(1.,.5,.1)+vec3(1.,.55,.2)*uGlow*.25*exp(-h*3.);
  }else c=metal(vPos,n,v);
  color=vec4(finish(c),1);
}`

/* ---------- The scene ---------- */

/** What the camera looks at. */
const TARGET: Vector = [0, 0.06, 0]
const dot = (a: Vector, b: Vector) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]

/** The logo in white, for the rim of the plate. */
function drawLogo() {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 256
  const pen = canvas.getContext('2d')
  if (pen) {
    pen.scale(0.37, 0.37)
    pen.translate(22, 54)
    pen.fillStyle = '#fff'
    for (const path of [LOGO_BAR, LOGO_LEFT, LOGO_RIGHT]) pen.fill(new Path2D(path))
  }
  return canvas
}

/** Returns null where the browser cannot draw it. */
export function createCloche(canvas: HTMLCanvasElement): Cloche | null {
  const gl = canvas.getContext('webgl2', { antialias: true, alpha: false, powerPreference: 'high-performance' })
  if (!gl) return null

  const compile = (vertex: string, fragment: string) => {
    const program = gl.createProgram()
    for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]] as const) {
      const shader = gl.createShader(type)
      if (!shader) return null
      gl.shaderSource(shader, source)
      gl.compileShader(shader)
      gl.attachShader(program, shader)
    }
    gl.linkProgram(program)
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null
    const places = new Map<string, WebGLUniformLocation | null>()
    const at = (name: string) => {
      if (!places.has(name)) places.set(name, gl.getUniformLocation(program, name))
      return places.get(name) ?? null
    }
    return { program, at }
  }
  const table = compile(TABLE_VERTEX, TABLE_FRAGMENT)
  const solid = compile(SOLID_VERTEX, SOLID_FRAGMENT)
  if (!table || !solid) return null

  const store = (program: WebGLProgram, points: Float32Array, stride: number, fields: [string, number, number][], faces?: Uint32Array) => {
    const array = gl.createVertexArray()
    gl.bindVertexArray(array)
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
    gl.bufferData(gl.ARRAY_BUFFER, points, gl.STATIC_DRAW)
    if (faces) {
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer())
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, faces, gl.STATIC_DRAW)
    }
    for (const [name, size, offset] of fields) {
      const place = gl.getAttribLocation(program, name)
      if (place < 0) continue
      gl.enableVertexAttribArray(place)
      gl.vertexAttribPointer(place, size, gl.FLOAT, false, stride, offset)
    }
    return array
  }
  const { parts, points, faces } = build()
  const everywhere = store(table.program, new Float32Array([-1, -1, 3, -1, -1, 3]), 0, [['aAt', 2, 0]])
  const shapes = store(solid.program, points, 24, [['aPos', 3, 0], ['aNor', 3, 12]], faces)

  const texture = (fill: () => void, mipmaps: boolean) => {
    const made = gl.createTexture()
    gl.activeTexture(gl.TEXTURE0)
    gl.bindTexture(gl.TEXTURE_2D, made)
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1)
    fill()
    if (mipmaps) gl.generateMipmap(gl.TEXTURE_2D)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mipmaps ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
    return made
  }
  const load = ({ drawing, heights, columns, rows }: Relief) => ({
    flat: texture(() => gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, gl.RED, gl.UNSIGNED_BYTE, drawing), true),
    high: texture(() => gl.texImage2D(gl.TEXTURE_2D, 0, gl.R16F, columns, rows, 0, gl.RED, gl.FLOAT, heights), false),
  })
  const logo = texture(() => gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, drawLogo()), true)
  const fork = load(layFork())
  const knife = load(layKnife())
  const dishes: ReturnType<typeof load>[] = []
  const show = (place: WebGLUniformLocation | null, slot: number, picture: WebGLTexture) => {
    gl.activeTexture(gl.TEXTURE0 + slot)
    gl.bindTexture(gl.TEXTURE_2D, picture)
    gl.uniform1i(place, slot)
  }

  let camera = { x: 0, y: 0, focus: 1, distance: 5, up: [0, 1, 0] as Vector, back: [0, 0, 1] as Vector, lens: [1, 1, 0, 0] }
  let turn = [1, 0, 0, 0, 1, 0, 0, 0, 1] // column by column
  let at: Vector = [0, 0, 0]

  return {
    size(width, height, density) {
      canvas.width = Math.round(width * density)
      canvas.height = Math.round(height * density)
    },

    aim({ width, height, x, y, radius, height3d, distance, lid }) {
      const angle = (height3d * Math.PI) / 180
      const focus = radius * distance
      camera = {
        x, y, focus, distance,
        up: [0, Math.cos(angle), -Math.sin(angle)],
        back: [0, Math.sin(angle), Math.cos(angle)],
        lens: [(2 * focus) / width, (2 * focus) / height, (2 * x) / width - 1, 1 - (2 * y) / height],
      }
      const [cp, sp, cr, sr] = [Math.cos(lid.pitch), Math.sin(lid.pitch), Math.cos(lid.roll), Math.sin(lid.roll)]
      turn = [cr, sr, 0, -sr * cp, cr * cp, sp, sr * sp, -cr * sp, cp]
      at = [lid.x, lid.y, lid.z]
    },

    spot(point, onLid = false) {
      const place = (i: 0 | 1 | 2) => (onLid ? turn[i] * point[0] + turn[3 + i] * point[1] + turn[6 + i] * point[2] + at[i] : point[i]) - TARGET[i]
      const from: Vector = [place(0), place(1), place(2)]
      const scale = camera.focus / (camera.distance - dot(from, camera.back))
      return { x: camera.x + from[0] * scale, y: camera.y - dot(from, camera.up) * scale, scale }
    },

    cook(i, text, font) {
      const old = dishes[i]
      if (old) for (const picture of [old.flat, old.high]) gl.deleteTexture(picture)
      dishes[i] = load(serveText(text, font, 0.5 + i * 1.3))
    },

    draw({ pool, night, power, glow, look, dish, tremble, clock, laid, lift, lamp, touch }) {
      const served = dishes[dish]
      gl.viewport(0, 0, canvas.width, canvas.height)
      gl.clear(gl.DEPTH_BUFFER_BIT)
      for (const { program, at: place } of [table, solid]) {
        gl.useProgram(program)
        gl.uniform3f(place('uRight'), 1, 0, 0)
        gl.uniform3fv(place('uUp'), camera.up)
        gl.uniform3fv(place('uBack'), camera.back)
        gl.uniform3fv(place('uTarget'), TARGET)
        gl.uniform4fv(place('uLens'), camera.lens)
        gl.uniform1f(place('uDist'), camera.distance)
        gl.uniform3fv(place('uAt'), at)
        gl.uniformMatrix3fv(place('uTurn'), false, turn)
        gl.uniform1f(place('uPool'), pool)
        gl.uniform1f(place('uNight'), night)
        gl.uniform1f(place('uPower'), power)
        gl.uniform1f(place('uGlow'), glow)
        gl.uniform2fv(place('uLook'), look)
        gl.uniform1f(place('uServed'), served ? 1 : 0)
        gl.uniform1f(place('uTremble'), tremble)
        gl.uniform1f(place('uClock'), clock)
        gl.uniform1f(place('uLaid'), laid)
        gl.uniform2fv(place('uLift'), lift)
        gl.uniform2fv(place('uLamp'), lamp)
        gl.uniform3fv(place('uTouch'), touch)
        show(place('uLogo'), 0, logo)
        show(place('uDish'), 1, (served ?? fork).flat)
        show(place('uDishHigh'), 2, (served ?? fork).high)
        show(place('uFork'), 3, fork.flat)
        show(place('uForkHigh'), 4, fork.high)
        show(place('uKnife'), 5, knife.flat)
        show(place('uKnifeHigh'), 6, knife.high)
      }
      gl.disable(gl.DEPTH_TEST)
      gl.useProgram(table.program)
      gl.bindVertexArray(everywhere)
      gl.drawArrays(gl.TRIANGLES, 0, 3)
      gl.enable(gl.DEPTH_TEST)
      gl.useProgram(solid.program)
      gl.bindVertexArray(shapes)
      for (const name of ['lid', 'knob', 'plate'] as const) {
        gl.uniform1i(solid.at('uKind'), KIND[name])
        gl.drawElements(gl.TRIANGLES, parts[name].count, gl.UNSIGNED_INT, parts[name].from * 4)
      }
    },
  }
}
