import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  buildAuroraMaterial,
  createBellArch,
  createCozyCabin,
  createDistantVillageCottages,
  createGiantChristmasTree,
  createGiftBoxes,
  createHeroCardGiftBox,
  createPineForest,
  createSantaAndSleigh,
  createSnowGlobe,
  groundHeightAt,
  type BellRig,
  type GiftRig,
  type HeroCardGiftRig,
  type InteractiveHandle,
  type OrnamentRig,
  type ReindeerRig,
  type SmokePuff,
} from './models';
import {
  createBarkTexture,
  createContactShadowTexture,
  createSnowflakeSpriteTexture,
  createSnowSparkleBumpTexture,
  createSoftGlowSpriteTexture,
  createStoneTexture,
  createWarmPoolTexture,
  createWindowGlowTexture,
  createWoodLogTexture,
} from './proceduralTextures';

export type CameraPreset = 'overview' | 'tree' | 'globe' | 'sky';

export interface SceneInteractionEvent {
  kind: InteractiveHandle['kind'];
  index: number;
  label: string;
}

const CAMERA_PRESETS: Record<
  CameraPreset,
  { pos: THREE.Vector3; target: THREE.Vector3 }
> = {
  overview: {
    pos: new THREE.Vector3(0.2, 4.9, 18.6),
    target: new THREE.Vector3(-0.1, 3.4, -1.2),
  },
  tree: {
    pos: new THREE.Vector3(0.35, 3.6, 13.8),
    target: new THREE.Vector3(0, 3.5, -0.8),
  },
  globe: {
    pos: new THREE.Vector3(4.9, 2.9, 7.6),
    target: new THREE.Vector3(5.4, 2.0, 3.1),
  },
  sky: {
    pos: new THREE.Vector3(-1.2, 4.6, 17.5),
    target: new THREE.Vector3(0.5, 9.2, -14.0),
  },
};

interface ParticleBurst {
  points: THREE.Points;
  velocities: Float32Array;
  age: number;
  life: number;
}

// Reusable scratch math to prevent GC pauses inside the render loop
const _vec3 = new THREE.Vector3();
const _targetColor = new THREE.Color();
const _santaLook = new THREE.Vector3();
const _santaCam = new THREE.Vector3();

