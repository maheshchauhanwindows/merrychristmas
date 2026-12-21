import * as THREE from 'three';

export interface InteractiveHandle {
  hitMesh: THREE.Object3D;
  kind: 'gift' | 'card-gift' | 'ornament' | 'globe' | 'bell' | 'star' | 'santa';
  index: number;
  label: string;
}

export interface GiftRig {
  group: THREE.Group;
  lidPivot: THREE.Group;
  innerOrb: THREE.Mesh;
  isOpen: boolean;
  openProgress: number;
  baseY: number;
}

export interface HeroCardGiftRig {
  group: THREE.Group;
  lidPivot: THREE.Group;
  cardMesh: THREE.Group;
  halo: THREE.Sprite | null;
  isOpen: boolean;
  openProgress: number;
  baseY: number;
}

export interface OrnamentRig {
  mesh: THREE.Mesh;
  material: THREE.MeshPhysicalMaterial;
  baseScale: number;
  pulseTimer: number;
  basePos: THREE.Vector3;
}

export interface BellRig {
  pivot: THREE.Group;
  swingAngle: number;
  swingVelocity: number;
}

export interface SmokePuff {
  mesh: THREE.Sprite;
  age: number;
  life: number;
  driftX: number;
  driftZ: number;
  origin: THREE.Vector3;
}

export interface ReindeerLegRig {
  hip: THREE.Group;
  knee: THREE.Group;
  isFront: boolean;
}

export interface ReindeerRig {
  group: THREE.Group;
  legs: ReindeerLegRig[];
  headGroup: THREE.Group;
  baseY: number;
  phase: number;
}

export interface SantaRig {
  group: THREE.Group;
  reindeer: ReindeerRig[];
  wavingArm: THREE.Group;
  santaHead: THREE.Group;
  hatTip: THREE.Group;
  rudolphHalo: THREE.Sprite | null;
}

export function groundHeightAt(x: number, z: number): number {
  const distFromCenter = Math.hypot(x, z);
  // Keep village plaza mostly flat for grounded tree/gifts/cabin/globe
  const plazaBlend = THREE.MathUtils.smoothstep(distFromCenter, 5.5, 16);
  const rolling =
    Math.sin(x * 0.11) * Math.cos(z * 0.09) * 1.15 +
    Math.sin((x + z) * 0.06) * 0.65;
  const bowl = Math.min(Math.max(0, distFromCenter - 18) * 0.06, 4.2);
  return (rolling + bowl) * plazaBlend;
}

export function buildAuroraMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    fog: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
    },
    vertexShader: `
      varying vec2 vUv;
      uniform float uTime;
      void main() {
        vUv = uv;
        vec3 pos = position;
        float wave = sin(pos.x * 0.08 + uTime * 0.28) * 2.2 + cos(pos.x * 0.04 - uTime * 0.19) * 1.6;
        pos.z += wave;
        pos.y += sin(pos.x * 0.05 + uTime * 0.22) * 0.8;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
      }
    `,
    fragmentShader: `
      varying vec2 vUv;
      uniform float uTime;
      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
      }
      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
          mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x),
          f.y
        );
      }
      void main() {
        float bands = noise(vec2(vUv.x * 9.0 + uTime * 0.09, uTime * 0.05));
        float streaks = pow(noise(vec2(vUv.x * 26.0 - uTime * 0.14, vUv.y * 2.0)), 1.9);
        float verticalFade = smoothstep(0.0, 0.24, vUv.y) * smoothstep(1.0, 0.34, vUv.y);
        float horizontalFade = smoothstep(0.0, 0.16, vUv.x) * smoothstep(1.0, 0.84, vUv.x);
        float alpha = (bands * 0.62 + streaks * 0.8) * verticalFade * horizontalFade * 0.56;

        vec3 emerald = vec3(0.16, 0.92, 0.68);
        vec3 iceBlue = vec3(0.35, 0.78, 1.0);
        vec3 violet = vec3(0.55, 0.42, 0.98);
        vec3 col = mix(emerald, iceBlue, smoothstep(0.15, 0.7, vUv.y));
        col = mix(col, violet, smoothstep(0.7, 1.0, vUv.y) * 0.5);

        gl_FragColor = vec4(col, alpha);
      }
    `,
  });
}

function createScallopedBoughGeometry(
  radius: number,
  height: number,
  radialSegs: number,
  lobes: number,
  droop = 0.24
): THREE.BufferGeometry {
  const geo = new THREE.ConeGeometry(radius, height, radialSegs, 4);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const r = Math.hypot(x, z);
    // Normalize vertical position: 0 at tip, 1 at skirt bottom
    const v = 1 - (y + height * 0.5) / height;
    if (r > 0.001 && v > 0.12) {
      const angle = Math.atan2(z, x);
      const lobe = 0.5 + 0.5 * Math.cos(angle * lobes);
      const micro = 0.5 + 0.5 * Math.sin(angle * (lobes * 2 - 1) + 0.7);
      const spread = 1 + (lobe * 0.2 + micro * 0.08 - 0.1) * v;
      const tipDroop = -(lobe * droop * v * v * height * 0.55);
      // Slight graceful concave sweep inward along middle height
      const sweep = 1 + 0.12 * Math.sin(v * Math.PI);
      pos.setXYZ(i, x * spread * sweep, y + tipDroop, z * spread * sweep);
    }
  }
  geo.computeVertexNormals();
  return geo;
}

export function createGiantChristmasTree(
  castShadows: boolean,
  interactables: InteractiveHandle[],
  ornamentRigs: OrnamentRig[],
  fairyLightGroups: { mesh: THREE.InstancedMesh; colors: THREE.Color[]; basePhases: number[] }[],
  barkTex?: THREE.CanvasTexture,
  glowSpriteTex?: THREE.Texture
): THREE.Group {
  const tree = new THREE.Group();
  const baseY = groundHeightAt(0, -1.5);
  tree.position.set(0, baseY, -1.5);

  // Realistic fissured tapering bark trunk with flared root base
  const trunkMat = new THREE.MeshStandardMaterial({
    map: barkTex,
    color: barkTex ? 0xffffff : 0x3b2314,
    roughness: 0.94,
    metalness: 0.02,
  });
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.72, 2.35, 14), trunkMat);
  trunk.position.y = 1.1;
  trunk.castShadow = castShadows;
  trunk.receiveShadow = true;
  tree.add(trunk);

  // Plush crimson velvet circular tree skirt with embroidered gold trim
  const skirtMat = new THREE.MeshStandardMaterial({
    color: 0x761826,
    roughness: 0.9,
    metalness: 0.05,
  });
  const goldTrimMat = new THREE.MeshStandardMaterial({
    color: 0xeac266,
    metalness: 0.88,
    roughness: 0.24,
  });
  const skirtPts = [
    new THREE.Vector2(0.0, 0.02),
    new THREE.Vector2(2.65, 0.02),
    new THREE.Vector2(2.58, 0.14),
    new THREE.Vector2(1.9, 0.22),
    new THREE.Vector2(0.8, 0.26),
    new THREE.Vector2(0.55, 0.34),
  ];
  const skirt = new THREE.Mesh(new THREE.LatheGeometry(skirtPts, 32), skirtMat);
  skirt.receiveShadow = true;
  tree.add(skirt);

  const skirtTrim = new THREE.Mesh(new THREE.TorusGeometry(2.59, 0.048, 8, 36), goldTrimMat);
  skirtTrim.rotation.x = Math.PI / 2;
  skirtTrim.position.y = 0.09;
  tree.add(skirtTrim);

  // 9 organic fluted evergreen bough tiers with subtle snow pillows on upper tips
  const foliageColors = [
    0x07261c, 0x092f23, 0x0a3426, 0x0c392a, 0x082c20,
    0x0d3d2d, 0x0b3628, 0x0f4230, 0x124936,
  ];
  const snowMat = new THREE.MeshStandardMaterial({
    color: 0xeaf4ff,
    roughness: 0.78,
    metalness: 0.02,
  });

  const tierSpecs = [
    { y: 2.05, r: 3.35, h: 1.9, lobes: 11 },
    { y: 2.9, r: 2.98, h: 1.82, lobes: 10 },
    { y: 3.75, r: 2.6, h: 1.72, lobes: 10 },
    { y: 4.55, r: 2.24, h: 1.64, lobes: 9 },
    { y: 5.32, r: 1.9, h: 1.54, lobes: 9 },
    { y: 6.06, r: 1.58, h: 1.45, lobes: 8 },
    { y: 6.76, r: 1.26, h: 1.35, lobes: 8 },
    { y: 7.42, r: 0.96, h: 1.25, lobes: 7 },
    { y: 8.02, r: 0.68, h: 1.15, lobes: 6 },
  ];

  tierSpecs.forEach((tier, i) => {
    const foliageMat = new THREE.MeshStandardMaterial({
      color: foliageColors[i % foliageColors.length],
      roughness: 0.86,
      metalness: 0.02,
    });
    const boughGeo = createScallopedBoughGeometry(tier.r, tier.h, 24, tier.lobes, 0.28);
    const bough = new THREE.Mesh(boughGeo, foliageMat);
    bough.position.y = tier.y;
    bough.rotation.y = i * 0.48;
    bough.castShadow = castShadows;
    bough.receiveShadow = true;
    tree.add(bough);

    // Subtle organic snow puffs nestled onto alternating outer drooping bough lobes
    const puffCount = Math.max(4, tier.lobes - 2);
    for (let p = 0; p < puffCount; p++) {
      if ((p + i) % 3 === 1) continue;
      const a = (p / puffCount) * Math.PI * 2 + i * 0.48;
      const pr = tier.r * 0.72;
      const puff = new THREE.Mesh(new THREE.SphereGeometry(0.16 + (tier.r * 0.055), 8, 6), snowMat);
      puff.scale.set(1.45, 0.4, 1.05);
      puff.position.set(
        Math.cos(a) * pr,
        tier.y - tier.h * 0.16,
        Math.sin(a) * pr
      );
      puff.rotation.y = -a;
      tree.add(puff);
    }
  });

  // Draped scalloped golden garland swags looping organically between boughs
  const garlandMat = new THREE.MeshStandardMaterial({
    color: 0xf4c85b,
    emissive: 0x996210,
    emissiveIntensity: 0.56,
    metalness: 0.9,
    roughness: 0.2,
  });
  const garlandRows = 5;
  for (let row = 0; row < garlandRows; row++) {
    const t = row / (garlandRows - 1);
    const y = 2.08 + t * 5.2;
    const baseR = 3.22 * (1 - t * 0.72);
    const swags = Math.max(5, 9 - row);
    const rowPts: THREE.Vector3[] = [];
    const totalSteps = swags * 6;
    for (let s = 0; s <= totalSteps; s++) {
      const ang = (s / totalSteps) * Math.PI * 2 + row * 0.35;
      const swagPhase = (s % 6) / 6;
      const sag = Math.sin(swagPhase * Math.PI) * 0.32;
      const bulge = Math.sin(swagPhase * Math.PI) * 0.22;
      rowPts.push(
        new THREE.Vector3(
          Math.cos(ang) * (baseR + bulge),
          y - sag,
          Math.sin(ang) * (baseR + bulge)
        )
      );
    }
    const rowCurve = new THREE.CatmullRomCurve3(rowPts, true);
    tree.add(new THREE.Mesh(new THREE.TubeGeometry(rowCurve, totalSteps * 2, 0.04, 6, true), garlandMat));
  }

  // Interactive glossy Christmas ornaments with delicate hanging hooks & caps
  const ornamentGeo = new THREE.SphereGeometry(0.185, 16, 16);
  const capGeo = new THREE.CylinderGeometry(0.052, 0.064, 0.08, 8);
  const ornamentPalette = [0xc42538, 0xe8b94f, 0x6bbbe8, 0xf2f6fa, 0x208060, 0xd85a3a];

  let ornamentIdx = 0;
  for (let i = 0; i < 38; i++) {
    const t = 0.07 + (i / 38) * 0.82;
    const angle = i * 2.39996 + (i % 3) * 0.18;
    const y = 1.7 + t * 6.0;
    const radius = (1 - t * 0.78) * 3.1 + 0.05;
    const color = ornamentPalette[i % ornamentPalette.length];
    const mat = new THREE.MeshPhysicalMaterial({
      color,
      emissive: color,
      emissiveIntensity: 0.18,
      metalness: 0.82,
      roughness: 0.14,
      clearcoat: 1.0,
      clearcoatRoughness: 0.08,
    });
    const orb = new THREE.Mesh(ornamentGeo, mat);
    orb.position.set(Math.cos(angle) * radius, y, Math.sin(angle) * radius);
    const scale = 0.78 + (i % 4) * 0.14;
    orb.scale.setScalar(scale);

    const cap = new THREE.Mesh(capGeo, goldTrimMat);
    cap.position.y = 0.19;
    orb.add(cap);
    tree.add(orb);

    const rig: OrnamentRig = {
      mesh: orb,
      material: mat,
      baseScale: scale,
      pulseTimer: 0,
      basePos: orb.position.clone(),
    };
    ornamentRigs.push(rig);

    interactables.push({
      hitMesh: orb,
      kind: 'ornament',
      index: ornamentIdx++,
      label: 'Shimmering Tree Ornament',
    });
  }

  // Instanced twinkling warm fairy lights nestled cleanly across the boughs
  const bulbCount = 128;
  const bulbGeo = new THREE.SphereGeometry(0.062, 8, 8);
  const bulbMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const bulbs = new THREE.InstancedMesh(bulbGeo, bulbMat, bulbCount);
  bulbs.frustumCulled = false;

  const dummy = new THREE.Object3D();
  const colors: THREE.Color[] = [];
  const basePhases: number[] = [];
  const lightHexes = [0xffe79e, 0xfff5d4, 0xffcc6e, 0xfff0c2, 0xb8e6ff];

  for (let i = 0; i < bulbCount; i++) {
    const t = (i + 0.5) / bulbCount;
    const angle = i * 2.39996 * 1.3;
    const y = 1.55 + t * 6.55;
    const radius = (1 - t * 0.8) * 3.22;
    dummy.position.set(Math.cos(angle) * radius, y, Math.sin(angle) * radius);
    dummy.scale.setScalar(0.8 + (i % 3) * 0.22);
    dummy.updateMatrix();
    bulbs.setMatrixAt(i, dummy.matrix);

    const c = new THREE.Color(lightHexes[i % lightHexes.length]);
    colors.push(c);
    basePhases.push(i * 0.67);
    bulbs.setColorAt(i, c);
  }
  bulbs.instanceMatrix.needsUpdate = true;
  if (bulbs.instanceColor) bulbs.instanceColor.needsUpdate = true;
  tree.add(bulbs);
  fairyLightGroups.push({ mesh: bulbs, colors, basePhases });

  // Multi-pointed radiant golden star topper + soft glow halo
  const starShape = new THREE.Shape();
  const spikes = 5;
  const outerR = 0.72;
  const innerR = 0.28;
  for (let i = 0; i < spikes * 2; i++) {
    const r = i % 2 === 0 ? outerR : innerR;
    const a = (i * Math.PI) / spikes - Math.PI / 2;
    const x = Math.cos(a) * r;
    const y = Math.sin(a) * r;
    if (i === 0) starShape.moveTo(x, y);
    else starShape.lineTo(x, y);
  }
  starShape.closePath();

  const topperGeo = new THREE.ExtrudeGeometry(starShape, {
    depth: 0.14,
    bevelEnabled: true,
    bevelThickness: 0.06,
    bevelSize: 0.05,
    bevelSegments: 2,
  });
  topperGeo.center();
  const topperMat = new THREE.MeshStandardMaterial({
    color: 0xffe080,
    emissive: 0xffbd42,
    emissiveIntensity: 1.6,
    metalness: 0.9,
    roughness: 0.14,
  });
  const topper = new THREE.Mesh(topperGeo, topperMat);
  topper.position.y = 8.95;
  topper.rotation.z = Math.PI;
  tree.add(topper);

  if (glowSpriteTex) {
    const starHalo = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: glowSpriteTex,
        color: 0xffe188,
        transparent: true,
        opacity: 0.78,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    starHalo.position.set(0, 8.95, 0);
    starHalo.scale.set(3.4, 3.4, 1);
    tree.add(starHalo);
  }

  interactables.push({
    hitMesh: topper,
    kind: 'star',
    index: 0,
    label: 'Northstar Tree Topper',
  });

  return tree;
}

