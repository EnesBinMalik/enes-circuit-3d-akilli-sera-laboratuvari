/**
 * ENES ÖZTÜRK — AKILLI SERA 3D DEVRE LABORATUVARI v1.0
 * High-Poly Prosedürel PBR Three.js 3D Sahne, Bezier Catenary Kablolama,
 * Partikül Efektleri (Su, Buhar, Kısa Devre Kıvılcımı) ve Etkileşim Yöneticisi
 */

import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  CIRCUIT_PINS,
  CircuitSimulationEngine,
  CircuitState,
  PIN_MAP,
  WIRE_COLORS,
  WireColorKey,
  WireDef,
} from './circuitEngine';
import {
  createArduinoPcbTexture,
  createBreadboardTexture,
  createCopperPlaqueTexture,
  createEsdMatTexture,
  createSmpsTexture,
  createSoilTexture,
  createWoodWorkbenchTexture,
  LiveLcdCanvas,
  LiveMultimeterCanvas,
} from './proceduralTextures';

export type InteractionMode = 'inspect' | 'wire' | 'multimeter';
export type CameraPresetKey = 'overview' | 'arduino' | 'sensors' | 'relay' | 'greenhouse' | 'lcd';

export interface HoverInfo {
  kind: 'component' | 'pin' | 'wire';
  id: string;
  title: string;
  subtitle: string;
  x: number;
  y: number;
}

export interface SceneCallbacks {
  onSelectComponent: (componentId: string) => void;
  onResetButtonClicked: () => void;
  onPinClicked: (pinId: string) => void;
  onWireClicked: (wireId: string) => void;
  onHoverChange: (info: HoverInfo | null) => void;
  onStateSnapshot: (state: CircuitState) => void;
  onContextLost: (lost: boolean) => void;
}

interface CameraPreset {
  pos: [number, number, number];
  target: [number, number, number];
}

export const CAMERA_PRESETS: Record<CameraPresetKey, CameraPreset> = {
  overview:   { pos: [0.3, 9.2, 11.4],   target: [0.2, 0.7, -0.1] },
  arduino:    { pos: [-4.3, 3.8, 5.2],   target: [-4.2, 0.3, 2.2] },
  sensors:    { pos: [0.6, 3.6, 3.4],    target: [0.6, 0.3, 0.5] },
  relay:      { pos: [-2.1, 4.2, 1.3],   target: [-2.0, 0.4, -2.7] },
  greenhouse: { pos: [8.4, 4.3, 2.6],    target: [5.0, 1.6, -1.5] },
  lcd:        { pos: [4.8, 2.8, 5.8],    target: [4.75, 1.15, 2.2] },
};

// Render döngüsünde GC önlemek için modül seviyesi geçici vektörler
const _vA = new THREE.Vector3();
const _vB = new THREE.Vector3();
const _vC = new THREE.Vector3();
const _vD = new THREE.Vector3();
const _dryColor = new THREE.Color(0x8d6b4c);
const _wetColor = new THREE.Color(0x28190e);
const _soilColor = new THREE.Color();
const _mouse = new THREE.Vector2();

