/**
 * The 3D scene of the footer, in plain WebGL 2: the name TAFEL as black lacquered letters on a black mirror of a
 * floor, and behind them one lamp on a cord. Its light comes through between the letters, over the floor and
 * through the air. There are no meshes: for every pixel the shader looks where its line of sight ends up.
 *
 * Lengths are in letter heights. The floor is y = 0, the fronts of the letters are in the plane z = 0, and the
 * viewer is on the side of +z.
 */

/** The letters of the brand's heavy wordmark, y downwards; the second part of the A is its hole. */
const LETTERS: number[][][] = [
  [[0, 0, 301, 0, 301, 82.1, 196.2, 82.1, 196.2, 380.3, 104.4, 380.3, 104.4, 82.1, 0, 82.1]],
  [
    [431.4, -23.9, 631.9, 380.3, 527.6, 380.3, 492, 307, 370.6, 307, 335.2, 380.3, 231.5, 380.3],
    [431.4, 139.6, 389.3, 236.9, 473.8, 236.9],
  ],
  [[655.4, 0, 886.3, 0, 886.3, 78.8, 743.4, 78.8, 743.4, 153.8, 880.9, 153.8, 880.9, 227.7, 743.4, 227.7, 743.4, 380.3, 655.4, 380.3]],
  [[939.4, 0, 1192.1, 0, 1192.1, 75.5, 1027.4, 75.5, 1027.4, 143.4, 1181.2, 143.4, 1181.2, 217.3, 1027.4, 217.3, 1027.4, 304.8, 1192.1, 304.8, 1192.1, 380.3, 939.4, 380.3]],
  [[1250.5, 0, 1342.3, 0, 1342.3, 301.6, 1495, 301.6, 1495, 380.3, 1250.5, 380.3]],
]
const CAP = 380.3
const WIDTH = 1495
const SHAPES = LETTERS.map((parts) => parts.map((part) => part.map((v, i) => (i % 2 ? (CAP - v) / CAP : (v - WIDTH / 2) / CAP))))

export const WORD = { width: WIDTH / CAP }
/** Of every letter: its middle and half its width. */
export const PLACES = SHAPES.map(([outline]) => {
  const xs = outline.filter((_, i) => i % 2 === 0)
  const [from, to] = [Math.min(...xs), Math.max(...xs)]
  return { x: (from + to) / 2, half: (to - from) / 2 }
})

/** The edges of all letters, as x, y, dx, dy from the middle of the letter's foot, and where each letter starts in the list. */
const EDGES = SHAPES.map((parts, n) =>
  parts.flatMap((part) =>
    Array.from({ length: part.length / 2 }, (_, i) => {
      const j = (i * 2 + 2) % part.length
      const [x, y] = [part[i * 2] - PLACES[n].x, part[i * 2 + 1]]
      return [x, y, part[j] - PLACES[n].x - x, part[j + 1] - y] as const
    })))
const STARTS = EDGES.reduce((list, edges) => [...list, list[list.length - 1] + edges.length], [0])

/** Each letter has a square tile in which every point holds its distance to the edge, negative inside. */
const TILE = { size: 1.44, below: 0.22, cells: 320 }

function distances(): Float32Array {
  const { size, below, cells } = TILE
  const out = new Float32Array(cells * LETTERS.length * cells)
  EDGES.forEach((edges, n) => {
    for (let row = 0; row < cells; row++) {
      const py = ((row + 0.5) / cells) * size - below
      for (let column = 0; column < cells; column++) {
        const px = ((column + 0.5) / cells - 0.5) * size
        let nearest = 9
        let inside = false
        for (const [x, y, dx, dy] of edges) {
          const ax = px - x
          const ay = py - y
          const t = Math.min(1, Math.max(0, (ax * dx + ay * dy) / (dx * dx + dy * dy)))
          nearest = Math.min(nearest, (ax - dx * t) ** 2 + (ay - dy * t) ** 2)
          if (ay >= 0 !== ay - dy >= 0 && ax < (dx * ay) / dy) inside = !inside
        }
        out[row * cells * LETTERS.length + n * cells + column] = Math.sqrt(nearest) * (inside ? -1 : 1)
      }
    }
  })
  return out
}