/**
 * Special royal Hero Gift Box placed front-and-center right under the Christmas tree.
 * Clicking it swings open the hinged lid, raises a glowing greeting card envelope,
 * bursts sparkles upward, and unfolds the personalized Greeting Card!
 */
export function createHeroCardGiftBox(
  castShadows: boolean,
  interactables: InteractiveHandle[],
  glowSpriteTex?: THREE.Texture
): HeroCardGiftRig {
  const g = new THREE.Group();
  const hx = 0.0;
  const hz = 2.38;
  const gy = groundHeightAt(hx, hz);
  g.position.set(hx, gy, hz);
  g.rotation.y = 0.08;

  const w = 1.38;
  const h = 0.94;
  const d = 1.12;

  const velvetBoxMat = new THREE.MeshPhysicalMaterial({
    color: 0x99192b,
    roughness: 0.28,
    metalness: 0.16,
    clearcoat: 0.78,
    clearcoatRoughness: 0.18,
  });
  const satinGoldMat = new THREE.MeshStandardMaterial({
    color: 0xf4cc6e,
    emissive: 0x704b0e,
    emissiveIntensity: 0.35,
    metalness: 0.88,
    roughness: 0.2,
  });
  const cardPaperMat = new THREE.MeshStandardMaterial({
    color: 0xfff8e6,
    emissive: 0xffd578,
    emissiveIntensity: 0.45,
    roughness: 0.4,
  });

  // Grounded plush base rim
  const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), velvetBoxMat);
  body.position.y = h / 2;
  body.castShadow = castShadows;
  body.receiveShadow = true;
  g.add(body);

  // Ornate golden corner trim strips
  for (const cx of [-w / 2, w / 2]) {
    for (const cz of [-d / 2, d / 2]) {
      const corner = new THREE.Mesh(new THREE.BoxGeometry(0.065, h + 0.02, 0.065), satinGoldMat);
      corner.position.set(cx, h / 2, cz);
      g.add(corner);
    }
  }

  // Wide satin gold cross ribbons wrapping the box
  const bandA = new THREE.Mesh(new THREE.BoxGeometry(w + 0.035, h + 0.015, 0.19), satinGoldMat);
  bandA.position.y = h / 2;
  g.add(bandA);
  const bandB = new THREE.Mesh(new THREE.BoxGeometry(0.19, h + 0.015, d + 0.035), satinGoldMat);
  bandB.position.y = h / 2;
  g.add(bandB);

  // Hinged royal lid
  const lidPivot = new THREE.Group();
  lidPivot.position.set(0, h, -d / 2);

  const lid = new THREE.Mesh(new THREE.BoxGeometry(w * 1.07, 0.21, d * 1.07), velvetBoxMat);
  lid.position.set(0, 0.095, d / 2);
  lid.castShadow = castShadows;
  lidPivot.add(lid);

  const lidRibA = new THREE.Mesh(new THREE.BoxGeometry(w * 1.1, 0.23, 0.19), satinGoldMat);
  lidRibA.position.copy(lid.position);
  lidPivot.add(lidRibA);
  const lidRibB = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.23, d * 1.1), satinGoldMat);
  lidRibB.position.copy(lid.position);
  lidPivot.add(lidRibB);

  // Sculpted 4-loop heirloom satin bow on top
  const loopGeo = new THREE.TorusGeometry(0.18, 0.048, 10, 18);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const loop = new THREE.Mesh(loopGeo, satinGoldMat);
    loop.position.set(Math.cos(a) * 0.17, 0.3, d / 2 + Math.sin(a) * 0.14);
    loop.rotation.y = -a;
    loop.rotation.z = 0.5;
    lidPivot.add(loop);
  }
  const bowKnot = new THREE.Mesh(new THREE.SphereGeometry(0.082, 12, 12), satinGoldMat);
  bowKnot.position.set(0, 0.26, d / 2);
  lidPivot.add(bowKnot);
  g.add(lidPivot);

  // Glowing miniature greeting card envelope that rises out when opened!
  const cardMesh = new THREE.Group();
  cardMesh.position.set(0, h * 0.52, 0);
  const envelope = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.54, 0.055), cardPaperMat);
  cardMesh.add(envelope);
  const seal = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.068, 16), velvetBoxMat);
  seal.rotation.x = Math.PI / 2;
  seal.position.set(0, 0.02, 0.02);
  cardMesh.add(seal);
  const goldBorder = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.57, 0.04), satinGoldMat);
  cardMesh.add(goldBorder);
  cardMesh.visible = false;
  g.add(cardMesh);

  // Soft pulsing golden aura halo so receivers notice this special gift box immediately
  let halo: THREE.Sprite | null = null;
  if (glowSpriteTex) {
    halo = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: glowSpriteTex,
        color: 0xffd775,
        transparent: true,
        opacity: 0.78,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    halo.position.set(0, 0.72, 0.2);
    halo.scale.set(3.4, 2.75, 1);
    g.add(halo);
  }

  // Generous forgiving click hit volume
  const hitMesh = new THREE.Mesh(
    new THREE.BoxGeometry(w * 1.38, h * 1.65, d * 1.38),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  hitMesh.position.y = h * 0.72;
  g.add(hitMesh);

  interactables.push({
    hitMesh,
    kind: 'card-gift',
    index: 0,
    label: 'Special Greeting Card Gift Box',
  });

  return {
    group: g,
    lidPivot,
    cardMesh,
    halo,
    isOpen: false,
    openProgress: 0,
    baseY: gy,
  };
}