function detectSoftwareWebGL(): boolean {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export class EnesCircuit3DScene {
  private container: HTMLElement;
  private engine: CircuitSimulationEngine;
  private callbacks: SceneCallbacks;
  private isSoftwareGl: boolean;

  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private controls: OrbitControls;
  private maxAniso: number;

  private raycaster = new THREE.Raycaster();
  private componentProxies: THREE.Object3D[] = [];
  private pinMeshes: Map<string, THREE.Mesh> = new Map();
  private wireGroup = new THREE.Group();
  private wireMeshes: Map<string, { tube: THREE.Mesh; caps: THREE.Mesh[]; def: WireDef }> = new Map();
  private previewWireMesh: THREE.Mesh | null = null;
  private resetButtonMesh: THREE.Mesh | null = null;

  // Dinamik malzeme & animasyon referansları
  private arduinoPcbMat!: THREE.MeshStandardMaterial;
  private arduinoBoardGroup!: THREE.Group;
  private ledOnMat!: THREE.MeshStandardMaterial;
  private ledLMat!: THREE.MeshStandardMaterial;
  private ledTxMat!: THREE.MeshStandardMaterial;
  private ledRxMat!: THREE.MeshStandardMaterial;
  private regulatorMat!: THREE.MeshStandardMaterial;

  private breadboardShellMat!: THREE.MeshPhysicalMaterial;
  private copperTracesGroup = new THREE.Group();

  private relayLedMats: THREE.MeshStandardMaterial[] = [];
  private relayPwrLedMat!: THREE.MeshStandardMaterial;
  private mqHeaterMat!: THREE.MeshStandardMaterial;
  private rgbDomeMat!: THREE.MeshStandardMaterial;
  private rgbLight!: THREE.PointLight;
  private buzzerRingMat!: THREE.MeshStandardMaterial;

  private lcdCanvas!: LiveLcdCanvas;
  private lcdScreenMat!: THREE.MeshStandardMaterial;
  private dmmCanvas!: LiveMultimeterCanvas;
  private dmmDialGroup!: THREE.Group;
  private redProbeGroup!: THREE.Group;
  private blackProbeGroup!: THREE.Group;
  private redProbeLead!: THREE.Mesh;
  private blackProbeLead!: THREE.Mesh;

  private soilMat!: THREE.MeshStandardMaterial;
  private fanBladesGroup!: THREE.Group;
  private fanAngularVel = 0;
  private growLedMat!: THREE.MeshStandardMaterial;
  private growLight!: THREE.PointLight;
  private heaterCoilMat!: THREE.MeshStandardMaterial;
  private keyLight!: THREE.DirectionalLight;
  private sunHemi!: THREE.HemisphereLight;
  private sparkLight!: THREE.PointLight;

  // Su damlaları (silikon hortum boyunca), sis ve kıvılcım partikülleri
  private hoseCurve!: THREE.CatmullRomCurve3;
  private waterDroplets: THREE.Mesh[] = [];
  private waterDropletPhase: number[] = [];

  private mistPoints!: THREE.Points;
  private mistPositions!: Float32Array;
  private mistSeeds!: Float32Array;

  private sparkPoints!: THREE.Points;
  private sparkPositions!: Float32Array;
  private sparkVelocities!: Float32Array;
  private sparkLife!: Float32Array;

  // Durum bayrakları
  private mode: InteractionMode = 'inspect';
  private activeWireStartPin: string | null = null;
  private activeWireColor: WireColorKey = 'yellow';
  private activeProbeTarget: 'red' | 'black' = 'red';
  private xrayMode = false;
  private boardType: 'mega' | 'uno' = 'mega';
  public paused = false;

  // Kamera yumuşak geçiş
  private camGoalPos: THREE.Vector3 | null = null;
  private camGoalTarget: THREE.Vector3 | null = null;

  // Döngü & zamanlama
  private disposed = false;
  private frameId = 0;
  private lastTime = performance.now();
  private snapshotAccum = 0;
  private lastRaycastTime = 0;
  private pointerDownPos = { x: 0, y: 0 };
  private hoveredWireId: string | null = null;
  private hoveredPinId: string | null = null;

  constructor(
    container: HTMLElement,
    engine: CircuitSimulationEngine,
    callbacks: SceneCallbacks
  ) {
    this.container = container;
    this.engine = engine;
    this.callbacks = callbacks;
    this.isSoftwareGl = detectSoftwareWebGL();

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2)
    );
    this.renderer.setSize(width, height);
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.maxAniso = this.renderer.capabilities.getMaxAnisotropy();

    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x0d1218);
    this.scene.fog = new THREE.FogExp2(0x0d1218, 0.022);

    // Zorunlu stüdyo ortam yansıması (PMREM + RoomEnvironment)
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    this.camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 120);
    this.camera.position.set(...CAMERA_PRESETS.overview.pos);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.target.set(...CAMERA_PRESETS.overview.target);
    this.controls.enableDamping = !this.isSoftwareGl;
    this.controls.dampingFactor = 0.06;
    this.controls.minDistance = 1.9;
    this.controls.maxDistance = 24;
    this.controls.maxPolarAngle = Math.PI * 0.485;
    this.controls.addEventListener('start', () => {
      // Kullanıcı elle hareket ettirdiğinde otomatik kamera geçişini iptal et
      this.camGoalPos = null;
      this.camGoalTarget = null;
    });

    this.setupLighting();
    this.buildWorkbenchAndMat();
    this.buildArduinoBoard();
    this.buildBreadboard();
    this.buildSensors();
    this.buildBuzzerAndRgb();
    this.buildRelayModule();
    this.buildSmpsAndBuck();
    this.buildLcdDisplay();
    this.buildGreenhouseAndActuators();
    this.buildDigitalMultimeter();
    this.buildPinMarkers();
    this.buildSparkParticles();

    this.scene.add(this.wireGroup);
    this.rebuildAllWires();
    this.updateMultimeterProbesVisual();

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.bindEvents();
    this.startLoop();
  }

  private setupLighting(): void {
    // Sıcak/Soğuk kontrastlı 3-noktalı stüdyo atölye ışıklandırması
    this.sunHemi = new THREE.HemisphereLight(0xd9e8ff, 0x2a2018, 0.72);
    this.scene.add(this.sunHemi);

    this.keyLight = new THREE.DirectionalLight(0xfff1dc, 2.1);
    this.keyLight.position.set(7.5, 13.5, 8.0);
    this.keyLight.castShadow = !this.isSoftwareGl;
    this.keyLight.shadow.mapSize.set(2048, 2048);
    this.keyLight.shadow.camera.left = -10.5;
    this.keyLight.shadow.camera.right = 10.5;
    this.keyLight.shadow.camera.top = 8.5;
    this.keyLight.shadow.camera.bottom = -8.5;
    this.keyLight.shadow.camera.near = 2;
    this.keyLight.shadow.camera.far = 30;
    this.keyLight.shadow.bias = -0.0005;
    this.keyLight.shadow.normalBias = 0.02;
    this.scene.add(this.keyLight);

    const rimLight = new THREE.DirectionalLight(0x7fb4ff, 0.75);
    rimLight.position.set(-9, 6, -8);
    this.scene.add(rimLight);

    const fillLight = new THREE.DirectionalLight(0xffdfb8, 0.45);
    fillLight.position.set(-6, 5, 7);
    this.scene.add(fillLight);

    this.sparkLight = new THREE.PointLight(0xffaa33, 0, 5.5);
    this.sparkLight.position.set(-5.4, 0.7, 2.6);
    this.scene.add(this.sparkLight);
  }

  private registerComponentProxy(
    group: THREE.Object3D,
    componentId: string,
    title: string,
    subtitle: string,
    size: [number, number, number],
    offset: [number, number, number] = [0, 0, 0]
  ): void {
    const proxy = new THREE.Mesh(
      new THREE.BoxGeometry(size[0], size[1], size[2]),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    proxy.position.set(offset[0], offset[1], offset[2]);
    proxy.userData = { kind: 'component', id: componentId, title, subtitle };
    group.add(proxy);
    this.componentProxies.push(proxy);
  }

  private buildWorkbenchAndMat(): void {
    const { map: woodMap, roughnessMap: woodRough } = createWoodWorkbenchTexture(this.maxAniso);

    // Kalın ahşap mühendis masası
    const table = new THREE.Mesh(
      new THREE.BoxGeometry(28, 0.6, 18),
      new THREE.MeshStandardMaterial({
        map: woodMap,
        roughnessMap: woodRough,
        roughness: 0.72,
        metalness: 0.04,
      })
    );
    table.position.set(0, -0.32, 0);
    table.receiveShadow = true;
    this.scene.add(table);

    // Masa ön metal profil çıtası
    const trim = new THREE.Mesh(
      new THREE.BoxGeometry(28.04, 0.14, 0.14),
      new THREE.MeshStandardMaterial({ color: 0x202730, metalness: 0.7, roughness: 0.35 })
    );
    trim.position.set(0, -0.09, 9.0);
    this.scene.add(trim);

    // ESD anti-statik kesim matı (Enes Öztürk silkscreen baskılı)
    const matTex = createEsdMatTexture(this.maxAniso);
    const esdMat = new THREE.Mesh(
      new THREE.BoxGeometry(14.8, 0.04, 9.2),
      new THREE.MeshStandardMaterial({
        map: matTex,
        roughness: 0.86,
        metalness: 0.05,
      })
    );
    esdMat.position.set(0.2, 0.0, 0.0);
    esdMat.receiveShadow = true;
    this.scene.add(esdMat);

    // Ön kenarda kabartmalı bakır Enes Öztürk imza plaketi
    const plaqueTex = createCopperPlaqueTexture(this.maxAniso);
    const plaqueGroup = new THREE.Group();
    plaqueGroup.position.set(-0.2, 0.06, 4.95);
    plaqueGroup.rotation.x = -0.22;

    const plaqueBase = new THREE.Mesh(
      new THREE.BoxGeometry(5.6, 0.12, 0.88),
      new THREE.MeshStandardMaterial({ color: 0x1a1410, roughness: 0.5, metalness: 0.3 })
    );
    plaqueBase.castShadow = true;
    plaqueGroup.add(plaqueBase);

    const plaqueFace = new THREE.Mesh(
      new THREE.PlaneGeometry(5.42, 0.78),
      new THREE.MeshStandardMaterial({
        map: plaqueTex,
        metalness: 0.78,
        roughness: 0.28,
        polygonOffset: true,
        polygonOffsetFactor: -1,
      })
    );
    plaqueFace.rotation.x = -Math.PI / 2;
    plaqueFace.position.y = 0.062;
    plaqueGroup.add(plaqueFace);
    this.scene.add(plaqueGroup);
  }

  private buildArduinoBoard(): void {
    const g = new THREE.Group();
    g.position.set(-4.35, 0.02, 2.2);
    this.arduinoBoardGroup = g;

    // Pirinç yükseltici ayaklar
    const brassMat = new THREE.MeshStandardMaterial({
      color: 0xd4a442,
      metalness: 0.9,
      roughness: 0.25,
    });
    [
      [-1.78, -0.96],
      [1.78, -0.96],
      [-1.78, 0.96],
      [1.78, 0.96],
    ].forEach(([x, z]) => {
      const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.12, 12), brassMat);
      foot.position.set(x, 0.06, z);
      g.add(foot);
    });

    // PCB gövde
    const pcbTex = createArduinoPcbTexture('mega', this.maxAniso);
    this.arduinoPcbMat = new THREE.MeshStandardMaterial({
      map: pcbTex,
      roughness: 0.36,
      metalness: 0.18,
    });
    const edgeMat = new THREE.MeshStandardMaterial({
      color: 0x094957,
      roughness: 0.55,
      metalness: 0.15,
    });
    const pcb = new THREE.Mesh(
      new THREE.BoxGeometry(4.0, 0.1, 2.25),
      [edgeMat, edgeMat, this.arduinoPcbMat, edgeMat, edgeMat, edgeMat]
    );
    pcb.position.y = 0.15;
    pcb.castShadow = true;
    pcb.receiveShadow = true;
    g.add(pcb);

    // Gümüş USB-B portu
    const chromeMat = new THREE.MeshStandardMaterial({
      color: 0xd5dde5,
      metalness: 0.94,
      roughness: 0.18,
    });
    const usb = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.44, 0.52), chromeMat);
    usb.position.set(-1.82, 0.42, -0.35);
    usb.castShadow = true;
    g.add(usb);

    // Siyah DC Güç Jakı (7-12V)
    const darkPlastic = new THREE.MeshStandardMaterial({
      color: 0x16191e,
      roughness: 0.55,
      metalness: 0.08,
    });
    const dcJack = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.42, 0.44), darkPlastic);
    dcJack.position.set(-1.8, 0.4, 0.62);
    dcJack.castShadow = true;
    g.add(dcJack);

    // AMS1117-5.0 Voltaj Regülatörü (kısa devrede kızarır!)
    this.regulatorMat = new THREE.MeshStandardMaterial({
      color: 0x1e2024,
      roughness: 0.45,
      metalness: 0.25,
      emissive: new THREE.Color(0x000000),
      emissiveIntensity: 0,
    });
    const reg = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.12, 0.24), this.regulatorMat);
    reg.position.set(-1.18, 0.26, 0.48);
    g.add(reg);
    const regTab = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.06, 0.22), chromeMat);
    regTab.position.set(-1.0, 0.23, 0.48);
    g.add(regTab);

    // ATmega2560 QFP-100 Çip + bacak çerçevesi
    const mcu = new THREE.Mesh(
      new THREE.BoxGeometry(0.76, 0.11, 0.76),
      new THREE.MeshStandardMaterial({ color: 0x15171b, roughness: 0.32, metalness: 0.22 })
    );
    mcu.position.set(0.15, 0.25, 0.08);
    mcu.castShadow = true;
    g.add(mcu);
    const mcuPins = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.03, 0.88), chromeMat);
    mcuPins.position.set(0.15, 0.21, 0.08);
    g.add(mcuPins);

    // 16 MHz Kristal Osilatör
    const xtal = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.12, 0.18), chromeMat);
    xtal.position.set(-0.55, 0.26, -0.35);
    g.add(xtal);

    // İki elektrolitik kondansatör
    [-0.95, -0.62].forEach((cx) => {
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.26, 16), chromeMat);
      cap.position.set(cx, 0.33, 0.56);
      cap.castShadow = true;
      g.add(cap);
    });

    // Tıklanabilir Kırmızı RESET Butonu
    const resetBase = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.1, 0.26), chromeMat);
    resetBase.position.set(-1.45, 0.25, -0.82);
    g.add(resetBase);
    this.resetButtonMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.085, 0.085, 0.11, 16),
      new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.35 })
    );
    this.resetButtonMesh.position.set(-1.45, 0.33, -0.82);
    this.resetButtonMesh.userData = { kind: 'reset', title: 'Arduino RESET', subtitle: 'Sigorta & MCU Sıfırla' };
    g.add(this.resetButtonMesh);

    // Üst & Alt Siyah Dişi Pin Header Şeritleri
    const topHeader = new THREE.Mesh(new THREE.BoxGeometry(3.25, 0.24, 0.18), darkPlastic);
    topHeader.position.set(0.18, 0.31, -0.92);
    topHeader.castShadow = true;
    g.add(topHeader);

    const botHeader = new THREE.Mesh(new THREE.BoxGeometry(2.95, 0.24, 0.18), darkPlastic);
    botHeader.position.set(0.28, 0.31, 0.92);
    botHeader.castShadow = true;
    g.add(botHeader);

    // SMD Durum LED'leri (ON, L, TX, RX)
    const makeLed = (x: number, z: number, color: number) => {
      const mat = new THREE.MeshStandardMaterial({
        color,
        emissive: new THREE.Color(color),
        emissiveIntensity: 0,
        roughness: 0.2,
      });
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.06, 0.08), mat);
      mesh.position.set(x, 0.23, z);
      g.add(mesh);
      return mat;
    };
    this.ledOnMat = makeLed(1.42, 0.34, 0x22c55e);
    this.ledLMat = makeLed(1.42, -0.26, 0xf59e0b);
    this.ledTxMat = makeLed(-0.62, 0.02, 0xf97316);
    this.ledRxMat = makeLed(-0.62, 0.18, 0x38bdf8);

    this.registerComponentProxy(
      g,
      'arduino',
      'Arduino Mega 2560 / Uno R3',
      'Ana Mikrodenetleyici · Veri sayfası için tıklayın',
      [4.2, 0.65, 2.35],
      [0, 0.34, 0]
    );

    this.scene.add(g);
  }

  private buildBreadboard(): void {
    const g = new THREE.Group();
    g.position.set(0.55, 0.02, 2.1);

    const bbTex = createBreadboardTexture(this.maxAniso);
    this.breadboardShellMat = new THREE.MeshPhysicalMaterial({
      map: bbTex,
      roughness: 0.48,
      metalness: 0.02,
      transparent: false,
      opacity: 1.0,
    });
    const sideMat = new THREE.MeshStandardMaterial({
      color: 0xd8d3c5,
      roughness: 0.58,
      metalness: 0.02,
    });

    // İç bakır iletken yollar (X-Ray şeffaf modda görünür!)
    const copperMat = new THREE.MeshStandardMaterial({
      color: 0xd9863b,
      metalness: 0.92,
      roughness: 0.22,
    });
    // 4 uzun yatay güç rayı (+5V / GND)
    [-0.88, -0.64, 0.64, 0.88].forEach((rz) => {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(4.65, 0.04, 0.075), copperMat);
      bar.position.set(0, 0.11, rz);
      this.copperTracesGroup.add(bar);
    });
    // Instanced dikey terminal şeritleri (a-e ve f-j)
    const stripGeo = new THREE.BoxGeometry(0.045, 0.04, 0.42);
    const stripInst = new THREE.InstancedMesh(stripGeo, copperMat, 100);
    const m4 = new THREE.Matrix4();
    let idx = 0;
    for (let col = 0; col < 50; col++) {
      const x = -2.25 + col * 0.092;
      m4.makeTranslation(x, 0.11, -0.32);
      stripInst.setMatrixAt(idx++, m4);
      m4.makeTranslation(x, 0.11, 0.32);
      stripInst.setMatrixAt(idx++, m4);
    }
    stripInst.computeBoundingSphere();
    this.copperTracesGroup.add(stripInst);
    this.copperTracesGroup.visible = false;
    g.add(this.copperTracesGroup);

    // Alt yalıtkan tabaka
    const backPlate = new THREE.Mesh(
      new THREE.BoxGeometry(5.05, 0.05, 2.08),
      new THREE.MeshStandardMaterial({ color: 0x2a2d33, roughness: 0.85 })
    );
    backPlate.position.y = 0.03;
    g.add(backPlate);

    // Ana gövde
    const body = new THREE.Mesh(
      new THREE.BoxGeometry(5.05, 0.24, 2.08),
      [sideMat, sideMat, this.breadboardShellMat, sideMat, sideMat, sideMat]
    );
    body.position.y = 0.16;
    body.castShadow = true;
    body.receiveShadow = true;
    g.add(body);

    // 10kΩ (DHT22) ve 4.7kΩ (DS18B20) eksenel pull-up dirençleri
    this.addAxialResistor(g, -1.55, 0.34, -0.18, [0x7c3f14, 0x111111, 0xea580c, 0xd4af37]);
    this.addAxialResistor(g, 1.95, 0.34, -0.18, [0xeab308, 0x7e22ce, 0xdc2626, 0xd4af37]);

    this.registerComponentProxy(
      g,
      'breadboard',
      '830-Pin Breadboard & Bakır Bus',
      'X-Ray moduyla iç bakır yolları görün · Tıklayın',
      [5.1, 0.35, 2.15],
      [0, 0.18, 0]
    );

    this.scene.add(g);
  }

  private addAxialResistor(
    parent: THREE.Group,
    x: number,
    y: number,
    z: number,
    bands: number[]
  ): void {
    const rg = new THREE.Group();
    rg.position.set(x, y, z);

    const body = new THREE.Mesh(
      new THREE.CylinderGeometry(0.055, 0.055, 0.28, 12),
      new THREE.MeshStandardMaterial({ color: 0xc29b6b, roughness: 0.55 })
    );
    body.rotation.z = Math.PI / 2;
    rg.add(body);

    bands.forEach((col, i) => {
      const band = new THREE.Mesh(
        new THREE.CylinderGeometry(0.057, 0.057, 0.025, 12),
        new THREE.MeshStandardMaterial({ color: col, roughness: 0.35, metalness: i === 3 ? 0.8 : 0.1 })
      );
      band.rotation.z = Math.PI / 2;
      band.position.x = -0.09 + i * 0.06;
      rg.add(band);
    });

    const leadMat = new THREE.MeshStandardMaterial({ color: 0xd1d5db, metalness: 0.9, roughness: 0.2 });
    [-0.19, 0.19].forEach((lx) => {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.18, 8), leadMat);
      leg.position.set(lx, -0.06, 0);
      rg.add(leg);
    });
    parent.add(rg);
  }

  private buildSensors(): void {
    const silverMat = new THREE.MeshStandardMaterial({ color: 0xd4dbe3, metalness: 0.92, roughness: 0.2 });

    // 1. DHT22 (AM2302) — x=-1.1, z=-0.2
    const dht = new THREE.Group();
    dht.position.set(-1.1, 0.02, -0.2);
    const dhtPcb = new THREE.Mesh(
      new THREE.BoxGeometry(0.9, 0.08, 0.95),
      new THREE.MeshStandardMaterial({ color: 0x164e63, roughness: 0.4 })
    );
    dhtPcb.position.y = 0.08;
    dhtPcb.castShadow = true;
    dht.add(dhtPcb);

    const dhtShell = new THREE.Mesh(
      new THREE.BoxGeometry(0.72, 0.46, 0.56),
      new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.35 })
    );
    dhtShell.position.set(0, 0.35, -0.08);
    dhtShell.castShadow = true;
    dht.add(dhtShell);

    // Ön ızgara yarıkları
    const ventMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.9 });
    for (let r = 0; r < 4; r++) {
      for (let c = 0; c < 4; c++) {
        const vent = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.055, 0.02), ventMat);
        vent.position.set(-0.21 + c * 0.14, 0.24 + r * 0.085, 0.205);
        dht.add(vent);
      }
    }
    this.registerComponentProxy(dht, 'dht22', 'DHT22 (AM2302)', 'Sıcaklık & Bağıl Nem Sensörü · Pin D2', [0.95, 0.65, 1.0], [0, 0.32, 0]);
    this.scene.add(dht);

    // 2. BH1750 I2C Lux Sensörü — x=0.35, z=-0.2
    const bh = new THREE.Group();
    bh.position.set(0.35, 0.02, -0.2);
    const bhPcb = new THREE.Mesh(
      new THREE.BoxGeometry(0.95, 0.08, 0.85),
      new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.38, metalness: 0.15 })
    );
    bhPcb.position.y = 0.08;
    bhPcb.castShadow = true;
    bh.add(bhPcb);
    const bhRim = new THREE.Mesh(
      new THREE.CylinderGeometry(0.24, 0.27, 0.14, 24),
      new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.35 })
    );
    bhRim.position.set(0, 0.19, -0.06);
    bh.add(bhRim);
    const bhDome = new THREE.Mesh(
      new THREE.SphereGeometry(0.2, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.5),
      new THREE.MeshPhysicalMaterial({
        color: 0xe2f1ff,
        roughness: 0.08,
        metalness: 0.05,
        clearcoat: 1,
        transparent: true,
        opacity: 0.82,
      })
    );
    bhDome.position.set(0, 0.24, -0.06);
    bh.add(bhDome);
    this.registerComponentProxy(bh, 'bh1750', 'BH1750 I2C Lux Sensörü', 'Ortam Işık Şiddeti (0x23) · A4/A5', [1.0, 0.5, 0.9], [0, 0.25, 0]);
    this.scene.add(bh);

    // 3. MQ-135 Hava Kalitesi & CO2 Sensörü — x=1.85, z=-0.2
    const mq = new THREE.Group();
    mq.position.set(1.85, 0.02, -0.2);
    const mqPcb = new THREE.Mesh(
      new THREE.BoxGeometry(0.95, 0.08, 0.92),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.42, metalness: 0.15 })
    );
    mqPcb.position.y = 0.08;
    mqPcb.castShadow = true;
    mq.add(mqPcb);

    const mqBase = new THREE.Mesh(
      new THREE.CylinderGeometry(0.32, 0.34, 0.16, 20),
      new THREE.MeshStandardMaterial({ color: 0x111317, roughness: 0.6 })
    );
    mqBase.position.set(0, 0.2, -0.06);
    mq.add(mqBase);

    // Dahili ısıtıcı bobin parıltısı
    this.mqHeaterMat = new THREE.MeshStandardMaterial({
      color: 0xff6b21,
      emissive: new THREE.Color(0xff5500),
      emissiveIntensity: 0.9,
      roughness: 0.4,
    });
    const heaterCore = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.24, 14), this.mqHeaterMat);
    heaterCore.position.set(0, 0.38, -0.06);
    mq.add(heaterCore);

    // Paslanmaz çelik tel kafes silindir
    const mqMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.27, 0.28, 0.36, 20, 6, true),
      new THREE.MeshStandardMaterial({
        color: 0xcbd5e1,
        metalness: 0.92,
        roughness: 0.28,
        wireframe: true,
      })
    );
    mqMesh.position.set(0, 0.44, -0.06);
    mq.add(mqMesh);
    const mqCap = new THREE.Mesh(new THREE.TorusGeometry(0.26, 0.035, 10, 24), silverMat);
    mqCap.rotation.x = Math.PI / 2;
    mqCap.position.set(0, 0.62, -0.06);
    mq.add(mqCap);

    this.registerComponentProxy(mq, 'mq135', 'MQ-135 CO₂ & Hava Kalitesi', 'SnO₂ Gaz Sensörü (150mA) · Pin A1', [1.0, 0.72, 1.0], [0, 0.36, 0]);
    this.scene.add(mq);

    // 4. DS18B20 Breakout Terminali + Saksıya uzanan paslanmaz prob
    const ds = new THREE.Group();
    ds.position.set(3.15, 0.02, -0.15);
    const dsPcb = new THREE.Mesh(
      new THREE.BoxGeometry(0.75, 0.08, 0.68),
      new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.4 })
    );
    dsPcb.position.y = 0.08;
    dsPcb.castShadow = true;
    ds.add(dsPcb);
    const dsTerm = new THREE.Mesh(
      new THREE.BoxGeometry(0.55, 0.22, 0.24),
      new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.45 })
    );
    dsTerm.position.set(0, 0.22, -0.12);
    ds.add(dsTerm);
    this.registerComponentProxy(ds, 'ds18b20', 'DS18B20 Sıcaklık Probu', 'Su Geçirmez 1-Wire · Pin D3', [0.85, 0.45, 0.8], [0, 0.22, 0]);
    this.scene.add(ds);

    // DS18B20 siyah yalıtımlı kablosu -> saksı toprağına daldırılmış çelik prob
    const dsCurve = new THREE.CubicBezierCurve3(
      new THREE.Vector3(3.15, 0.25, -0.3),
      new THREE.Vector3(3.55, 1.15, -0.5),
      new THREE.Vector3(5.35, 2.05, -0.55),
      new THREE.Vector3(5.65, 1.28, -0.82)
    );
    const dsCable = new THREE.Mesh(
      new THREE.TubeGeometry(dsCurve, 24, 0.026, 8, false),
      new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.72 })
    );
    dsCable.castShadow = true;
    this.scene.add(dsCable);

    const dsProbeTip = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, 0.65, 16), silverMat);
    dsProbeTip.position.set(5.65, 1.02, -0.82);
    dsProbeTip.rotation.z = -0.14;
    this.scene.add(dsProbeTip);
  }

  private buildBuzzerAndRgb(): void {
    const g = new THREE.Group();
    g.position.set(-2.62, 0.02, -0.2);

    const pcb = new THREE.Mesh(
      new THREE.BoxGeometry(1.45, 0.08, 0.85),
      new THREE.MeshStandardMaterial({ color: 0x27272a, roughness: 0.42 })
    );
    pcb.position.y = 0.08;
    pcb.castShadow = true;
    g.add(pcb);

    // Aktif Piezo Buzzer silindiri
    const buzBody = new THREE.Mesh(
      new THREE.CylinderGeometry(0.24, 0.24, 0.26, 22),
      new THREE.MeshStandardMaterial({ color: 0x111317, roughness: 0.35 })
    );
    buzBody.position.set(-0.38, 0.25, -0.08);
    buzBody.castShadow = true;
    g.add(buzBody);

    this.buzzerRingMat = new THREE.MeshStandardMaterial({
      color: 0xd4d4d8,
      emissive: new THREE.Color(0xef4444),
      emissiveIntensity: 0,
      metalness: 0.7,
      roughness: 0.25,
    });
    const buzHole = new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.02, 8, 18), this.buzzerRingMat);
    buzHole.rotation.x = Math.PI / 2;
    buzHole.position.set(-0.38, 0.385, -0.08);
    g.add(buzHole);

    // Buzlu ortak katot RGB Durum LED'i
    this.rgbDomeMat = new THREE.MeshStandardMaterial({
      color: 0x22c55e,
      emissive: new THREE.Color(0x22c55e),
      emissiveIntensity: 1.4,
      roughness: 0.25,
    });
    const ledBase = new THREE.Mesh(
      new THREE.CylinderGeometry(0.14, 0.16, 0.14, 16),
      new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.4 })
    );
    ledBase.position.set(0.32, 0.19, -0.08);
    g.add(ledBase);
    const ledDome = new THREE.Mesh(new THREE.SphereGeometry(0.14, 18, 14), this.rgbDomeMat);
    ledDome.position.set(0.32, 0.32, -0.08);
    g.add(ledDome);

    this.rgbLight = new THREE.PointLight(0x22c55e, 0.6, 2.6);
    this.rgbLight.position.set(0.32, 0.52, -0.08);
    g.add(this.rgbLight);

    this.registerComponentProxy(g, 'buzzer_rgb', 'Aktif Buzzer & RGB LED', 'Alarm & Durum Sinyali · D8–D11', [1.5, 0.55, 0.9], [0, 0.26, 0]);
    this.scene.add(g);
  }

  private buildRelayModule(): void {
    const g = new THREE.Group();
    g.position.set(-0.4, 0.02, -2.65);

    // Koyu mavi/yeşil röle PCB'si
    const pcb = new THREE.Mesh(
      new THREE.BoxGeometry(3.75, 0.1, 1.85),
      new THREE.MeshStandardMaterial({ color: 0x0f2f4a, roughness: 0.38, metalness: 0.16 })
    );
    pcb.position.y = 0.12;
    pcb.castShadow = true;
    pcb.receiveShadow = true;
    g.add(pcb);

    // 4 adet ikonik Songle mavi röle küpü (SRD-05VDC-SL-C)
    const relayMat = new THREE.MeshStandardMaterial({ color: 0x1668b8, roughness: 0.32, metalness: 0.08 });
    const termMat = new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.45 });
    const screwMat = new THREE.MeshStandardMaterial({ color: 0xd1d5db, metalness: 0.9, roughness: 0.22 });
    const optoMat = new THREE.MeshStandardMaterial({ color: 0x111317, roughness: 0.4 });

    for (let i = 0; i < 4; i++) {
      const rx = -1.1 + i * 0.74;
      const cube = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.56, 0.72), relayMat);
      cube.position.set(rx, 0.45, -0.05);
      cube.castShadow = true;
      g.add(cube);

      // Arka yeşil 3'lü klemens bloğu (NO/COM/NC)
      const term = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.36, 0.36), termMat);
      term.position.set(rx, 0.35, -0.68);
      term.castShadow = true;
      g.add(term);

      for (let s = -1; s <= 1; s++) {
        const screw = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.04, 10), screwMat);
        screw.position.set(rx + s * 0.2, 0.54, -0.68);
        g.add(screw);
      }

      // PC817 Optokuplör DIP-4 IC
      const opto = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.1, 0.22), optoMat);
      opto.position.set(rx, 0.22, 0.48);
      g.add(opto);

      // Aktif kanal kırmızı SMD LED
      const ledMat = new THREE.MeshStandardMaterial({
        color: 0xef4444,
        emissive: new THREE.Color(0xef4444),
        emissiveIntensity: 0,
        roughness: 0.2,
      });
      const led = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.06, 0.08), ledMat);
      led.position.set(rx + 0.18, 0.2, 0.66);
      g.add(led);
      this.relayLedMats.push(ledMat);
    }

    // COM 12V ana klemens
    const comTerm = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.36, 0.36), termMat);
    comTerm.position.set(-1.55, 0.35, -0.68);
    g.add(comTerm);

    // Ön yeşil güç LED'i
    this.relayPwrLedMat = new THREE.MeshStandardMaterial({
      color: 0x22c55e,
      emissive: new THREE.Color(0x22c55e),
      emissiveIntensity: 1.5,
      roughness: 0.2,
    });
    const pwrLed = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.06, 0.08), this.relayPwrLedMat);
    pwrLed.position.set(-1.55, 0.2, 0.66);
    g.add(pwrLed);

    this.registerComponentProxy(
      g,
      'relay',
      '4-Kanal Optokuplörlü 5V Röle',
      'K1:Pompa K2:Fan K3:LED K4:Isıtıcı · 12V İzole',
      [3.9, 0.85, 2.0],
      [0, 0.4, 0]
    );
    this.scene.add(g);
  }

  private buildSmpsAndBuck(): void {
    const g = new THREE.Group();
    g.position.set(-5.05, 0.02, -2.75);

    const smpsTex = createSmpsTexture(this.maxAniso);
    const aluMat = new THREE.MeshStandardMaterial({
      color: 0xaab3bd,
      metalness: 0.88,
      roughness: 0.32,
    });
    const topMat = new THREE.MeshStandardMaterial({
      map: smpsTex,
      metalness: 0.72,
      roughness: 0.36,
    });

    // 12V 5A Endüstriyel SMPS kafesi
    const cage = new THREE.Mesh(
      new THREE.BoxGeometry(2.85, 1.15, 2.15),
      [aluMat, aluMat, topMat, aluMat, aluMat, aluMat]
    );
    cage.position.set(-0.2, 0.58, 0);
    cage.castShadow = true;
    cage.receiveShadow = true;
    g.add(cage);

    // Sağ çıkış klemens şeridi
    const strip = new THREE.Mesh(
      new THREE.BoxGeometry(0.36, 0.42, 1.45),
      new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.55 })
    );
    strip.position.set(1.38, 0.46, 0);
    g.add(strip);

    // Yeşil SMPS aktif LED
    const smpsLed = new THREE.Mesh(
      new THREE.SphereGeometry(0.055, 12, 10),
      new THREE.MeshStandardMaterial({
        color: 0x22c55e,
        emissive: new THREE.Color(0x22c55e),
        emissiveIntensity: 2.0,
      })
    );
    smpsLed.position.set(1.24, 0.88, 0.65);
    g.add(smpsLed);

    // Önünde LM2596 DC-DC Buck Converter modülü
    const buck = new THREE.Group();
    buck.position.set(0.15, 0.06, 1.45);
    const buckPcb = new THREE.Mesh(
      new THREE.BoxGeometry(1.25, 0.08, 0.68),
      new THREE.MeshStandardMaterial({ color: 0x1e40af, roughness: 0.36 })
    );
    buckPcb.castShadow = true;
    buck.add(buckPcb);
    const inductor = new THREE.Mesh(
      new THREE.BoxGeometry(0.28, 0.18, 0.28),
      new THREE.MeshStandardMaterial({ color: 0x27272a, roughness: 0.45, metalness: 0.3 })
    );
    inductor.position.set(-0.28, 0.13, 0);
    buck.add(inductor);
    const pot = new THREE.Mesh(
      new THREE.BoxGeometry(0.18, 0.24, 0.12),
      new THREE.MeshStandardMaterial({ color: 0x2563eb, roughness: 0.35 })
    );
    pot.position.set(0.28, 0.16, -0.15);
    buck.add(pot);
    const potScrew = new THREE.Mesh(
      new THREE.CylinderGeometry(0.035, 0.035, 0.04, 10),
      new THREE.MeshStandardMaterial({ color: 0xeab308, metalness: 0.9, roughness: 0.2 })
    );
    potScrew.position.set(0.28, 0.29, -0.15);
    buck.add(potScrew);
    g.add(buck);

    this.registerComponentProxy(
      g,
      'smps',
      '12V 5A SMPS & LM2596 Buck',
      'Harici Endüstriyel Güç Kaynağı (60W)',
      [3.35, 1.35, 3.0],
      [-0.05, 0.68, 0.35]
    );
    this.scene.add(g);
  }

  private buildLcdDisplay(): void {
    const g = new THREE.Group();
    g.position.set(4.78, 0.02, 2.28);
    g.rotation.y = -0.24;

    // Akrilik eğimli stand
    const standMat = new THREE.MeshStandardMaterial({ color: 0x1e2530, roughness: 0.45, metalness: 0.35 });
    const base = new THREE.Mesh(new THREE.BoxGeometry(2.65, 0.1, 1.2), standMat);
    base.position.y = 0.05;
    base.castShadow = true;
    g.add(base);

    const screenHolder = new THREE.Group();
    screenHolder.position.set(0, 1.1, 0);
    screenHolder.rotation.x = -0.34;

    // Yeşil LCD PCB
    const pcb = new THREE.Mesh(
      new THREE.BoxGeometry(2.95, 1.52, 0.1),
      new THREE.MeshStandardMaterial({ color: 0x14532d, roughness: 0.4, metalness: 0.18 })
    );
    pcb.castShadow = true;
    screenHolder.add(pcb);

    // Siyah metal ekran çerçevesi
    const bezel = new THREE.Mesh(
      new THREE.BoxGeometry(2.74, 1.24, 0.14),
      new THREE.MeshStandardMaterial({ color: 0x111317, roughness: 0.3, metalness: 0.55 })
    );
    bezel.position.z = 0.09;
    bezel.castShadow = true;
    screenHolder.add(bezel);

    // Canlı 20x4 Mavi LCD ekran yüzeyi
    this.lcdCanvas = new LiveLcdCanvas(this.maxAniso);
    this.lcdScreenMat = new THREE.MeshStandardMaterial({
      map: this.lcdCanvas.texture,
      emissiveMap: this.lcdCanvas.texture,
      emissive: new THREE.Color(0xffffff),
      emissiveIntensity: 0.92,
      roughness: 0.14,
      metalness: 0.05,
    });
    const screen = new THREE.Mesh(new THREE.PlaneGeometry(2.46, 0.98), this.lcdScreenMat);
    screen.position.z = 0.165;
    screenHolder.add(screen);

    // Arka PCF8574 I2C sırt modülü
    const i2cBack = new THREE.Mesh(
      new THREE.BoxGeometry(1.15, 0.46, 0.14),
      new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.45 })
    );
    i2cBack.position.set(-0.65, 0.15, -0.12);
    screenHolder.add(i2cBack);

    g.add(screenHolder);

    this.registerComponentProxy(
      g,
      'lcd',
      '20×4 I2C Karakter LCD',
      'HD44780 + PCF8574 (0x27) · Canlı Piksel Ekran',
      [3.05, 1.9, 1.4],
      [0, 0.98, 0]
    );
    this.scene.add(g);
  }

  private buildGreenhouseAndActuators(): void {
    const gh = new THREE.Group();
    gh.position.set(5.15, 0.02, -1.5);

    // 1. Modern koyu antrasit & terakota kenarlı sera saksısı
    const potMat = new THREE.MeshStandardMaterial({ color: 0x262c34, roughness: 0.55, metalness: 0.18 });
    const potBody = new THREE.Mesh(new THREE.BoxGeometry(3.2, 1.15, 2.55), potMat);
    potBody.position.y = 0.58;
    potBody.castShadow = true;
    potBody.receiveShadow = true;
    gh.add(potBody);

    const rimMat = new THREE.MeshStandardMaterial({ color: 0x9c5534, roughness: 0.65, metalness: 0.05 });
    const rim = new THREE.Mesh(new THREE.BoxGeometry(3.38, 0.14, 2.72), rimMat);
    rim.position.y = 1.18;
    rim.castShadow = true;
    gh.add(rim);

    // Dinamik ıslaklık renkli toprak yüzeyi
    const soilTex = createSoilTexture(this.maxAniso);
    this.soilMat = new THREE.MeshStandardMaterial({
      map: soilTex,
      color: _dryColor.clone(),
      roughness: 0.95,
      metalness: 0.02,
    });
    const soilMesh = new THREE.Mesh(new THREE.BoxGeometry(2.96, 0.16, 2.32), this.soilMat);
    soilMesh.position.y = 1.16;
    soilMesh.receiveShadow = true;
    gh.add(soilMesh);

    // 2. Prosedürel çok gövdeli canlı sera bitkisi (domates/fesleğen fidesi)
    const plant = new THREE.Group();
    plant.position.set(0.1, 1.22, 0.05);
    const stemMat = new THREE.MeshStandardMaterial({ color: 0x2e6f35, roughness: 0.68 });
    const leafGeo = new THREE.SphereGeometry(0.28, 10, 8);
    leafGeo.scale(1.25, 0.18, 0.72);

    const stemConfigs = [
      { rotZ: 0.06, rotX: 0.04, h: 1.55, x: 0, z: 0 },
      { rotZ: -0.24, rotX: 0.16, h: 1.15, x: -0.35, z: 0.22 },
      { rotZ: 0.28, rotX: -0.18, h: 1.22, x: 0.36, z: -0.18 },
      { rotZ: -0.12, rotX: -0.26, h: 0.96, x: -0.12, z: -0.36 },
    ];
    stemConfigs.forEach((sc, sIdx) => {
      const sg = new THREE.Group();
      sg.position.set(sc.x, 0, sc.z);
      sg.rotation.set(sc.rotX, sIdx * 1.1, sc.rotZ);
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.055, sc.h, 8), stemMat);
      stem.position.y = sc.h * 0.5;
      stem.castShadow = true;
      sg.add(stem);

      const leafCount = 7;
      for (let l = 0; l < leafCount; l++) {
        const t = 0.28 + (l / leafCount) * 0.72;
        const shade = 0.88 + ((l * 17 + sIdx * 11) % 7) * 0.04;
        const lMat = new THREE.MeshStandardMaterial({
          color: new THREE.Color(0x2d8a42).multiplyScalar(shade),
          roughness: 0.52,
          metalness: 0.04,
        });
        const leaf = new THREE.Mesh(leafGeo, lMat);
        const ang = l * 2.399 + sIdx;
        leaf.position.set(Math.cos(ang) * 0.24, sc.h * t, Math.sin(ang) * 0.24);
        leaf.rotation.set(0.25 * Math.sin(ang), -ang, -0.32);
        const s = 0.65 + (1 - Math.abs(t - 0.6)) * 0.55;
        leaf.scale.setScalar(s);
        leaf.castShadow = true;
        sg.add(leaf);
      }

      // Küçük olgunlaşan kırmızı/yeşil çeri domates tomurcuğu
      if (sIdx < 2) {
        const fruit = new THREE.Mesh(
          new THREE.SphereGeometry(0.085, 12, 10),
          new THREE.MeshStandardMaterial({
            color: sIdx === 0 ? 0xdc3b2b : 0xea6a2a,
            roughness: 0.28,
          })
        );
        fruit.position.set(0.16, sc.h * 0.62, 0.12);
        sg.add(fruit);
      }
      plant.add(sg);
    });
    gh.add(plant);

    // 3. Kapasitif Toprak Nem Sensörü v1.2 (toprağa saplı)
    const soilSensor = new THREE.Group();
    soilSensor.position.set(-0.35, 1.32, 0.72);
    const sBoard = new THREE.Mesh(
      new THREE.BoxGeometry(0.46, 0.52, 0.06),
      new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.35, metalness: 0.2 })
    );
    sBoard.castShadow = true;
    soilSensor.add(sBoard);
    const sGold = new THREE.Mesh(
      new THREE.BoxGeometry(0.32, 0.28, 0.068),
      new THREE.MeshStandardMaterial({ color: 0xd4af37, metalness: 0.9, roughness: 0.22 })
    );
    sGold.position.y = -0.14;
    soilSensor.add(sGold);
    this.registerComponentProxy(soilSensor, 'soil', 'Kapasitif Toprak Nem v1.2', 'Analog Sensör · Pin A0', [0.6, 0.7, 0.35], [0, 0, 0]);
    gh.add(soilSensor);

    // 4. Alüminyum sera iskeleti ve üst Tam Spektrum Grow Light LED Paneli
    const frameMat = new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.85, roughness: 0.28 });
    [
      [-1.56, -1.22],
      [1.56, -1.22],
      [-1.56, 1.22],
      [1.56, 1.22],
    ].forEach(([px, pz]) => {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.11, 2.75, 0.11), frameMat);
      post.position.set(px, 2.55, pz);
      post.castShadow = true;
      gh.add(post);
    });
    // Üst kirişler
    const topBarL = new THREE.Mesh(new THREE.BoxGeometry(3.22, 0.1, 0.1), frameMat);
    topBarL.position.set(0, 3.9, -1.22);
    gh.add(topBarL);
    const topBarR = topBarL.clone();
    topBarR.position.z = 1.22;
    gh.add(topBarR);
    const sideBar1 = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 2.54), frameMat);
    sideBar1.position.set(-1.56, 3.9, 0);
    gh.add(sideBar1);
    const sideBar2 = sideBar1.clone();
    sideBar2.position.x = 1.56;
    gh.add(sideBar2);

    // Grow Light LED Paneli (Kanal 3)
    const growGroup = new THREE.Group();
    growGroup.position.set(0, 3.82, 0);
    const heatsink = new THREE.Mesh(
      new THREE.BoxGeometry(2.3, 0.16, 1.18),
      new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.86, roughness: 0.26 })
    );
    heatsink.castShadow = true;
    growGroup.add(heatsink);

    this.growLedMat = new THREE.MeshStandardMaterial({
      color: 0xd946ef,
      emissive: new THREE.Color(0xe845c8),
      emissiveIntensity: 0.05,
      roughness: 0.2,
    });
    const ledDiffuser = new THREE.Mesh(new THREE.PlaneGeometry(2.08, 0.94), this.growLedMat);
    ledDiffuser.rotation.x = Math.PI / 2;
    ledDiffuser.position.y = -0.085;
    growGroup.add(ledDiffuser);

    this.growLight = new THREE.PointLight(0xf048d0, 0, 6.8, 1.6);
    this.growLight.position.set(0, -0.35, 0);
    growGroup.add(this.growLight);

    this.registerComponentProxy(growGroup, 'growlight', 'Tam Spektrum Grow Light', '12V Bitki LED Paneli · Röle K3 (D6)', [2.45, 0.45, 1.3], [0, 0, 0]);
    gh.add(growGroup);

    // 5. 12V Egzos ve Havalandırma Fanı (Kanal 2 — sol dikmede monteli)
    const fanGroup = new THREE.Group();
    fanGroup.position.set(-1.5, 2.25, -0.45);
    fanGroup.rotation.y = Math.PI / 2;

    const fanFrame = new THREE.Mesh(
      new THREE.BoxGeometry(1.08, 1.08, 0.26),
      new THREE.MeshStandardMaterial({ color: 0x181c22, roughness: 0.48, metalness: 0.22 })
    );
    fanFrame.castShadow = true;
    fanGroup.add(fanFrame);
    const fanBore = new THREE.Mesh(
      new THREE.CylinderGeometry(0.45, 0.45, 0.28, 22),
      new THREE.MeshStandardMaterial({ color: 0x0b0e12, roughness: 0.8 })
    );
    fanBore.rotation.x = Math.PI / 2;
    fanGroup.add(fanBore);

    this.fanBladesGroup = new THREE.Group();
    const hub = new THREE.Mesh(
      new THREE.CylinderGeometry(0.14, 0.14, 0.24, 16),
      new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.4, roughness: 0.35 })
    );
    hub.rotation.x = Math.PI / 2;
    this.fanBladesGroup.add(hub);

    const bladeMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.38, metalness: 0.25 });
    for (let b = 0; b < 7; b++) {
      const bg = new THREE.Group();
      bg.rotation.z = (b / 7) * Math.PI * 2;
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.34, 0.03), bladeMat);
      blade.position.y = 0.26;
      blade.rotation.y = 0.48;
      bg.add(blade);
      this.fanBladesGroup.add(bg);
    }
    this.fanBladesGroup.position.z = 0.05;
    fanGroup.add(this.fanBladesGroup);

    this.registerComponentProxy(fanGroup, 'fan', '12V Egzos Fanı', '80mm Fırçasız DC · Röle K2 (D5)', [1.18, 1.18, 0.42], [0, 0, 0]);
    gh.add(fanGroup);

    // 6. Seramik PTC Isıtıcı Plaka & Ultrasonik Sis Makinesi (Kanal 4)
    const heatGroup = new THREE.Group();
    heatGroup.position.set(-0.78, 1.35, -0.78);
    const heatBody = new THREE.Mesh(
      new THREE.BoxGeometry(0.76, 0.32, 0.32),
      new THREE.MeshStandardMaterial({ color: 0x292524, roughness: 0.55, metalness: 0.35 })
    );
    heatBody.castShadow = true;
    heatGroup.add(heatBody);
    this.heaterCoilMat = new THREE.MeshStandardMaterial({
      color: 0x57534e,
      emissive: new THREE.Color(0xff4400),
      emissiveIntensity: 0,
      roughness: 0.35,
    });
    const coilPlate = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.18, 0.04), this.heaterCoilMat);
    coilPlate.position.z = 0.155;
    heatGroup.add(coilPlate);

    // Ultrasonik sis diski
    const mistDisk = new THREE.Mesh(
      new THREE.CylinderGeometry(0.16, 0.18, 0.14, 16),
      new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.85, roughness: 0.2 })
    );
    mistDisk.position.set(0.62, -0.08, 0.02);
    heatGroup.add(mistDisk);

    this.registerComponentProxy(heatGroup, 'heater', 'PTC Isıtıcı & Ultrasonik Sis', '12V İklimlendirme · Röle K4 (D7)', [1.25, 0.5, 0.55], [0.22, 0, 0]);
    gh.add(heatGroup);

    // Sis partikül sistemi (ince beyaz su buharı)
    const mistCount = 70;
    this.mistPositions = new Float32Array(mistCount * 3);
    this.mistSeeds = new Float32Array(mistCount);
    for (let i = 0; i < mistCount; i++) {
      this.mistSeeds[i] = Math.random();
      this.mistPositions[i * 3] = 0;
      this.mistPositions[i * 3 + 1] = 0;
      this.mistPositions[i * 3 + 2] = 0;
    }
    const mistGeo = new THREE.BufferGeometry();
    mistGeo.setAttribute('position', new THREE.BufferAttribute(this.mistPositions, 3));
    this.mistPoints = new THREE.Points(
      mistGeo,
      new THREE.PointsMaterial({
        color: 0xe6f4ff,
        size: 0.24,
        transparent: true,
        opacity: 0.0,
        depthWrite: false,
      })
    );
    this.mistPoints.position.set(-0.16, 1.38, -0.76);
    gh.add(this.mistPoints);

    // 7. Şeffaf Su Deposu & 12V Dalgıç Su Pompası (Kanal 1 — saksının sol arkasında)
    const pumpGroup = new THREE.Group();
    pumpGroup.position.set(-2.35, 0, -1.25);

    const waterMesh = new THREE.Mesh(
      new THREE.BoxGeometry(1.16, 0.92, 1.16),
      new THREE.MeshStandardMaterial({
        color: 0x0ea5e9,
        transparent: true,
        opacity: 0.42,
        roughness: 0.12,
        metalness: 0.05,
        depthWrite: false,
      })
    );
    waterMesh.position.y = 0.5;
    waterMesh.renderOrder = 1;
    pumpGroup.add(waterMesh);

    const pumpMotor = new THREE.Mesh(
      new THREE.BoxGeometry(0.48, 0.42, 0.36),
      new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.35 })
    );
    pumpMotor.position.set(0.06, 0.26, 0);
    pumpGroup.add(pumpMotor);

    const tankGlass = new THREE.Mesh(
      new THREE.BoxGeometry(1.28, 1.26, 1.28),
      new THREE.MeshPhysicalMaterial({
        color: 0xdbeafe,
        roughness: 0.08,
        metalness: 0.05,
        transparent: true,
        opacity: 0.24,
        depthWrite: false,
        clearcoat: 1,
      })
    );
    tankGlass.position.y = 0.64;
    tankGlass.renderOrder = 2;
    pumpGroup.add(tankGlass);

    this.registerComponentProxy(pumpGroup, 'pump', '12V Dalgıç Su Pompası', 'Damla Sulama & Su Deposu · Röle K1 (D4)', [1.4, 1.35, 1.4], [0, 0.66, 0]);
    gh.add(pumpGroup);

    // Şeffaf silikon damla sulama hortumu (pompadan saksı toprağına)
    this.hoseCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-2.3, 0.45, -1.25),
      new THREE.Vector3(-2.15, 1.55, -1.1),
      new THREE.Vector3(-1.35, 1.92, -0.55),
      new THREE.Vector3(-0.45, 1.48, -0.05),
      new THREE.Vector3(0.05, 1.28, 0.05),
    ]);
    const hoseMesh = new THREE.Mesh(
      new THREE.TubeGeometry(this.hoseCurve, 32, 0.058, 10, false),
      new THREE.MeshPhysicalMaterial({
        color: 0xe0f2fe,
        transparent: true,
        opacity: 0.44,
        roughness: 0.15,
        depthWrite: false,
      })
    );
    hoseMesh.renderOrder = 2;
    gh.add(hoseMesh);

    // Hortum içinden akan animasyonlu su damlacıkları
    const dropGeo = new THREE.SphereGeometry(0.044, 8, 8);
    const dropMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: new THREE.Color(0x0284c7),
      emissiveIntensity: 0.45,
      roughness: 0.1,
    });
    for (let i = 0; i < 16; i++) {
      const drop = new THREE.Mesh(dropGeo, dropMat);
      drop.visible = false;
      gh.add(drop);
      this.waterDroplets.push(drop);
      this.waterDropletPhase.push(i / 16);
    }

    // Genel sera proxy'si
    this.registerComponentProxy(gh, 'greenhouse', 'Akıllı Sera Saksı Modülü', 'Dinamik Islaklık & İklimlendirme · Tıklayın', [3.35, 1.3, 2.7], [0, 0.65, 0]);

    this.scene.add(gh);
  }

  private buildDigitalMultimeter(): void {
    const g = new THREE.Group();
    g.position.set(-8.1, 0.02, 1.3);
    g.rotation.y = 0.36;

    // Sarı koruyucu kauçuk kılıf
    const rubber = new THREE.Mesh(
      new THREE.BoxGeometry(1.92, 0.48, 3.05),
      new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.62, metalness: 0.05 })
    );
    rubber.position.y = 0.24;
    rubber.castShadow = true;
    rubber.receiveShadow = true;
    g.add(rubber);

    // İç koyu gri gövde
    const body = new THREE.Mesh(
      new THREE.BoxGeometry(1.66, 0.14, 2.78),
      new THREE.MeshStandardMaterial({ color: 0x1e242c, roughness: 0.45, metalness: 0.18 })
    );
    body.position.y = 0.45;
    g.add(body);

    // Canlı 7-segment LCD ekran
    this.dmmCanvas = new LiveMultimeterCanvas(this.maxAniso);
    const dmmScreen = new THREE.Mesh(
      new THREE.PlaneGeometry(1.36, 0.68),
      new THREE.MeshStandardMaterial({
        map: this.dmmCanvas.texture,
        emissiveMap: this.dmmCanvas.texture,
        emissive: new THREE.Color(0xc8d8be),
        emissiveIntensity: 0.28,
        roughness: 0.22,
      })
    );
    dmmScreen.rotation.x = -Math.PI / 2;
    dmmScreen.position.set(0, 0.53, -0.82);
    g.add(dmmScreen);

    // Döner mod kadranı
    this.dmmDialGroup = new THREE.Group();
    this.dmmDialGroup.position.set(0, 0.54, 0.18);
    const dialDisk = new THREE.Mesh(
      new THREE.CylinderGeometry(0.46, 0.48, 0.08, 24),
      new THREE.MeshStandardMaterial({ color: 0x2c3440, roughness: 0.45 })
    );
    this.dmmDialGroup.add(dialDisk);
    const dialBar = new THREE.Mesh(
      new THREE.BoxGeometry(0.14, 0.14, 0.82),
      new THREE.MeshStandardMaterial({ color: 0x11151b, roughness: 0.35 })
    );
    dialBar.position.y = 0.05;
    this.dmmDialGroup.add(dialBar);
    const dialPointer = new THREE.Mesh(
      new THREE.BoxGeometry(0.08, 0.15, 0.2),
      new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.3 })
    );
    dialPointer.position.set(0, 0.055, -0.28);
    this.dmmDialGroup.add(dialPointer);
    g.add(this.dmmDialGroup);

    // Alt prob soketleri (Kırmızı VΩmA / Siyah COM)
    const sockRed = new THREE.Mesh(
      new THREE.CylinderGeometry(0.11, 0.11, 0.06, 14),
      new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.35 })
    );
    sockRed.position.set(0.38, 0.53, 1.05);
    g.add(sockRed);
    const sockBlk = new THREE.Mesh(
      new THREE.CylinderGeometry(0.11, 0.11, 0.06, 14),
      new THREE.MeshStandardMaterial({ color: 0x0f1216, roughness: 0.35 })
    );
    sockBlk.position.set(-0.38, 0.53, 1.05);
    g.add(sockBlk);

    this.registerComponentProxy(g, 'multimeter', 'Dijital Multimetre (EO-890D)', 'DC Volt / Akım / Direnç Ölçümü', [2.05, 0.72, 3.15], [0, 0.36, 0]);
    this.scene.add(g);

    // 3D Hareketli Kırmızı (+) ve Siyah (-) Ölçü Probları
    const makeProbe = (color: number) => {
      const pg = new THREE.Group();
      const tip = new THREE.Mesh(
        new THREE.ConeGeometry(0.025, 0.28, 10),
        new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.95, roughness: 0.15 })
      );
      tip.rotation.x = Math.PI;
      tip.position.y = 0.14;
      pg.add(tip);
      const handle = new THREE.Mesh(
        new THREE.CylinderGeometry(0.058, 0.045, 0.85, 12),
        new THREE.MeshStandardMaterial({ color, roughness: 0.42 })
      );
      handle.position.y = 0.68;
      pg.add(handle);
      pg.rotation.z = 0.24;
      pg.visible = false;
      this.scene.add(pg);
      return pg;
    };

    this.redProbeGroup = makeProbe(0xdc2626);
    this.blackProbeGroup = makeProbe(0x181c22);
    this.blackProbeGroup.rotation.z = -0.24;

    this.redProbeLead = new THREE.Mesh(
      new THREE.BufferGeometry(),
      new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.55 })
    );
    this.redProbeLead.visible = false;
    this.scene.add(this.redProbeLead);

    this.blackProbeLead = new THREE.Mesh(
      new THREE.BufferGeometry(),
      new THREE.MeshStandardMaterial({ color: 0x181c22, roughness: 0.55 })
    );
    this.blackProbeLead.visible = false;
    this.scene.add(this.blackProbeLead);
  }

  private buildPinMarkers(): void {
    const pinGeo = new THREE.SphereGeometry(0.072, 12, 10);
    for (const p of CIRCUIT_PINS) {
      const roleColor =
        p.role === 'pwr12'
          ? 0xf97316
          : p.role === 'pwr5'
          ? 0xef4444
          : p.role === 'pwr3'
          ? 0xf59e0b
          : p.role === 'gnd'
          ? 0x38bdf8
          : p.role === 'i2c'
          ? 0x22c55e
          : p.role === 'analog'
          ? 0xa855f7
          : 0xfacc15;
      const mat = new THREE.MeshStandardMaterial({
        color: roleColor,
        emissive: new THREE.Color(roleColor),
        emissiveIntensity: 0.35,
        roughness: 0.25,
      });
      const m = new THREE.Mesh(pinGeo, mat);
      m.position.set(p.pos[0], p.pos[1], p.pos[2]);
      m.userData = { kind: 'pin', id: p.id, title: p.label, subtitle: `Rol: ${p.role.toUpperCase()}` };
      m.visible = false;
      this.scene.add(m);
      this.pinMeshes.set(p.id, m);
    }
  }

  private buildSparkParticles(): void {
    const count = 48;
    this.sparkPositions = new Float32Array(count * 3);
    this.sparkVelocities = new Float32Array(count * 3);
    this.sparkLife = new Float32Array(count);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.sparkPositions, 3));
    this.sparkPoints = new THREE.Points(
      geo,
      new THREE.PointsMaterial({
        color: 0xffd166,
        size: 0.16,
        transparent: true,
        opacity: 0.95,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    this.sparkPoints.visible = false;
    this.scene.add(this.sparkPoints);
  }

  /** Bezier Catenary eğrisi ile esnek 3D jumper kablo oluşturma */
  private createWireCurve(fromPos: [number, number, number], toPos: [number, number, number], arch: number): THREE.CubicBezierCurve3 {
    const p0 = new THREE.Vector3(fromPos[0], fromPos[1], fromPos[2]);
    const p3 = new THREE.Vector3(toPos[0], toPos[1], toPos[2]);
    const dist = p0.distanceTo(p3);
    const lift = Math.max(0.32, Math.min(2.1, arch + dist * 0.08));
    const maxY = Math.max(p0.y, p3.y);
    const p1 = new THREE.Vector3(
      THREE.MathUtils.lerp(p0.x, p3.x, 0.24),
      maxY + lift * 0.88,
      THREE.MathUtils.lerp(p0.z, p3.z, 0.24)
    );
    const p2 = new THREE.Vector3(
      THREE.MathUtils.lerp(p0.x, p3.x, 0.76),
      maxY + lift * 0.88,
      THREE.MathUtils.lerp(p0.z, p3.z, 0.76)
    );
    return new THREE.CubicBezierCurve3(p0, p1, p2, p3);
  }

  public rebuildAllWires(): void {
    // Eski kabloları bellekten temizle
    for (const entry of this.wireMeshes.values()) {
      entry.tube.geometry.dispose();
      (entry.tube.material as THREE.Material).dispose();
      entry.caps.forEach((c) => {
        c.geometry.dispose();
        (c.material as THREE.Material).dispose();
      });
      this.wireGroup.remove(entry.tube, ...entry.caps);
    }
    this.wireMeshes.clear();

    for (const w of this.engine.wires) {
      const pf = PIN_MAP[w.from];
      const pt = PIN_MAP[w.to];
      if (!pf || !pt) continue;

      const curve = this.createWireCurve(pf.pos, pt.pos, w.arch ?? 0.78);
      const radius = w.thick ? 0.032 : 0.022;
      const geo = new THREE.TubeGeometry(curve, 22, radius, 7, false);
      const colInfo = WIRE_COLORS[w.color] ?? WIRE_COLORS.yellow;
      const mat = new THREE.MeshStandardMaterial({
        color: colInfo.num,
        roughness: 0.42,
        metalness: 0.06,
      });
      const tube = new THREE.Mesh(geo, mat);
      tube.castShadow = !this.isSoftwareGl;
      tube.userData = {
        kind: 'wire',
        id: w.id,
        title: w.label ?? `${pf.label} → ${pt.label}`,
        subtitle: this.mode === 'wire' ? 'Sökmek için tıklayın' : `Renk: ${colInfo.label}`,
      };

      // İki uçta siyah Dupont plastik başlık
      const capGeo = new THREE.BoxGeometry(0.068, 0.14, 0.068);
      const capMat = new THREE.MeshStandardMaterial({ color: 0x111418, roughness: 0.5 });
      const capA = new THREE.Mesh(capGeo, capMat);
      capA.position.set(pf.pos[0], pf.pos[1] + 0.04, pf.pos[2]);
      const capB = new THREE.Mesh(capGeo.clone(), capMat.clone());
      capB.position.set(pt.pos[0], pt.pos[1] + 0.04, pt.pos[2]);

      this.wireGroup.add(tube, capA, capB);
      this.wireMeshes.set(w.id, { tube, caps: [capA, capB], def: w });
    }
  }

  public setMode(mode: InteractionMode): void {
    this.mode = mode;
    const showPins = mode === 'wire' || mode === 'multimeter';
    for (const m of this.pinMeshes.values()) {
      m.visible = showPins;
    }
    this.clearPreviewWire();
    this.activeWireStartPin = null;
    this.updateMultimeterProbesVisual();
  }

  public setActiveWireColor(color: WireColorKey): void {
    this.activeWireColor = color;
  }

  public setWireStartPin(pinId: string | null): void {
    this.activeWireStartPin = pinId;
    if (!pinId) this.clearPreviewWire();
  }

  public setActiveProbeTarget(target: 'red' | 'black'): void {
    this.activeProbeTarget = target;
  }

  public setXrayMode(enabled: boolean): void {
    this.xrayMode = enabled;
    this.breadboardShellMat.transparent = enabled;
    this.breadboardShellMat.opacity = enabled ? 0.34 : 1.0;
    this.breadboardShellMat.depthWrite = !enabled;
    this.breadboardShellMat.needsUpdate = true;
    this.copperTracesGroup.visible = enabled;
  }

  public setBoardType(type: 'mega' | 'uno'): void {
    if (this.boardType === type) return;
    this.boardType = type;
    const oldMap = this.arduinoPcbMat.map;
    this.arduinoPcbMat.map = createArduinoPcbTexture(type, this.maxAniso);
    this.arduinoPcbMat.needsUpdate = true;
    oldMap?.dispose();
    // Uno hafifçe daha kompakt ölçekli
    this.arduinoBoardGroup.scale.x = type === 'uno' ? 0.88 : 1.0;
  }

  public focusCamera(preset: CameraPresetKey): void {
    const p = CAMERA_PRESETS[preset];
    if (!p) return;
    this.camGoalPos = new THREE.Vector3(...p.pos);
    this.camGoalTarget = new THREE.Vector3(...p.target);
  }

  public updateMultimeterProbesVisual(): void {
    const show = this.mode === 'multimeter';
    this.redProbeGroup.visible = show;
    this.blackProbeGroup.visible = show;
    this.redProbeLead.visible = show;
    this.blackProbeLead.visible = show;

    // Kadran açısı
    const modeAngle =
      this.engine.multimeterMode === 'DCV'
        ? -0.55
        : this.engine.multimeterMode === 'mA'
        ? 0.0
        : 0.65;
    this.dmmDialGroup.rotation.y = modeAngle;

    if (!show) return;

    const rp = PIN_MAP[this.engine.redProbePin];
    const bp = PIN_MAP[this.engine.blackProbePin];
    if (rp) {
      this.redProbeGroup.position.set(rp.pos[0], rp.pos[1] + 0.02, rp.pos[2]);
      const c = new THREE.CubicBezierCurve3(
        new THREE.Vector3(-7.42, 0.56, 2.2),
        new THREE.Vector3(-6.4, 2.4, 3.2),
        new THREE.Vector3(rp.pos[0] - 0.6, rp.pos[1] + 2.2, rp.pos[2] + 0.6),
        new THREE.Vector3(rp.pos[0] - 0.25, rp.pos[1] + 1.08, rp.pos[2])
      );
      this.redProbeLead.geometry.dispose();
      this.redProbeLead.geometry = new THREE.TubeGeometry(c, 22, 0.024, 6, false);
    }
    if (bp) {
      this.blackProbeGroup.position.set(bp.pos[0], bp.pos[1] + 0.02, bp.pos[2]);
      const c = new THREE.CubicBezierCurve3(
        new THREE.Vector3(-8.08, 0.56, 2.46),
        new THREE.Vector3(-7.0, 2.2, 3.6),
        new THREE.Vector3(bp.pos[0] + 0.6, bp.pos[1] + 2.1, bp.pos[2] + 0.8),
        new THREE.Vector3(bp.pos[0] + 0.25, bp.pos[1] + 1.08, bp.pos[2])
      );
      this.blackProbeLead.geometry.dispose();
      this.blackProbeLead.geometry = new THREE.TubeGeometry(c, 22, 0.024, 6, false);
    }
  }

  private clearPreviewWire(): void {
    if (this.previewWireMesh) {
      this.previewWireMesh.geometry.dispose();
      (this.previewWireMesh.material as THREE.Material).dispose();
      this.scene.remove(this.previewWireMesh);
      this.previewWireMesh = null;
    }
  }

  private updatePreviewWire(toPoint: THREE.Vector3): void {
    if (!this.activeWireStartPin) return;
    const fromPin = PIN_MAP[this.activeWireStartPin];
    if (!fromPin) return;
    const curve = this.createWireCurve(fromPin.pos, [toPoint.x, toPoint.y, toPoint.z], 0.82);
    const geo = new THREE.TubeGeometry(curve, 18, 0.024, 6, false);
    if (!this.previewWireMesh) {
      const mat = new THREE.MeshStandardMaterial({
        color: WIRE_COLORS[this.activeWireColor].num,
        transparent: true,
        opacity: 0.72,
        roughness: 0.35,
      });
      this.previewWireMesh = new THREE.Mesh(geo, mat);
      this.scene.add(this.previewWireMesh);
    } else {
      this.previewWireMesh.geometry.dispose();
      this.previewWireMesh.geometry = geo;
      (this.previewWireMesh.material as THREE.MeshStandardMaterial).color.setHex(
        WIRE_COLORS[this.activeWireColor].num
      );
    }
  }

  private updateSceneVisuals(s: CircuitState, dt: number, elapsed: number): void {
    // 1. Arduino LED'leri ve regülatör ısınması
    const pwrOk = !s.shortCircuit && !s.fuseTripped;
    this.ledOnMat.emissiveIntensity = pwrOk ? 2.1 : 0;
    this.ledLMat.emissiveIntensity = s.ledLOn ? 2.2 : 0;
    this.ledTxMat.emissiveIntensity = s.txBlink * 2.5;
    this.ledRxMat.emissiveIntensity = s.rxBlink * 2.5;

    const heatFactor = THREE.MathUtils.clamp((s.regulatorTemp - 42) / 85, 0, 1);
    this.regulatorMat.emissive.setRGB(1.0, 0.22 * (1 - heatFactor * 0.5), 0.02);
    this.regulatorMat.emissiveIntensity = heatFactor * 3.2;

    // 2. Röle LED'leri
    this.relayPwrLedMat.emissiveIntensity = s.connected.relayLogic ? 1.8 : 0;
    const rStates = [
      s.relayCmd.pump,
      s.relayCmd.fan,
      s.relayCmd.growLight,
      s.relayCmd.heaterMist,
    ];
    for (let i = 0; i < 4; i++) {
      this.relayLedMats[i].emissiveIntensity = rStates[i] ? 2.4 : 0;
    }

    // 3. MQ-135 iç ısıtıcı bobin
    this.mqHeaterMat.emissiveIntensity = s.connected.mq135
      ? 0.95 + Math.sin(elapsed * 5) * 0.1
      : 0;

    // 4. RGB LED & Buzzer
    const [rr, rg, rb] = s.rgbColor;
    this.rgbDomeMat.color.setRGB(
      Math.max(0.15, rr / 255),
      Math.max(0.15, rg / 255),
      Math.max(0.15, rb / 255)
    );
    this.rgbDomeMat.emissive.setRGB(rr / 255, rg / 255, rb / 255);
    this.rgbDomeMat.emissiveIntensity = s.connected.rgb ? 1.7 : 0;
    this.rgbLight.color.setRGB(rr / 255, rg / 255, rb / 255);
    this.rgbLight.intensity = s.connected.rgb ? 0.65 : 0;
    this.buzzerRingMat.emissiveIntensity = s.buzzerOn ? 2.5 : 0;

    // 5. Canlı 20x4 I2C LCD ve Multimetre ekranı
    this.lcdCanvas.update(s.lcdLines, s.connected.lcdPower);
    this.lcdScreenMat.emissiveIntensity = s.connected.lcdPower ? 0.95 : 0;
    this.dmmCanvas.update(s.multimeter.displayText, s.multimeter.unit, s.multimeter.mode);

    // 6. Toprak rengi ıslaklığa göre dinamik koyulaşır
    const wetT = THREE.MathUtils.clamp(s.actualSoilMoisture / 100, 0, 1);
    _soilColor.copy(_dryColor).lerp(_wetColor, wetT);
    this.soilMat.color.copy(_soilColor);
    this.soilMat.roughness = THREE.MathUtils.lerp(0.96, 0.56, wetT);

    // 7. 12V Egzos Fanı fiziksel ataletli dönüş
    const targetVel = s.actuators.fanRunning ? 21.0 : 0;
    this.fanAngularVel = THREE.MathUtils.damp(this.fanAngularVel, targetVel, 2.2, dt);
    this.fanBladesGroup.rotation.z -= this.fanAngularVel * dt;

    // 8. Grow Light mor-pembe tam spektrum aydınlatma
    const growTarget = s.actuators.growLightOn ? 2.6 : 0.0;
    this.growLedMat.emissiveIntensity = THREE.MathUtils.damp(
      this.growLedMat.emissiveIntensity,
      growTarget,
      6.0,
      dt
    );
    this.growLight.intensity = THREE.MathUtils.damp(
      this.growLight.intensity,
      s.actuators.growLightOn ? 4.4 : 0,
      6.0,
      dt
    );

    // 9. Seramik PTC Isıtıcı kızarması
    this.heaterCoilMat.emissiveIntensity = THREE.MathUtils.damp(
      this.heaterCoilMat.emissiveIntensity,
      s.actuators.heaterOn ? 2.6 : 0,
      2.5,
      dt
    );

    // 10. Ortam güneş ışığına göre atölye ana ışığı hafif tepki verir (Gece/Gündüz)
    const sunNorm = THREE.MathUtils.clamp(this.engine.env.sunlightLux / 14000, 0, 1);
    this.keyLight.intensity = THREE.MathUtils.lerp(0.95, 2.45, sunNorm);
    this.sunHemi.intensity = THREE.MathUtils.lerp(0.42, 0.85, sunNorm);

    // 11. Silikon hortum içi akan su damlacıkları
    for (let i = 0; i < this.waterDroplets.length; i++) {
      const d = this.waterDroplets[i];
      if (s.actuators.pumpRunning) {
        d.visible = true;
        this.waterDropletPhase[i] = (this.waterDropletPhase[i] + dt * 0.62) % 1;
        this.hoseCurve.getPointAt(this.waterDropletPhase[i], _vA);
        d.position.copy(_vA);
      } else {
        d.visible = false;
      }
    }

    // 12. Ultrasonik sis partikülleri
    const mistMat = this.mistPoints.material as THREE.PointsMaterial;
    mistMat.opacity = THREE.MathUtils.damp(mistMat.opacity, s.actuators.mistOn ? 0.42 : 0, 2.0, dt);
    if (mistMat.opacity > 0.01) {
      const count = this.mistSeeds.length;
      for (let i = 0; i < count; i++) {
        const life = (elapsed * 0.55 + this.mistSeeds[i]) % 1;
        const ang = this.mistSeeds[i] * Math.PI * 12 + elapsed * 0.8;
        const spread = 0.08 + life * 0.72;
        this.mistPositions[i * 3] = Math.cos(ang) * spread;
        this.mistPositions[i * 3 + 1] = life * 1.45;
        this.mistPositions[i * 3 + 2] = Math.sin(ang) * spread;
      }
      this.mistPoints.geometry.attributes.position.needsUpdate = true;
    }

    // 13. Kısa devre kıvılcım partikülleri
    if (s.shortCircuit) {
      this.sparkPoints.visible = true;
      this.sparkLight.intensity = 1.5 + Math.random() * 4.2;
      const count = this.sparkLife.length;
      for (let i = 0; i < count; i++) {
        this.sparkLife[i] -= dt * 2.6;
        if (this.sparkLife[i] <= 0) {
          this.sparkLife[i] = 0.35 + Math.random() * 0.65;
          const originX = i % 2 === 0 ? -5.45 : 0.2;
          const originZ = i % 2 === 0 ? 2.65 : 2.86;
          this.sparkPositions[i * 3] = originX;
          this.sparkPositions[i * 3 + 1] = 0.36;
          this.sparkPositions[i * 3 + 2] = originZ;
          this.sparkVelocities[i * 3] = (Math.random() - 0.5) * 3.4;
          this.sparkVelocities[i * 3 + 1] = 1.4 + Math.random() * 2.8;
          this.sparkVelocities[i * 3 + 2] = (Math.random() - 0.5) * 3.4;
        } else {
          this.sparkVelocities[i * 3 + 1] -= 9.5 * dt;
          this.sparkPositions[i * 3] += this.sparkVelocities[i * 3] * dt;
          this.sparkPositions[i * 3 + 1] = Math.max(
            0.05,
            this.sparkPositions[i * 3 + 1] + this.sparkVelocities[i * 3 + 1] * dt
          );
          this.sparkPositions[i * 3 + 2] += this.sparkVelocities[i * 3 + 2] * dt;
        }
      }
      this.sparkPoints.geometry.attributes.position.needsUpdate = true;
    } else {
      this.sparkPoints.visible = false;
      this.sparkLight.intensity = 0;
    }

    // 14. Seçili pin/prob ölçek vurgusu
    if (this.mode === 'wire' || this.mode === 'multimeter') {
      for (const [id, mesh] of this.pinMeshes) {
        const isStart = id === this.activeWireStartPin;
        const isProbe =
          this.mode === 'multimeter' &&
          (id === this.engine.redProbePin || id === this.engine.blackProbePin);
        const isHover = id === this.hoveredPinId;
        const sc = isStart || isProbe ? 1.55 : isHover ? 1.42 : 1.0;
        mesh.scale.setScalar(sc);
      }
    }
  }

  private bindEvents(): void {
    const dom = this.renderer.domElement;
    window.addEventListener('resize', this.handleResize);
    dom.addEventListener('pointerdown', this.handlePointerDown);
    dom.addEventListener('pointermove', this.handlePointerMove);
    dom.addEventListener('pointerup', this.handlePointerUp);
    dom.addEventListener('webglcontextlost', this.handleContextLost);
    dom.addEventListener('webglcontextrestored', this.handleContextRestored);
  }

  private handleContextLost = (e: Event): void => {
    e.preventDefault();
    this.callbacks.onContextLost(true);
  };

  private handleContextRestored = (): void => {
    this.callbacks.onContextLost(false);
  };

  private handleResize = (): void => {
    if (this.disposed) return;
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  };

  private updateMouseNdc(e: PointerEvent): void {
    const rect = this.renderer.domElement.getBoundingClientRect();
    _mouse.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    _mouse.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
  }

  private handlePointerDown = (e: PointerEvent): void => {
    this.pointerDownPos = { x: e.clientX, y: e.clientY };
  };

  private handlePointerMove = (e: PointerEvent): void => {
    const now = performance.now();
    if (now - this.lastRaycastTime < 45) return;
    this.lastRaycastTime = now;

    this.updateMouseNdc(e);
    this.raycaster.setFromCamera(_mouse, this.camera);

    // Kablo çekme önizleme eğrisi
    if (this.mode === 'wire' && this.activeWireStartPin) {
      const plane = new THREE.Plane(_vB.set(0, 1, 0), -0.45);
      if (this.raycaster.ray.intersectPlane(plane, _vC)) {
        this.updatePreviewWire(_vC);
      }
    }

    // Önceki vurguları temizle
    if (this.hoveredWireId) {
      const old = this.wireMeshes.get(this.hoveredWireId);
      if (old) (old.tube.material as THREE.MeshStandardMaterial).emissive.setHex(0x000000);
      this.hoveredWireId = null;
    }
    this.hoveredPinId = null;

    const dom = this.renderer.domElement;

    if (this.mode === 'wire' || this.mode === 'multimeter') {
      const pinHits = this.raycaster.intersectObjects(Array.from(this.pinMeshes.values()), false);
      if (pinHits.length > 0) {
        const hit = pinHits[0].object;
        const pid = hit.userData.id as string;
        this.hoveredPinId = pid;
        const v = this.engine.state.nodeVoltages[pid] ?? 0;
        dom.style.cursor = 'crosshair';
        const sub =
          this.mode === 'multimeter'
            ? `${this.activeProbeTarget === 'red' ? 'Kırmızı (+)' : 'Siyah (-)'} probu koy · ${v.toFixed(2)} V`
            : this.activeWireStartPin
            ? 'Kabloyu buraya bağlamak için tıklayın'
            : `Kablo başlatmak için tıklayın · ${v.toFixed(2)} V`;
        this.callbacks.onHoverChange({
          kind: 'pin',
          id: pid,
          title: hit.userData.title,
          subtitle: sub,
          x: e.clientX,
          y: e.clientY,
        });
        return;
      }

      if (this.mode === 'wire') {
        const wireTubes = Array.from(this.wireMeshes.values()).map((w) => w.tube);
        const wHits = this.raycaster.intersectObjects(wireTubes, false);
        if (wHits.length > 0) {
          const hit = wHits[0].object as THREE.Mesh;
          this.hoveredWireId = hit.userData.id as string;
          (hit.material as THREE.MeshStandardMaterial).emissive.setHex(0x442200);
          dom.style.cursor = 'pointer';
          this.callbacks.onHoverChange({
            kind: 'wire',
            id: hit.userData.id,
            title: hit.userData.title,
            subtitle: 'Kabloyu sökmek için tıklayın',
            x: e.clientX,
            y: e.clientY,
          });
          return;
        }
      }
    }

    // İnceleme modu: bileşenler ve Arduino reset butonu
    if (this.resetButtonMesh) {
      const rHits = this.raycaster.intersectObject(this.resetButtonMesh, false);
      if (rHits.length > 0) {
        dom.style.cursor = 'pointer';
        this.callbacks.onHoverChange({
          kind: 'component',
          id: 'reset',
          title: 'Arduino RESET Butonu',
          subtitle: 'Polyfuse sigortasını & kartı sıfırlar',
          x: e.clientX,
          y: e.clientY,
        });
        return;
      }
    }

    const cHits = this.raycaster.intersectObjects(this.componentProxies, false);
    if (cHits.length > 0) {
      const hit = cHits[0].object;
      dom.style.cursor = 'pointer';
      this.callbacks.onHoverChange({
        kind: 'component',
        id: hit.userData.id,
        title: hit.userData.title,
        subtitle: hit.userData.subtitle,
        x: e.clientX,
        y: e.clientY,
      });
      return;
    }

    dom.style.cursor = 'grab';
    this.callbacks.onHoverChange(null);
  };

  private handlePointerUp = (e: PointerEvent): void => {
    const moved = Math.hypot(
      e.clientX - this.pointerDownPos.x,
      e.clientY - this.pointerDownPos.y
    );
    if (moved > 6) return; // Kamera sürüklemesi, tıklama değil

    this.updateMouseNdc(e);
    this.raycaster.setFromCamera(_mouse, this.camera);

    // Reset butonu her modda çalışır
    if (this.resetButtonMesh) {
      const rHits = this.raycaster.intersectObject(this.resetButtonMesh, false);
      if (rHits.length > 0) {
        this.callbacks.onResetButtonClicked();
        return;
      }
    }

    if (this.mode === 'wire' || this.mode === 'multimeter') {
      const pinHits = this.raycaster.intersectObjects(Array.from(this.pinMeshes.values()), false);
      if (pinHits.length > 0) {
        this.callbacks.onPinClicked(pinHits[0].object.userData.id as string);
        return;
      }
      if (this.mode === 'wire') {
        const wireTubes = Array.from(this.wireMeshes.values()).map((w) => w.tube);
        const wHits = this.raycaster.intersectObjects(wireTubes, false);
        if (wHits.length > 0) {
          this.callbacks.onWireClicked(wHits[0].object.userData.id as string);
          return;
        }
      }
      return;
    }

    const cHits = this.raycaster.intersectObjects(this.componentProxies, false);
    if (cHits.length > 0) {
      this.callbacks.onSelectComponent(cHits[0].object.userData.id as string);
    }
  };

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private startLoop(): void {
    const startMs = performance.now();
    const tick = () => {
      if (this.disposed) return;
      const now = performance.now();
      const dt = Math.min((now - this.lastTime) / 1000, 0.1);
      this.lastTime = now;
      const elapsed = (now - startMs) / 1000;

      // Kamera yumuşak damping geçişi
      if (this.camGoalPos && this.camGoalTarget) {
        this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, this.camGoalPos.x, 5.5, dt);
        this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, this.camGoalPos.y, 5.5, dt);
        this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, this.camGoalPos.z, 5.5, dt);
        this.controls.target.x = THREE.MathUtils.damp(this.controls.target.x, this.camGoalTarget.x, 5.5, dt);
        this.controls.target.y = THREE.MathUtils.damp(this.controls.target.y, this.camGoalTarget.y, 5.5, dt);
        this.controls.target.z = THREE.MathUtils.damp(this.controls.target.z, this.camGoalTarget.z, 5.5, dt);
        _vD.subVectors(this.camera.position, this.camGoalPos);
        if (_vD.lengthSq() < 0.002) {
          this.camGoalPos = null;
          this.camGoalTarget = null;
        }
      }

      const simState = this.paused ? this.engine.state : this.engine.step(dt);
      this.updateSceneVisuals(simState, dt, elapsed);

      this.controls.update();
      this.renderer.render(this.scene, this.camera);

      this.snapshotAccum += dt;
      if (this.snapshotAccum >= 0.18) {
        this.snapshotAccum = 0;
        this.callbacks.onStateSnapshot({ ...simState });
      }

      if (this.isSoftwareGl) {
        this.afterDraw(tick);
      } else {
        this.frameId = requestAnimationFrame(tick);
      }
    };

    tick();
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);

    const dom = this.renderer.domElement;
    window.removeEventListener('resize', this.handleResize);
    dom.removeEventListener('pointerdown', this.handlePointerDown);
    dom.removeEventListener('pointermove', this.handlePointerMove);
    dom.removeEventListener('pointerup', this.handlePointerUp);
    dom.removeEventListener('webglcontextlost', this.handleContextLost);
    dom.removeEventListener('webglcontextrestored', this.handleContextRestored);

    this.controls.dispose();
    this.scene.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const mesh = obj as THREE.Mesh;
        mesh.geometry?.dispose();
        if (Array.isArray(mesh.material)) {
          mesh.material.forEach((m) => m.dispose());
        } else {
          mesh.material?.dispose();
        }
      }
    });
    this.renderer.dispose();
    if (dom.parentElement) dom.parentElement.removeChild(dom);
  }
}
