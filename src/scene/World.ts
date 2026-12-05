import * as THREE from "three";
import { Navigation } from "./navigation";
import { CameraRoutes } from "./cameraRoutes";
import { clearSave, defaults, loadSave, writeSave, type SaveData, type Settings } from "./save";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { buildAvenue, buildChurch, buildMosque, buildTemple } from "./architecture";
import { AudioEngine } from "./audio";
import { Effects, FOG_COLOR, FOG_DENSITY, SUN_DIR, buildBubbles, buildLightRays, buildMarineSnow, buildSky } from "./atmosphere";
import { CaveBuild, buildCave } from "./caves";
import { GlyphId, RELICS, RelicDef, SYMBOLS, SymbolDef, TREASURE } from "./content";
import { CoralReef } from "./coral";
import { FishSystem, Jelly, JellySystem, MantaSystem } from "./creatures";
import { HaloField } from "./halos";
import { CARVES, CAVE_A, CAVE_B, LAYOUT, facing } from "./layout";
import { Mats, makeMaterials } from "./materials";
import { clamp, smoothstep } from "./noise";
import { RelicModel, buildClam, buildRelicModel } from "./relics";
import { Anchor, Structure, buildColossus, buildSentinel } from "./statues";
import { buildKelp, buildRocks, buildTerrain, floorAt, heightAt } from "./terrain";
import { makeBubbleSprite, makeDetailTexture, makeGlyphTexture, makeMosaicTexture, makeSoftSprite } from "./textures";
import { patchMaterial } from "./uw";
import { UW } from "./uw";

/* ------------------------------ public types ------------------------------ */
export interface Progress {
  relics: string[];
  relicTotal: number;
  symbols: GlyphId[];
  symbolTotal: number;
  corals: number;
  coralGoal: number;
  coralTotal: number;
  vaultOpen: boolean;
  treasure: boolean;
  pearlUnlocked: boolean;
  locations: string[];
}

export interface RevealData {
  kind: "relic" | "symbol" | "treasure" | "pearl";
  id: string;
  title: string;
  subtitle: string;
  text: string;
  glyph?: GlyphId;
}

export interface ToastData {
  kind: "info" | "relic" | "symbol" | "reef" | "vault";
  title: string;
  text?: string;
}

export interface WorldEvents {
  onProgress(p: Progress): void;
  onReveal(r: RevealData | null): void;
  onToast(t: ToastData): void;
  onHover(label: string | null): void;
  onLoad(pct: number, msg: string): void;
  onTour(caption: string | null): void;
  onFlight?(active: boolean): void;
  onSequence?(active: boolean): void;
  onTelemetry?(data: { location: string; depth: number; heading: number; fps: number }): void;
  onError?(message: string): void;
}

/* --------------------------------- helpers -------------------------------- */
const CORAL_GOAL = 12;
const SYMBOL_COLORS: Record<GlyphId, number> = { wave: 0x4de6ff, eye: 0xffd36b, spiral: 0x7dffb3, sun: 0xffb04a, trident: 0xb79bff };
const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const easeOut = (t: number) => 1 - Math.pow(1 - t, 3);
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

interface RelicEnt {
  def: RelicDef;
  model: RelicModel;
  holder: THREE.Group;
  base: THREE.Vector3;
  hit: THREE.Mesh;
  halo: number;
  found: boolean;
  active: boolean;
  excite: number;
  phase: number;
  viewDist: number;
}

interface SymbolEnt {
  def: SymbolDef;
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  pos: THREE.Vector3;
  normal: THREE.Vector3;
  hit: THREE.Mesh;
  halo: number;
  found: boolean;
  prox: number;
  color: THREE.Color;
  shimmer: number;
}

type Pick =
  | { kind: "relic"; ent: RelicEnt; dist: number; point: THREE.Vector3; r: number }
  | { kind: "symbol"; ent: SymbolEnt; dist: number; point: THREE.Vector3; r: number }
  | { kind: "coral"; index: number; dist: number; point: THREE.Vector3; r: number }
  | { kind: "jelly"; jelly: Jelly; dist: number; point: THREE.Vector3; r: number }
  | { kind: "chest"; dist: number; point: THREE.Vector3; r: number }
  | { kind: "clam"; dist: number; point: THREE.Vector3; r: number };

interface Flight {
  from: THREE.Vector3;
  fromT: THREE.Vector3;
  to: THREE.Vector3;
  toT: THREE.Vector3;
  t: number;
  dur: number;
  arc: number;
  unlock: boolean;
  path: THREE.Vector3[];
  distances: number[];
  length: number;
  done: (completed: boolean) => void;
}

/* ---------------------------------- World --------------------------------- */
export class World {
  readonly renderer: THREE.WebGLRenderer;
  readonly scene = new THREE.Scene();
  readonly camera: THREE.PerspectiveCamera;
  readonly controls: OrbitControls;
  readonly audio = new AudioEngine();
  readonly mobile: boolean;

  private Q: { seg: number; snow: number; rays: number; shadow: number; fish: number; rocks: number; kelp: number; pr: number; coral: number; halos: number };
  private raf = 0;
  private last = 0;
  private t = 0;
  private disposed = false;
  started = false;
  private built = false;

  // lights
  private sun!: THREE.DirectionalLight;
  private hemi!: THREE.HemisphereLight;
  private lantern!: THREE.PointLight;
  private eventLight!: THREE.PointLight;
  private caveLightA!: THREE.PointLight;
  private caveLightB!: THREE.PointLight;
  private eventPeak = 0;
  private eventT = 99;
  private eventDur = 1.4;

  // world
  private mats!: Mats;
  private terrain!: THREE.Mesh;
  private sky!: THREE.Mesh;
  private halo!: HaloField;
  private effects!: Effects;
  private snow!: ReturnType<typeof buildMarineSnow>;
  private rays!: ReturnType<typeof buildLightRays>;
  private bubbles!: THREE.Points;
  private reef!: CoralReef;
  private fish!: FishSystem;
  private jellies!: JellySystem;
  private mantas!: MantaSystem;
  private caveA!: CaveBuild;
  private caveB!: CaveBuild;
  private clam!: ReturnType<typeof buildClam>;
  private clamPos = V();
  private relics: RelicEnt[] = [];
  private symbols: SymbolEnt[] = [];
  private hitMeshes: THREE.Object3D[] = [];
  private occluders: THREE.Mesh[] = [];

  // state
  private foundSymbols = new Set<GlyphId>();
  private vaultOpen = false;
  private chestOpen = false;
  private chestOpening = false;
  private pearlUnlocked = false;
  private pearlStarted = false;
  private doorT = -1;
  private chestT = -1;
  private clamT = -1;
  private locked = false;
  private touring = false;
  private seq = 0;
  private flight: Flight | null = null;
  private returnPose: { pos: THREE.Vector3; target: THREE.Vector3 } | null = null;
  private revealing = false;
  private inspectedRelic: string | null = null;
  private pendingVault = false;
  private caveF = 0;
  private lastInput = 0;
  private overlay = false;
  private velocity = V();
  private joystick = { x: 0, y: 0, vertical: 0 };
  private navigation = new Navigation();
  private routes = new CameraRoutes(this.navigation);
  private previous = V();
  private envTarget?: THREE.WebGLRenderTarget;
  private waiters: { test: () => boolean; token: number; resolve: () => void }[] = [];
  private saved: SaveData | null = loadSave();
  settings: Settings = this.saved?.settings ?? defaults();
  private locations = new Set<string>();
  private telemetryT = 0;
  private measuredFps = 0;
  private lastSave = 0;
  private storageWarned = false;
  private savingEnabled = true;
  private shake = 0;
  private shakeOff = V();
  private keys = new Set<string>();
  private hoverLabel: string | null = null;
  private hoverCoral = -1;
  private lastHover = 0;

  // input
  private raycaster = new THREE.Raycaster();
  private ndc = new THREE.Vector2();
  private down: { x: number; y: number; lastX: number; lastY: number; dragged: boolean; t: number; id: number } | null = null;
  private pointers = new Set<number>();
  private ro?: ResizeObserver;

  // perf
  private frames = 0;
  private acc = 0;
  private pr: number;
  private slowWindows = 0;

  private readonly home = { pos: V(0, 15, 58), target: V(0, 4, -8) };

  constructor(private container: HTMLElement, private ev: WorldEvents) {
    const coarse = typeof matchMedia !== "undefined" && matchMedia("(pointer: coarse)").matches;
    this.mobile = coarse || Math.min(window.innerWidth, window.innerHeight) < 560;
    const m = this.mobile;
    this.Q = {
      seg: m ? 120 : 190,
      snow: m ? 650 : 1500,
      rays: m ? 7 : 12,
      shadow: m ? 1024 : 2048,
      fish: m ? 0.6 : 1,
      rocks: m ? 60 : 120,
      kelp: m ? 55 : 110,
      pr: m ? 1.5 : 2,
      coral: m ? 0.8 : 1,
      halos: 520,
    };
    this.pr = Math.min(window.devicePixelRatio || 1, this.Q.pr);
    this.renderer = new THREE.WebGLRenderer({ antialias: !m, powerPreference: "high-performance" });
    this.renderer.setPixelRatio(this.pr);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.0;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.shadowMap.autoUpdate = false;
    this.renderer.setClearColor(FOG_COLOR);
    const el = this.renderer.domElement;
    el.style.display = "block";
    el.style.width = "100%";
    el.style.height = "100%";
    el.style.outline = "none";
    container.appendChild(el);

    this.scene.background = new THREE.Color(FOG_COLOR);
    this.scene.fog = new THREE.FogExp2(FOG_COLOR, FOG_DENSITY);
    this.camera = new THREE.PerspectiveCamera(58, 1, 0.1, 420);
    this.camera.position.set(0, 46, 112);

    this.controls = new OrbitControls(this.camera, el);
    const c = this.controls;
    c.enableDamping = true;
    c.dampingFactor = 0.07;
    c.rotateSpeed = 0.55;
    c.zoomSpeed = 0.85;
    c.panSpeed = 0.7;
    c.screenSpacePanning = true;
    c.minDistance = 0.05;
    c.maxDistance = 85;
    c.enablePan = false;
    c.enableZoom = false;
    c.mouseButtons = { LEFT: null, MIDDLE: null, RIGHT: null };
    c.touches = { ONE: null, TWO: null };
    c.minPolarAngle = 0.12;
    c.maxPolarAngle = Math.PI * 0.9;
    c.autoRotateSpeed = 0.35;
    c.target.set(0, 8, -10);
    c.enabled = false;
    c.addEventListener("start", () => {
      this.lastInput = this.t;
      this.stopTour();
    });

    if (import.meta.env.DEV && typeof location !== "undefined" && location.search.includes("debug")) (window as unknown as { __world: World }).__world = this;
    this.resize();
    this.ro = new ResizeObserver(() => this.resize());
    this.ro.observe(container);

    el.addEventListener("pointerdown", this.onDown);
    el.addEventListener("pointerup", this.onUp);
    el.addEventListener("pointercancel", this.onCancel);
    el.addEventListener("pointermove", this.onMove);
    el.addEventListener("pointerleave", this.onLeave);
    el.addEventListener("wheel", this.onWheel, { passive: true });
    window.addEventListener("keydown", this.onKey);
    window.addEventListener("keyup", this.onKeyUp);
    window.addEventListener("blur", this.onBlur);
    document.addEventListener("visibilitychange", this.onVisibility);
    el.addEventListener("webglcontextlost", this.onContextLost);
    el.addEventListener("webglcontextrestored", this.onContextRestored);
    el.addEventListener("contextmenu", this.onContextMenu);
  }

