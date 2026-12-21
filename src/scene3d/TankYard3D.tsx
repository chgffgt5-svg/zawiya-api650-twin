import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { TANK_CAM_PRESETS } from '../data/catalog';
import type { CamPresetId, CorePhysicsResult, SeamRecord } from '../data/types';
import { createProceduralTextures, sampleFlirColor } from './pbrMaterials';
import { setupIndustrialStudio } from './studioEnvironment';

export interface TankYard3DProps {
  calc: CorePhysicsResult;
  stage: number;
  buildProgress: number; // 0..1 progressive course erection in Stage 3
  hydrotestFillPct: number; // 0..100 controlled water fill in Stage 7
  playing: boolean;
  cutaway: boolean;
  thermalMode: boolean;
  splitMode: boolean;
  splitPct: number;
  camPreset: CamPresetId;
  camTrigger: number;
  selectedSeamId: string | null;
  focusSeamSignal: number;
  onSelectSeam: (id: string) => void;
  onUserInteract: () => void;
  onInspect: (key: string) => void;
}

interface CourseVisual {
  group: THREE.Group;
  outerMesh: THREE.Mesh;
  mat: THREE.MeshStandardMaterial;
  baseHex: number;
  yCenter: number;
  tNom: number;
  courseNum: number;
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

/**
 * Builds a properly oriented partial torus ring aligned with Three.js CylinderGeometry
 * thetaStart / thetaLength convention (where theta=0 is +Z, rotating CCW toward +X).
 */
function createAlignedRingGeometry(
  radius: number,
  tube: number,
  thetaStart: number,
  thetaLen: number,
  radialSegs = 10,
  tubularSegs = 64
): THREE.BufferGeometry {
  const pts: THREE.Vector3[] = [];
  const segs = Math.max(8, Math.round(tubularSegs * (thetaLen / (Math.PI * 2))));
  for (let i = 0; i <= segs; i++) {
    const a = thetaStart + (i / segs) * thetaLen;
    pts.push(new THREE.Vector3(Math.sin(a) * radius, 0, Math.cos(a) * radius));
  }
  const curve = new THREE.CatmullRomCurve3(pts, thetaLen >= Math.PI * 1.999);
  return new THREE.TubeGeometry(curve, segs, tube, radialSegs, thetaLen >= Math.PI * 1.999);
}

/**
 * Builds a thick-walled cylindrical course (outer wall + inner wall + cutaway end-caps + top/bottom rims)
 * so cutaway inspection reveals genuine solid steel plate thickness stepping down per course.
 */
function createThickCourseGroup(
  rInner: number,
  rOuter: number,
  height: number,
  thetaStart: number,
  thetaLen: number,
  isCutaway: boolean,
  mat: THREE.MeshStandardMaterial,
  capMat: THREE.MeshStandardMaterial
): { group: THREE.Group; outerMesh: THREE.Mesh } {
  const group = new THREE.Group();
  const segs = 64;

  const outerGeo = new THREE.CylinderGeometry(rOuter, rOuter, height, segs, 1, true, thetaStart, thetaLen);
  const outerMesh = new THREE.Mesh(outerGeo, mat);
  outerMesh.castShadow = true;
  outerMesh.receiveShadow = true;
  group.add(outerMesh);

  const innerGeo = new THREE.CylinderGeometry(rInner, rInner, height, segs, 1, true, thetaStart, thetaLen);
  const innerMat = mat.clone();
  innerMat.side = THREE.BackSide;
  const innerMesh = new THREE.Mesh(innerGeo, innerMat);
  innerMesh.receiveShadow = true;
  group.add(innerMesh);

  // Top & bottom annular rims
  const rimGeo = new THREE.RingGeometry(rInner, rOuter, segs, 1, -thetaStart + Math.PI / 2 - thetaLen, thetaLen);
  const topRim = new THREE.Mesh(rimGeo, capMat);
  topRim.rotation.x = -Math.PI / 2;
  topRim.position.y = height / 2;
  group.add(topRim);

  const botRim = new THREE.Mesh(rimGeo.clone(), capMat);
  botRim.rotation.x = Math.PI / 2;
  botRim.position.y = -height / 2;
  group.add(botRim);

  // Cutaway vertical cross-section wall faces showing real steel thickness
  if (isCutaway) {
    const wallT = Math.max(0.015, rOuter - rInner);
    const rMid = (rInner + rOuter) / 2;
    const capGeo = new THREE.PlaneGeometry(wallT, height);
    for (const ang of [thetaStart, thetaStart + thetaLen]) {
      const cap = new THREE.Mesh(capGeo, capMat);
      cap.position.set(Math.sin(ang) * rMid, 0, Math.cos(ang) * rMid);
      cap.rotation.y = ang + Math.PI / 2;
      group.add(cap);
    }
  }

  return { group, outerMesh };
}

export const TankYard3D: React.FC<TankYard3DProps> = (props) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const propsRef = useRef(props);
  propsRef.current = props;

  const [hoverInfo, setHoverInfo] = useState<{ x: number; y: number; seam: SeamRecord } | null>(null);
  const camAnimRef = useRef<{ pos: THREE.Vector3; target: THREE.Vector3; t: number } | null>(null);

  // Trigger camera preset animation
  useEffect(() => {
    const p = TANK_CAM_PRESETS[props.camPreset] ?? TANK_CAM_PRESETS.iso;
    camAnimRef.current = {
      pos: new THREE.Vector3(p.pos[0], p.pos[1], p.pos[2]),
      target: new THREE.Vector3(p.target[0], p.target[1], p.target[2]),
      t: 0,
    };
  }, [props.camPreset, props.camTrigger]);

  // Focus camera directly on selected seam when requested from Passport
  useEffect(() => {
    if (!props.selectedSeamId || props.focusSeamSignal === 0) return;
    const seam = props.calc.seams.find((s) => s.id === props.selectedSeamId);
    if (!seam) return;
    const baseR = clamp(props.calc.inputs.D / 10, 1.3, 3.1);
    const scaleFactor = (baseR * 2) / props.calc.inputs.D;
    const H_scene = clamp(props.calc.inputs.H * scaleFactor, 1.6, 4.4);
    const a = (seam.angleDeg * Math.PI) / 180;
    const y = 0.34 + seam.yNorm * H_scene;
    const tx = Math.sin(a) * baseR;
    const tz = Math.cos(a) * baseR;
    camAnimRef.current = {
      pos: new THREE.Vector3(tx * 2.15 + 0.6, Math.max(1.2, y + 1.1), tz * 2.15 + 0.6),
      target: new THREE.Vector3(tx, y, tz),
      t: 0,
    };
  }, [props.focusSeamSignal]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const w = container.clientWidth || 960;
    const h = container.clientHeight || 520;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x0b1018);
    scene.fog = new THREE.FogExp2(0x111722, 0.017);

