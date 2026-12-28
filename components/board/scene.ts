/* The marble chessboard in the opening, drawn with three.js.
   One square is one unit. White sits at +z, nearest the camera, and the playing surface is y = 0.

   What keeps it light: nothing is drawn while nothing moves, while a piece moves only the part of the
   picture around it is drawn again, equal pieces are drawn together, and the shadows and the mirror
   image take turns being renewed. Camera flights are drawn at a lower resolution. */
import {
  BackSide, CanvasTexture, CircleGeometry, Color, DepthTexture, DoubleSide, Group, HalfFloatType, InstancedMesh, LinearMipmapLinearFilter,
  Matrix4, Mesh, MeshBasicMaterial, MeshStandardMaterial, NoToneMapping, Object3D, OrthographicCamera, PCFShadowMap, PerspectiveCamera,
  Plane, PlaneGeometry, PMREMGenerator, RGBFormat, RingGeometry, Scene, ShaderMaterial, SphereGeometry, SpotLight,
  SRGBColorSpace, UnsignedInt101111Type, UnsignedIntType, Vector2, Vector3, Vector4, WebGLRenderer, WebGLRenderTarget,
  type BufferGeometry, type IUniform, type Texture,
} from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import type { Color as Side, PieceSymbol, Square } from "chess.js";

const SCALE = 1 / 0.05788; // the model is in metres, one square is 57.88 mm
const TABLE_Y = -0.0174 * SCALE; // thickness of the board
const HEIGHT: Record<PieceSymbol, number> = { p: 0.94, r: 1.06, n: 1.3, b: 1.49, q: 1.56, k: 1.65 };
const HOME: Record<Side, Partial<Record<Square, PieceSymbol>>> = {
  w: { a1: "r", b1: "n", c1: "b", d1: "q", e1: "k", f1: "b", g1: "n", h1: "r", a2: "p", b2: "p", c2: "p", d2: "p", e2: "p", f2: "p", g2: "p", h2: "p" },
  b: { a8: "r", b8: "n", c8: "b", d8: "q", e8: "k", f8: "b", g8: "n", h8: "r", a7: "p", b7: "p", c7: "p", d7: "p", e7: "p", f7: "p", g7: "p", h7: "p" },
};

export interface View {
  /** Where the camera stands and looks, in squares. */
  eye: [number, number, number];
  look: [number, number, number];
  fov: number;
  /** Moves the whole picture right and down, as a part of its size, without turning the camera. */
  shift: [number, number];
  /** Picture proportions this view was composed for, and which part to keep when it has to be cropped. */
  frame?: { aspect: number; keep: [number, number] };
  /** Lens blur. */
  aperture: number;
}

export interface Light {
  sun: string; sunPower: number; sunFrom: [number, number, number]; pane: string;
  sky: string; ambient: number; table: string; wall: string; exposure: number;
}

export const DAY: Light = {
  sun: "#ffe4bf", sunPower: 6.4, sunFrom: [-15, 11, -9], pane: "#fff4e6",
  sky: "#c3cbcf", ambient: 0.74, table: "#e2e4e3", wall: "#d5d9da", exposure: 1,
};

/** The opening on a wide screen, on a tablet or short phone, and on a tall phone. The stylesheet and
 *  the pictures in hero.tsx switch at the same proportions. */
export const VIEWS = {
  wide: { eye: [-2.7, 5.0, 13.3], look: [0.1, 0.35, 0.5], fov: 27.5, shift: [0.335, 0.075], frame: { aspect: 1.6, keep: [0.2, 0.6] }, aperture: 0.25 },
  mid: { eye: [-2.6, 7.0, 13.8], look: [0, 0.1, 0.5], fov: 37, shift: [0.05, 0.225], frame: { aspect: 0.695, keep: [0.5, 0.45] }, aperture: 0.16 },
  tall: { eye: [-2.0, 8.6, 12.6], look: [0, 0, 0.6], fov: 44, shift: [0.02, 0.135], frame: { aspect: 0.5, keep: [0.5, 0.62] }, aperture: 0.12 },
} satisfies Record<string, View>;

export interface Marks { selected?: Square | null; targets?: { square: Square; capture: boolean }[]; last?: [Square, Square] | null; focus?: Square | null; check?: Square | null }
export interface Step { from: Square; to: Square; captured?: Square; promotion?: PieceSymbol }
interface Man { body: Object3D; side: Side; type: PieceSymbol; now: PieceSymbol; square: Square | null; home: Square; nudge: [number, number]; rest: Square | null | undefined; trip: number }
interface Tween { start: number; time: number; step: (k: number) => void; done: () => void }
interface Box { x0: number; y0: number; x1: number; y1: number }
interface Pose { eye: Vector3; look: Vector3; fov: number; sx: number; sy: number; fw: number; fh: number; kx: number; ky: number; ap: number }

export const at = (sq: Square) => new Vector3(sq.charCodeAt(0) - 97 - 3.5, 0, 4.5 - Number(sq[1]));
const ease = (k: number) => (k < 0.5 ? 4 * k * k * k : 1 - (-2 * k + 2) ** 3 / 2);
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;

/** A window's light: nine soft panes. */
function windowPanes() {
  const c = document.createElement("canvas");
  c.width = c.height = 512;
  const g = c.getContext("2d")!;
  g.fillRect(0, 0, 512, 512);
  g.filter = "blur(4.5px)";
  g.fillStyle = "#fff";
  for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) g.fillRect(55 + i * 140, 45 + j * 140, 125, 125);
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  return t;
}

