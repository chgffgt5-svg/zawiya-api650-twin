import * as THREE from 'three';

export interface ThermalWeldUniforms {
  [uniform: string]: THREE.IUniform<unknown>;
  uTime: THREE.IUniform<number>;
  uProgress: THREE.IUniform<number>;
  uIsActive: THREE.IUniform<number>;
  uHeatInput: THREE.IUniform<number>;
  uTravelSpeed: THREE.IUniform<number>;
  uProducesSlag: THREE.IUniform<number>;
  uWeldMapMode: THREE.IUniform<number>;
  uStatusColor: THREE.IUniform<THREE.Color>;
  uSelected: THREE.IUniform<number>;
  uCutaway: THREE.IUniform<number>;
}

/**
 * Custom GLSL ShaderMaterial modeling the 3-Zone Physical Weld Deposition & Cooling Profile:
 * - Ahead of torch (s > uProgress): Prepared V-Bevel groove chamfer & root gap
 * - Zone 1 (Molten Pool): Oscillating ~1450°C yellow-white liquid pool beneath live arc
 * - Zone 2 (Cooling & Solidification Tail): Continuous blackbody thermal decay
 *   (1400°C yellow-white -> 1050°C bright orange -> 720°C cherry red -> 500°C dark maroon)
 *   governed by HI_eff and travel speed v, with partial dark vitreous slag crust for SMAW/SAW
 * - Zone 3 (Solidified Bead & HAZ Heat-Tint): Raised 3D chevron/herringbone rippled weld bead
 *   flanked by straw/purple/blue thermal oxidation bands whose width scales with sqrt(HI_eff).
 */