export function createGiftBoxes(
  castShadows: boolean,
  interactables: InteractiveHandle[],
  giftRigs: GiftRig[]
): THREE.Group {
  const cluster = new THREE.Group();
  const specs = [
    { x: -1.95, z: 1.4, w: 0.9, h: 0.7, d: 0.9, box: 0x165a44, rib: 0xf1ca6d, rot: 0.35 },
    { x: 1.92, z: 1.32, w: 0.82, h: 0.88, d: 0.82, box: 0x193f78, rib: 0xf7e6b2, rot: -0.4 },
    { x: -2.75, z: -0.25, w: 0.76, h: 0.66, d: 0.76, box: 0xc9963b, rib: 0x9b2234, rot: 0.65 },
    { x: 2.75, z: -0.1, w: 0.88, h: 0.64, d: 0.88, box: 0x7c1d2f, rib: 0xd9ecfb, rot: -0.22 },
    { x: 1.35, z: 0.15, w: 0.66, h: 0.56, d: 0.66, box: 0x266c55, rib: 0xf0c969, rot: 0.25 },
  ];

  const orbGeo = new THREE.OctahedronGeometry(0.18, 0);

  specs.forEach((s, index) => {
    const g = new THREE.Group();
    const gy = groundHeightAt(s.x, s.z);
    g.position.set(s.x, gy, s.z);
    g.rotation.y = s.rot;

    const boxMat = new THREE.MeshStandardMaterial({
      color: s.box,
      roughness: 0.42,
      metalness: 0.14,
    });
    const ribMat = new THREE.MeshStandardMaterial({
      color: s.rib,
      metalness: 0.72,
      roughness: 0.24,
    });

    const body = new THREE.Mesh(new THREE.BoxGeometry(s.w, s.h, s.d), boxMat);
    body.position.y = s.h / 2;
    body.castShadow = castShadows;
    body.receiveShadow = true;
    g.add(body);

    // Satin vertical ribbons
    const bandA = new THREE.Mesh(new THREE.BoxGeometry(s.w + 0.03, s.h + 0.01, s.d * 0.16), ribMat);
    bandA.position.y = s.h / 2;
    g.add(bandA);
    const bandB = new THREE.Mesh(new THREE.BoxGeometry(s.w * 0.16, s.h + 0.01, s.d + 0.03), ribMat);
    bandB.position.y = s.h / 2;
    g.add(bandB);

    // Hinged lid pivot at back edge
    const lidPivot = new THREE.Group();
    lidPivot.position.set(0, s.h, -s.d / 2);
    const lid = new THREE.Mesh(
      new THREE.BoxGeometry(s.w * 1.08, s.h * 0.22, s.d * 1.08),
      boxMat
    );
    lid.position.set(0, s.h * 0.09, s.d / 2);
    lid.castShadow = castShadows;
    lidPivot.add(lid);

    const lidRibA = new THREE.Mesh(
      new THREE.BoxGeometry(s.w * 1.11, s.h * 0.24, s.d * 0.16),
      ribMat
    );
    lidRibA.position.copy(lid.position);
    lidPivot.add(lidRibA);
    const lidRibB = new THREE.Mesh(
      new THREE.BoxGeometry(s.w * 0.16, s.h * 0.24, s.d * 1.11),
      ribMat
    );
    lidRibB.position.copy(lid.position);
    lidPivot.add(lidRibB);

    // Double-loop bow
    const loopGeo = new THREE.TorusGeometry(0.14, 0.04, 8, 16);
    for (const dir of [-1, 1]) {
      const loop = new THREE.Mesh(loopGeo, ribMat);
      loop.position.set(dir * 0.12, s.h * 0.27, s.d / 2);
      loop.rotation.y = dir * 0.3;
      loop.rotation.z = dir * 0.45;
      lidPivot.add(loop);
    }
    g.add(lidPivot);

    // Inner glowing surprise crystal
    const innerOrb = new THREE.Mesh(
      orbGeo,
      new THREE.MeshBasicMaterial({ color: 0xffe696 })
    );
    innerOrb.position.set(0, s.h * 0.55, 0);
    innerOrb.visible = false;
    g.add(innerOrb);

    // Invisible forgiving hit box for crisp tapping on mobile & desktop
    const hitBox = new THREE.Mesh(
      new THREE.BoxGeometry(s.w * 1.25, s.h * 1.45, s.d * 1.25),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    hitBox.position.y = s.h * 0.65;
    g.add(hitBox);

    giftRigs.push({
      group: g,
      lidPivot,
      innerOrb,
      isOpen: false,
      openProgress: 0,
      baseY: gy,
    });

    interactables.push({
      hitMesh: hitBox,
      kind: 'gift',
      index,
      label: `Christmas Gift ${index + 1}`,
    });

    cluster.add(g);
  });

  return cluster;
}

export function createSnowGlobe(
  isSoftwareGl: boolean,
  interactables: InteractiveHandle[]
): { group: THREE.Group; innerSnow: THREE.Points } {
  const globeGroup = new THREE.Group();
  const gx = 5.4;
  const gz = 3.1;
  globeGroup.position.set(gx, groundHeightAt(gx, gz), gz);

  // Turned walnut & brass pedestal (LatheGeometry)
  const pedPoints = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(1.05, 0.0),
    new THREE.Vector2(1.0, 0.25),
    new THREE.Vector2(0.72, 0.45),
    new THREE.Vector2(0.66, 0.95),
    new THREE.Vector2(0.95, 1.18),
    new THREE.Vector2(0.98, 1.45),
    new THREE.Vector2(0.0, 1.45),
  ];
  const pedMat = new THREE.MeshStandardMaterial({
    color: 0x3b2214,
    roughness: 0.46,
    metalness: 0.16,
  });
  const pedestal = new THREE.Mesh(new THREE.LatheGeometry(pedPoints, 28), pedMat);
  globeGroup.add(pedestal);

  // Brass collar ring
  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xe6be63,
    metalness: 0.92,
    roughness: 0.18,
  });
  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.96, 0.075, 12, 32), brassMat);
  collar.rotation.x = Math.PI / 2;
  collar.position.y = 1.46;
  globeGroup.add(collar);

  // Inner snowy base mound
  const innerFloor = new THREE.Mesh(
    new THREE.CylinderGeometry(0.88, 0.94, 0.22, 24),
    new THREE.MeshStandardMaterial({ color: 0xedf6ff, roughness: 0.8 })
  );
  innerFloor.position.y = 1.56;
  globeGroup.add(innerFloor);

  // Miniature pine tree inside the globe
  const miniTree = new THREE.Group();
  miniTree.position.set(-0.24, 1.66, -0.1);
  const miniGreen = new THREE.MeshStandardMaterial({ color: 0x11583e, roughness: 0.78 });
  const c1 = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.56, 8), miniGreen);
  c1.position.y = 0.28;
  const c2 = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.46, 8), miniGreen);
  c2.position.y = 0.58;
  const miniStar = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.08, 0),
    new THREE.MeshBasicMaterial({ color: 0xffe484 })
  );
  miniStar.position.y = 0.86;
  miniTree.add(c1, c2, miniStar);
  globeGroup.add(miniTree);

  // Miniature glowing cabin inside globe
  const miniCabin = new THREE.Group();
  miniCabin.position.set(0.26, 1.66, 0.16);
  const cabinBody = new THREE.Mesh(
    new THREE.BoxGeometry(0.42, 0.34, 0.38),
    new THREE.MeshStandardMaterial({ color: 0x6b4128, roughness: 0.85 })
  );
  cabinBody.position.y = 0.17;
  const cabinRoof = new THREE.Mesh(
    new THREE.ConeGeometry(0.36, 0.28, 4),
    new THREE.MeshStandardMaterial({ color: 0xecf5ff, roughness: 0.7 })
  );
  cabinRoof.position.y = 0.46;
  cabinRoof.rotation.y = Math.PI / 4;
  const miniWin = new THREE.Mesh(
    new THREE.PlaneGeometry(0.14, 0.14),
    new THREE.MeshBasicMaterial({ color: 0xffd27a })
  );
  miniWin.position.set(0, 0.18, 0.2);
  miniCabin.add(cabinBody, cabinRoof, miniWin);
  globeGroup.add(miniCabin);

  // Internal swirling snow cloud
  const pCount = 120;
  const positions = new Float32Array(pCount * 3);
  for (let i = 0; i < pCount; i++) {
    const r = Math.pow(Math.random(), 0.5) * 0.82;
    const theta = Math.random() * Math.PI * 2;
    const y = 1.68 + Math.random() * 1.1;
    positions[i * 3] = Math.cos(theta) * r;
    positions[i * 3 + 1] = y;
    positions[i * 3 + 2] = Math.sin(theta) * r;
  }
  const snowGeo = new THREE.BufferGeometry();
  snowGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const innerSnow = new THREE.Points(
    snowGeo,
    new THREE.PointsMaterial({
      color: 0xffffff,
      size: 0.065,
      transparent: true,
      opacity: 0.9,
      depthWrite: false,
    })
  );
  globeGroup.add(innerSnow);

  // Translucent crystal dome with software WebGL safeguard
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0xdff2ff,
    roughness: 0.06,
    metalness: 0.02,
    transparent: true,
    opacity: isSoftwareGl ? 0.26 : 0.34,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
    ior: 1.48,
    depthWrite: false,
  });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(1.06, 28, 22), glassMat);
  dome.position.y = 2.24;
  dome.renderOrder = 3;
  globeGroup.add(dome);

  interactables.push({
    hitMesh: dome,
    kind: 'globe',
    index: 0,
    label: 'Enchanted Snow Globe',
  });

  return { group: globeGroup, innerSnow };
}