/** The dark spot where a piece touches the ground. */
function contactShadow() {
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const g = c.getContext("2d")!, r = g.createRadialGradient(64, 64, 14, 64, 64, 64);
  r.addColorStop(0, "rgba(0,0,0,.85)"); r.addColorStop(0.45, "rgba(0,0,0,.42)"); r.addColorStop(1, "rgba(0,0,0,0)");
  g.fillStyle = r;
  g.fillRect(0, 0, 128, 128);
  return new CanvasTexture(c);
}

/** The room around the board, only ever seen as reflections in the polished marble. */
function room(light: Light) {
  const s = new Scene();
  s.add(new Mesh(new SphereGeometry(50, 32, 16), new ShaderMaterial({
    side: BackSide,
    uniforms: { top: { value: new Color(light.sky).multiplyScalar(1.1) }, low: { value: new Color(light.table).multiplyScalar(0.55) } },
    vertexShader: "varying vec3 v; void main(){ v=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }",
    fragmentShader: "varying vec3 v; uniform vec3 top,low; void main(){ gl_FragColor=vec4(mix(low,top,smoothstep(-.15,.5,normalize(v).y)),1.); }",
  })));
  const panel = (w: number, h: number, color: string, power: number) =>
    new Mesh(new PlaneGeometry(w, h), new MeshBasicMaterial({ color: new Color(color).multiplyScalar(power), side: DoubleSide }));
  const win = new Group();
  for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) {
    const pane = panel(5.2, 5.2, light.pane, 2.3 * light.sunPower);
    pane.position.set(i * 5.9, j * 5.9, 0);
    win.add(pane);
  }
  win.position.set(light.sunFrom[0] * 1.6, light.sunFrom[1] * 1.35, light.sunFrom[2] * 1.6);
  const fill = panel(16, 10, "#dfe9f5", 1.6), ceiling = panel(24, 24, "#eef3fa", 1.1);
  fill.position.set(26, 12, 14);
  ceiling.position.set(0, 34, 0);
  for (const o of [win, fill, ceiling]) { o.lookAt(0, 0, 0); s.add(o); }
  return s;
}

const FULLSCREEN = "varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }";
const LENS = `uniform float focus,ap,maxR,near,far;
  float dist(float d){ return near*far/(far-(far-near)*d); }
  float coc(float z){ float s=(z-focus)/z*ap*12.; return clamp(s<0.?s*.4:s,-1.,1.)*maxR; }`;

export class BoardScene {
  private renderer: WebGLRenderer;
  private scene = new Scene();
  private camera = new PerspectiveCamera(30, 1, 1, 120);
  private mirrorCamera = new PerspectiveCamera();
  private bodies = {} as Record<string, Object3D>;
  private men: Man[] = [];
  private sets: Record<string, InstancedMesh[]> = {}; // equal pieces, drawn in one go (a bishop is made of two parts)
  private blobs!: InstancedMesh; // contact shadows
  private solid: Object3D[] = []; // board, table and contact shadows: not part of the mirror image
  private marks = new Group();
  private tint!: (color: string, opacity: number) => MeshStandardMaterial;
  private sun: SpotLight;
  private tweens = new Set<Tween>();
  private raf = 0;
  private pose!: Pose;
  private view?: View;
  private flight = 0;
  private flying = false;
  private flightScale = 0.66;
  private W = 1; private H = 1;
  private main!: WebGLRenderTarget; private half!: [WebGLRenderTarget, WebGLRenderTarget];
  private mirror = new WebGLRenderTarget(4, 4, { type: HalfFloatType, generateMipmaps: true, minFilter: LinearMipmapLinearFilter, samples: 2 });
  private mirrorMatrix = new Matrix4();
  private quad = new Mesh<PlaneGeometry, ShaderMaterial>(new PlaneGeometry(2, 2));
  private quadScene = new Scene(); private quadCamera = new OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private lens: Record<string, IUniform<number>> = { focus: { value: 10 }, ap: { value: 0.2 }, maxR: { value: 7 }, near: { value: 1 }, far: { value: 120 } };
  private part: IUniform<Vector4> = { value: new Vector4(1, 1, 1, 1) }; // used part of the targets, and its last safe pixel
  private down: ShaderMaterial; private blur: ShaderMaterial; private out: ShaderMaterial;
  /** Set for prints: no film grain, so the files compress well. */
  grain = 0.009;
  /** Called when the graphics chip drops the picture. */
  onLost?: () => void;

