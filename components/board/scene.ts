/* The marble chessboard in the opening, drawn with three.js.
   One square is one unit. White sits at +z, nearest the camera, and the playing surface is y = 0.

   What keeps it light:
   - Nothing is drawn while nothing moves.
   - While a piece moves, or squares light up, only that part of the picture is drawn again, with only
     the pieces in it. It is drawn on a sheet of its own size and copied into place: smoothing the
     edges costs time for every pixel of a sheet, used or not.
   - Pieces come in two versions. The light one, a quarter of the triangles, is for camera flights, and
     always for shadows and reflections.
   - The playing view has no lens blur, so that work is skipped. Flights are drawn at a lower resolution.
   - A device that still cannot keep up gets a slightly smaller picture. */
import {
  BackSide, BoxGeometry, CanvasTexture, CircleGeometry, Color, DepthTexture, DoubleSide, Group, HalfFloatType, InstancedMesh, LinearMipmapLinearFilter,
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
interface Man { body: Object3D; side: Side; type: PieceSymbol; now: PieceSymbol; square: Square | null; home: Square; nudge: [number, number]; /** Its place beside the board, once captured. */ slot: number; /** Raised by every new journey, so an older one lets go. */ trip: number; /** Journeys under way. */ air: number }
interface Tween { start: number; time: number; step: (k: number) => void; done: () => void }
interface Box { x0: number; y0: number; x1: number; y1: number }
type Crowd = Record<string, { frame: Matrix4; parts: InstancedMesh[] }>;
/** What one picture, or part of one, is drawn on. `half` is for the lens blur. */
interface Sheet { w: number; h: number; main: WebGLRenderTarget; half: [WebGLRenderTarget, WebGLRenderTarget] | null }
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
  /** Equal pieces are drawn in one go. Three groups: detailed, light, and the one that casts shadows and
   *  is seen in the mirror. Each kind of piece is a list, because a bishop is made of two parts. */
  private sets = { near: {} as Crowd, far: {} as Crowd, cast: {} as Crowd };
  private skins = new Set<Texture>();
  private slab!: Mesh; // a plain box that casts the board's shadow
  private blobs!: InstancedMesh; // contact shadows
  private solid: Object3D[] = []; // board, table and contact shadows: not part of the mirror image
  private marks = new Group();
  private marked = "{}"; private lit: Square[] = [];
  private patch: Square[] = []; // squares to draw again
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
  private shape = 1; // width by height on the page. W by H is rounded, so its pixels are not quite square.
  private sheets = new Map<string, Sheet>();
  private partCamera = new PerspectiveCamera();
  /** Eight bits a colour: with more, one sparkle of sunlight becomes a glowing dot once it is blurred. */
  private mirror = new WebGLRenderTarget(4, 4, { generateMipmaps: true, minFilter: LinearMipmapLinearFilter });
  private mirrorMatrix = new Matrix4();
  private quad = new Mesh<PlaneGeometry, ShaderMaterial>(new PlaneGeometry(2, 2));
  private quadScene = new Scene(); private quadCamera = new OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private lens: Record<string, IUniform<number>> = { focus: { value: 10 }, ap: { value: 0.2 }, maxR: { value: 7 }, near: { value: 1 }, far: { value: 120 } };
  private part: IUniform<Vector4> = { value: new Vector4(1, 1, 1, 1) }; // used part of the targets, and its last safe pixel
  private down: ShaderMaterial; private blur: ShaderMaterial; private out: ShaderMaterial; private plain: ShaderMaterial;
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
    // A soft shoulder for the highlights, then sRGB and a little film grain.
    const FINISH = `uniform float ex,gr;
      vec3 tone(vec3 x){ x*=ex; const float s=.72; vec3 t=max(x-s,0.); return min(x,vec3(s))+(1.-s)*(1.-exp(-t/(1.-s))); }
      float hash(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); }
      vec4 finish(vec3 c){ c=tone(c); c=mix(c*12.92,1.055*pow(c,vec3(1./2.4))-.055,step(.0031308,c)); return vec4(c+(hash(gl_FragCoord.xy)-.5)*gr,1.); }`;
    this.plain = pass({ tC: { value: null }, ex: { value: light.exposure }, gr: { value: 0 } }, `varying vec2 vUv; uniform sampler2D tC; uniform vec4 part; ${FINISH}
      void main(){ gl_FragColor=finish(texture2D(tC,vUv*part.xy).rgb); }`);
    // The same with the sharp and the blurred picture put together.
    this.out = pass({ tC: { value: null }, tB: { value: null }, tD: { value: null }, ex: { value: light.exposure }, gr: { value: 0 }, ...this.lens }, `varying vec2 vUv; uniform sampler2D tC,tB,tD; uniform vec4 part; ${LENS} ${FINISH}
      void main(){ vec2 uv=vUv*part.xy; vec3 c=texture2D(tC,uv).rgb; vec2 h=1.5/vec2(textureSize(tB,0));
        vec3 b=vec3(0.); for(int i=0;i<4;i++) b+=.25*texture2D(tB,min(uv+h*(vec2(float(i%2),float(i/2))-.5),part.zw)).rgb;
        gl_FragColor=finish(mix(c,b,smoothstep(.35,1.4,abs(coc(dist(texture2D(tD,uv).x)))))); }`);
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
    const reach = Math.min(4, this.renderer.capabilities.getMaxAnisotropy());
    const material = (o: Object3D, roughness: number) => {
      const m = (o as Mesh).material as MeshStandardMaterial;
      m.metalness = 0; m.metalnessMap = null; m.roughness = roughness;
      for (const t of [m.map, m.normalMap, m.roughnessMap, m.aoMap] as (Texture | null)[]) if (t) { t.anisotropy = o === bodies.board ? reach : 2; this.skins.add(t); }
      return m;
    };

    // Table: one surface that settles into the wall behind it.
    const wall = new Color(light.wall);
    const table = new Mesh(new CircleGeometry(90, 64), new MeshStandardMaterial({ color: light.table, roughness: 0.92 }));
    table.rotation.x = -Math.PI / 2; table.position.y = TABLE_Y; table.receiveShadow = true;
    table.renderOrder = -1; // pieces first, then the board, then the table: what is hidden is never painted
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
    bodies.board.receiveShadow = true;
    bodies.board.renderOrder = -2;
    this.slab = new Mesh(new BoxGeometry(9.56, -TABLE_Y, 9.56), new MeshBasicMaterial({ colorWrite: false, depthWrite: false }));
    this.slab.position.y = TABLE_Y / 2;
    this.slab.castShadow = true;
    scene.add(this.slab);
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
        for (const [group, body] of [["near", bodies[k + t]], ["far", bodies[`${k + t}-light`]], ["cast", bodies[`${k + t}-light`]]] as const) {
          const parts: Mesh[] = [];
          body.traverse((o) => { if ((o as Mesh).isMesh) parts.push(o as Mesh); });
          body.updateMatrix();
          this.sets[group][k + t] = { frame: body.matrix, parts: parts.map((part) => {
            const set = new InstancedMesh(part.geometry, stone, t === "p" || t === "q" ? 9 : 4);
            set.castShadow = group === "cast";
            set.receiveShadow = true;
            set.frustumCulled = false;
            set.renderOrder = -3;
            scene.add(set);
            return set;
          }) };
        }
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
      this.men.push({ body, side, type, now: type, square: home, home, nudge: [random() * 0.07, random() * 0.07], slot: -1, trip: 0, air: 0 });
    }
    for (const m of this.men) this.put(m, this.spot(m, m.home));
  }

  /** Hands the places of some pieces to the graphics chip. */
  private place(crowd: Crowd, men: Man[]) {
    for (const k in crowd) for (const set of crowd[k].parts) set.count = 0;
    for (const m of men) {
      const { frame, parts } = crowd[m.side + m.now];
      m.body.updateMatrix();
      M.multiplyMatrices(m.body.matrix, frame);
      for (const set of parts) set.setMatrixAt(set.count++, M);
    }
    for (const k in crowd) for (const set of crowd[k].parts) if (set.count) set.instanceMatrix.needsUpdate = true;
  }
  private show(...groups: (keyof typeof this.sets)[]) {
    for (const g of ["near", "far", "cast"] as const) for (const k in this.sets[g]) for (const set of this.sets[g][k].parts) set.visible = groups.includes(g);
  }

  private lost = (e: Event) => { e.preventDefault(); cancelAnimationFrame(this.raf); this.onLost?.(); };

  private spot(m: Man, sq: Square) {
    const p = at(sq);
    return p.set(p.x + m.nudge[0], 0, p.z + m.nudge[1]);
  }
  /** Takes a piece off the board. It waits on the table to the right, in the first free place. */
  private tray(m: Man) {
    const taken = this.men.filter((o) => o.side === m.side && !o.square).map((o) => o.slot), far = m.side === "b" ? -1 : 1;
    let n = 0;
    while (taken.includes(n)) n++;
    m.square = null;
    m.slot = n;
    return new Vector3(5.75 + Math.floor(n / 4) * 0.95, TABLE_Y, far * (4.1 - (n % 4) * 1.05));
  }
  private put(m: Man, p: Vector3) { m.body.position.copy(p); }

  // ---- what the page can ask for -------------------------------------------------------------

  /** Sets up a position, from the board part of a FEN. Pieces that are in the right place stay there. */
  setUp(fen: string, time = 0) {
    const want: { square: Square; side: Side; type: PieceSymbol; man?: Man }[] = [];
    fen.split(" ")[0].split("/").forEach((row, r) => {
      let f = 0;
      for (const ch of row) {
        if (/\d/.test(ch)) { f += Number(ch); continue; }
        const type = ch.toLowerCase() as PieceSymbol;
        want.push({ square: `${"abcdefgh"[f++]}${8 - r}` as Square, side: ch === type ? "b" : "w", type });
      }
    });
    const free = new Set(this.men);
    for (const w of want) {
      w.man = this.men.find((m) => m.square === w.square && m.side === w.side && m.now === w.type);
      if (w.man) free.delete(w.man);
    }
    for (const { square, side, type, man } of want) {
      if (man) continue;
      // One that is on the board, or else the one captured last. A pawn stands in for a piece it became.
      const own = [...free].filter((m) => m.side === side).sort((a, b) => Number(!!b.square) - Number(!!a.square) || b.slot - a.slot);
      const m = own.find((o) => o.square && o.now === type) ?? own.find((o) => o.type === type) ?? own.find((o) => o.type === "p")!;
      const hop = !m.square ? 1.9 : type === "n" ? 1.55 : 0.3;
      free.delete(m);
      m.now = type;
      m.square = square;
      void this.travel(m, this.spot(m, square), time, hop);
    }
    for (const m of free) if (m.square) { m.now = m.type; void this.travel(m, this.tray(m), time, 1.9); }
  }

  /** Plays one move. Resolves when the piece is down. */
  async play(steps: Step[], time = 720) {
    const jobs: Promise<unknown>[] = [];
    for (const { from, to, captured, promotion } of steps) {
      const m = this.men.find((o) => o.square === from);
      const loser = captured && this.men.find((o) => o.square === captured);
      if (!m) continue;
      if (loser) jobs.push(this.travel(loser, this.tray(loser), time * 1.05, 1.9, time * 0.28));
      m.square = to;
      jobs.push(this.travel(m, this.spot(m, to), time, m.now === "n" ? 1.55 : 0.3).then((there) => { if (there && promotion) { m.now = promotion; this.redraw(); } }));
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

  /** Moves one piece. False if it was sent somewhere else on the way. */
  private async travel(m: Man, to: Vector3, time: number, hop: number, wait = 0) {
    const from = m.body.position.clone(), trip = ++m.trip;
    if (!time) { this.put(m, to); this.redraw(); return true; }
    const p = new Vector3();
    m.air++;
    await this.tween(time, (k) => {
      if (trip !== m.trip) return;
      const e = ease(k);
      p.lerpVectors(from, to, e);
      // up before it goes, down after it arrives
      const up = Math.sin(Math.PI * Math.min(1, Math.max(0, e))) ** 0.7;
      this.put(m, p.setY(lerp(from.y, to.y, e) + hop * up));
    }, wait);
    m.air--;
    return trip === m.trip;
  }

  setMarks(marks: Marks) {
    const now = JSON.stringify(marks);
    if (now === this.marked) return;
    this.marked = now;
    const { selected, targets = [], last, focus, check } = marks, old = this.lit;
    this.lit = [selected, focus, check, ...(last ?? []), ...targets.map((t) => t.square)].filter((q): q is Square => !!q);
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
    this.patch.push(...old, ...this.lit);
    this.wake();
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
      for (const key of ["fov", "sx", "sy", "fw", "fh", "kx", "ky"] as const) now[key] = lerp(from[key], to[key], e);
      now.ap = lerp(from.ap, to.ap, to.ap < from.ap ? Math.min(1, e * 2) : Math.max(0, e * 2 - 1)); // blur is dear, so only the close half has it
      this.pose = now;
    });
    if (flight !== this.flight) return;
    this.pose = to;
    this.flying = false;
    this.clear(false);
    this.redraw();
  }

  /** A view from White's chair with the whole board inside `area` (parts of the canvas: left, top, right, bottom). */
  seat(area: [number, number, number, number], elevation = 54): View {
    const fov = 30, look = new Vector3(0, 0.2, 0.1), el = (elevation * Math.PI) / 180, dir = new Vector3(0, Math.sin(el), Math.cos(el));
    const cam = new PerspectiveCamera(fov, this.shape, 1, 200), p = new Vector3();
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

  /** A sheet of this size. The last few are kept, because the next picture often needs one of them. */
  private sheet(w: number, h: number, blurred: boolean): Sheet {
    const key = `${w}x${h}${blurred ? " blurred" : ""}`;
    let s = this.sheets.get(key);
    if (s) this.sheets.delete(key);
    else {
      const half = () => new WebGLRenderTarget(Math.ceil(w / 2), Math.ceil(h / 2), { type: HalfFloatType, depthBuffer: false });
      const depth = blurred ? { depthTexture: new DepthTexture(w, h, UnsignedIntType) } : { resolveDepthBuffer: false };
      s = { w, h, main: new WebGLRenderTarget(w, h, { samples: 4, type: UnsignedInt101111Type, format: RGBFormat, ...depth }), half: blurred ? [half(), half()] : null };
    }
    this.sheets.set(key, s); // the one used last goes last
    if (this.sheets.size > 7) this.drop(this.sheets.keys().next().value!);
    return s;
  }
  private drop(key: string) {
    const s = this.sheets.get(key)!;
    for (const t of [s.main, ...(s.half ?? [])]) { t.depthTexture?.dispose(); t.dispose(); }
    this.sheets.delete(key);
  }
  /** Lets go of the sheets, all of them or only the ones for the other view. */
  private clear(all = true) {
    const blurred = this.pose?.ap > 0.004;
    for (const [key, s] of [...this.sheets]) if (all || !!s.half !== blurred) this.drop(key);
  }
  private reach = 7; // the widest lens blur, in half-size pixels
  private budget = 1_900_000; // pixels
  private asked: [number, number, number] = [1, 1, 1];
  resize(cssWidth: number, cssHeight: number, ratio: number, budget = this.budget) {
    this.asked = [cssWidth, cssHeight, ratio];
    this.budget = budget;
    const r = Math.min(ratio, Math.sqrt(budget / (cssWidth * cssHeight)));
    // Even numbers, because the lens blur works at half size.
    const W = Math.max(2, 2 * Math.round((cssWidth * r) / 2)), H = Math.max(2, 2 * Math.round((cssHeight * r) / 2));
    if (W === this.W && H === this.H && this.shape === cssWidth / cssHeight) return false;
    this.W = W; this.H = H; this.shape = cssWidth / cssHeight;
    this.renderer.setSize(W, H, false);
    this.clear();
    this.mirror.setSize(Math.ceil(W / 2.5), Math.ceil(H / 2.5));
    this.reach = Math.min(18, Math.max(5, H * 0.0078));
    if (this.view && !this.flying) this.pose = this.poseOf(this.view);
    this.redraw();
    return true;
  }

  /** The first picture. All shaders compile before it, in the background, and the rest is done in small
   *  steps: neither the page nor the first move has to wait. */
  async open(view: View) {
    const { renderer, marks } = this, { main, half } = this.sheet(this.W, this.H, true);
    this.view = view;
    this.pose = this.poseOf(view);
    this.aim();
    const mark = new Mesh(SQUARE, this.tint("#f2a93b", 0.7));
    marks.add(mark);
    const passes = (...list: ShaderMaterial[]) => new Scene().add(...list.map((m) => new Mesh(this.quad.geometry, m)));
    const ready = [];
    for (const [target, scene, camera] of [[main, this.scene, this.camera], [half![0], passes(this.down, this.blur), this.quadCamera], [null, passes(this.out, this.plain), this.quadCamera]] as const) {
      renderer.setRenderTarget(target); // a shader is made for the target it will draw to
      ready.push(renderer.compileAsync(scene, camera));
    }
    await Promise.all(ready);
    const breath = () => new Promise((r) => setTimeout(r));
    for (const t of this.skins) { renderer.initTexture(t); await breath(); }
    // Some of the work waits for the first use, so use the playing view's part once, out of sight.
    this.pose = { ...this.poseOf(this.view), ap: 0 };
    this.draw([{ x0: 0, y0: 0, x1: 99, y1: 99 }]);
    marks.remove(mark);
    await breath();
    this.pose = this.poseOf(this.view);
    this.draw(null); // the mirror image has its shadows too, because this is the second time
    this.whole = false;
    this.ready = true;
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
    this.clear();
    this.mirror.dispose();
    this.renderer.dispose();
  }

  // ---- drawing --------------------------------------------------------------------------------

  private poseOf(v: View): Pose {
    const { shape } = this, a = v.frame?.aspect ?? shape, wide = shape > a;
    return {
      eye: new Vector3(...v.eye), look: new Vector3(...v.look), fov: v.fov, sx: v.shift[0], sy: v.shift[1], ap: v.aperture,
      fw: wide ? 1 : a / shape, fh: wide ? shape / a : 1, kx: v.frame?.keep[0] ?? 0.5, ky: v.frame?.keep[1] ?? 0.5,
    };
  }

  private tween(time: number, step: Tween["step"], wait = 0) {
    return new Promise<void>((done) => {
      this.tweens.add({ start: performance.now() + wait, time, step, done });
      this.wake();
    });
  }
  private ready = false; // the first picture is there
  private whole = true;
  private redraw() { this.whole = true; this.wake(); }
  private wake() { this.raf ||= requestAnimationFrame(this.frame); }

  private last = 0;
  private slow = 0;
  private rough = false;
  private frame = (now: number) => {
    this.raf = 0;
    const gap = now - this.last;
    this.last = now;
    if (!this.ready || this.W < 3) return;
    const moving = this.men.filter((m) => m.air);
    // When the camera or most of the pieces move, the whole picture changes: draw all of it, smaller.
    const rough = this.flying || moving.length > 4;
    if (this.rough && !rough) this.whole = true;
    this.rough = rough;
    const parts: Box[] | null = this.whole || rough ? null : moving.map((m) => this.around([m])); // where they were
    for (const t of [...this.tweens]) {
      if (now < t.start) continue;
      const k = Math.min(1, (now - t.start) / t.time);
      t.step(k);
      if (k === 1) { this.tweens.delete(t); t.done(); }
    }
    if (parts) {
      moving.forEach((m, i) => { parts[i] = join(parts[i], this.around([m])); }); // and where they are
      if (this.patch.length) parts.push(this.squares(this.patch));
    }
    this.patch = [];
    this.pace(gap, moving.length > 0);
    const changed = this.whole || moving.length ? "pieces" : this.flying ? "camera" : "marks";
    this.whole = false;
    this.draw(parts && together(parts), rough ? this.flightScale : 1, changed);
    if (this.tweens.size || this.whole) this.wake();
  };

  /** Watches for a device that cannot keep up, and gives it less to draw. */
  private pace(gap: number, moving: boolean) {
    if (!this.tweens.size) {
      if (this.slow > 9 && !this.rough && this.budget > 800_000) this.resize(...this.asked, this.budget * 0.72);
      this.slow = 0;
      return;
    }
    if (gap > 200) return; // the tab was hidden
    if (this.rough) {
      this.slow = gap > 24 ? this.slow + 1 : 0;
      if (this.slow > 2) { this.flightScale = Math.max(0.45, this.flightScale - 0.1); this.slow = 0; }
    } else if (moving && gap > 24) this.slow++;
  }

  private point = new Vector3();
  /** The part of the picture some squares cover. */
  private squares(list: Square[]): Box {
    const b = { ...NOWHERE }, p = this.point;
    for (const sq of list) for (const dx of [-0.56, 0.56]) for (const dz of [-0.56, 0.56]) {
      p.copy(at(sq)).add(EDGE.set(dx, 0, dz)).project(this.camera);
      const X = ((p.x + 1) / 2) * this.W, Y = ((p.y + 1) / 2) * this.H;
      b.x0 = Math.min(b.x0, X); b.x1 = Math.max(b.x1, X); b.y0 = Math.min(b.y0, Y); b.y1 = Math.max(b.y1, Y);
    }
    return b;
  }
  /** The part of the picture some pieces touch. With `reach`, their mirror image and shadow as well. */
  private around(men: Man[], reach = true): Box {
    const b = { ...NOWHERE }, p = this.point, s = this.sun.position;
    const add = (x: number, y: number, z: number) => {
      p.set(x, y, z).project(this.camera);
      const X = ((p.x + 1) / 2) * this.W, Y = ((p.y + 1) / 2) * this.H;
      b.x0 = Math.min(b.x0, X); b.x1 = Math.max(b.x1, X); b.y0 = Math.min(b.y0, Y); b.y1 = Math.max(b.y1, Y);
    };
    for (const m of men) {
      const { x, y, z } = m.body.position, top = y + HEIGHT[m.now] + 0.08;
      for (const dx of [-0.62, 0.62]) for (const dz of [-0.62, 0.62]) {
        add(x + dx, y, z + dz); add(x + dx, top, z + dz);
        if (!reach) continue;
        add(x + dx, -top, z + dz); add(x + dx, TABLE_Y, z + dz);
        const k = (top - TABLE_Y) / (s.y - top); // the shadow of the top, on the table
        add(x + dx + (x - s.x) * k, TABLE_Y, z + dz + (z - s.z) * k);
      }
    }
    return b;
  }

  /** Limits a camera to one area of the picture, from the top left, in pixels. */
  private crop(cam: PerspectiveCamera, x: number, y: number, w: number, h: number) {
    const { W, H, pose: q } = this, fw = W * q.fw, fh = H * q.fh;
    cam.setViewOffset(fw, fh, (fw - W) * q.kx - q.sx * fw + x, (fh - H) * q.ky - q.sy * fh + y, w, h);
    cam.aspect = (this.shape * q.fw) / q.fh;
    cam.updateProjectionMatrix();
    cam.updateMatrixWorld();
  }
  private aim() {
    const { camera, pose: q } = this;
    camera.fov = q.fov;
    camera.position.copy(q.eye); camera.lookAt(q.look);
    this.crop(camera, 0, 0, this.W, this.H);
    this.lens.focus.value = q.eye.distanceTo(q.look);
    this.lens.ap.value = q.ap;
  }

  /** Draws the picture, or only some parts of it. */
  private draw(parts: Box[] | null, scale = 1, changed: "pieces" | "camera" | "marks" = "pieces") {
    const { W, H } = this;
    this.aim();
    if (changed !== "marks") this.support(changed === "pieces");
    const blurred = this.lens.ap.value > 0.004;
    this.lens.maxR.value = this.reach * scale;
    if (!parts) {
      this.paint(this.sheet(Math.round(W * scale), Math.round(H * scale), blurred), 0, 0, W, H, scale);
      return;
    }
    // Reflections are soft, and the lens blur needs to see what is around. Parts start and end on even pixels,
    // so that blurred ones fit the rest of the picture.
    const soft = Math.ceil(H * 0.022), wide = blurred ? 2 * Math.ceil(this.reach + 4) : 0;
    const from = (n: number) => Math.max(0, 2 * Math.floor((n - soft) / 2)), to = (n: number, all: number) => Math.min(all, 2 * Math.ceil((n + soft) / 2));
    for (const b of parts) {
      const x0 = from(b.x0), y0 = from(b.y0), x1 = to(b.x1, W), y1 = to(b.y1, H);
      if (x1 <= x0 || y1 <= y0) continue; // outside the picture
      const l = Math.max(0, x0 - wide), t = Math.max(0, y0 - wide), w = Math.min(W, x1 + wide) - l, h = Math.min(H, y1 + wide) - t;
      this.paint(this.sheet(roundUp(w, W), roundUp(h, H), blurred), l, t, w, h, 1, [x0, y0, x1 - x0, y1 - y0]);
    }
  }

  /** The pieces as the polished board sees them, and the shadows. Those stay as they are when only the
   *  camera moves. */
  private support(shadows: boolean) {
    const { renderer, mirror } = this;
    this.mirrorView();
    this.place(this.sets.cast, this.men);
    this.show("cast");
    for (const o of this.solid) o.visible = false;
    this.slab.visible = true;
    renderer.setRenderTarget(mirror);
    renderer.setClearColor(0, 0);
    renderer.clear();
    renderer.shadowMap.needsUpdate = shadows;
    renderer.render(this.scene, this.mirrorCamera);
    renderer.setClearColor(WALL.set(this.light.wall), 1);
    for (const o of this.solid) o.visible = true;
    this.slab.visible = false;
    this.men.forEach((m, i) => {
      const { x, y, z } = m.body.position, ground = onBoard(x, z) ? 0 : TABLE_Y;
      const size = Math.max(0.001, 1 - (y - ground) * 1.1); // the contact shadow shrinks as a piece lifts
      this.blobs.setMatrixAt(i, M.makeScale(size, 1, size).setPosition(x, ground + 0.004, z));
    });
    this.blobs.instanceMatrix.needsUpdate = true;
  }

  /** Draws one area of the picture (from the bottom left, in pixels) on a sheet and copies it, or the
   *  part of it in `keep`, onto the canvas. */
  private paint(sheet: Sheet, x: number, y: number, w: number, h: number, scale: number, keep?: [number, number, number, number]) {
    const { renderer, partCamera: cam, W, H } = this, { main, half } = sheet, all = w === W && h === H;
    cam.copy(this.camera, false);
    this.crop(cam, x, H - y - h, w, h);

    const near = !this.rough, men = all ? this.men : this.men.filter((m) => { const b = this.around([m], false); return b.x0 < x + w && b.x1 > x && b.y0 < y + h && b.y1 > y; });
    this.place(near ? this.sets.near : this.sets.far, men);
    this.show(near ? "near" : "far");

    const vw = Math.min(sheet.w, Math.round(w * scale)), vh = Math.min(sheet.h, Math.round(h * scale));
    const aim = (t: WebGLRenderTarget, size: number) => { t.viewport.set(0, 0, Math.ceil(vw / size), Math.ceil(vh / size)); t.scissor.copy(t.viewport); t.scissorTest = true; renderer.setRenderTarget(t); };
    this.part.value.set(vw / sheet.w, vh / sheet.h, (vw - 1) / sheet.w, (vh - 1) / sheet.h);
    aim(main, 1);
    renderer.render(this.scene, cam);

    const pass = (m: ShaderMaterial) => { this.quad.material = m; renderer.render(this.quadScene, this.quadCamera); };
    const last = half ? this.out : this.plain;
    if (half) {
      Object.assign(this.down.uniforms, { tC: { value: main.texture }, tD: { value: main.depthTexture } });
      this.down.uniforms.px.value.set(1 / sheet.w, 1 / sheet.h);
      aim(half[0], 2); pass(this.down);
      this.blur.uniforms.tC.value = half[0].texture;
      this.blur.uniforms.px.value.set(2 / sheet.w, 2 / sheet.h);
      aim(half[1], 2); pass(this.blur);
      last.uniforms.tB.value = half[1].texture; last.uniforms.tD.value = main.depthTexture;
    }
    last.uniforms.tC.value = main.texture; last.uniforms.gr.value = this.grain;
    renderer.setRenderTarget(null);
    renderer.setViewport(x, y, w, h);
    renderer.setScissorTest(!!keep);
    if (keep) renderer.setScissor(...keep);
    pass(last);
    renderer.setScissorTest(false);
  }

  /** The camera reflected in the board's surface, with everything below that surface cut away. */
  private mirrorView() {
    const c = this.mirrorCamera, flip = FLIP;
    c.matrixAutoUpdate = false;
    c.matrixWorldAutoUpdate = false;
    c.projectionMatrix.copy(this.camera.projectionMatrix);
    c.matrixWorld.copy(flip).multiply(this.camera.matrixWorld).multiply(flip);
    c.matrixWorldInverse.copy(c.matrixWorld).invert();
    this.mirrorMatrix.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(c.projectionMatrix).multiply(c.matrixWorldInverse);
    const plane = new Plane().setFromNormalAndCoplanarPoint(new Vector3(0, 1, 0), new Vector3(0, 0.003, 0)).applyMatrix4(c.matrixWorldInverse);
    const clip = new Vector4(plane.normal.x, plane.normal.y, plane.normal.z, plane.constant), e = c.projectionMatrix.elements;
    clip.multiplyScalar(2 / clip.dot(new Vector4((Math.sign(clip.x) + e[8]) / e[0], (Math.sign(clip.y) + e[9]) / e[5], -1, (1 + e[10]) / e[14])));
    e[2] = clip.x; e[6] = clip.y; e[10] = clip.z + 1; e[14] = clip.w;
    c.projectionMatrixInverse.copy(c.projectionMatrix).invert();
  }
}