export function createCozyCabin(
  woodTex: THREE.CanvasTexture,
  windowTex: THREE.CanvasTexture,
  castShadows: boolean,
  stoneTex?: THREE.CanvasTexture,
  glowSpriteTex?: THREE.Texture,
  warmPoolTex?: THREE.CanvasTexture
): { group: THREE.Group; chimneyOrigin: THREE.Vector3 } {
  const cabin = new THREE.Group();
  const cx = -7.6;
  const cz = -4.2;
  const cy = groundHeightAt(cx, cz);
  cabin.position.set(cx, cy, cz);
  cabin.rotation.y = 0.56;

  // Textured fieldstone foundation
  const stoneMat = new THREE.MeshStandardMaterial({
    map: stoneTex,
    color: stoneTex ? 0xffffff : 0x525a68,
    roughness: 0.92,
    metalness: 0.04,
  });
  const foundation = new THREE.Mesh(new THREE.BoxGeometry(5.35, 0.58, 4.25), stoneMat);
  foundation.position.y = 0.28;
  foundation.castShadow = castShadows;
  foundation.receiveShadow = true;
  cabin.add(foundation);

  // Timber log walls
  const logMat = new THREE.MeshStandardMaterial({
    map: woodTex,
    color: 0xffffff,
    roughness: 0.86,
    metalness: 0.02,
  });
  const trimWoodMat = new THREE.MeshStandardMaterial({
    color: 0x352014,
    roughness: 0.86,
  });
  const walls = new THREE.Mesh(new THREE.BoxGeometry(4.8, 2.6, 3.7), logMat);
  walls.position.y = 1.84;
  walls.castShadow = castShadows;
  walls.receiveShadow = true;
  cabin.add(walls);

  // Protruding interlocking round log ends at all 4 corners!
  const endCapMat = new THREE.MeshStandardMaterial({ color: 0x765136, roughness: 0.88 });
  const endGeo = new THREE.CylinderGeometry(0.16, 0.16, 0.42, 8);
  endGeo.rotateZ(Math.PI / 2);
  for (const cxCorner of [-2.42, 2.42]) {
    for (const czCorner of [-1.72, 1.72]) {
      for (let r = 0; r < 8; r++) {
        const notch = new THREE.Mesh(endGeo, endCapMat);
        notch.position.set(cxCorner, 0.72 + r * 0.32, czCorner);
        cabin.add(notch);
      }
    }
  }

  // Gabled timber roof + thick overhanging sculpted snow blanket & icicles
  const roofShape = new THREE.Shape();
  roofShape.moveTo(-3.05, 0);
  roofShape.lineTo(0, 2.3);
  roofShape.lineTo(3.05, 0);
  roofShape.closePath();

  const roofGeo = new THREE.ExtrudeGeometry(roofShape, {
    depth: 4.9,
    bevelEnabled: false,
  });
  roofGeo.center();
  const roof = new THREE.Mesh(roofGeo, trimWoodMat);
  roof.position.y = 4.2;
  roof.rotation.y = Math.PI / 2;
  roof.castShadow = castShadows;
  cabin.add(roof);

  const snowRoofMat = new THREE.MeshStandardMaterial({
    color: 0xeef6ff,
    roughness: 0.74,
    metalness: 0.02,
  });
  for (const dir of [-1, 1]) {
    const slab = new THREE.Mesh(new THREE.BoxGeometry(5.55, 0.34, 3.85), snowRoofMat);
    slab.position.set(0, 4.26, dir * 1.32);
    slab.rotation.x = dir * 0.66;
    slab.receiveShadow = true;
    cabin.add(slab);

    // Rolled rounded snow overhang lip along eaves
    const eaveRoll = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18, 0.16, 5.55, 10),
      snowRoofMat
    );
    eaveRoll.rotation.z = Math.PI / 2;
    eaveRoll.position.set(0, 3.06, dir * 2.86);
    cabin.add(eaveRoll);
  }
  const ridgeCap = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 5.55, 10), snowRoofMat);
  ridgeCap.rotation.z = Math.PI / 2;
  ridgeCap.position.set(0, 5.38, 0);
  cabin.add(ridgeCap);

  // Delicate translucent icicles hanging along front eaves
  const icicleMat = new THREE.MeshPhysicalMaterial({
    color: 0xdff2ff,
    roughness: 0.1,
    transparent: true,
    opacity: 0.72,
    clearcoat: 1.0,
  });
  for (let i = -5; i <= 5; i++) {
    const h = 0.22 + ((Math.abs(i * 37) % 10) / 30);
    const ice = new THREE.Mesh(new THREE.ConeGeometry(0.036, h, 5), icicleMat);
    ice.rotation.x = Math.PI;
    ice.position.set(i * 0.48, 2.92 - h * 0.5, 2.84);
    cabin.add(ice);
  }

  // Covered timber front porch deck + stone steps + posts + rails + awning
  const porchDeck = new THREE.Mesh(new THREE.BoxGeometry(2.85, 0.34, 1.35), trimWoodMat);
  porchDeck.position.set(0, 0.44, 2.48);
  porchDeck.receiveShadow = true;
  cabin.add(porchDeck);

  const step1 = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.22, 0.45), stoneMat);
  step1.position.set(0, 0.14, 3.32);
  cabin.add(step1);

  for (const px of [-1.25, 1.25]) {
    const pPost = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.095, 2.05, 8), trimWoodMat);
    pPost.position.set(px, 1.62, 3.02);
    cabin.add(pPost);
  }
  const awning = new THREE.Mesh(new THREE.BoxGeometry(3.05, 0.14, 1.55), trimWoodMat);
  awning.position.set(0, 2.66, 2.52);
  awning.rotation.x = 0.24;
  cabin.add(awning);
  const awningSnow = new THREE.Mesh(new THREE.BoxGeometry(3.15, 0.18, 1.62), snowRoofMat);
  awningSnow.position.set(0, 2.78, 2.55);
  awningSnow.rotation.x = 0.24;
  cabin.add(awningSnow);

  // Fieldstone masonry chimney with flared crown
  const chimney = new THREE.Mesh(new THREE.BoxGeometry(0.86, 2.5, 0.86), stoneMat);
  chimney.position.set(1.58, 4.78, -0.92);
  chimney.castShadow = castShadows;
  cabin.add(chimney);
  const chimneyCrown = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.2, 1.06), stoneMat);
  chimneyCrown.position.set(1.58, 6.0, -0.92);
  cabin.add(chimneyCrown);
  const chimneyRim = new THREE.Mesh(new THREE.BoxGeometry(1.08, 0.14, 1.08), snowRoofMat);
  chimneyRim.position.set(1.58, 6.14, -0.92);
  cabin.add(chimneyRim);

  // Framed recessed mullioned windows with shutters & snow sills
  const winMat = new THREE.MeshBasicMaterial({ map: windowTex });
  const shutterMat = new THREE.MeshStandardMaterial({ color: 0x164734, roughness: 0.72 });
  const addFramedWindow = (x: number, y: number, z: number, rotY: number, w: number, h: number) => {
    const wg = new THREE.Group();
    wg.position.set(x, y, z);
    wg.rotation.y = rotY;
    const frame = new THREE.Mesh(new THREE.BoxGeometry(w + 0.16, h + 0.16, 0.08), trimWoodMat);
    const pane = new THREE.Mesh(new THREE.PlaneGeometry(w, h), winMat);
    pane.position.z = 0.048;
    const sill = new THREE.Mesh(new THREE.BoxGeometry(w + 0.24, 0.09, 0.18), trimWoodMat);
    sill.position.set(0, -h / 2 - 0.06, 0.06);
    const sillSnow = new THREE.Mesh(new THREE.BoxGeometry(w + 0.22, 0.07, 0.16), snowRoofMat);
    sillSnow.position.set(0, -h / 2 + 0.01, 0.07);
    wg.add(frame, pane, sill, sillSnow);
    for (const dir of [-1, 1]) {
      const shutter = new THREE.Mesh(new THREE.BoxGeometry(0.24, h + 0.06, 0.05), shutterMat);
      shutter.position.set(dir * (w / 2 + 0.2), 0, 0.03);
      wg.add(shutter);
    }
    cabin.add(wg);
  };

  addFramedWindow(-1.55, 1.92, 1.87, 0, 0.88, 0.9);
  addFramedWindow(1.55, 1.92, 1.87, 0, 0.88, 0.9);
  addFramedWindow(2.42, 1.92, 0.1, Math.PI / 2, 1.0, 0.9);
  addFramedWindow(0, 3.72, 2.46, 0, 0.72, 0.72);

  // Paneled wooden front door + brass knob + berry wreath
  const door = new THREE.Mesh(
    new THREE.BoxGeometry(0.92, 1.72, 0.14),
    new THREE.MeshStandardMaterial({ color: 0x621824, roughness: 0.62 })
  );
  door.position.set(0, 1.46, 1.86);
  cabin.add(door);
  const knob = new THREE.Mesh(
    new THREE.SphereGeometry(0.05, 8, 8),
    new THREE.MeshStandardMaterial({ color: 0xefc667, metalness: 0.9, roughness: 0.2 })
  );
  knob.position.set(0.32, 1.38, 1.96);
  cabin.add(knob);
  const wreath = new THREE.Mesh(
    new THREE.TorusGeometry(0.25, 0.068, 8, 18),
    new THREE.MeshStandardMaterial({ color: 0x165a40, roughness: 0.86 })
  );
  wreath.position.set(0, 1.84, 1.97);
  cabin.add(wreath);
  const berryMat = new THREE.MeshBasicMaterial({ color: 0xc92838 });
  for (let b = 0; b < 6; b++) {
    const ba = (b / 6) * Math.PI * 2;
    const berry = new THREE.Mesh(new THREE.SphereGeometry(0.028, 6, 6), berryMat);
    berry.position.set(Math.cos(ba) * 0.25, 1.84 + Math.sin(ba) * 0.25, 2.02);
    cabin.add(berry);
  }

  // Porch lantern + warm halo sprite
  const lanternBulb = new THREE.Mesh(
    new THREE.CylinderGeometry(0.09, 0.075, 0.16, 8),
    new THREE.MeshBasicMaterial({ color: 0xffdf94 })
  );
  lanternBulb.position.set(0.76, 2.15, 2.08);
  cabin.add(lanternBulb);
  if (glowSpriteTex) {
    const pGlow = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: glowSpriteTex,
        color: 0xffcf70,
        transparent: true,
        opacity: 0.72,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    pGlow.position.copy(lanternBulb.position);
    pGlow.scale.set(1.5, 1.5, 1);
    cabin.add(pGlow);
  }

  // Stacked firewood logs resting beside porch
  const stackGroup = new THREE.Group();
  stackGroup.position.set(1.98, 0.2, 2.35);
  const splitLogGeo = new THREE.CylinderGeometry(0.09, 0.09, 0.56, 7);
  splitLogGeo.rotateX(Math.PI / 2);
  for (let row = 0; row < 3; row++) {
    for (let col = 0; col < 4 - row; col++) {
      const log = new THREE.Mesh(splitLogGeo, endCapMat);
      log.position.set((col - 1.4 + row * 0.5) * 0.19, row * 0.16, 0);
      stackGroup.add(log);
    }
  }
  cabin.add(stackGroup);

  // Soft warm amber light pool cast across snow in front of cabin porch
  if (warmPoolTex) {
    const pool = new THREE.Mesh(
      new THREE.PlaneGeometry(7.2, 4.6),
      new THREE.MeshBasicMaterial({
        map: warmPoolTex,
        transparent: true,
        opacity: 0.42,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    pool.rotation.x = -Math.PI / 2;
    pool.position.set(0, 0.05, 3.6);
    cabin.add(pool);
  }

  cabin.updateMatrixWorld(true);
  const chimneyOrigin = new THREE.Vector3(1.58, 6.22, -0.92).applyMatrix4(cabin.matrixWorld);

  return { group: cabin, chimneyOrigin };
}

export function createBellArch(
  interactables: InteractiveHandle[],
  bellRigs: BellRig[],
  stoneTex?: THREE.CanvasTexture
): THREE.Group {
  const arch = new THREE.Group();
  const ax = -4.2;
  const az = 3.2;
  arch.position.set(ax, groundHeightAt(ax, az), az);
  arch.rotation.y = 0.58;

  const postMat = new THREE.MeshStandardMaterial({
    color: 0x3b2416,
    roughness: 0.84,
    metalness: 0.04,
  });
  const plinthMat = new THREE.MeshStandardMaterial({
    map: stoneTex,
    color: stoneTex ? 0xffffff : 0x4f5866,
    roughness: 0.9,
  });
  const snowMat = new THREE.MeshStandardMaterial({
    color: 0xeef6ff,
    roughness: 0.78,
  });

  // Two timber posts on stone plinths + angled knee braces
  for (const dir of [-1, 1]) {
    const plinth = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.36, 0.46), plinthMat);
    plinth.position.set(dir * 1.15, 0.18, 0);
    arch.add(plinth);

    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.145, 2.95, 10), postMat);
    post.position.set(dir * 1.15, 1.62, 0);
    arch.add(post);

    const brace = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.09, 0.1), postMat);
    brace.position.set(dir * 0.9, 2.7, 0);
    brace.rotation.z = dir * 0.78;
    arch.add(brace);
  }
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 2.86, 10), postMat);
  beam.rotation.z = Math.PI / 2;
  beam.position.set(0, 2.98, 0);
  arch.add(beam);

  const beamSnow = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.1, 0.24), snowMat);
  beamSnow.position.set(0, 3.09, 0);
  arch.add(beamSnow);

  // Lush layered evergreen garland swag with red berries & micro lights
  const pineMat = new THREE.MeshStandardMaterial({ color: 0x0f4c36, roughness: 0.88 });
  const berryMat = new THREE.MeshBasicMaterial({ color: 0xd1283a });
  const lightDotMat = new THREE.MeshBasicMaterial({ color: 0xffe69c });
  for (let i = -8; i <= 8; i++) {
    const t = i / 8;
    const x = t * 1.1;
    const sagY = 2.84 - (1 - t * t) * 0.14;
    const tuft = new THREE.Mesh(new THREE.SphereGeometry(0.14, 7, 7), pineMat);
    tuft.scale.set(1.2, 0.9, 0.95);
    tuft.position.set(x, sagY, 0.09);
    arch.add(tuft);
    if (Math.abs(i) % 3 === 1) {
      const berry = new THREE.Mesh(new THREE.SphereGeometry(0.032, 6, 6), berryMat);
      berry.position.set(x + 0.03, sagY - 0.04, 0.2);
      arch.add(berry);
    }
    if (Math.abs(i) % 2 === 0) {
      const dot = new THREE.Mesh(new THREE.SphereGeometry(0.028, 6, 6), lightDotMat);
      dot.position.set(x, sagY + 0.05, 0.21);
      arch.add(dot);
    }
  }

  // Flared brass bell profile (LatheGeometry)
  const bellProfile = [
    new THREE.Vector2(0.0, 0.55),
    new THREE.Vector2(0.12, 0.52),
    new THREE.Vector2(0.17, 0.34),
    new THREE.Vector2(0.24, 0.14),
    new THREE.Vector2(0.36, 0.02),
    new THREE.Vector2(0.39, -0.02),
    new THREE.Vector2(0.31, -0.02),
  ];
  const bellGeo = new THREE.LatheGeometry(bellProfile, 22);
  const bellMat = new THREE.MeshStandardMaterial({
    color: 0xf1c764,
    metalness: 0.94,
    roughness: 0.18,
  });
  const bowMat = new THREE.MeshStandardMaterial({
    color: 0x8f1a2c,
    roughness: 0.58,
  });

  [-0.5, 0.5].forEach((bx, idx) => {
    const pivot = new THREE.Group();
    pivot.position.set(bx, 2.9, 0);

    const bell = new THREE.Mesh(bellGeo, bellMat);
    bell.position.y = -0.68;
    pivot.add(bell);

    const clapper = new THREE.Mesh(new THREE.SphereGeometry(0.075, 10, 10), bellMat);
    clapper.position.y = -0.74;
    pivot.add(clapper);

    const bowLoopGeo = new THREE.TorusGeometry(0.11, 0.028, 8, 14);
    const loopL = new THREE.Mesh(bowLoopGeo, bowMat);
    loopL.position.set(-0.09, -0.1, 0.11);
    loopL.rotation.z = 0.45;
    const loopR = new THREE.Mesh(bowLoopGeo, bowMat);
    loopR.position.set(0.09, -0.1, 0.11);
    loopR.rotation.z = -0.45;
    const knot = new THREE.Mesh(new THREE.SphereGeometry(0.048, 8, 8), bowMat);
    knot.position.set(0, -0.1, 0.12);
    pivot.add(loopL, loopR, knot);

    const hit = new THREE.Mesh(
      new THREE.CylinderGeometry(0.45, 0.48, 0.95, 10),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    hit.position.y = -0.46;
    pivot.add(hit);

    bellRigs.push({ pivot, swingAngle: 0, swingVelocity: 0 });
    interactables.push({
      hitMesh: hit,
      kind: 'bell',
      index: idx,
      label: 'Christmas Brass Bell',
    });

    arch.add(pivot);
  });

  return arch;
}

