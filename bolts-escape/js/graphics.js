// Graphics quality: reflections, glow (bloom), shadows and sharpness.
// High = the realistic look. Low = keeps phones and older computers smooth.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';

// The "shader pack" film look: richer colors, a soft warm tint, slightly purple shadows, a gentle
// film contrast curve, a tiny bit of moving film grain, a hint of lens color-fringing at the edges,
// and gently darker corners (vignette) so your eye goes to the middle.
const GradeShader = {
  uniforms: {
    tDiffuse: { value: null },
    uSat: { value: 1.1 },
    uVig: { value: 0.32 },
    uLift: { value: new THREE.Vector3(0.022, 0.0, 0.04) },
    uWarm: { value: new THREE.Vector3(1.03, 1.0, 0.96) },
    uContrast: { value: 0.12 },
    uGrain: { value: 0.022 },
    uFringe: { value: 0.0018 },
    uTime: { value: 0 },
  },
  vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: `
    uniform sampler2D tDiffuse; uniform float uSat, uVig, uContrast, uGrain, uFringe, uTime; uniform vec3 uLift, uWarm; varying vec2 vUv;
    float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
    void main(){
      vec2 d = vUv - 0.5;
      // lens fringing: red and blue split apart a tiny bit, more toward the edges
      vec2 off = d * uFringe * (0.4 + dot(d, d) * 4.0);
      vec3 c = vec3(texture2D(tDiffuse, vUv + off).r, texture2D(tDiffuse, vUv).g, texture2D(tDiffuse, vUv - off).b);
      float l = dot(c, vec3(0.299, 0.587, 0.114));
      c = mix(vec3(l), c, uSat);                       // richer colors
      c *= uWarm;                                      // warm sunlight tint
      c += uLift * (1.0 - l);                          // shadows get a little purple
      c = mix(c, c * c * (3.0 - 2.0 * c), uContrast);  // film contrast: deeper darks, brighter lights
      c *= 1.0 - uVig * smoothstep(0.25, 0.85, length(d * vec2(1.25, 1.0)) * 1.2);   // darker corners
      float g = hash(vUv * 1024.0 + fract(uTime * 7.0) * 100.0) - 0.5;
      c += g * uGrain * (1.0 - l * 0.6);               // film grain, mostly in the darker parts
      gl_FragColor = vec4(clamp(c, 0.0, 1.0), 1.0);
    }`,
};

// Guess a good starting quality: phones and small screens start on Low
export function detectQuality() {
  const touch = matchMedia('(pointer: coarse)').matches;
  const lowMemory = (navigator.deviceMemory ?? 8) <= 4;
  return touch || lowMemory ? 'low' : 'high';
}

export function setupGraphics(renderer, scene, camera, sun) {
  // Reflections: a soft "studio" light around everything, so shiny metal (like Bolt) reflects something
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  pmrem.dispose();

  // Glow: bright things (eyes, torches, portals) softly glow
  // (the picture is drawn with 4x smoothing, so edges stay sharp but not jagged, and in "half float"
  // so very bright things keep their color for the glow)
  const target = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 });
  const composer = new EffectComposer(renderer, target);
  composer.addPass(new RenderPass(scene, camera));
  // Ambient occlusion: soft shadows in corners, cracks and where things touch the ground
  const ao = new GTAOPass(scene, camera, 256, 256);
  ao.output = GTAOPass.OUTPUT.Default;
  ao.blendIntensity = 0.85;
  ao.updateGtaoMaterial({ radius: 0.6, distanceExponent: 1.4, thickness: 1.2, scale: 1.1, samples: 12 });
  ao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 6, rings: 2, samples: 12 });
  // (drawn at half size: the soft shadows are blurry anyway, and it saves a lot of work)
  const aoSetSize = ao.setSize.bind(ao);
  ao.setSize = (aw, ah) => aoSetSize(Math.max(1, Math.round(aw / 2)), Math.max(1, Math.round(ah / 2)));
  composer.addPass(ao);
  // (strength, how far the glow spreads, how bright something must be before it glows)
  const bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.5, 0.4, 1.6);
  composer.addPass(bloom);
  composer.addPass(new OutputPass());
  const grade = new ShaderPass(GradeShader);
  composer.addPass(grade);

  let quality = 'high';
  let w = 1, h = 1;
  const clock = new THREE.Clock();

  // Auto-resolution: if the game runs slowly, draw fewer pixels (scale goes down in small steps).
  // Once a step was too slow, the game never goes back up to it, so the picture doesn't keep flickering.
  let scale = 1, ceiling = 1, slow = 0, fast = 0;
  const MIN_SCALE = 0.5;

  function applySize() {
    const max = quality === 'high' ? Math.min(devicePixelRatio, 2) : Math.min(devicePixelRatio, 1.25);
    const ratio = Math.max(0.75, max * scale);
    renderer.setPixelRatio(ratio);
    renderer.setSize(w, h, false);
    composer.setPixelRatio(ratio);
    composer.setSize(w, h);
  }

  return {
    get quality() { return quality; },
    get scale() { return scale; },
    // Called twice a second with the measured frames per second
    tune(fps) {
      if (fps < 48) { slow++; fast = 0; } else if (fps >= 58) { fast++; slow = 0; } else { slow = fast = 0; }
      if (slow >= 2) {                     // slow for a whole second
        slow = 0;
        if (scale > MIN_SCALE + 0.01) {
          ceiling = scale - 0.1;           // this size was too slow: never come back to it
          scale = Math.max(MIN_SCALE, scale - (fps < 25 ? 0.25 : 0.1));
          applySize();
        } else if (quality === 'high' && ao.enabled) {
          ao.enabled = false;              // still slow at the smallest size: turn off soft corner shadows
        }
      } else if (fast >= 10 && scale < ceiling - 0.01) {   // smooth for 5 seconds: try a little sharper
        fast = 0;
        scale = Math.min(ceiling, scale + 0.05);
        applySize();
      }
    },
    setQuality(q) {
      quality = q;
      scale = ceiling = 1;                 // changing quality starts the auto-resolution again
      ao.enabled = true;
      const size = q === 'high' ? 2048 : 1024;   // (4096 was too slow on laptops, and looked the same)
      if (sun.shadow.mapSize.x !== size) {
        sun.shadow.mapSize.set(size, size);
        if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; }
      }
      renderer.shadowMap.type = q === 'high' ? THREE.PCFSoftShadowMap : THREE.PCFShadowMap;
      renderer.shadowMap.needsUpdate = true;
      applySize();
    },
    setEnvironment(intensity) { scene.environmentIntensity = intensity; },
    setBloom(strength) { bloom.strength = strength; },
    grade: grade.uniforms,
    ao,
    resize(width, height) { w = width; h = height; applySize(); },
    render() {
      grade.uniforms.uTime.value = clock.getElapsedTime();
      if (quality === 'high') composer.render();
      else renderer.render(scene, camera);
    },
  };
}
