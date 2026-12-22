// Powder snow. One hidden WebGL canvas draws every patch of snow, then copies it onto that patch's own canvas.
// Patches scroll with the page, so the snow never drifts away from the text it covers.
function makeSnow() {
  const TILE = 1200;         // must match --tile in style.css
  const GRAINS = 2600;
  const gl = document.createElement('canvas').getContext('webgl', { premultipliedAlpha: true, alpha: true, antialias: false });
  if (!gl) return null;

  const COMMON = `
    precision highp float;
    uniform vec2 uSize, uOffset, uTap, uDir;
    uniform vec4 uCard, uThing;
    uniform float uReach, uT, uLinear, uSeed;
    float box(vec2 p){ vec2 q = abs(p - uCard.xy) - uCard.zw + 2.; return length(max(q, 0.)) + min(max(q.x, q.y), 0.) - 2.; }
    float slab(vec2 p){ vec2 q = abs(p - uThing.xy) - uThing.zw; return length(max(q, 0.)) + min(max(q.x, q.y), 0.); }
    float along(vec2 p){ return mix(distance(p, uTap), dot(p - uTap, uDir), uLinear); }
  `;

  // Shared by the loose snow on top and the packed snow of an opened card.
  const SNOW = `
    varying vec2 p;
    uniform sampler2D uSnow, uText, uGlow;
    uniform float uPress, uGrain;
    uniform vec4 uTint;                                // the last field is snow soaked in dye, as dyeSheet() in graphic.js paints it
    const vec2 L = vec2(-.7071);                       // towards the sun
    float hash(vec2 v){ v = fract(v * vec2(123.34, 456.21)); v += dot(v, v + 45.32); return fract(v.x * v.y); }
    float noise(vec2 v){ vec2 i = floor(v), f = fract(v); f *= f * (3. - 2. * f);
      return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + 1.), f.x), f.y); }
    float fbm(vec2 v){ return noise(v) * .55 + noise(v * 2.1 + 7.) * .28 + noise(v * 4.3 + 3.) * .17; }
    // Only the fine crystals, without the big drifts.
    float grainAt(vec2 q){ vec2 uv = (q + uOffset) / ${TILE}.; return (texture2D(uSnow, uv).r - texture2D(uSnow, uv, 4.5).r) * uGrain; }

    // Presses the writing into a snow surface: a shaded wall on the sun side, a lit wall opposite, coloured snow at the bottom.
    vec3 pressed(vec3 snow, vec2 q, float grain, float deepness){
      vec2 u = 1. / uSize;
      float glow = texture2D(uGlow, q * u).a;
      if (glow < .003) return snow;
      vec2 r = q + (vec2(noise(q * .55 + 3.), noise(q * .55 + 31.)) - .5) * .5;    // slightly crumbled edges
      vec4 t = texture2D(uText, r * u);
      float inside = smoothstep(.25, .75, t.a), wall = 0., lit = 0.;
      for (int i = 1; i <= 6; i++) {
        float d = float(i) * deepness;
        wall += 1. - texture2D(uText, (r + L * d) * u).a;
        lit += 1. - texture2D(uText, (r - L * d * .55) * u).a;
      }
      wall = smoothstep(.05, .95, wall / 6.); lit = smoothstep(.35, 1., lit / 6.) * (1. - wall);
      // The surface dips towards each letter: it turns away from the sun before the edge and catches it behind.
      float dip = texture2D(uGlow, (q - L * 3.5) * u).a - texture2D(uGlow, (q + L * 3.5) * u).a;
      snow *= 1. - clamp(dip, 0., 1.) * vec3(.34, .25, .13);
      snow = mix(snow, vec3(1.), clamp(clamp(-dip, 0., 1.) * 1.5 + texture2D(uText, (r + L * 1.5) * u).a * .8, 0., 1.));
      vec3 ink = t.a > .02 ? t.rgb / t.a : vec3(0.);
      vec3 floor_ = mix(ink, snow, .07) * (1. + grain * .16);        // coloured snow at the bottom
      vec3 c = mix(floor_, ink * .50, wall * .95);                    // the wall on the sun side lies in shadow
      c = mix(c, mix(ink, vec3(1.), .55), lit * .60);                 // the opposite wall catches the light
      return mix(snow, c, inside);
    }
  `;

  const surface = program(`
    attribute vec2 a; varying vec2 p; ${COMMON}
    void main(){ p = (a * .5 + .5) * uSize; gl_Position = vec4(a.x, -a.y, 0., 1.); }`, `
    ${COMMON}
    ${SNOW}

    // Height of the snow at a point: 1 is the untouched field, 0 is swept clean.
    float height(vec2 q){
      float grain = grainAt(q);
      float big = fbm(q * .018 + uSeed) - .5, small = fbm(q * .085 + uSeed) - .5;
      float card = box(q), hole = min(card, slab(q));
      float rough = small * 20. + grain * 9.;
      float field = 1. - .74 * uPress * (1. - smoothstep(-17., 9., card + rough * .55 + big * 16.));
      if (uT <= 0.) return field;

      float swept = uReach * (1. - (1. - uT) * (1. - uT));
      float s = along(q) + big * 120. + rough * 1.3 - swept;
      float inside = mix(1. - smoothstep(-3., 5., hole + rough * .5 + 4.), 1., uLinear);
      float keep = 1. - inside;
      float ahead = smoothstep(0., 12., s);
      float moving = smoothstep(0., .06, uT) * (1. - smoothstep(.82, 1., uT));
      float ridge = exp(-pow((s - 34.) / 32., 2.)) * (1.45 + big * 1.6 + small * .9) * moving * inside;   // the snow piles up as it rolls
      float left = smoothstep(.13, .24, small + grain * .16 + exp(hole / 16.) * .12) * inside * (1. - uLinear);
      left *= .42 * (1. - .72 * smoothstep(0., 260., -s));
      left *= max(smoothstep(-34., -8., hole), 1. - smoothstep(60., 240., -s));   // what stays behind stays at the rim, off the writing
      float trail = smoothstep(.02, .2, small + grain * .2) * (1. - smoothstep(0., 110., -s)) * .5 * moving;
      return max(max(keep, field * ahead), max(left, trail)) + ridge;
    }
    void main(){
      vec3 snow = texture2D(uSnow, (p + uOffset) / ${TILE}.).rgb;
      if (uTint.a > .5) { vec4 print = texture2D(uText, p / uSize); snow = uTint.rgb * (snow * snow * snow + .16) * (1. - print.a) + print.rgb; }
      float h = height(p), near = height(p + L * 5.), far = height(p + L * 17.);
      float slope = clamp((h - near) * 1.1 + (h - far) * .60, -1., 1.);
      vec3 c = snow * mix(vec3(1.), vec3(.63, .72, .84), clamp(-slope, 0., 1.)) + clamp(slope, 0., 1.) * .10;
      if (uLinear < .5 && uTint.a < .5) c = mix(c, pressed(c, p, grainAt(p), 1.7), uPress * smoothstep(.06, .22, h));
      float a = smoothstep(.07, .24, h);
      float shade = (clamp(near * smoothstep(.12, .30, near) - h, 0., 1.) * .20 + clamp(far * smoothstep(.45, .7, far) - h, 0., 1.) * .16) * (1. - a);
      float edge = mix(smoothstep(0., 7., min(p.y, uSize.y - p.y)), 1., uLinear);
      gl_FragColor = vec4(c * a + vec3(.22, .32, .48) * shade, a + shade) * edge;
    }`);

  // The opened card: smooth packed snow at the bottom of a hollow. Drawn once, it never moves.
  const packed = program(`
    attribute vec2 a; varying vec2 p; ${COMMON}
    void main(){ p = (a * .5 + .5) * uSize; gl_Position = vec4(a.x, -a.y, 0., 1.); }`, `
    ${COMMON}
    ${SNOW}
    uniform vec3 uDye;
    float hole(vec2 q){ return min(box(q), slab(q)); }
    void main(){
      float grain = grainAt(p), d = hole(p), soft = fbm(p * .012 + uSeed) - .5;
      vec3 c = vec3(.946, .957, .976) + soft * vec3(.06, .05, .035) + grain * .011 + (hash(floor(p * 2.)) - .5) * .012;
      c += step(.9988, hash(floor(p * 1.5) + 9.)) * .06;
      // The object lies on a hard field of dye. The snow beneath it still shows.
      float relief = texture2D(uSnow, (p + uOffset) / ${TILE}.).r;
      c = mix(c, uDye * (.62 + .62 * relief * relief + grain * .10) + .012, (1. - smoothstep(-.6, .6, slab(p))) * step(0., uDye.r));   // a negative dye leaves the snow white
      // The rim of the hollow throws a soft blue shadow from the upper left.
      float rim = 0., ragged = (fbm(p * .07 + 5.) - .5) * 18.;
      for (int i = 1; i <= 8; i++) rim += smoothstep(-5., 5., hole(p + L * float(i) * 4.6) + ragged);
      c = mix(c, c * vec3(.60, .71, .87), pow(rim / 8., .9) * .85);
      c *= 1. - vec3(.13, .09, .04) * exp(min(d, 0.) / 7.);
      c += .04 * smoothstep(-26., 0., d) * (1. - rim / 8.);
      c = pressed(c, p, grain, 1.05);
      gl_FragColor = vec4(c, 1.) * (1. - smoothstep(9., 13., d));
    }`);

  const powder = program(`
    attribute vec4 r; attribute vec2 o; ${COMMON}
    uniform float uClock, uSpan, uScale; varying float vA, vPuff, vDyed;
    void main(){
      vDyed = step(.5, r.y) * (1. - step(.93, r.w));
      vec2 lo = mix(min(uCard.xy - uCard.zw, uThing.xy - uThing.zw), vec2(0.), uLinear);
      vec2 hi = mix(max(uCard.xy + uCard.zw, uThing.xy + uThing.zw), uSize, uLinear);
      vec2 p = mix(lo, hi, o);
      float ok = max(step(min(box(p), slab(p)), 0.), uLinear);
      float d = clamp(along(p) / uReach, 0., .995);
      float age = uClock - (1. - sqrt(1. - d)) * uSpan + .06;
      float life = .7 + r.z * 1.3, k = clamp(age / life, 0., 1.);
      vPuff = step(.93, r.w);
      vec2 away = mix(normalize(p - uTap + .001), uDir, uLinear);
      vec2 v = (away * (140. + 420. * r.x) + vec2(r.y - .5, r.x - .85) * 240.) * mix(1., .45, vPuff);
      p += v * (1. - exp(-2.4 * age)) / 2.4;
      p += vec2(sin(age * 3. + r.x * 20.), cos(age * 2.3 + r.y * 20.)) * 12. * k + vec2(0., 46. * age * age * (1. - vPuff));
      float size = mix(1.4 + pow(r.w, 7.) * 11., 60. + 120. * r.x + 90. * k, vPuff);
      vA = ok * step(0., age) * (1. - k) * smoothstep(0., .08, k) * mix(1., .30, vPuff);
      gl_Position = vec4(p.x / uSize.x * 2. - 1., 1. - p.y / uSize.y * 2., 0., 1.);
      gl_PointSize = vA > 0. ? size * uScale : 0.;
    }`, `
    precision mediump float; varying float vA, vPuff, vDyed; uniform vec4 uTint;
    void main(){
      vec2 q = gl_PointCoord * 2. - 1.; float d = length(q); if (d > 1.) discard;
      float a = vA * mix(smoothstep(1., .55, d), pow(1. - d, 1.6), vPuff);
      vec3 c = mix(mix(vec3(1.), vec3(.74, .80, .89), smoothstep(-.3, .9, dot(q, vec2(.6, .6)))), vec3(.97, .98, 1.), vPuff);
      c = mix(c, uTint.rgb * c * 1.25, vDyed * uTint.a);
      gl_FragColor = vec4(c * a, a);
    }`);

  let gain = 8;              // how strongly the grains of the snow picture count
  const quad = buffer(new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]));
  const seeds = buffer(Float32Array.from({ length: GRAINS * 6 }, Math.random));
  const snowTexture = texture(true), blank = texture(false);
  gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

  function program(vs, fs) {
    const p = gl.createProgram();
    for (const [type, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
      const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
      gl.attachShader(p, s);
    }
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
    const u = {};
    for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) { const n = gl.getActiveUniform(p, i).name; u[n] = gl.getUniformLocation(p, n); }
    return { p, u };
  }
  function buffer(data) { const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW); return b; }
  function texture(repeat) {
    const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
    const wrap = repeat ? gl.REPEAT : gl.CLAMP_TO_EDGE;
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    return t;
  }
  function fill(t, source, premultiply = false) { gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, premultiply); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source); }

  function common({ u }, patch) {
    const { w, h, x, y, card, thing, tap, dir, reach, t, linear, seed } = patch;
    gl.uniform2f(u.uSize, w, h); gl.uniform2f(u.uOffset, x, y); gl.uniform2f(u.uTap, ...tap); gl.uniform2f(u.uDir, ...dir);
    gl.uniform4f(u.uCard, ...card); gl.uniform4f(u.uThing, ...thing);
    gl.uniform1f(u.uReach, reach); gl.uniform1f(u.uT, t); gl.uniform1f(u.uLinear, linear ? 1 : 0); gl.uniform1f(u.uSeed, seed);
    if (u.uTint) gl.uniform4f(u.uTint, ...(patch.tint || [0, 0, 0, 0]));
  }

  return {
    setSnow(image) {
      // WebGL 1 only repeats power-of-two textures.
      const c = document.createElement('canvas'); c.width = c.height = 2048;
      const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(image, 0, 0, 2048, 2048);
      const px = x.getImageData(0, 0, 512, 512).data; let square = 0, n = 0;
      for (let y = 8; y < 504; y += 3) for (let i = 8; i < 504; i += 3) {
        const v = (a, b) => px[((y + b) * 512 + i + a) * 4] / 255;
        square += (v(0, 0) - (v(-8, 0) + v(8, 0) + v(0, -8) + v(0, 8)) / 4) ** 2; n++;
      }
      gain = .34 / Math.max(.012, Math.sqrt(square / n));
      fill(snowTexture, c);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    },
    // Writing to press in: the letters themselves, and a blurred copy for the ground around them.
    text(canvas) {
      let small = canvas;
      while (small.width > canvas.width / 8) {
        const c = document.createElement('canvas'); c.width = Math.ceil(small.width / 2); c.height = Math.ceil(small.height / 2);
        c.getContext('2d').drawImage(small, 0, 0, c.width, c.height); small = c;
      }
      const letters = texture(false); fill(letters, canvas, true); const glow = texture(false); fill(glow, small, true);
      return { letters, glow };
    },
    forget(t) { if (t) { gl.deleteTexture(t.letters); gl.deleteTexture(t.glow); } },
    // patch.clock is seconds since the sweep began, patch.span is how long the sweep takes.
    // With floor, the packed snow beneath is drawn onto that canvas instead.
    draw(patch, floor) {
      const shader = floor ? packed : surface, target = floor || patch.canvas, text = floor ? patch.floorText : patch.mark;
      const scale = floor ? patch.fine : patch.scale, W = Math.round(patch.w * scale), H = Math.round(patch.h * scale), glc = gl.canvas;
      if (glc.width < W || glc.height < H) { glc.width = Math.max(glc.width, W); glc.height = Math.max(glc.height, H); }
      if (target.width !== W || target.height !== H) { target.width = W; target.height = H; }
      gl.viewport(0, 0, W, H); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);

      gl.useProgram(shader.p); common(shader, patch);
      gl.uniform1f(shader.u.uPress, patch.press); gl.uniform1f(shader.u.uGrain, gain);
      if (floor) gl.uniform3f(shader.u.uDye, ...patch.dye);
      gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, text ? text.glow : blank); gl.uniform1i(shader.u.uGlow, 2);
      gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, text ? text.letters : blank); gl.uniform1i(shader.u.uText, 1);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, snowTexture); gl.uniform1i(shader.u.uSnow, 0);
      gl.bindBuffer(gl.ARRAY_BUFFER, quad);
      const a = gl.getAttribLocation(shader.p, 'a'); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); gl.disableVertexAttribArray(a);

      if (!floor && patch.clock > 0 && !patch.done) {
        gl.useProgram(powder.p); common(powder, patch);
        gl.uniform1f(powder.u.uClock, patch.clock); gl.uniform1f(powder.u.uSpan, patch.span); gl.uniform1f(powder.u.uScale, scale);
        gl.bindBuffer(gl.ARRAY_BUFFER, seeds);
        const r = gl.getAttribLocation(powder.p, 'r'), o = gl.getAttribLocation(powder.p, 'o');
        gl.enableVertexAttribArray(r); gl.enableVertexAttribArray(o);
        gl.vertexAttribPointer(r, 4, gl.FLOAT, false, 24, 0); gl.vertexAttribPointer(o, 2, gl.FLOAT, false, 24, 16);
        gl.drawArrays(gl.POINTS, 0, GRAINS);
        gl.disableVertexAttribArray(r); gl.disableVertexAttribArray(o);
      }
      const ctx = target.getContext('2d');
      ctx.clearRect(0, 0, W, H);
      ctx.drawImage(glc, 0, glc.height - H, W, H, 0, 0, W, H);
    },
  };
}
// Without WebGL the page still works: every card is simply shown open.
let Snow = null;
try { Snow = makeSnow(); } catch (e) { console.error(e); }
