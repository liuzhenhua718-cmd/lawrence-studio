import { Color, Mesh, PlaneGeometry, ShaderMaterial } from 'three';

export class Headlight extends Mesh {
  constructor({ width = .036, length = .055, color = 0xf5d8a1, twin = true } = {}) {
    super(new PlaneGeometry(width,length), new ShaderMaterial({
      uniforms: { uPower: { value: 0 }, uTint: { value: new Color(color) } },
      defines: { TWIN: twin ? .13 : 0 },
      transparent: true, depthWrite: false,
      vertexShader: /* glsl */`
        varying vec2 vUv;
        void main(){
          vUv=uv;
          gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);
        }
      `,
      fragmentShader: /* glsl */`
        uniform float uPower;
        uniform vec3 uTint;
        varying vec2 vUv;
        void main(){
          float t=vUv.y;
          float x=abs(vUv.x-.5)-float(TWIN);
          float width=.032+t*.18;
          float cone=exp(-pow(x/width,2.0))*smoothstep(0.0,.07,t)*pow(1.0-t,2.25);
          gl_FragColor=vec4(uTint,cone*uPower);
        }
      `
    }));
    this.rotation.x = -Math.PI / 2;
    this.position.z = -length / 2;
    this.renderOrder = 8;
    this.pulsedAt = -20;
  }

  update(time, idle = 0) {
    const age = Math.max(0,time-this.pulsedAt);
    const pulse = Math.max(0,1-age/1.65) ** 1.7;
    this.visible = idle + pulse > .002;
    this.material.uniforms.uPower.value = idle + pulse*.78;
    return pulse;
  }
}