  /* ------------------------------------------------------------------ */
  /*  BUILD                                                              */
  /* ------------------------------------------------------------------ */
  async build() {
    const step = async (pct: number, msg: string) => {
      if (this.disposed) throw new Error("disposed");
      this.ev.onLoad(pct, msg);
      await new Promise<void>((r) => requestAnimationFrame(() => r()));
      if (this.disposed) throw new Error("disposed");
    };
    const Q = this.Q;
    await step(3, "Flooding the valley…");
    UW.uDetail.value = makeDetailTexture(256);
    const soft = makeSoftSprite();
    const bubbleTex = makeBubbleSprite();
    this.mats = makeMaterials();
    const mats = this.mats;
    this.makeEnvironment();
    this.setupLights();

    await step(12, "Shaping the seabed…");
    this.terrain = buildTerrain(Q.seg);
    this.scene.add(this.terrain);
    this.sky = buildSky();
    this.scene.add(this.sky);
    // faded mosaic floor of the central plaza
    const mosaic = new THREE.Mesh(
      new THREE.CircleGeometry(25, 64),
      patchMaterial(
        new THREE.MeshStandardMaterial({ map: makeMosaicTexture(), alphaTest: 0.4, roughness: 0.9, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }),
        { tri: 0.3, triAmt: 0.45, moss: 0.25, caustic: 1 }
      )
    );
    mosaic.rotation.x = -Math.PI / 2;
    mosaic.position.set(0, 0.05, 0);
    mosaic.receiveShadow = true;
    this.scene.add(mosaic);

    this.halo = new HaloField(Q.halos, soft, FOG_DENSITY);
    this.effects = new Effects(soft, FOG_DENSITY, this.mobile ? 260 : 420);

    await step(24, "Raising temples, hall and church…");
    const temple = buildTemple(mats);
    const mosque = buildMosque(mats);
    const church = buildChurch(mats);
    const colossus = buildColossus(mats);
    const sentinel = buildSentinel(mats);
    const place = (s: Structure, x: number, z: number) => {
      s.group.position.set(x, 0, z);
      s.group.rotation.y = facing(x, z);
      this.scene.add(s.group);
      s.group.updateMatrixWorld(true);
    };
    place(temple, LAYOUT.temple.x, LAYOUT.temple.z);
    place(mosque, LAYOUT.mosque.x, LAYOUT.mosque.z);
    place(church, LAYOUT.church.x, LAYOUT.church.z);
    place(colossus, LAYOUT.colossus.x, LAYOUT.colossus.z);
    place(sentinel, LAYOUT.sentinel.x, LAYOUT.sentinel.z);
    const avenue = buildAvenue(mats);
    this.scene.add(avenue);
    const structures = [temple, mosque, church, colossus, sentinel];

    await step(42, "Carving the caves…");
    this.caveA = buildCave(CAVE_A, mats, [0x2fe0ff, 0x4d9bff, 0x7dffe0], 3);
    this.caveB = buildCave(CAVE_B, mats, [0xb06bff, 0x44e6ff, 0xff6fd0, 0x7da0ff], 8);
    [
      [this.caveA, CAVE_A],
      [this.caveB, CAVE_B],
    ].forEach(([cv, cfg]) => {
      const c = cv as CaveBuild;
      const f = cfg as typeof CAVE_A;
      c.group.position.set(f.x, 0, f.z);
      c.group.rotation.y = f.yaw;
      this.scene.add(c.group);
      c.group.updateMatrixWorld(true);
    });

    await step(54, "Growing reefs and kelp…");
    const avoid = (x: number, z: number) => {
      for (const s of CARVES) if ((x - s.x) ** 2 + (z - s.z) ** 2 < (s.r + 5) ** 2) return true;
      const near = (px: number, pz: number, r: number) => (x - px) ** 2 + (z - pz) ** 2 < r * r;
      return (
        near(LAYOUT.temple.x, LAYOUT.temple.z, 17) ||
        near(LAYOUT.mosque.x, LAYOUT.mosque.z, 20) ||
        near(LAYOUT.church.x, LAYOUT.church.z, 19) ||
        near(0, 0, 18) ||
        near(0, 58, 12) ||
        near(0, -34, 9) ||
        near(LAYOUT.sentinel.x, LAYOUT.sentinel.z, 10) ||
        LAYOUT.reefs.some((r) => near(r.x, r.z, r.r + 3))
      );
    };
    const rocks = buildRocks(Q.rocks, avoid);
    this.scene.add(rocks);
    this.scene.add(buildKelp(Q.kelp, avoid));
    this.reef = new CoralReef(this.halo, Q.coral);
    this.scene.add(this.reef.group);

    // giant clam (hosts the Heart-Pearl)
    this.clam = buildClam();
    this.clamPos.set(LAYOUT.clam.x, heightAt(LAYOUT.clam.x, LAYOUT.clam.z), LAYOUT.clam.z);
    this.clam.root.position.copy(this.clamPos);
    this.clam.root.rotation.y = 0.5;
    this.clam.root.scale.setScalar(1.15);
    this.scene.add(this.clam.root);

    await step(70, "Awakening the sea creatures…");
    this.fish = new FishSystem(Q.fish);
    this.scene.add(this.fish.group);
    this.jellies = new JellySystem(this.halo, FOG_DENSITY, this.mobile ? 7 : 9);
    this.scene.add(this.jellies.group);
    this.mantas = new MantaSystem();
    this.scene.add(this.mantas.group);

    await step(80, "Letting the light in…");
    this.rays = buildLightRays(Q.rays);
    this.scene.add(this.rays.group);
    this.snow = buildMarineSnow(Q.snow);
    this.scene.add(this.snow.points);
    const vents: [number, number, number][] = [
      ...LAYOUT.reefs.map((r) => [r.x, heightAt(r.x, r.z), r.z] as [number, number, number]),
      [-14, 0, -8],
      [16, 0, -22],
      [-22, 0, 30],
      [0, 0, 24],
      [LAYOUT.church.x + 12, 0, LAYOUT.church.z + 12],
    ];
    this.bubbles = buildBubbles(vents, this.mobile ? 20 : 34, bubbleTex, this.snow.uScale);
    this.scene.add(this.bubbles);
    this.scene.add(this.halo.points);
    this.scene.add(this.effects.halo.points);

    await step(88, "Hiding relics and symbols…");
    this.placeRelics(structures);
    this.placeSymbols(structures);
    this.addCrystalHalos();
    this.makeVaultHits();

    // gather things that block clicks
    const collect = (o: THREE.Object3D) =>
      o.traverse((c) => {
        const m = c as THREE.Mesh;
        if (m.isMesh && m.castShadow) this.occluders.push(m);
      });
    structures.forEach((s) => collect(s.group));
    collect(avenue);
    collect(rocks);
    collect(this.caveA.group);
    collect(this.caveB.group);

    this.scene.updateMatrixWorld(true);
    this.occluders.forEach(m => {
      let dynamic=false;
      for(let node:THREE.Object3D|null=m;node;node=node.parent)if(node===this.caveA.door?.group)dynamic=true;
      this.navigation.add(m,dynamic);
    });
    const anchors=[this.home.pos,...this.tourPois().map(p=>p.pos),...this.relics.map(r=>this.relicView(r).pos),...this.symbols.map(s=>this.symbolView(s).pos)];
    for(const cave of [this.caveA,this.caveB])for(let i=0;i<=25;i++)anchors.push(cave.group.localToWorld(cave.point(i/25).setY(3)));
    this.routes.setAnchors(anchors);
    this.applySettings(this.settings);
    await step(94, "Warming up the shaders…");
    this.camera.position.copy(this.home.pos).add(V(0, 30, 50));
    this.controls.target.copy(this.home.target);
    this.renderer.debug.onShaderError = (gl, program, vertex, fragment) => {
      console.error("Underwater shader compilation", gl.getProgramInfoLog(program), gl.getShaderInfoLog(vertex), gl.getShaderInfoLog(fragment));
      this.ev.onError?.("A water shader could not compile. Reload or try another WebGL browser.");
    };
    try {
      if(this.renderer.extensions.has("KHR_parallel_shader_compile"))await this.renderer.compileAsync(this.scene,this.camera);
      else {
        console.info("Parallel shader compilation is unavailable; preparing shaders synchronously.");
        this.renderer.compile(this.scene,this.camera);
      }
    }
    catch (error) { console.error(error); throw new Error("Shader preparation failed"); }
    if (this.disposed) throw new Error("disposed");
    this.restore();
    this.applySettings(this.settings);
    this.renderer.shadowMap.needsUpdate = true;
    this.halo.commit();
    this.built = true;
    this.emitProgress();
    await step(100, "Ready");
    this.last = performance.now() / 1000;
    this.raf = requestAnimationFrame(this.loop);
  }

