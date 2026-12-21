import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

export interface StudioRig {
  sunLight: THREE.DirectionalLight;
  hemiLight: THREE.HemisphereLight;
  rimLight: THREE.DirectionalLight;
  bounceLight: THREE.PointLight;
  envRT: THREE.WebGLRenderTarget;
  restore: () => void;
  dispose: () => void;
}

/**
 * Sets up physically justified industrial refinery PBR lighting with
 * RoomEnvironment PMREM, PCFSoftShadowMap, ACESFilmicToneMapping,
 * and automatic recovery after WebGL context loss or tab return.
 */
export function setupIndustrialStudio(
  renderer: THREE.WebGLRenderer,
  scene: THREE.Scene,
  options?: { isMacro?: boolean }
): StudioRig {
  const isMacro = Boolean(options?.isMacro);

  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = isMacro ? 1.18 : 1.16;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();
  let envRT = pmrem.fromScene(new RoomEnvironment(), 0.04);
  scene.environment = envRT.texture;

  const sunLight = new THREE.DirectionalLight(0xfff5e4, isMacro ? 2.4 : 2.8);
  sunLight.position.set(isMacro ? 6 : 14, isMacro ? 9 : 18, isMacro ? 7 : 12);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.width = isMacro ? 1024 : 2048;
  sunLight.shadow.mapSize.height = isMacro ? 1024 : 2048;
  sunLight.shadow.camera.near = 1;
  sunLight.shadow.camera.far = isMacro ? 30 : 52;
  const d = isMacro ? 6 : 12;
  sunLight.shadow.camera.left = -d;
  sunLight.shadow.camera.right = d;
  sunLight.shadow.camera.top = d;
  sunLight.shadow.camera.bottom = -d;
  sunLight.shadow.bias = -0.0004;
  sunLight.shadow.normalBias = 0.025;
  scene.add(sunLight);

  const hemiLight = new THREE.HemisphereLight(0xbcd8f8, 0x3b352e, isMacro ? 0.85 : 0.78);
  scene.add(hemiLight);

  const rimLight = new THREE.DirectionalLight(0x8ec5fc, isMacro ? 1.0 : 0.95);
  rimLight.position.set(-12, 8, -11);
  scene.add(rimLight);

  const bounceLight = new THREE.PointLight(0xf59e0b, isMacro ? 0.35 : 0.65, 22, 1.4);
  bounceLight.position.set(7, 3.2, -6);
  scene.add(bounceLight);

  // Subtle ambient floor so dark steel never crushes to pure black
  const ambientFloor = new THREE.AmbientLight(0xdbeafe, 0.45);
  scene.add(ambientFloor);

  // Coastal Mediterranean sky dome (for Tank Yard)
  let skyMesh: THREE.Mesh | null = null;
  if (!isMacro) {
    const skyCanvas = document.createElement('canvas');
    skyCanvas.width = 64;
    skyCanvas.height = 256;
    const ctx = skyCanvas.getContext('2d');
    if (ctx) {
      const grad = ctx.createLinearGradient(0, 0, 0, 256);
      grad.addColorStop(0.0, '#0a1426');
      grad.addColorStop(0.35, '#132640');
      grad.addColorStop(0.58, '#283d56');
      grad.addColorStop(0.72, '#4d4644');
      grad.addColorStop(0.84, '#242329');
      grad.addColorStop(1.0, '#121318');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 64, 256);
    }
    const skyTex = new THREE.CanvasTexture(skyCanvas);
    skyTex.colorSpace = THREE.SRGBColorSpace;
    const skyMat = new THREE.MeshBasicMaterial({ map: skyTex, side: THREE.BackSide, depthWrite: false });
    skyMesh = new THREE.Mesh(new THREE.SphereGeometry(68, 24, 16), skyMat);
    scene.add(skyMesh);
  }

  const restore = () => {
    try {
      envRT.dispose();
      envRT = pmrem.fromScene(new RoomEnvironment(), 0.04);
      scene.environment = envRT.texture;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = isMacro ? 1.18 : 1.16;
      sunLight.intensity = isMacro ? 2.4 : 2.8;
      hemiLight.intensity = isMacro ? 0.85 : 0.78;
      rimLight.intensity = isMacro ? 1.0 : 0.95;
      ambientFloor.intensity = 0.45;
    } catch {
      // Ignore if renderer already disposed
    }
  };

  const dispose = () => {
    envRT.dispose();
    pmrem.dispose();
    if (skyMesh) {
      skyMesh.geometry.dispose();
      const mat = skyMesh.material as THREE.MeshBasicMaterial;
      mat.map?.dispose();
      mat.dispose();
    }
  };

  return { sunLight, hemiLight, rimLight, bounceLight, envRT, restore, dispose };
}
