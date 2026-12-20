import * as THREE from 'three';

export interface ProceduralTextureBundle {
  steelMap: THREE.CanvasTexture;
  steelRoughnessMap: THREE.CanvasTexture;
  steelBumpMap: THREE.CanvasTexture;
  concreteMap: THREE.CanvasTexture;
  concreteRoughnessMap: THREE.CanvasTexture;
  concreteBumpMap: THREE.CanvasTexture;
  weldBeadBumpMap: THREE.CanvasTexture;
  weldBeadRoughnessMap: THREE.CanvasTexture;
  waterBumpMap: THREE.CanvasTexture;
  arcCoronaMap: THREE.CanvasTexture;
  sparkDiscMap: THREE.CanvasTexture;
  smokePuffMap: THREE.CanvasTexture;
  dispose: () => void;
}

function createPrng(seedInit: number): () => number {
  let seed = seedInit % 2147483647;
  if (seed <= 0) seed += 2147483646;
  return () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
}

/**
 * Generates 100% offline deterministic Procedural PBR CanvasTextures
 * (Mill-scale rolled carbon steel, ringwall concrete, chevron weld ripples,
 * hydrostatic water waves, plasma arc corona, sparks, and weld fume wisps).
 */
export function createProceduralTextures(): ProceduralTextureBundle {
  // 1. Mill-Scale Rolled Carbon Steel (Albedo, Roughness, Bump)
  const sSize = 512;
  const sMapCv = document.createElement('canvas');
  const sRoughCv = document.createElement('canvas');
  const sBumpCv = document.createElement('canvas');
  sMapCv.width = sRoughCv.width = sBumpCv.width = sSize;
  sMapCv.height = sRoughCv.height = sBumpCv.height = sSize;

  const sMapCtx = sMapCv.getContext('2d');
  const sRoughCtx = sRoughCv.getContext('2d');
  const sBumpCtx = sBumpCv.getContext('2d');
  const randSteel = createPrng(4099);

  if (sMapCtx && sRoughCtx && sBumpCtx) {
    sMapCtx.fillStyle = '#535b65';
    sMapCtx.fillRect(0, 0, sSize, sSize);
    sRoughCtx.fillStyle = '#787878';
    sRoughCtx.fillRect(0, 0, sSize, sSize);
    sBumpCtx.fillStyle = '#808080';
    sBumpCtx.fillRect(0, 0, sSize, sSize);

    // Mill-scale oxide mottling patches
    for (let i = 0; i < 340; i++) {
      const x = randSteel() * sSize;
      const y = randSteel() * sSize;
      const rx = 18 + randSteel() * 68;
      const ry = 8 + randSteel() * 26;
      const shade = Math.floor(66 + randSteel() * 38);
      const blueShift = Math.floor(shade * 1.09);
      sMapCtx.fillStyle = `rgba(${shade}, ${Math.floor(shade * 1.04)}, ${blueShift}, 0.16)`;
      sMapCtx.beginPath();
      sMapCtx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
      sMapCtx.fill();

      const rVal = Math.floor(92 + randSteel() * 78);
      sRoughCtx.fillStyle = `rgba(${rVal}, ${rVal}, ${rVal}, 0.22)`;
      sRoughCtx.beginPath();
      sRoughCtx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
      sRoughCtx.fill();
    }

    // Horizontal hot-rolling streaks & micro-scratches
    for (let y = 0; y < sSize; y++) {
      const band = Math.floor(78 + randSteel() * 24);
      sMapCtx.fillStyle = `rgba(${band}, ${band + 4}, ${band + 9}, 0.18)`;
      sMapCtx.fillRect(0, y, sSize, 1);

      const bLine = Math.floor(116 + randSteel() * 26);
      sBumpCtx.fillStyle = `rgb(${bLine}, ${bLine}, ${bLine})`;
      sBumpCtx.fillRect(0, y, sSize, 1);
    }

    for (let i = 0; i < 650; i++) {
      const x = randSteel() * sSize;
      const y = randSteel() * sSize;
      const w = 14 + randSteel() * 90;
      const hi = randSteel() > 0.45 ? 168 : 92;
      sBumpCtx.fillStyle = `rgba(${hi}, ${hi}, ${hi}, 0.34)`;
      sBumpCtx.fillRect(x, y, w, 1);
      sRoughCtx.fillStyle = `rgba(${255 - hi}, ${255 - hi}, ${255 - hi}, 0.24)`;
      sRoughCtx.fillRect(x, y, w, 1);
    }
  }

  const steelMap = new THREE.CanvasTexture(sMapCv);
  steelMap.colorSpace = THREE.SRGBColorSpace;
  const steelRoughnessMap = new THREE.CanvasTexture(sRoughCv);
  const steelBumpMap = new THREE.CanvasTexture(sBumpCv);
  for (const t of [steelMap, steelRoughnessMap, steelBumpMap]) {
    t.wrapS = THREE.RepeatWrapping;
    t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(4, 2);
    t.needsUpdate = true;
  }

  // 2. Concrete Ringwall Foundation (Albedo, Roughness, Bump)
  const cSize = 256;
  const cMapCv = document.createElement('canvas');
  const cRoughCv = document.createElement('canvas');
  const cBumpCv = document.createElement('canvas');
  cMapCv.width = cRoughCv.width = cBumpCv.width = cSize;
  cMapCv.height = cRoughCv.height = cBumpCv.height = cSize;

  const cMapCtx = cMapCv.getContext('2d');
  const cRoughCtx = cRoughCv.getContext('2d');
  const cBumpCtx = cBumpCv.getContext('2d');
  const randConc = createPrng(8191);

  if (cMapCtx && cRoughCtx && cBumpCtx) {
    cMapCtx.fillStyle = '#5c6064';
    cMapCtx.fillRect(0, 0, cSize, cSize);
    cRoughCtx.fillStyle = '#d4d4d4';
    cRoughCtx.fillRect(0, 0, cSize, cSize);
    cBumpCtx.fillStyle = '#808080';
    cBumpCtx.fillRect(0, 0, cSize, cSize);

    for (let i = 0; i < 2400; i++) {
      const x = Math.floor(randConc() * cSize);
      const y = Math.floor(randConc() * cSize);
      const sz = 1 + Math.floor(randConc() * 2.5);
      const g = Math.floor(68 + randConc() * 54);
      cMapCtx.fillStyle = `rgba(${g}, ${g + 1}, ${g + 2}, 0.55)`;
      cMapCtx.fillRect(x, y, sz, sz);
      const b = Math.floor(75 + randConc() * 110);
      cBumpCtx.fillStyle = `rgba(${b}, ${b}, ${b}, 0.55)`;
      cBumpCtx.fillRect(x, y, sz, sz);
    }

    // Subtle vertical formwork seam lines
    for (let x = 0; x < cSize; x += 64) {
      cMapCtx.fillStyle = 'rgba(38, 40, 44, 0.35)';
      cMapCtx.fillRect(x, 0, 2, cSize);
      cBumpCtx.fillStyle = 'rgba(42, 42, 42, 0.65)';
      cBumpCtx.fillRect(x, 0, 2, cSize);
    }
  }

  const concreteMap = new THREE.CanvasTexture(cMapCv);
  concreteMap.colorSpace = THREE.SRGBColorSpace;
  const concreteRoughnessMap = new THREE.CanvasTexture(cRoughCv);
  const concreteBumpMap = new THREE.CanvasTexture(cBumpCv);
  for (const t of [concreteMap, concreteRoughnessMap, concreteBumpMap]) {
    t.wrapS = THREE.RepeatWrapping;
    t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(10, 1);
    t.needsUpdate = true;
  }

  // 3. Rippled Weld Bead (Chevron / Herringbone Solidification Map)
  const wW = 256;
  const wH = 64;
  const wBumpCv = document.createElement('canvas');
  const wRoughCv = document.createElement('canvas');
  wBumpCv.width = wRoughCv.width = wW;
  wBumpCv.height = wRoughCv.height = wH;
  const wBumpCtx = wBumpCv.getContext('2d');
  const wRoughCtx = wRoughCv.getContext('2d');

  if (wBumpCtx && wRoughCtx) {
    const bumpImg = wBumpCtx.createImageData(wW, wH);
    const roughImg = wRoughCtx.createImageData(wW, wH);
    for (let y = 0; y < wH; y++) {
      const ny = (y / (wH - 1)) * 2 - 1; // -1..1 across bead width
      const crown = Math.max(0, 1 - ny * ny);
      const chevronOffset = Math.pow(Math.abs(ny), 1.55) * 2.2;
      for (let x = 0; x < wW; x++) {
        const nx = (x / wW) * Math.PI * 2 * 18; // 18 chevron cycles per tile
        const ripple = 0.5 + 0.5 * Math.cos(nx - chevronOffset * 5.0);
        const hVal = Math.floor(Math.min(255, Math.max(0, (crown * 0.72 + crown * ripple * 0.28) * 255)));
        const rVal = Math.floor(90 + (1 - ripple) * 75);
        const idx = (y * wW + x) * 4;
        bumpImg.data[idx] = bumpImg.data[idx + 1] = bumpImg.data[idx + 2] = hVal;
        bumpImg.data[idx + 3] = 255;
        roughImg.data[idx] = roughImg.data[idx + 1] = roughImg.data[idx + 2] = rVal;
        roughImg.data[idx + 3] = 255;
      }
    }
    wBumpCtx.putImageData(bumpImg, 0, 0);
    wRoughCtx.putImageData(roughImg, 0, 0);
  }

  const weldBeadBumpMap = new THREE.CanvasTexture(wBumpCv);
  const weldBeadRoughnessMap = new THREE.CanvasTexture(wRoughCv);
  for (const t of [weldBeadBumpMap, weldBeadRoughnessMap]) {
    t.wrapS = THREE.RepeatWrapping;
    t.wrapT = THREE.ClampToEdgeWrapping;
    t.repeat.set(14, 1);
    t.needsUpdate = true;
  }

  // 4. Hydrostatic Test Water Wave Bump Map
  const wtSize = 256;
  const wtCv = document.createElement('canvas');
  wtCv.width = wtCv.height = wtSize;
  const wtCtx = wtCv.getContext('2d');
  if (wtCtx) {
    const img = wtCtx.createImageData(wtSize, wtSize);
    for (let y = 0; y < wtSize; y++) {
      for (let x = 0; x < wtSize; x++) {
        const u = (x / wtSize) * Math.PI * 2;
        const v = (y / wtSize) * Math.PI * 2;
        const wave =
          0.5 +
          0.22 * Math.sin(u * 4 + v * 2) +
          0.16 * Math.cos(u * 3 - v * 5) +
          0.12 * Math.sin(u * 8 + v * 7);
        const c = Math.floor(Math.max(0, Math.min(255, wave * 255)));
        const idx = (y * wtSize + x) * 4;
        img.data[idx] = img.data[idx + 1] = img.data[idx + 2] = c;
        img.data[idx + 3] = 255;
      }
    }
    wtCtx.putImageData(img, 0, 0);
  }
  const waterBumpMap = new THREE.CanvasTexture(wtCv);
  waterBumpMap.wrapS = THREE.RepeatWrapping;
  waterBumpMap.wrapT = THREE.RepeatWrapping;
  waterBumpMap.repeat.set(3, 3);
  waterBumpMap.needsUpdate = true;

  // 5. Welding Arc Plasma Corona Sprite Texture
  const arcCv = document.createElement('canvas');
  arcCv.width = arcCv.height = 128;
  const arcCtx = arcCv.getContext('2d');
  if (arcCtx) {
    const g = arcCtx.createRadialGradient(64, 64, 2, 64, 64, 64);
    g.addColorStop(0.0, 'rgba(255, 255, 255, 1.0)');
    g.addColorStop(0.18, 'rgba(205, 242, 255, 0.92)');
    g.addColorStop(0.42, 'rgba(92, 198, 255, 0.46)');
    g.addColorStop(0.72, 'rgba(56, 128, 245, 0.14)');
    g.addColorStop(1.0, 'rgba(16, 40, 120, 0.0)');
    arcCtx.fillStyle = g;
    arcCtx.fillRect(0, 0, 128, 128);
  }
  const arcCoronaMap = new THREE.CanvasTexture(arcCv);
  arcCoronaMap.colorSpace = THREE.SRGBColorSpace;
  arcCoronaMap.needsUpdate = true;

  // 6. Hot Spark Point Texture
  const spCv = document.createElement('canvas');
  spCv.width = spCv.height = 64;
  const spCtx = spCv.getContext('2d');
  if (spCtx) {
    const g = spCtx.createRadialGradient(32, 32, 1, 32, 32, 32);
    g.addColorStop(0.0, 'rgba(255, 255, 240, 1.0)');
    g.addColorStop(0.32, 'rgba(255, 200, 92, 0.9)');
    g.addColorStop(0.68, 'rgba(255, 108, 24, 0.35)');
    g.addColorStop(1.0, 'rgba(180, 30, 0, 0.0)');
    spCtx.fillStyle = g;
    spCtx.fillRect(0, 0, 64, 64);
  }
  const sparkDiscMap = new THREE.CanvasTexture(spCv);
  sparkDiscMap.colorSpace = THREE.SRGBColorSpace;
  sparkDiscMap.needsUpdate = true;

  // 7. Soft Weld Fume / Smoke Wisp Texture
  const smCv = document.createElement('canvas');
  smCv.width = smCv.height = 128;
  const smCtx = smCv.getContext('2d');
  if (smCtx) {
    const g = smCtx.createRadialGradient(64, 64, 4, 64, 64, 62);
    g.addColorStop(0.0, 'rgba(205, 216, 228, 0.34)');
    g.addColorStop(0.45, 'rgba(165, 178, 194, 0.16)');
    g.addColorStop(1.0, 'rgba(120, 132, 148, 0.0)');
    smCtx.fillStyle = g;
    smCtx.fillRect(0, 0, 128, 128);
  }
  const smokePuffMap = new THREE.CanvasTexture(smCv);
  smokePuffMap.colorSpace = THREE.SRGBColorSpace;
  smokePuffMap.needsUpdate = true;

  return {
    steelMap,
    steelRoughnessMap,
    steelBumpMap,
    concreteMap,
    concreteRoughnessMap,
    concreteBumpMap,
    weldBeadBumpMap,
    weldBeadRoughnessMap,
    waterBumpMap,
    arcCoronaMap,
    sparkDiscMap,
    smokePuffMap,
    dispose: () => {
      steelMap.dispose();
      steelRoughnessMap.dispose();
      steelBumpMap.dispose();
      concreteMap.dispose();
      concreteRoughnessMap.dispose();
      concreteBumpMap.dispose();
      weldBeadBumpMap.dispose();
      weldBeadRoughnessMap.dispose();
      waterBumpMap.dispose();
      arcCoronaMap.dispose();
      sparkDiscMap.dispose();
      smokePuffMap.dispose();
    },
  };
}