const list = (values: number[]) => `float[5](${values.map((value) => value.toFixed(4)).join(',')})`

const VERTEX = `#version 300 es
void main(){gl_Position=vec4(vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.),0,1);}`

const FIELD_SIZE = [768, 320]

/** What the passes share. The first draws how far every point is from the letters as they stand now, the second the air. */
const COMMON = `#version 300 es
precision highp float;precision highp int;
uniform sampler2D uTiles,uField,uAir;
uniform vec3 uPlace; // of the middle of the word on the screen, and a letter height, in pixels
uniform vec3 uEye,uLamp;uniform vec2 uCord,uSize;uniform float uPower,uEdge,uRaised[5];
uniform vec4 uEdges[${STARTS[LETTERS.length]}];
out vec4 color;
const int STARTS[6]=int[6](${STARTS.join(',')});
const float X[5]=${list(PLACES.map((place) => place.x))};
const float HALF[5]=${list(PLACES.map((place) => place.half))};
const float DEEP=.26,GLOBE=.15;

// The brand's gradient as light: a little of it is deep red, more is orange, a lot is white.
vec3 glow(float x){x*=2.3;return 1.-exp(-vec3(x,.14*pow(x,1.45),.011*pow(x,2.5)));}

// 1 where d is under 0, 0 above it, over the width of a pixel.
float cut(float d,float w){return clamp(.5-d/(w*1.6),0.,1.);}
// How far p is from the nearest letter, seen from the front.
float letters(vec2 p){
  float d=9.;
  for(int i=0;i<5;i++){
    vec2 q=p-vec2(X[i],uRaised[i]),b=max(abs(q-vec2(0,.535))-vec2(HALF[i],.535),0.);
    if(dot(b,b)>d*abs(d))continue;
    vec2 c=clamp(q,vec2(-.715,-.215),vec2(.715,1.215));
    d=min(d,textureLod(uTiles,vec2((c.x/${TILE.size}+.5+float(i))/5.,(c.y+${TILE.below})/${TILE.size}),0.).r+length(q-c));
  }
  return d;
}
// The same from the first pass: good to about a third of a letter, and one look instead of five.
const vec4 FIELD=vec4(-2.9,-.3,5.8,2.4);const float REACH=.7;
float near(vec2 p){return (textureLod(uField,(p-FIELD.xy)/FIELD.zw,0.).r-.5)*REACH;}
vec2 away(vec2 p){
  const vec2 e=vec2(.006,0);
  return normalize(vec2(letters(p+e.xy)-letters(p-e.xy),letters(p+e.yx)-letters(p-e.yx))+1e-5);
}
// How much of the lamp p can see past the letters. Further from a letter its shadow is softer.
float open(vec3 p,int steps){
  // Between two looks along the depth of the letters the line moves sideways; the softness has to bridge that.
  float v=1.,gap=steps>1?length(uLamp.xy-p.xy)/(p.z-uLamp.z)*DEEP/float(steps-1)*.5:0.;
  for(int k=0;k<steps;k++){
    float z=-DEEP*(steps==1?.5:float(k)/float(steps-1));
    if(p.z<z+.002)continue;
    float t=(z-p.z)/(uLamp.z-p.z),soft=.004+GLOBE*t*.9+gap*1.5;
    v=min(v,smoothstep(-soft,soft,near(mix(p,uLamp,t).xy)));
  }
  return v;
}
float grain(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}
vec3 sight(){return normalize(vec3((gl_FragCoord.xy-uPlace.xy)/uPlace.z,0)-uEye);}
float floorAt(vec3 rd){return rd.y<-.0005?uEye.y/-rd.y:60.;}
`

const FIELD = `
void main(){color=vec4(letters(gl_FragCoord.xy/vec2(${FIELD_SIZE.join(',')})*FIELD.zw+FIELD.xy)/REACH+.5);}`

/** The air in front of the letters, with the beams between them. It is soft, so a quarter of the sharpness will do. */
const AIR = `
void main(){
  const int N=22;
  vec3 rd=sight();
  float start=(1.7-uEye.z)/rd.z,end=min((-.01-uEye.z)/rd.z,floorAt(rd)),j=grain(gl_FragCoord.xy),air=0.;
  if(end>start)for(int i=0;i<N;i++){
    vec3 p=uEye+rd*mix(start,end,(float(i)+.25+.5*j)/float(N)),l=uLamp-p;
    air+=open(p,1)/dot(l,l);
  }
  color=vec4(sqrt(.15*max(air*(end-start),0.)/float(N)*.5)+(j-.5)/255.);
}`

