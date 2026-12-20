import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

export type QualityTier = 'pc_ultra' | 'mobile_preview';

export interface AdaptiveQualityProfile {
  tier: QualityTier;
  label: string;
  maxDpr: number;
  shadowMapSize: number;
  sparkCount: number;
  smokeCount: number;
  cylinderSegments: number;
}

export interface StudioLightingRig {
  profile: AdaptiveQualityProfile;
  envTexture: THREE.Texture;
  keyLight: THREE.DirectionalLight;
  rimLight: THREE.DirectionalLight;
  hemiLight: THREE.HemisphereLight;
  ambientLight: THREE.AmbientLight;
  restoreLighting: () => void;
  dispose: () => void;
}

/**
 * PC-First Ultra Fidelity Adaptive Profile:
 * Automatically activates PC Ultra on screens >= 1024px (laptops, desktops, classroom projectors)
 * and gracefully steps down DPR, shadow resolution, and particle counts on phones.
 */
export function detectQualityProfile(viewportWidth: number): AdaptiveQualityProfile {
  if (viewportWidth >= 1024) {
    return {
      tier: 'pc_ultra',
      label: 'PC ULTRA · PBR',
      maxDpr: 2.0,
      shadowMapSize: 2048,
      sparkCount: 96,
      smokeCount: 18,
      cylinderSegments: 76,
    };
  }
  return {
    tier: 'mobile_preview',
    label: 'MOBILE PREVIEW',
    maxDpr: 1.5,
    shadowMapSize: 1024,
    sparkCount: 24,
    smokeCount: 8,
    cylinderSegments: 44,
  };
}

/**
 * Sets up procedural RoomEnvironment PMREM + Industrial Refinery Studio Lighting
 * on a pure #000000 ISA-101 obsidian canvas, with persistent recovery on context restore
 * and tab visibility return (never dropping below 0.48 ambient visibility floor).
 */
export function setupRefineryStudioLighting(
  renderer: THREE.WebGLRenderer,
  scene: THREE.Scene,
  profile: AdaptiveQualityProfile
): StudioLightingRig {
  scene.background = new THREE.Color(0x000000);

  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  let envRT: THREE.WebGLRenderTarget | null = null;

  const buildPmrem = (): THREE.Texture => {
    if (envRT) {
      envRT.dispose();
    }
    const pmrem = new THREE.PMREMGenerator(renderer);
    pmrem.compileEquirectangularShader();
    const roomEnv = new RoomEnvironment();
    envRT = pmrem.fromScene(roomEnv, 0.04);
    roomEnv.dispose();
    pmrem.dispose();
    scene.environment = envRT.texture;
    scene.environmentIntensity = 0.74;
    return envRT.texture;
  };

  const envTexture = buildPmrem();

  // Minimum ambient visibility floor (>= 0.45 enforced)
  const ambientLight = new THREE.AmbientLight(0xd8e2ef, 0.48);
  scene.add(ambientLight);

  const hemiLight = new THREE.HemisphereLight(0xdbe8f8, 0x1e2228, 0.56);
  hemiLight.position.set(0, 32, 0);
  scene.add(hemiLight);

  // Primary industrial overhead/angled key light with soft shadows
  const keyLight = new THREE.DirectionalLight(0xfff5e8, 2.35);
  keyLight.position.set(22, 34, 24);
  keyLight.castShadow = true;
  keyLight.shadow.mapSize.set(profile.shadowMapSize, profile.shadowMapSize);
  keyLight.shadow.camera.near = 4;
  keyLight.shadow.camera.far = 110;
  keyLight.shadow.camera.left = -28;
  keyLight.shadow.camera.right = 28;
  keyLight.shadow.camera.top = 28;
  keyLight.shadow.camera.bottom = -16;
  keyLight.shadow.bias = -0.0004;
  scene.add(keyLight);

  // Cool metallic rim light to sculpt dark rolled carbon steel against #000000 canvas
  const rimLight = new THREE.DirectionalLight(0x8ec5ff, 1.25);
  rimLight.position.set(-26, 18, -22);
  scene.add(rimLight);

  const restoreLighting = () => {
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    ambientLight.intensity = Math.max(0.48, ambientLight.intensity);
    hemiLight.intensity = Math.max(0.56, hemiLight.intensity);
    keyLight.intensity = 2.35;
    rimLight.intensity = 1.25;
    buildPmrem();
  };

  const dispose = () => {
    scene.remove(ambientLight, hemiLight, keyLight, rimLight);
    if (envRT) {
      envRT.dispose();
      envRT = null;
    }
    scene.environment = null;
  };

  return {
    profile,
    envTexture,
    keyLight,
    rimLight,
    hemiLight,
    ambientLight,
    restoreLighting,
    dispose,
  };
}
