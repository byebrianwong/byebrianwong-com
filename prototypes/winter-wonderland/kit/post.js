// The camera and darkroom: renders the scene, then adds soft contact shadows
// (ambient occlusion), a glow around lights, a shallow focus like a photo of a
// tabletop model, and a colour grade.

import * as THREE from "three";

const VERT = `varying vec2 vUv; void main(){ vUv = position.xy*.5+.5; gl_Position = vec4(position.xy, 1., 1.); }`;
const tri = new THREE.BufferGeometry().setAttribute("position", new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));

const AO = `
varying vec2 vUv; uniform sampler2D tDepth; uniform mat4 uProj, uInv; uniform vec2 uRes; uniform float uRadius, uPower;
vec3 vp(vec2 uv){ float d = texture2D(tDepth, uv).x; vec4 p = uInv*vec4(vec3(uv, d)*2.-1., 1.); return p.xyz/p.w; }
void main(){
  if (texture2D(tDepth, vUv).x > .99999) { gl_FragColor = vec4(1.); return; }
  vec3 p = vp(vUv); vec2 px = 1./uRes;
  vec3 r = vp(vUv+vec2(px.x,0.))-p, l = p-vp(vUv-vec2(px.x,0.)), t = vp(vUv+vec2(0.,px.y))-p, b = p-vp(vUv-vec2(0.,px.y));
  vec3 n = normalize(cross(abs(r.z)<abs(l.z)?r:l, abs(t.z)<abs(b.z)?t:b));
  float rp = min(.25, uRadius*uProj[1][1]*.5/max(.1,-p.z));
  float ign = fract(52.9829189*fract(dot(gl_FragCoord.xy, vec2(.06711056,.00583715))));
  float occ = 0.;
  for (int i=0;i<18;i++){
    float k = (float(i)+ign)/18., a = (float(i)*2.399963)+ign*6.2831; float q = k*k*.92+.03;
    vec3 v = vp(vUv + vec2(cos(a)*uProj[0][0]/uProj[1][1], sin(a))*q*rp) - p;
    float L = length(v); occ += max(0., dot(v,n)/(L+1e-4) - .07 - .0006*-p.z) * smoothstep(uRadius*1.3, uRadius*.1, L);
  }
  gl_FragColor = vec4(pow(clamp(1.-occ/18.*1.9, 0., 1.), uPower));
}`;

const AOBLUR = `
varying vec2 vUv; uniform sampler2D tAO, tDepth; uniform mat4 uInv; uniform vec2 uDir;
float z(vec2 uv){ vec4 p = uInv*vec4(vec3(uv, texture2D(tDepth,uv).x)*2.-1.,1.); return p.z/p.w; }
void main(){ float c = z(vUv), s=0., w=0.; for(int i=-4;i<=4;i++){ vec2 u = vUv+uDir*float(i); float k = exp(-float(i*i)*.09)*max(0., 1.-abs(z(u)-c)*1.6/(1.+abs(c)*.012)); s += texture2D(tAO,u).x*k; w += k; } gl_FragColor = vec4(w > 0. ? s/w : texture2D(tAO, vUv).x); }`;

const MIXAO = `
varying vec2 vUv; uniform sampler2D tCol, tAO, tDepth; uniform mat4 uInv; uniform vec3 uAoTint;
void main(){ vec3 c = texture2D(tCol, vUv).rgb; float d = texture2D(tDepth, vUv).x; float a = texture2D(tAO, vUv).x;
  a = mix(a, 1., smoothstep(1., 2., max(c.r, max(c.g, c.b))));
  c *= mix(uAoTint, vec3(1.), a); vec4 p = uInv*vec4(vec3(vUv,d)*2.-1.,1.); gl_FragColor = vec4(min(c, vec3(40.)), min(900., -p.z/p.w)); }`;

const DOWN = `
varying vec2 vUv; uniform sampler2D t; uniform vec2 px; uniform float first, knee;
vec3 g(vec2 o){ vec3 c = texture2D(t, vUv+o*px).rgb; if(first>.5){ float m = max(c.r,max(c.g,c.b)); c *= smoothstep(knee, knee*2., m)/(1.+m*.12); } return c; }
void main(){ vec3 c = g(vec2(0.))*4.; c += g(vec2(-1.,-1.))+g(vec2(1.,-1.))+g(vec2(-1.,1.))+g(vec2(1.,1.)); gl_FragColor = vec4(c/8., 1.); }`;
const UP = `
varying vec2 vUv; uniform sampler2D t, base; uniform vec2 px; uniform float k;
void main(){ vec3 c = vec3(0.); c += texture2D(t, vUv+vec2(-2.,0.)*px).rgb+texture2D(t, vUv+vec2(2.,0.)*px).rgb+texture2D(t, vUv+vec2(0.,2.)*px).rgb+texture2D(t, vUv+vec2(0.,-2.)*px).rgb;
 c += 2.*(texture2D(t, vUv+vec2(-1.,1.)*px).rgb+texture2D(t, vUv+vec2(1.,1.)*px).rgb+texture2D(t, vUv+vec2(1.,-1.)*px).rgb+texture2D(t, vUv+vec2(-1.,-1.)*px).rgb);
 gl_FragColor = vec4(texture2D(base, vUv).rgb + c/12.*k, 1.); }`;

