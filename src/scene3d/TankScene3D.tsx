import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { PRODUCT_SPECS } from '../data/standardsData.ts';
import type { DerivedTwinState, WeldPassportRecord } from '../data/types.ts';
import { createProceduralTextures } from './proceduralTextures.ts';
import {
  detectQualityProfile,
  setupRefineryStudioLighting,
  type AdaptiveQualityProfile,
} from './studioLighting.ts';
import { createThermalWeldMaterial, type ThermalWeldUniforms } from './weldThermalShader.ts';

export interface HoveredWeldInfo {
  weldId: string;
  x: number;
  y: number;
}

export interface CameraAngleInfo {
  azimuthDeg: number;
  polarDeg: number;
  qualityLabel: string;
}

export interface TankScene3DProps {
  derived: DerivedTwinState;
  activeStage: number;
  cutaway: boolean;
  weldMapOverlay: boolean;
  isPlaying: boolean;
  selectedWeldId: string | null;
  resetCameraSignal: number;
  onSelectWeld: (weldId: string | null) => void;
  onHoverWeld: (info: HoveredWeldInfo | null) => void;
  onCameraAngleChange: (info: CameraAngleInfo) => void;
}

const WELD_THETA_ORIGIN = -0.58 * Math.PI;

/**
 * Builds a custom circumferential ribbon geometry whose UV.x runs 0..1 around 2*PI
 * starting at thetaOrigin, and UV.y runs 0..1 vertically across the weld + HAZ band.
 */