export function createThermalWeldMaterial(initialColorHex = 0x34d399): {
  material: THREE.ShaderMaterial;
  uniforms: ThermalWeldUniforms;
} {
  const uniforms: ThermalWeldUniforms = {
    uTime: { value: 0 },
    uProgress: { value: 1.0 },
    uIsActive: { value: 0.0 },
    uHeatInput: { value: 2.34 },
    uTravelSpeed: { value: 400.0 },
    uProducesSlag: { value: 1.0 },
    uWeldMapMode: { value: 0.0 },
    uStatusColor: { value: new THREE.Color(initialColorHex) },
    uSelected: { value: 0.0 },
    uCutaway: { value: 0.0 },
  };

  const vertexShader = /* glsl */ `
    uniform float uProgress;
    uniform float uIsActive;
    uniform float uTime;

    varying vec2 vUv;
    varying vec3 vWorldNormal;
    varying vec3 vWorldPos;
    varying vec3 vLocalPos;

    void main() {
      vUv = uv;
      vLocalPos = position;

      float s = uv.x;
      float d = abs(uv.y - 0.5) * 2.0; // 0 at weld centerline, 1 at outer HAZ edge
      bool deposited = (uIsActive < 0.5) || (s <= uProgress);

      // Subtle 3D geometric bead crown vs unwelded V-bevel depression
      float disp = 0.0;
      if (deposited) {
        float beadMask = smoothstep(0.46, 0.0, d);
        float chev = cos(s * 420.0 - pow(d * 2.2, 1.5) * 8.0);
        disp = beadMask * (0.032 + 0.006 * chev);
      } else {
        float grooveMask = smoothstep(0.32, 0.0, d);
        disp = -grooveMask * 0.028;
      }

      vec3 displaced = position + normal * disp;
      vec4 worldPosition = modelMatrix * vec4(displaced, 1.0);
      vWorldPos = worldPosition.xyz;
      vWorldNormal = normalize(mat3(modelMatrix) * normal);

      gl_Position = projectionMatrix * viewMatrix * worldPosition;
    }
  `;

  const fragmentShader = /* glsl */ `
    uniform float uTime;
    uniform float uProgress;
    uniform float uIsActive;
    uniform float uHeatInput;
    uniform float uTravelSpeed;
    uniform float uProducesSlag;
    uniform float uWeldMapMode;
    uniform vec3 uStatusColor;
    uniform float uSelected;
    uniform float uCutaway;

    varying vec2 vUv;
    varying vec3 vWorldNormal;
    varying vec3 vWorldPos;
    varying vec3 vLocalPos;

    // Continuous thermal blackbody-inspired cooling ramp (tau: 0 = 1420°C pool edge -> 1 = cooled solid)
    vec3 thermalRamp(float tau) {
      vec3 c1400 = vec3(1.00, 0.97, 0.74); // Yellow-white ~1400°C
      vec3 c1050 = vec3(1.00, 0.52, 0.05); // Bright orange ~1050°C
      vec3 c750  = vec3(0.84, 0.11, 0.18); // Cherry red ~750°C
      vec3 c520  = vec3(0.30, 0.04, 0.08); // Dull dark red ~520°C
      vec3 cCool = vec3(0.45, 0.49, 0.54); // Solidified weld steel

      if (tau < 0.22) {
        return mix(c1400, c1050, tau / 0.22);
      } else if (tau < 0.54) {
        return mix(c1050, c750, (tau - 0.22) / 0.32);
      } else if (tau < 0.84) {
        return mix(c750, c520, (tau - 0.54) / 0.30);
      }
      return mix(c520, cCool, (tau - 0.84) / 0.16);
    }

    void main() {
      // Match tank cutaway front-right sector (-0.126 rad .. 1.634 rad in XZ plane)
      if (uCutaway > 0.5) {
        float ang = atan(vLocalPos.z, vLocalPos.x);
        if (ang > -0.126 && ang < 1.634) {
          discard;
        }
      }

      float s = vUv.x;
      float signedY = (vUv.y - 0.5) * 2.0;
      float d = abs(signedY);

      vec3 V = normalize(cameraPosition - vWorldPos);
      vec3 L = normalize(vec3(0.55, 0.82, 0.48));
      vec3 N = normalize(vWorldNormal);

      // Chevron solidification ripple normal perturbation on bead
      float chevronPhase = s * 440.0 - pow(min(d * 2.5, 1.4), 1.55) * 9.0;
      float chevronWave = cos(chevronPhase);
      float beadZone = 1.0 - smoothstep(0.34, 0.44, d);

      vec3 baseColor = vec3(0.33, 0.36, 0.41); // Parent mill-scale steel
      vec3 emissive = vec3(0.0);
      float roughness = 0.46;

      bool isAheadOfTorch = (uIsActive > 0.5) && (s > uProgress);

      if (isAheadOfTorch) {
        // Unwelded prepared V-Bevel groove
        if (d < 0.10) {
          baseColor = vec3(0.06, 0.07, 0.09); // Root gap shadow
          roughness = 0.85;
        } else if (d < 0.34) {
          baseColor = vec3(0.60, 0.65, 0.72); // Bright machined 60° bevel face
          roughness = 0.25;
        }
      } else {
        float distBehind = (uIsActive > 0.5) ? max(0.0, uProgress - s) : 10.0;
        float poolLen = clamp(0.014 + 0.0075 * uHeatInput, 0.015, 0.046);
        float speedFactor = clamp(uTravelSpeed / 240.0, 0.45, 2.4);
        float tailLen = clamp(poolLen + 0.048 * uHeatInput * speedFactor, 0.075, 0.36);

        // HAZ Heat-Tint Oxidation Band (straw -> purple -> blue) flanking solidified/cooling bead
        float hazWidth = clamp(0.17 * sqrt(max(0.4, uHeatInput)), 0.12, 0.42);
        if (d > 0.36 && d < 0.36 + hazWidth) {
          float ht = (d - 0.36) / hazWidth; // 0 near weld toe -> 1 outer BM
          vec3 temperBlue = vec3(0.22, 0.38, 0.58);
          vec3 temperPurple = vec3(0.45, 0.29, 0.52);
          vec3 temperStraw = vec3(0.74, 0.62, 0.39);
          vec3 tint = ht < 0.36
            ? mix(temperBlue, temperPurple, ht / 0.36)
            : ht < 0.72
              ? mix(temperPurple, temperStraw, (ht - 0.36) / 0.36)
              : mix(temperStraw, baseColor, (ht - 0.72) / 0.28);
          float hazFade = smoothstep(0.0, poolLen * 1.4, distBehind);
          baseColor = mix(baseColor, tint, hazFade * 0.88);
          roughness = 0.36;
        }

        // Center Weld Bead (Molten Pool -> Cooling Tail -> Solidified Chevron Bead)
        if (d <= 0.42) {
          if (distBehind <= poolLen) {
            // Live oscillating molten metal pool (~1450°C)
            float poolWave = 0.5 + 0.5 * sin(uTime * 30.0 - distBehind * 480.0 + d * 12.0);
            vec3 moltenCore = mix(vec3(1.0, 0.84, 0.38), vec3(1.0, 0.99, 0.88), poolWave);
            baseColor = moltenCore;
            emissive = moltenCore * (2.25 - 0.6 * (distBehind / poolLen));
            roughness = 0.14;
          } else if (distBehind <= tailLen) {
            // Thermal cooling & solidification gradient
            float tau = clamp((distBehind - poolLen) / max(0.001, tailLen - poolLen), 0.0, 1.0);
            vec3 glowCol = thermalRamp(tau);
            float glowStrength = pow(1.0 - tau, 1.55) * 1.75;

            // Partial vitreous dark slag crust behind pool for SMAW/SAW/FCAW
            float slagZone = uProducesSlag * smoothstep(0.16, 0.30, tau) * (1.0 - smoothstep(0.68, 0.86, tau));
            float slagMask = slagZone * smoothstep(0.35, 0.12, d);

            vec3 rippledMetal = vec3(0.46, 0.50, 0.55) * (0.90 + 0.14 * chevronWave);
            baseColor = mix(mix(glowCol, rippledMetal, smoothstep(0.55, 1.0, tau)), vec3(0.13, 0.14, 0.16), slagMask * 0.82);
            emissive = glowCol * glowStrength * (1.0 - slagMask * 0.62);
            roughness = mix(0.32, 0.72, slagMask);
          } else {
            // Fully solidified rippled chevron weld bead
            N = normalize(N + vec3(chevronWave * 0.22 * beadZone, signedY * 0.28 * beadZone, chevronWave * 0.18 * beadZone));
            baseColor = vec3(0.48, 0.52, 0.58) * (0.92 + 0.12 * chevronWave);
            roughness = 0.33;
          }
        }
      }

      // Semantic ISA-101 Weld Map Overlay Mode
      if (uWeldMapMode > 0.5) {
        float seamHighlight = 1.0 - smoothstep(0.28, 0.65, d);
        baseColor = mix(baseColor, uStatusColor, 0.62 * seamHighlight);
        emissive += uStatusColor * (0.38 * seamHighlight);
      }

      // Selected weld pulsing rim cue
      if (uSelected > 0.5) {
        float pulse = 0.65 + 0.35 * sin(uTime * 5.5);
        emissive += uStatusColor * (0.48 * pulse);
      }

      // Studio directional + hemisphere + specular Blinn-Phong shading
      float ndl = max(dot(N, L), 0.0);
      vec3 H = normalize(L + V);
      float specPower = mix(96.0, 14.0, roughness);
      float spec = pow(max(dot(N, H), 0.0), specPower) * mix(0.85, 0.15, roughness);
      vec3 ambient = baseColor * 0.44;
      vec3 lit = ambient + baseColor * ndl * 0.78 + vec3(0.92, 0.96, 1.0) * spec;

      gl_FragColor = vec4(lit + emissive, 1.0);
    }
  `;

  const material = new THREE.ShaderMaterial({
    uniforms,
    vertexShader,
    fragmentShader,
    side: THREE.DoubleSide,
  });

  return { material, uniforms };
}