const FINAL = `
varying vec2 vUv; uniform sampler2D tCol, tBloom; uniform vec2 uRes; uniform float uFocus, uSharp, uFall, uBlur, uBloom, uExp, uSat, uCon, uVig, uT, uSky; uniform vec3 uShadow, uLight, uVigCol;
float coc(float z){ if (z > 390.) return uSky*uBlur; return clamp((abs(z-uFocus)-uSharp)/uFall, 0., 1.)*uBlur*(z<uFocus?.8:1.); }
vec3 dof(vec2 uv){
  vec4 c = texture2D(tCol, uv); float cs = coc(c.a); vec3 sum = c.rgb; float tot = 1.; vec2 px = 1./uRes; float rad = .9;
  if (uBlur < .3) return c.rgb;
  for (float a = 0.; a < 170.; a += 2.39996){ if (rad > uBlur) break;
    vec2 u = uv + vec2(cos(a), sin(a))*px*rad; vec4 s = texture2D(tCol, u); float ss = coc(s.a); if (s.a > c.a) ss = clamp(ss, 0., cs*2.);
    float m = smoothstep(rad-.7, rad+.7, ss); sum += mix(sum/tot, min(s.rgb, vec3(6.)), m); tot += 1.; rad += 1.35/rad*max(1., uBlur*.09); }
  return sum/tot; }
vec3 neutral(vec3 c){ float x = min(c.r,min(c.g,c.b)); float o = x<.08 ? x-6.25*x*x : .04; c -= o; float p = max(c.r,max(c.g,c.b)); if(p<.76) return c; float d = .24; float n = 1.-d*d/(p+d-.76); c *= n/p; float g = 1.-1./(.15*(p-n)+1.); return mix(c, vec3(n), g); }
float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233)))*43758.5453); }
void main(){
  vec3 c = dof(vUv) + texture2D(tBloom, vUv).rgb*uBloom; c = neutral(c*uExp);
  float l = dot(c, vec3(.2126,.7152,.0722)); c = mix(vec3(l), c, uSat);
  c = pow(max(c,0.), vec3(1./2.2)); c = mix(c, c*c*(3.-2.*c), uCon);
  float L = dot(c, vec3(.3,.59,.11)); c += uShadow*(1.-smoothstep(0.,.55,L)) + uLight*smoothstep(.45,1.,L);
  vec2 q = (vUv-.5)*vec2(min(1.35,uRes.x/uRes.y)/1.1, 1.); float v = smoothstep(.36,.98,length(q)); c = mix(c, c*uVigCol, v*uVig);
  c += (h(gl_FragCoord.xy+fract(uT)*61.)-.5)*.022; gl_FragColor = vec4(c, 1.); }`;

const mk = (fragmentShader, u) => new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader, uniforms: Object.fromEntries(Object.entries(u).map(([k, v]) => [k, { value: v }])), depthTest: false, depthWrite: false, toneMapped: false });
const LEVELS = 6;

