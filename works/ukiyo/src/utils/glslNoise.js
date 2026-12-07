export const glslNoise = /* glsl */`
float hash21(vec2 p) {
  vec3 v = fract(vec3(p.xyx) * .1031);
  v += dot(v, v.yzx + 33.33);
  return fract((v.x + v.y) * v.z);
}

float gaussian(float x) {
  return exp(-x*x);
}

float valueNoise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  vec2 s = f*f*(3.0-2.0*f);
  return mix(mix(hash21(i), hash21(i+vec2(1,0)), s.x),
             mix(hash21(i+vec2(0,1)), hash21(i+1.0), s.x), s.y);
}

vec2 gradient2(vec2 p) {
  float a = hash21(p) * 6.2831853;
  return vec2(cos(a), sin(a));
}
vec3 gradient3(vec3 p) {
  vec3 h = fract(p * vec3(.1031,.1030,.0973));
  h += dot(h, h.yxz + 33.33);
  return fract((h.xxy+h.yxx)*h.zyx)*2.0-1.0;
}
float simplex2(vec2 p) {
  vec2 i = floor(p + dot(p, vec2(.366025404)));
  vec2 a = p - i + dot(i, vec2(.211324865));
  vec2 o = a.x > a.y ? vec2(1,0) : vec2(0,1);
  vec2 b = a-o+.211324865, c = a-1.0+.42264973;
  vec3 w = max(.5-vec3(dot(a,a),dot(b,b),dot(c,c)),0.0);
  w *= w;
  return 72.0 * dot(w*w, vec3(dot(a,gradient2(i)),dot(b,gradient2(i+o)),dot(c,gradient2(i+1.0))));
}
float simplex3(vec3 p) {
  vec3 i = floor(p + dot(p, vec3(1.0/3.0)));
  vec3 a = p-i+dot(i,vec3(1.0/6.0));
  vec3 rank = step(a.yzx,a.xyz);
  vec3 low = min(rank,1.0-rank.zxy);
  vec3 high = max(rank,1.0-rank.zxy);
  vec3 b = a-low+1.0/6.0, c = a-high+1.0/3.0, d = a-.5;
  vec4 w = max(.6-vec4(dot(a,a),dot(b,b),dot(c,c),dot(d,d)),0.0);
  w *= w;
  return 36.0 * dot(w*w, vec4(dot(a,gradient3(i)),dot(b,gradient3(i+low)),
                             dot(c,gradient3(i+high)),dot(d,gradient3(i+1.0))));
}

float fbm2(vec2 p, int octaves) {
  float sum = 0.0, weight = .5;
  for (int i=0; i<5; i++) {
    if (i >= octaves) break;
    sum += simplex2(p)*weight;
    p = mat2(1.65,1.19,-1.19,1.65)*p + vec2(3.6,7.2);
    weight *= .5;
  }
  return sum;
}
float fbm3(vec3 p, int octaves) {
  float sum = 0.0, weight = .5;
  for (int i=0; i<4; i++) {
    if (i >= octaves) break;
    sum += simplex3(p)*weight;
    p = p*2.04 + vec3(3.2,5.3,1.7);
    weight *= .5;
  }
  return sum;
}
vec2 domainWarp(vec2 p, float amount, int octaves) {
  return p + amount*vec2(fbm2(p+vec2(1.7,9.2),octaves),fbm2(p+vec2(8.3,2.8),octaves));
}

vec3 pigmentToLinear(vec3 srgb) {
  srgb = clamp(srgb, 0.0, 1.0);
  return mix(srgb/12.92, pow((srgb+.055)/1.055,vec3(2.4)), step(vec3(.04045),srgb));
}
`;

export const screenVertex = /* glsl */`
varying vec2 vScreen;
void main() {
  vScreen = vec2(uv.x, 1.0-uv.y);
  gl_Position = vec4(position.xy, 0.0, 1.0);
}
`;