  private constructor(private canvas: HTMLCanvasElement, private light: Light) {
    const renderer = this.renderer = new WebGLRenderer({ canvas, antialias: false, powerPreference: "high-performance", preserveDrawingBuffer: true });
    renderer.setPixelRatio(1);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = PCFShadowMap;
    renderer.shadowMap.autoUpdate = false;
    renderer.toneMapping = NoToneMapping;
    renderer.setClearColor(new Color(light.wall), 1);
    canvas.addEventListener("webglcontextlost", this.lost);

    const pmrem = new PMREMGenerator(renderer);
    this.scene.environment = pmrem.fromScene(room(light), 0.012).texture;
    this.scene.environmentIntensity = light.ambient;
    pmrem.dispose();

    const sun = this.sun = new SpotLight(light.sun, light.sunPower, 0, 0.34, 0.25, 0);
    sun.position.set(...light.sunFrom);
    sun.target.position.set(0.3, 0, 0.4);
    sun.map = windowPanes();
    sun.castShadow = true;
    sun.shadow.mapSize.set(SHADOW, SHADOW);
    sun.shadow.camera.near = 8; sun.shadow.camera.far = 40;
    sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.012; sun.shadow.radius = (5 * SHADOW) / 2048;
    this.scene.add(sun, sun.target);

    const pass = (uniforms: Record<string, IUniform>, fragmentShader: string) => new ShaderMaterial({
      vertexShader: FULLSCREEN, fragmentShader, uniforms: { part: this.part, ...uniforms }, depthTest: false, depthWrite: false, toneMapped: false,
    });
    // Half-size copy that also stores how blurred each point should be.
    this.down = pass({ tC: { value: null }, tD: { value: null }, px: { value: new Vector2() }, ...this.lens }, `varying vec2 vUv; uniform sampler2D tC,tD; uniform vec2 px; uniform vec4 part; ${LENS}
      void main(){ vec2 uv=vUv*part.xy; vec3 c=vec3(0.); float k=0.;
        for(int i=0;i<4;i++){ vec2 o=(vec2(float(i%2),float(i/2))-.5)*px; vec3 s=texture2D(tC,min(uv+o,part.zw)).rgb; float w=1./(1.+max(s.r,max(s.g,s.b))); c+=s*w; k+=w; }
        gl_FragColor=vec4(c/k, coc(dist(texture2D(tD,uv).x))); }`);
    // Round lens blur, after Dennis Gustafsson: samples spiral out, sharp things in front do not smear.
    this.blur = pass({ tC: { value: null }, px: { value: new Vector2() }, maxR: this.lens.maxR }, `varying vec2 vUv; uniform sampler2D tC; uniform vec2 px; uniform float maxR; uniform vec4 part;
      void main(){ vec2 uv=vUv*part.xy; vec4 c=texture2D(tC,uv); vec3 acc=c.rgb; float tot=1.,r=1.2,cc=abs(c.a);
        for(float a=0.;a<200.;a+=1.){ if(r>=maxR) break; float t=a*2.39996323; vec4 s=texture2D(tC,clamp(uv+vec2(cos(t),sin(t))*px*r,vec2(0.),part.zw)); float sc=abs(s.a);
          if(s.a>c.a) sc=clamp(sc,0.,cc*2.); acc+=mix(acc/tot,s.rgb,smoothstep(r-.5,r+.5,sc)); tot+=1.; r+=1.15/r; }
        gl_FragColor=vec4(acc/tot,c.a); }`);
    // Sharp and blurred together, a soft shoulder for the highlights, then sRGB.
    this.out = pass({ tC: { value: null }, tB: { value: null }, tD: { value: null }, ex: { value: light.exposure }, gr: { value: 0 }, ...this.lens }, `varying vec2 vUv; uniform sampler2D tC,tB,tD; uniform float ex,gr; uniform vec4 part; ${LENS}
      vec3 tone(vec3 x){ x*=ex; const float s=.72; vec3 t=max(x-s,0.); return min(x,vec3(s))+(1.-s)*(1.-exp(-t/(1.-s))); }
      float hash(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); }
      void main(){ vec2 uv=vUv*part.xy; vec3 c=texture2D(tC,uv).rgb; vec2 h=1.5/vec2(textureSize(tB,0));
        vec3 b=.25*(texture2D(tB,min(uv+h*vec2(.5,.5),part.zw)).rgb+texture2D(tB,uv+h*vec2(-.5,.5)).rgb+texture2D(tB,uv+h*vec2(.5,-.5)).rgb+texture2D(tB,uv+h*vec2(-.5,-.5)).rgb);
        c=tone(mix(c,b,smoothstep(.35,1.4,abs(coc(dist(texture2D(tD,uv).x))))));
        c=mix(c*12.92,1.055*pow(c,vec3(1./2.4))-.055,step(.0031308,c));
        gl_FragColor=vec4(c+(hash(gl_FragCoord.xy)-.5)*gr,1.); }`);
    this.quad.frustumCulled = false;
    this.quadScene.add(this.quad);
  }

  static async create(canvas: HTMLCanvasElement, model: string, light = DAY) {
    const self = new BoardScene(canvas, light);
    const gltf = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(model);
    for (const o of [...gltf.scene.children]) self.bodies[o.name] = o;
    self.build();
    return self;
  }