function buildCurvedSleighSideGeometry(): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  // Base curving from rear tail to swept Victorian prow
  shape.moveTo(-1.18, 0.28);
  shape.quadraticCurveTo(-0.4, 0.2, 0.68, 0.24);
  shape.quadraticCurveTo(1.12, 0.28, 1.36, 0.62);
  // Upward scrolled swan prow
  shape.bezierCurveTo(1.48, 0.78, 1.54, 1.06, 1.36, 1.18);
  shape.bezierCurveTo(1.26, 1.24, 1.12, 1.16, 1.16, 1.04);
  // Dip cleanly down into cockpit waist
  shape.bezierCurveTo(1.2, 0.9, 0.98, 0.72, 0.56, 0.7);
  shape.quadraticCurveTo(0.08, 0.68, -0.32, 0.88);
  // Sweep majestically upward to heirloom rolled backrest
  shape.bezierCurveTo(-0.68, 1.06, -0.92, 1.44, -1.24, 1.48);
  shape.bezierCurveTo(-1.46, 1.5, -1.52, 1.28, -1.38, 1.14);
  shape.bezierCurveTo(-1.26, 1.02, -1.28, 0.56, -1.18, 0.28);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.085,
    bevelEnabled: true,
    bevelThickness: 0.028,
    bevelSize: 0.022,
    bevelSegments: 2,
    curveSegments: 20,
  });
  return geo;
}

function buildSculptedAntler(
  side: -1 | 1,
  mat: THREE.Material
): THREE.Group {
  const antler = new THREE.Group();
  const mainCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(-0.04, 0.16, side * 0.1),
    new THREE.Vector3(-0.02, 0.34, side * 0.2),
    new THREE.Vector3(0.08, 0.5, side * 0.24),
    new THREE.Vector3(0.18, 0.6, side * 0.2),
  ]);
  antler.add(new THREE.Mesh(new THREE.TubeGeometry(mainCurve, 12, 0.02, 6, false), mat));

  // Brow tine forward
  const browCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.01, 0.13, side * 0.08),
    new THREE.Vector3(0.12, 0.2, side * 0.1),
    new THREE.Vector3(0.22, 0.28, side * 0.08),
  ]);
  antler.add(new THREE.Mesh(new THREE.TubeGeometry(browCurve, 7, 0.014, 5, false), mat));

  // Middle tine
  const midCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.02, 0.3, side * 0.18),
    new THREE.Vector3(0.1, 0.42, side * 0.22),
  ]);
  antler.add(new THREE.Mesh(new THREE.TubeGeometry(midCurve, 5, 0.013, 5, false), mat));

  // Outer crown fork
  const backCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.04, 0.44, side * 0.23),
    new THREE.Vector3(-0.02, 0.59, side * 0.3),
  ]);
  antler.add(new THREE.Mesh(new THREE.TubeGeometry(backCurve, 5, 0.012, 5, false), mat));

  // Upper royal tine
  const topCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.1, 0.52, side * 0.23),
    new THREE.Vector3(0.11, 0.67, side * 0.26),
  ]);
  antler.add(new THREE.Mesh(new THREE.TubeGeometry(topCurve, 5, 0.011, 5, false), mat));

  return antler;
}

function buildRealisticReindeer(
  isLead: boolean,
  coatHex: number,
  materials: {
    belly: THREE.Material;
    antler: THREE.Material;
    hoof: THREE.Material;
    collar: THREE.Material;
    gold: THREE.Material;
    eye: THREE.Material;
    noseDark: THREE.Material;
    glowTex?: THREE.Texture;
  }
): {
  group: THREE.Group;
  legs: ReindeerLegRig[];
  headGroup: THREE.Group;
  rudolphHalo: THREE.Sprite | null;
} {
  const r = new THREE.Group();
  const coatMat = new THREE.MeshStandardMaterial({
    color: coatHex,
    roughness: 0.82,
    metalness: 0.02,
  });

  // Sculpted organic torso (barrel + broad chest + rounded haunches)
  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.175, 0.78, 12), coatMat);
  barrel.rotation.z = Math.PI / 2;
  barrel.position.set(0, 0.03, 0);
  barrel.scale.set(1, 1, 0.96);
  r.add(barrel);

  const chest = new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 10), coatMat);
  chest.position.set(0.36, 0.06, 0);
  chest.scale.set(1.05, 1.04, 0.92);
  r.add(chest);

  const haunch = new THREE.Mesh(new THREE.SphereGeometry(0.21, 12, 10), coatMat);
  haunch.position.set(-0.36, 0.04, 0);
  haunch.scale.set(1.12, 0.98, 0.92);
  r.add(haunch);

  // Cream chest ruff / belly fur
  const chestRuff = new THREE.Mesh(new THREE.SphereGeometry(0.17, 10, 8), materials.belly);
  chestRuff.position.set(0.47, 0.02, 0);
  chestRuff.scale.set(0.7, 1.25, 0.85);
  r.add(chestRuff);

  const bellyFur = new THREE.Mesh(new THREE.SphereGeometry(0.165, 10, 8), materials.belly);
  bellyFur.position.set(0.01, -0.045, 0);
  bellyFur.scale.set(2.1, 0.72, 0.92);
  r.add(bellyFur);

  // Fluffy short upturned tail
  const tail = new THREE.Mesh(new THREE.SphereGeometry(0.078, 8, 8), materials.belly);
  tail.position.set(-0.56, 0.14, 0);
  tail.scale.set(1.3, 0.95, 0.72);
  tail.rotation.z = -0.45;
  r.add(tail);

  // Crimson velvet harness collar & hanging brass jingle bells
  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.195, 0.036, 8, 18), materials.collar);
  collar.position.set(0.43, 0.14, 0);
  collar.rotation.y = Math.PI / 2;
  collar.rotation.x = 0.52;
  r.add(collar);

  for (const bellOffset of [-0.14, -0.05, 0.05, 0.14]) {
    const bAngle = bellOffset * 3.1;
    const bell = new THREE.Mesh(new THREE.SphereGeometry(0.034, 8, 8), materials.gold);
    bell.position.set(
      0.52 + Math.cos(bAngle) * 0.04,
      -0.01 + Math.abs(bellOffset) * 0.48,
      Math.sin(bAngle) * 0.18
    );
    r.add(bell);
  }

  // Saddle flank strap
  const flankStrap = new THREE.Mesh(new THREE.TorusGeometry(0.198, 0.024, 6, 16), materials.collar);
  flankStrap.position.set(0.08, 0.03, 0);
  flankStrap.rotation.y = Math.PI / 2;
  r.add(flankStrap);

  // Arched sculpted neck
  const neckCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.36, 0.1, 0),
    new THREE.Vector3(0.5, 0.31, 0),
    new THREE.Vector3(0.6, 0.51, 0),
  ]);
  const neck = new THREE.Mesh(new THREE.TubeGeometry(neckCurve, 10, 0.125, 10, false), coatMat);
  r.add(neck);

  // Subtle cream neck mane
  const neckMane = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 8), materials.belly);
  neckMane.position.set(0.54, 0.24, 0);
  neckMane.scale.set(0.85, 1.5, 0.78);
  neckMane.rotation.z = -0.35;
  r.add(neckMane);

  // Articulated head group
  const headGroup = new THREE.Group();
  headGroup.position.set(0.6, 0.53, 0);

  const cranium = new THREE.Mesh(new THREE.SphereGeometry(0.145, 12, 10), coatMat);
  cranium.scale.set(1.18, 0.94, 0.88);
  headGroup.add(cranium);

  const snout = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.112, 0.28, 10), coatMat);
  snout.rotation.z = Math.PI / 2 + 0.14;
  snout.position.set(0.2, -0.05, 0);
  headGroup.add(snout);

  // Cheek tufts
  const cheek = new THREE.Mesh(new THREE.SphereGeometry(0.085, 8, 8), materials.belly);
  cheek.position.set(0.06, -0.07, 0);
  cheek.scale.set(1.2, 0.7, 1.1);
  headGroup.add(cheek);

  // Perked ears
  for (const side of [-1, 1] as const) {
    const ear = new THREE.Mesh(new THREE.ConeGeometry(0.044, 0.16, 7), coatMat);
    ear.position.set(-0.07, 0.14, side * 0.11);
    ear.rotation.z = 0.62;
    ear.rotation.x = side * 0.48;
    headGroup.add(ear);

    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.022, 8, 8), materials.eye);
    eye.position.set(0.1, 0.035, side * 0.112);
    headGroup.add(eye);
  }

  // Leather halter straps
  const noseBand = new THREE.Mesh(new THREE.TorusGeometry(0.082, 0.012, 6, 12), materials.collar);
  noseBand.position.set(0.2, -0.05, 0);
  noseBand.rotation.y = Math.PI / 2;
  headGroup.add(noseBand);

  // Nose (glowing Rudolph ruby nose for lead!)
  let rudolphHalo: THREE.Sprite | null = null;
  if (isLead) {
    const redNose = new THREE.Mesh(
      new THREE.SphereGeometry(0.068, 12, 12),
      new THREE.MeshBasicMaterial({ color: 0xff2b3e })
    );
    redNose.position.set(0.35, -0.06, 0);
    headGroup.add(redNose);

    if (materials.glowTex) {
      rudolphHalo = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: materials.glowTex,
          color: 0xff4659,
          transparent: true,
          opacity: 0.9,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      rudolphHalo.position.set(0.37, -0.06, 0);
      rudolphHalo.scale.set(0.82, 0.82, 1);
      headGroup.add(rudolphHalo);
    }
  } else {
    const darkNose = new THREE.Mesh(new THREE.SphereGeometry(0.048, 8, 8), materials.noseDark);
    darkNose.position.set(0.34, -0.06, 0);
    headGroup.add(darkNose);
  }

  // Branched multi-tine antlers
  for (const side of [-1, 1] as const) {
    const antler = buildSculptedAntler(side, materials.antler);
    antler.position.set(-0.02, 0.11, side * 0.055);
    headGroup.add(antler);
  }

  r.add(headGroup);

  // 4 articulated 2-segment legs with hooves
  const legs: ReindeerLegRig[] = [];
  const legSpecs = [
    { x: 0.34, z: -0.115, isFront: true },
    { x: 0.34, z: 0.115, isFront: true },
    { x: -0.35, z: -0.115, isFront: false },
    { x: -0.35, z: 0.115, isFront: false },
  ];

  legSpecs.forEach((spec) => {
    const hip = new THREE.Group();
    hip.position.set(spec.x, -0.04, spec.z);

    const upperGeo = spec.isFront
      ? new THREE.CylinderGeometry(0.068, 0.042, 0.3, 8)
      : new THREE.CylinderGeometry(0.088, 0.046, 0.32, 8);
    const upper = new THREE.Mesh(upperGeo, coatMat);
    upper.position.y = -0.15;
    hip.add(upper);

    const knee = new THREE.Group();
    knee.position.y = -0.29;

    const lower = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.028, 0.32, 8), coatMat);
    lower.position.y = -0.15;
    knee.add(lower);

    const hoof = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.046, 0.065, 8), materials.hoof);
    hoof.position.set(0.014, -0.31, 0);
    knee.add(hoof);

    hip.add(knee);
    r.add(hip);
    legs.push({ hip, knee, isFront: spec.isFront });
  });

  return { group: r, legs, headGroup, rudolphHalo };
}

