import * as THREE from 'three';

export interface ProceduralTextureSet {
  steelAlbedo: THREE.CanvasTexture;
  steelRoughness: THREE.CanvasTexture;
  steelBump: THREE.CanvasTexture;
  legacyAlbedo: THREE.CanvasTexture;
  concreteAlbedo: THREE.CanvasTexture;
  concreteBump: THREE.CanvasTexture;
  yardAlbedo: THREE.CanvasTexture;
  weldRippleBump: THREE.CanvasTexture;
  macroEtchTexture: THREE.CanvasTexture;
  dispose: () => void;
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  return [c, ctx];
}

function configureRepeat(tex: THREE.CanvasTexture, rx: number, ry: number, srgb = false): THREE.CanvasTexture {
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(rx, ry);
  if (srgb) tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates high-detail 100% offline procedural PBR maps for carbon steel plates,
 * weathered legacy 1974 steel, reinforced concrete, refinery gravel yard,
 * solidified weld bead ripples, and macro-etched metallography.
 */
export function createProceduralTextures(): ProceduralTextureSet {
  // 1. Rolled Carbon Steel Plate (albedo + roughness + bump)
  const [sAlbC, sAlb] = makeCanvas(512, 512);
  const [sRghC, sRgh] = makeCanvas(512, 512);
  const [sBmpC, sBmp] = makeCanvas(512, 512);

  sAlb.fillStyle = '#929ca8';
  sAlb.fillRect(0, 0, 512, 512);
  sRgh.fillStyle = '#686868';
  sRgh.fillRect(0, 0, 512, 512);
  sBmp.fillStyle = '#808080';
  sBmp.fillRect(0, 0, 512, 512);

  // Subtle horizontal rolling streaks + mill scale mottling
  for (let i = 0; i < 650; i++) {
    const y = (i * 37) % 512;
    const h = 1 + (i % 3);
    const v = 132 + ((i * 19) % 34);
    sAlb.fillStyle = `rgba(${v},${v + 5},${v + 12},0.16)`;
    sAlb.fillRect(0, y, 512, h);

    const rv = 84 + ((i * 23) % 55);
    sRgh.fillStyle = `rgba(${rv},${rv},${rv},0.22)`;
    sRgh.fillRect(0, y, 512, h);

    const bv = 115 + ((i * 29) % 28);
    sBmp.fillStyle = `rgba(${bv},${bv},${bv},0.25)`;
    sBmp.fillRect(0, y, 512, h);
  }
  // Subtle plate sheet tonal patches
  for (let i = 0; i < 120; i++) {
    const x = (i * 89) % 512;
    const y = (i * 131) % 512;
    const r = 18 + (i % 38);
    const dark = i % 2 === 0;
    sAlb.fillStyle = dark ? 'rgba(65,75,88,0.08)' : 'rgba(195,205,218,0.07)';
    sAlb.beginPath();
    sAlb.arc(x, y, r, 0, Math.PI * 2);
    sAlb.fill();
  }
  // Vertical plate edge seam lines every 256px
  for (const sx of [0, 256]) {
    sAlb.fillStyle = 'rgba(35,40,48,0.38)';
    sAlb.fillRect(sx, 0, 3, 512);
    sBmp.fillStyle = 'rgba(220,220,220,0.65)';
    sBmp.fillRect(sx, 0, 4, 512);
  }

  // 2. Weathered Legacy 1974 Steel (oxidized warm patina + rougher mill scale)
  const [lAlbC, lAlb] = makeCanvas(512, 512);
  lAlb.fillStyle = '#7c746b';
  lAlb.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 420; i++) {
    const x = (i * 73) % 512;
    const y = (i * 113) % 512;
    const w = 14 + (i % 46);
    const h = 8 + (i % 28);
    lAlb.fillStyle = i % 3 === 0 ? 'rgba(130,82,48,0.14)' : 'rgba(72,68,64,0.16)';
    lAlb.fillRect(x, y, w, h);
  }

  // 3. Reinforced Concrete Ringwall
  const [cAlbC, cAlb] = makeCanvas(512, 512);
  const [cBmpC, cBmp] = makeCanvas(512, 512);
  cAlb.fillStyle = '#6f7378';
  cAlb.fillRect(0, 0, 512, 512);
  cBmp.fillStyle = '#808080';
  cBmp.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 3200; i++) {
    const x = (i * 157 + (i % 13) * 7) % 512;
    const y = (i * 211 + (i % 17) * 5) % 512;
    const sz = 1 + (i % 3);
    const v = 86 + (i % 54);
    cAlb.fillStyle = `rgba(${v},${v},${v - 2},0.34)`;
    cAlb.fillRect(x, y, sz, sz);
    const bv = 90 + (i % 75);
    cBmp.fillStyle = `rgba(${bv},${bv},${bv},0.42)`;
    cBmp.fillRect(x, y, sz, sz);
  }
  // Formwork seams
  cAlb.strokeStyle = 'rgba(42,45,50,0.35)';
  cAlb.lineWidth = 2;
  for (let x = 0; x < 512; x += 128) {
    cAlb.beginPath();
    cAlb.moveTo(x, 0);
    cAlb.lineTo(x, 512);
    cAlb.stroke();
  }

  // 4. Refinery Gravel & Asphalt Containment Yard
  const [yAlbC, yAlb] = makeCanvas(512, 512);
  yAlb.fillStyle = '#25272d';
  yAlb.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 4200; i++) {
    const x = (i * 193 + (i % 29) * 11) % 512;
    const y = (i * 277 + (i % 31) * 7) % 512;
    const v = 30 + (i % 36);
    yAlb.fillStyle = i % 5 === 0 ? `rgba(${v + 12},${v + 8},${v},0.42)` : `rgba(${v},${v + 2},${v + 5},0.38)`;
    yAlb.fillRect(x, y, 2, 2);
  }

  // 5. Weld Bead Chevron / Ripple Bump Map
  const [wBmpC, wBmp] = makeCanvas(256, 256);
  wBmp.fillStyle = '#707070';
  wBmp.fillRect(0, 0, 256, 256);
  for (let x = -32; x < 288; x += 16) {
    wBmp.strokeStyle = '#d8d8d8';
    wBmp.lineWidth = 5;
    wBmp.beginPath();
    wBmp.arc(x, 128, 96, -Math.PI * 0.42, Math.PI * 0.42);
    wBmp.stroke();
    wBmp.strokeStyle = '#484848';
    wBmp.lineWidth = 2;
    wBmp.beginPath();
    wBmp.arc(x + 4, 128, 96, -Math.PI * 0.42, Math.PI * 0.42);
    wBmp.stroke();
  }

  // 6. Etched Macro Steel Grain Texture (for 3D Weld Macro cross-section)
  const [mEtchC, mEtch] = makeCanvas(256, 256);
  mEtch.fillStyle = '#5c6672';
  mEtch.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 2400; i++) {
    const x = (i * 137) % 256;
    const y = (i * 199) % 256;
    const v = 72 + (i % 48);
    mEtch.fillStyle = `rgba(${v},${v + 4},${v + 9},0.35)`;
    mEtch.fillRect(x, y, 2, 2);
  }

  const steelAlbedo = configureRepeat(new THREE.CanvasTexture(sAlbC), 4, 1, true);
  const steelRoughness = configureRepeat(new THREE.CanvasTexture(sRghC), 4, 1, false);
  const steelBump = configureRepeat(new THREE.CanvasTexture(sBmpC), 4, 1, false);
  const legacyAlbedo = configureRepeat(new THREE.CanvasTexture(lAlbC), 4, 1, true);
  const concreteAlbedo = configureRepeat(new THREE.CanvasTexture(cAlbC), 6, 1, true);
  const concreteBump = configureRepeat(new THREE.CanvasTexture(cBmpC), 6, 1, false);
  const yardAlbedo = configureRepeat(new THREE.CanvasTexture(yAlbC), 10, 10, true);
  const weldRippleBump = configureRepeat(new THREE.CanvasTexture(wBmpC), 14, 1, false);
  const macroEtchTexture = configureRepeat(new THREE.CanvasTexture(mEtchC), 2, 2, true);

  return {
    steelAlbedo,
    steelRoughness,
    steelBump,
    legacyAlbedo,
    concreteAlbedo,
    concreteBump,
    yardAlbedo,
    weldRippleBump,
    macroEtchTexture,
    dispose: () => {
      steelAlbedo.dispose();
      steelRoughness.dispose();
      steelBump.dispose();
      legacyAlbedo.dispose();
      concreteAlbedo.dispose();
      concreteBump.dispose();
      yardAlbedo.dispose();
      weldRippleBump.dispose();
      macroEtchTexture.dispose();
    },
  };
}

/**
 * Perceptually uniform Inferno/FLIR thermal ramp for 3D Thermal HAZ & Hoop Stress modes.
 */
export function sampleFlirColor(tRaw: number, target: THREE.Color): THREE.Color {
  const t = Math.max(0, Math.min(1, tRaw));
  const stops: [number, number, number, number][] = [
    [0.0, 0.06, 0.03, 0.23],
    [0.25, 0.36, 0.06, 0.48],
    [0.52, 0.78, 0.17, 0.28],
    [0.78, 0.98, 0.55, 0.04],
    [1.0, 0.99, 0.99, 0.75],
  ];
  for (let i = 0; i < stops.length - 1; i++) {
    const a = stops[i];
    const b = stops[i + 1];
    if (t >= a[0] && t <= b[0]) {
      const f = (t - a[0]) / Math.max(1e-6, b[0] - a[0]);
      return target.setRGB(
        a[1] + (b[1] - a[1]) * f,
        a[2] + (b[2] - a[2]) * f,
        a[3] + (b[3] - a[3]) * f
      );
    }
  }
  return target.setRGB(0.99, 0.99, 0.75);
}