const NOWHERE: Box = { x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity };
const join = (a: Box, b: Box): Box => ({ x0: Math.min(a.x0, b.x0), y0: Math.min(a.y0, b.y0), x1: Math.max(a.x1, b.x1), y1: Math.max(a.y1, b.y1) });
const EDGE = new Vector3();
/** Puts parts that touch into one. */
function together(list: Box[]) {
  const out: Box[] = [];
  for (let b of list) {
    for (let i = 0; i < out.length; i++) {
      const o = out[i];
      if (b.x0 < o.x1 && b.x1 > o.x0 && b.y0 < o.y1 && b.y1 > o.y0) { b = join(b, o); out.splice(i, 1); i = -1; }
    }
    out.push(b);
  }
  return out;
}
/** The side of a sheet for something `n` pixels long. A few sizes only, so that sheets can be used again. */
const roundUp = (n: number, all: number) => Math.min(all, [256, 384, 576, 832, 1216].find((side) => side >= n) ?? all);
const SHADOW = Number((globalThis as { SHADOW?: number }).SHADOW ?? 1024); // the dearest part of a picture: 2048 looks the same and costs three times as much
const onBoard = (x: number, z: number) => Math.abs(x) < 4.75 && Math.abs(z) < 4.75;
const M = new Matrix4();
const FLIP = new Matrix4().makeScale(1, -1, 1);
const WALL = new Color();
const SQUARE = new PlaneGeometry(1, 1);
const DOT = new CircleGeometry(0.13, 32);
const RING = new RingGeometry(0.4, 0.48, 48);
const FRAME = new RingGeometry(0.62, 0.7, 4, 1, Math.PI / 4);
