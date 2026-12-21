import * as THREE from 'three';

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function createSnowSparkleBumpTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const rand = mulberry32(1225);

  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, size, size);

  // Soft snow drifts
  for (let i = 0; i < 42; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 18 + rand() * 44;
    const grad = ctx.createRadialGradient(x, y, 0, x, y, r);
    const v = 135 + Math.floor(rand() * 55);
    grad.addColorStop(0, `rgba(${v},${v},${v},0.35)`);
    grad.addColorStop(1, 'rgba(128,128,128,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Fine crystalline speckles
  for (let i = 0; i < 900; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const brightness = 185 + Math.floor(rand() * 70);
    ctx.fillStyle = `rgb(${brightness},${brightness},${brightness})`;
    ctx.fillRect(x, y, 1.5, 1.5);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(8, 8);
  tex.needsUpdate = true;
  return tex;
}

export function createWoodLogTexture(maxAniso = 4): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const rand = mulberry32(773);

  ctx.fillStyle = '#4e3120';
  ctx.fillRect(0, 0, size, size);

  const plankHeight = size / 8;
  for (let row = 0; row < 8; row++) {
    const y = row * plankHeight;
    const shade = 68 + Math.floor(rand() * 28);
    ctx.fillStyle = `rgb(${shade + 22}, ${shade - 4}, ${shade - 22})`;
    ctx.fillRect(0, y + 2, size, plankHeight - 4);

    // Subtle grain streaks
    for (let s = 0; s < 14; s++) {
      ctx.fillStyle = `rgba(30, 14, 6, ${0.08 + rand() * 0.16})`;
      ctx.fillRect(0, y + 3 + rand() * (plankHeight - 6), size, 1.5);
    }

    // Dark mortar / chink seam
    ctx.fillStyle = '#24140c';
    ctx.fillRect(0, y, size, 3);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = maxAniso;
  tex.needsUpdate = true;
  return tex;
}

export function createWindowGlowTexture(maxAniso = 4): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createRadialGradient(size * 0.5, size * 0.45, 6, size * 0.5, size * 0.5, size * 0.72);
  grad.addColorStop(0, '#fff3c4');
  grad.addColorStop(0.55, '#f6b856');
  grad.addColorStop(1, '#c46a1c');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  // Mullion crossbars
  ctx.fillStyle = '#331d10';
  ctx.fillRect(size * 0.46, 0, size * 0.08, size);
  ctx.fillRect(0, size * 0.46, size, size * 0.08);
  ctx.lineWidth = 8;
  ctx.strokeStyle = '#331d10';
  ctx.strokeRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  tex.needsUpdate = true;
  return tex;
}

export function createSoftGlowSpriteTexture(): THREE.CanvasTexture {
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.3, 'rgba(245,250,255,0.85)');
  grad.addColorStop(0.65, 'rgba(200,228,255,0.28)');
  grad.addColorStop(1, 'rgba(180,220,255,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createSnowflakeSpriteTexture(): THREE.CanvasTexture {
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.translate(size / 2, size / 2);

  const grad = ctx.createRadialGradient(0, 0, 0, 0, 0, size * 0.48);
  grad.addColorStop(0, 'rgba(255,255,255,0.98)');
  grad.addColorStop(0.5, 'rgba(220,240,255,0.55)');
  grad.addColorStop(1, 'rgba(220,240,255,0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(0, 0, size * 0.48, 0, Math.PI * 2);
  ctx.fill();

  // Delicate 6-arm crystal glint
  ctx.strokeStyle = 'rgba(255,255,255,0.88)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 6; i++) {
    ctx.save();
    ctx.rotate((i * Math.PI) / 3);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, -size * 0.34);
    ctx.moveTo(0, -size * 0.18);
    ctx.lineTo(-5, -size * 0.25);
    ctx.moveTo(0, -size * 0.18);
    ctx.lineTo(5, -size * 0.25);
    ctx.stroke();
    ctx.restore();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(size / 2, size / 2, 4, size / 2, size / 2, size / 2);
  grad.addColorStop(0, 'rgba(2, 8, 22, 0.72)');
  grad.addColorStop(0.55, 'rgba(2, 8, 22, 0.28)');
  grad.addColorStop(1, 'rgba(2, 8, 22, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createStoneTexture(maxAniso = 4): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const rand = mulberry32(4099);

  // Dark snowy mortar base
  ctx.fillStyle = '#313845';
  ctx.fillRect(0, 0, size, size);

  const rows = 6;
  const rowH = size / rows;
  for (let r = 0; r < rows; r++) {
    const offset = r % 2 === 0 ? 0 : 28;
    let x = -offset;
    while (x < size) {
      const w = 44 + Math.floor(rand() * 34);
      const tone = 78 + Math.floor(rand() * 44);
      const warm = Math.floor(rand() * 14);
      ctx.fillStyle = `rgb(${tone + warm}, ${tone + Math.floor(warm * 0.5)}, ${tone + 6})`;
      ctx.beginPath();
      ctx.roundRect(x + 2, r * rowH + 2, w - 4, rowH - 4, 5);
      ctx.fill();

      // Subtle snow frost dusting along top edge of stones
      if (rand() > 0.52) {
        ctx.fillStyle = 'rgba(220,235,252,0.16)';
        ctx.fillRect(x + 5, r * rowH + 3, w - 10, 4);
      }
      x += w;
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = maxAniso;
  tex.needsUpdate = true;
  return tex;
}

export function createBarkTexture(maxAniso = 4): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const rand = mulberry32(991);

  ctx.fillStyle = '#3a2315';
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 65; i++) {
    const x = rand() * size;
    const w = 3 + rand() * 8;
    const tone = 38 + Math.floor(rand() * 36);
    ctx.fillStyle = `rgba(${tone + 26}, ${tone + 8}, ${tone - 6}, 0.72)`;
    ctx.fillRect(x, 0, w, size);
  }
  for (let i = 0; i < 90; i++) {
    const x = rand() * size;
    const y = rand() * size;
    ctx.fillStyle = 'rgba(18, 9, 4, 0.45)';
    ctx.fillRect(x, y, 2, 18 + rand() * 36);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = maxAniso;
  tex.needsUpdate = true;
  return tex;
}

export function createWarmPoolTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(size / 2, size / 2, 2, size / 2, size / 2, size / 2);
  grad.addColorStop(0, 'rgba(255, 206, 118, 0.62)');
  grad.addColorStop(0.45, 'rgba(255, 178, 84, 0.24)');
  grad.addColorStop(1, 'rgba(255, 160, 60, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

