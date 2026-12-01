import {
  BoxGeometry, BufferGeometry, Color, Float32BufferAttribute, Matrix4, Mesh,
  ShaderMaterial, Vector3
} from 'three';
import { glslNoise } from '../utils/glslNoise.js';
import { SUN } from '../worlds/BaseWorld.js';

const box = new BoxGeometry();
const normal = new Vector3();

const brushVertex = /* glsl */`
  varying vec3 vPaint, vPaper;
  attribute vec3 pigment;
  void main() {
    vPaper=position;
    vPaint=pigment;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);
  }
`;

const brushFragment = /* glsl */`
  varying vec3 vPaint, vPaper;
  ${glslNoise}
  void main() {
    vec2 paper=vPaper.xz+vPaper.y*vec2(.46,.73);
    float tooth=hash21(floor(paper*1536.0))-.5;
    float wash=valueNoise(paper*111.0)-.5;
    // Subtle canyon height ambient occlusion for crisp 3D architectural & miniature depth
    float ao=mix(.74, 1.08, smoothstep(0.0, .14, max(0.0, vPaper.y)));
    gl_FragColor=vec4(vPaint*ao*(1.0+wash*.11+tooth*.06),1.0);
  }
`;

// Bakes miniature details into a single draw, preserving each face's painted light.
export class Brushwork {
  constructor() {
    this.positions = [];
    this.colors = [];
    this.transform = new Matrix4();
    this.point = new Vector3();
    this.pigment = new Color();
  }

  stamp(geometry, color, x, y, z, w = 1, h = 1, d = 1, yaw = 0, shade = true) {
    const positions = geometry.attributes.position;
    const normals = geometry.attributes.normal;
    const c = Math.cos(yaw), s = Math.sin(yaw);
    this.transform.set(c*w,0,s*d,x, 0,h,0,y, -s*w,0,c*d,z, 0,0,0,1);
    this.pigment.set(color);
    for (let i = 0; i < (geometry.index?.count ?? positions.count); i++) {
      const j = geometry.index ? geometry.index.getX(i) : i;
      this.point.fromBufferAttribute(positions,j).applyMatrix4(this.transform);
      let exposure = 1;
      if (shade && normals) {
        normal.fromBufferAttribute(normals,j);
        const nx = normal.x / w, ny = normal.y / h, nz = normal.z / d;
        normal.set(c*nx+s*nz,ny,-s*nx+c*nz).normalize();
        exposure = .52 + .55 * Math.max(0, normal.dot(SUN));
      }
      this.positions.push(this.point.x,this.point.y,this.point.z);
      this.colors.push(this.pigment.r*exposure,this.pigment.g*exposure,this.pigment.b*exposure);
    }
  }

  box(color, x, y, z, w, h, d, yaw = 0, shade = true) {
    this.stamp(box,color,x,y,z,w,h,d,yaw,shade);
  }

  mesh(material = new ShaderMaterial({ vertexShader: brushVertex, fragmentShader: brushFragment })) {
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new Float32BufferAttribute(this.positions,3));
    geometry.setAttribute('pigment', new Float32BufferAttribute(this.colors,3));
    return new Mesh(geometry,material);
  }
}

export function projectPoint(point, camera, screen) {
  point.project(camera);
  return screen.set((point.x+1)*.5,(1-point.y)*.5);
}
