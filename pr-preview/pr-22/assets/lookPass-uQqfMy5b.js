var R=Object.defineProperty;var C=(s,e,a)=>e in s?R(s,e,{enumerable:!0,configurable:!0,writable:!0,value:a}):s[e]=a;var n=(s,e,a)=>C(s,typeof e!="symbol"?e+"":e,a);import{P as A,a as p,c as w}from"./sky-CCKGEyxl.js";import{S as k,_ as F,$ as D,a0 as y,t as b,X as j,C as q,V as U,y as L,M as W,a as _}from"./three.module-1KoW8mur.js";import{U as E,R as N}from"./exterior-Be3uJd5t.js";const t=(s,e)=>({x:s,z:e}),T=(s,e,a,o,r,i=8)=>Array.from({length:i+1},(v,f)=>t(s+Math.cos(o+(r-o)*f/i)*a,e+Math.sin(o+(r-o)*f/i)*a)),I={square:[{route:T(5,-11,4,2.6,4.4,8),speed:.95,pause:8,offset:0,seed:12},{route:T(5,-11,4.8,3.3,4.3,5),speed:1.1,pause:5,offset:20,seed:19},{route:[t(-12,-10),t(-9,-11),t(-3,-11)],speed:1,pause:10,offset:5,seed:26},{route:[t(-8,-20),t(-3,-20),t(4,-20)],speed:.9,pause:12,offset:30,seed:33},{route:[t(10,-17),t(14,-12),t(15,-9)],speed:1.05,pause:9,offset:14,seed:40}],school:[{route:[t(-12,-16),t(-10,-11),t(-9,-6)],speed:1.1,pause:8,offset:3,seed:15},{route:[t(8,-17),t(11,-14),t(15,-11)],speed:1,pause:10,offset:17,seed:22},{route:[t(-8,-20),t(-8,-14),t(-10,-10)],speed:1.2,pause:6,offset:9,seed:29},{route:[t(6,-16),t(7,-12),t(5,-9)],speed:1,pause:7,offset:25,seed:36}],skatepark:[{route:[t(-10,-9),t(-8,-12),t(-3,-14)],speed:1.1,pause:8,offset:4,seed:17},{route:[t(10,-15),t(8,-14),t(4,-15)],speed:1,pause:10,offset:18,seed:24},{route:[t(14,-11),t(14,-14),t(12,-17)],speed:1,pause:7,offset:8,seed:31}],harbour:[{route:[t(-12,-9),t(-6,-9),t(0,-7)],speed:1,pause:11,offset:6,seed:18},{route:[t(9,-8),t(12,-9),t(14,-12)],speed:.95,pause:9,offset:21,seed:25},{route:[t(-9,-12.4),t(-3,-12.4),t(2,-12.4)],speed:.9,pause:12,offset:12,seed:32}]},z=.45,S=(s,e)=>Math.hypot(e.x-s.x,e.z-s.z);function M(s,e){const a=[];return s.forEach(([o,r],i)=>{(i%e===0||i===s.length-1)&&a.push({x:o,z:r})}),a}function $(s){if(s!=="park")return I[s]??[];const e=[];return A.forEach((a,o)=>{const r=Math.atan2(p.x-a.x,p.z-a.z),i={x:a.x+Math.sin(r)*3.2,z:a.z+Math.cos(r)*3.2};e.push({route:[i,{x:p.x+(o?2:-2),z:p.z+1.5}],speed:1,pause:14,offset:o*9,seed:11+o})}),w.forEach((a,o)=>{e.push({route:M(a,3),speed:.9+.2*(o%2),pause:6,offset:o*23,seed:31+o*7})}),e.push({route:M(w[0],3).reverse(),speed:1.15,pause:4,offset:40,seed:77}),e}function V(s){let e=0;for(let a=1;a<s.length;a++)e+=S(s[a-1],s[a]);return e}function B(s,e){const a=V(s.route),o=a/s.speed,r=2*(o+s.pause);let i=(e+s.offset)%r,v=!0;i>=o+s.pause&&(v=!1,i-=o+s.pause);const f=i<o,P=Math.min(a,i*s.speed),u=v?s.route:[...s.route].reverse();let m=P;for(let l=1;l<u.length;l++){const d=S(u[l-1],u[l]);if(m<=d||l===u.length-1){const g=d===0?0:Math.min(1,m/d),h=u[l-1],c=u[l],x=Math.atan2(-(c.x-h.x),-(c.z-h.z));return{x:h.x+(c.x-h.x)*g+Math.cos(x)*z,z:h.z+(c.z-h.z)*g-Math.sin(x)*z,yaw:x,walking:f}}m-=d}return{...u[0],yaw:0,walking:!1}}const O=`
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`,H=`
  uniform sampler2D tColor;
  uniform sampler2D tDepth;
  /** Depth of the outlined things alone (1 = nothing there), and how wide the rim is in pixels (0 = no outline). */
  uniform sampler2D tMask;
  uniform float rimWidth;
  uniform vec2 resolution;
  uniform float pixelRatio;
  uniform float cameraNear;
  uniform float cameraFar;
  uniform vec3 outlineInk;
  /** The sun on the screen: x, y in 0–1 and how strong it shines (0 = not in view). */
  uniform vec3 sun;
  uniform vec3 sunColour;
  varying vec2 vUv;

  float linearDepth(float d) {
    return (cameraNear * cameraFar) / ((cameraFar - cameraNear) * d - cameraFar) * -1.0;
  }
  float viewDepth(vec2 uv) {
    return linearDepth(texture2D(tDepth, uv).x);
  }

  /** The white rim of the outlined things: 1 on a pixel just outside their silhouette whose view of them is not blocked.
   *  Only pixels outside the silhouette qualify, so nothing is ever drawn across the object itself. */
  float rim(vec2 uv) {
    if (rimWidth <= 0.0) return 0.0;
    float here = texture2D(tMask, uv).x;
    float scene = viewDepth(uv);
    // Inside the silhouette (and seen): the object itself, no rim.
    if (here < 0.99999 && linearDepth(here) <= scene + 0.03) return 0.0;
    vec2 texel = 1.0 / resolution;
    float hit = 0.0;
    for (int ring = 1; ring <= 2; ring++) {
      float radius = rimWidth * float(ring) * 0.5;
      for (int i = 0; i < 12; i++) {
        float a = float(i) * 0.5236;
        vec2 p = uv + vec2(cos(a), sin(a)) * radius * texel;
        float m = texture2D(tMask, p).x;
        if (m >= 0.99999) continue;
        float obj = linearDepth(m);
        // The object must be in view there, and nothing in front of it at this pixel.
        if (viewDepth(p) + 0.03 >= obj && scene + 0.03 >= obj) hit = 1.0;
      }
    }
    return hit;
  }

  /** 0–1: how strongly this pixel is on the near side of a depth jump. */
  float edge(vec2 uv) {
    vec2 step = pixelRatio / resolution;
    float d = viewDepth(uv);
    float r = viewDepth(uv + vec2(step.x, 0.0));
    float u = viewDepth(uv + vec2(0.0, step.y));
    float l = viewDepth(uv - vec2(step.x, 0.0));
    float b = viewDepth(uv - vec2(0.0, step.y));
    float jump = max(max(r - d, u - d), max(l - d, b - d));
    if (d > cameraFar * 0.9) return 0.0;
    // Relative to distance, so far things get fewer, fainter lines.
    return smoothstep(0.06 * d, 0.12 * d, jump) * (1.0 - smoothstep(12.0, 40.0, d));
  }

  /** How much of the sun's disc is not hidden behind something (the depth there is the far plane = open sky). */
  float sunVisible() {
    float v = 0.0;
    for (int i = 0; i < 9; i++) {
      vec2 o = vec2(float(i - 4) * 0.004, float(mod(float(i), 3.0) - 1.0) * 0.004);
      vec2 p = sun.xy + o;
      if (p.x < 0.0 || p.x > 1.0 || p.y < 0.0 || p.y > 1.0) continue;
      v += step(0.9995, texture2D(tDepth, p).x);
    }
    return v / 9.0;
  }

  /** The cinematic grade (1 Dec 2026): a gentle S-curve for punchier lights and darks, a soft vignette, and a bright
   *  sun: a hot core, a wide warm halo and a horizontal streak, added on top and hidden behind whatever is in front. */
  vec3 grade(vec3 c) {
    c = mix(c, c * c * (3.0 - 2.0 * c), 0.28);
    vec2 q = vUv - 0.5;
    c *= 1.0 - dot(q, q) * 0.45;
    if (sun.z > 0.0) {
      vec2 aspect = vec2(resolution.x / resolution.y, 1.0);
      vec2 d = (vUv - sun.xy) * aspect;
      float r2 = dot(d, d);
      float core = exp(-r2 * 1400.0) * 2.2;
      float halo = exp(-r2 * 14.0) * 0.42;
      float bloom = exp(-r2 * 120.0) * 0.55;
      float streak = exp(-abs(d.y) * 90.0) * exp(-abs(d.x) * 2.4) * 0.3;
      float vis = sunVisible();
      // Even behind a window frame or a tree, a little of the glare washes over the picture.
      c += sunColour * (core + bloom + halo + streak) * sun.z * mix(0.18, 1.0, vis);
      c += sunColour * sun.z * 0.05 * smoothstep(1.2, 0.0, length(d));
    }
    return c;
  }

  void main() {
    vec3 c = texture2D(tColor, vUv).rgb;
    float e = edge(vUv);
    // The line is never lighter than the picture under it: at night a fixed ink colour showed as pale threads round every blade of grass.
    vec3 world = grade(mix(c, min(outlineInk, c * 0.5), e * 0.55));
    world = mix(world, vec3(1.0), rim(vUv));
    gl_FragColor = vec4(world, 1.0);
  }
`;class J{constructor(){n(this,"target");n(this,"maskTarget");n(this,"maskScene",new k);n(this,"rimPixels",3.5);n(this,"material");n(this,"quad");n(this,"scene",new k);n(this,"camera",new F(-1,1,1,-1,0,1));this.target=new D(1,1,{minFilter:b,magFilter:b,depthTexture:new y(1,1)}),this.maskTarget=new D(1,1,{depthTexture:new y(1,1)}),this.material=new j({vertexShader:O,fragmentShader:H,uniforms:{tColor:{value:this.target.texture},tDepth:{value:this.target.depthTexture},tMask:{value:this.maskTarget.depthTexture},rimWidth:{value:0},resolution:{value:new L(1,1)},pixelRatio:{value:1},cameraNear:{value:.05},cameraFar:{value:100},outlineInk:{value:E(N.ink)},sun:{value:new U(.5,.5,0)},sunColour:{value:new q(1,.86,.6)}},depthTest:!1,depthWrite:!1}),this.quad=new W(new _(2,2),this.material),this.scene.add(this.quad)}setSize(e,a,o){this.target.setSize(e,a),this.maskTarget.setSize(e,a),this.rimPixels=3.5*o,this.material.uniforms.resolution.value.set(e,a),this.material.uniforms.pixelRatio.value=o}setSun(e,a,o,r){this.material.uniforms.sun.value.set(e,a,o),r&&this.material.uniforms.sunColour.value.copy(r)}render(e,a,o,r){this.material.uniforms.cameraNear.value=o.near,this.material.uniforms.cameraFar.value=o.far,e.setRenderTarget(this.target),e.render(a,o),this.material.uniforms.rimWidth.value=r?this.rimPixels:0,r&&(this.maskScene.add(r),e.setRenderTarget(this.maskTarget),e.clear(),e.render(this.maskScene,o),this.maskScene.remove(r)),e.setRenderTarget(null),e.render(this.scene,this.camera)}dispose(){this.target.dispose(),this.maskTarget.dispose(),this.material.dispose(),this.quad.geometry.dispose()}}export{J as L,B as a,$ as s};
