import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import type { CorePhysicsResult } from '../data/types';
import { createProceduralTextures, sampleFlirColor } from './pbrMaterials';
import { setupIndustrialStudio } from './studioEnvironment';

export interface WeldMacro3DProps {
  calc: CorePhysicsResult;
  thermalOverlay: boolean;
}

interface ProbeInfo {
  x: number;
  y: number;
  zone: string;
  microstructure: string;
  tempC: string;
  hardnessHv: string;
  note: string;
}

const ZONE_META: Record<string, Omit<ProbeInfo, 'x' | 'y'>> = {
  FZ: {
    zone: 'Fusion Zone (FZ — Weld Metal)',
    microstructure: 'Columnar dendritic ferrite + acicular ferrite',
    tempC: '> 1,500 °C (Liquidus)',
    hardnessHv: '195–235 HV10',
    note: 'Deposited filler metal mixed with diluted base plate; governed by HI_eff and travel speed.',
  },
  CGHAZ: {
    zone: 'Coarse-Grained HAZ (CGHAZ)',
    microstructure: 'Coarse prior-austenite / bainite / martensite risk',
    tempC: '1,100 – 1,450 °C',
    hardnessHv: '240–345 HV10',
    note: 'Primary zone for Hydrogen-Induced Cold Cracking (HICC) if CE_IIW is elevated and preheat is insufficient.',
  },
  FGHAZ: {
    zone: 'Fine-Grained HAZ (FGHAZ)',
    microstructure: 'Normalized fine equiaxed ferrite-pearlite',
    tempC: '850 – 1,100 °C',
    hardnessHv: '175–210 HV10',
    note: 'High toughness recrystallized band surrounding the CGHAZ.',
  },
  BM: {
    zone: 'Base Metal (BM — Rolled Carbon Steel)',
    microstructure: 'Unaffected banded ferrite + pearlite',
    tempC: '< 350 °C (Preheat / Ambient)',
    hardnessHv: '145–175 HV10',
    note: 'Original ASTM mill-rolled shell plate retaining certified EN 10204 3.1 mechanical properties.',
  },
  DEFECT: {
    zone: 'Active Weld Discontinuity (NDT Reject)',
    microstructure: 'Physical void / crack / slag / toe undercut',
    tempC: 'Critical Stress Concentrator',
    hardnessHv: 'FAIL (API 650 Sec. 8)',
    note: 'Locks API 650 Sec. 7.3.5 Hydrotest Gate until gouged, repaired, and re-inspected.',
  },
};