function detectSoftwareWebGL(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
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

export class WonderlandEngine {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private isSoftwareGl: boolean;
  private startTimeMs = 0;
  private lastFrameMs = 0;
  private rafId = 0;
  private timeoutId = 0;
  private disposed = false;

  private pointerNdc = new THREE.Vector2(0, 0);
  private smoothPointer = new THREE.Vector2(0, 0);
  private raycaster = new THREE.Raycaster();
  private lastHoverRaycast = 0;

  private desiredPos = CAMERA_PRESETS.overview.pos.clone();
  private desiredTarget = CAMERA_PRESETS.overview.target.clone();
  private currentTarget = CAMERA_PRESETS.overview.target.clone();

  private interactables: InteractiveHandle[] = [];
  private giftRigs: GiftRig[] = [];
  private heroCardGiftRig!: HeroCardGiftRig;
  private ornamentRigs: OrnamentRig[] = [];
  private bellRigs: BellRig[] = [];
  private fairyLightGroups: {
    mesh: THREE.InstancedMesh;
    colors: THREE.Color[];
    basePhases: number[];
  }[] = [];
  private smokePuffs: SmokePuff[] = [];
  private activePreset: CameraPreset = 'overview';
  private reindeerRigs: ReindeerRig[] = [];
  private santaGroup!: THREE.Group;
  private santaWavingArm!: THREE.Group;
  private santaHead!: THREE.Group;
  private santaHatTip!: THREE.Group;
  private rudolphHalo: THREE.Sprite | null = null;
  private santaTrailPoints!: THREE.Points;
  private santaTrailPositions!: Float32Array;
  private santaTrailCursor = 0;

  private auroraMat!: THREE.ShaderMaterial;
  private snowfall!: THREE.Points;
  private snowSpeeds!: Float32Array;
  private globeSnow!: THREE.Points;
  private globeSwirlTimer = 0;
  private starBurstMeshes: THREE.Mesh[] = [];
  private bursts: ParticleBurst[] = [];
  private glowSpriteTex!: THREE.CanvasTexture;

  private onInteract: (evt: SceneInteractionEvent) => void;
  private onContextLost?: () => void;
  private onReady?: () => void;

  private boundResize: () => void;
  private boundPointerMove: (e: PointerEvent) => void;
  private boundClick: (e: MouseEvent) => void;
  private boundContextLost: (e: Event) => void;

  constructor(
    container: HTMLElement,
    options: {
      onInteract: (evt: SceneInteractionEvent) => void;
      onContextLost?: () => void;
      onReady?: () => void;
    }
  ) {
    this.container = container;
    this.onInteract = options.onInteract;
    this.onContextLost = options.onContextLost;
    this.onReady = options.onReady;
    this.isSoftwareGl = detectSoftwareWebGL();

    const width = Math.max(container.clientWidth, window.innerWidth, 1);
    const height = Math.max(container.clientHeight, window.innerHeight, 1);

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2)
    );
    this.renderer.setSize(width, height);
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x050c1d);
    this.scene.fog = new THREE.FogExp2(0x061026, 0.017);

    // Studio PMREM reflections for metallic gold ornaments, brass bells & glass globe
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    this.camera = new THREE.PerspectiveCamera(44, width / height, 0.1, 220);
    this.camera.position.copy(CAMERA_PRESETS.overview.pos);
    this.camera.lookAt(CAMERA_PRESETS.overview.target);

    this.buildLighting();
    this.buildSkyAndMountains();
    this.buildTerrainAndModels();
    this.buildSnowAndTrails();

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.boundResize = () => this.handleResize();
    this.boundPointerMove = (e) => this.handlePointerMove(e);
    this.boundClick = (e) => this.handleClick(e);
    this.boundContextLost = (e) => {
      e.preventDefault();
      this.onContextLost?.();
    };

    window.addEventListener('resize', this.boundResize);
    this.renderer.domElement.addEventListener('pointermove', this.boundPointerMove);
    this.renderer.domElement.addEventListener('click', this.boundClick);
    this.renderer.domElement.addEventListener('webglcontextlost', this.boundContextLost);

    this.onReady?.();
    this.startTimeMs = performance.now();
    this.lastFrameMs = this.startTimeMs;
    this.tick();
  }

  private buildLighting(): void {
    // Cool midnight blue sky / subtle icy snow ground bounce
    const hemi = new THREE.HemisphereLight(0x88b8ef, 0x16243d, 0.85);
    this.scene.add(hemi);

    // Warm golden moonlight-meets-village key light
    const keyLight = new THREE.DirectionalLight(0xffe6b8, 1.85);
    keyLight.position.set(12, 22, 14);
    keyLight.castShadow = !this.isSoftwareGl;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.near = 2;
    keyLight.shadow.camera.far = 52;
    keyLight.shadow.camera.left = -16;
    keyLight.shadow.camera.right = 16;
    keyLight.shadow.camera.top = 16;
    keyLight.shadow.camera.bottom = -16;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    this.scene.add(keyLight);

    // Cool aurora rim light from behind
    const rimLight = new THREE.DirectionalLight(0x5ec9b8, 0.9);
    rimLight.position.set(-14, 12, -18);
    this.scene.add(rimLight);

    // Warm point lights: gentle golden tree aura, cabin porch, snow globe highlight (capped <= 4)
    const treeGlow = new THREE.PointLight(0xffcb6b, 6.5, 16, 1.8);
    treeGlow.position.set(0, 5.0, 2.8);
    this.scene.add(treeGlow);

    const cabinGlow = new THREE.PointLight(0xffb154, 9.5, 14, 1.7);
    cabinGlow.position.set(-5.8, 2.3, -2.5);
    this.scene.add(cabinGlow);

    const globeGlow = new THREE.PointLight(0x9bd7ff, 6.5, 10, 1.7);
    globeGlow.position.set(5.4, 3.0, 4.2);
    this.scene.add(globeGlow);
  }

  private buildSkyAndMountains(): void {
    // Deep twilight gradient dome
    const skyGeo = new THREE.SphereGeometry(120, 24, 18);
    const skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {},
      vertexShader: `
        varying vec3 vWorldPos;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        varying vec3 vWorldPos;
        void main() {
          float h = normalize(vWorldPos).y;
          vec3 horizon = vec3(0.055, 0.125, 0.255);
          vec3 zenith = vec3(0.015, 0.032, 0.088);
          vec3 col = mix(horizon, zenith, smoothstep(-0.08, 0.65, h));
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });
    this.scene.add(new THREE.Mesh(skyGeo, skyMat));

    // Animated Aurora Borealis ribbons
    this.auroraMat = buildAuroraMaterial();
    const aurora1 = new THREE.Mesh(new THREE.PlaneGeometry(68, 18, 40, 6), this.auroraMat);
    aurora1.position.set(-6, 17.5, -34);
    aurora1.rotation.y = 0.14;
    this.scene.add(aurora1);

    const aurora2 = new THREE.Mesh(new THREE.PlaneGeometry(54, 14, 32, 4), this.auroraMat);
    aurora2.position.set(14, 14.5, -40);
    aurora2.rotation.y = -0.22;
    this.scene.add(aurora2);

    // Luminous full moon + halo (unaffected by horizon fog)
    const moon = new THREE.Mesh(
      new THREE.SphereGeometry(3.0, 24, 24),
      new THREE.MeshBasicMaterial({ color: 0xfef0ca, fog: false })
    );
    moon.position.set(16, 17.5, -46);
    this.scene.add(moon);

    this.glowSpriteTex = createSoftGlowSpriteTexture();
    const moonHalo = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: this.glowSpriteTex,
        color: 0xcbe6ff,
        transparent: true,
        opacity: 0.62,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        fog: false,
      })
    );
    moonHalo.position.copy(moon.position);
    moonHalo.scale.set(20, 20, 1);
    this.scene.add(moonHalo);

    // Distant snowy mountain silhouette ring
    const mtnMat = new THREE.MeshStandardMaterial({
      color: 0x162b4f,
      roughness: 0.92,
      flatShading: true,
    });
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      const dist = 46 + (i % 3) * 8;
      const h = 11 + (i % 4) * 4.5;
      const r = 12 + (i % 3) * 3.5;
      const peak = new THREE.Mesh(new THREE.ConeGeometry(r, h, 7), mtnMat);
      peak.position.set(Math.cos(a) * dist, h * 0.35, Math.sin(a) * dist);
      peak.rotation.y = i * 0.9;
      this.scene.add(peak);
    }

    // Starfield
    const starCount = 520;
    const starPos = new Float32Array(starCount * 3);
    for (let i = 0; i < starCount; i++) {
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(0.18 + Math.random() * 0.8);
      const r = 68 + Math.random() * 22;
      starPos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      starPos[i * 3 + 1] = r * Math.cos(phi);
      starPos[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
    const stars = new THREE.Points(
      starGeo,
      new THREE.PointsMaterial({
        map: this.glowSpriteTex,
        color: 0xf0f7ff,
        size: 1.05,
        transparent: true,
        opacity: 0.95,
        depthWrite: false,
        fog: false,
      })
    );
    this.scene.add(stars);

    // Clickable hero 5-pointed 3D wishing stars floating softly in the sky
    const heroStarCoords = [
      new THREE.Vector3(-9.2, 11.4, -13),
      new THREE.Vector3(8.6, 11.2, -12),
      new THREE.Vector3(-3.6, 13.0, -16),
      new THREE.Vector3(12.2, 9.5, -15),
    ];
    const wStarShape = new THREE.Shape();
    for (let i = 0; i < 10; i++) {
      const r = i % 2 === 0 ? 0.52 : 0.21;
      const a = (i * Math.PI) / 5 - Math.PI / 2;
      const x = Math.cos(a) * r;
      const y = Math.sin(a) * r;
      if (i === 0) wStarShape.moveTo(x, y);
      else wStarShape.lineTo(x, y);
    }
    wStarShape.closePath();
    const heroStarGeo = new THREE.ExtrudeGeometry(wStarShape, {
      depth: 0.08,
      bevelEnabled: true,
      bevelThickness: 0.03,
      bevelSize: 0.025,
      bevelSegments: 1,
    });
    heroStarGeo.center();
    const heroStarMat = new THREE.MeshBasicMaterial({ color: 0xffefad, fog: false });
    heroStarCoords.forEach((coord, idx) => {
      const star = new THREE.Mesh(heroStarGeo, heroStarMat);
      star.position.copy(coord);
      star.rotation.z = Math.PI;
      this.scene.add(star);
      this.starBurstMeshes.push(star);

      const halo = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: this.glowSpriteTex,
          color: 0xffe28a,
          transparent: true,
          opacity: 0.68,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          fog: false,
        })
      );
      halo.scale.set(2.8, 2.8, 1);
      star.add(halo);

      const hit = new THREE.Mesh(
        new THREE.SphereGeometry(0.95, 8, 8),
        new THREE.MeshBasicMaterial({ visible: false })
      );
      star.add(hit);
      this.interactables.push({
        hitMesh: hit,
        kind: 'star',
        index: idx + 1,
        label: 'Wishing Star',
      });
    });
  }

  private buildTerrainAndModels(): void {
    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    const snowBump = createSnowSparkleBumpTexture();
    const woodTex = createWoodLogTexture(maxAniso);
    const windowTex = createWindowGlowTexture(maxAniso);
    const shadowTex = createContactShadowTexture();
    const stoneTex = createStoneTexture(maxAniso);
    const barkTex = createBarkTexture(maxAniso);
    const warmPoolTex = createWarmPoolTexture();

    // Extended undulating snowy ground plane
    const groundGeo = new THREE.PlaneGeometry(130, 130, 56, 56);
    groundGeo.rotateX(-Math.PI / 2);
    const pos = groundGeo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      pos.setY(i, groundHeightAt(x, z));
    }
    groundGeo.computeVertexNormals();
    const groundMat = new THREE.MeshStandardMaterial({
      color: 0xaac4e3,
      roughness: 0.82,
      metalness: 0.04,
      bumpMap: snowBump,
      bumpScale: 0.16,
    });
    const ground = new THREE.Mesh(groundGeo, groundMat);
    ground.receiveShadow = true;
    this.scene.add(ground);

    // Contact shadow disc under central tree
    const treeShadow = new THREE.Mesh(
      new THREE.CircleGeometry(4.8, 32),
      new THREE.MeshBasicMaterial({
        map: shadowTex,
        transparent: true,
        opacity: 0.56,
        depthWrite: false,
      })
    );
    treeShadow.rotation.x = -Math.PI / 2;
    treeShadow.position.set(0, groundHeightAt(0, -1.5) + 0.025, -1.5);
    this.scene.add(treeShadow);

    const castShadows = !this.isSoftwareGl;

    // Giant realistic fluted Christmas tree
    this.scene.add(
      createGiantChristmasTree(
        castShadows,
        this.interactables,
        this.ornamentRigs,
        this.fairyLightGroups,
        barkTex,
        this.glowSpriteTex
      )
    );

    // Special Hero Royal Gift Box front-and-center under tree that opens the greeting card!
    this.heroCardGiftRig = createHeroCardGiftBox(
      castShadows,
      this.interactables,
      this.glowSpriteTex
    );
    this.scene.add(this.heroCardGiftRig.group);

    // 5 surrounding interactive gift boxes
    this.scene.add(createGiftBoxes(castShadows, this.interactables, this.giftRigs));

    // Interactive crystal snow globe
    const globe = createSnowGlobe(this.isSoftwareGl, this.interactables);
    this.globeSnow = globe.innerSnow;
    this.scene.add(globe.group);

    // Interactive Christmas bells arch on stone plinths
    this.scene.add(createBellArch(this.interactables, this.bellRigs, stoneTex));

    // Detailed cozy smoking log cabin with porch, icicles & stone chimney
    const cabin = createCozyCabin(
      woodTex,
      windowTex,
      castShadows,
      stoneTex,
      this.glowSpriteTex,
      warmPoolTex
    );
    this.scene.add(cabin.group);

    // Soft feathered rising chimney smoke wisps
    for (let i = 0; i < 8; i++) {
      const mat = new THREE.SpriteMaterial({
        map: this.glowSpriteTex,
        color: 0xd0dced,
        transparent: true,
        opacity: 0.16,
        depthWrite: false,
      });
      const puff = new THREE.Sprite(mat);
      const origin = cabin.chimneyOrigin.clone();
      puff.position.copy(origin);
      this.scene.add(puff);
      this.smokePuffs.push({
        mesh: puff,
        age: i * 0.65,
        life: 5.2,
        driftX: 0.22 + (i % 3) * 0.08,
        driftZ: -0.14,
        origin,
      });
    }

    // Distant gabled village cottages, Victorian lamps, stone path, fence & snowman
    this.scene.add(
      createDistantVillageCottages(
        windowTex,
        woodTex,
        stoneTex,
        this.glowSpriteTex,
        warmPoolTex
      )
    );

    // Surrounding multi-tier snow-covered pine forest
    this.scene.add(createPineForest(58, castShadows, barkTex));

    // Flying Santa Claus & Reindeer sleigh
    const santa = createSantaAndSleigh(this.interactables, this.glowSpriteTex);
    this.santaGroup = santa.group;
    this.santaGroup.rotation.order = 'YXZ';
    this.santaGroup.scale.setScalar(1.04);
    this.reindeerRigs = santa.reindeer;
    this.santaWavingArm = santa.wavingArm;
    this.santaHead = santa.santaHead;
    this.santaHatTip = santa.hatTip;
    this.rudolphHalo = santa.rudolphHalo;
    this.santaGroup.position.set(-10, 9.2, -11.5);
    this.scene.add(this.santaGroup);
  }

  private buildSnowAndTrails(): void {
    const flakeTex = createSnowflakeSpriteTexture();
    const snowCount = 520;
    const positions = new Float32Array(snowCount * 3);
    this.snowSpeeds = new Float32Array(snowCount);

    for (let i = 0; i < snowCount; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 44;
      positions[i * 3 + 1] = Math.random() * 24;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 38;
      this.snowSpeeds[i] = 0.75 + Math.random() * 1.45;
    }

    const snowGeo = new THREE.BufferGeometry();
    snowGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    this.snowfall = new THREE.Points(
      snowGeo,
      new THREE.PointsMaterial({
        map: flakeTex,
        color: 0xf4f9ff,
        size: 0.34,
        transparent: true,
        opacity: 0.88,
        depthWrite: false,
      })
    );
    this.scene.add(this.snowfall);

    // Sparkling golden trail behind Santa's sleigh
    const trailCount = 72;
    this.santaTrailPositions = new Float32Array(trailCount * 3);
    for (let i = 0; i < trailCount; i++) {
      this.santaTrailPositions[i * 3 + 1] = -999;
    }
    const trailGeo = new THREE.BufferGeometry();
    trailGeo.setAttribute('position', new THREE.BufferAttribute(this.santaTrailPositions, 3));
    this.santaTrailPoints = new THREE.Points(
      trailGeo,
      new THREE.PointsMaterial({
        map: this.glowSpriteTex,
        color: 0xffe492,
        size: 0.52,
        transparent: true,
        opacity: 0.85,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    this.santaTrailPoints.frustumCulled = false;
    this.scene.add(this.santaTrailPoints);
  }

  public setCameraPreset(preset: CameraPreset): void {
    this.activePreset = preset;
    if (preset !== 'sky') {
      const p = CAMERA_PRESETS[preset];
      this.desiredPos.copy(p.pos);
      this.desiredTarget.copy(p.target);
    }
  }

  public triggerSnowGlobeSwirl(): void {
    this.globeSwirlTimer = 4.5;
    this.spawnSparkleBurst(new THREE.Vector3(5.4, 2.35, 3.1), 0xaee3ff, 28);
  }

  public triggerGiftToggle(index: number): void {
    const rig = this.giftRigs[index];
    if (!rig) return;
    rig.isOpen = !rig.isOpen;
    if (rig.isOpen) {
      this.spawnSparkleBurst(
        new THREE.Vector3(rig.group.position.x, rig.baseY + 1.0, rig.group.position.z),
        0xffdc73,
        34
      );
    }
  }

  public triggerHeroCardGiftOpen(open = true): void {
    if (!this.heroCardGiftRig) return;
    this.heroCardGiftRig.isOpen = open;
    if (open) {
      this.spawnSparkleBurst(
        new THREE.Vector3(
          this.heroCardGiftRig.group.position.x,
          this.heroCardGiftRig.baseY + 1.15,
          this.heroCardGiftRig.group.position.z
        ),
        0xffe184,
        46
      );
    }
  }

  public triggerAllGiftsCelebrate(): void {
    if (this.heroCardGiftRig) this.heroCardGiftRig.isOpen = true;
    this.giftRigs.forEach((rig) => {
      rig.isOpen = true;
    });
    this.spawnSparkleBurst(new THREE.Vector3(0, 6.2, -1.5), 0xffe184, 48);
    this.globeSwirlTimer = 4.0;
  }

  public spawnSparkleBurst(origin: THREE.Vector3, colorHex: number, count = 24): void {
    const pos = new Float32Array(count * 3);
    const vel = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      pos[i * 3] = origin.x;
      pos[i * 3 + 1] = origin.y;
      pos[i * 3 + 2] = origin.z;
      const theta = Math.random() * Math.PI * 2;
      const speed = 0.8 + Math.random() * 2.8;
      vel[i * 3] = Math.cos(theta) * speed;
      vel[i * 3 + 1] = 1.4 + Math.random() * 3.0;
      vel[i * 3 + 2] = Math.sin(theta) * speed;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const mat = new THREE.PointsMaterial({
      map: this.glowSpriteTex,
      color: colorHex,
      size: 0.42,
      transparent: true,
      opacity: 1,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const points = new THREE.Points(geo, mat);
    this.scene.add(points);
    this.bursts.push({ points, velocities: vel, age: 0, life: 1.5 });
  }

  private handleResize(): void {
    if (this.disposed) return;
    const width = Math.max(this.container.clientWidth, window.innerWidth, 1);
    const height = Math.max(this.container.clientHeight, window.innerHeight, 1);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
  }

  private handlePointerMove(e: PointerEvent): void {
    const rect = this.renderer.domElement.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;
    this.pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    this.pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

    // Throttle cursor raycasting to ~20Hz for smooth hover affordances
    const now = performance.now();
    if (now - this.lastHoverRaycast > 65) {
      this.lastHoverRaycast = now;
      this.raycaster.setFromCamera(this.pointerNdc, this.camera);
      const meshes = this.interactables.map((i) => i.hitMesh);
      const hits = this.raycaster.intersectObjects(meshes, false);
      // Use the themed cursor when one is selected, otherwise the normal pointer or default.
      this.renderer.domElement.style.cursor =
        hits.length > 0 ? 'var(--cursor-pointer, pointer)' : 'var(--cursor-default, default)';
    }
  }

  private handleClick(e: MouseEvent): void {
    const rect = this.renderer.domElement.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;
    this.pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    this.pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(this.pointerNdc, this.camera);

    const meshes = this.interactables.map((i) => i.hitMesh);
    const hits = this.raycaster.intersectObjects(meshes, false);
    if (hits.length === 0) return;

    const hitObj = hits[0].object;
    const handle = this.interactables.find((item) => item.hitMesh === hitObj);
    if (!handle) return;

    if (handle.kind === 'card-gift') {
      this.triggerHeroCardGiftOpen(true);
    } else if (handle.kind === 'gift') {
      this.triggerGiftToggle(handle.index);
    } else if (handle.kind === 'ornament') {
      const rig = this.ornamentRigs[handle.index];
      if (rig) {
        rig.pulseTimer = 1.6;
        rig.mesh.getWorldPosition(_vec3);
        this.spawnSparkleBurst(_vec3, rig.material.color.getHex(), 18);
      }
    } else if (handle.kind === 'globe') {
      this.triggerSnowGlobeSwirl();
    } else if (handle.kind === 'bell') {
      const bell = this.bellRigs[handle.index];
      if (bell) {
        bell.swingVelocity = (Math.random() > 0.5 ? 1 : -1) * 5.2;
        bell.pivot.getWorldPosition(_vec3);
        this.spawnSparkleBurst(_vec3, 0xf7d779, 14);
      }
    } else if (handle.kind === 'star') {
      hitObj.getWorldPosition(_vec3);
      this.spawnSparkleBurst(_vec3, 0xffe68a, 34);
    } else if (handle.kind === 'santa') {
      this.santaGroup.getWorldPosition(_vec3);
      this.spawnSparkleBurst(_vec3, 0xffe48d, 38);
    }

    this.onInteract({
      kind: handle.kind,
      index: handle.index,
      label: handle.label,
    });
  }

  private updateScene(dt: number, elapsed: number): void {
    // Aurora shimmer
    this.auroraMat.uniforms.uTime.value = elapsed;

    // Santa flying graceful, level arc across moonlit aurora sky
    const flightAngle = elapsed * 0.14;
    const sx = Math.sin(flightAngle) * 16.0;
    const sz = -11.4 + Math.cos(flightAngle) * 2.2;
    const sy = 9.2 + Math.sin(flightAngle * 2.0) * 0.52;
    const nextAngle = flightAngle + 0.05;
    const nx = Math.sin(nextAngle) * 16.0;
    const nz = -11.4 + Math.cos(nextAngle) * 2.2;
    const ny = 9.2 + Math.sin(nextAngle * 2.0) * 0.52;
    this.santaGroup.position.set(sx, sy, sz);
    const heading = Math.atan2(-(nz - sz), nx - sx);
    const climbPitch = THREE.MathUtils.clamp(
      Math.atan2(ny - sy, Math.hypot(nx - sx, nz - sz)),
      -0.12,
      0.12
    );
    this.santaGroup.rotation.y = heading;
    this.santaGroup.rotation.z = climbPitch * 0.65 + Math.sin(elapsed * 1.6) * 0.02;
    this.santaGroup.rotation.x = Math.sin(elapsed * 0.9) * 0.025;

    // Santa waving arm, jolly head nod, swaying hat pom-pom & Rudolph nose shimmer
    if (this.santaWavingArm) {
      this.santaWavingArm.rotation.z = -0.14 + Math.sin(elapsed * 5.2) * 0.24;
      this.santaWavingArm.rotation.x = -0.06 + Math.cos(elapsed * 2.6) * 0.08;
    }
    if (this.santaHead) {
      this.santaHead.rotation.y = Math.sin(elapsed * 1.3) * 0.16;
      this.santaHead.rotation.z = Math.sin(elapsed * 2.1) * 0.05;
    }
    if (this.santaHatTip) {
      this.santaHatTip.rotation.z = Math.sin(elapsed * 4.5) * 0.08;
    }
    if (this.rudolphHalo) {
      const pulse = 0.85 + Math.sin(elapsed * 5.4) * 0.22;
      this.rudolphHalo.scale.set(pulse, pulse, 1);
    }

    // Articulated 2-segment reindeer gallop kinematics
    this.reindeerRigs.forEach((r) => {
      const phaseT = elapsed * 7.6 + r.phase;
      const stride = Math.sin(phaseT);
      const bounce = Math.sin(phaseT - 0.8);
      r.legs.forEach((leg, li) => {
        const pairOffset = li % 2 === 0 ? 0 : 0.45;
        const s = Math.sin(phaseT + pairOffset);
        if (leg.isFront) {
          leg.hip.rotation.z = 0.18 + s * 0.58;
          leg.knee.rotation.z = -Math.max(0, Math.cos(phaseT + pairOffset)) * 0.78 - 0.14;
        } else {
          leg.hip.rotation.z = -0.2 - s * 0.56;
          leg.knee.rotation.z = Math.max(0, Math.cos(phaseT + pairOffset)) * 0.65 + 0.12;
        }
      });
      r.headGroup.rotation.z = Math.sin(phaseT) * 0.08;
      r.group.position.y = r.baseY + bounce * 0.095;
      r.group.rotation.z = stride * 0.06;
    });

    // Dynamic wide 3/4 tracking shot framing full sleigh + all 5 reindeer + Rudolph
    if (this.activePreset === 'sky') {
      const cosH = Math.cos(heading);
      const sinH = Math.sin(heading);
      _santaLook.set(sx + cosH * 2.6, sy + 1.0, sz - sinH * 2.6);
      const lx = 2.6;
      const lz = 11.4;
      _santaCam.set(
        sx + cosH * lx + sinH * lz,
        sy + 0.8,
        sz - sinH * lx + cosH * lz
      );
      this.desiredPos.copy(_santaCam);
      this.desiredTarget.copy(_santaLook);
    }

    // Subtle mouse parallax + damped camera transitions
    this.smoothPointer.x = THREE.MathUtils.damp(this.smoothPointer.x, this.pointerNdc.x, 3.2, dt);
    this.smoothPointer.y = THREE.MathUtils.damp(this.smoothPointer.y, this.pointerNdc.y, 3.2, dt);

    const parallaxX = this.smoothPointer.x * (this.activePreset === 'sky' ? 0.9 : 1.45);
    const parallaxY = this.smoothPointer.y * 0.65;

    this.camera.position.x = THREE.MathUtils.damp(
      this.camera.position.x,
      this.desiredPos.x + parallaxX,
      3.8,
      dt
    );
    this.camera.position.y = THREE.MathUtils.damp(
      this.camera.position.y,
      this.desiredPos.y + parallaxY,
      3.8,
      dt
    );
    this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, this.desiredPos.z, 3.8, dt);

    this.currentTarget.x = THREE.MathUtils.damp(this.currentTarget.x, this.desiredTarget.x, 4.5, dt);
    this.currentTarget.y = THREE.MathUtils.damp(this.currentTarget.y, this.desiredTarget.y, 4.5, dt);
    this.currentTarget.z = THREE.MathUtils.damp(this.currentTarget.z, this.desiredTarget.z, 4.5, dt);
    this.camera.lookAt(this.currentTarget);

    // Blinking fairy lights on giant Christmas tree
    this.fairyLightGroups.forEach((group) => {
      for (let i = 0; i < group.colors.length; i++) {
        const flicker = 0.62 + 0.38 * Math.sin(elapsed * 2.8 + group.basePhases[i]);
        _targetColor.copy(group.colors[i]).multiplyScalar(flicker);
        group.mesh.setColorAt(i, _targetColor);
      }
      if (group.mesh.instanceColor) group.mesh.instanceColor.needsUpdate = true;
    });

    // Special Hero Card Gift Box hinged lid + rising greeting card + pulsing golden aura
    if (this.heroCardGiftRig) {
      const target = this.heroCardGiftRig.isOpen ? 1 : 0;
      this.heroCardGiftRig.openProgress = THREE.MathUtils.damp(
        this.heroCardGiftRig.openProgress,
        target,
        5.5,
        dt
      );
      this.heroCardGiftRig.lidPivot.rotation.x = -this.heroCardGiftRig.openProgress * 1.98;
      this.heroCardGiftRig.cardMesh.visible = this.heroCardGiftRig.openProgress > 0.08;
      if (this.heroCardGiftRig.cardMesh.visible) {
        this.heroCardGiftRig.cardMesh.position.y =
          0.55 + this.heroCardGiftRig.openProgress * 0.85 + Math.sin(elapsed * 3.2) * 0.06;
        this.heroCardGiftRig.cardMesh.rotation.y = Math.sin(elapsed * 1.6) * 0.14;
      }
      if (this.heroCardGiftRig.halo) {
        const pulse = 1 + Math.sin(elapsed * 3.4) * 0.12;
        this.heroCardGiftRig.halo.scale.set(2.85 * pulse, 2.35 * pulse, 1);
      }
    }

    // Gift box hinged lids & glowing inner crystal
    this.giftRigs.forEach((rig) => {
      const target = rig.isOpen ? 1 : 0;
      rig.openProgress = THREE.MathUtils.damp(rig.openProgress, target, 6.0, dt);
      rig.lidPivot.rotation.x = -rig.openProgress * 1.95;
      rig.innerOrb.visible = rig.openProgress > 0.08;
      if (rig.innerOrb.visible) {
        rig.innerOrb.position.y = 0.45 + rig.openProgress * 0.65 + Math.sin(elapsed * 4) * 0.08;
        rig.innerOrb.rotation.y += dt * 2.2;
      }
    });

    // Clicked ornament pulse glow
    this.ornamentRigs.forEach((rig) => {
      if (rig.pulseTimer > 0) {
        rig.pulseTimer = Math.max(0, rig.pulseTimer - dt);
        const s = 1 + Math.sin(rig.pulseTimer * 14) * 0.28 * (rig.pulseTimer / 1.6);
        rig.mesh.scale.setScalar(rig.baseScale * s);
        rig.material.emissiveIntensity = 0.18 + (rig.pulseTimer / 1.6) * 2.0;
      } else {
        rig.mesh.scale.setScalar(rig.baseScale);
        rig.material.emissiveIntensity = 0.16;
      }
    });

    // Swinging Christmas bells physics
    this.bellRigs.forEach((bell) => {
      const spring = -bell.swingAngle * 14.0;
      bell.swingVelocity += spring * dt;
      bell.swingVelocity *= Math.exp(-2.4 * dt);
      bell.swingAngle += bell.swingVelocity * dt;
      bell.pivot.rotation.z = bell.swingAngle;
    });

    // Floating hero stars gentle rotation
    this.starBurstMeshes.forEach((star, i) => {
      star.rotation.y = elapsed * 0.7 + i;
      star.position.y += Math.sin(elapsed * 1.4 + i * 1.9) * dt * 0.15;
    });

    // (Santa flight & reindeer gallop updated above before camera tracking)

    // Santa sparkling trail update
    const tAttr = this.santaTrailPoints.geometry.attributes.position as THREE.BufferAttribute;
    const tailIdx = this.santaTrailCursor % (this.santaTrailPositions.length / 3);
    this.santaTrailPositions[tailIdx * 3] = sx + (Math.random() - 0.5) * 0.6;
    this.santaTrailPositions[tailIdx * 3 + 1] = sy + 0.4 + (Math.random() - 0.5) * 0.4;
    this.santaTrailPositions[tailIdx * 3 + 2] = sz + (Math.random() - 0.5) * 0.6;
    this.santaTrailCursor++;
    tAttr.needsUpdate = true;

    // Cozy cabin chimney smoke rising
    this.smokePuffs.forEach((puff) => {
      puff.age += dt;
      if (puff.age > puff.life) puff.age = 0;
      const t = puff.age / puff.life;
      puff.mesh.position.set(
        puff.origin.x + puff.driftX * puff.age + Math.sin(elapsed + puff.age) * 0.25,
        puff.origin.y + t * 4.4,
        puff.origin.z + puff.driftZ * puff.age
      );
      const scale = 0.7 + t * 2.4;
      puff.mesh.scale.set(scale, scale, 1);
      (puff.mesh.material as THREE.SpriteMaterial).opacity = Math.sin(t * Math.PI) * 0.2;
    });

    // Snowfall continuous animation
    const sAttr = this.snowfall.geometry.attributes.position as THREE.BufferAttribute;
    const sArr = sAttr.array as Float32Array;
    for (let i = 0; i < this.snowSpeeds.length; i++) {
      sArr[i * 3 + 1] -= this.snowSpeeds[i] * dt;
      sArr[i * 3] += Math.sin(elapsed * 0.65 + i) * 0.28 * dt;
      if (sArr[i * 3 + 1] < 0) {
        sArr[i * 3 + 1] = 22 + Math.random() * 3;
      }
    }
    sAttr.needsUpdate = true;

    // Snow globe internal swirl vortex
    if (this.globeSwirlTimer > 0) {
      this.globeSwirlTimer = Math.max(0, this.globeSwirlTimer - dt);
      this.globeSnow.rotation.y += dt * (4.2 * (this.globeSwirlTimer / 4.5) + 0.6);
    } else {
      this.globeSnow.rotation.y += dt * 0.22;
    }

    // Active sparkle particle bursts
    for (let i = this.bursts.length - 1; i >= 0; i--) {
      const b = this.bursts[i];
      b.age += dt;
      if (b.age >= b.life) {
        this.scene.remove(b.points);
        b.points.geometry.dispose();
        (b.points.material as THREE.Material).dispose();
        this.bursts.splice(i, 1);
        continue;
      }
      const pAttr = b.points.geometry.attributes.position as THREE.BufferAttribute;
      const arr = pAttr.array as Float32Array;
      for (let j = 0; j < b.velocities.length / 3; j++) {
        arr[j * 3] += b.velocities[j * 3] * dt;
        arr[j * 3 + 1] += b.velocities[j * 3 + 1] * dt;
        arr[j * 3 + 2] += b.velocities[j * 3 + 2] * dt;
        b.velocities[j * 3 + 1] -= 3.6 * dt;
      }
      pAttr.needsUpdate = true;
      (b.points.material as THREE.PointsMaterial).opacity = 1 - b.age / b.life;
    }
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (typeof gl.fenceSync === 'function') {
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (this.disposed) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          this.timeoutId = window.setTimeout(poll, 8);
        } else {
          if (sync) gl.deleteSync(sync);
          this.timeoutId = window.setTimeout(cb, 80);
        }
      };
      this.timeoutId = window.setTimeout(poll, 8);
    } else {
      this.timeoutId = window.setTimeout(cb, 90);
    }
  }

  private tick = (): void => {
    if (this.disposed) return;
    const now = performance.now();
    const dt = Math.min((now - this.lastFrameMs) / 1000, 0.08);
    this.lastFrameMs = now;
    const elapsed = (now - this.startTimeMs) / 1000;
    this.updateScene(dt, elapsed);
    this.renderer.render(this.scene, this.camera);

    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.rafId = requestAnimationFrame(this.tick);
    }
  };

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.rafId);
    clearTimeout(this.timeoutId);

    window.removeEventListener('resize', this.boundResize);
    this.renderer.domElement.removeEventListener('pointermove', this.boundPointerMove);
    this.renderer.domElement.removeEventListener('click', this.boundClick);
    this.renderer.domElement.removeEventListener('webglcontextlost', this.boundContextLost);

    this.bursts.forEach((b) => {
      b.points.geometry.dispose();
      (b.points.material as THREE.Material).dispose();
    });

    this.scene.traverse((obj) => {
      if ((obj as THREE.Mesh).geometry) {
        (obj as THREE.Mesh).geometry.dispose();
      }
      const mat = (obj as THREE.Mesh).material;
      if (Array.isArray(mat)) {
        mat.forEach((m) => m.dispose());
      } else if (mat) {
        mat.dispose();
      }
    });

    this.glowSpriteTex?.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