export function createSantaAndSleigh(
  interactables: InteractiveHandle[],
  glowSpriteTex?: THREE.Texture
): SantaRig {
  const santaRig = new THREE.Group();

  const sleighRedMat = new THREE.MeshPhysicalMaterial({
    color: 0x8e1222,
    roughness: 0.22,
    metalness: 0.14,
    clearcoat: 0.92,
    clearcoatRoughness: 0.14,
  });
  const velvetMat = new THREE.MeshStandardMaterial({
    color: 0x5c0c19,
    roughness: 0.92,
  });
  const coatRedMat = new THREE.MeshStandardMaterial({
    color: 0xbc182b,
    roughness: 0.84,
  });
  const furMat = new THREE.MeshStandardMaterial({
    color: 0xf7f4ec,
    roughness: 0.96,
  });
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xf0c96b,
    metalness: 0.9,
    roughness: 0.2,
  });
  const leatherMat = new THREE.MeshStandardMaterial({
    color: 0x241510,
    roughness: 0.45,
    metalness: 0.08,
  });
  const skinMat = new THREE.MeshStandardMaterial({
    color: 0xf3c3a0,
    roughness: 0.58,
  });
  const cheekMat = new THREE.MeshStandardMaterial({
    color: 0xe68a84,
    roughness: 0.72,
  });
  const emeraldMat = new THREE.MeshStandardMaterial({
    color: 0x165b41,
    roughness: 0.8,
  });
  const eyeMat = new THREE.MeshStandardMaterial({
    color: 0x181512,
    roughness: 0.2,
  });

  // ---- HEIRLOOM CURVED SLEIGH ----
  const sleighGroup = new THREE.Group();
  const sideGeo = buildCurvedSleighSideGeometry();

  for (const side of [-1, 1] as const) {
    const zOffset = side === -1 ? -0.56 : 0.475;
    const panel = new THREE.Mesh(sideGeo, sleighRedMat);
    panel.position.z = zOffset;
    sleighGroup.add(panel);

    // Gilded upper crest rail gleaming along curved scrollwork rim
    const trimZ = side === -1 ? -0.525 : 0.525;
    const trimCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-1.38, 1.16, trimZ),
      new THREE.Vector3(-1.25, 1.5, trimZ),
      new THREE.Vector3(-0.78, 1.24, trimZ),
      new THREE.Vector3(-0.32, 0.9, trimZ),
      new THREE.Vector3(0.45, 0.72, trimZ),
      new THREE.Vector3(1.15, 0.9, trimZ),
      new THREE.Vector3(1.37, 1.2, trimZ),
    ]);
    sleighGroup.add(new THREE.Mesh(new THREE.TubeGeometry(trimCurve, 28, 0.042, 8, false), goldMat));

    // Outer filigree brass waist stripe along curved flank
    const stripeZ = side * 0.605;
    const stripeCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-1.12, 0.52, stripeZ),
      new THREE.Vector3(-0.35, 0.42, stripeZ),
      new THREE.Vector3(0.55, 0.4, stripeZ),
      new THREE.Vector3(1.18, 0.58, stripeZ),
    ]);
    sleighGroup.add(new THREE.Mesh(new THREE.TubeGeometry(stripeCurve, 20, 0.018, 6, false), goldMat));

    // Decorative gold star emblem on outer sleigh flank
    const crest = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.03, 16), goldMat);
    crest.rotation.x = Math.PI / 2;
    crest.position.set(0.08, 0.49, side * 0.6);
    sleighGroup.add(crest);
    const crestGem = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 8), emeraldMat);
    crestGem.position.set(0.08, 0.49, side * 0.625);
    sleighGroup.add(crestGem);

    // Ornate curved brass runner blade with front spiral curl
    const runnerPts = [
      new THREE.Vector3(-1.38, 0.14, side * 0.5),
      new THREE.Vector3(-1.12, 0.03, side * 0.5),
      new THREE.Vector3(0.32, 0.02, side * 0.5),
      new THREE.Vector3(1.14, 0.12, side * 0.5),
      new THREE.Vector3(1.56, 0.46, side * 0.5),
      new THREE.Vector3(1.66, 0.76, side * 0.5),
      new THREE.Vector3(1.48, 0.9, side * 0.5),
      new THREE.Vector3(1.36, 0.79, side * 0.5),
    ];
    const runnerCurve = new THREE.CatmullRomCurve3(runnerPts);
    sleighGroup.add(
      new THREE.Mesh(new THREE.TubeGeometry(runnerCurve, 28, 0.036, 7, false), goldMat)
    );

    // Three forged brass support struts connecting runners to sleigh hull
    for (const sx of [-0.72, 0.08, 0.86]) {
      const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.03, 0.34, 7), goldMat);
      strut.position.set(sx, 0.17, side * 0.5);
      strut.rotation.z = sx * 0.18;
      sleighGroup.add(strut);
    }

    // Glowing wrought-brass carriage lantern on front prow bracket
    const bracket = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.24, 6), goldMat);
    bracket.position.set(1.28, 0.98, side * 0.55);
    bracket.rotation.z = -0.35;
    sleighGroup.add(bracket);

    const lanternBody = new THREE.Mesh(
      new THREE.CylinderGeometry(0.075, 0.06, 0.14, 8),
      new THREE.MeshBasicMaterial({ color: 0xffe296 })
    );
    lanternBody.position.set(1.35, 1.07, side * 0.58);
    sleighGroup.add(lanternBody);

    const lanternCap = new THREE.Mesh(new THREE.ConeGeometry(0.095, 0.085, 8), goldMat);
    lanternCap.position.set(1.35, 1.17, side * 0.58);
    sleighGroup.add(lanternCap);

    const lanternBase = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.048, 0.05, 8), goldMat);
    lanternBase.position.set(1.35, 0.98, side * 0.58);
    sleighGroup.add(lanternBase);

    if (glowSpriteTex) {
      const lGlow = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: glowSpriteTex,
          color: 0xffd778,
          transparent: true,
          opacity: 0.72,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      lGlow.position.set(1.35, 1.07, side * 0.58);
      lGlow.scale.set(0.95, 0.95, 1);
      sleighGroup.add(lGlow);
    }
  }

  // Sleigh deck floor, curved front dashboard, and high curved backrest shell
  const deck = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.1, 1.02), velvetMat);
  deck.position.set(-0.08, 0.3, 0);
  sleighGroup.add(deck);

  const dashboard = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.62, 1.02), sleighRedMat);
  dashboard.position.set(1.06, 0.58, 0);
  dashboard.rotation.z = -0.52;
  sleighGroup.add(dashboard);

  const backrestShell = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.15, 1.02), sleighRedMat);
  backrestShell.position.set(-1.12, 0.85, 0);
  backrestShell.rotation.z = 0.24;
  sleighGroup.add(backrestShell);

  // Brass crossbar & front whiffletree bar for reindeer traces
  for (const bx of [-0.72, 0.86, 1.38]) {
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 1.06, 6), goldMat);
    bar.rotation.x = Math.PI / 2;
    bar.position.set(bx, bx > 1.2 ? 0.52 : 0.16, 0);
    sleighGroup.add(bar);
  }

  // Tufted crimson velvet bench & rolled bolster
  const seatBench = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.26, 0.96), velvetMat);
  seatBench.position.set(0.12, 0.48, 0);
  sleighGroup.add(seatBench);

  const seatBolster = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.96, 12), velvetMat);
  seatBolster.rotation.x = Math.PI / 2;
  seatBolster.position.set(-0.22, 0.72, 0);
  sleighGroup.add(seatBolster);

  // Emerald lap blanket draped over Santa's knees
  const blanket = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.3, 0.66, 12), emeraldMat);
  blanket.rotation.x = Math.PI / 2;
  blanket.scale.set(1.2, 1, 0.72);
  blanket.position.set(0.5, 0.64, 0);
  sleighGroup.add(blanket);

  // ---- OVERFLOWING GIFT SACK & PEEKING PRESENTS ----
  const sackGroup = new THREE.Group();
  sackGroup.position.set(-0.62, 0.76, 0);
  const sackPts = [
    new THREE.Vector2(0.0, -0.35),
    new THREE.Vector2(0.36, -0.32),
    new THREE.Vector2(0.46, -0.05),
    new THREE.Vector2(0.44, 0.3),
    new THREE.Vector2(0.3, 0.54),
    new THREE.Vector2(0.36, 0.66),
  ];
  const sackGeo = new THREE.LatheGeometry(sackPts, 16);
  const sackMat = new THREE.MeshStandardMaterial({ color: 0x6c3d22, roughness: 0.9 });
  const sackMesh = new THREE.Mesh(sackGeo, sackMat);
  sackMesh.scale.set(0.95, 1.0, 0.98);
  sackGroup.add(sackMesh);

  const sackTie = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.032, 6, 16), goldMat);
  sackTie.rotation.x = Math.PI / 2;
  sackTie.position.y = 0.52;
  sackGroup.add(sackTie);

  // Colorful wrapped boxes & candy canes peeking out of the sack
  const miniGifts = [
    { pos: [-0.08, 0.76, -0.14], size: [0.22, 0.24, 0.2], color: 0x1a7454, rot: 0.22 },
    { pos: [0.1, 0.8, 0.14], size: [0.2, 0.22, 0.22], color: 0x265999, rot: -0.3 },
    { pos: [-0.02, 0.88, 0.02], size: [0.18, 0.18, 0.18], color: 0xd9a841, rot: 0.45 },
  ];
  miniGifts.forEach((g) => {
    const box = new THREE.Mesh(
      new THREE.BoxGeometry(g.size[0], g.size[1], g.size[2]),
      new THREE.MeshStandardMaterial({ color: g.color, roughness: 0.35, metalness: 0.15 })
    );
    box.position.set(g.pos[0], g.pos[1], g.pos[2]);
    box.rotation.set(g.rot * 0.5, g.rot, -g.rot * 0.4);
    sackGroup.add(box);
    const rib = new THREE.Mesh(
      new THREE.BoxGeometry(g.size[0] + 0.015, g.size[1] + 0.015, 0.04),
      goldMat
    );
    box.add(rib);
  });

  // Peeking peppermint candy cane
  const caneCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.18, 0.55, 0.18),
    new THREE.Vector3(-0.24, 0.92, 0.24),
    new THREE.Vector3(-0.14, 1.0, 0.26),
    new THREE.Vector3(-0.08, 0.92, 0.25),
  ]);
  sackGroup.add(
    new THREE.Mesh(
      new THREE.TubeGeometry(caneCurve, 14, 0.024, 6, false),
      new THREE.MeshStandardMaterial({ color: 0xf4ecec, roughness: 0.4 })
    )
  );
  sleighGroup.add(sackGroup);

  // ---- SCULPTED REALISTIC SANTA CLAUS ----
  const santa = new THREE.Group();
  santa.position.set(0.24, 0.62, 0);

  // Rounded wool coat torso (jolly belly profile via LatheGeometry)
  const torsoPts = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.34, 0.02),
    new THREE.Vector2(0.37, 0.22),
    new THREE.Vector2(0.34, 0.42),
    new THREE.Vector2(0.26, 0.62),
    new THREE.Vector2(0.16, 0.72),
    new THREE.Vector2(0.0, 0.73),
  ];
  const torso = new THREE.Mesh(new THREE.LatheGeometry(torsoPts, 16), coatRedMat);
  torso.scale.set(1.06, 1.0, 0.96);
  santa.add(torso);

  // Fur trim hem, vertical coat placket & plush shoulder capelet
  const bottomFur = new THREE.Mesh(new THREE.TorusGeometry(0.33, 0.068, 8, 20), furMat);
  bottomFur.rotation.x = Math.PI / 2;
  bottomFur.position.y = 0.06;
  santa.add(bottomFur);

  const frontPlacket = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.56, 0.1), furMat);
  frontPlacket.position.set(0.32, 0.34, 0);
  frontPlacket.rotation.z = 0.14;
  santa.add(frontPlacket);

  const collarFur = new THREE.Mesh(new THREE.TorusGeometry(0.21, 0.072, 10, 20), furMat);
  collarFur.rotation.x = Math.PI / 2;
  collarFur.position.set(0, 0.68, 0);
  santa.add(collarFur);

  // Black leather belt & beveled gleaming gold buckle fitted snugly to coat belly
  const belt = new THREE.Mesh(new THREE.TorusGeometry(0.358, 0.048, 8, 24), leatherMat);
  belt.rotation.x = Math.PI / 2;
  belt.scale.set(1.06, 0.97, 1.0);
  belt.position.set(0, 0.25, 0);
  santa.add(belt);

  const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.13, 0.15), goldMat);
  buckle.position.set(0.39, 0.25, 0);
  santa.add(buckle);
  const buckleInner = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.08, 0.095), leatherMat);
  buckleInner.position.set(0.394, 0.25, 0);
  santa.add(buckleInner);

  // Boots resting neatly forward near dashboard
  for (const bz of [-0.14, 0.14]) {
    const boot = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.085, 0.2, 10), leatherMat);
    boot.rotation.z = Math.PI / 2 - 0.3;
    boot.position.set(0.58, -0.1, bz);
    santa.add(boot);
  }

  // Right arm reaching forward to grip golden reins
  const rightArm = new THREE.Group();
  rightArm.position.set(0.06, 0.59, 0.27);
  const rSleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.088, 0.1, 0.42, 10), coatRedMat);
  rSleeve.rotation.z = -1.25;
  rSleeve.position.set(0.18, -0.06, 0.04);
  rightArm.add(rSleeve);
  const rCuff = new THREE.Mesh(new THREE.TorusGeometry(0.082, 0.032, 8, 14), furMat);
  rCuff.rotation.y = Math.PI / 2;
  rCuff.position.set(0.36, -0.12, 0.05);
  rightArm.add(rCuff);
  const rMitten = new THREE.Mesh(new THREE.SphereGeometry(0.072, 10, 10), leatherMat);
  rMitten.position.set(0.43, -0.13, 0.05);
  rMitten.scale.set(1.15, 0.9, 0.85);
  rightArm.add(rMitten);
  santa.add(rightArm);

  // Left arm raised joyfully (animated waving!)
  const wavingArm = new THREE.Group();
  wavingArm.position.set(0.04, 0.59, -0.28);
  const lSleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.088, 0.1, 0.4, 10), coatRedMat);
  lSleeve.position.set(0.02, 0.18, -0.11);
  lSleeve.rotation.x = -0.5;
  lSleeve.rotation.z = 0.2;
  wavingArm.add(lSleeve);
  const lCuff = new THREE.Mesh(new THREE.TorusGeometry(0.082, 0.032, 8, 14), furMat);
  lCuff.position.set(0.05, 0.34, -0.19);
  lCuff.rotation.x = Math.PI / 2 - 0.5;
  wavingArm.add(lCuff);
  const lMitten = new THREE.Mesh(new THREE.SphereGeometry(0.074, 10, 10), leatherMat);
  lMitten.position.set(0.07, 0.43, -0.23);
  lMitten.scale.set(0.9, 1.2, 0.8);
  wavingArm.add(lMitten);
  santa.add(wavingArm);

  // Detailed Santa head with gold glasses, rosy cheeks, full layered beard & drooping hat
  const santaHead = new THREE.Group();
  santaHead.position.set(0.02, 0.89, 0);

  const headMesh = new THREE.Mesh(new THREE.SphereGeometry(0.2, 16, 14), skinMat);
  headMesh.scale.set(1.02, 1.0, 0.96);
  santaHead.add(headMesh);

  // Rosy nose & cheeks
  const sNose = new THREE.Mesh(new THREE.SphereGeometry(0.048, 10, 10), cheekMat);
  sNose.position.set(0.2, -0.015, 0);
  santaHead.add(sNose);
  for (const side of [-1, 1] as const) {
    const cheek = new THREE.Mesh(new THREE.SphereGeometry(0.046, 8, 8), cheekMat);
    cheek.position.set(0.15, -0.04, side * 0.11);
    cheek.scale.set(0.6, 0.72, 0.9);
    santaHead.add(cheek);

    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.02, 8, 8), eyeMat);
    eye.position.set(0.175, 0.045, side * 0.072);
    santaHead.add(eye);

    // Round gold spectacles
    const lensRim = new THREE.Mesh(new THREE.TorusGeometry(0.042, 0.008, 6, 14), goldMat);
    lensRim.rotation.y = Math.PI / 2;
    lensRim.position.set(0.195, 0.042, side * 0.072);
    santaHead.add(lensRim);

    const brow = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.022, 0.075), furMat);
    brow.position.set(0.18, 0.095, side * 0.072);
    brow.rotation.x = side * 0.16;
    santaHead.add(brow);
  }

  // Layered full fluffy beard
  const beardCore = new THREE.Mesh(new THREE.SphereGeometry(0.185, 12, 10), furMat);
  beardCore.position.set(0.1, -0.15, 0);
  beardCore.scale.set(0.92, 1.18, 1.04);
  santaHead.add(beardCore);
  const beardTip = new THREE.Mesh(new THREE.SphereGeometry(0.125, 10, 8), furMat);
  beardTip.position.set(0.14, -0.31, 0);
  beardTip.scale.set(0.75, 1.05, 0.9);
  santaHead.add(beardTip);
  for (const side of [-1, 1] as const) {
    const mustache = new THREE.Mesh(new THREE.SphereGeometry(0.068, 8, 8), furMat);
    mustache.position.set(0.19, -0.072, side * 0.065);
    mustache.scale.set(0.85, 0.56, 1.32);
    mustache.rotation.x = side * 0.35;
    santaHead.add(mustache);

    const sideBeard = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 8), furMat);
    sideBeard.position.set(0.06, -0.09, side * 0.145);
    sideBeard.scale.set(0.88, 1.15, 0.68);
    santaHead.add(sideBeard);
  }

  // Velvet drooping Santa hat with fluffy brim & pom-pom
  const hatBrim = new THREE.Mesh(new THREE.TorusGeometry(0.205, 0.056, 10, 20), furMat);
  hatBrim.rotation.x = Math.PI / 2 - 0.15;
  hatBrim.position.set(-0.02, 0.12, 0);
  santaHead.add(hatBrim);

  const hatTip = new THREE.Group();
  const hatCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.02, 0.14, 0),
    new THREE.Vector3(-0.1, 0.34, 0),
    new THREE.Vector3(-0.26, 0.42, 0.02),
    new THREE.Vector3(-0.38, 0.32, 0.04),
  ]);
  const hatBase = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.44, 14), coatRedMat);
  hatBase.position.set(-0.08, 0.31, 0);
  hatBase.rotation.z = 0.48;
  hatTip.add(hatBase);
  hatTip.add(new THREE.Mesh(new THREE.TubeGeometry(hatCurve, 12, 0.09, 10, false), coatRedMat));

  const pom = new THREE.Mesh(new THREE.SphereGeometry(0.078, 10, 10), furMat);
  pom.position.set(-0.39, 0.3, 0.04);
  hatTip.add(pom);
  santaHead.add(hatTip);

  santa.add(santaHead);
  sleighGroup.add(santa);
  santaRig.add(sleighGroup);

  // ---- 5-REINDEER ARTICULATED TEAM ----
  const reindeer: ReindeerRig[] = [];
  const reindeerMats = {
    belly: furMat,
    antler: new THREE.MeshStandardMaterial({ color: 0xd6c09d, roughness: 0.72 }),
    hoof: leatherMat,
    collar: new THREE.MeshStandardMaterial({ color: 0x991829, roughness: 0.6 }),
    gold: goldMat,
    eye: eyeMat,
    noseDark: new THREE.MeshStandardMaterial({ color: 0x221512, roughness: 0.32 }),
    glowTex: glowSpriteTex,
  };
  const harnessMat = new THREE.LineBasicMaterial({ color: 0xf0c96b });

  const offsets = [
    { x: 2.95, y: 0.62, z: -0.62, isLead: false, coat: 0x6f4326 },
    { x: 2.95, y: 0.62, z: 0.62, isLead: false, coat: 0x7a4b2c },
    { x: 4.75, y: 0.74, z: -0.58, isLead: false, coat: 0x683e23 },
    { x: 4.75, y: 0.74, z: 0.58, isLead: false, coat: 0x805131 },
    { x: 6.45, y: 0.9, z: 0.0, isLead: true, coat: 0x774727 },
  ];

  let rudolphHalo: THREE.Sprite | null = null;
  offsets.forEach((off, idx) => {
    const built = buildRealisticReindeer(off.isLead, off.coat, reindeerMats);
    built.group.position.set(off.x, off.y, off.z);
    if (built.rudolphHalo) rudolphHalo = built.rudolphHalo;

    // Graceful taut leather-gold traces connecting back to sleigh whiffletree or prior pair
    const anchorX = idx < 2 ? 1.38 : offsets[idx - 2].x + 0.35;
    const anchorY = idx < 2 ? 0.52 : offsets[idx - 2].y + 0.16;
    const anchorZ = idx < 2 ? off.z * 0.7 : offsets[idx - 2].z * 0.95;

    const traceCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(anchorX, anchorY, anchorZ),
      new THREE.Vector3((anchorX + off.x) * 0.5, (anchorY + off.y) * 0.5 - 0.1, (anchorZ + off.z) * 0.5),
      new THREE.Vector3(off.x + 0.34, off.y + 0.12, off.z),
    ]);
    santaRig.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(traceCurve.getPoints(10)), harnessMat));

    // Reins looping gently from Santa's right gloved hand up to reindeer collar rings
    if (idx < 2 || off.isLead) {
      const reinCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0.73, 1.11, 0.32),
        new THREE.Vector3(off.x * 0.52, off.y + 0.55, off.z * 0.6),
        new THREE.Vector3(off.x + 0.56, off.y + 0.48, off.z),
      ]);
      santaRig.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(reinCurve.getPoints(12)), harnessMat));
    }

    santaRig.add(built.group);
    reindeer.push({
      group: built.group,
      legs: built.legs,
      headGroup: built.headGroup,
      baseY: off.y,
      phase: idx * 1.15,
    });
  });

  // Generous invisible hit volume for clicking Santa
  const hitMesh = new THREE.Mesh(
    new THREE.BoxGeometry(8.8, 2.5, 2.6),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  hitMesh.position.set(2.5, 1.0, 0);
  santaRig.add(hitMesh);
  interactables.push({
    hitMesh,
    kind: 'santa',
    index: 0,
    label: "Santa's Flying Sleigh",
  });

  return {
    group: santaRig,
    reindeer,
    wavingArm,
    santaHead,
    hatTip,
    rudolphHalo,
  };
}