export class Darkroom {
  constructor(renderer) {
    this.r = renderer; this.quad = new THREE.Mesh(tri, null); this.quad.frustumCulled = false; this.s = new THREE.Scene(); this.s.add(this.quad); this.c = new THREE.Camera();
    const M4 = () => new THREE.Matrix4(), V2 = () => new THREE.Vector2(), col = (x) => new THREE.Color(x);
    this.ao = mk(AO, { tDepth: null, uProj: M4(), uInv: M4(), uRes: V2(), uRadius: 1.2, uPower: 1.4 });
    this.blur = mk(AOBLUR, { tAO: null, tDepth: null, uInv: M4(), uDir: V2() });
    this.mixAo = mk(MIXAO, { tCol: null, tAO: null, tDepth: null, uInv: M4(), uAoTint: col("#4a3f63") });
    this.down = mk(DOWN, { t: null, px: V2(), first: 0, knee: 1.1 }); this.up = mk(UP, { t: null, base: null, px: V2(), k: 0.9 });
    this.fin = mk(FINAL, { tCol: null, tBloom: null, uRes: V2(), uFocus: 40, uSharp: 4, uFall: 20, uBlur: 8, uBloom: 0.55, uExp: 1, uSat: 1.08, uCon: 0.25, uVig: 0.5, uT: 0, uSky: 1, uShadow: new THREE.Vector3(), uLight: new THREE.Vector3(), uVigCol: col("#8a7fa8") });
  }
  /** Set the look of a scene: focus, glow, grade. `sky: 0` leaves the backdrop as painted, so things in front of it stay sharp. */
  look(o) {
    const f = this.fin.uniforms, a = this.ao.uniforms;
    for (const [k, v] of Object.entries(o)) {
      if (k === "aoRadius") a.uRadius.value = v; else if (k === "aoPower") a.uPower.value = v; else if (k === "aoTint") this.mixAo.uniforms.uAoTint.value.set(v);
      else if (k === "knee") this.down.uniforms.knee.value = v; else if (k === "vigCol") f.uVigCol.value.set(v);
      else if (k === "shadow") f.uShadow.value.set(...v); else if (k === "light") f.uLight.value.set(...v);
      else f["u" + k[0].toUpperCase() + k.slice(1)].value = v;
    }
    if (o.blur != null) this.blurPx = o.blur;
  }
  size(w, h) {
    this.free(); const H = THREE.HalfFloatType, o = { type: H, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter };
    const depth = new THREE.DepthTexture(w, h); depth.type = THREE.UnsignedIntType;
    this.main = new THREE.WebGLRenderTarget(w, h, { type: H, samples: 4, depthTexture: depth });
    this.aoA = new THREE.WebGLRenderTarget(w, h, { ...o, type: THREE.UnsignedByteType }); this.aoB = this.aoA.clone(); this.comp = new THREE.WebGLRenderTarget(w, h, o);
    this.mips = []; this.ups = [];
    for (let i = 0, x = w, y = h; i < LEVELS; i++) { x = Math.max(2, x >> 1); y = Math.max(2, y >> 1); this.mips.push(new THREE.WebGLRenderTarget(x, y, o)); if (i < LEVELS - 1) this.ups.push(new THREE.WebGLRenderTarget(x, y, o)); }
    this.w = w; this.h = h;
  }
  pass(mat, to) { this.quad.material = mat; this.r.setRenderTarget(to); this.r.render(this.s, this.c); }
  render(scene, cam, t, over) {
    const { r, main, ao, blur, mixAo, down, up, fin } = this, D = main.depthTexture;
    r.setRenderTarget(main); r.render(scene, cam);
    if (over) { r.autoClear = false; r.render(over, cam); r.autoClear = true; }
    const u = ao.uniforms; u.tDepth.value = D; u.uProj.value.copy(cam.projectionMatrix); u.uInv.value.copy(cam.projectionMatrixInverse); u.uRes.value.set(this.w, this.h); this.pass(ao, this.aoA);
    const b = blur.uniforms; b.tDepth.value = D; b.uInv.value.copy(cam.projectionMatrixInverse);
    b.tAO.value = this.aoA.texture; b.uDir.value.set(1 / this.w, 0); this.pass(blur, this.aoB); b.tAO.value = this.aoB.texture; b.uDir.value.set(0, 1 / this.h); this.pass(blur, this.aoA);
    const m = mixAo.uniforms; m.tCol.value = main.texture; m.tAO.value = this.aoA.texture; m.tDepth.value = D; m.uInv.value.copy(cam.projectionMatrixInverse); this.pass(mixAo, this.comp);
    let src = this.comp;
    this.mips.forEach((q, i) => { const d = down.uniforms; d.t.value = src.texture; d.px.value.set(1 / src.width, 1 / src.height); d.first.value = i ? 0 : 1; this.pass(down, q); src = q; });
    for (let i = this.ups.length - 1; i >= 0; i--) { const p = up.uniforms; p.t.value = src.texture; p.px.value.set(0.5 / src.width, 0.5 / src.height); p.base.value = this.mips[i].texture; this.pass(up, this.ups[i]); src = this.ups[i]; }
    const f = fin.uniforms; f.tCol.value = this.comp.texture; f.tBloom.value = src.texture; f.uRes.value.set(this.w, this.h); f.uT.value = t; f.uBlur.value = (this.blurPx ?? 8) * (this.h / 900); this.pass(fin, null);
  }
  free() { [this.main, this.aoA, this.aoB, this.comp, ...(this.mips ?? []), ...(this.ups ?? [])].forEach((t) => t?.dispose()); this.main?.depthTexture?.dispose(); }
  dispose() { this.free(); [this.ao, this.blur, this.mixAo, this.down, this.up, this.fin].forEach((m) => m.dispose()); }
}