const SCENE = `
float onFloor(vec3 p){
  vec3 l=uLamp-p;float d=dot(l,l);
  return 2.1*uLamp.y/(d*sqrt(d))*open(p,3);
}
// The light that hangs in the air along a line, from a to b, with nothing in between.
float haze(vec3 ro,vec3 rd,float a,float b){
  vec3 o=uLamp-ro;float m=dot(o,rd),h=sqrt(max(dot(o,o)-m*m,.0004));
  return .27/(h*(1.+.26*h*h))*(atan((b-m)/h)-atan((a-m)/h));
}
// What is behind the letters: the globe, its cord and the haze around it. The second number is how solid that is.
vec2 behind(vec3 ro,vec3 rd,float from,float to,float pixel){
  // At the height of the eyes the room is never quite dark, so every letter stands out.
  float x=haze(ro,rd,from,to)+.07*exp(-34.*rd.y*rd.y);
  vec3 o=uLamp-ro;float m=dot(o,rd),h=sqrt(max(dot(o,o)-m*m,0.)),w=pixel*max(m,1.);
  vec2 q=ro.xy+rd.xy*((uLamp.z-ro.z)/rd.z)-uLamp.xy;
  // Nothing of it can be seen in what lies behind the viewer, or behind what this line ends at.
  float there=step(0.,m)*step(m,to);
  float line=abs(q.x-uCord.x*q.y),up=smoothstep(0.,.02,q.y-GLOBE);
  float cord=cut(line-.0055,w)*up*there,cap=cut(max(line-.045,abs(q.y-GLOBE-.012)-.034),w)*there;
  x*=1.-.9*max(cord,cap);
  x+=.16*cord*exp(-q.y*1.1);
  float on=cut(h-GLOBE,w)*there*(1.-cap);
  return vec2(mix(x,7.*(1.-.55*pow(h/GLOBE,3.)),on),max(on,max(cord,cap)));
}
// The letters. Gives how much of the pixel they cover, and their light.
vec2 letter(vec3 ro,vec3 rd,float pixel,bool mirrored){
  float t=-ro.z/rd.z;
  vec3 p=ro+rd*t;
  if(t<0.||abs(p.x)>2.6||p.y>2.8||p.y<-.4)return vec2(0);
  vec2 slope=rd.xy/-rd.z;
  float w=pixel*max(t,3.),s=letters(p.xy),front=p.y<0.?0.:cut(s,w);
  vec3 l;float d_,x=0.,cover=front;
  if(front<1.){
    // Past the front: along the side of a letter, if the line of sight crosses one before its back.
    vec2 d=slope*DEEP,n=vec2(0);float first=2.;
    for(int i=0;i<5;i++){
      vec2 q=p.xy-vec2(X[i],uRaised[i]),b=abs(q+d*.5-vec2(0,.535))-vec2(HALF[i],.535)-abs(d)*.5;
      if(max(b.x,b.y)>0.)continue;
      for(int k=STARTS[i];k<STARTS[i+1];k++){
        vec4 e=uEdges[k];vec2 a=e.xy-q;
        float den=d.x*e.w-d.y*e.z,t=(a.x*e.w-a.y*e.z)/den,u=(a.x*d.y-a.y*d.x)/den;
        if(t>=0.&&t<first&&u>=0.&&u<=1.){first=t;n=vec2(e.w,-e.z);}
      }
    }
    float back=cut(letters(p.xy+d),w);
    if(first<=1.||back>0.){
      if(first>1.){first=1.;n=away(p.xy+d);}
      n=normalize(n);if(dot(n,d)>0.)n=-n;
      vec3 at=vec3(p.xy+d*first,-DEEP*first);
      if(at.y>=0.){
        l=uLamp-at;d_=length(l);l/=d_;
        float lit=max(dot(vec3(n,0),l),0.);
        x=1.5*lit/(d_*d_)+.9*pow(max(dot(reflect(rd,vec3(n,0)),l),0.),24.)/d_;
        // The far edge of the side catches most.
        x=x*(.35+.65*smoothstep(0.,1.,first))+.03;
        cover=max(front,first<1.?1.:back);
      }
    }
  }
  if(front>0.){
    // The front: black lacquer, its edge rounded off.
    float round=smoothstep(-.026,-.002,s);
    vec2 n2=round>0.?away(p.xy):vec2(0);
    vec3 n=normalize(vec3(n2*round*1.5,1.));
    l=uLamp-p;d_=length(l);l/=d_;
    float f=1.1*max(dot(n,l),0.)/(d_*d_);
    f+=round*.55*pow(max(dot(reflect(rd,n),l)+.28,0.),5.)/(d_*.8);
    vec3 m=reflect(rd,n);
    // It mirrors the lit floor in front of it, and a faint evening sky.
    float shine=.06+.5*pow(1.-max(dot(-rd,n),0.),3.);
    if(!mirrored&&m.y<-.01){vec3 g=p+m*(p.y/-m.y);f+=shine*min(onFloor(g),3.)*1.4;}
    // And a soft band of light that slides over the lacquer with the lamp.
    f+=.028+.05*exp(-p.y*3.5)+.055*exp(-pow((p.x-uLamp.x*.6-uEye.x*2.+p.y*.7-.35)/.55,2.));
    x=mix(x,f,front);
  }
  return vec2(x,cover);
}
void main(){
  vec3 rd=sight();
  float pixel=1./(uPlace.z*uEye.z),far=60.,x;
  vec2 word=letter(uEye,rd,pixel,false);
  float bottom=floorAt(rd);
  vec3 ground=uEye+rd*bottom;
  float past=(-DEEP-uEye.z)/rd.z;
  vec2 back=behind(uEye,rd,past,max(bottom,past),pixel);
  x=back.x;
  if(bottom<far){
    // The floor: what it mirrors, and the light that falls on it.
    vec3 up=vec3(rd.x,-rd.y,rd.z);
    float f=.1+.9*pow(1.-up.y,7.);
    float beyond=max((-DEEP-ground.z)/rd.z,0.);
    float m=behind(ground,up,beyond,far,pixel).x;
    if(ground.z>-DEEP){vec2 other=letter(ground+vec3(0,.0001,0),up,pixel*2.,true);m=mix(m,other.x,other.y);}
    x+=(onFloor(ground)*.62+m*f)*(1.-smoothstep(12.,far,bottom))*(1.-back.y);
    if(ground.z>0.)word.y=0.;
  }
  x=mix(x,word.x,word.y);
  float air=textureLod(uAir,gl_FragCoord.xy/uSize,0.).r;
  x+=air*air*2.;
  x*=uPower*smoothstep(0.,1.,uEdge<0.?1.:clamp((uEdge-gl_FragCoord.y)/(uPlace.z*1.2),0.,1.));
  color=vec4(glow(x)+(grain(gl_FragCoord.yx+7.)-.5)/200.,1);
}`