export function createPineForest(
  count: number,
  castShadows: boolean,
  barkTex?: THREE.CanvasTexture
): THREE.Group {
  const forest = new THREE.Group();

  // Multi-tier sculpted evergreen instanced forest!
  const trunkGeo = new THREE.CylinderGeometry(0.16, 0.28, 1.5, 8);
  const trunkMat = new THREE.MeshStandardMaterial({
    map: barkTex,
    color: barkTex ? 0xffffff : 0x3b2416,
    roughness: 0.94,
  });
  const lowBoughGeo = createScallopedBoughGeometry(1.75, 2.35, 14, 7, 0.24);
  const midBoughGeo = createScallopedBoughGeometry(1.32, 2.1, 12, 6, 0.22);
  const topBoughGeo = createScallopedBoughGeometry(0.86, 1.75, 10, 5, 0.18);
  const boughMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.88,
  });
  const snowTopGeo = createScallopedBoughGeometry(0.64, 0.95, 10, 5, 0.12);
  const snowMat = new THREE.MeshStandardMaterial({ color: 0xe6f2ff, roughness: 0.78 });

  const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, count);
  const lowTiers = new THREE.InstancedMesh(lowBoughGeo, boughMat, count);
  const midTiers = new THREE.InstancedMesh(midBoughGeo, boughMat, count);
  const topTiers = new THREE.InstancedMesh(topBoughGeo, boughMat, count);
  const snowCaps = new THREE.InstancedMesh(snowTopGeo, snowMat, count);
  lowTiers.castShadow = castShadows;
  midTiers.castShadow = castShadows;
  trunks.frustumCulled = false;
  lowTiers.frustumCulled = false;
  midTiers.frustumCulled = false;
  topTiers.frustumCulled = false;
  snowCaps.frustumCulled = false;

  const dummy = new THREE.Object3D();
  const palette = [0x07241a, 0x0a2e22, 0x0d3627, 0x061f16, 0x0f3b2b];
  const color = new THREE.Color();

  let placed = 0;
  let attempt = 0;
  while (placed < count && attempt < count * 6) {
    attempt++;
    const angle = (attempt * 2.39996) % (Math.PI * 2);
    const radius = 10.6 + ((attempt * 1.73) % 27);
    const x = Math.cos(angle) * radius;
    const z = Math.sin(angle) * radius;

    if (z > 2 && Math.abs(x) < 9.5) continue;
    if (Math.hypot(x + 7.6, z + 4.2) < 5.9) continue;
    if (Math.hypot(x - 5.4, z - 3.1) < 3.4) continue;
    if (Math.hypot(x - 11.2, z + 7.5) < 4.0) continue;
    if (Math.hypot(x + 13.5, z + 10.2) < 3.6) continue;
    if (Math.hypot(x - 6.4, z + 14.8) < 3.6) continue;

    const y = groundHeightAt(x, z);
    const scale = 0.78 + ((attempt * 37) % 100) / 145;
    const yaw = attempt * 0.7;

    dummy.position.set(x, y + 0.65 * scale, z);
    dummy.rotation.set(0, yaw, 0);
    dummy.scale.setScalar(scale);
    dummy.updateMatrix();
    trunks.setMatrixAt(placed, dummy.matrix);

    const hStretch = scale * (0.94 + (placed % 4) * 0.08);
    dummy.position.set(x, y + 2.05 * scale, z);
    dummy.scale.set(scale, hStretch, scale);
    dummy.updateMatrix();
    lowTiers.setMatrixAt(placed, dummy.matrix);

    dummy.position.set(x, y + 3.15 * scale, z);
    dummy.rotation.set(0, yaw + 0.5, 0);
    dummy.scale.set(scale, hStretch, scale);
    dummy.updateMatrix();
    midTiers.setMatrixAt(placed, dummy.matrix);

    dummy.position.set(x, y + 4.18 * scale, z);
    dummy.rotation.set(0, yaw + 1.0, 0);
    dummy.scale.set(scale, hStretch, scale);
    dummy.updateMatrix();
    topTiers.setMatrixAt(placed, dummy.matrix);

    dummy.position.set(x, y + 4.65 * scale, z);
    dummy.rotation.set(0, yaw + 1.0, 0);
    dummy.scale.set(scale * 0.98, hStretch * 0.92, scale * 0.98);
    dummy.updateMatrix();
    snowCaps.setMatrixAt(placed, dummy.matrix);

    color.setHex(palette[placed % palette.length]);
    lowTiers.setColorAt(placed, color);
    midTiers.setColorAt(placed, color);
    topTiers.setColorAt(placed, color);
    placed++;
  }

  [trunks, lowTiers, midTiers, topTiers, snowCaps].forEach((m) => {
    m.count = placed;
    m.instanceMatrix.needsUpdate = true;
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
  });

  forest.add(trunks, lowTiers, midTiers, topTiers, snowCaps);
  return forest;
}