  private build() {
    const { light, bodies, scene } = this;
    const reach = Math.min(8, this.renderer.capabilities.getMaxAnisotropy());
    const material = (o: Object3D, roughness: number) => {
      const m = (o as Mesh).material as MeshStandardMaterial;
      m.metalness = 0; m.metalnessMap = null; m.roughness = roughness;
      for (const t of [m.map, m.normalMap, m.roughnessMap, m.aoMap] as (Texture | null)[]) if (t) t.anisotropy = o === bodies.board ? reach : 2;
      return m;
    };

    // Table: one surface that settles into the wall behind it.
    const wall = new Color(light.wall);
    const table = new Mesh(new CircleGeometry(90, 64), new MeshStandardMaterial({ color: light.table, roughness: 0.92 }));
    table.rotation.x = -Math.PI / 2; table.position.y = TABLE_Y; table.receiveShadow = true;
    table.material.onBeforeCompile = (s) => {
      s.uniforms.wall = { value: wall };
      s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vW;").replace("#include <project_vertex>", "#include <project_vertex>\nvW=(modelMatrix*vec4(transformed,1.)).xyz;");
      s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec3 vW; uniform vec3 wall;")
        .replace("#include <opaque_fragment>", "#include <opaque_fragment>\n gl_FragColor.rgb=mix(gl_FragColor.rgb,wall,smoothstep(18.,46.,length(vW.xz)));");
    };

    // Board, with the pieces mirrored in its polish.
    const board = new Group();
    board.scale.setScalar(SCALE); board.position.y = TABLE_Y;
    board.add(bodies.board);
    bodies.board.receiveShadow = bodies.board.castShadow = true;
    material(bodies.board, 1).onBeforeCompile = (s) => {
      Object.assign(s.uniforms, { tMirror: { value: this.mirror.texture }, mirrorMat: { value: this.mirrorMatrix } });
      s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nuniform mat4 mirrorMat; varying vec4 vMirror; varying vec3 vUp;")
        .replace("#include <project_vertex>", "#include <project_vertex>\nvMirror=mirrorMat*modelMatrix*vec4(transformed,1.); vUp=normalize(mat3(modelMatrix)*objectNormal);");
      s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nuniform sampler2D tMirror; varying vec4 vMirror; varying vec3 vUp;")
        .replace("#include <lights_fragment_end>", `#include <lights_fragment_end>
          { vec4 m=textureLod(tMirror, vMirror.xy/vMirror.w, .6+roughnessFactor*5.);
            float F=.045+.955*pow(1.-saturate(dot(normal,normalize(vViewPosition))),5.);
            float keep=(1.-roughnessFactor*.6)*.9*smoothstep(.985,.999,vUp.y);
            reflectedLight.indirectSpecular=mix(reflectedLight.indirectSpecular, m.rgb/max(m.a,.001)*F, m.a*keep); }`);
    };
    scene.add(table, board);
    this.solid.push(table, board);

    // Marks on squares: sunlight on the ones you can use.
    const cache = new Map<string, MeshStandardMaterial>();
    this.tint = (color, opacity) => {
      const key = color + opacity;
      if (!cache.has(key)) cache.set(key, new MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.32, roughness: 0.45, opacity, transparent: true, depthWrite: false }));
      return cache.get(key)!;
    };
    scene.add(this.marks);
    this.solid.push(this.marks);

    // Pieces: 32 of them for the whole visit, on the board or beside it.
    for (const k of ["w", "b"] as Side[]) {
      const stone = material(bodies[k + "p"], 0.65); // all pieces of a side share one stone
      for (const t of "prnbqk" as Iterable<PieceSymbol>) {
        const parts: Mesh[] = [];
        bodies[k + t].traverse((o) => { if ((o as Mesh).isMesh) parts.push(o as Mesh); });
        bodies[k + t].updateMatrix();
        this.sets[k + t] = parts.map((part) => {
          const set = new InstancedMesh(part.geometry, stone, t === "p" || t === "q" ? 9 : 4);
          set.castShadow = set.receiveShadow = true;
          set.frustumCulled = false;
          scene.add(set);
          return set;
        });
      }
    }
    const spot = new MeshBasicMaterial({ map: contactShadow(), color: "#0b0d10", transparent: true, depthWrite: false, opacity: 0.55 });
    this.blobs = new InstancedMesh(new PlaneGeometry(1.25, 1.25).rotateX(-Math.PI / 2), spot, 32);
    this.blobs.frustumCulled = false;
    scene.add(this.blobs);
    this.solid.push(this.blobs);

    let seed = 7;
    const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647 - 0.5;
    for (const side of ["w", "b"] as Side[]) for (const [home, type] of Object.entries(HOME[side]) as [Square, PieceSymbol][]) {
      const body = new Object3D();
      body.scale.setScalar(SCALE);
      body.rotation.y = Math.PI + (type === "n" ? random() * 0.5 : random() * 6.28); // knights face the other side
      // nobody sets a board perfectly, so each piece stands a little off centre
      this.men.push({ body, side, type, now: type, square: home, home, nudge: [random() * 0.07, random() * 0.07], rest: undefined, trip: 0 });
    }
    for (const m of this.men) this.put(m, this.spot(m, m.home));
  }

  /** Hands every piece's place to the graphics chip. */
  private place() {
    for (const k in this.sets) for (const set of this.sets[k]) set.count = 0;
    this.men.forEach((m, i) => {
      const { x, y, z } = m.body.position, ground = onBoard(x, z) ? 0 : TABLE_Y;
      m.body.updateMatrix();
      M.multiplyMatrices(m.body.matrix, this.bodies[m.side + m.now].matrix);
      for (const set of this.sets[m.side + m.now]) set.setMatrixAt(set.count++, M);
      const near = Math.max(0.001, 1 - (y - ground) * 1.1); // the contact shadow shrinks as a piece lifts
      this.blobs.setMatrixAt(i, M.makeScale(near, 1, near).setPosition(x, ground + 0.004, z));
    });
    for (const k in this.sets) for (const set of this.sets[k]) set.instanceMatrix.needsUpdate = true;
    this.blobs.instanceMatrix.needsUpdate = true;
  }

  private lost = (e: Event) => { e.preventDefault(); cancelAnimationFrame(this.raf); this.onLost?.(); };

  private spot(m: Man, sq: Square) {
    const p = at(sq);
    return p.set(p.x + m.nudge[0], 0, p.z + m.nudge[1]);
  }
  /** Where a captured piece waits: on the table, right of the board. */
  private tray(side: Side, n: number) {
    const far = side === "b" ? -1 : 1;
    return new Vector3(5.75 + Math.floor(n / 4) * 0.95, TABLE_Y, far * (4.1 - (n % 4) * 1.05));
  }
  private put(m: Man, p: Vector3) { m.body.position.copy(p); }

  // ---- what the page can ask for -------------------------------------------------------------

  /** Sets up a position at once, from the board part of a FEN. */
  setUp(fen: string) {
    const free = [...this.men];
    const take = (side: Side, type: PieceSymbol) => {
      const i = free.findIndex((m) => m.side === side && m.type === type);
      const j = i < 0 ? free.findIndex((m) => m.side === side && m.type === "p") : i; // a promoted pawn
      return free.splice(j, 1)[0];
    };
    for (const m of this.men) m.square = null;
    fen.split(" ")[0].split("/").forEach((row, r) => {
      let f = 0;
      for (const ch of row) {
        if (/\d/.test(ch)) { f += Number(ch); continue; }
        const type = ch.toLowerCase() as PieceSymbol, m = take(ch === ch.toLowerCase() ? "b" : "w", type);
        m.now = type; // a promoted pawn keeps its new shape
        m.square = `${"abcdefgh"[f]}${8 - r}` as Square;
        this.put(m, this.spot(m, m.square));
        f++;
      }
    });
    const out = { w: 0, b: 0 };
    for (const m of free) { m.now = m.type; this.put(m, this.tray(m.side, out[m.side]++)); }
    this.redraw();
  }

  /** Plays one move. Resolves when the piece is down. */
  async play(steps: Step[], time = 720) {
    const jobs: Promise<void>[] = [];
    for (const { from, to, captured, promotion } of steps) {
      const m = this.men.find((o) => o.square === from);
      const loser = captured && this.men.find((o) => o.square === captured);
      if (!m) continue;
      if (loser) { const p = this.tray(loser.side, this.men.filter((o) => o.side === loser.side && !o.square).length); loser.square = null; jobs.push(this.travel(loser, p, time * 1.05, 1.9, time * 0.28)); }
      m.square = to;
      jobs.push(this.travel(m, this.spot(m, to), time, m.now === "n" ? 1.55 : 0.3).then(() => { if (promotion) { m.now = promotion; this.redraw(); } }));
    }
    await Promise.all(jobs);
  }

  /** Every piece goes back to where a game starts. */
  async reset(time = 1100) {
    await Promise.all(this.men.map((m, i) => {
      m.now = m.type;
      m.square = m.home;
      const p = this.spot(m, m.home);
      if (m.body.position.distanceTo(p) < 0.01) return;
      return this.travel(m, p, time, 0.5 + (i % 5) * 0.28, (i % 8) * 34);
    }));
  }

  private travel(m: Man, to: Vector3, time: number, hop: number, wait = 0) {
    const from = m.body.position.clone(), trip = ++m.trip;
    if (!time) { this.put(m, to); this.redraw(); return Promise.resolve(); }
    const p = new Vector3();
    return this.tween(time, (k) => {
      if (trip !== m.trip) return; // sent somewhere else meanwhile
      const e = ease(k);
      p.lerpVectors(from, to, e);
      // up before it goes, down after it arrives
      const up = Math.sin(Math.PI * Math.min(1, Math.max(0, e))) ** 0.7;
      this.put(m, p.setY(lerp(from.y, to.y, e) + hop * up));
    }, wait);
  }

  setMarks({ selected, targets = [], last, focus, check }: Marks) {
    this.marks.clear();
    const add = (sq: Square, geometry: BufferGeometry, color: string, opacity: number, y: number) => {
      const o = new Mesh(geometry, this.tint(color, opacity)), p = at(sq);
      o.receiveShadow = true;
      o.rotation.x = -Math.PI / 2; o.position.set(p.x, y, p.z); o.renderOrder = 1;
      this.marks.add(o);
    };
    if (last) for (const sq of last) add(sq, SQUARE, "#f0b04a", 0.34, 0.002);
    if (check) add(check, SQUARE, "#c8203a", 0.6, 0.0022);
    if (selected) add(selected, SQUARE, "#f2a93b", 0.7, 0.0024);
    for (const t of targets) add(t.square, t.capture ? RING : DOT, "#f2a93b", 0.95, 0.0026);
    if (focus) add(focus, FRAME, "#ff8a00", 1, 0.0028);
    this.redraw();
  }

  /** The square under a point on the screen. Tall pieces win over the square behind them. */
  pick(clientX: number, clientY: number): Square | null {
    const box = this.canvas.getBoundingClientRect();
    const ndc = new Vector3(((clientX - box.left) / box.width) * 2 - 1, 1 - ((clientY - box.top) / box.height) * 2, 0.5);
    const o = this.camera.position, d = ndc.unproject(this.camera).sub(o).normalize();
    let best: Square | null = null, near = Infinity;
    for (const m of this.men) {
      if (!m.square) continue;
      // an upright cylinder around the piece
      const { x, z } = m.body.position, r = m.now === "p" ? 0.3 : 0.36, ox = o.x - x, oz = o.z - z;
      const a = d.x * d.x + d.z * d.z, b = ox * d.x + oz * d.z, c = ox * ox + oz * oz - r * r, q = b * b - a * c;
      if (q < 0) continue;
      const t = (-b - Math.sqrt(q)) / a, y = o.y + d.y * t;
      if (t > 0 && t < near && y > -0.05 && y < HEIGHT[m.now]) { near = t; best = m.square; }
    }
    if (best) return best;
    const t = -o.y / d.y, file = Math.floor(o.x + d.x * t + 4), rank = Math.ceil(4 - (o.z + d.z * t));
    return t > 0 && file >= 0 && file < 8 && rank >= 1 && rank <= 8 ? (`${"abcdefgh"[file]}${rank}` as Square) : null;
  }

  /** Moves the camera. Without time it cuts. */
  async look(view: View, time = 0) {
    const to = this.poseOf(view), flight = ++this.flight;
    this.view = view;
    if (!time || !this.pose) { this.pose = to; this.flying = false; this.redraw(); return; }
    const from = this.pose, now = { ...from, eye: from.eye.clone(), look: from.look.clone() };
    const arm = (p: Pose) => { const v = p.eye.clone().sub(p.look); return { r: v.length(), az: Math.atan2(v.x, v.z), el: Math.asin(v.y / v.length()) }; };
    const a = arm(from), b = arm(to);
    this.flying = true;
    await this.tween(time, (k) => {
      if (flight !== this.flight) return;
      const e = ease(k), r = lerp(a.r, b.r, e), az = lerp(a.az, b.az, e), el = lerp(a.el, b.el, e);
      now.look.lerpVectors(from.look, to.look, e);
      now.eye.set(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)).multiplyScalar(r).add(now.look);
      for (const key of ["fov", "sx", "sy", "fw", "fh", "kx", "ky", "ap"] as const) now[key] = lerp(from[key], to[key], e);
      this.pose = now;
    });
    if (flight !== this.flight) return;
    this.pose = to;
    this.flying = false;
    this.redraw();
  }

  /** A view from White's chair with the whole board inside `area` (parts of the canvas: left, top, right, bottom). */
  seat(area: [number, number, number, number], elevation = 54): View {
    const fov = 30, look = new Vector3(0, 0.2, 0.1), el = (elevation * Math.PI) / 180, dir = new Vector3(0, Math.sin(el), Math.cos(el));
    const cam = new PerspectiveCamera(fov, this.W / this.H, 1, 200), p = new Vector3();
    const corners = [-4.8, 4.8].flatMap((x) => [new Vector3(x, 0, 4.8), new Vector3(x, 1.5, -4.2), new Vector3(x, 0, -4.8)]);
    const w = (area[2] - area[0]) * 2, h = (area[3] - area[1]) * 2;
    let lo = 8, hi = 90, box = { x0: 0, x1: 0, y0: 0, y1: 0 };
    for (let i = 0; i < 26; i++) {
      const mid = (lo + hi) / 2;
      cam.position.copy(look).addScaledVector(dir, mid); cam.lookAt(look); cam.updateMatrixWorld();
      box = { x0: 9, x1: -9, y0: 9, y1: -9 };
      for (const c of corners) { p.copy(c).project(cam); box.x0 = Math.min(box.x0, p.x); box.x1 = Math.max(box.x1, p.x); box.y0 = Math.min(box.y0, p.y); box.y1 = Math.max(box.y1, p.y); }
      if (box.x1 - box.x0 <= w && box.y1 - box.y0 <= h) hi = mid; else lo = mid;
    }
    const eye = look.clone().addScaledVector(dir, hi);
    return {
      eye: [eye.x, eye.y, eye.z], look: [look.x, look.y, look.z], fov, aperture: 0,
      shift: [(area[0] + area[2]) / 2 - 0.5 - (box.x0 + box.x1) / 4, (area[1] + area[3]) / 2 - 0.5 + (box.y0 + box.y1) / 4],
    };
  }

  /** Where a square's middle is on the canvas, in CSS pixels. */
  screen(sq: Square) {
    const p = at(sq).project(this.camera), box = this.canvas.getBoundingClientRect();
    return { x: ((p.x + 1) / 2) * box.width, y: ((1 - p.y) / 2) * box.height };
  }

  resize(cssWidth: number, cssHeight: number, ratio: number, maxPixels = 1_900_000) {
    const r = Math.min(ratio, Math.sqrt(maxPixels / (cssWidth * cssHeight)));
    const W = Math.max(2, Math.round(cssWidth * r)), H = Math.max(2, Math.round(cssHeight * r));
    if (W === this.W && H === this.H) return false;
    this.W = W; this.H = H;
    this.renderer.setSize(W, H, false);
    this.main?.dispose(); this.half?.forEach((t) => t.dispose());
    this.main = new WebGLRenderTarget(W, H, { samples: 4, type: UnsignedInt101111Type, format: RGBFormat, depthTexture: new DepthTexture(W, H, UnsignedIntType) });
    const small = () => new WebGLRenderTarget(Math.ceil(W / 2), Math.ceil(H / 2), { type: HalfFloatType, depthBuffer: false });
    this.half = [small(), small()];
    this.mirror.setSize(Math.ceil(W / 2.5), Math.ceil(H / 2.5));
    this.lens.maxR.value = Math.min(18, Math.max(5, H * 0.0078));
    if (this.view && !this.flying) this.pose = this.poseOf(this.view);
    this.redraw();
    return true;
  }

  /** The first picture. Shaders compile in the background, so the page is not held up. */
  async open(view: View) {
    this.view = view;
    this.pose = this.poseOf(view);
    this.aim();
    this.renderer.setRenderTarget(this.main); // compile for the target they will draw to
    await this.renderer.compileAsync(this.scene, this.camera);
    this.pose = this.poseOf(this.view);
    this.draw(null);
    this.draw(null); // twice, so the mirror image has its shadows too
  }

  get busy() { return this.tweens.size > 0; }

  dispose() {
    cancelAnimationFrame(this.raf);
    this.canvas.removeEventListener("webglcontextlost", this.lost);
    this.tweens.clear();
    this.scene.traverse((o) => {
      const m = o as Mesh;
      m.geometry?.dispose();
      for (const x of [m.material].flat()) { if (!x) continue; for (const v of Object.values(x)) if ((v as Texture | null)?.isTexture) (v as Texture).dispose(); x.dispose(); }
    });
    for (const t of [this.main, this.mirror, ...(this.half ?? [])]) t?.dispose();
    this.renderer.dispose();
  }

  // ---- drawing --------------------------------------------------------------------------------

  private poseOf(v: View): Pose {
    const { W, H } = this, a = v.frame?.aspect ?? W / H, wide = W / H > a;
    return {
      eye: new Vector3(...v.eye), look: new Vector3(...v.look), fov: v.fov, sx: v.shift[0], sy: v.shift[1], ap: v.aperture,
      fw: wide ? 1 : (H * a) / W, fh: wide ? W / a / H : 1, kx: v.frame?.keep[0] ?? 0.5, ky: v.frame?.keep[1] ?? 0.5,
    };
  }

  private tween(time: number, step: Tween["step"], wait = 0) {
    return new Promise<void>((done) => {
      this.tweens.add({ start: performance.now() + wait, time, step, done });
      this.wake();
    });
  }
  private whole = true;
  private redraw() { this.whole = true; this.wake(); }
  private wake() { this.raf ||= requestAnimationFrame(this.frame); }

  private last = 0;
  private slow = 0;
  private beat = 0;
  private trail: Box[] = [];
  private frame = (now: number) => {
    this.raf = 0;
    const gap = now - this.last;
    this.last = now;
    if (!this.pose || this.W < 3) return;
    const moving = !this.flying && this.tweens.size ? this.men.filter((m) => m.square !== m.rest) : [];
    let box = this.whole || this.flying ? null : this.around(moving);
    for (const t of [...this.tweens]) {
      if (now < t.start) continue;
      const k = Math.min(1, (now - t.start) / t.time);
      t.step(k);
      if (k === 1) { this.tweens.delete(t); t.done(); }
    }
    if (box) {
      // where the pieces are, and where they were in the last two pictures
      this.trail = [...this.trail.slice(-2), box, this.around(moving)];
      box = this.trail.reduce((a, b) => ({ x0: Math.min(a.x0, b.x0), y0: Math.min(a.y0, b.y0), x1: Math.max(a.x1, b.x1), y1: Math.max(a.y1, b.y1) }));
    } else this.trail = [];
    if (this.flying && gap < 200) {
      // Two slow frames in a row: draw the rest of the flight smaller.
      this.slow = gap > 24 ? this.slow + 1 : 0;
      if (this.slow > 2) { this.flightScale = Math.max(0.45, this.flightScale - 0.1); this.slow = 0; }
    }
    if (!this.tweens.size) for (const m of this.men) m.rest = m.square;
    const all = this.whole || !this.tweens.size;
    this.whole = false;
    this.beat++;
    this.draw(box, this.flying ? this.flightScale : 1, all || this.beat % 2 === 0, all || this.beat % 2 === 1);
    if (this.tweens.size) this.wake();
  };

  private point = new Vector3();
  /** The part of the picture a set of pieces touches: themselves, their mirror image and their shadow. */
  private around(men: Man[]): Box {
    const b: Box = { x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity }, p = this.point, s = this.sun.position;
    const add = (x: number, y: number, z: number) => {
      p.set(x, y, z).project(this.camera);
      const X = ((p.x + 1) / 2) * this.W, Y = ((p.y + 1) / 2) * this.H;
      b.x0 = Math.min(b.x0, X); b.x1 = Math.max(b.x1, X); b.y0 = Math.min(b.y0, Y); b.y1 = Math.max(b.y1, Y);
    };
    for (const m of men) {
      const { x, y, z } = m.body.position, top = y + HEIGHT[m.now] + 0.08;
      for (const dx of [-0.62, 0.62]) for (const dz of [-0.62, 0.62]) {
        add(x + dx, y, z + dz); add(x + dx, top, z + dz); add(x + dx, -top, z + dz); add(x + dx, TABLE_Y, z + dz);
        const k = (top - TABLE_Y) / (s.y - top); // the shadow of the top, on the table
        add(x + dx + (x - s.x) * k, TABLE_Y, z + dz + (z - s.z) * k);
      }
    }
    return b;
  }

  private aim() {
    const { camera, pose: q, W, H } = this, fw = W * q.fw, fh = H * q.fh;
    camera.fov = q.fov; camera.aspect = fw / fh;
    camera.position.copy(q.eye); camera.lookAt(q.look);
    camera.setViewOffset(fw, fh, (fw - W) * q.kx - q.sx * fw, (fh - H) * q.ky - q.sy * fh, W, H);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    this.lens.focus.value = q.eye.distanceTo(q.look);
    this.lens.ap.value = q.ap;
  }

  private draw(box: Box | null, scale = 1, shadows = true, reflection = true) {
    const { renderer, main, half: [small, soft], camera, W, H } = this;
    this.aim();
    this.place();
    const w = Math.round(W * scale), h = Math.round(H * scale);
    this.part.value.set(w / W, h / H, (w - 1) / W, (h - 1) / H);

    let cut: [number, number, number, number] | null = null;
    if (box) {
      const pad = this.lens.maxR.value * 2 + 10;
      const x0 = Math.max(0, Math.floor(box.x0 - pad)), y0 = Math.max(0, Math.floor(box.y0 - pad));
      cut = [x0, y0, Math.min(W, Math.ceil(box.x1 + pad)) - x0, Math.min(H, Math.ceil(box.y1 + pad)) - y0];
      if (cut[2] <= 0 || cut[3] <= 0) return; // outside the picture
    }
    const aim = (t: WebGLRenderTarget, size: number) => {
      t.viewport.set(0, 0, Math.ceil(w / size), Math.ceil(h / size));
      t.scissorTest = !!cut;
      if (cut) t.scissor.set(Math.floor(cut[0] / size), Math.floor(cut[1] / size), Math.ceil(cut[2] / size) + 1, Math.ceil(cut[3] / size) + 1);
      renderer.setRenderTarget(t);
    };

    // 1. the pieces as the polished board sees them
    if (reflection || this.flying) {
      this.mirrorView(w / W, h / H);
      for (const o of this.solid) o.visible = false;
      aim(this.mirror, 2.5);
      renderer.setClearColor(0, 0);
      renderer.clear();
      renderer.render(this.scene, this.mirrorCamera);
      renderer.setClearColor(WALL.set(this.light.wall), 1);
      for (const o of this.solid) o.visible = true;
    }

    // 2. the scene, 3. its blurred copy, 4. the finished picture
    aim(main, 1);
    renderer.shadowMap.needsUpdate = shadows; // here, while the board is there to cast one too
    renderer.render(this.scene, camera);
    const pass = (m: ShaderMaterial) => { this.quad.material = m; renderer.render(this.quadScene, this.quadCamera); };
    Object.assign(this.down.uniforms, { tC: { value: main.texture }, tD: { value: main.depthTexture } });
    this.down.uniforms.px.value.set(1 / W, 1 / H);
    aim(small, 2); pass(this.down);
    this.blur.uniforms.tC.value = small.texture;
    this.blur.uniforms.px.value.set(2 / W, 2 / H);
    aim(soft, 2); pass(this.blur);
    const u = this.out.uniforms;
    u.tC.value = main.texture; u.tB.value = soft.texture; u.tD.value = main.depthTexture; u.gr.value = this.grain;
    renderer.setRenderTarget(null);
    renderer.setViewport(0, 0, W, H);
    renderer.setScissorTest(!!cut);
    if (cut) renderer.setScissor(...cut);
    pass(this.out);
    renderer.setScissorTest(false);
  }

  /** The camera reflected in the board's surface, with everything below that surface cut away. */
  private mirrorView(sx: number, sy: number) {
    const c = this.mirrorCamera, flip = FLIP;
    c.matrixAutoUpdate = false;
    c.matrixWorldAutoUpdate = false;
    c.projectionMatrix.copy(this.camera.projectionMatrix);
    c.matrixWorld.copy(flip).multiply(this.camera.matrixWorld).multiply(flip);
    c.matrixWorldInverse.copy(c.matrixWorld).invert();
    this.mirrorMatrix.set(0.5 * sx, 0, 0, 0.5 * sx, 0, 0.5 * sy, 0, 0.5 * sy, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(c.projectionMatrix).multiply(c.matrixWorldInverse);
    const plane = new Plane().setFromNormalAndCoplanarPoint(new Vector3(0, 1, 0), new Vector3(0, 0.003, 0)).applyMatrix4(c.matrixWorldInverse);
    const clip = new Vector4(plane.normal.x, plane.normal.y, plane.normal.z, plane.constant), e = c.projectionMatrix.elements;
    clip.multiplyScalar(2 / clip.dot(new Vector4((Math.sign(clip.x) + e[8]) / e[0], (Math.sign(clip.y) + e[9]) / e[5], -1, (1 + e[10]) / e[14])));
    e[2] = clip.x; e[6] = clip.y; e[10] = clip.z + 1; e[14] = clip.w;
    c.projectionMatrixInverse.copy(c.projectionMatrix).invert();
  }
}

const SHADOW = Number((globalThis as { SHADOW?: number }).SHADOW ?? 1024); // the dearest part of a picture: 2048 looks the same and costs three times as much
const onBoard = (x: number, z: number) => Math.abs(x) < 4.75 && Math.abs(z) < 4.75;
const M = new Matrix4();
const FLIP = new Matrix4().makeScale(1, -1, 1);
const WALL = new Color();
const SQUARE = new PlaneGeometry(1, 1);
const DOT = new CircleGeometry(0.13, 32);
const RING = new RingGeometry(0.4, 0.48, 48);
const FRAME = new RingGeometry(0.62, 0.7, 4, 1, Math.PI / 4);