    const camera = new THREE.PerspectiveCamera(36, w / h, 0.1, 160);
    camera.position.set(8.4, 5.6, 9.4);

    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
    });
    renderer.setSize(w, h);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setScissorTest(false);
    container.appendChild(renderer.domElement);

    const studio = setupIndustrialStudio(renderer, scene);
    const tex = createProceduralTextures();

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.075;
    controls.target.set(0, 2.0, 0);
    controls.minDistance = 2.5;
    controls.maxDistance = 26;
    controls.maxPolarAngle = Math.PI * 0.488;

    const abortTourOnInput = () => {
      camAnimRef.current = null;
      propsRef.current.onUserInteract?.();
    };
    controls.addEventListener('start', abortTourOnInput);

    // Dynamic arc light for welding
    const arcLight = new THREE.PointLight(0x7dd3fc, 0, 8, 1.5);
    scene.add(arcLight);

    // --- PERMANENT REFINERY YARD ENVIRONMENT ---
    const yardGroup = new THREE.Group();
    scene.add(yardGroup);

    // Gravel & Asphalt containment yard
    const yardGroundMat = new THREE.MeshStandardMaterial({
      map: tex.yardAlbedo,
      roughness: 0.94,
      metalness: 0.05,
    });
    const yardGround = new THREE.Mesh(new THREE.CircleGeometry(46, 64), yardGroundMat);
    yardGround.rotation.x = -Math.PI / 2;
    yardGround.position.y = -0.02;
    yardGround.receiveShadow = true;
    yardGroup.add(yardGround);

    // Concrete containment apron pad
    const apronMat = new THREE.MeshStandardMaterial({
      map: tex.concreteAlbedo,
      bumpMap: tex.concreteBump,
      bumpScale: 0.018,
      roughness: 0.88,
      metalness: 0.04,
      color: 0x868b92,
    });
    const apron = new THREE.Mesh(new THREE.CylinderGeometry(5.6, 5.75, 0.05, 64), apronMat);
    apron.position.y = 0.005;
    apron.receiveShadow = true;
    yardGroup.add(apron);

    // Secondary Containment Concrete Bund / Dike Wall (Octagonal perimeter)
    const bundRadius = 7.4;
    const bundMat = new THREE.MeshStandardMaterial({
      map: tex.concreteAlbedo,
      bumpMap: tex.concreteBump,
      bumpScale: 0.02,
      roughness: 0.9,
      metalness: 0.04,
      color: 0x7a7f86,
    });
    for (let i = 0; i < 8; i++) {
      const a1 = (i / 8) * Math.PI * 2 + Math.PI / 8;
      const a2 = ((i + 1) / 8) * Math.PI * 2 + Math.PI / 8;
      const p1 = new THREE.Vector3(Math.cos(a1) * bundRadius, 0, Math.sin(a1) * bundRadius);
      const p2 = new THREE.Vector3(Math.cos(a2) * bundRadius, 0, Math.sin(a2) * bundRadius);
      const len = p1.distanceTo(p2) + 0.14;
      const wall = new THREE.Mesh(new THREE.BoxGeometry(len, 0.42, 0.24), bundMat);
      wall.position.copy(p1).add(p2).multiplyScalar(0.5);
      wall.position.y = 0.21;
      wall.lookAt(0, 0.21, 0);
      wall.castShadow = true;
      wall.receiveShadow = true;
      yardGroup.add(wall);
    }

    // Distant Zawiya Refinery Neighboring Storage Tanks (atmospheric scale context)
    const bgTankMat = new THREE.MeshStandardMaterial({
      color: 0x4b5563,
      roughness: 0.65,
      metalness: 0.55,
    });
    const bgPositions: [number, number, number, number][] = [
      [-15, -16, 3.2, 3.6],
      [-23, -10, 2.8, 3.2],
      [17, -18, 3.5, 4.0],
    ];
    bgPositions.forEach(([bx, bz, br, bh]) => {
      const g = new THREE.Group();
      const body = new THREE.Mesh(new THREE.CylinderGeometry(br, br, bh, 24), bgTankMat);
      body.position.y = bh / 2;
      const roof = new THREE.Mesh(new THREE.ConeGeometry(br + 0.06, 0.45, 24), bgTankMat);
      roof.position.y = bh + 0.22;
      g.add(body, roof);
      g.position.set(bx, 0, bz);
      yardGroup.add(g);
    });

    // --- DYNAMIC TANK ASSEMBLY ---
    const tankRoot = new THREE.Group();
    scene.add(tankRoot);

    const dynamicRefs = {
      courseVisuals: [] as CourseVisual[],
      bottomMesh: null as THREE.Mesh | null,
      bottomBareMat: null as THREE.MeshStandardMaterial | null,
      bottomEpoxyMat: null as THREE.MeshStandardMaterial | null,
      liningMesh: null as THREE.Mesh | null,
      waterGroup: null as THREE.Group | null,
      waterTopMesh: null as THREE.Mesh | null,
      waterBodyMesh: null as THREE.Mesh | null,
      ifrGroup: null as THREE.Group | null,
      roofGroup: null as THREE.Group | null,
      nozzleGroup: null as THREE.Group | null,
      stairGroup: null as THREE.Group | null,
      sumpMesh: null as THREE.Mesh | null,
      valveWheel: null as THREE.Mesh | null,
      valveLockRing: null as THREE.Mesh | null,
      tractorGroup: null as THREE.Group | null,
      coolingTrail: null as THREE.Mesh | null,
      sparksPoints: null as THREE.Points | null,
      seamMarkers: [] as THREE.Mesh[],
      R: 2.4,
      H_scene: 3.6,
    };

    const clearGroup = (grp: THREE.Group) => {
      while (grp.children.length) {
        const ch = grp.children[0];
        grp.remove(ch);
        ch.traverse((obj) => {
          const mesh = obj as THREE.Mesh;
          if (mesh.geometry) mesh.geometry.dispose();
          if (mesh.material) {
            if (Array.isArray(mesh.material)) mesh.material.forEach((m) => m.dispose());
            else mesh.material.dispose();
          }
        });
      }
    };

    const buildTankGeometry = (c: CorePhysicsResult, isCutaway: boolean) => {
      clearGroup(tankRoot);
      dynamicRefs.courseVisuals = [];
      dynamicRefs.seamMarkers = [];

      const baseR = clamp(c.inputs.D / 10, 1.3, 3.1);
      const scaleFactor = (baseR * 2) / c.inputs.D;
      const H_scene = clamp(c.inputs.H * scaleFactor, 1.6, 4.4);
      const R = baseR;
      dynamicRefs.R = R;
      dynamicRefs.H_scene = H_scene;

      // Cutaway removes front-right quadrant facing default camera (+X, +Z)
      const thetaStart = isCutaway ? Math.PI * 0.52 : 0;
      const thetaLen = isCutaway ? Math.PI * 1.48 : Math.PI * 2;

      // 1. Reinforced Concrete Ringwall Foundation + 24 Anchor Bolt Chairs
      const ringMat = new THREE.MeshStandardMaterial({
        map: tex.concreteAlbedo,
        bumpMap: tex.concreteBump,
        bumpScale: 0.025,
        color: 0x8e939b,
        roughness: 0.88,
        metalness: 0.05,
      });
      const ringwall = new THREE.Mesh(
        new THREE.CylinderGeometry(R + 0.24, R + 0.34, 0.30, 64),
        ringMat
      );
      ringwall.position.y = 0.15;
      ringwall.castShadow = true;
      ringwall.receiveShadow = true;
      ringwall.userData.inspectKey = 'shell_sizing';
      tankRoot.add(ringwall);

      // Anchor bolt chairs & nuts around concrete ringwall
      const boltMat = new THREE.MeshStandardMaterial({
        color: 0x525b68,
        roughness: 0.42,
        metalness: 0.85,
      });
      const chairGeo = new THREE.BoxGeometry(0.08, 0.12, 0.09);
      const nutGeo = new THREE.CylinderGeometry(0.018, 0.018, 0.06, 6);
      for (let b = 0; b < 24; b++) {
        const a = (b / 24) * Math.PI * 2;
        if (isCutaway && a < thetaStart) continue;
        const chair = new THREE.Mesh(chairGeo, boltMat);
        chair.position.set(Math.sin(a) * (R + 0.07), 0.34, Math.cos(a) * (R + 0.07));
        chair.rotation.y = a;
        chair.castShadow = true;
        tankRoot.add(chair);

        const nut = new THREE.Mesh(nutGeo, boltMat);
        nut.position.set(Math.sin(a) * (R + 0.09), 0.41, Math.cos(a) * (R + 0.09));
        tankRoot.add(nut);
      }

      // Annular Bottom Plate (bare carbon steel initially; turns glossy EI 1541 only at Stage 6+ for Jet A-1)
      const bottomBareMat = new THREE.MeshStandardMaterial({
        map: tex.steelAlbedo,
        roughnessMap: tex.steelRoughness,
        bumpMap: tex.steelBump,
        bumpScale: 0.01,
        color: 0x6c7582,
        roughness: 0.58,
        metalness: 0.72,
      });
      const bottomEpoxyMat = new THREE.MeshStandardMaterial({
        color: 0xeae4d3,
        roughness: 0.22,
        metalness: 0.06,
      });
      const bottomMesh = new THREE.Mesh(
        new THREE.CylinderGeometry(R + 0.05, R + 0.05, 0.045, 64),
        bottomBareMat
      );
      bottomMesh.position.y = 0.315;
      bottomMesh.receiveShadow = true;
      bottomMesh.userData.inspectKey = 'product_spec';
      tankRoot.add(bottomMesh);
      dynamicRefs.bottomMesh = bottomMesh;
      dynamicRefs.bottomBareMat = bottomBareMat;
      dynamicRefs.bottomEpoxyMat = bottomEpoxyMat;

      // JIG 1 Water Draw-Off Sump (Jet A-1)
      const sumpMat = new THREE.MeshStandardMaterial({
        color: 0x2a313b,
        roughness: 0.45,
        metalness: 0.75,
      });
      const sumpMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.19, 0.14, 24), sumpMat);
      sumpMesh.position.set(R * 0.42, 0.31, R * 0.24);
      sumpMesh.visible = c.product.requiresSlopedBottomSump;
      sumpMesh.userData.inspectKey = 'product_spec';
      tankRoot.add(sumpMesh);
      dynamicRefs.sumpMesh = sumpMesh;

      // 2. Thick-Walled Shell Courses (1..N) + Aligned Girth Weld Beads + Staggered Vertical Seams
      const courseH = H_scene / c.N;
      const baseSteelHex =
        c.grade.id === 'A516_70'
          ? 0x8a97a8
          : c.grade.id === 'A516_60'
            ? 0x808d9e
            : c.grade.id === 'A283_C'
              ? 0x767069
              : 0x7c8796;

      const cutCapMat = new THREE.MeshStandardMaterial({
        color: 0xc2cbd6,
        roughness: 0.32,
        metalness: 0.9,
      });
      const weldBeadMat = new THREE.MeshStandardMaterial({
        color: 0xa6b2c2,
        bumpMap: tex.weldRippleBump,
        bumpScale: 0.015,
        roughness: 0.34,
        metalness: 0.88,
      });

      c.courses.forEach((cr, idx) => {
        const yCenter = 0.34 + (idx + 0.5) * courseH;
        // Real thickness step-down visually scaled so thick bottom plates vs thin upper plates are unmistakable
        const wallThick = 0.022 + (cr.tNom / 1000) * 2.2;
        const rInner = R - 0.01;
        const rOuter = rInner + wallThick;

        const cMat = new THREE.MeshStandardMaterial({
          map: tex.steelAlbedo,
          roughnessMap: tex.steelRoughness,
          bumpMap: tex.steelBump,
          bumpScale: 0.012,
          color: baseSteelHex,
          roughness: 0.42,
          metalness: 0.78,
          envMapIntensity: 0.95,
        });

        const { group: courseGrp, outerMesh } = createThickCourseGroup(
          rInner,
          rOuter,
          courseH - 0.01,
          thetaStart,
          thetaLen,
          isCutaway,
          cMat,
          cutCapMat
        );
        courseGrp.position.y = yCenter;
        outerMesh.userData.inspectKey = 'shell_sizing';
        outerMesh.userData.courseIndex = idx + 1;

        // Properly aligned horizontal girth weld bead at bottom of course
        const girthGeo = createAlignedRingGeometry(rOuter + 0.004, 0.012, thetaStart, thetaLen, 8, 64);
        const girthBead = new THREE.Mesh(girthGeo, weldBeadMat);
        girthBead.position.y = -courseH / 2 + 0.005;
        courseGrp.add(girthBead);

        // Staggered vertical plate seams around each course (API 650 Sec. 5.1.5.2)
        const numPlates = Math.max(4, Math.round((Math.PI * c.inputs.D) / 9));
        const vertSeamGeo = new THREE.CylinderGeometry(0.009, 0.009, courseH - 0.012, 6);
        for (let p = 0; p < numPlates; p++) {
          const ang = ((p + (idx % 2) * 0.5) / numPlates) * Math.PI * 2;
          if (isCutaway && ang < thetaStart + 0.03) continue;
          const vBead = new THREE.Mesh(vertSeamGeo, weldBeadMat);
          vBead.position.set(Math.sin(ang) * (rOuter + 0.004), 0, Math.cos(ang) * (rOuter + 0.004));
          courseGrp.add(vBead);
        }

        tankRoot.add(courseGrp);
        dynamicRefs.courseVisuals.push({
          group: courseGrp,
          outerMesh,
          mat: cMat,
          baseHex: baseSteelHex,
          yCenter,
          tNom: cr.tNom,
          courseNum: idx + 1,
        });
      });

      // 3. Internal EI 1541 Glossy Light Epoxy Lining (lower 28% shell, Stage 6+ for Jet A-1)
      const liningMat = new THREE.MeshStandardMaterial({
        color: 0xf0eadb,
        roughness: 0.2,
        metalness: 0.06,
        side: THREE.BackSide,
      });
      const liningH = H_scene * 0.28;
      const liningMesh = new THREE.Mesh(
        new THREE.CylinderGeometry(R - 0.018, R - 0.018, liningH, 64, 1, true, thetaStart, thetaLen),
        liningMat
      );
      liningMesh.position.y = 0.34 + liningH / 2;
      liningMesh.userData.inspectKey = 'product_spec';
      tankRoot.add(liningMesh);
      dynamicRefs.liningMesh = liningMesh;

      // 4. Hydrotest Water Volume + Animated Rippled Surface (Stage 7)
      const waterGroup = new THREE.Group();
      const waterBodyMat = new THREE.MeshPhysicalMaterial({
        color: 0x0284c7,
        roughness: 0.12,
        metalness: 0.05,
        transmission: 0.35,
        transparent: true,
        opacity: 0.55,
        side: THREE.DoubleSide,
      });
      const waterBodyMesh = new THREE.Mesh(
        new THREE.CylinderGeometry(R - 0.035, R - 0.035, 1.0, 56, 1, true, thetaStart, thetaLen),
        waterBodyMat
      );
      waterGroup.add(waterBodyMesh);

      const waterTopGeo = new THREE.CircleGeometry(R - 0.035, 48, -thetaStart + Math.PI / 2 - thetaLen, thetaLen);
      const waterTopMat = new THREE.MeshStandardMaterial({
        color: 0x38bdf8,
        roughness: 0.14,
        metalness: 0.25,
        transparent: true,
        opacity: 0.72,
        side: THREE.DoubleSide,
      });
      const waterTopMesh = new THREE.Mesh(waterTopGeo, waterTopMat);
      waterTopMesh.rotation.x = -Math.PI / 2;
      waterTopMesh.position.y = 0.5;
      waterGroup.add(waterTopMesh);
      waterGroup.visible = false;
      waterGroup.userData.inspectKey = 'hydrotest_gate';
      tankRoot.add(waterGroup);
      dynamicRefs.waterGroup = waterGroup;
      dynamicRefs.waterBodyMesh = waterBodyMesh;
      dynamicRefs.waterTopMesh = waterTopMesh;

      // 5. Detailed Internal Floating Roof (IFR — API 650 Annex H)
      const ifrGroup = new THREE.Group();
      const ifrDeckMat = new THREE.MeshStandardMaterial({
        color: 0xdbe4ee,
        roughness: 0.32,
        metalness: 0.78,
      });
      const ifrDeck = new THREE.Mesh(new THREE.CylinderGeometry(R - 0.09, R - 0.09, 0.045, 56), ifrDeckMat);
      ifrDeck.castShadow = true;
      ifrDeck.receiveShadow = true;
      ifrGroup.add(ifrDeck);

      // Radial aluminum pontoon frame beams
      const beamMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.38, metalness: 0.85 });
      for (let b = 0; b < 6; b++) {
        const beam = new THREE.Mesh(new THREE.BoxGeometry((R - 0.12) * 2, 0.04, 0.045), beamMat);
        beam.rotation.y = (b / 6) * Math.PI;
        beam.position.y = 0.035;
        ifrGroup.add(beam);
      }

      // Perimeter tubular buoyancy pontoons + dual elastomeric rim seal
      const pontoonGeo = createAlignedRingGeometry(R - 0.14, 0.055, 0, Math.PI * 2, 10, 56);
      ifrGroup.add(new THREE.Mesh(pontoonGeo, ifrDeckMat));

      const sealMat = new THREE.MeshStandardMaterial({ color: 0x181c24, roughness: 0.85, metalness: 0.1 });
      const sealGeo = createAlignedRingGeometry(R - 0.06, 0.036, 0, Math.PI * 2, 8, 56);
      ifrGroup.add(new THREE.Mesh(sealGeo, sealMat));

      // 8 Support legs
      for (let k = 0; k < 8; k++) {
        const ang = (k / 8) * Math.PI * 2;
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.28, 8), beamMat);
        leg.position.set(Math.cos(ang) * (R * 0.68), -0.14, Math.sin(ang) * (R * 0.68));
        ifrGroup.add(leg);
      }
      ifrGroup.position.y = 0.62;
      ifrGroup.traverse((o) => {
        o.userData.inspectKey = 'product_spec';
      });
      tankRoot.add(ifrGroup);
      dynamicRefs.ifrGroup = ifrGroup;

      // 6. Top Curb Angle, Intermediate Wind Girder, Cone Roof, Rafters, PVRV & Annex H Vents (Stage 4+)
      const roofGroup = new THREE.Group();
      const steelTrimMat = new THREE.MeshStandardMaterial({
        color: 0x9aa6b6,
        roughness: 0.34,
        metalness: 0.86,
      });

      // Top curb angle
      const curbGeo = createAlignedRingGeometry(R + 0.055, 0.036, thetaStart, thetaLen, 8, 64);
      const curb = new THREE.Mesh(curbGeo, steelTrimMat);
      curb.position.y = 0.34 + H_scene;
      roofGroup.add(curb);

      // Intermediate Wind Girder with stiffening gussets at 76% height
      const wgY = 0.34 + H_scene * 0.76;
      const wgGeo = createAlignedRingGeometry(R + 0.085, 0.028, thetaStart, thetaLen, 8, 64);
      const wg = new THREE.Mesh(wgGeo, steelTrimMat);
      wg.position.y = wgY;
      roofGroup.add(wg);

      // Cone Roof with internal radial rafters
      const coneH = Math.max(0.24, R * c.inputs.roofSlope * 2.2);
      const roofMat = new THREE.MeshStandardMaterial({
        map: tex.steelAlbedo,
        roughnessMap: tex.steelRoughness,
        color: c.frangible.isFrangible ? 0x9aa7b8 : 0xc2651c,
        roughness: 0.4,
        metalness: 0.74,
        side: THREE.DoubleSide,
      });
      const cone = new THREE.Mesh(
        new THREE.ConeGeometry(R + 0.08, coneH, 64, 1, true, thetaStart, thetaLen),
        roofMat
      );
      cone.position.y = 0.34 + H_scene + coneH / 2;
      cone.castShadow = true;
      cone.receiveShadow = true;
      roofGroup.add(cone);

      // Internal roof rafters (visible on cutaway)
      const rafterLen = Math.sqrt(R * R + coneH * coneH);
      const rafterTilt = Math.atan2(coneH, R);
      for (let rIdx = 0; rIdx < 12; rIdx++) {
        const a = (rIdx / 12) * Math.PI * 2;
        if (isCutaway && a < thetaStart + 0.05) continue;
        const rafter = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.06, rafterLen), beamMat);
        rafter.position.set(
          Math.sin(a) * (R * 0.5),
          0.34 + H_scene + coneH * 0.48,
          Math.cos(a) * (R * 0.5)
        );
        rafter.rotation.order = 'YXZ';
        rafter.rotation.y = a;
        rafter.rotation.x = rafterTilt;
        roofGroup.add(rafter);
      }

      // 2 Anti-rotation IFR guide poles (Jet A-1)
      if (c.product.requiresIfr) {
        for (const a of [Math.PI * 0.85, Math.PI * 1.65]) {
          const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, H_scene + 0.25, 10), steelTrimMat);
          pole.position.set(Math.sin(a) * (R * 0.52), 0.34 + H_scene / 2, Math.cos(a) * (R * 0.52));
          roofGroup.add(pole);
        }
        // Annex H Perimeter Circulation Vents
        for (let vIdx = 0; vIdx < 6; vIdx++) {
          const a = (vIdx / 6) * Math.PI * 2 + 0.4;
          if (isCutaway && a < thetaStart + 0.1) continue;
          const vBox = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.11, 0.12), steelTrimMat);
          vBox.position.set(Math.sin(a) * (R + 0.04), 0.34 + H_scene - 0.12, Math.cos(a) * (R + 0.04));
          vBox.rotation.y = a;
          roofGroup.add(vBox);
        }
      }

      // Center Pressure-Vacuum Relief Valve (PVRV)
      const pvrvBase = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 0.24, 20), steelTrimMat);
      pvrvBase.position.y = 0.34 + H_scene + coneH + 0.1;
      const pvrvCap = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.16, 0.06, 20), steelTrimMat);
      pvrvCap.position.y = 0.34 + H_scene + coneH + 0.24;
      roofGroup.add(pvrvBase, pvrvCap);

      // Roof Perimeter Safety Handrail (around gauger platform landing)
      const safetyYellowMat = new THREE.MeshStandardMaterial({
        color: 0xeab308,
        roughness: 0.42,
        metalness: 0.35,
      });
      const railGeo1 = createAlignedRingGeometry(R - 0.06, 0.014, Math.PI * 1.15, Math.PI * 0.45, 6, 24);
      const topRail = new THREE.Mesh(railGeo1, safetyYellowMat);
      topRail.position.y = 0.34 + H_scene + 0.38;
      const midRail = new THREE.Mesh(railGeo1.clone(), safetyYellowMat);
      midRail.position.y = 0.34 + H_scene + 0.2;
      roofGroup.add(topRail, midRail);

      roofGroup.traverse((o) => {
        o.userData.inspectKey = 'frangible';
      });
      tankRoot.add(roofGroup);
      dynamicRefs.roofGroup = roofGroup;

      // 7. Bolted Nozzles, 24" Manway with Davit Arm, Piping & Gate Valve (Stage 5+)
      const nozzleGroup = new THREE.Group();
      const nozMat = new THREE.MeshStandardMaterial({ color: 0x9aa6b4, roughness: 0.32, metalness: 0.88 });
      const copperFlangeMat = new THREE.MeshStandardMaterial({ color: 0xd97742, roughness: 0.38, metalness: 0.62 });

      const buildBoltedNozzle = (
        angDeg: number,
        yPos: number,
        rad: number,
        len: number,
        isManway: boolean
      ) => {
        const g = new THREE.Group();
        // Reinforcement Pad (Repad)
        const pad = new THREE.Mesh(new THREE.CylinderGeometry(rad * 1.72, rad * 1.78, 0.04, 24), nozMat);
        pad.rotation.z = Math.PI / 2;
        pad.position.x = 0.02;
        g.add(pad);

        // Nozzle Neck
        const pipe = new THREE.Mesh(new THREE.CylinderGeometry(rad, rad, len, 24), nozMat);
        pipe.rotation.z = Math.PI / 2;
        pipe.position.x = len / 2;
        pipe.castShadow = true;
        g.add(pipe);

        // Raised-Face Bolted Flange
        const fl = new THREE.Mesh(
          new THREE.CylinderGeometry(rad * 1.48, rad * 1.48, 0.055, 24),
          isManway ? nozMat : copperFlangeMat
        );
        fl.rotation.z = Math.PI / 2;
        fl.position.x = len;
        g.add(fl);

        // Stud Bolts around Flange Circle
        const boltCount = isManway ? 14 : 8;
        const studGeo = new THREE.CylinderGeometry(0.012, 0.012, 0.09, 6);
        for (let b = 0; b < boltCount; b++) {
          const ba = (b / boltCount) * Math.PI * 2;
          const stud = new THREE.Mesh(studGeo, boltMat);
          stud.rotation.z = Math.PI / 2;
          stud.position.set(len, Math.cos(ba) * rad * 1.28, Math.sin(ba) * rad * 1.28);
          g.add(stud);
        }

        // Swinging Davit Arm for 24" Manway Cover
        if (isManway) {
          const davitVert = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.42, 8), nozMat);
          davitVert.position.set(len - 0.08, 0.14, rad * 1.55);
          const davitArm = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, rad * 1.6, 8), nozMat);
          davitArm.rotation.x = Math.PI / 2;
          davitArm.position.set(len - 0.02, 0.34, rad * 0.78);
          g.add(davitVert, davitArm);
        }

        const a = (angDeg * Math.PI) / 180;
        g.position.set(Math.sin(a) * R, yPos, Math.cos(a) * R);
        g.rotation.y = a - Math.PI / 2;
        return g;
      };

      // Product Inlet Nozzle (315 deg) + Yard Suction Pipe & Hydrotest Gate Valve
      const inletAng = (315 * Math.PI) / 180;
      const inletY = 0.34 + H_scene * 0.12;
      nozzleGroup.add(buildBoltedNozzle(315, inletY, 0.12, 0.54, false));

      // Yard piping extending radially from inlet nozzle to Gate Valve
      const pipeRun = new THREE.Group();
      const runPipe = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 1.9, 18), nozMat);
      runPipe.rotation.z = Math.PI / 2;
      runPipe.position.x = 1.48;
      runPipe.castShadow = true;
      pipeRun.add(runPipe);

      // Gate Valve Body + Handwheel (colored dynamically by hydrotestReady!)
      const valveBody = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.3, 0.24), nozMat);
      valveBody.position.set(1.35, 0, 0);
      const valveStem = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.28, 10), nozMat);
      valveStem.position.set(1.35, 0.24, 0);
      const valveWheelMat = new THREE.MeshStandardMaterial({
        color: 0x34d399,
        roughness: 0.35,
        metalness: 0.55,
      });
      const valveWheel = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.022, 8, 20), valveWheelMat);
      valveWheel.rotation.x = Math.PI / 2;
      valveWheel.position.set(1.35, 0.38, 0);
      const valveLockRing = new THREE.Mesh(
        new THREE.TorusGeometry(0.22, 0.018, 8, 24),
        new THREE.MeshBasicMaterial({ color: 0xf43f5e })
      );
      valveLockRing.rotation.x = Math.PI / 2;
      valveLockRing.position.set(1.35, 0.38, 0);
      valveLockRing.visible = false;
      pipeRun.add(valveBody, valveStem, valveWheel, valveLockRing);

      pipeRun.position.set(Math.sin(inletAng) * R, inletY, Math.cos(inletAng) * R);
      pipeRun.rotation.y = inletAng - Math.PI / 2;
      nozzleGroup.add(pipeRun);
      dynamicRefs.valveWheel = valveWheel;
      dynamicRefs.valveLockRing = valveLockRing;

      // 24" Manway (255 deg)
      nozzleGroup.add(buildBoltedNozzle(255, 0.34 + H_scene * 0.14, 0.23, 0.38, true));

      nozzleGroup.traverse((o) => {
        o.userData.inspectKey = 'hi_eff';
      });
      tankRoot.add(nozzleGroup);
      dynamicRefs.nozzleGroup = nozzleGroup;

      // 8. Industrial Spiral Stairway with Continuous Stringers, Handrails & Gauger Platform (Stage 5+)
      const stairGroup = new THREE.Group();
      const treadMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.52, metalness: 0.78 });
      const steps = 26;
      const startAng = Math.PI * 0.92;
      const sweepAng = Math.PI * 0.62;
      const innerPts: THREE.Vector3[] = [];
      const outerPts: THREE.Vector3[] = [];
      const handTopPts: THREE.Vector3[] = [];
      const handMidPts: THREE.Vector3[] = [];

      for (let s = 0; s < steps; s++) {
        const frac = s / (steps - 1);
        const ang = startAng + frac * sweepAng;
        const yS = 0.36 + frac * H_scene;
        const rIn = R + 0.07;
        const rOut = R + 0.38;
        const rMid = (rIn + rOut) / 2;

        const tread = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.026, 0.15), treadMat);
        tread.position.set(Math.sin(ang) * rMid, yS, Math.cos(ang) * rMid);
        tread.rotation.y = ang - Math.PI / 2;
        tread.castShadow = true;
        stairGroup.add(tread);

        innerPts.push(new THREE.Vector3(Math.sin(ang) * rIn, yS - 0.02, Math.cos(ang) * rIn));
        outerPts.push(new THREE.Vector3(Math.sin(ang) * rOut, yS - 0.02, Math.cos(ang) * rOut));
        handTopPts.push(new THREE.Vector3(Math.sin(ang) * rOut, yS + 0.36, Math.cos(ang) * rOut));
        handMidPts.push(new THREE.Vector3(Math.sin(ang) * rOut, yS + 0.19, Math.cos(ang) * rOut));

        if (s % 3 === 0 || s === steps - 1) {
          const post = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.013, 0.4, 6), safetyYellowMat);
          post.position.set(Math.sin(ang) * rOut, yS + 0.18, Math.cos(ang) * rOut);
          stairGroup.add(post);
        }
      }

      // Continuous stringers & tubular handrails
      const stringerMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.45, metalness: 0.8 });
      stairGroup.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(innerPts), 40, 0.024, 6, false), stringerMat));
      stairGroup.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(outerPts), 40, 0.026, 6, false), stringerMat));
      stairGroup.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(handTopPts), 40, 0.015, 6, false), safetyYellowMat));
      stairGroup.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(handMidPts), 40, 0.011, 6, false), safetyYellowMat));

      // Top Gauger's Platform Landing
      const topAng = startAng + sweepAng + 0.08;
      const plat = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.04, 0.56), treadMat);
      plat.position.set(Math.sin(topAng) * (R + 0.24), 0.36 + H_scene, Math.cos(topAng) * (R + 0.24));
      plat.rotation.y = topAng - Math.PI / 2;
      stairGroup.add(plat);

      tankRoot.add(stairGroup);
      dynamicRefs.stairGroup = stairGroup;

      // 9. Detailed AGW / SAW Welding Tractor + Molten Pool + Cooling Trail + Gravity Sparks
      const tractorGroup = new THREE.Group();
      const bodyMat = new THREE.MeshStandardMaterial({ color: 0xd97742, roughness: 0.34, metalness: 0.58 });
      const darkMat = new THREE.MeshStandardMaterial({ color: 0x1e242d, roughness: 0.55, metalness: 0.72 });

      const chassis = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.34, 0.52), bodyMat);
      chassis.position.set(0.18, 0.02, 0);
      chassis.castShadow = true;
      tractorGroup.add(chassis);

      // Flux hopper cone + wire spool reel
      const hopper = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.26, 14), darkMat);
      hopper.rotation.z = Math.PI;
      hopper.position.set(0.18, 0.28, -0.08);
      tractorGroup.add(hopper);

      const spool = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.07, 18), steelTrimMat);
      spool.rotation.z = Math.PI / 2;
      spool.position.set(0.32, 0.14, 0.1);
      tractorGroup.add(spool);

      // Torch nozzle pointing into seam
      const torch = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.032, 0.18, 10), copperFlangeMat);
      torch.rotation.z = Math.PI / 2.2;
      torch.position.set(0.06, -0.02, 0);
      tractorGroup.add(torch);

      // Glowing molten weld pool
      const poolMesh = new THREE.Mesh(
        new THREE.SphereGeometry(0.058, 14, 14),
        new THREE.MeshBasicMaterial({ color: 0xfff8dc })
      );
      poolMesh.position.set(0.01, -0.03, 0);
      tractorGroup.add(poolMesh);

      // Elongated cooling thermal trail
      const trailGeo = new THREE.CapsuleGeometry(0.024, 0.56, 6, 12);
      trailGeo.rotateX(Math.PI / 2);
      const coolingTrail = new THREE.Mesh(
        trailGeo,
        new THREE.MeshBasicMaterial({ color: 0xf97316, transparent: true, opacity: 0.88 })
      );
      coolingTrail.position.set(0.01, -0.03, -0.32);
      tractorGroup.add(coolingTrail);
      dynamicRefs.coolingTrail = coolingTrail;

      // Gravity sparks particle system
      const sparkCount = 48;
      const sparkPos = new Float32Array(sparkCount * 3);
      const sparkGeo = new THREE.BufferGeometry();
      sparkGeo.setAttribute('position', new THREE.BufferAttribute(sparkPos, 3));
      const sparkMat = new THREE.PointsMaterial({
        color: 0xfde047,
        size: 0.055,
        transparent: true,
        opacity: 0.95,
      });
      const sparksPoints = new THREE.Points(sparkGeo, sparkMat);
      tractorGroup.add(sparksPoints);
      dynamicRefs.sparksPoints = sparksPoints;

      tankRoot.add(tractorGroup);
      dynamicRefs.tractorGroup = tractorGroup;

      // 10. 3D-Linked Digital Weld Passport Seam Markers
      const markerGeo = new THREE.OctahedronGeometry(0.075, 0);
      c.seams.forEach((seam) => {
        const isPass = seam.status === 'PASS';
        const mMat = new THREE.MeshStandardMaterial({
          color: isPass ? 0x34d399 : 0xf43f5e,
          emissive: isPass ? 0x059669 : 0xe11d48,
          emissiveIntensity: isPass ? 0.45 : 0.9,
          roughness: 0.25,
          metalness: 0.3,
        });
        const m = new THREE.Mesh(markerGeo, mMat);
        const a = (seam.angleDeg * Math.PI) / 180;
        const rM = seam.familyId === 'bottom_lap' ? R * 0.55 : R + 0.14;
        const yM = 0.34 + seam.yNorm * H_scene;
        m.position.set(Math.sin(a) * rM, yM, Math.cos(a) * rM);
        m.userData.seamId = seam.id;
        m.userData.seam = seam;
        tankRoot.add(m);
        dynamicRefs.seamMarkers.push(m);
      });
    };

    // Raycasting for seam selection & inspect
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let downPt = { x: 0, y: 0 };

    const getHit = (clientX: number, clientY: number) => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const markerHits = raycaster.intersectObjects(
        dynamicRefs.seamMarkers.filter((m) => m.visible),
        false
      );
      if (markerHits.length > 0) {
        return { type: 'seam' as const, obj: markerHits[0].object, x: clientX - rect.left, y: clientY - rect.top };
      }
      const tankHits = raycaster.intersectObjects(tankRoot.children, true);
      if (tankHits.length > 0) {
        return { type: 'part' as const, obj: tankHits[0].object, x: clientX - rect.left, y: clientY - rect.top };
      }
      return null;
    };

    const onDown = (e: PointerEvent) => {
      downPt = { x: e.clientX, y: e.clientY };
    };
    const onUp = (e: PointerEvent) => {
      if (Math.hypot(e.clientX - downPt.x, e.clientY - downPt.y) > 6) return;
      const hit = getHit(e.clientX, e.clientY);
      if (!hit) return;
      if (hit.type === 'seam' && hit.obj.userData.seamId) {
        propsRef.current.onSelectSeam(hit.obj.userData.seamId);
      } else if (hit.type === 'part' && hit.obj.userData.inspectKey) {
        propsRef.current.onInspect(hit.obj.userData.inspectKey);
      }
    };
    const onMove = (e: PointerEvent) => {
      const hit = getHit(e.clientX, e.clientY);
      if (hit && hit.type === 'seam' && hit.obj.userData.seam) {
        renderer.domElement.style.cursor = 'pointer';
        setHoverInfo({ x: hit.x, y: hit.y, seam: hit.obj.userData.seam });
      } else {
        renderer.domElement.style.cursor = 'grab';
        setHoverInfo(null);
      }
    };

    renderer.domElement.addEventListener('pointerdown', onDown);
    renderer.domElement.addEventListener('pointerup', onUp);
    renderer.domElement.addEventListener('pointermove', onMove);

    // ResizeObserver
    const ro = new ResizeObserver(() => {
      if (!container) return;
      const nw = container.clientWidth || 640;
      const nh = container.clientHeight || 420;
      camera.aspect = nw / nh;
      camera.updateProjectionMatrix();
      renderer.setSize(nw, nh);
    });
    ro.observe(container);

    // WebGL Context & Tab Visibility Recovery
    const onContextLost = (ev: Event) => {
      ev.preventDefault();
    };
    const onRestore = () => studio.restore();
    renderer.domElement.addEventListener('webglcontextlost', onContextLost, false);
    renderer.domElement.addEventListener('webglcontextrestored', onRestore, false);
    const onVisibility = () => {
      if (!document.hidden) studio.restore();
    };
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('focus', onRestore);
    window.addEventListener('pageshow', onRestore);

    let lastSig = '';
    const makeSig = (c: CorePhysicsResult, cut: boolean) =>
      `${c.inputs.D}|${c.inputs.H}|${c.N}|${c.inputs.productId}|${c.inputs.steelGradeId}|${c.frangible.isFrangible}|${cut}|${c.seams.map((s) => s.status).join('')}`;

    const tmpCol = new THREE.Color();
    let clockT = 0;
    let rafId = 0;

    const applySceneState = (
      c: CorePhysicsResult,
      stg: number,
      buildProg: number,
      hydroPct: number,
      thermal: boolean,
      tAnim: number,
      legacyOverride: boolean
    ) => {
      const R = dynamicRefs.R;
      const H_s = dynamicRefs.H_scene;
      const courseCount = dynamicRefs.courseVisuals.length;

      // Progressive Course-by-Course Erection in Stage 3!
      // buildProg (0..1) maps across upper courses 2..N
      const upperCount = Math.max(1, courseCount - 1);
      const exactCoursesBuilt =
        stg === 1
          ? 0
          : stg === 2
            ? 1
            : stg === 3
              ? 1 + buildProg * upperCount
              : courseCount;

      const activeErectCourse = Math.min(courseCount, Math.max(2, Math.ceil(exactCoursesBuilt)));

      dynamicRefs.courseVisuals.forEach((item, idx) => {
        const cNum = item.courseNum;
        if (stg === 1) {
          item.group.visible = false;
        } else if (stg === 2) {
          item.group.visible = cNum === 1;
          item.group.position.y = item.yCenter;
        } else if (stg === 3) {
          const isBuilt = cNum <= Math.ceil(exactCoursesBuilt);
          item.group.visible = isBuilt;
          if (cNum === Math.ceil(exactCoursesBuilt) && cNum > 1) {
            const frac = exactCoursesBuilt - Math.floor(exactCoursesBuilt);
            const dropOffset = frac > 0 && frac < 0.35 ? (1 - frac / 0.35) * 0.65 : 0;
            item.group.position.y = item.yCenter + dropOffset;
          } else {
            item.group.position.y = item.yCenter;
          }
        } else {
          item.group.visible = true;
          item.group.position.y = item.yCenter;
        }

        // True Legacy 1974 vs Modern API 650 thickness & patina difference in Split-Screen!
        if (legacyOverride) {
          item.group.scale.set(1.028, 1, 1.028); // A283-C requires ~18-26% thicker lower plates
          item.mat.map = tex.legacyAlbedo;
          item.mat.roughness = 0.62;
        } else {
          item.group.scale.set(1, 1, 1);
          item.mat.map = tex.steelAlbedo;
          item.mat.roughness = 0.42;
        }

        // Thermal / Hydrostatic Stress coloring
        if (thermal) {
          if (stg === 7) {
            const normStress = clamp(1 - idx / Math.max(1, courseCount - 1), 0.1, 0.98);
            sampleFlirColor(normStress, tmpCol);
            item.mat.color.copy(tmpCol);
            item.mat.emissive.copy(tmpCol).multiplyScalar(0.24);
          } else {
            const targetCourse = stg === 2 ? 1 : activeErectCourse;
            const dist = Math.abs(cNum - targetCourse);
            const heatNorm = clamp(
              0.15 + (0.72 / (1 + dist * 1.35)) * clamp(c.HI_eff / 2.8, 0.45, 1.3),
              0.08,
              0.98
            );
            sampleFlirColor(heatNorm, tmpCol);
            item.mat.color.copy(tmpCol);
            item.mat.emissive.copy(tmpCol).multiplyScalar(dist === 0 ? 0.34 : 0.09);
          }
        } else {
          item.mat.color.setHex(legacyOverride ? 0x7c7369 : item.baseHex);
          item.mat.emissive.setHex(0x000000);
        }
      });

      // Bottom plate epoxy ONLY applied at Stage 6+ for Jet A-1 (fixes Stage 1 white-floor bug!)
      if (dynamicRefs.bottomMesh && dynamicRefs.bottomBareMat && dynamicRefs.bottomEpoxyMat) {
        const epoxyActive = stg >= 6 && c.product.requiresEi1541Lining;
        dynamicRefs.bottomMesh.material = epoxyActive
          ? dynamicRefs.bottomEpoxyMat
          : dynamicRefs.bottomBareMat;
      }

      if (dynamicRefs.roofGroup) dynamicRefs.roofGroup.visible = stg >= 4;
      if (dynamicRefs.nozzleGroup) dynamicRefs.nozzleGroup.visible = stg >= 5;
      if (dynamicRefs.stairGroup) dynamicRefs.stairGroup.visible = stg >= 5;
      if (dynamicRefs.liningMesh) {
        dynamicRefs.liningMesh.visible = stg >= 6 && c.product.requiresEi1541Lining;
      }

      // Gate Valve Visual Interlock (Green = APPROVED, Red Pulsing Lock = HOLD)
      if (dynamicRefs.valveWheel && dynamicRefs.valveLockRing) {
        const wMat = dynamicRefs.valveWheel.material as THREE.MeshStandardMaterial;
        wMat.color.setHex(c.hydrotestReady ? 0x34d399 : 0xf43f5e);
        dynamicRefs.valveLockRing.visible = !c.hydrotestReady;
        if (!c.hydrotestReady) {
          dynamicRefs.valveLockRing.scale.setScalar(1 + 0.14 * Math.sin(tAnim * 7));
        }
      }

      // Stage 7 Hydrotest Water Fill & IFR Lift (Strict QA Interlock: locked at 0% if HOLD!)
      const effectiveFillFrac = stg === 7 && c.hydrotestReady ? clamp(hydroPct / 100, 0, 1) : 0;
      const maxWaterH = H_s * (c.inputs.H_liq / c.inputs.H);
      const curWaterH = maxWaterH * effectiveFillFrac;

      if (dynamicRefs.waterGroup && dynamicRefs.waterBodyMesh && dynamicRefs.waterTopMesh) {
        dynamicRefs.waterGroup.visible = stg === 7 && c.hydrotestReady && curWaterH > 0.04;
        if (dynamicRefs.waterGroup.visible) {
          dynamicRefs.waterBodyMesh.scale.y = curWaterH;
          dynamicRefs.waterBodyMesh.position.y = 0.34 + curWaterH / 2;
          dynamicRefs.waterTopMesh.position.y = 0.34 + curWaterH + Math.sin(tAnim * 2.2) * 0.012;
          dynamicRefs.waterTopMesh.rotation.z = tAnim * 0.15;
        }
      }

      if (dynamicRefs.ifrGroup) {
        dynamicRefs.ifrGroup.visible = stg >= 4 && c.product.requiresIfr;
        dynamicRefs.ifrGroup.position.y =
          stg === 7 && c.hydrotestReady ? Math.max(0.62, 0.34 + curWaterH + 0.04) : 0.62;
      }

      // Stage-Accurate Welding Animation (S1 Floor Lap, S2 T-Joint, S3 Active Girth, S5 Localized Nozzle GTAW)
      const weldingActive = stg === 1 || stg === 2 || stg === 3 || stg === 5;
      if (dynamicRefs.tractorGroup && dynamicRefs.coolingTrail && dynamicRefs.sparksPoints) {
        dynamicRefs.tractorGroup.visible = weldingActive;
        if (weldingActive) {
          const speedScale = legacyOverride ? 0.32 : clamp(c.inputs.v / 320, 0.35, 1.8);
          let wx = 0;
          let wy = 0.38;
          let wz = 0;
          let wRotY = 0;

          if (stg === 1) {
            // S1: Bottom lap seam sweep across floor
            const sweep = Math.sin(tAnim * 0.7 * speedScale) * (R * 0.68);
            wx = sweep;
            wy = 0.42;
            wz = 0.25;
            wRotY = Math.PI / 2;
          } else if (stg === 2) {
            // S2: Shell-to-Bottom SMAW 2F T-Joint
            const orbitAng = tAnim * 0.55 * speedScale;
            wx = Math.sin(orbitAng) * R;
            wy = 0.40;
            wz = Math.cos(orbitAng) * R;
            wRotY = orbitAng - Math.PI / 2;
          } else if (stg === 3) {
            // S3: AGW/SAW orbiting the active upper course girth seam!
            const orbitAng = tAnim * 0.62 * speedScale;
            const courseH = H_s / c.N;
            const seamY = 0.34 + (activeErectCourse - 1) * courseH;
            wx = Math.sin(orbitAng) * R;
            wy = seamY;
            wz = Math.cos(orbitAng) * R;
            wRotY = orbitAng - Math.PI / 2;
          } else {
            // S5: Localized GTAW root pass right around the 315° Inlet Nozzle repad (never clips stairs!)
            const nozAng = (315 * Math.PI) / 180;
            const nozY = 0.34 + H_s * 0.12;
            const localA = tAnim * 1.4;
            wx = Math.sin(nozAng) * (R + 0.08) + Math.cos(localA) * 0.14;
            wy = nozY + Math.sin(localA) * 0.14;
            wz = Math.cos(nozAng) * (R + 0.08);
            wRotY = nozAng - Math.PI / 2;
          }

          dynamicRefs.tractorGroup.position.set(wx, wy, wz);
          dynamicRefs.tractorGroup.rotation.y = wRotY;

          const hiFactor = clamp(c.HI_eff / 2.2, 0.45, 2.1);
          dynamicRefs.coolingTrail.scale.set(1, clamp(c.hazWidthMm / 3.4, 0.6, 2.1), hiFactor);
          (dynamicRefs.coolingTrail.material as THREE.MeshBasicMaterial).color.setHex(
            c.activeDefects.length > 0 ? 0xf43f5e : 0xf97316
          );
          arcLight.position.set(wx * 1.08, wy + 0.12, wz * 1.08);
          arcLight.intensity = 3.2 + Math.sin(tAnim * 42) * 1.2;
          arcLight.color.setHex(c.activeDefects.length > 0 ? 0xfb7185 : 0x7dd3fc);

          const posAttr = dynamicRefs.sparksPoints.geometry.getAttribute('position') as THREE.BufferAttribute;
          for (let i = 0; i < posAttr.count; i++) {
            const ph = (tAnim * 2.8 + i * 0.17) % 1;
            const spread = ((i * 73) % 100) / 100 - 0.5;
            const spreadZ = ((i * 37) % 100) / 100 - 0.5;
            posAttr.setXYZ(
              i,
              0.04 + ph * 0.46 + spread * 0.14,
              0.16 * ph - 0.65 * ph * ph,
              spreadZ * 0.52 * ph
            );
          }
          posAttr.needsUpdate = true;
        } else {
          arcLight.intensity = 0;
        }
      }

      // Seam markers visibility synced with stage
      const selId = propsRef.current.selectedSeamId;
      dynamicRefs.seamMarkers.forEach((m) => {
        const isSel = m.userData.seamId === selId;
        m.scale.setScalar(isSel ? 1.65 + 0.2 * Math.sin(tAnim * 6) : 1.0);
        const fam = m.userData.seam.familyId;
        if (fam === 'bottom_lap') m.visible = true;
        else if (fam === 'shell_to_bottom') m.visible = stg >= 2;
        else if (fam === 'nozzle') m.visible = stg >= 5;
        else if (fam === 'roof_to_shell') m.visible = stg >= 4;
        else m.visible = stg >= 3 ? m.userData.seam.course <= Math.ceil(exactCoursesBuilt) : stg === 2 && m.userData.seam.course === 1;
      });
    };

    const animate = () => {
      rafId = requestAnimationFrame(animate);
      if (document.hidden) return;

      const pr = propsRef.current;
      const sig = makeSig(pr.calc, pr.cutaway);
      if (sig !== lastSig) {
        lastSig = sig;
        buildTankGeometry(pr.calc, pr.cutaway);
      }

      if (pr.playing) clockT += 0.016;

      if (camAnimRef.current) {
        camAnimRef.current.t += 0.065;
        camera.position.lerp(camAnimRef.current.pos, 0.12);
        controls.target.lerp(camAnimRef.current.target, 0.12);
        if (camAnimRef.current.t >= 1.5) camAnimRef.current = null;
      }
      controls.update();

      const cw = renderer.domElement.clientWidth || w;
      const ch = renderer.domElement.clientHeight || h;

      if (pr.splitMode) {
        const splitX = Math.floor(cw * (pr.splitPct / 100));
        renderer.setScissorTest(true);
        renderer.setViewport(0, 0, cw, ch);
        renderer.setScissor(0, 0, splitX, ch);
        applySceneState(pr.calc, pr.stage, pr.buildProgress, pr.hydrotestFillPct, pr.thermalMode, clockT, true);
        renderer.render(scene, camera);

        renderer.setScissor(splitX, 0, cw - splitX, ch);
        applySceneState(pr.calc, pr.stage, pr.buildProgress, pr.hydrotestFillPct, pr.thermalMode, clockT, false);
        renderer.render(scene, camera);
        renderer.setScissorTest(false);
      } else {
        renderer.setScissorTest(false);
        renderer.setViewport(0, 0, cw, ch);
        applySceneState(pr.calc, pr.stage, pr.buildProgress, pr.hydrotestFillPct, pr.thermalMode, clockT, false);
        renderer.render(scene, camera);
      }
    };
    animate();

    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('focus', onRestore);
      window.removeEventListener('pageshow', onRestore);
      controls.removeEventListener('start', abortTourOnInput);
      renderer.domElement.removeEventListener('pointerdown', onDown);
      renderer.domElement.removeEventListener('pointerup', onUp);
      renderer.domElement.removeEventListener('pointermove', onMove);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', onRestore);
      controls.dispose();
      tex.dispose();
      studio.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) container.removeChild(renderer.domElement);
    };
  }, []);

  return (
    <div style={{ position: 'relative', width: '100%', height: '100%' }}>
      <div ref={mountRef} className="viewport-canvas" />
      {hoverInfo && (
        <div
          className="spec3d-tooltip"
          style={{ left: Math.min(hoverInfo.x + 14, 520), top: Math.max(12, hoverInfo.y - 16) }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.25rem' }}>
            <strong className="mono" style={{ color: 'var(--copper-bright)' }}>
              {hoverInfo.seam.id}
            </strong>
            <span
              style={{
                color: hoverInfo.seam.status === 'PASS' ? 'var(--good)' : 'var(--bad)',
                fontWeight: 700,
                fontSize: '0.68rem',
              }}
            >
              {hoverInfo.seam.status}
            </span>
          </div>
          <div style={{ fontSize: '0.72rem', color: '#e4e4e7' }}>{hoverInfo.seam.familyLabel}</div>
          <div className="mono" style={{ fontSize: '0.68rem', color: '#94a3b8', marginTop: '0.2rem' }}>
            {hoverInfo.seam.processId} · {hoverInfo.seam.ndt}
          </div>
          <div style={{ fontSize: '0.68rem', color: '#cbd5e1', marginTop: '0.2rem' }}>
            Click marker to inspect in Weld Passport
          </div>
        </div>
      )}
    </div>
  );
};