function createCircumferentialWeldRibbon(
  radius: number,
  yCenter: number,
  bandWidth: number,
  radialSegs: number
): THREE.BufferGeometry {
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const halfW = bandWidth * 0.5;

  for (let i = 0; i <= radialSegs; i++) {
    const u = i / radialSegs;
    const theta = WELD_THETA_ORIGIN + u * Math.PI * 2;
    const cosT = Math.cos(theta);
    const sinT = Math.sin(theta);

    // Bottom edge (v = 0)
    positions.push(radius * cosT, yCenter - halfW, radius * sinT);
    normals.push(cosT, 0, sinT);
    uvs.push(u, 0);

    // Top edge (v = 1)
    positions.push(radius * cosT, yCenter + halfW, radius * sinT);
    normals.push(cosT, 0, sinT);
    uvs.push(u, 1);
  }

  for (let i = 0; i < radialSegs; i++) {
    const a = i * 2;
    const b = a + 1;
    const c = a + 2;
    const d = a + 3;
    indices.push(a, c, b);
    indices.push(b, c, d);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  return geo;
}

function getWeldSemanticColorHex(weld: WeldPassportRecord | undefined): number {
  if (!weld) return 0x34d399;
  if (weld.ndtStatus === 'REJECT' || weld.ndtStatus === 'REPAIR_REQUIRED' || !weld.wpsCompliant) {
    return 0xf43f5e; // ISA-101 Crimson Alarm
  }
  if (weld.ndtStatus === 'PENDING') {
    return 0xf59e0b; // ISA-101 Amber Caution
  }
  return 0x34d399; // ISA-101 Calm Emerald
}

function disposeObject3DGeometries(root: THREE.Object3D): void {
  root.traverse((obj) => {
    if (obj instanceof THREE.Mesh || obj instanceof THREE.LineSegments) {
      obj.geometry.dispose();
    }
  });
}

export function TankScene3D({
  derived,
  activeStage,
  cutaway,
  weldMapOverlay,
  isPlaying,
  selectedWeldId,
  resetCameraSignal,
  onSelectWeld,
  onHoverWeld,
  onCameraAngleChange,
}: TankScene3DProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);

  // Latest state stored in refs so animation loop never recreates WebGL context
  const liveRef = useRef({
    derived,
    activeStage,
    cutaway,
    weldMapOverlay,
    isPlaying,
    selectedWeldId,
  });
  liveRef.current = {
    derived,
    activeStage,
    cutaway,
    weldMapOverlay,
    isPlaying,
    selectedWeldId,
  };

  const callbacksRef = useRef({
    onSelectWeld,
    onHoverWeld,
    onCameraAngleChange,
  });
  callbacksRef.current = {
    onSelectWeld,
    onHoverWeld,
    onCameraAngleChange,
  };

  const rebuildFnRef = useRef<(() => void) | null>(null);
  const resetCamFnRef = useRef<(() => void) | null>(null);
  const prevStageRef = useRef<number>(activeStage);
  const weldProgressRef = useRef<number>(0.28);
  const hydroLevelRef = useRef<number>(0);

  // Reset progressive bead slightly forward when entering Stage 2 or Stage 3 so deposition is immediately visible
  useEffect(() => {
    if (prevStageRef.current !== activeStage) {
      if (activeStage === 2 || activeStage === 3) {
        weldProgressRef.current = 0.22;
      }
      if (activeStage === 7) {
        hydroLevelRef.current = 0.12;
      }
      prevStageRef.current = activeStage;
    }
  }, [activeStage]);

  // Structural geometry key — rebuilds parametric tank meshes in place ONLY when dimensions/product/cutaway change
  const coursesKey = derived.sizing.courses.map((c) => `${c.courseNumber}:${c.tNomMm}`).join('|');
  const structuralKey = `${derived.inputs.diameterM.toFixed(2)}_${derived.inputs.shellHeightM.toFixed(2)}_${derived.inputs.maxLiquidHeightM.toFixed(2)}_${derived.inputs.roofSlopeRatio.toFixed(4)}_${derived.inputs.productId}_${coursesKey}_${cutaway ? 'cut' : 'full'}`;

  useEffect(() => {
    rebuildFnRef.current?.();
  }, [structuralKey]);

  useEffect(() => {
    if (resetCameraSignal > 0) {
      resetCamFnRef.current?.();
    }
  }, [resetCameraSignal]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const initWidth = Math.max(320, container.clientWidth || window.innerWidth);
    const initHeight = Math.max(280, container.clientHeight || 520);
    const profile: AdaptiveQualityProfile = detectQualityProfile(initWidth);
    const reducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, profile.maxDpr));
    renderer.setSize(initWidth, initHeight);
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const studioRig = setupRefineryStudioLighting(renderer, scene, profile);
    const textures = createProceduralTextures();

    const camera = new THREE.PerspectiveCamera(38, initWidth / initHeight, 0.25, 350);
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.065;
    controls.maxPolarAngle = Math.PI * 0.495;
    controls.minDistance = 6;
    controls.maxDistance = 150;

    // Shared PBR Materials (Zero-CDN)
    const steelOuterMat = new THREE.MeshStandardMaterial({
      color: 0x7b848f,
      map: textures.steelMap,
      roughnessMap: textures.steelRoughnessMap,
      bumpMap: textures.steelBumpMap,
      bumpScale: 0.018,
      metalness: 0.84,
      roughness: 0.42,
      side: THREE.DoubleSide,
    });

    const steelDarkTrimMat = new THREE.MeshStandardMaterial({
      color: 0x3b424c,
      map: textures.steelMap,
      roughnessMap: textures.steelRoughnessMap,
      metalness: 0.82,
      roughness: 0.48,
      side: THREE.DoubleSide,
    });

    const machinedBevelMat = new THREE.MeshStandardMaterial({
      color: 0xc2ccd8,
      metalness: 0.92,
      roughness: 0.2,
    });

    const concreteMat = new THREE.MeshStandardMaterial({
      color: 0x80858a,
      map: textures.concreteMap,
      roughnessMap: textures.concreteRoughnessMap,
      bumpMap: textures.concreteBumpMap,
      bumpScale: 0.035,
      metalness: 0.05,
      roughness: 0.88,
    });

    const steelInnerBackMat = new THREE.MeshStandardMaterial({
      color: 0x626c78,
      map: textures.steelMap,
      roughnessMap: textures.steelRoughnessMap,
      metalness: 0.74,
      roughness: 0.46,
      side: THREE.BackSide,
    });

    const groundAlphaCv = document.createElement('canvas');
    groundAlphaCv.width = groundAlphaCv.height = 128;
    const gCtx = groundAlphaCv.getContext('2d');
    if (gCtx) {
      const grad = gCtx.createRadialGradient(64, 64, 8, 64, 64, 62);
      grad.addColorStop(0, 'rgba(255,255,255,1)');
      grad.addColorStop(0.55, 'rgba(160,160,160,0.65)');
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      gCtx.fillStyle = grad;
      gCtx.fillRect(0, 0, 128, 128);
    }
    const groundAlphaMap = new THREE.CanvasTexture(groundAlphaCv);

    const groundPadMat = new THREE.MeshStandardMaterial({
      color: 0x0c1015,
      alphaMap: groundAlphaMap,
      transparent: true,
      metalness: 0.22,
      roughness: 0.72,
    });

    const ei1541EpoxyMat = new THREE.MeshPhysicalMaterial({
      color: 0xe8eef5,
      metalness: 0.04,
      roughness: 0.2,
      clearcoat: 0.82,
      clearcoatRoughness: 0.16,
      side: THREE.BackSide,
    });

    const ei1541FloorMat = new THREE.MeshPhysicalMaterial({
      color: 0xe2e8f0,
      metalness: 0.04,
      roughness: 0.22,
      clearcoat: 0.8,
      clearcoatRoughness: 0.18,
      side: THREE.DoubleSide,
    });

    const ifrDeckMat = new THREE.MeshStandardMaterial({
      color: 0x9fb0c4,
      map: textures.steelMap,
      metalness: 0.82,
      roughness: 0.3,
      side: THREE.DoubleSide,
    });

    const sealRubberMat = new THREE.MeshStandardMaterial({
      color: 0x181b20,
      metalness: 0.08,
      roughness: 0.76,
    });

    const hydroWaterMat = new THREE.MeshPhysicalMaterial({
      color: 0x0ea5e9,
      bumpMap: textures.waterBumpMap,
      bumpScale: 0.03,
      metalness: 0.12,
      roughness: 0.12,
      transmission: 0.35,
      transparent: true,
      opacity: 0.7,
      side: THREE.DoubleSide,
    });

    // Dedicated materials for the 6 interactive Weld Map seams
    const sbThermal = createThermalWeldMaterial(0x34d399);
    const girthThermal = createThermalWeldMaterial(0x34d399);

    const makeStaticWeldMat = () =>
      new THREE.MeshStandardMaterial({
        color: 0x7b8591,
        bumpMap: textures.weldBeadBumpMap,
        roughnessMap: textures.weldBeadRoughnessMap,
        bumpScale: 0.028,
        metalness: 0.86,
        roughness: 0.34,
      });

    const weldMatsRecord: Record<string, THREE.MeshStandardMaterial> = {
      'V-C1-01': makeStaticWeldMat(),
      'B-LAP-01': makeStaticWeldMat(),
      'NZ-INLET-01': makeStaticWeldMat(),
      'RF-CURB-01': makeStaticWeldMat(),
    };

    const neutralBeadMat = makeStaticWeldMat();

    // Scene Root Groups
    const tankRoot = new THREE.Group();
    scene.add(tankRoot);

    const stageGroups = {
      s1FoundationBottom: new THREE.Group(),
      s2Course1AndSb: new THREE.Group(),
      s3UpperCoursesAndSeams: new THREE.Group(),
      s4RoofAndIfr: new THREE.Group(),
      s5NozzlesStairs: new THREE.Group(),
      s6EpoxyLining: new THREE.Group(),
      s7HydroWater: new THREE.Group(),
    };
    Object.values(stageGroups).forEach((g) => tankRoot.add(g));

    // Dynamic refs inside rebuilt geometry
    let ifrAssemblyGroup: THREE.Group | null = null;
    let ifrBaseRestY = 1.1;
    let waterMesh: THREE.Mesh | null = null;
    let maxWaterFillH = 13.8;
    let sbWeldRadius = 12.06;
    let sbWeldY = 0.54;
    let girthWeldRadius = 12.05;
    let girthWeldY = 2.92;
    let annularFloorY = 0.52;
    const interactiveWeldMeshes: THREE.Object3D[] = [];

    // ===== WELDING EQUIPMENT RIGS (Stage 2 SMAW Stinger & Stage 3 AGW/SAW Tractor) =====
    const smawRig = new THREE.Group();
    {
      const holderMat = new THREE.MeshStandardMaterial({
        color: 0xd97706,
        roughness: 0.42,
        metalness: 0.3,
      });
      const gripMat = new THREE.MeshStandardMaterial({
        color: 0x1e293b,
        roughness: 0.7,
        metalness: 0.2,
      });
      const fluxRodMat = new THREE.MeshStandardMaterial({
        color: 0x94a3b8,
        roughness: 0.55,
        metalness: 0.35,
      });
      const tipMat = new THREE.MeshBasicMaterial({ color: 0xfff7cc });

      // Tilted 45° into 2F fillet corner (tip at local 0,0,0)
      const tiltGroup = new THREE.Group();
      tiltGroup.rotation.z = -Math.PI * 0.26;
      tiltGroup.rotation.x = 0.22;

      const tip = new THREE.Mesh(new THREE.SphereGeometry(0.035, 10, 10), tipMat);
      const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.62, 10), fluxRodMat);
      rod.position.y = 0.31;
      const jaws = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.16, 0.09), holderMat);
      jaws.position.y = 0.66;
      const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.05, 0.34, 12), gripMat);
      handle.position.set(0.09, 0.82, 0);
      handle.rotation.z = -0.45;

      tiltGroup.add(tip, rod, jaws, handle);
      smawRig.add(tiltGroup);
    }
    scene.add(smawRig);

    const sawTractorRig = new THREE.Group();
    const sawWireSpoolMeshRef = { current: null as THREE.Mesh | null };
    {
      const chassisMat = new THREE.MeshStandardMaterial({
        color: 0x0f766e,
        metalness: 0.62,
        roughness: 0.36,
      });
      const hopperMat = new THREE.MeshStandardMaterial({
        color: 0xcbd5e1,
        metalness: 0.78,
        roughness: 0.28,
      });
      const copperWireMat = new THREE.MeshStandardMaterial({
        color: 0xc26a2d,
        metalness: 0.88,
        roughness: 0.25,
      });
      const darkPartMat = new THREE.MeshStandardMaterial({
        color: 0x1e293b,
        metalness: 0.5,
        roughness: 0.55,
      });

      // Local (0,0,0) is arc nozzle tip touching girth seam; +X points radially outward
      const nozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.022, 0.36, 12), copperWireMat);
      nozzle.rotation.z = Math.PI * 0.5;
      nozzle.position.set(0.18, 0.04, 0);

      const body = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.42, 0.56), chassisMat);
      body.position.set(0.42, 0.02, -0.05);
      body.castShadow = true;

      // Conical Granular Flux Hopper
      const hopperCone = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.38, 16), hopperMat);
      hopperCone.rotation.x = Math.PI;
      hopperCone.position.set(0.44, 0.42, 0.08);
      const hopperLid = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.06, 16), darkPartMat);
      hopperLid.position.set(0.44, 0.63, 0.08);

      // Rotating Copper Wire Spool (EM12K)
      const spoolGroup = new THREE.Mesh(
        new THREE.CylinderGeometry(0.19, 0.19, 0.12, 20),
        copperWireMat
      );
      spoolGroup.rotation.z = Math.PI * 0.5;
      spoolGroup.position.set(0.56, 0.36, -0.22);
      sawWireSpoolMeshRef.current = spoolGroup;

      // Track rollers
      const roller1 = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.12, 12), darkPartMat);
      roller1.position.set(0.24, -0.22, 0.18);
      const roller2 = roller1.clone();
      roller2.position.set(0.24, -0.22, -0.24);

      sawTractorRig.add(nozzle, body, hopperCone, hopperLid, spoolGroup, roller1, roller2);
    }
    scene.add(sawTractorRig);

    // Live Arc Light + Plasma Core + Corona Sprite
    const arcLight = new THREE.PointLight(0x9be8ff, 0, 16, 1.5);
    scene.add(arcLight);

    const arcCoreMesh = new THREE.Mesh(
      new THREE.SphereGeometry(0.075, 12, 12),
      new THREE.MeshBasicMaterial({ color: 0xffffff })
    );
    arcCoreMesh.visible = false;
    scene.add(arcCoreMesh);

    const arcCoronaSprite = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: textures.arcCoronaMap,
        color: 0xb8ecff,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    arcCoronaSprite.scale.set(1.15, 1.15, 1.15);
    arcCoronaSprite.visible = false;
    scene.add(arcCoronaSprite);

    // ===== PRE-ALLOCATED TANGENTIAL SPARKS WITH GRAVITY & FLOOR BOUNCE (ZERO ALLOCATIONS) =====
    const sparkCount = profile.sparkCount;
    const sparkPositions = new Float32Array(sparkCount * 3);
    const sparkVelocities = new Float32Array(sparkCount * 3);
    const sparkColors = new Float32Array(sparkCount * 3);
    const sparkAges = new Float32Array(sparkCount);
    const sparkLifetimes = new Float32Array(sparkCount);

    for (let i = 0; i < sparkCount; i++) {
      sparkAges[i] = 999; // inactive until spawned
      sparkLifetimes[i] = 0.6 + (i % 7) * 0.11;
      sparkPositions[i * 3 + 1] = -999;
    }

    const sparkGeo = new THREE.BufferGeometry();
    sparkGeo.setAttribute('position', new THREE.BufferAttribute(sparkPositions, 3));
    sparkGeo.setAttribute('color', new THREE.BufferAttribute(sparkColors, 3));

    const sparkMat = new THREE.PointsMaterial({
      size: profile.tier === 'pc_ultra' ? 0.19 : 0.24,
      map: textures.sparkDiscMap,
      vertexColors: true,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const sparkPoints = new THREE.Points(sparkGeo, sparkMat);
    sparkPoints.frustumCulled = false;
    scene.add(sparkPoints);

    // ===== PRE-ALLOCATED SOFT RISING WELD FUME / SMOKE PLUME =====
    const smokeCount = profile.smokeCount;
    const smokePositions = new Float32Array(smokeCount * 3);
    const smokeAges = new Float32Array(smokeCount);
    const smokeLifetimes = new Float32Array(smokeCount);
    for (let i = 0; i < smokeCount; i++) {
      smokeAges[i] = (i / smokeCount) * 2.2;
      smokeLifetimes[i] = 1.8 + (i % 5) * 0.28;
      smokePositions[i * 3 + 1] = -999;
    }
    const smokeGeo = new THREE.BufferGeometry();
    smokeGeo.setAttribute('position', new THREE.BufferAttribute(smokePositions, 3));
    const smokeMat = new THREE.PointsMaterial({
      size: 0.95,
      map: textures.smokePuffMap,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
    });
    const smokePoints = new THREE.Points(smokeGeo, smokeMat);
    smokePoints.frustumCulled = false;
    scene.add(smokePoints);

    // Studio ground reflection disc
    const studioGround = new THREE.Mesh(new THREE.CircleGeometry(68, 64), groundPadMat);
    studioGround.rotation.x = -Math.PI * 0.5;
    studioGround.position.y = 0;
    studioGround.receiveShadow = true;
    scene.add(studioGround);

    // Camera framing helper
    const frameCamera = () => {
      const { inputs } = liveRef.current.derived;
      const R = Math.max(3, inputs.diameterM * 0.5);
      const H = Math.max(4, inputs.shellHeightM);
      const dist = Math.max(R * 2.55, H * 1.95) + 4.5;
      controls.target.set(0, H * 0.44, 0);
      camera.position.set(dist * 0.76, H * 0.62 + R * 0.36, dist * 0.78);
      controls.update();
    };
    resetCamFnRef.current = frameCamera;

    // ===== PARAMETRIC TANK BUILDER (Runs ONLY on dimension/product/cutaway changes) =====
    const rebuildTankGeometry = () => {
      Object.values(stageGroups).forEach((grp) => {
        disposeObject3DGeometries(grp);
        grp.clear();
      });
      interactiveWeldMeshes.length = 0;
      ifrAssemblyGroup = null;
      waterMesh = null;

      const { inputs, sizing } = liveRef.current.derived;
      const isCutaway = liveRef.current.cutaway;
      const prodSpec = PRODUCT_SPECS[inputs.productId] ?? PRODUCT_SPECS.jet_a1;

      const R = Math.max(2.0, inputs.diameterM * 0.5);
      const H = Math.max(3.0, inputs.shellHeightM);
      const segs = profile.cylinderSegments;
      const ringwallH = 0.5;
      annularFloorY = ringwallH + 0.04;
      maxWaterFillH = Math.min(H - 0.25, Math.max(1.0, inputs.maxLiquidHeightM));

      // Cutaway slices front-right 100° sector (-0.15..1.55 rad in atan2(z,x) -> Three.js Cylinder theta)
      // Note: Three.js CylinderGeometry uses x = R*sin(theta), z = R*cos(theta).
      // Sector sin(theta)>0, cos(theta)>0 corresponds to theta in [0, PI/2].
      const cylThetaStart = isCutaway ? Math.PI * 0.54 : 0;
      const cylThetaLen = isCutaway ? Math.PI * 1.44 : Math.PI * 2;

      // ---------- STAGE 1: Concrete Ringwall, Anchor Bolt Chairs, Annular & Lap Bottom ----------
      const ringwall = new THREE.Mesh(
        new THREE.CylinderGeometry(R + 0.68, R + 0.82, ringwallH, segs),
        concreteMat
      );
      ringwall.position.y = ringwallH * 0.5;
      ringwall.receiveShadow = true;
      ringwall.castShadow = true;
      stageGroups.s1FoundationBottom.add(ringwall);

      // Anchor Bolt Chairs around perimeter
      const chairCount = Math.min(36, Math.max(12, Math.round(inputs.diameterM * 1.1)));
      const chairGeo = new THREE.BoxGeometry(0.18, 0.28, 0.16);
      const boltGeo = new THREE.CylinderGeometry(0.028, 0.028, 0.36, 8);
      for (let i = 0; i < chairCount; i++) {
        const ang = (i / chairCount) * Math.PI * 2;
        if (isCutaway && ang > 0.04 && ang < Math.PI * 0.52) continue;
        const cx = (R + 0.16) * Math.sin(ang);
        const cz = (R + 0.16) * Math.cos(ang);
        const chair = new THREE.Mesh(chairGeo, steelDarkTrimMat);
        chair.position.set(cx, ringwallH + 0.14, cz);
        chair.rotation.y = ang;
        const bolt = new THREE.Mesh(boltGeo, machinedBevelMat);
        bolt.position.set((R + 0.2) * Math.sin(ang), ringwallH + 0.16, (R + 0.2) * Math.cos(ang));
        stageGroups.s1FoundationBottom.add(chair, bolt);
      }

      // Annular Plate + Lap-Welded Bottom Disc
      const annularPlate = new THREE.Mesh(
        new THREE.CylinderGeometry(R + 0.18, R + 0.18, 0.04, segs),
        steelDarkTrimMat
      );
      annularPlate.position.y = ringwallH + 0.02;
      annularPlate.receiveShadow = true;
      stageGroups.s1FoundationBottom.add(annularPlate);

      const bottomSlopeDrop = prodSpec.requiresSlopedBottomSump ? Math.min(0.32, R * 0.022) : 0.02;
      const bottomDisc = new THREE.Mesh(
        new THREE.ConeGeometry(R - 0.02, bottomSlopeDrop, segs, 1, true),
        steelOuterMat
      );
      bottomDisc.rotation.x = Math.PI;
      bottomDisc.position.y = annularFloorY - bottomSlopeDrop * 0.5 + 0.01;
      stageGroups.s1FoundationBottom.add(bottomDisc);

      // Water-Draw Sump (for Jet A-1 JIG 1 / EI requirement)
      if (prodSpec.requiresSlopedBottomSump) {
        const sumpBasin = new THREE.Mesh(
          new THREE.CylinderGeometry(0.68, 0.62, 0.42, 24),
          steelDarkTrimMat
        );
        sumpBasin.position.y = annularFloorY - bottomSlopeDrop - 0.16;
        stageGroups.s1FoundationBottom.add(sumpBasin);
      }

      // Lap-welded bottom seam strips + interactive B-LAP-01
      const lapOffsets = [-R * 0.42, 0, R * 0.42];
      lapOffsets.forEach((zOff, idx) => {
        const chord = 2 * Math.sqrt(Math.max(0.5, R * R - zOff * zOff)) * 0.92;
        const isPrimaryLap = idx === 1;
        const lapMesh = new THREE.Mesh(
          new THREE.BoxGeometry(chord, 0.045, isPrimaryLap ? 0.14 : 0.08),
          isPrimaryLap ? weldMatsRecord['B-LAP-01'] : neutralBeadMat
        );
        lapMesh.position.set(0, annularFloorY + 0.025, zOff);
        if (isPrimaryLap) {
          lapMesh.userData.weldId = 'B-LAP-01';
          interactiveWeldMeshes.push(lapMesh);
        }
        stageGroups.s1FoundationBottom.add(lapMesh);
      });

      // ---------- STAGE 2 & STAGE 3: API 650 Shell Courses (Real Step-Off Thickness) ----------
      sizing.courses.forEach((course, idx) => {
        const cHeight = Math.max(0.6, course.topElevationM - course.bottomElevationM);
        const yMid = annularFloorY + course.bottomElevationM + cHeight * 0.5;
        // Visual wall thickness scaled smoothly from API 650 tNomMm so course step-offs are legible
        const visualWallT = 0.06 + (course.tNomMm / 1000) * 6.5;
        const rInner = R - 0.02;
        const rOuter = rInner + visualWallT;

        const targetGroup = idx === 0 ? stageGroups.s2Course1AndSb : stageGroups.s3UpperCoursesAndSeams;

        // Outer shell wall
        const outerCyl = new THREE.Mesh(
          new THREE.CylinderGeometry(
            rOuter,
            rOuter,
            cHeight - 0.018,
            segs,
            1,
            true,
            cylThetaStart,
            cylThetaLen
          ),
          steelOuterMat
        );
        outerCyl.position.y = yMid;
        outerCyl.castShadow = true;
        outerCyl.receiveShadow = true;
        targetGroup.add(outerCyl);

        // Inner shell wall + cutaway endcap faces so wall thickness tNomMm is visibly solid
        if (isCutaway) {
          const innerCyl = new THREE.Mesh(
            new THREE.CylinderGeometry(
              rInner,
              rInner,
              cHeight - 0.018,
              segs,
              1,
              true,
              cylThetaStart,
              cylThetaLen
            ),
            steelInnerBackMat
          );
          innerCyl.position.y = yMid;
          targetGroup.add(innerCyl);

          [cylThetaStart, cylThetaStart + cylThetaLen].forEach((edgeAng) => {
            const cap = new THREE.Mesh(
              new THREE.BoxGeometry(visualWallT, cHeight - 0.018, 0.045),
              machinedBevelMat
            );
            const rMid = (rInner + rOuter) * 0.5;
            cap.position.set(rMid * Math.sin(edgeAng), yMid, rMid * Math.cos(edgeAng));
            cap.rotation.y = edgeAng + Math.PI * 0.5;
            targetGroup.add(cap);
          });
        }

        // Top V-Bevel machined rim on each course
        const bevelRim = new THREE.Mesh(
          new THREE.CylinderGeometry(
            rOuter - 0.015,
            rOuter,
            0.03,
            segs,
            1,
            true,
            cylThetaStart,
            cylThetaLen
          ),
          machinedBevelMat
        );
        bevelRim.position.y = annularFloorY + course.topElevationM - 0.01;
        targetGroup.add(bevelRim);

        // Staggered Vertical Butt Seams (API 650 Sec. 5.1.5.2 — offset by 32° on alternating courses)
        const vSeamsCount = 6;
        const staggerOffset = (idx % 2) * 0.56;
        for (let v = 0; v < vSeamsCount; v++) {
          const vAng = staggerOffset + (v / vSeamsCount) * Math.PI * 2;
          if (isCutaway && vAng > 0.03 && vAng < Math.PI * 0.53) continue;
          const isInteractiveV1 = idx === 0 && v === 5; // front-left visible seam
          const vBead = new THREE.Mesh(
            new THREE.CylinderGeometry(0.042, 0.042, cHeight - 0.04, 10),
            isInteractiveV1 ? weldMatsRecord['V-C1-01'] : neutralBeadMat
          );
          vBead.position.set((rOuter + 0.012) * Math.sin(vAng), yMid, (rOuter + 0.012) * Math.cos(vAng));
          if (isInteractiveV1) {
            vBead.userData.weldId = 'V-C1-01';
            interactiveWeldMeshes.push(vBead);
          }
          (idx === 0 ? stageGroups.s2Course1AndSb : stageGroups.s3UpperCoursesAndSeams).add(vBead);
        }

        // Record exact outer weld radii for SB-01 and G-C1C2-T1
        if (idx === 0) {
          sbWeldRadius = rOuter + 0.025;
          sbWeldY = annularFloorY + 0.07;
          girthWeldRadius = rOuter + 0.022;
          girthWeldY = annularFloorY + course.topElevationM;
        } else if (idx >= 1) {
          // Static upper girth seams (above Course 2)
          if (idx > 1) {
            const gY = annularFloorY + course.bottomElevationM;
            const gTorus = new THREE.Mesh(
              new THREE.CylinderGeometry(
                rOuter + 0.018,
                rOuter + 0.018,
                0.08,
                segs,
                1,
                true,
                cylThetaStart,
                cylThetaLen
              ),
              neutralBeadMat
            );
            gTorus.position.y = gY;
            stageGroups.s3UpperCoursesAndSeams.add(gTorus);
          }
        }
      });

      // Thermal Progressive Weld Ribbon 1: SB-01 (Shell-to-Bottom T-Joint — Stage 2 live SMAW)
      const sbRibbon = new THREE.Mesh(
        createCircumferentialWeldRibbon(sbWeldRadius, sbWeldY, 0.22, segs * 2),
        sbThermal.material
      );
      sbRibbon.userData.weldId = 'SB-01';
      interactiveWeldMeshes.push(sbRibbon);
      stageGroups.s2Course1AndSb.add(sbRibbon);

      // Thermal Progressive Weld Ribbon 2: G-C1C2-T1 (Course 1–2 Girth Seam — Stage 3 live AGW/SAW)
      if (sizing.numCourses >= 2) {
        const girthRibbon = new THREE.Mesh(
          createCircumferentialWeldRibbon(girthWeldRadius, girthWeldY, 0.24, segs * 2),
          girthThermal.material
        );
        girthRibbon.userData.weldId = 'G-C1C2-T1';
        interactiveWeldMeshes.push(girthRibbon);
        stageGroups.s3UpperCoursesAndSeams.add(girthRibbon);

        // AGW/SAW Circumferential Guide Track clamped 0.34m below girth seam
        const guideTrack = new THREE.Mesh(
          new THREE.CylinderGeometry(
            girthWeldRadius + 0.055,
            girthWeldRadius + 0.055,
            0.055,
            segs,
            1,
            true,
            cylThetaStart,
            cylThetaLen
          ),
          machinedBevelMat
        );
        guideTrack.position.y = girthWeldY - 0.34;
        stageGroups.s3UpperCoursesAndSeams.add(guideTrack);
      }

      // ---------- STAGE 4: Top Curb Angle, Exterior Wind Girder, Frangible Cone Roof & IFR ----------
      const topShellY = annularFloorY + H;

      // Exterior Annular Wind Girder / Stiffener Walkway Ring (open interior!)
      const windGirderY = annularFloorY + H * 0.78;
      const wgThetaStart = isCutaway ? -Math.PI * 0.04 : 0;
      const wgThetaLen = isCutaway ? Math.PI * 1.44 : Math.PI * 2;
      const windGirderWeb = new THREE.Mesh(
        new THREE.RingGeometry(R + 0.02, R + 0.46, segs, 1, wgThetaStart, wgThetaLen),
        steelDarkTrimMat
      );
      windGirderWeb.rotation.x = -Math.PI * 0.5;
      windGirderWeb.position.y = windGirderY;
      const windGirderLip = new THREE.Mesh(
        new THREE.CylinderGeometry(
          R + 0.46,
          R + 0.46,
          0.11,
          segs,
          1,
          true,
          cylThetaStart,
          cylThetaLen
        ),
        steelDarkTrimMat
      );
      windGirderLip.position.y = windGirderY + 0.04;
      stageGroups.s4RoofAndIfr.add(windGirderWeb, windGirderLip);

      // Top Curb Angle + Interactive RF-CURB-01 Roof-to-Shell Weld Ring
      const rfRibbon = new THREE.Mesh(
        new THREE.CylinderGeometry(
          R + 0.14,
          R + 0.14,
          0.14,
          segs,
          1,
          true,
          cylThetaStart,
          cylThetaLen
        ),
        weldMatsRecord['RF-CURB-01']
      );
      rfRibbon.position.y = topShellY;
      rfRibbon.userData.weldId = 'RF-CURB-01';
      interactiveWeldMeshes.push(rfRibbon);
      stageGroups.s4RoofAndIfr.add(rfRibbon);

      // Fixed Cone Roof
      const coneRise = Math.max(0.45, R * inputs.roofSlopeRatio);
      const coneRoof = new THREE.Mesh(
        new THREE.ConeGeometry(R + 0.18, coneRise, segs, 1, true, cylThetaStart, cylThetaLen),
        steelOuterMat
      );
      coneRoof.position.y = topShellY + coneRise * 0.5;
      coneRoof.castShadow = true;
      stageGroups.s4RoofAndIfr.add(coneRoof);

      // Structural Internal Roof Rafters (visible in Cutaway)
      const rafterCount = 16;
      const rafterLen = Math.hypot(R, coneRise);
      const rafterAngle = Math.atan2(coneRise, R);
      for (let r = 0; r < rafterCount; r++) {
        const ang = (r / rafterCount) * Math.PI * 2;
        if (isCutaway && ang > 0.08 && ang < Math.PI * 0.48) continue;
        const rafter = new THREE.Mesh(
          new THREE.BoxGeometry(0.09, 0.18, rafterLen * 0.96),
          machinedBevelMat
        );
        const midR = R * 0.5;
        rafter.position.set(midR * Math.sin(ang), topShellY + coneRise * 0.5 - 0.08, midR * Math.cos(ang));
        rafter.rotation.y = ang;
        rafter.rotation.x = rafterAngle;
        stageGroups.s4RoofAndIfr.add(rafter);
      }

      // Internal Floating Roof (IFR — API 650 Annex H) when Jet A-1 is selected
      if (prodSpec.requiresIfr) {
        const ifrGroup = new THREE.Group();
        ifrBaseRestY = annularFloorY + 2.05;
        ifrGroup.position.y = ifrBaseRestY;

        const ifrR = R - 0.12;
        const deck = new THREE.Mesh(
          new THREE.CylinderGeometry(ifrR - 0.18, ifrR - 0.18, 0.09, segs, 1, false, cylThetaStart, cylThetaLen),
          ifrDeckMat
        );
        // Radial pontoon stiffening ribs on IFR deck
        for (let rb = 0; rb < 10; rb++) {
          const rAng = (rb / 10) * Math.PI * 2;
          if (isCutaway && rAng > 0.05 && rAng < Math.PI * 0.52) continue;
          const rib = new THREE.Mesh(
            new THREE.BoxGeometry(0.08, 0.12, (ifrR - 0.35) * 0.96),
            steelDarkTrimMat
          );
          const rm = (ifrR - 0.35) * 0.5;
          rib.position.set(rm * Math.sin(rAng), 0.08, rm * Math.cos(rAng));
          rib.rotation.y = rAng;
          ifrGroup.add(rib);
        }

        // Outer Buoyancy Pontoon Box Ring + Peripheral Elastomeric Rim Wiper Seal
        const pontoon = new THREE.Mesh(
          new THREE.CylinderGeometry(ifrR - 0.04, ifrR - 0.04, 0.34, segs, 1, true, cylThetaStart, cylThetaLen),
          machinedBevelMat
        );
        pontoon.position.y = 0.08;

        const rimSeal = new THREE.Mesh(
          new THREE.CylinderGeometry(ifrR + 0.06, ifrR + 0.06, 0.2, segs, 1, true, cylThetaStart, cylThetaLen),
          sealRubberMat
        );
        rimSeal.position.y = 0.1;

        // Maintenance support legs (2.05m high so Sump & B-LAP-01 below IFR are clearly visible!)
        for (let l = 0; l < 10; l++) {
          const la = (l / 10) * Math.PI * 2;
          if (isCutaway && la > 0.05 && la < Math.PI * 0.52) continue;
          const leg = new THREE.Mesh(
            new THREE.CylinderGeometry(0.05, 0.05, 2.02, 8),
            steelDarkTrimMat
          );
          leg.position.set(ifrR * 0.68 * Math.sin(la), -1.01, ifrR * 0.68 * Math.cos(la));
          ifrGroup.add(leg);
        }
        const guidePole = new THREE.Mesh(
          new THREE.CylinderGeometry(0.11, 0.11, H - 0.3, 12),
          machinedBevelMat
        );
        guidePole.position.set(-R * 0.32, annularFloorY + H * 0.5, -R * 0.22);
        stageGroups.s4RoofAndIfr.add(guidePole);

        // Peripheral Annex H Circulation Vents at top shell eave
        for (let v = 0; v < 8; v++) {
          const va = (v / 8) * Math.PI * 2;
          if (isCutaway && va > 0.05 && va < Math.PI * 0.5) continue;
          const ventHood = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.24, 0.28), steelDarkTrimMat);
          ventHood.position.set((R + 0.18) * Math.sin(va), topShellY - 0.28, (R + 0.18) * Math.cos(va));
          ventHood.rotation.y = va;
          stageGroups.s4RoofAndIfr.add(ventHood);
        }

        ifrGroup.add(deck, pontoon, rimSeal);
        stageGroups.s4RoofAndIfr.add(ifrGroup);
        ifrAssemblyGroup = ifrGroup;
      }

      // ---------- STAGE 5: Bolted Manways & Repads, Flanged Nozzles, Spiral Stairway & Handrail ----------
      // 1) 24" Bolted Shell Manway with Reinforcing Pad on front-left (-0.42 rad)
      const mwAng = -0.52;
      const mwGroup = new THREE.Group();
      mwGroup.position.set(R * Math.sin(mwAng), annularFloorY + 1.15, R * Math.cos(mwAng));
      mwGroup.rotation.y = mwAng;

      const mwRepad = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.62, 0.08, 24), steelDarkTrimMat);
      mwRepad.rotation.x = Math.PI * 0.5;
      mwRepad.position.z = 0.08;
      const mwNeck = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 0.42, 24), steelOuterMat);
      mwNeck.rotation.x = Math.PI * 0.5;
      mwNeck.position.z = 0.26;
      const mwCover = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.48, 0.08, 24), machinedBevelMat);
      mwCover.rotation.x = Math.PI * 0.5;
      mwCover.position.z = 0.48;
      mwGroup.add(mwRepad, mwNeck, mwCover);

      for (let b = 0; b < 14; b++) {
        const ba = (b / 14) * Math.PI * 2;
        const bolt = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.12, 6), steelDarkTrimMat);
        bolt.rotation.x = Math.PI * 0.5;
        bolt.position.set(0.42 * Math.cos(ba), 0.42 * Math.sin(ba), 0.5);
        mwGroup.add(bolt);
      }
      stageGroups.s5NozzlesStairs.add(mwGroup);

      // 2) Product Inlet Nozzle (NZ-INLET-01 interactive weld!) at angle -1.15 rad
      const nzAng = -1.18;
      const nzGroup = new THREE.Group();
      nzGroup.position.set(R * Math.sin(nzAng), annularFloorY + 0.95, R * Math.cos(nzAng));
      nzGroup.rotation.y = nzAng;

      const nzWeldRepad = new THREE.Mesh(
        new THREE.TorusGeometry(0.36, 0.055, 12, 24),
        weldMatsRecord['NZ-INLET-01']
      );
      nzWeldRepad.position.z = 0.1;
      nzWeldRepad.userData.weldId = 'NZ-INLET-01';
      interactiveWeldMeshes.push(nzWeldRepad);

      const nzPipe = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.65, 20), steelOuterMat);
      nzPipe.rotation.x = Math.PI * 0.5;
      nzPipe.position.z = 0.36;
      const nzFlange = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.08, 20), machinedBevelMat);
      nzFlange.rotation.x = Math.PI * 0.5;
      nzFlange.position.z = 0.68;
      const valveWheel = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.025, 8, 18), steelDarkTrimMat);
      valveWheel.position.set(0, 0.38, 0.55);
      valveWheel.rotation.x = Math.PI * 0.5;

      nzGroup.add(nzWeldRepad, nzPipe, nzFlange, valveWheel);
      stageGroups.s5NozzlesStairs.add(nzGroup);

      // 3) External Helical Spiral Stairway (wraps around left/back sector avoiding front cutaway)
      const stairSteps = Math.max(18, Math.round(H * 2.2));
      const treadGeo = new THREE.BoxGeometry(0.75, 0.04, 0.26);
      const postGeo = new THREE.CylinderGeometry(0.022, 0.022, 0.95, 6);
      for (let s = 0; s <= stairSteps; s++) {
        const frac = s / stairSteps;
        const sAng = Math.PI * 0.72 + frac * Math.PI * 1.1;
        const sy = annularFloorY + frac * H;
        const sr = R + 0.52;
        const tread = new THREE.Mesh(treadGeo, steelDarkTrimMat);
        tread.position.set(sr * Math.sin(sAng), sy, sr * Math.cos(sAng));
        tread.rotation.y = sAng;
        stageGroups.s5NozzlesStairs.add(tread);

        if (s % 3 === 0) {
          const post = new THREE.Mesh(postGeo, machinedBevelMat);
          post.position.set((sr + 0.34) * Math.sin(sAng), sy + 0.48, (sr + 0.34) * Math.cos(sAng));
          stageGroups.s5NozzlesStairs.add(post);
        }
      }

      // 4) Top Perimeter Safety Handrail & Center Roof Gooseneck Vent
      const railPostCount = 24;
      for (let p = 0; p < railPostCount; p++) {
        const pa = (p / railPostCount) * Math.PI * 2;
        if (isCutaway && pa > 0.05 && pa < Math.PI * 0.5) continue;
        const rPost = new THREE.Mesh(postGeo, machinedBevelMat);
        rPost.position.set((R + 0.12) * Math.sin(pa), topShellY + 0.48, (R + 0.12) * Math.cos(pa));
        stageGroups.s5NozzlesStairs.add(rPost);
      }
      const topRailRing = new THREE.Mesh(
        new THREE.TorusGeometry(R + 0.12, 0.024, 8, segs, isCutaway ? Math.PI * 1.44 : Math.PI * 2),
        machinedBevelMat
      );
      topRailRing.rotation.x = Math.PI * 0.5;
      if (isCutaway) topRailRing.rotation.z = -Math.PI * 0.04;
      topRailRing.position.y = topShellY + 0.95;
      stageGroups.s5NozzlesStairs.add(topRailRing);

      const centerVent = new THREE.Mesh(
        new THREE.CylinderGeometry(0.18, 0.22, 0.85, 16),
        steelDarkTrimMat
      );
      centerVent.position.y = topShellY + coneRise + 0.36;
      stageGroups.s5NozzlesStairs.add(centerVent);

      // ---------- STAGE 6: EI 1541 Glossy White Internal Epoxy Lining (Jet A-1) ----------
      if (prodSpec.requiresEi1541Lining) {
        const liningWallH = Math.min(H * 0.96, Math.max(3.6, H * 0.45));
        const innerLiningWall = new THREE.Mesh(
          new THREE.CylinderGeometry(
            R - 0.045,
            R - 0.045,
            liningWallH,
            segs,
            1,
            true,
            cylThetaStart,
            cylThetaLen
          ),
          ei1541EpoxyMat
        );
        innerLiningWall.position.y = annularFloorY + liningWallH * 0.5 + 0.02;

        const innerLiningFloor = new THREE.Mesh(
          new THREE.CircleGeometry(
            R - 0.05,
            segs,
            isCutaway ? -Math.PI * 0.04 : 0,
            isCutaway ? Math.PI * 1.44 : Math.PI * 2
          ),
          ei1541FloorMat
        );
        innerLiningFloor.rotation.x = -Math.PI * 0.5;
        innerLiningFloor.position.y = annularFloorY + 0.032;

        stageGroups.s6EpoxyLining.add(innerLiningWall, innerLiningFloor);
      }

      // ---------- STAGE 7: Hydrostatic Test Reflective Water Volume ----------
      const wMesh = new THREE.Mesh(
        new THREE.CylinderGeometry(
          R - 0.07,
          R - 0.07,
          1.0,
          segs,
          1,
          false,
          cylThetaStart,
          cylThetaLen
        ),
        hydroWaterMat
      );
      wMesh.position.y = annularFloorY + 0.5;
      stageGroups.s7HydroWater.add(wMesh);
      waterMesh = wMesh;
    };

    rebuildFnRef.current = rebuildTankGeometry;
    rebuildTankGeometry();
    frameCamera();

    // ===== POINTER RAYCASTING (< 6px DRAG GUARD) =====
    const raycaster = new THREE.Raycaster();
    const pointerNdc = new THREE.Vector2();
    let downX = 0;
    let downY = 0;

    const getHitWeldId = (clientX: number, clientY: number): string | null => {
      const rect = renderer.domElement.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return null;
      pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointerNdc, camera);
      const visibleTargets = interactiveWeldMeshes.filter((m) => m.parent?.visible !== false);
      const hits = raycaster.intersectObjects(visibleTargets, false);
      for (const h of hits) {
        const wid = h.object.userData?.weldId;
        if (typeof wid === 'string') return wid;
      }
      return null;
    };

    const onPointerDown = (e: PointerEvent) => {
      downX = e.clientX;
      downY = e.clientY;
    };

    const onPointerMove = (e: PointerEvent) => {
      const hitId = getHitWeldId(e.clientX, e.clientY);
      renderer.domElement.style.cursor = hitId ? 'pointer' : 'grab';
      if (hitId) {
        const rect = container.getBoundingClientRect();
        callbacksRef.current.onHoverWeld({
          weldId: hitId,
          x: e.clientX - rect.left,
          y: e.clientY - rect.top,
        });
      } else {
        callbacksRef.current.onHoverWeld(null);
      }
    };

    const onPointerUp = (e: PointerEvent) => {
      const dragDist = Math.hypot(e.clientX - downX, e.clientY - downY);
      if (dragDist < 6) {
        const hitId = getHitWeldId(e.clientX, e.clientY);
        if (hitId) {
          const curr = liveRef.current.selectedWeldId;
          callbacksRef.current.onSelectWeld(curr === hitId ? null : hitId);
        }
      }
    };

    const onPointerLeave = () => {
      callbacksRef.current.onHoverWeld(null);
    };

    const domEl = renderer.domElement;
    domEl.addEventListener('pointerdown', onPointerDown);
    domEl.addEventListener('pointermove', onPointerMove);
    domEl.addEventListener('pointerup', onPointerUp);
    domEl.addEventListener('pointerleave', onPointerLeave);

    // ===== PERSISTENT LIGHTING RECOVERY & RESIZE OBSERVER =====
    const onContextLost = (e: Event) => {
      e.preventDefault();
    };
    const onContextRestored = () => {
      studioRig.restoreLighting();
    };
    const onVisibilityOrFocus = () => {
      if (!document.hidden) {
        studioRig.restoreLighting();
      }
    };

    domEl.addEventListener('webglcontextlost', onContextLost);
    domEl.addEventListener('webglcontextrestored', onContextRestored);
    document.addEventListener('visibilitychange', onVisibilityOrFocus);
    window.addEventListener('focus', onVisibilityOrFocus);
    window.addEventListener('pageshow', onVisibilityOrFocus);

    const resizeObs = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry) return;
      const w = Math.max(280, Math.floor(entry.contentRect.width));
      const h = Math.max(240, Math.floor(entry.contentRect.height));
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    });
    resizeObs.observe(container);

    // ===== MAIN ANIMATION LOOP (Zero Per-Frame Heap Allocations) =====
    let rafId = 0;
    let lastTime = performance.now();
    let sparkCursor = 0;
    let angleBroadcastAccum = 0;

    const syncThermalUniforms = (
      u: ThermalWeldUniforms,
      elapsedSec: number,
      isActive: boolean,
      progress: number,
      weldId: string
    ) => {
      const { derived: d, weldMapOverlay: wm, cutaway: cut, selectedWeldId: sel } = liveRef.current;
      const rec = d.welds.find((w) => w.weldId === weldId);
      const colHex = getWeldSemanticColorHex(rec);

      u.uTime.value = elapsedSec;
      u.uIsActive.value = isActive ? 1.0 : 0.0;
      u.uProgress.value = isActive ? progress : 1.0;
      u.uHeatInput.value = d.welding.hiEffKjMm;
      u.uTravelSpeed.value = d.welding.process.nominalTravelSpeedMmMin;
      u.uProducesSlag.value = d.welding.process.producesSlag ? 1.0 : 0.0;
      u.uWeldMapMode.value = wm ? 1.0 : 0.0;
      u.uStatusColor.value.setHex(colHex);
      u.uSelected.value = sel === weldId ? 1.0 : 0.0;
      u.uCutaway.value = cut ? 1.0 : 0.0;
    };

    const animate = (now: number) => {
      rafId = requestAnimationFrame(animate);
      if (document.hidden) {
        lastTime = now;
        return;
      }

      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;
      const elapsed = now * 0.001;

      const {
        derived: d,
        activeStage: stg,
        weldMapOverlay: wm,
        isPlaying: playing,
        selectedWeldId: selId,
      } = liveRef.current;

      // 1. Stage visibility gating (1..7)
      stageGroups.s1FoundationBottom.visible = stg >= 1;
      stageGroups.s2Course1AndSb.visible = stg >= 2;
      stageGroups.s3UpperCoursesAndSeams.visible = stg >= 3;
      stageGroups.s4RoofAndIfr.visible = stg >= 4;
      stageGroups.s5NozzlesStairs.visible = stg >= 5;
      stageGroups.s6EpoxyLining.visible = stg >= 6;
      stageGroups.s7HydroWater.visible = stg === 7;

      // Subtle dim of parent shell in Weld Map mode so ISA-101 semantic weld lines stand out
      steelOuterMat.color.setHex(wm ? 0x4c535c : 0x7b848f);

      // 2. Update static weld materials semantic color & selection pulse
      for (const [wid, mat] of Object.entries(weldMatsRecord)) {
        const rec = d.welds.find((w) => w.weldId === wid);
        const hex = getWeldSemanticColorHex(rec);
        const isSel = selId === wid;
        if (wm || isSel) {
          mat.color.setHex(hex);
          mat.emissive.setHex(hex);
          mat.emissiveIntensity = isSel ? 0.55 + 0.3 * Math.sin(elapsed * 5.5) : 0.34;
        } else {
          mat.color.setHex(0x7b8591);
          mat.emissive.setHex(0x000000);
          mat.emissiveIntensity = 0;
        }
      }

      // 3. Advance weld deposition progress in Stage 2 (SB-01 SMAW) or Stage 3 (G-C1C2-T1 SAW)
      const isWeldingStage = stg === 2 || stg === 3;
      if (isWeldingStage && playing && !reducedMotion) {
        // Couple visual travel rate smoothly to physical travel speed v [mm/min]
        const speedScale = Math.max(0.45, Math.min(2.2, d.welding.process.nominalTravelSpeedMmMin / 260));
        weldProgressRef.current += dt * 0.052 * speedScale;
        if (weldProgressRef.current > 0.96) {
          weldProgressRef.current = 0.08;
        }
      }

      // Never allow torch/tractor to float inside the sliced cutaway sector
      if (isWeldingStage && liveRef.current.cutaway) {
        const rawTheta = WELD_THETA_ORIGIN + weldProgressRef.current * Math.PI * 2;
        const normTheta = Math.atan2(Math.sin(rawTheta), Math.cos(rawTheta));
        if (normTheta > -0.12 && normTheta < 1.63) {
          // Jump cleanly to the solid front-left edge just past the cutaway opening (1.68 rad)
          weldProgressRef.current = (1.68 - WELD_THETA_ORIGIN) / (Math.PI * 2);
        }
      }

      const prog = weldProgressRef.current;
      syncThermalUniforms(sbThermal.uniforms, elapsed, stg === 2, prog, 'SB-01');
      syncThermalUniforms(girthThermal.uniforms, elapsed, stg === 3, prog, 'G-C1C2-T1');

      // 4. Position 3D SMAW Stinger / AGW-SAW Tractor + Live Flickering Arc + Sparks/Fume
      const activeTorch = isWeldingStage && (stg === 2 || d.sizing.numCourses >= 2);
      smawRig.visible = stg === 2;
      sawTractorRig.visible = stg === 3 && d.sizing.numCourses >= 2;

      let arcX = 0;
      let arcY = -999;
      let arcZ = 0;
      let tanX = 0;
      let tanZ = 0;
      let radX = 0;
      let radZ = 0;

      if (activeTorch) {
        const theta = WELD_THETA_ORIGIN + prog * Math.PI * 2;
        radX = Math.cos(theta);
        radZ = Math.sin(theta);
        // Tangent behind torch (negative travel direction for sparks ejection)
        tanX = Math.sin(theta);
        tanZ = -Math.cos(theta);

        const rTorch = stg === 2 ? sbWeldRadius + 0.03 : girthWeldRadius + 0.03;
        arcY = stg === 2 ? sbWeldY : girthWeldY;
        arcX = rTorch * radX;
        arcZ = rTorch * radZ;

        const targetRig = stg === 2 ? smawRig : sawTractorRig;
        targetRig.position.set(arcX, arcY, arcZ);
        targetRig.rotation.y = -theta;

        if (stg === 3 && sawWireSpoolMeshRef.current && playing && !reducedMotion) {
          sawWireSpoolMeshRef.current.rotation.x += dt * 4.2;
        }

        // Dynamic multi-frequency arc plasma flicker reflecting onto tank steel
        const flicker =
          playing && !reducedMotion
            ? 1.0 + 0.34 * Math.sin(elapsed * 47.0) * Math.cos(elapsed * 73.0) + 0.16 * Math.sin(elapsed * 119.0)
            : 0.9;
        const hiBoost = Math.max(0.7, Math.min(1.6, d.welding.hiEffKjMm / 2.0));

        arcLight.position.set(arcX + radX * 0.24, arcY + 0.06, arcZ + radZ * 0.24);
        arcLight.intensity = (stg === 2 ? 5.6 : 4.2) * flicker * hiBoost;

        arcCoreMesh.visible = true;
        arcCoreMesh.position.set(arcX + radX * 0.03, arcY, arcZ + radZ * 0.03);
        const coreScale = (0.85 + 0.25 * flicker) * (stg === 2 ? 1.0 : 0.85);
        arcCoreMesh.scale.setScalar(coreScale);

        arcCoronaSprite.visible = true;
        arcCoronaSprite.position.set(arcX + radX * 0.08, arcY + 0.02, arcZ + radZ * 0.08);
        const coronaScale = (0.95 + 0.35 * flicker) * hiBoost;
        arcCoronaSprite.scale.set(coronaScale, coronaScale, coronaScale);

        // Spawn tangential sparks (zero heap allocations)
        if (playing && !reducedMotion) {
          const spawnPerFrame = profile.tier === 'pc_ultra' ? 3 : 1;
          for (let s = 0; s < spawnPerFrame; s++) {
            const idx = sparkCursor % sparkCount;
            sparkCursor++;
            sparkAges[idx] = 0;
            sparkLifetimes[idx] = 0.55 + ((idx * 17) % 11) * 0.075;

            const j1 = (((idx * 31 + Math.floor(now)) % 100) / 100 - 0.5) * 2.2;
            const j2 = (((idx * 53 + Math.floor(now)) % 100) / 100 - 0.5) * 1.8;
            const speed = 2.6 + ((idx * 13) % 9) * 0.42;

            sparkPositions[idx * 3] = arcX + radX * 0.05;
            sparkPositions[idx * 3 + 1] = arcY + 0.02;
            sparkPositions[idx * 3 + 2] = arcZ + radZ * 0.05;

            sparkVelocities[idx * 3] = tanX * speed + radX * (1.3 + Math.abs(j1)) + j2 * 0.5;
            sparkVelocities[idx * 3 + 1] = 1.2 + Math.abs(j2) * 1.4;
            sparkVelocities[idx * 3 + 2] = tanZ * speed + radZ * (1.3 + Math.abs(j1)) - j1 * 0.5;
          }
        }
      } else {
        arcLight.intensity = 0;
        arcCoreMesh.visible = false;
        arcCoronaSprite.visible = false;
      }

      // 5. Integrate Spark Physics (Gravity + Annular/Ground Elastic Bounce + Thermal Color Decay)
      const sparkPosAttr = sparkGeo.getAttribute('position') as THREE.BufferAttribute;
      const sparkColAttr = sparkGeo.getAttribute('color') as THREE.BufferAttribute;
      let anySparkAlive = false;

      for (let i = 0; i < sparkCount; i++) {
        const age = sparkAges[i];
        const life = sparkLifetimes[i];
        if (age < life) {
          anySparkAlive = true;
          const nextAge = age + dt;
          sparkAges[i] = nextAge;
          const i3 = i * 3;

          // Gravity acceleration
          sparkVelocities[i3 + 1] -= 9.81 * dt;

          let nx = sparkPositions[i3] + sparkVelocities[i3] * dt;
          let ny = sparkPositions[i3 + 1] + sparkVelocities[i3 + 1] * dt;
          let nz = sparkPositions[i3 + 2] + sparkVelocities[i3 + 2] * dt;

          // Bounce off annular plate ledge or studio ground floor
          const rHoriz = Math.hypot(nx, nz);
          const bounceFloorY = rHoriz <= sbWeldRadius + 0.3 ? annularFloorY + 0.02 : 0.03;
          if (ny <= bounceFloorY && sparkVelocities[i3 + 1] < 0) {
            ny = bounceFloorY;
            sparkVelocities[i3 + 1] = -sparkVelocities[i3 + 1] * 0.44;
            sparkVelocities[i3] *= 0.74;
            sparkVelocities[i3 + 2] *= 0.74;
          }

          sparkPositions[i3] = nx;
          sparkPositions[i3 + 1] = ny;
          sparkPositions[i3 + 2] = nz;

          // Thermal color cooling: white-yellow -> bright orange -> deep cherry fade
          const tNorm = Math.min(1, nextAge / life);
          sparkColors[i3] = 1.0 * (1.0 - 0.25 * tNorm);
          sparkColors[i3 + 1] = Math.max(0.08, 0.96 - 0.85 * tNorm);
          sparkColors[i3 + 2] = Math.max(0.0, 0.72 - 1.35 * tNorm);
        } else {
          sparkPositions[i * 3 + 1] = -999;
        }
      }
      sparkPoints.visible = anySparkAlive;
      if (anySparkAlive) {
        sparkPosAttr.needsUpdate = true;
        sparkColAttr.needsUpdate = true;
      }

      // 6. Integrate Soft Rising Weld Fume Plume
      smokePoints.visible = activeTorch && !reducedMotion;
      if (smokePoints.visible) {
        const smokePosAttr = smokeGeo.getAttribute('position') as THREE.BufferAttribute;
        for (let i = 0; i < smokeCount; i++) {
          smokeAges[i] += dt;
          if (smokeAges[i] >= smokeLifetimes[i]) {
            smokeAges[i] = 0;
            smokePositions[i * 3] = arcX + radX * 0.14;
            smokePositions[i * 3 + 1] = arcY + 0.12;
            smokePositions[i * 3 + 2] = arcZ + radZ * 0.14;
          } else {
            const swirl = Math.sin(elapsed * 1.8 + i) * 0.18 * dt;
            smokePositions[i * 3] += (radX * 0.16 + swirl) * dt;
            smokePositions[i * 3 + 1] += 0.68 * dt;
            smokePositions[i * 3 + 2] += (radZ * 0.16 - swirl) * dt;
          }
        }
        smokePosAttr.needsUpdate = true;
      }

      // 7. Stage 7 Hydrostatic Water Fill & Floating IFR Buoyancy
      if (stg === 7 && waterMesh) {
        const gateReady = d.kpis.hydrotestGate.status === 'READY';
        if (!gateReady) {
          hydroLevelRef.current = Math.max(0.02, hydroLevelRef.current * 0.92);
        } else if (playing && !reducedMotion) {
          hydroLevelRef.current += dt * 0.11;
          if (hydroLevelRef.current > 1.0) hydroLevelRef.current = 0.15;
        } else if (hydroLevelRef.current < 0.05) {
          hydroLevelRef.current = 0.78;
        }

        const fillFrac = gateReady ? Math.min(1.0, hydroLevelRef.current) : 0.02;
        const fillH = Math.max(0.08, fillFrac * maxWaterFillH);
        waterMesh.visible = gateReady;
        waterMesh.scale.y = fillH;
        waterMesh.position.y = annularFloorY + fillH * 0.5 + 0.02;

        // Animate capillary water wave texture scroll
        textures.waterBumpMap.offset.x = (elapsed * 0.03) % 1;
        textures.waterBumpMap.offset.y = (elapsed * 0.022) % 1;

        if (ifrAssemblyGroup) {
          const waterTopY = annularFloorY + fillH;
          ifrAssemblyGroup.position.y = Math.max(ifrBaseRestY, waterTopY + 0.04);
        }
      } else if (ifrAssemblyGroup) {
        ifrAssemblyGroup.position.y = ifrBaseRestY;
      }

      controls.update();
      renderer.render(scene, camera);

      // Broadcast camera orbit azimuth/polar angles at ~10 Hz to avoid React re-render spam
      angleBroadcastAccum += dt;
      if (angleBroadcastAccum >= 0.12) {
        angleBroadcastAccum = 0;
        const az = Math.round(((controls.getAzimuthalAngle() * 180) / Math.PI + 360) % 360);
        const pol = Math.round((controls.getPolarAngle() * 180) / Math.PI);
        callbacksRef.current.onCameraAngleChange({
          azimuthDeg: az,
          polarDeg: pol,
          qualityLabel: profile.label,
        });
      }
    };

    rafId = requestAnimationFrame(animate);

    // ===== CLEANUP & MEMORY DISPOSAL =====
    return () => {
      cancelAnimationFrame(rafId);
      resizeObs.disconnect();
      domEl.removeEventListener('pointerdown', onPointerDown);
      domEl.removeEventListener('pointermove', onPointerMove);
      domEl.removeEventListener('pointerup', onPointerUp);
      domEl.removeEventListener('pointerleave', onPointerLeave);
      domEl.removeEventListener('webglcontextlost', onContextLost);
      domEl.removeEventListener('webglcontextrestored', onContextRestored);
      document.removeEventListener('visibilitychange', onVisibilityOrFocus);
      window.removeEventListener('focus', onVisibilityOrFocus);
      window.removeEventListener('pageshow', onVisibilityOrFocus);

      controls.dispose();
      Object.values(stageGroups).forEach((grp) => disposeObject3DGeometries(grp));
      disposeObject3DGeometries(smawRig);
      disposeObject3DGeometries(sawTractorRig);
      arcCoreMesh.geometry.dispose();
      (arcCoreMesh.material as THREE.Material).dispose();
      arcCoronaSprite.material.dispose();
      sparkGeo.dispose();
      sparkMat.dispose();
      smokeGeo.dispose();
      smokeMat.dispose();
      studioGround.geometry.dispose();

      steelOuterMat.dispose();
      steelInnerBackMat.dispose();
      steelDarkTrimMat.dispose();
      machinedBevelMat.dispose();
      concreteMat.dispose();
      groundAlphaMap.dispose();
      groundPadMat.dispose();
      ei1541EpoxyMat.dispose();
      ei1541FloorMat.dispose();
      ifrDeckMat.dispose();
      sealRubberMat.dispose();
      hydroWaterMat.dispose();
      sbThermal.material.dispose();
      girthThermal.material.dispose();
      neutralBeadMat.dispose();
      Object.values(weldMatsRecord).forEach((m) => m.dispose());

      textures.dispose();
      studioRig.dispose();
      renderer.dispose();
      if (domEl.parentElement === container) {
        container.removeChild(domEl);
      }
    };
  }, []);

  return <div ref={mountRef} className="tank-canvas-mount" aria-label="مشهد الخزان ثلاثي الأبعاد" />;
}