export const WeldMacro3D: React.FC<WeldMacro3DProps> = ({ calc, thermalOverlay }) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const propsRef = useRef({ calc, thermalOverlay });
  propsRef.current = { calc, thermalOverlay };

  const [probe, setProbe] = useState<ProbeInfo | null>(null);
  const [selectedZone, setSelectedZone] = useState<string | null>(null);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const w = container.clientWidth || 880;
    const h = container.clientHeight || 390;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x0c0e13);

    const camera = new THREE.PerspectiveCamera(34, w / h, 0.1, 80);
    camera.position.set(0.9, 2.35, 5.1);

    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
    });
    renderer.setSize(w, h);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    container.appendChild(renderer.domElement);

    const studio = setupIndustrialStudio(renderer, scene, { isMacro: true });
    const tex = createProceduralTextures();

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.target.set(0, 0.25, 0);
    controls.minDistance = 2.4;
    controls.maxDistance = 10.5;
    controls.maxPolarAngle = Math.PI * 0.49;

    // Dark lab bench surface
    const benchMat = new THREE.MeshStandardMaterial({
      color: 0x151820,
      roughness: 0.85,
      metalness: 0.12,
    });
    const bench = new THREE.Mesh(new THREE.CylinderGeometry(8, 8, 0.12, 48), benchMat);
    bench.position.y = -0.68;
    bench.receiveShadow = true;
    scene.add(bench);

    const specimenRoot = new THREE.Group();
    scene.add(specimenRoot);

    const clearSpecimen = () => {
      while (specimenRoot.children.length) {
        const ch = specimenRoot.children[0];
        specimenRoot.remove(ch);
        ch.traverse((o) => {
          const m = o as THREE.Mesh;
          if (m.geometry) m.geometry.dispose();
          if (m.material) {
            if (Array.isArray(m.material)) m.material.forEach((mm) => mm.dispose());
            else m.material.dispose();
          }
        });
      }
    };

    const buildSpecimen = (c: CorePhysicsResult, thermal: boolean) => {
      clearSpecimen();

      const plateT = Math.min(1.55, Math.max(0.72, c.maxTNom * 0.068)); // scaled 3D thickness
      const plateW = 2.45; // each side width
      const depth = 2.6; // specimen length along weld axis Z
      const halfGap = 0.12;
      const isDoubleV = c.maxTNom > 16;
      const bevelTopX = isDoubleV ? halfGap + plateT * 0.34 : halfGap + plateT * 0.56;
      const hazW = Math.min(0.68, Math.max(0.16, c.hazWidthMm * 0.085));
      const cghazW = hazW * 0.48;

      const tmp = new THREE.Color();
      const bmColor = thermal ? sampleFlirColor(0.08, tmp).getHex() : 0x5c6674;
      const fghazColor = thermal ? sampleFlirColor(0.36, tmp).getHex() : 0x746d68;
      const cghazColor = thermal ? sampleFlirColor(0.68, tmp).getHex() : 0x8f6b56;
      const fzColor = thermal ? sampleFlirColor(0.96, tmp).getHex() : 0xadb8c7;

      const bmMat = new THREE.MeshStandardMaterial({
        map: thermal ? null : tex.steelAlbedo,
        roughnessMap: tex.steelRoughness,
        bumpMap: tex.steelBump,
        bumpScale: 0.01,
        color: bmColor,
        roughness: 0.46,
        metalness: thermal ? 0.25 : 0.78,
      });
      const fghazMat = new THREE.MeshStandardMaterial({
        map: thermal ? null : tex.macroEtchTexture,
        color: fghazColor,
        emissive: thermal ? fghazColor : 0x000000,
        emissiveIntensity: thermal ? 0.22 : 0,
        roughness: 0.42,
        metalness: thermal ? 0.2 : 0.72,
      });
      const cghazMat = new THREE.MeshStandardMaterial({
        map: thermal ? null : tex.macroEtchTexture,
        color: cghazColor,
        emissive: thermal ? cghazColor : 0x000000,
        emissiveIntensity: thermal ? 0.35 : 0,
        roughness: 0.36,
        metalness: thermal ? 0.2 : 0.76,
      });
      const fzMat = new THREE.MeshStandardMaterial({
        bumpMap: tex.weldRippleBump,
        bumpScale: 0.018,
        color: fzColor,
        emissive: thermal ? 0xf97316 : 0x000000,
        emissiveIntensity: thermal ? 0.48 : 0,
        roughness: 0.3,
        metalness: thermal ? 0.22 : 0.88,
      });

      const extrudeSettings: THREE.ExtrudeGeometryOptions = {
        depth,
        bevelEnabled: true,
        bevelSegments: 2,
        steps: 1,
        bevelSize: 0.012,
        bevelThickness: 0.012,
      };

      const yBot = -plateT / 2;
      const yTop = plateT / 2;

      // Helper to extrude a 2D XY shape centered along Z
      const makeExtruded = (
        pts: [number, number][],
        mat: THREE.Material,
        zoneKey: string,
        zOffset = 0,
        customDepth?: number
      ) => {
        const shape = new THREE.Shape();
        shape.moveTo(pts[0][0], pts[0][1]);
        for (let i = 1; i < pts.length; i++) shape.lineTo(pts[i][0], pts[i][1]);
        shape.closePath();
        const geo = new THREE.ExtrudeGeometry(shape, {
          ...extrudeSettings,
          depth: customDepth ?? depth,
        });
        geo.translate(0, 0, -(customDepth ?? depth) / 2 + zOffset);
        const mesh = new THREE.Mesh(geo, mat);
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        mesh.userData.zoneKey = zoneKey;
        return mesh;
      };

      // Build Left & Right Base Metal Plates + FGHAZ + CGHAZ layers
      for (const side of [-1, 1]) {
        const xOuter = side * (bevelTopX + plateW);
        const xBevelTop = side * bevelTopX;
        const xRoot = side * halfGap;

        const xHazOuterTop = side * (bevelTopX + hazW);
        const xHazOuterRoot = side * (halfGap + hazW);
        const xCgOuterTop = side * (bevelTopX + cghazW);
        const xCgOuterRoot = side * (halfGap + cghazW);

        if (!isDoubleV) {
          // Base Metal (beyond HAZ)
          specimenRoot.add(
            makeExtruded(
              [
                [xOuter, yBot],
                [xHazOuterRoot, yBot],
                [xHazOuterTop, yTop],
                [xOuter, yTop],
              ],
              bmMat,
              'BM'
            )
          );
          // FGHAZ band
          specimenRoot.add(
            makeExtruded(
              [
                [xHazOuterRoot, yBot],
                [xCgOuterRoot, yBot],
                [xCgOuterTop, yTop],
                [xHazOuterTop, yTop],
              ],
              fghazMat,
              'FGHAZ'
            )
          );
          // CGHAZ band
          specimenRoot.add(
            makeExtruded(
              [
                [xCgOuterRoot, yBot],
                [xRoot, yBot],
                [xBevelTop, yTop],
                [xCgOuterTop, yTop],
              ],
              cghazMat,
              'CGHAZ'
            )
          );
        } else {
          // Double-V 60° (t > 16 mm)
          specimenRoot.add(
            makeExtruded(
              [
                [xOuter, yBot],
                [xHazOuterTop, yBot],
                [xHazOuterRoot, 0],
                [xHazOuterTop, yTop],
                [xOuter, yTop],
              ],
              bmMat,
              'BM'
            )
          );
          specimenRoot.add(
            makeExtruded(
              [
                [xHazOuterTop, yBot],
                [xCgOuterTop, yBot],
                [xCgOuterRoot, 0],
                [xCgOuterTop, yTop],
                [xHazOuterTop, yTop],
                [xHazOuterRoot, 0],
              ],
              fghazMat,
              'FGHAZ'
            )
          );
          specimenRoot.add(
            makeExtruded(
              [
                [xCgOuterTop, yBot],
                [xBevelTop, yBot],
                [xRoot, 0],
                [xBevelTop, yTop],
                [xCgOuterTop, yTop],
                [xCgOuterRoot, 0],
              ],
              cghazMat,
              'CGHAZ'
            )
          );
        }
      }

      // Fusion Zone (FZ) + Stacked 3D Weld Passes (Root, Fill, Crowned Cap)
      const fzPts: [number, number][] = !isDoubleV
        ? [
            [-halfGap, yBot],
            [halfGap, yBot],
            [bevelTopX, yTop],
            [-bevelTopX, yTop],
          ]
        : [
            [-bevelTopX, yBot],
            [bevelTopX, yBot],
            [halfGap, 0],
            [bevelTopX, yTop],
            [-bevelTopX, yTop],
            [-halfGap, 0],
          ];
      specimenRoot.add(makeExtruded(fzPts, fzMat, 'FZ', 0.004, depth + 0.008));

      // Realistic 3D Crowned Cap Weld Bead (with chevron ripple texture)
      const capGeo = new THREE.CylinderGeometry(
        bevelTopX * 1.05,
        bevelTopX * 1.05,
        depth + 0.02,
        24,
        1,
        false,
        0,
        Math.PI
      );
      capGeo.rotateZ(Math.PI / 2);
      capGeo.rotateY(Math.PI / 2);
      capGeo.scale(1, 0.26, 1);
      const capMesh = new THREE.Mesh(capGeo, fzMat);
      capMesh.position.y = yTop;
      capMesh.castShadow = true;
      capMesh.userData.zoneKey = 'FZ';
      specimenRoot.add(capMesh);

      // Root reinforcement bead on bottom (or back-gouge cap for Double-V)
      const rootCap = capMesh.clone();
      rootCap.rotation.z = Math.PI;
      rootCap.scale.set(isDoubleV ? 1 : 0.45, isDoubleV ? 0.24 : 0.16, 1);
      rootCap.position.y = yBot;
      rootCap.userData.zoneKey = 'FZ';
      specimenRoot.add(rootCap);

      // Visible multi-pass bead lines on front etched cross-section face (+Z)
      const passLineMat = new THREE.LineBasicMaterial({ color: 0x334155, transparent: true, opacity: 0.7 });
      const layers = Math.min(6, Math.max(2, c.bevel.totalPasses));
      for (let l = 1; l < layers; l++) {
        const frac = l / layers;
        const yL = yBot + frac * plateT;
        const wL = isDoubleV
          ? halfGap + Math.abs(frac - 0.5) * 2 * (bevelTopX - halfGap)
          : halfGap + frac * (bevelTopX - halfGap);
        const curve = new THREE.QuadraticBezierCurve3(
          new THREE.Vector3(-wL, yL, depth / 2 + 0.022),
          new THREE.Vector3(0, yL - 0.06, depth / 2 + 0.022),
          new THREE.Vector3(wL, yL, depth / 2 + 0.022)
        );
        const lineGeo = new THREE.BufferGeometry().setFromPoints(curve.getPoints(16));
        specimenRoot.add(new THREE.Line(lineGeo, passLineMat));
      }

      // --- 3D PHYSICALLY MODELED WELD DEFECTS ---
      const defectMat = new THREE.MeshStandardMaterial({
        color: 0xf43f5e,
        emissive: 0xe11d48,
        emissiveIntensity: 0.85,
        roughness: 0.4,
      });
      const darkVoidMat = new THREE.MeshStandardMaterial({
        color: 0x16060a,
        emissive: 0x881337,
        emissiveIntensity: 0.45,
        roughness: 0.9,
      });

      // 1. Lack of Fusion (LOF): linear lack-of-bond void along right bevel sidewall
      if (c.defects.lack_of_fusion) {
        const lofLen = plateT * 0.52;
        const lofMesh = new THREE.Mesh(new THREE.BoxGeometry(0.055, lofLen, depth * 0.92), defectMat);
        const midX = (halfGap + bevelTopX) * 0.5;
        lofMesh.position.set(midX, 0.02, 0.04);
        lofMesh.rotation.z = -Math.atan2(bevelTopX - halfGap, plateT);
        lofMesh.userData.zoneKey = 'DEFECT';
        specimenRoot.add(lofMesh);
      }

      // 2. Hydrogen-Induced Cold Crack (HICC): jagged 3D crack in left CGHAZ
      if (c.defects.cold_crack) {
        const crackPts = [
          new THREE.Vector3(-bevelTopX - 0.05, yTop - 0.02, depth / 2 + 0.03),
          new THREE.Vector3(-bevelTopX - 0.14, yTop * 0.35, depth / 2 + 0.03),
          new THREE.Vector3(-halfGap - 0.16, -yTop * 0.15, depth / 2 + 0.03),
          new THREE.Vector3(-halfGap - 0.24, yBot + 0.12, depth / 2 + 0.03),
        ];
        const crackCurve = new THREE.CatmullRomCurve3(crackPts);
        const crackMesh = new THREE.Mesh(
          new THREE.TubeGeometry(crackCurve, 24, 0.026, 8, false),
          defectMat
        );
        crackMesh.userData.zoneKey = 'DEFECT';
        specimenRoot.add(crackMesh);
      }

      // 3. Weld Toe Undercut: melted gouge trench at both cap weld toes
      if (c.defects.undercut) {
        for (const s of [-1, 1]) {
          const gouge = new THREE.Mesh(
            new THREE.CylinderGeometry(0.055, 0.055, depth + 0.04, 12),
            defectMat
          );
          gouge.rotation.x = Math.PI / 2;
          gouge.position.set(s * (bevelTopX + 0.02), yTop + 0.01, 0);
          gouge.userData.zoneKey = 'DEFECT';
          specimenRoot.add(gouge);
        }
      }

      // 4. Gas Porosity: 3D spherical cavities clustered inside Fusion Zone
      if (c.defects.porosity) {
        const poreOffsets: [number, number, number, number][] = [
          [-0.14, 0.16, depth / 2 + 0.02, 0.048],
          [0.08, 0.22, depth / 2 + 0.02, 0.042],
          [-0.03, 0.02, depth / 2 + 0.02, 0.052],
          [0.18, -0.06, depth / 2 + 0.02, 0.038],
          [-0.1, -0.14, depth / 2 + 0.02, 0.044],
          [0.04, 0.28, 0.35, 0.05],
          [-0.08, 0.24, -0.42, 0.046],
        ];
        poreOffsets.forEach(([px, py, pz, pr]) => {
          const pore = new THREE.Mesh(new THREE.SphereGeometry(pr, 14, 14), darkVoidMat);
          pore.position.set(px, py, pz);
          pore.userData.zoneKey = 'DEFECT';
          specimenRoot.add(pore);
        });
      }

      // 5. Slag Inclusion: irregular trapped slag pocket between fill passes
      if (c.defects.slag_inclusion) {
        const slagMat = new THREE.MeshStandardMaterial({
          color: 0xf59e0b,
          emissive: 0xb45309,
          emissiveIntensity: 0.7,
          roughness: 0.85,
        });
        const slag = new THREE.Mesh(new THREE.DodecahedronGeometry(0.088, 0), slagMat);
        slag.scale.set(1.6, 0.75, 2.2);
        slag.position.set(-0.08, -0.08, depth / 2 - 0.04);
        slag.userData.zoneKey = 'DEFECT';
        specimenRoot.add(slag);
      }

      specimenRoot.position.y = 0.22;
    };

    // Raycast hover probe
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();

    const onMove = (e: PointerEvent) => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(specimenRoot.children, true);
      if (hits.length > 0) {
        const zk = hits[0].object.userData.zoneKey as string | undefined;
        if (zk && ZONE_META[zk]) {
          setProbe({
            x: e.clientX - rect.left,
            y: e.clientY - rect.top,
            ...ZONE_META[zk],
          });
          return;
        }
      }
      setProbe(null);
    };

    const onLeave = () => setProbe(null);
    renderer.domElement.addEventListener('pointermove', onMove);
    renderer.domElement.addEventListener('pointerleave', onLeave);

    const ro = new ResizeObserver(() => {
      if (!container) return;
      const nw = container.clientWidth || 640;
      const nh = container.clientHeight || 360;
      camera.aspect = nw / nh;
      camera.updateProjectionMatrix();
      renderer.setSize(nw, nh);
    });
    ro.observe(container);

    const onRestore = () => studio.restore();
    renderer.domElement.addEventListener('webglcontextrestored', onRestore, false);

    let lastSig = '';
    let rafId = 0;

    const animate = () => {
      rafId = requestAnimationFrame(animate);
      if (document.hidden) return;
      const pr = propsRef.current;
      const sig = `${pr.calc.maxTNom}|${pr.calc.hazWidthMm.toFixed(2)}|${pr.calc.bevel.totalPasses}|${JSON.stringify(pr.calc.defects)}|${pr.thermalOverlay}`;
      if (sig !== lastSig) {
        lastSig = sig;
        buildSpecimen(pr.calc, pr.thermalOverlay);
      }
      controls.update();
      renderer.render(scene, camera);
    };
    animate();

    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
      renderer.domElement.removeEventListener('pointermove', onMove);
      renderer.domElement.removeEventListener('pointerleave', onLeave);
      renderer.domElement.removeEventListener('webglcontextrestored', onRestore);
      controls.dispose();
      tex.dispose();
      studio.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) container.removeChild(renderer.domElement);
    };
  }, []);

  return (
    <div>
      <div className="micro-toolbar">
        <span className="micro-phase-pill">
          3D PBR Macro Specimen · {calc.bevel.type} · t = {calc.maxTNom} mm
        </span>
        <span className="micro-phase-pill">
          HAZ = {calc.hazWidthMm.toFixed(2)} mm · {calc.bevel.totalPasses} Passes
        </span>
        <span className="micro-phase-pill">
          HI_eff = {calc.HI_eff.toFixed(2)} kJ/mm ({calc.wpsStatus})
        </span>
        <span style={{ fontSize: '0.73rem', color: 'var(--ink-dim)', marginLeft: 'auto' }}>
          Drag to orbit · Scroll to zoom · Hover zones to probe
        </span>
      </div>

      <div className="micro-stage-wrap" style={{ height: 'clamp(310px, 42vh, 410px)' }}>
        <div ref={mountRef} className="viewport-canvas" />
        {probe && (
          <div
            className="micro-tooltip"
            style={{
              left: Math.min(probe.x + 14, 520),
              top: Math.max(10, probe.y - 16),
            }}
          >
            <div className="micro-tooltip-head">
              <span className="micro-tooltip-zone">{probe.zone}</span>
            </div>
            <div className="micro-tooltip-grid">
              <div className="micro-tooltip-kv">
                <span>Peak Temp</span>
                <strong>{probe.tempC}</strong>
              </div>
              <div className="micro-tooltip-kv">
                <span>Hardness</span>
                <strong>{probe.hardnessHv}</strong>
              </div>
            </div>
            <div className="micro-tooltip-note">
              <strong>Microstructure:</strong> {probe.microstructure}. {probe.note}
            </div>
          </div>
        )}
      </div>

      <div className="micro-legend-strip">
        {(['FZ', 'CGHAZ', 'FGHAZ'] as const).map((zk) => (
          <button
            key={zk}
            type="button"
            className={`micro-legend-chip ${selectedZone === zk ? 'active' : ''}`}
            onClick={() => setSelectedZone((prev) => (prev === zk ? null : zk))}
            style={{ textAlign: 'left' }}
          >
            <strong style={{ color: 'var(--copper-bright)' }}>{ZONE_META[zk].zone}</strong>
            <span style={{ color: 'var(--ink-dim)' }}>
              {ZONE_META[zk].tempC} · {ZONE_META[zk].hardnessHv}
            </span>
          </button>
        ))}
      </div>
    </div>
  );
};