export function createDistantVillageCottages(
  windowTex: THREE.CanvasTexture,
  woodTex?: THREE.CanvasTexture,
  stoneTex?: THREE.CanvasTexture,
  glowSpriteTex?: THREE.Texture,
  warmPoolTex?: THREE.CanvasTexture
): THREE.Group {
  const village = new THREE.Group();
  const spots = [
    { x: 11.2, z: -7.5, rot: -0.62, scale: 0.94 },
    { x: -13.5, z: -10.2, rot: 0.85, scale: 0.82 },
    { x: 6.4, z: -14.8, rot: -0.25, scale: 0.78 },
  ];

  const wallMat = new THREE.MeshStandardMaterial({
    map: woodTex,
    color: woodTex ? 0xe5d3c5 : 0x4b3526,
    roughness: 0.9,
  });
  const plinthMat = new THREE.MeshStandardMaterial({
    map: stoneTex,
    color: stoneTex ? 0xffffff : 0x4a5260,
    roughness: 0.92,
  });
  const trimMat = new THREE.MeshStandardMaterial({ color: 0x2c1b12, roughness: 0.88 });
  const roofSnowMat = new THREE.MeshStandardMaterial({ color: 0xe7f2ff, roughness: 0.78 });
  const winMat = new THREE.MeshBasicMaterial({ map: windowTex });

  const cRoofShape = new THREE.Shape();
  cRoofShape.moveTo(-2.15, 0);
  cRoofShape.lineTo(0, 1.55);
  cRoofShape.lineTo(2.15, 0);
  cRoofShape.closePath();
  const cRoofGeo = new THREE.ExtrudeGeometry(cRoofShape, { depth: 3.1, bevelEnabled: false });
  cRoofGeo.center();

  spots.forEach((s) => {
    const c = new THREE.Group();
    const y = groundHeightAt(s.x, s.z);
    c.position.set(s.x, y, s.z);
    c.rotation.y = s.rot;
    c.scale.setScalar(s.scale);

    const plinth = new THREE.Mesh(new THREE.BoxGeometry(3.45, 0.36, 2.75), plinthMat);
    plinth.position.y = 0.18;
    const body = new THREE.Mesh(new THREE.BoxGeometry(3.2, 1.9, 2.5), wallMat);
    body.position.y = 1.28;

    const roof = new THREE.Mesh(cRoofGeo, trimMat);
    roof.position.y = 2.98;
    roof.rotation.y = Math.PI / 2;
    c.add(plinth, body, roof);

    for (const dir of [-1, 1]) {
      const slab = new THREE.Mesh(new THREE.BoxGeometry(3.55, 0.24, 2.65), roofSnowMat);
      slab.position.set(0, 3.04, dir * 0.92);
      slab.rotation.x = dir * 0.62;
      c.add(slab);
    }
    const rCap = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 3.55, 8), roofSnowMat);
    rCap.rotation.z = Math.PI / 2;
    rCap.position.set(0, 3.82, 0);
    c.add(rCap);

    const chim = new THREE.Mesh(new THREE.BoxGeometry(0.54, 1.55, 0.54), plinthMat);
    chim.position.set(0.95, 3.45, -0.55);
    c.add(chim);

    const win1 = new THREE.Mesh(new THREE.PlaneGeometry(0.75, 0.72), winMat);
    win1.position.set(-0.78, 1.38, 1.27);
    const win2 = new THREE.Mesh(new THREE.PlaneGeometry(0.75, 0.72), winMat);
    win2.position.set(0.78, 1.38, 1.27);
    const winSide = new THREE.Mesh(new THREE.PlaneGeometry(0.72, 0.72), winMat);
    winSide.position.set(1.62, 1.38, 0);
    winSide.rotation.y = Math.PI / 2;
    const door = new THREE.Mesh(
      new THREE.BoxGeometry(0.66, 1.2, 0.08),
      new THREE.MeshStandardMaterial({ color: 0x5c1a24, roughness: 0.7 })
    );
    door.position.set(0, 0.96, 1.26);

    c.add(win1, win2, winSide, door);
    village.add(c);
  });

  // Ornate Victorian wrought-iron street lamps with warm halos & snow pools
  const ironMat = new THREE.MeshStandardMaterial({
    color: 0x1a2029,
    metalness: 0.85,
    roughness: 0.3,
  });
  const copperMat = new THREE.MeshStandardMaterial({
    color: 0x3b2a1e,
    metalness: 0.65,
    roughness: 0.38,
  });
  const lampGlow = new THREE.MeshBasicMaterial({ color: 0xffe296 });
  const posts = [
    { x: -4.25, z: 5.2 },
    { x: 3.3, z: 5.1 },
    { x: -5.4, z: -0.6 },
    { x: 6.2, z: -2.2 },
  ];
  posts.forEach((p) => {
    const lp = new THREE.Group();
    lp.position.set(p.x, groundHeightAt(p.x, p.z), p.z);

    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.2, 0.48, 8), ironMat);
    base.position.y = 0.24;
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.078, 2.35, 8), ironMat);
    pole.position.y = 1.48;
    const collar = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.024, 6, 12), ironMat);
    collar.rotation.x = Math.PI / 2;
    collar.position.y = 2.52;
    const lampGlass = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.12, 0.34, 6), lampGlow);
    lampGlass.position.y = 2.74;
    const cap = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.18, 6), copperMat);
    cap.position.y = 2.98;
    const capSnow = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 6), roofSnowMat);
    capSnow.scale.set(1.3, 0.45, 1.3);
    capSnow.position.y = 3.04;

    lp.add(base, pole, collar, lampGlass, cap, capSnow);

    if (glowSpriteTex) {
      const halo = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: glowSpriteTex,
          color: 0xffd578,
          transparent: true,
          opacity: 0.72,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      halo.position.y = 2.76;
      halo.scale.set(1.9, 1.9, 1);
      lp.add(halo);
    }

    if (warmPoolTex) {
      const pool = new THREE.Mesh(
        new THREE.PlaneGeometry(3.8, 3.8),
        new THREE.MeshBasicMaterial({
          map: warmPoolTex,
          transparent: true,
          opacity: 0.42,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      pool.rotation.x = -Math.PI / 2;
      pool.position.y = 0.04;
      lp.add(pool);
    }

    village.add(lp);
  });

  // Curved snow-dusted cobblestone path connecting front plaza to cabin & tree
  const stoneCount = 16;
  const pathStoneGeo = new THREE.CylinderGeometry(0.45, 0.5, 0.08, 7);
  const pathStones = new THREE.InstancedMesh(pathStoneGeo, plinthMat, stoneCount);
  const dummy = new THREE.Object3D();
  const pathCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.2, 0, 8.6),
    new THREE.Vector3(-0.9, 0, 6.2),
    new THREE.Vector3(-1.8, 0, 4.1),
    new THREE.Vector3(-3.8, 0, 2.0),
    new THREE.Vector3(-5.8, 0, -0.8),
  ]);
  for (let i = 0; i < stoneCount; i++) {
    const pt = pathCurve.getPoint(i / (stoneCount - 1));
    const jitterX = Math.sin(i * 4.3) * 0.22;
    const jitterZ = Math.cos(i * 2.9) * 0.14;
    const px = pt.x + jitterX;
    const pz = pt.z + jitterZ;
    dummy.position.set(px, groundHeightAt(px, pz) + 0.02, pz);
    dummy.rotation.set(0, i * 0.85, 0);
    const sx = 0.72 + (i % 3) * 0.2;
    dummy.scale.set(sx, 1, sx * 0.82);
    dummy.updateMatrix();
    pathStones.setMatrixAt(i, dummy.matrix);
  }
  pathStones.instanceMatrix.needsUpdate = true;
  village.add(pathStones);

  // Rustic wooden split-rail fence near cabin edge with snow tufts
  const fenceMat = new THREE.MeshStandardMaterial({ color: 0x4b3120, roughness: 0.9 });
  const buildFenceSegment = (x1: number, z1: number, x2: number, z2: number, postsCount: number) => {
    for (let i = 0; i < postsCount; i++) {
      const t = i / (postsCount - 1);
      const px = THREE.MathUtils.lerp(x1, x2, t);
      const pz = THREE.MathUtils.lerp(z1, z2, t);
      const py = groundHeightAt(px, pz);
      const fPost = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.075, 0.95, 6), fenceMat);
      fPost.position.set(px, py + 0.45, pz);
      village.add(fPost);
      const tuft = new THREE.Mesh(new THREE.SphereGeometry(0.09, 6, 5), roofSnowMat);
      tuft.scale.set(1.1, 0.5, 1.1);
      tuft.position.set(px, py + 0.95, pz);
      village.add(tuft);
    }
    const len = Math.hypot(x2 - x1, z2 - z1);
    const midX = (x1 + x2) / 2;
    const midZ = (z1 + z2) / 2;
    const midY = groundHeightAt(midX, midZ);
    const yaw = Math.atan2(-(z2 - z1), x2 - x1);
    for (const ry of [0.38, 0.72]) {
      const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, len, 6), fenceMat);
      rail.rotation.z = Math.PI / 2;
      rail.rotation.y = yaw;
      rail.position.set(midX, midY + ry, midZ);
      village.add(rail);
    }
  };
  buildFenceSegment(-10.8, 0.4, -7.2, 2.2, 4);
  buildFenceSegment(7.8, 0.8, 10.6, -1.2, 4);

  // Charming classic snowman beside the front right path
  const snowman = new THREE.Group();
  const smX = 2.85;
  const smZ = 3.25;
  snowman.position.set(smX, groundHeightAt(smX, smZ), smZ);
  snowman.rotation.y = -0.5;
  const b1 = new THREE.Mesh(new THREE.SphereGeometry(0.46, 12, 10), roofSnowMat);
  b1.position.y = 0.38;
  const b2 = new THREE.Mesh(new THREE.SphereGeometry(0.32, 12, 10), roofSnowMat);
  b2.position.y = 0.96;
  const b3 = new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 10), roofSnowMat);
  b3.position.y = 1.38;
  const scarf = new THREE.Mesh(
    new THREE.TorusGeometry(0.22, 0.048, 8, 14),
    new THREE.MeshStandardMaterial({ color: 0xa61d2f, roughness: 0.85 })
  );
  scarf.rotation.x = Math.PI / 2;
  scarf.position.y = 1.22;
  const carrot = new THREE.Mesh(
    new THREE.ConeGeometry(0.04, 0.22, 6),
    new THREE.MeshStandardMaterial({ color: 0xe66e22, roughness: 0.7 })
  );
  carrot.rotation.x = Math.PI / 2;
  carrot.position.set(0, 1.38, 0.26);
  const hatBrim = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.26, 0.04, 12), ironMat);
  hatBrim.position.y = 1.56;
  const hatTop = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.17, 0.28, 12), ironMat);
  hatTop.position.y = 1.71;
  snowman.add(b1, b2, b3, scarf, carrot, hatBrim, hatTop);
  village.add(snowman);

  return village;
}