export type FooterView = {
  /** Where the middle of the word stands on the floor, and the height of its letters, in CSS pixels from the top left. */
  x: number
  y: number
  size: number
  eye: readonly [number, number, number]
  lamp: readonly [number, number, number]
  /** How far the cord leans. */
  cord: number
  power: number
  /** How far every letter is above its place on the floor, or under it. */
  raised: ArrayLike<number>
  /** Above this, in CSS pixels from the top, the scene is still dark; negative for nowhere. */
  edge: number
}

export type FooterScene = {
  resize: (width: number, height: number, density: number) => void
  draw: (view: FooterView) => void
}

/** Null where the browser has no WebGL 2. */
export function createFooterScene(canvas: HTMLCanvasElement): FooterScene | null {
  const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, powerPreference: 'high-performance' })
  if (!gl) return null
  const NAMES = ['uTiles', 'uField', 'uAir', 'uPlace', 'uSize', 'uEye', 'uLamp', 'uCord', 'uPower', 'uEdge', 'uRaised', 'uEdges'] as const
  const build = (main: string) => {
    const program = gl.createProgram()
    for (const [type, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, COMMON + main]] as const) {
      const shader = gl.createShader(type)
      if (!shader) return null
      gl.shaderSource(shader, source)
      gl.compileShader(shader)
      gl.attachShader(program, shader)
    }
    gl.linkProgram(program)
    return program
  }
  // All are started before the first is waited for, so the browser can work on them at the same time.
  const programs = [FIELD, AIR, SCENE].map(build)
  const passes = programs.flatMap((program) =>
    program && gl.getProgramParameter(program, gl.LINK_STATUS)
      ? [{ program, at: Object.fromEntries(NAMES.map((name) => [name, gl.getUniformLocation(program, name)])) as Record<(typeof NAMES)[number], WebGLUniformLocation | null> }]
      : [])
  if (passes.length < 3) return null

  const texture = (unit: number) => {
    const made = gl.createTexture()
    gl.activeTexture(gl.TEXTURE0 + unit)
    gl.bindTexture(gl.TEXTURE_2D, made)
    for (const [name, value] of [
      [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR],
      [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE],
    ]) gl.texParameteri(gl.TEXTURE_2D, name, value)
    return made
  }
  texture(0)
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.R16F, TILE.cells * LETTERS.length, TILE.cells, 0, gl.RED, gl.FLOAT, distances())
  const [field, mist] = [1, 2].map(texture)
  const targets = [field, mist].map((made) => {
    gl.bindTexture(gl.TEXTURE_2D, made)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, FIELD_SIZE[0], FIELD_SIZE[1], 0, gl.RGBA, gl.UNSIGNED_BYTE, null)
    const buffer = gl.createFramebuffer()
    gl.bindFramebuffer(gl.FRAMEBUFFER, buffer)
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, made, 0)
    return buffer
  })
  const air = { width: 0, height: 0 }
  gl.bindVertexArray(gl.createVertexArray())
  for (const { program, at } of passes) {
    gl.useProgram(program)
    gl.uniform1i(at.uTiles, 0)
    gl.uniform1i(at.uField, 1)
    gl.uniform1i(at.uAir, 2)
    gl.uniform4fv(at.uEdges, EDGES.flat(2))
  }

  let sharp = 1
  return {
    resize(width, height, density) {
      sharp = density
      const [w, h] = [Math.round(width * density), Math.round(height * density)]
      if (canvas.width !== w) canvas.width = w
      if (canvas.height !== h) canvas.height = h
      const [aw, ah] = [Math.ceil(w / (4 * density)), Math.ceil(h / (4 * density))]
      if (aw === air.width && ah === air.height) return
      Object.assign(air, { width: aw, height: ah })
      gl.activeTexture(gl.TEXTURE0 + 2)
      gl.bindTexture(gl.TEXTURE_2D, mist)
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, aw, ah, 0, gl.RGBA, gl.UNSIGNED_BYTE, null)
    },
    draw({ x, y, size, eye, lamp, cord, power, raised, edge }) {
      const sizes = [FIELD_SIZE, [air.width, air.height], [canvas.width, canvas.height]]
      passes.forEach(({ program, at }, pass) => {
        const [width, height] = sizes[pass]
        const scale = (sharp * height) / canvas.height
        gl.bindFramebuffer(gl.FRAMEBUFFER, targets[pass] ?? null)
        // A pass may not read what it is drawing on.
        gl.activeTexture(gl.TEXTURE0 + 1)
        gl.bindTexture(gl.TEXTURE_2D, pass === 0 ? null : field)
        gl.activeTexture(gl.TEXTURE0 + 2)
        gl.bindTexture(gl.TEXTURE_2D, pass === 1 ? null : mist)
        gl.viewport(0, 0, width, height)
        gl.useProgram(program)
        gl.uniform3f(at.uPlace, x * scale, height - y * scale, size * scale)
        gl.uniform2f(at.uSize, width, height)
        gl.uniform3fv(at.uEye, eye)
        gl.uniform3fv(at.uLamp, lamp)
        gl.uniform2f(at.uCord, cord, 0)
        gl.uniform1f(at.uPower, power)
        gl.uniform1f(at.uEdge, edge < 0 ? -1 : height - edge * scale)
        gl.uniform1fv(at.uRaised, Float32Array.from(raised))
        gl.drawArrays(gl.TRIANGLES, 0, 3)
      })
    },
  }
}
