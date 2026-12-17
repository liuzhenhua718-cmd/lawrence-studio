import * as THREE from '../../vendor/three.module.js';

const fragmentShader = /* glsl */ `
  uniform sampler2D uScene;
  uniform vec2 uTexel;
  uniform float uTime;
  uniform float uOpticBlur;
  uniform bool uBypass;
  varying vec2 vUv;

  float calcLuma(vec3 c) { return dot(c, vec3(0.2126, 0.7152, 0.0722)); }

  vec3 filmShoulder(vec3 color) {
    vec3 excess = max(color - 0.42, 0.0);
    return min(color, 0.42) + excess / (1.0 + 1.48 * excess);
  }

  vec3 tungsten(vec2 uv) {
    vec3 c = texture2D(uScene, uv).rgb;
    float warm = smoothstep(-0.05, 0.25, (c.r - c.b) / max(0.06, c.r + c.b));
    return c * smoothstep(0.24, 0.85, calcLuma(c)) * warm;
  }

  float grain(vec2 p) {
    vec3 q = fract(vec3(p.xyx) * 0.1031);
    q += dot(q, q.yzx + 33.33);
    return fract((q.x + q.y) * q.z);
  }

  void main() {
    vec4 scene = texture2D(uScene, vUv);
    if (uBypass) {
      gl_FragColor = linearToOutputTexel(scene);
    } else {
      vec2 radial = vUv - 0.5;
      float corners = smoothstep(0.37, 0.70, length(radial));
      vec2 shift = radial * (0.004 * corners);
      vec3 col = vec3(texture2D(uScene, vUv + shift).r, scene.g,
                      texture2D(uScene, vUv - shift).b);
      vec2 blur = uTexel * uOpticBlur * (0.75 + 2.25 * corners);
      vec3 focus = texture2D(uScene, vUv + blur).rgb
                 + texture2D(uScene, vUv - blur).rgb
                 + texture2D(uScene, vUv + vec2(blur.x, -blur.y)).rgb
                 + texture2D(uScene, vUv + vec2(-blur.x, blur.y)).rgb;
      col = mix(col, focus * 0.25, uOpticBlur * 0.54);

      vec2 bloom = uTexel * 8.0;
      vec3 halo = tungsten(vUv + vec2(bloom.x, 0.0)) + tungsten(vUv - vec2(bloom.x, 0.0))
                + tungsten(vUv + vec2(0.0, bloom.y)) + tungsten(vUv - vec2(0.0, bloom.y));
      vec2 diagonal = bloom * 1.5;
      halo += 0.55 * (tungsten(vUv + diagonal) + tungsten(vUv - diagonal)
              + tungsten(vUv + vec2(diagonal.x, -diagonal.y))
              + tungsten(vUv + vec2(-diagonal.x, diagonal.y)));
      col += halo * vec3(0.065, 0.041, 0.023);

      float luma = calcLuma(col);
      col = filmShoulder(col * 1.12);
      col = pow(max(col, vec3(0.0)), vec3(0.64));
      col *= mix(0.86, 1.04, smoothstep(0.02, 0.24, luma));
      col *= 1.0 - 0.14 * smoothstep(0.24, 0.71, length(radial));
      float frame = mod(floor(uTime * 24.0), 4096.0);
      col += 0.011 * (grain(floor(gl_FragCoord.xy) + vec2(17.0, 71.0) * frame) - 0.5);
      gl_FragColor = vec4(clamp(col, 0.0, 1.0), scene.a);
    }
  }
`;

export class CinemaPostPipeline {
  constructor(renderer) {
    this.renderer = renderer;
    this.target = new THREE.WebGLRenderTarget(1, 1, {
      type: THREE.HalfFloatType,
      colorSpace: THREE.LinearSRGBColorSpace,
      depthBuffer: true,
    });
    this.camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.scene = new THREE.Scene();
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
    this.material = new THREE.ShaderMaterial({
      uniforms: {
        uScene: { value: this.target.texture },
        uTexel: { value: new THREE.Vector2(1, 1) },
        uTime: { value: 0 },
        uOpticBlur: { value: 0 },
        uBypass: { value: false },
      },
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        void main() {
          vUv = position.xy * 0.5 + 0.5;
          gl_Position = vec4(position, 1.0);
        }
      `,
      fragmentShader,
      toneMapped: false,
      depthTest: false,
      depthWrite: false,
      blending: THREE.NoBlending,
    });
    this.screen = new THREE.Mesh(geometry, this.material);
    this.screen.frustumCulled = false;
    this.scene.add(this.screen);

    const size = renderer.getSize(new THREE.Vector2());
    this.setSize(size.x, size.y, renderer.getPixelRatio());
  }

  setSize(w, h, dpr = this.renderer.getPixelRatio()) {
    const width = Math.max(1, Math.floor(w * dpr));
    const height = Math.max(1, Math.floor(h * dpr));
    this.target.setSize(width, height);
    this.material.uniforms.uTexel.value.set(1 / width, 1 / height);
  }

  // time is world time in seconds. output defaults to the currently bound target.
  render(scene, camera, { time = 0, opticBlur = 0, bypass = false, output } = {}) {
    const renderer = this.renderer;
    const current = renderer.getRenderTarget();
    const destination = output === undefined ? current : output;
    if (destination === this.target) throw new Error('Post output must differ from the scene target.');
    const cubeFace = renderer.getActiveCubeFace();
    const mipLevel = renderer.getActiveMipmapLevel();
    const autoClear = renderer.autoClear;
    const xrEnabled = renderer.xr.enabled;
    const uniforms = this.material.uniforms;
    uniforms.uTime.value = time;
    uniforms.uOpticBlur.value = THREE.MathUtils.clamp(opticBlur, 0, 1);
    uniforms.uBypass.value = bypass;

    try {
      renderer.xr.enabled = false;
      renderer.autoClear = true;
      renderer.setRenderTarget(this.target);
      renderer.render(scene, camera);
      renderer.setRenderTarget(destination, destination === current ? cubeFace : 0, destination === current ? mipLevel : 0);
      renderer.render(this.scene, this.camera);
    } finally {
      renderer.setRenderTarget(current, cubeFace, mipLevel);
      renderer.autoClear = autoClear;
      renderer.xr.enabled = xrEnabled;
    }
  }

  dispose() {
    this.target.dispose();
    this.screen.geometry.dispose();
    this.material.dispose();
  }
}