  private makeEnvironment() {
    const g = new THREE.SphereGeometry(10, 24, 16);
    const pos = g.attributes.position as THREE.BufferAttribute;
    const col = new Float32Array(pos.count * 3);
    const top = new THREE.Color(0xa6f4ee);
    const mid = new THREE.Color(0x1f7f90);
    const bot = new THREE.Color(0x05222c);
    const c = new THREE.Color();
    for (let i = 0; i < pos.count; i++) {
      const y = pos.getY(i) / 10;
      if (y > 0) c.copy(mid).lerp(top, Math.pow(y, 0.8));
      else c.copy(mid).lerp(bot, Math.min(1, -y * 1.4));
      col[i * 3] = c.r;
      col[i * 3 + 1] = c.g;
      col[i * 3 + 2] = c.b;
    }
    g.setAttribute("color", new THREE.BufferAttribute(col, 3));
    const s = new THREE.Scene();
    s.add(new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide })));
    const sunDisc = new THREE.Mesh(new THREE.SphereGeometry(1.4, 8, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(6, 6, 5.5) }));
    sunDisc.position.set(2.6, 8.2, 1.6);
    s.add(sunDisc);
    const pm = new THREE.PMREMGenerator(this.renderer);
    const rt = pm.fromScene(s, 0.03);
    this.envTarget = rt;
    this.scene.environment = rt.texture;
    this.scene.environmentIntensity = 0.5;
    pm.dispose();
    s.traverse(o => { const mesh = o as THREE.Mesh; mesh.geometry?.dispose(); if (mesh.material) (mesh.material as THREE.Material).dispose(); });
  }

  private setupLights() {
    this.hemi = new THREE.HemisphereLight(0x7fe0f0, 0x0a2d3a, 0.7);
    this.scene.add(this.hemi);
    this.sun = new THREE.DirectionalLight(0xcdf6ff, 2.0);
    const tgt = V(0, 0, -10);
    this.sun.position.copy(tgt).addScaledVector(SUN_DIR, -150);
    this.sun.target.position.copy(tgt);
    this.sun.castShadow = true;
    const sh = this.sun.shadow;
    sh.mapSize.set(this.Q.shadow, this.Q.shadow);
    const R = 100;
    sh.camera.left = -R;
    sh.camera.right = R;
    sh.camera.top = R;
    sh.camera.bottom = -R;
    sh.camera.near = 20;
    sh.camera.far = 330;
    sh.bias = -0.0004;
    sh.normalBias = 0.07;
    this.scene.add(this.sun, this.sun.target);

    this.lantern = new THREE.PointLight(0xbdf3ff, 10, 28, 1.6);
    this.eventLight = new THREE.PointLight(0xffffff, 0, 34, 1.6);
    this.caveLightA = new THREE.PointLight(0x35c8ff, 11, 26, 1.6);
    this.caveLightB = new THREE.PointLight(0xa070ff, 11, 22, 1.6);
    this.scene.add(this.lantern, this.eventLight, this.caveLightA, this.caveLightB);
  }

  private world(s: Structure, a: Anchor) {
    const p = V(...a.local);
    s.group.localToWorld(p);
    return { pos: p, yaw: s.group.rotation.y + (a.yaw ?? 0), pitch: a.pitch ?? 0 };
  }

  private registerHit(radius: number, pos: THREE.Vector3, enabled: () => boolean, data: object) {
    const m = new THREE.Mesh(new THREE.SphereGeometry(1, 8, 6), new THREE.MeshBasicMaterial({ visible: false }));
    m.position.copy(pos);
    m.scale.setScalar(radius * (this.mobile ? 1.3 : 1));
    m.visible = false;
    m.userData = { enabled, ...data, radius: m.scale.x };
    this.scene.add(m);
    m.updateMatrixWorld(true);
    this.hitMeshes.push(m);
    return m;
  }

  private placeRelics(structures: Structure[]) {
    const [temple, mosque, church, colossus, sentinel] = structures;
    const anchors: Record<string, THREE.Vector3> = {};
    const grab = (s: Structure) => s.relics.forEach((a) => (anchors[a.id] = this.world(s, a).pos));
    [temple, mosque, church, colossus, sentinel].forEach(grab);
    anchors.amphora = V(-3.2, 1.45, -18.5);
    const orbL = this.caveB.point(0.86);
    anchors.orb = this.caveB.group.localToWorld(V(orbL.x, 1.5, orbL.z));
    anchors.pearl = this.clamPos.clone().add(V(0, 1.55, 0).multiplyScalar(1.15));

    RELICS.forEach((def, i) => {
      const model = buildRelicModel(def.id, this.mats);
      const holder = new THREE.Group();
      holder.add(model.group);
      const base = anchors[def.id] ?? V();
      holder.position.copy(base);
      holder.visible = !def.secret;
      this.scene.add(holder);
      const ent: RelicEnt = {
        def,
        model,
        holder,
        base,
        hit: null as unknown as THREE.Mesh,
        halo: this.halo.add(base.x, base.y, base.z, model.glow, model.haloSize * 0.8, def.secret ? 0 : 0.45),
        found: false,
        active: !def.secret,
        excite: 0,
        phase: i * 1.7,
        viewDist: def.id === "orb" ? 4.2 : 4.6,
      };
      ent.hit = this.registerHit(0.85, base, () => ent.active, { kind: "relic", ent });
      this.relics.push(ent);
    });
  }

  private placeSymbols(structures: Structure[]) {
    const [temple, mosque, church, colossus] = structures;
    const sources: { id: GlyphId; pos: THREE.Vector3; yaw: number; pitch: number }[] = [];
    [temple, mosque, church, colossus].forEach((s) =>
      s.symbols.forEach((a) => {
        const w = this.world(s, a);
        sources.push({ id: a.id as GlyphId, pos: w.pos, yaw: w.yaw, pitch: w.pitch });
      })
    );
    const wl = this.caveB.wall(0.64, 0.12 * Math.PI);
    sources.push({ id: "trident", pos: this.caveB.group.localToWorld(V(...wl.pos)), yaw: CAVE_B.yaw + wl.yaw, pitch: wl.pitch });
    // order like SYMBOLS
    SYMBOLS.forEach((def) => {
      const s = sources.find((x) => x.id === def.id);
      if (!s) return;
      const color = new THREE.Color(SYMBOL_COLORS[def.id]);
      const mat = new THREE.MeshBasicMaterial({
        map: makeGlyphTexture(def.id),
        color,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -3,
        polygonOffsetUnits: -3,
      });
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2.0, 2.0), mat);
      mesh.position.copy(s.pos);
      mesh.rotation.set(s.pitch, s.yaw, 0, "YXZ");
      this.scene.add(mesh);
      const normal = V(0, 0, 1).applyEuler(mesh.rotation);
      const ent: SymbolEnt = {
        def,
        mesh,
        mat,
        pos: s.pos.clone(),
        normal,
        hit: null as unknown as THREE.Mesh,
        halo: this.halo.add(s.pos.x, s.pos.y, s.pos.z, color, 3.2, 0),
        found: false,
        prox: 0,
        color,
        shimmer: 0,
      };
      ent.hit = this.registerHit(1.5, s.pos.clone().addScaledVector(normal, 0.3), () => ent.found || ent.prox > 0.18, { kind: "symbol", ent });
      this.symbols.push(ent);
    });
  }

  private addCrystalHalos() {
    [this.caveA, this.caveB].forEach((c) =>
      c.crystals.forEach((k) => {
        const w = c.group.localToWorld(k.pos.clone());
        this.halo.add(w.x, w.y, w.z, k.color, 3.0, 0.35);
      })
    );
    const pa = this.caveA.group.localToWorld(this.caveA.point(0.28));
    this.caveLightA.position.copy(pa).add(V(0, 1.2, 0));
    const pb = this.caveB.group.localToWorld(this.caveB.point(0.5));
    this.caveLightB.position.copy(pb).add(V(0, 1.2, 0));
  }

  private makeVaultHits() {
    const tr = this.caveA.treasure!;
    const chestW = this.caveA.group.localToWorld(tr.chest.clone());
    this.registerHit(2.3, chestW, () => this.vaultOpen && !this.chestOpen, { kind: "chest" });
    this.registerHit(2.6, this.clamPos.clone().add(V(0, 1.2, 0)), () => !this.pearlUnlocked, { kind: "clam" });
  }

  /* ------------------------------------------------------------------ */
  /*  PUBLIC API                                                         */
  /* ------------------------------------------------------------------ */
  getProgress(): Progress {
    return {
      relics: this.relics.filter((r) => r.found).map((r) => r.def.id),
      relicTotal: RELICS.length,
      symbols: [...this.foundSymbols],
      symbolTotal: SYMBOLS.length,
      corals: this.reef ? this.reef.litCount : 0,
      coralGoal: CORAL_GOAL,
      coralTotal: this.reef ? this.reef.corals.length : 0,
      vaultOpen: this.vaultOpen,
      treasure: this.chestOpen,
      pearlUnlocked: this.pearlUnlocked,
      locations: [...this.locations],
    };
  }

  private emitProgress() {
    this.ev.onProgress(this.getProgress());
    if (this.built) this.persist();
  }

  async start() {
    if (this.started || !this.built) return;
    this.started = true;
    try { this.audio.init(); this.audio.configure(this.settings); } catch (e) { console.warn("Audio unavailable", e); }
    this.lastInput = this.t;
    if (this.saved?.pose) {
      const position=V().fromArray(this.saved.pose.position),target=V().fromArray(this.saved.pose.target);
      if(this.navigation.isSafe(position) && position.distanceToSquared(target)>0.01) {
        this.camera.position.copy(position);this.controls.target.copy(target);this.camera.lookAt(target);
        this.controls.enabled=!this.overlay; return;
      }
      this.ev.onToast({kind:"info",title:"Returned to safe water",text:"The saved view was obstructed. Your discoveries have been preserved."});
      this.camera.position.copy(this.home.pos);this.controls.target.copy(this.home.target);this.camera.lookAt(this.home.target);return;
    }
    this.camera.position.set(0, 52, 118);
    this.controls.target.set(0, 8, -14);
    await this.fly(this.home.pos, this.home.target, 7.5, 6, true);
    this.lastInput = this.t;
  }

  setMuted(m: boolean) {
    this.settings.muted = m;
    this.audio.setMuted(m);
    this.persist();
  }

  async resetView() {
    this.skipSequence();
    this.dismissReveal(true);
    this.audio.click();
    if(!await this.fly(this.home.pos,this.home.target,3.4,6,true) && !this.disposed) {
      this.camera.position.copy(this.home.pos);this.controls.target.copy(this.home.target);this.camera.lookAt(this.home.target);
      this.controls.enabled=!this.overlay;this.persist();
    }
  }

  async startTour() {
    if (this.touring) { this.stopTour(); return; }
    if (this.locked || this.overlay || this.revealing || !this.started) return;
    this.stopTour();
    this.dismissReveal(true);
    const token = ++this.seq;
    this.touring = true;
    this.audio.click();
    const pois = this.tourPois();
    for (const p of pois) {
      if (token !== this.seq) return;
      this.ev.onTour(p.caption);
      if (!await this.fly(p.pos, p.target, 5.0, 5, false)) { this.stopTour(); return; }
      if (token !== this.seq) return;
      await this.wait(2.6, token);
    }
    if (token !== this.seq) return;
    this.ev.onTour(null);
    await this.fly(this.home.pos, this.home.target, 5, 6, false);
    if (token !== this.seq) return;
    this.touring = false;
    this.controls.enabled = !this.locked && !this.overlay && !this.revealing;
  }

  private tourPois() {
    const L = (g: THREE.Object3D, p: [number, number, number]) => g.localToWorld(V(...p));
    const placeGroup = (x: number, z: number) => {
      const g = new THREE.Object3D();
      g.position.set(x, 0, z);
      g.rotation.y = facing(x, z);
      g.updateMatrixWorld(true);
      return g;
    };
    const t = placeGroup(LAYOUT.temple.x, LAYOUT.temple.z);
    const m = placeGroup(LAYOUT.mosque.x, LAYOUT.mosque.z);
    const c = placeGroup(LAYOUT.church.x, LAYOUT.church.z);
    const cA = placeGroup(CAVE_A.x, CAVE_A.z);
    cA.rotation.y = CAVE_A.yaw;
    cA.updateMatrixWorld(true);
    const cB = placeGroup(CAVE_B.x, CAVE_B.z);
    cB.rotation.y = CAVE_B.yaw;
    cB.updateMatrixWorld(true);
    const [ra, rb] = LAYOUT.reefs;
    return [
      { caption: "The Colossus: a king who ruled by listening", pos: V(-20, 12, 22), target: V(0, 9, -4) },
      { caption: "The Temple of Tides", pos: L(t, [8, 8, 32]), target: L(t, [0, 6, 0]) },
      { caption: "The Eastern Hall: dome, minarets and a silent courtyard", pos: L(m, [-8, 11, 40]), target: L(m, [0, 8, 2]) },
      { caption: "The Bell Church, still standing tall", pos: L(c, [12, 10, 44]), target: L(c, [0, 13, 0]) },
      { caption: "The Southeast Reef: touch the corals to wake them", pos: V(ra.x - 13, 6, ra.z + 15), target: V(ra.x, 1.5, ra.z) },
      { caption: "The Southwest Reef", pos: V(rb.x + 12, 6, rb.z + 14), target: V(rb.x, 1.5, rb.z) },
      { caption: "A sealed cave to the north-west…", pos: L(cA, [7, 4.5, 24]), target: L(cA, [0, 3, -4]) },
      { caption: "…and the Glimmering Grotto to the north-east", pos: L(cB, [-6, 4.5, 22]), target: L(cB, [0, 3, -4]) },
    ];
  }

  stopTour() {
    if (!this.touring) return;
    this.seq++;
    this.touring = false;
    this.ev.onTour(null);
    if (this.flight) {
      const f = this.flight;
      this.flight = null;
      f.done(false);
      this.ev.onFlight?.(false);
    }
    this.controls.enabled = !this.locked && !this.overlay && !this.revealing;
  }

  dismissReveal(silent = false) {
    if (!this.revealing) return;
    this.revealing = false;
    this.inspectedRelic=null;
    this.cancelFlight();
    this.ev.onReveal(null);
    const rp = this.returnPose;
    this.returnPose = null;
    if (this.pendingVault) {
      this.pendingVault = false;
      void this.unlockVault();
      return;
    }
    this.controls.enabled = !this.overlay && !this.locked && !this.flight;
    if (rp && !silent && !this.locked) void this.fly(rp.pos, rp.target, 2.2, 2, true);
  }

  flyToRelic(id: string) {
    const r = this.relics.find((x) => x.def.id === id);
    if (r && r.found) this.focusRelic(r, false);
  }

  flyToSymbol(id: string) {
    const s = this.symbols.find((x) => x.def.id === id);
    if (s && s.found) this.focusSymbol(s, false);
  }

  /* ------------------------------------------------------------------ */
  /*  CAMERA DIRECTOR                                                    */
  /* ------------------------------------------------------------------ */
  private cancelFlight() {
    if (!this.flight) return;
    const old=this.flight;this.flight=null;old.done(false);this.ev.onFlight?.(false);
  }
  fly(to: THREE.Vector3, toT: THREE.Vector3, dur = 2.4, arc = 0, unlock = true): Promise<boolean> {
    if (this.disposed) return Promise.resolve(false);
    this.cancelFlight(); this.clearInput();
    const dest=to.clone();dest.y=Math.max(dest.y,floorAt(dest.x,dest.z)+1);
    let path=this.routes.plan(this.camera.position,dest);
    if(!path) {
      console.warn("No collision-free camera path",this.camera.position.toArray(),dest.toArray());
      this.ev.onToast({kind:"info",title:"Camera path obstructed",text:"Your current view is safe. Continue exploring or return to safe water."});
      this.controls.enabled=!this.overlay && !this.locked && !this.revealing;
      return Promise.resolve(false);
    }
    if(path.length===2 && arc>0 && !this.settings.reducedMotion) {
      const arced:THREE.Vector3[]=[];
      for(let i=0;i<=20;i++) {const p=V().lerpVectors(path[0],path[1],i/20);p.y+=Math.sin(i/20*Math.PI)*arc;arced.push(p);}
      if(arced.slice(1).every((p,i)=>this.navigation.segmentClear(arced[i],p)))path=arced;
    }
    const distances=[0];
    for(let i=1;i<path.length;i++)distances.push(distances[i-1]+path[i].distanceTo(path[i-1]));
    const c=this.controls;c.enabled=false;
    return new Promise(resolve=>{
      this.flight={from:this.camera.position.clone(),fromT:c.target.clone(),to:path![path!.length-1].clone(),toT:toT.clone(),t:0,dur:this.settings.reducedMotion ? .01 : dur,arc:0,unlock,path:path!,distances,length:distances[distances.length-1],done:resolve};
      this.ev.onFlight?.(true);
      if(this.started)this.audio.whoosh(clamp(dur/3,.5,1.3));
    });
  }
  private async travel(to:THREE.Vector3,target:THREE.Vector3,duration:number,arc:number) {
    const completed=await this.fly(to,target,duration,arc,false);
    if(!completed && !this.disposed && this.locked)throw new Error("Camera route interrupted");
  }

  private until(test: () => boolean, token: number): Promise<void> {
    if (this.disposed || token !== this.seq || test()) return Promise.resolve();
    return new Promise(resolve => this.waiters.push({test, token, resolve}));
  }
  private wait(sec: number, token: number) {
    const end = this.t + (this.settings.reducedMotion ? 0 : sec);
    return this.until(() => this.t >= end, token);
  }

  private stepFlight(dt: number) {
    const f = this.flight!;
    f.t += dt / f.dur;
    const t = clamp(f.t, 0, 1);
    const k = easeInOut(t);
    const kt = easeInOut(clamp(t * 1.1, 0, 1));
    const distance=k*f.length;
    let segment=1;while(segment<f.distances.length-1 && f.distances[segment]<distance)segment++;
    const span=f.distances[segment]-f.distances[segment-1];
    this.camera.position.lerpVectors(f.path[segment-1],f.path[segment],span>0?(distance-f.distances[segment-1])/span:1);
    this.controls.target.lerpVectors(f.fromT, f.toT, kt);
    this.camera.lookAt(this.controls.target);
    if (f.t >= 1) {
      this.flight = null;
      if (f.unlock && !this.locked && !this.touring) this.controls.enabled = !this.overlay && !this.revealing;
      this.ev.onFlight?.(false);
      f.done(true);
      this.persist();
    }
  }

  /* ------------------------------------------------------------------ */
  /*  INTERACTION                                                        */
  /* ------------------------------------------------------------------ */
  private setNdc(e: PointerEvent | MouseEvent) {
    const r = this.renderer.domElement.getBoundingClientRect();
    this.ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
  }

  private pick(checkOcclusion = true): Pick | null {
    this.raycaster.setFromCamera(this.ndc, this.camera);
    this.raycaster.far = 18;
    let best: Pick | null = null;
    const hits = this.raycaster.intersectObjects(this.hitMeshes, false);
    for (const h of hits) {
      const u = h.object.userData as { enabled: () => boolean; kind: string; ent?: RelicEnt | SymbolEnt; radius: number };
      if (!u.enabled()) continue;
      if (u.kind === "relic") best = { kind: "relic", ent: u.ent as RelicEnt, dist: h.distance, point: h.point, r: u.radius };
      else if (u.kind === "symbol") best = { kind: "symbol", ent: u.ent as SymbolEnt, dist: h.distance, point: h.point, r: u.radius };
      else if (u.kind === "chest") best = { kind: "chest", dist: h.distance, point: h.point, r: u.radius };
      else if (u.kind === "clam") best = { kind: "clam", dist: h.distance, point: h.point, r: u.radius };
      if (best) break;
    }
    const ch = this.reef.hit ? this.raycaster.intersectObject(this.reef.hit, false)[0] : undefined;
    if (ch && ch.instanceId !== undefined && (!best || ch.distance < best.dist)) {
      best = { kind: "coral", index: ch.instanceId, dist: ch.distance, point: ch.point, r: 1 };
    }
    for (const j of this.jellies.jellies) {
      const hh = this.raycaster.intersectObject(j.hit, false)[0];
      if (hh && (!best || hh.distance < best.dist)) best = { kind: "jelly", jelly: j, dist: hh.distance, point: hh.point, r: j.size };
    }
    if (!best || best.dist > 18) return null;
    if (checkOcclusion && best.kind !== "jelly") {
      this.raycaster.far = Math.max(0.1, best.dist - best.r * 0.8);
      const occ = this.raycaster.intersectObjects(this.occluders, false);
      this.raycaster.far = Infinity;
      if (occ.length) return null;
    }
    return best;
  }

  private labelFor(p: Pick): string {
    switch (p.kind) {
      case "relic":
        return p.ent.found ? p.ent.def.name : "Ancient relic · click to examine";
      case "symbol":
        return p.ent.found ? p.ent.def.name : "Hidden symbol · click to reveal";
      case "coral":
        return this.reef.corals[p.index].lit ? "Bioluminescent coral" : "Coral · touch to awaken";
      case "jelly":
        return "Moon jelly · touch";
      case "chest":
        return "Treasure chest · open it";
      case "clam":
        return "Giant clam · sealed";
    }
  }

  private onDown = (e: PointerEvent) => {
    if (e.button !== 0 || this.overlay || this.revealing) return;
    this.pointers.add(e.pointerId);
    if (e.isTrusted) this.renderer.domElement.setPointerCapture?.(e.pointerId);
    this.lastInput = this.t;
    if (this.touring) this.stopTour();
    if (this.pointers.size === 1) this.down = { x: e.clientX, y: e.clientY, lastX:e.clientX, lastY:e.clientY, dragged:false, t: performance.now(), id: e.pointerId };
    else this.down = null;
  };

  private onCancel = (e: PointerEvent) => {
    this.pointers.delete(e.pointerId);
    this.down = null;
  };

  private onUp = (e: PointerEvent) => {
    this.pointers.delete(e.pointerId);
    const d = this.down;
    this.down = null;
    if (e.button !== 0 || this.overlay || this.revealing || !d || d.id !== e.pointerId) return;
    if (d.dragged || Math.hypot(e.clientX - d.x, e.clientY - d.y) > 8 || performance.now() - d.t > 450) return;
    if (!this.started || this.locked || this.flight) return;
    this.setNdc(e);
    this.handleClick();
  };

  private onMove = (e: PointerEvent) => {
    if (this.down && this.pointers.size === 1 && this.started && !this.locked && !this.overlay && !this.revealing && !this.flight) {
      const deltaX = e.clientX - this.down.lastX, deltaY = e.clientY - this.down.lastY;
      this.down.lastX=e.clientX; this.down.lastY=e.clientY;
      if (Math.hypot(e.clientX-this.down.x,e.clientY-this.down.y)>8) this.down.dragged = true;
      const direction = this.camera.getWorldDirection(V());
      const spherical = new THREE.Spherical().setFromVector3(direction);
      spherical.theta -= deltaX * 0.003 * this.settings.sensitivity;
      spherical.phi = clamp(spherical.phi + deltaY * 0.003 * this.settings.sensitivity,0.08,Math.PI-0.08);
      direction.setFromSpherical(spherical);
      this.controls.target.copy(this.camera.position).add(direction.multiplyScalar(4));
      this.camera.lookAt(this.controls.target);
      return;
    }
    if (this.overlay || this.revealing || e.pointerType !== "mouse" || e.buttons !== 0 || this.locked || this.flight || !this.started) return;
    const now = performance.now();
    if (now - this.lastHover < 90) return;
    this.lastHover = now;
    this.setNdc(e);
    const p = this.pick(true);
    const label = p ? this.labelFor(p) : null;
    this.renderer.domElement.style.cursor = p ? "pointer" : "";
    if (label !== this.hoverLabel) {
      this.hoverLabel = label;
      this.ev.onHover(label);
    }
    const ci = p && p.kind === "coral" ? p.index : -1;
    if (ci !== this.hoverCoral) {
      this.hoverCoral = ci;
      this.reef.setHover(ci);
    }
  };

  private onLeave = () => {
    if (this.hoverLabel) {
      this.hoverLabel = null;
      this.ev.onHover(null);
    }
    if (this.hoverCoral >= 0) {
      this.hoverCoral = -1;
      this.reef.setHover(-1);
    }
  };

  private onWheel = () => {
    this.lastInput = this.t;
    this.stopTour();
  };

  private onKey = (e: KeyboardEvent) => {
    const k = e.key.toLowerCase();
    if (this.overlay || (e.target instanceof HTMLElement && (e.target.closest("input,select,textarea,[contenteditable=true]") || e.target.closest("button") && [" ","enter","arrowup","arrowdown","arrowleft","arrowright"].includes(k))) || e.repeat && k === "f") return;
    if (k === "f") { this.interact(); return; }
    if (k === "escape") {
      this.skipSequence();
      this.dismissReveal();
      return;
    }
    if (["w", "a", "s", "d", "q", "e", "shift", "arrowup", "arrowdown", "arrowleft", "arrowright", " "].includes(k)) {
      if (k === " " || k.startsWith("arrow")) e.preventDefault();
      if (!this.started || this.revealing || this.locked) return;
      this.keys.add(k);
      this.lastInput = this.t;
      this.stopTour();
    }
  };
  private onKeyUp = (e: KeyboardEvent) => {
    this.keys.delete(e.key.toLowerCase());
  };
  private clearInput() {
    this.keys.clear(); this.pointers.clear(); this.down=null;
    this.velocity.set(0,0,0); this.joystick={x:0,y:0,vertical:0};
    this.onLeave();
  }
  private onBlur = () => this.clearInput();

  private handleClick() {
    const p = this.pick(true);
    if (!p) {
      this.disturbSeabed();
      return;
    }
    switch (p.kind) {
      case "coral":
        this.touchCoral(p.index);
        break;
      case "relic":
        this.focusRelic(p.ent, true);
        break;
      case "symbol":
        this.focusSymbol(p.ent, true);
        break;
      case "jelly":
        this.touchJelly(p.jelly);
        break;
      case "chest":
        this.openChest();
        break;
      case "clam":
        this.audio.secret();
        this.ev.onToast({ kind: "reef", title: "The clam is sealed", text: "Awaken the reef. Touch its corals until the whole sea glows." });
        this.fish.scatter(p.point, 0.4, 14);
        break;
    }
  }

  private disturbSeabed() {
    this.raycaster.setFromCamera(this.ndc, this.camera);
    const h = this.raycaster.intersectObject(this.terrain, false)[0];
    if (!h || h.distance > 70) return;
    this.fish.scatter(h.point, 0.9, 30);
    this.audio.scatter();
    this.effects.emit(h.point.x, h.point.y + 0.3, h.point.z, 14, { color: 0xd8c89c, speed: 1.6, life: 1.6, size: 0.7, buoy: 0.3, drag: 1.5, up: 0.8 });
  }

  private flash(p: THREE.Vector3, color: number | THREE.Color, peak = 30, dur = 1.5) {
    this.eventLight.position.copy(p);
    this.eventLight.color.set(color);
    this.eventPeak = peak;
    this.eventT = 0;
    this.eventDur = dur;
  }

  private pan(p: THREE.Vector3) {
    const v = p.clone().project(this.camera);
    return clamp(v.x, -1, 1) * 0.8;
  }

  /* ---------------------------- corals & creatures --------------------------- */
  private touchCoral(i: number) {
    const c = this.reef.corals[i];
    const fresh = this.reef.activate(i, this.t);
    this.audio.coral(i, this.pan(c.tip));
    this.effects.emit(c.tip.x, c.tip.y, c.tip.z, fresh ? 26 : 12, { color: c.color.clone().lerp(new THREE.Color(1, 1, 1), 0.4), speed: 3.2, life: 1.8, size: 0.55, buoy: 0.9, drag: 1.2 });
    this.flash(c.tip.clone().add(V(0, 0.8, 0)), c.color, fresh ? 45 : 22, 1.6);
    this.fish.attract(c.tip, 8, 55);
    this.jellies.nudge(c.tip, 22);
    if (this.reef.litCount > 20) this.mantas.attract(c.tip, 12);
    const n = this.reef.litCount;
    if (fresh) {
      if (n === 1) this.ev.onToast({ kind: "reef", title: "Bioluminescence", text: "The coral answers your touch. Keep going. The reef is listening." });
      else if (n === 6) this.ev.onToast({ kind: "reef", title: "The reef stirs", text: `${CORAL_GOAL - n} more corals, and the whole reef will wake.` });
      else if (n === 24) this.ev.onToast({ kind: "reef", title: "A river of light", text: "Mantas glide in from the deep to watch." });
      if (n >= CORAL_GOAL && !this.pearlStarted) {
        this.pearlStarted = true;
        void this.awakenReef();
      }
      this.emitProgress();
    }
  }

  private touchJelly(j: Jelly) {
    j.excite = 1;
    this.audio.jelly();
    const p = j.group.position;
    this.effects.emit(p.x, p.y, p.z, 20, { color: j.glowCol, speed: 2.4, life: 1.8, size: 0.6, buoy: 0.5 });
    this.flash(p.clone(), j.glowCol, 28, 1.4);
    this.jellies.nudge(p, 14);
    this.fish.scatter(p, 0.5, 12);
  }

  /* ----------------------------------- relics ---------------------------------- */
  private relicView(ent: RelicEnt) {
    const p = ent.base.clone();
    const camDir = V().subVectors(this.camera.position, p);
    camDir.y = 0;
    let dir: THREE.Vector3;
    if (camDir.length() < 16 && camDir.length() > 0.5) dir = camDir.normalize();
    else dir = V(-p.x, 0, -p.z).normalize();
    if (ent.def.id === "orb") {
      const near = this.caveB.group.localToWorld(this.caveB.point(0.74));
      return {pos:near.setY(3),target:p};
    }
    const pos = p.clone().addScaledVector(dir, ent.viewDist);
    pos.y += 1.3;
    return { pos, target: p.clone().add(V(0, 0.05 - this.frameShift(ent.viewDist), 0)) };
  }

  /** how far to lower the look-at point so the subject sits in the upper part of the screen */
  private frameShift(dist: number) {
    const portrait = this.camera.aspect < 0.9;
    return 2 * dist * Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2)) * (portrait ? 0.24 : 0.17);
  }

  private saveReturn() {
    if (!this.returnPose) this.returnPose = { pos: this.camera.position.clone(), target: this.controls.target.clone() };
  }

  private focusRelic(ent: RelicEnt, discover: boolean) {
    if (this.locked || this.overlay || this.revealing) return;
    this.clearInput();
    this.stopTour();
    this.saveReturn();
    const v = this.relicView(ent);
    const dist = this.camera.position.distanceTo(v.pos);
    this.inspectedRelic=ent.def.id;
    if(ent.def.id==="tablet")ent.model.group.rotation.y=Math.atan2(v.pos.x-ent.base.x,v.pos.z-ent.base.z);
    void this.fly(v.pos, v.target, clamp(dist / 14, 1.4, 3.2), clamp(dist * 0.12, 0, 7), true);
    ent.excite = 1;
    this.audio.relic();
    const col = ent.model.glow;
    this.effects.emit(ent.base.x, ent.base.y, ent.base.z, 40, { color: col, speed: 3.5, life: 2.4, size: 0.6, buoy: 0.5 });
    this.flash(ent.base.clone().add(V(0, 1.2, 0)), col, 55, 3.4);
    this.fish.attract(ent.base, 10, 60);
    this.mantas.attract(ent.base, 14);
    this.jellies.nudge(ent.base, 30);
    const first = !ent.found;
    if (first && discover) {
      ent.found = true;
      this.ev.onToast({ kind: "relic", title: `Relic found: ${ent.def.name}`, text: `${this.relics.filter((r) => r.found).length} of ${RELICS.length} relics` });
      this.emitProgress();
    }
    this.revealing = true;
    this.ev.onReveal({ kind: ent.def.id === "pearl" ? "pearl" : "relic", id: ent.def.id, title: ent.def.name, subtitle: `Relic · ${ent.def.place}`, text: ent.def.lore });
  }

  /* ----------------------------------- symbols --------------------------------- */
  private symbolView(ent:SymbolEnt) {
    // The Sun is on the rear church wall beside enclosing boulders. Its former
    // 4.2-unit offset landed inside that rock bank; frame it from the clear gap.
    const distance=ent.def.id==="sun"?2:4.2;
    const rise=ent.def.id==="sun"?1:.4;
    return {pos:ent.pos.clone().addScaledVector(ent.normal,distance).add(V(0,rise,0)),target:ent.pos.clone().add(V(0,-this.frameShift(distance),0))};
  }
  private focusSymbol(ent: SymbolEnt, discover: boolean) {
    if (this.locked || this.overlay || this.revealing) return;
    this.clearInput();
    this.stopTour();
    this.saveReturn();
    const {pos,target}=this.symbolView(ent);
    const dist = this.camera.position.distanceTo(pos);
    void this.fly(pos, target, clamp(dist / 12, 1.3, 2.8), clamp(dist * 0.08, 0, 4), true);
    const first = !ent.found;
    this.audio.symbol();
    this.effects.emit(ent.pos.x, ent.pos.y, ent.pos.z, 38, { color: ent.color, speed: 3.0, life: 2.2, size: 0.55, buoy: 0.4 });
    this.flash(ent.pos.clone().addScaledVector(ent.normal, 1.5), ent.color, 60, 3.2);
    if (first && discover) {
      ent.found = true;
      this.foundSymbols.add(ent.def.id);
      this.caveA.door?.tex.redraw(this.foundSymbols);
      this.ev.onToast({ kind: "symbol", title: `Symbol discovered: ${ent.def.name}`, text: `${this.foundSymbols.size} of ${SYMBOLS.length} seals lit` });
      this.emitProgress();
      if (this.foundSymbols.size === SYMBOLS.length) this.pendingVault = true;
    }
    this.revealing = true;
    this.ev.onReveal({
      kind: "symbol",
      id: ent.def.id,
      glyph: ent.def.id,
      title: ent.def.name,
      subtitle: `Hidden symbol · ${ent.def.place}`,
      text: ent.def.lore + (this.pendingVault ? " The fifth seal glows. Deep in the north-western cave, stone begins to move…" : ""),
    });
  }

  /* ------------------------------------ vault ---------------------------------- */
  private async unlockVault() {
    const A = this.caveA;
    if (!A.door || !A.treasure || this.vaultOpen) return;
    this.stopTour();
    const token = ++this.seq;
    try {
      this.locked = true;
      this.clearInput();
      this.ev.onSequence?.(true);
      this.touring = false;
      this.controls.enabled = false;
      const L = (v: THREE.Vector3) => A.group.localToWorld(v.clone());
      this.ev.onToast({ kind: "vault", title: "All five seals are lit", text: "Something vast stirs in the north-western cave…" });
      const far = this.camera.position.distanceTo(L(A.point(0))) > 28;
      if (far) await this.travel(L(V(5, 5.5, 24)), L(V(0, 3, -4)), 3.8, 7);
      if (token !== this.seq) return;
      await this.travel(L(A.point(0.2).add(V(0, 0.6, 0))), L(A.point(0.46)), far ? 3.4 : 2.6, 0);
      if (token !== this.seq) return;
      const door = A.door;
      await this.travel(L(A.point(0.5).setY(3.4)), L(A.point(door.t).setY(3.4)), 2.4, 0);
      if (token !== this.seq) return;
      // the door grinds open
      this.audio.unlock();
      door.tex.redraw(this.foundSymbols);
      this.doorT = 0;
      A.treasure!.group.visible = true;
      await this.until(() => this.doorT >= 1, token);
      if (token !== this.seq) return;
      const chestW = L(A.treasure!.chest);
      await this.travel(L(A.point(0.74).setY(4.2)), chestW.clone().add(V(0, -1.3, 0)), 3.6, 0);
      if (token !== this.seq) return;
      this.vaultOpen = true;
      this.locked = false;
      this.controls.enabled = !this.overlay && !this.revealing;
      this.emitProgress();
      this.ev.onToast({ kind: "vault", title: "The Sunken Vault is open", text: "Gold glitters in the dark. Touch the chest." });
    } catch (error) {
      console.error("Discovery sequence interrupted", error);
      if (token === this.seq && !this.disposed) {
        this.skipSequence();
        this.ev.onToast({kind:"info",title:"Sequence recovered",text:"Your discoveries are safe. Continue exploring."});
      }
    } finally {
      if (token === this.seq && !this.disposed) {
        this.locked = false;
        this.ev.onSequence?.(false);
        this.controls.enabled = !this.overlay && !this.revealing && !this.flight;
      }
    }
  }

  private async openChest() {
    if (this.chestOpen || !this.vaultOpen || this.overlay) return;
    this.stopTour();const token=++this.seq;
    this.chestOpen=true;this.chestOpening=true;this.chestT=0;this.locked=true;
    this.clearInput();this.ev.onSequence?.(true);
    this.audio.treasure();
    const tr = this.caveA.treasure!;
    const c = this.caveA.group.localToWorld(tr.chest.clone());
    this.effects.emit(c.x, c.y + 0.6, c.z, 110, { color: 0xffd36b, speed: 7, life: 3.2, size: 0.55, buoy: -1.4, drag: 0.7 });
    this.effects.emit(c.x, c.y + 0.6, c.z, 40, { color: 0xffffff, speed: 4, life: 2.4, size: 0.8, buoy: 0.8 });
    this.flash(c.clone().add(V(0, 2, 0)), 0xffd36b, 90, 5);
    this.emitProgress();
    await this.until(()=>this.chestT>=1,token);
    if(this.disposed || token!==this.seq)return;
    this.chestOpening=false;this.locked=false;this.ev.onSequence?.(false);
    this.revealTreasure();
  }
  private revealTreasure() {
    this.revealing=true;this.controls.enabled=false;
    this.ev.onReveal({kind:"treasure",id:"treasure",title:TREASURE.title,subtitle:"The Sunken Vault",text:TREASURE.text});
  }

  /* ----------------------------------- pearl ----------------------------------- */
  private async awakenReef() {
    if (this.disposed || this.pearlUnlocked) return;
    // Commit the reward before starting its optional cinematic. Cancellation cannot lose it.
    this.pearlUnlocked = true;
    const pearl = this.relics.find(r => r.def.id === 'pearl')!;
    pearl.active = true; pearl.holder.visible = true; this.clamT = 0;
    this.emitProgress();
    if (this.locked || this.revealing || this.overlay) return;
    this.stopTour();
    const token = ++this.seq;
    try {
      this.locked = true;
      this.clearInput();
      this.ev.onSequence?.(true);
      this.controls.enabled = false;
      this.ev.onToast({ kind: "reef", title: "The reef awakens", text: "Something stirs in the giant clam…" });
      const toCenter = V(-this.clamPos.x, 0, -this.clamPos.z).normalize();
      const pos = this.clamPos.clone().addScaledVector(toCenter, 9).add(V(0, 5, 0));
      await this.travel(pos, this.clamPos.clone().add(V(0, 1.4, 0)), 3.4, 4);
      if (token !== this.seq) return;
      this.audio.pearl();
      this.clamT = 0;
      this.pearlUnlocked = true;
      const pr = this.relics.find((r) => r.def.id === "pearl")!;
      pr.holder.visible = true;
      pr.active = true;
      this.halo.set(pr.halo, pr.model.haloSize, 0.7);
      this.effects.emit(pr.base.x, pr.base.y, pr.base.z, 60, { color: 0xffc0dc, speed: 4, life: 3, size: 0.7, buoy: 0.7 });
      this.flash(pr.base.clone().add(V(0, 1.5, 0)), 0xffb6d6, 70, 4);
      this.mantas.attract(this.clamPos, 18);
      this.emitProgress();
      await this.until(() => this.clamT >= 1, token);
      if (token !== this.seq) return;
      this.locked = false;
      this.controls.enabled = !this.overlay && !this.revealing;
      this.ev.onToast({ kind: "reef", title: "The Heart-Pearl is revealed", text: "Touch the pearl to hear the reef's memory." });
    } catch (error) {
      console.error("Discovery sequence interrupted", error);
      if (token === this.seq && !this.disposed) {
        this.skipSequence();
        this.ev.onToast({kind:"info",title:"Sequence recovered",text:"Your discoveries are safe. Continue exploring."});
      }
    } finally {
      if (token === this.seq && !this.disposed) {
        this.locked = false;
        this.ev.onSequence?.(false);
        this.controls.enabled = !this.overlay && !this.revealing && !this.flight;
      }
    }
  }

  /* ------------------------------------------------------------------ */
  /*  FRAME LOOP                                                         */
  /* ------------------------------------------------------------------ */
  private resize() {
    const w = Math.max(1, this.container.clientWidth);
    const h = Math.max(1, this.container.clientHeight);
    this.renderer.setPixelRatio(this.pr);
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    // wider fov on portrait/mobile so the scene stays readable
    this.camera.fov = w / h < 0.8 ? 72 : w / h < 1.2 ? 64 : 58;
    this.camera.updateProjectionMatrix();
  }

  private updateScales() {
    const h = this.renderer.domElement.height;
    const s = h * 0.5 * this.camera.projectionMatrix.elements[5];
    this.halo.uScale.value = s;
    this.effects.halo.uScale.value = s;
    this.snow.uScale.value = s;
  }

  private loop = () => {
    if (this.disposed) return;
    this.raf = requestAnimationFrame(this.loop);
    if (document.hidden || this.overlay) { this.last = performance.now()/1000; return; }
    const nowS = performance.now() / 1000;
    const elapsed = Math.max(0.0005, nowS - this.last);
    const dt = Math.min(0.05, elapsed);
    this.last = nowS;
    this.t += dt;
    const t = this.t;
    UW.uTime.value = t;

    // remove last frame's camera shake
    this.camera.position.sub(this.shakeOff);
    this.shakeOff.set(0, 0, 0);

    this.previous.copy(this.camera.position);
    // ---- camera
    const cinematicFrame = !!this.flight;
    if (this.flight) this.stepFlight(dt);
    else {
      this.handleKeys(dt);
      this.controls.autoRotate = false;
      void this.lastInput;
      this.controls.update();
    }
    if (!cinematicFrame && !this.locked) this.constrainCamera();

    // ---- environment around the camera
    const cam = this.camera.position;
    this.sky.position.copy(cam);
    this.snow.uCam.value.copy(cam);
    this.updateScales();

    // ---- lights (soft, dynamic)
    const flick = 0.5 + 0.5 * Math.sin(t * 0.37) * 0.6 + 0.12 * Math.sin(t * 1.3 + 1.2);
    this.sun.intensity = 1.85 + flick * 0.5;
    this.hemi.intensity = 0.66 + 0.08 * Math.sin(t * 0.21);
    this.updateCaveFactor(dt);
    this.lantern.position.copy(cam);
    this.lantern.intensity = 4 + this.caveF * 11;
    this.eventT += dt;
    this.eventLight.intensity = this.eventT < this.eventDur ? this.eventPeak * Math.pow(1 - this.eventT / this.eventDur, 2) : 0;
    this.caveLightA.intensity = this.vaultOpen || this.doorT >= 0 ? this.caveLightA.intensity : 11 + Math.sin(t * 1.3) * 1.5;
    this.caveLightB.intensity = 11 + Math.sin(t * 1.1 + 2) * 2;

    // ---- living things
    this.reef.update(t, dt);
    this.fish.update(dt, t, cam);
    this.jellies.update(dt, t, cam);
    this.mantas.update(dt, t);
    this.updateRelics(dt, t);
    this.updateSymbols(dt, t);
    this.updateVault(dt, t);
    this.updateClam(dt);
    this.effects.update(dt);
    this.halo.commit();

    // camera shake (door rumble)
    if (!this.settings.reducedMotion && this.shake > 0.001) {
      this.shakeOff.set((Math.random() - 0.5) * this.shake, (Math.random() - 0.5) * this.shake, (Math.random() - 0.5) * this.shake);
      this.camera.position.add(this.shakeOff);
      this.shake *= 1 - Math.min(1, dt * 1.5);
    }

    this.waiters = this.waiters.filter(w => { if (w.token !== this.seq || w.test()) { w.resolve(); return false; } return true; });
    this.updateTelemetry(dt);
    this.renderer.render(this.scene, this.camera);
    this.perf(elapsed);
  };

  private handleKeys(dt: number) {
    if (!this.started || this.locked || this.overlay || this.revealing) { this.velocity.set(0,0,0); return; }
    const sp = this.keys.has("shift") ? 24 : 11;
    const f = V();
    this.camera.getWorldDirection(f);
    f.y = 0;
    if (f.lengthSq() < 1e-4) return;
    f.normalize();
    const r = V(-f.z, 0, f.x);
    const mv = V();
    const k = this.keys;
    if (k.has("w") || k.has("arrowup")) mv.add(f);
    if (k.has("s") || k.has("arrowdown")) mv.sub(f);
    if (k.has("d") || k.has("arrowright")) mv.add(r);
    if (k.has("a") || k.has("arrowleft")) mv.sub(r);
    if (k.has("e") || k.has(" ")) mv.y += 1;
    if (k.has("q")) mv.y -= 1;
    mv.addScaledVector(f, -this.joystick.y).addScaledVector(r,this.joystick.x); mv.y += this.joystick.vertical;
    if (mv.lengthSq()>1) mv.normalize();
    mv.multiplyScalar(sp);
    this.velocity.lerp(mv,1-Math.exp(-dt*4.5));
    const movement = this.velocity.clone().multiplyScalar(dt);
    this.camera.position.add(movement);
    this.controls.target.add(movement);
  }

  private constrainCamera() {
    const resolved = this.navigation.resolve(this.previous, this.camera.position);
    const correction = resolved.clone().sub(this.camera.position);
    this.camera.position.copy(resolved); this.controls.target.add(correction);
  }

  private updateCaveFactor(dt: number) {
    const cam = this.camera.position;
    let inside = 0;
    for (const s of CARVES) {
      const d2 = (cam.x - s.x) ** 2 + (cam.z - s.z) ** 2;
      if (d2 < s.r * s.r * 0.8 && cam.y < 8) {
        inside = 1;
        break;
      }
    }
    this.caveF += (inside - this.caveF) * Math.min(1, dt * 2.5);
    if (this.started) this.audio.setCave(this.caveF);
  }

  private updateRelics(dt: number, t: number) {
    for (const r of this.relics) {
      if (!r.holder.visible) continue;
      r.excite = Math.max(0, r.excite - dt * 0.35);
      const bob = Math.sin(t * 1.3 + r.phase) * 0.1;
      r.holder.position.set(r.base.x, r.base.y + bob + r.excite * 0.35, r.base.z);
      if(!(r.def.id==="tablet" && this.inspectedRelic==="tablet"))r.model.group.rotation.y += dt * (0.5 + r.excite * 1.6);
      r.model.tick(t + r.phase, r.excite);
      const pulse = 0.5 + 0.5 * Math.sin(t * 2.2 + r.phase);
      const a = (r.found ? 0.28 : 0.4) + pulse * 0.2 + r.excite * 0.4;
      this.halo.setPos(r.halo, r.holder.position.x, r.holder.position.y, r.holder.position.z);
      this.halo.set(r.halo, r.model.haloSize * (0.9 + pulse * 0.2 + r.excite * 0.5), a);
      hitSync(r.hit, r.holder.position);
    }
  }

  private updateSymbols(dt: number, t: number) {
    const cam = this.camera.position;
    for (const s of this.symbols) {
      const d = cam.distanceTo(s.pos);
      const facingCam = s.normal.dot(V().subVectors(cam, s.pos)) > 0;
      const target = facingCam ? smoothstep(20, 7, d) : 0;
      s.prox += (target - s.prox) * Math.min(1, dt * 3);
      const pulse = 0.5 + 0.5 * Math.sin(t * 2.0 + s.pos.x);
      if (s.found) {
        s.mat.opacity = 0.85 + 0.15 * pulse;
        this.halo.set(s.halo, 4.2, 0.45 + pulse * 0.25);
      } else {
        s.mat.opacity = s.prox * (0.18 + 0.3 * pulse);
        this.halo.set(s.halo, 3.0, s.prox * 0.2);
        s.shimmer -= dt;
        if (s.prox > 0.25 && s.shimmer <= 0) {
          s.shimmer = 0.35 + Math.random() * 0.3;
          const o = V((Math.random() - 0.5) * 1.6, (Math.random() - 0.5) * 1.6, (Math.random() - 0.5) * 1.6).add(s.pos).addScaledVector(s.normal, 0.3);
          this.effects.emit(o.x, o.y, o.z, 1, { color: s.color, speed: 0.4, life: 1.8, size: 0.3, buoy: 0.2 });
        }
      }
    }
  }

  private updateVault(dt: number, t: number) {
    const A = this.caveA;
    const door = A.door;
    const tr = A.treasure;
    if (!door || !tr) return;
    if (this.doorT >= 0 && this.doorT < 1) {
      this.doorT = Math.min(1, this.doorT + dt / 7);
      const k = easeInOut(this.doorT);
      door.group.position.y = door.baseY - k * (door.radius * 2 + 1.4) + (Math.random() - 0.5) * 0.04 * (1 - k);
      this.shake = Math.max(this.shake, 0.09 * (1 - this.doorT) + 0.01);
      this.renderer.shadowMap.needsUpdate = true;
      // light floods the tunnel in gold
      const lightK = smoothstep(0.1, 0.9, this.doorT);
      this.caveLightA.position.copy(A.group.localToWorld(tr.center.clone().add(V(0, 4.2, 0))));
      this.caveLightA.color.setRGB(1, 0.78 - 0.1 * lightK, 0.4 + 0.2 * (1 - lightK));
      this.caveLightA.intensity = 80 * lightK;
      this.caveLightA.distance = 36;
      if (Math.random() < 0.3) {
        const p = A.group.localToWorld(A.point(door.t).add(V((Math.random() - 0.5) * 6, Math.random() * 5, 0)));
        this.effects.emit(p.x, p.y, p.z, 2, { color: 0xb8aa90, speed: 1.2, life: 1.8, size: 0.7, buoy: -0.2 });
      }
    } else if (this.doorT >= 1) {
      this.caveLightA.intensity = 70 + Math.sin(t * 2) * 6;
    }
    if (this.chestT >= 0 && this.chestT < 1) {
      this.chestT = Math.min(1, this.chestT + dt / 1.6);
      tr.lid.rotation.x = -easeOut(this.chestT) * 1.35;
      (tr.chestGlow.material as THREE.MeshBasicMaterial).opacity = easeOut(this.chestT) * 0.75;
    }
    if (this.chestOpen) {
      (tr.chestGlow.material as THREE.MeshBasicMaterial).opacity = 0.55 + 0.2 * Math.sin(t * 3);
    }
  }

  private updateClam(dt: number) {
    if (this.clamT >= 0 && this.clamT < 1) {
      this.clamT = Math.min(1, this.clamT + dt / 3.2);
      this.clam.lid.rotation.x = -easeInOut(this.clamT) * 1.0;
    }
  }

  private perf(dt: number) {
    this.frames++;
    this.acc += dt;
    if (this.acc >= 3) {
      const fps = this.frames / this.acc;
      this.frames = 0;
      this.acc = 0;
      this.measuredFps = fps;
      if (this.settings.quality === "auto" && this.started && fps < 40 && this.pr > 0.75) {
        this.slowWindows++;
        if (this.slowWindows >= 2) {
          this.slowWindows = 0;
          this.pr = Math.max(0.75, this.pr - 0.2);
          this.resize();
        }
      } else this.slowWindows = 0;
    }
  }

  get mode() {
    if (this.disposed) return 'disposed';
    if (!this.built) return 'loading';
    if (!this.started) return 'intro';
    if (this.overlay) return 'paused';
    if (this.locked) return this.chestOpening ? 'treasure-opening' : this.doorT >= 0 && !this.vaultOpen ? 'vault-opening' : 'reef-awakening';
    if (this.revealing) return 'inspection';
    if (this.touring) return 'tour';
    if (this.flight) return 'transition';
    return this.chestOpen ? 'completed' : 'exploration';
  }

  setOverlay(open: boolean) {
    this.overlay = open;
    this.clearInput();
    this.controls.enabled = !open && !this.locked && !this.flight && !this.revealing && this.started;
    this.audio.setPaused(open);
    if (open) this.persist();
  }
  swim(x: number, y: number, vertical = 0) {
    if (this.overlay || this.locked || this.revealing || !this.started) return;
    this.joystick = {x:clamp(x,-1,1),y:clamp(y,-1,1),vertical:clamp(vertical,-1,1)};
  }
  interact() {
    if (!this.started || this.locked || this.overlay || this.revealing || this.flight) return;
    this.ndc.set(0,0); this.handleClick();
  }
  skipSequence() {
    this.stopTour(); ++this.seq;
    if (this.flight) {
      const f = this.flight; this.flight=null;
      this.camera.position.copy(f.to); this.controls.target.copy(f.toT); this.camera.lookAt(f.toT); f.done(false);
    }
    if (this.foundSymbols.size === 5 && !this.vaultOpen) this.finishVault();
    this.pendingVault=false;
    if(this.chestOpening) {this.chestOpening=false;this.chestT=1;this.caveA.treasure!.lid.rotation.x=-1.35;this.revealTreasure();}
    if (this.pearlUnlocked) { this.clamT=1; this.clam.lid.rotation.x=-1; }
    this.locked=false;
    this.ev.onSequence?.(false);
    this.controls.enabled=!this.overlay && !this.revealing && this.started;
    this.ev.onFlight?.(false); this.persist();
  }
  private finishVault() {
    const d = this.caveA.door!;
    this.vaultOpen=true; this.doorT=1;
    d.group.position.y=d.baseY-(d.radius*2+1.4);
    this.caveA.treasure!.group.visible=true;
    this.caveLightA.position.copy(this.caveA.group.localToWorld(this.caveA.treasure!.center.clone().add(V(0,4.2,0))));
    this.caveLightA.color.setRGB(1,.68,.4);this.caveLightA.distance=36;this.caveLightA.intensity=70;
    this.renderer.shadowMap.needsUpdate=true;
    this.emitProgress();
  }
  applySettings(settings: Settings) {
    const qualityChanged = settings.quality !== this.settings.quality;
    this.settings={...settings};
    const ratios = {auto:this.mobile?1:1.25,low:0.7,medium:1,high:1.5,ultra:2};
    if (qualityChanged || !this.built) {
      this.pr=Math.min(devicePixelRatio||1,ratios[settings.quality]);
      this.frames=0;this.acc=0;this.slowWindows=0;
    }
    const low=settings.quality==='low';
    this.renderer.shadowMap.enabled=!low;
    this.renderer.shadowMap.needsUpdate=true;
    if(this.snow) this.snow.points.geometry.setDrawRange(0, Math.floor(this.Q.snow*(low?0.35:1)));
    if(this.rays) this.rays.group.visible=!low;
    if(this.fish) this.fish.schools.forEach(s=>{s.mesh.count=Math.max(1,Math.floor(s.fish.length*(low?0.55:1)));});
    this.audio.configure(settings);
    this.resize();
    if(this.built) this.persist();
  }
  restartExpedition() {
    // visibilitychange may fire during reload; it must not resurrect the erased save.
    if(!clearSave()) {
      this.ev.onToast({kind:"info",title:"Could not erase the expedition",text:"Browser storage denied the request. Your current expedition has not been restarted."});
      return;
    }
    this.savingEnabled = false;
    location.reload();
  }
  private persist() {
    if (!this.savingEnabled || !this.built || this.disposed) return;
    const safe = !this.flight && !this.locked && !this.revealing && this.started;
    const pose = safe ? {position:this.camera.position.toArray(),target:this.controls.target.toArray()} : this.saved?.pose ?? null;
    const data: SaveData = {version:2, relics:this.relics.filter(r=>r.found).map(r=>r.def.id),symbols:[...this.foundSymbols],corals:this.reef.corals.flatMap((c,i)=>c.lit?[i]:[]),pearl:this.pearlUnlocked,vault:this.vaultOpen,treasure:this.chestOpen,locations:[...this.locations],pose,settings:this.settings};
    this.saved=data;
    if(!writeSave(data) && !this.storageWarned) { this.storageWarned=true;this.ev.onToast({kind:'info',title:'Saving unavailable',text:'Browser storage is blocked or full. This expedition will last until the tab closes.'}); }
  }
  private restore() {
    const save=this.saved;
    if(!save) return;
    this.locations=new Set(save.locations);
    this.relics.forEach(r=>{r.found=save.relics.includes(r.def.id);});
    this.symbols.forEach(s=>{s.found=save.symbols.includes(s.def.id); if(s.found)this.foundSymbols.add(s.def.id);});
    save.corals.forEach(i=>{if(this.reef.corals[i])this.reef.activate(i,-10);});
    this.caveA.door?.tex.redraw(this.foundSymbols);
    if(save.pearl) {
      this.pearlStarted=this.pearlUnlocked=true; this.clamT=1;this.clam.lid.rotation.x=-1;
      const p=this.relics.find(r=>r.def.id==='pearl')!;p.active=p.holder.visible=true;
    }
    if(save.vault) this.finishVault();
    if(save.treasure) {
      this.chestOpen=true;this.chestT=1;this.caveA.treasure!.lid.rotation.x=-1.35;
    }
  }
  private updateTelemetry(dt: number) {
    this.telemetryT+=dt;
    if(this.telemetryT<0.35) return;
    this.telemetryT=0;
    const p=this.camera.position;
    let name='Central Plaza';
    const places:[string,number,number,number][]=[
      ['Temple of Tides',LAYOUT.temple.x,LAYOUT.temple.z,22],['Eastern Hall',LAYOUT.mosque.x,LAYOUT.mosque.z,24],
      ['The Bell Church',LAYOUT.church.x,LAYOUT.church.z,22],['The Colossus',0,-4,13],
      ['The Fallen Sentinel',23,22,10],['The Old Avenue',0,-30,10],
      ['Southeast Reef',36,36,19],['Southwest Reef',-33,31,19],
    ];
    for(const [n,x,z,r] of places) if(Math.hypot(p.x-x,p.z-z)<r) name=n;
    for(const c of CARVES) if(Math.hypot(p.x-c.x,p.z-c.z)<c.r && p.y<9) name=c.cave.id==='A'?(this.vaultOpen?'The Sunken Vault':'North-western Cave'):'Glimmering Grotto';
    if(this.started && !this.locations.has(name)) { this.locations.add(name); this.emitProgress(); }
    const dir=this.camera.getWorldDirection(V());
    this.ev.onTelemetry?.({location:name,depth:Math.max(0,Math.round(75-p.y)),heading:(Math.round(THREE.MathUtils.radToDeg(Math.atan2(dir.x,-dir.z)))+360)%360,fps:Math.round(this.measuredFps)});
    if(this.t-this.lastSave>5) {this.lastSave=this.t;this.persist();}
  }
  private onVisibility = () => { this.onBlur(); this.last=performance.now()/1000; if(document.hidden)this.persist(); };
  private onContextMenu = (event: Event) => event.preventDefault();
  private onContextLost = (event: Event) => { event.preventDefault();this.setOverlay(true); this.ev.onError?.('The graphics context was lost. Reload to rebuild the underwater world from your last available save.'); };
  private onContextRestored = () => { this.ev.onError?.('Graphics are available again. Reload to restore the expedition safely.'); };

  /* ------------------------------------------------------------------ */
  dispose() {
    this.disposed = true;
    if(import.meta.env.DEV && (window as unknown as {__world?:World}).__world===this)delete (window as unknown as {__world?:World}).__world;
    cancelAnimationFrame(this.raf);
    this.seq++;
    this.flight?.done(false); this.flight = null;
    this.waiters.forEach(w => w.resolve()); this.waiters = [];
    this.navigation.dispose();
    this.envTarget?.dispose();
    this.ro?.disconnect();
    const el = this.renderer.domElement;
    el.removeEventListener("pointerdown", this.onDown);
    el.removeEventListener("pointerup", this.onUp);
    el.removeEventListener("pointercancel", this.onCancel);
    el.removeEventListener("pointermove", this.onMove);
    el.removeEventListener("pointerleave", this.onLeave);
    el.removeEventListener("wheel", this.onWheel);
    window.removeEventListener("keydown", this.onKey);
    window.removeEventListener("keyup", this.onKeyUp);
    window.removeEventListener("blur", this.onBlur);
    document.removeEventListener("visibilitychange", this.onVisibility);
    el.removeEventListener("webglcontextlost", this.onContextLost);
    el.removeEventListener("webglcontextrestored", this.onContextRestored);
    el.removeEventListener("contextmenu", this.onContextMenu);
    this.controls.dispose();
    this.audio.dispose();
    const materials = new Set<THREE.Material>();
    const textures = new Set<THREE.Texture>();
    this.scene.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.isMesh || (o as THREE.Points).isPoints || (o as THREE.LineSegments).isLineSegments) {
        (m.geometry as THREE.BufferGeometry | undefined)?.dispose();
        (Array.isArray(m.material) ? m.material : [m.material]).forEach(mat => {
          if (!mat) return; materials.add(mat);
          Object.values(mat).forEach(v => { if (v instanceof THREE.Texture) textures.add(v); });
          if (mat instanceof THREE.ShaderMaterial) Object.values(mat.uniforms).forEach(u => { if (u.value instanceof THREE.Texture) textures.add(u.value); });
        });
      }
    });
    materials.forEach(m => m.dispose()); textures.forEach(t => t.dispose());
    UW.uDetail.value?.dispose();
    Object.values(this.mats ?? {}).forEach(m => m.dispose());
    this.renderer.dispose();
    this.renderer.forceContextLoss();
    if (el.parentElement) el.parentElement.removeChild(el);
  }
}

function hitSync(hit: THREE.Mesh, p: THREE.Vector3) {
  hit.position.copy(p);
  hit.updateMatrixWorld(true);
}
