// The pixel tree: a faceted 3D tree, printed on the snow as a grid of small squares while it turns.
// Flat pixels make the tree; the baubles and the snowflake on top are real chrome.
function createTree(canvas, calm) {
  const ctx = canvas.getContext('2d'), TAU = Math.PI * 2;
  const SIDES = 8, TILT = .13, TURNS = 1.55;           // facets per tier, how far we look down on it, windings of the garland
  const TIERS = [[-.82, -.32, .0, .31], [-.50, .08, .09, .47], [-.14, .60, .18, .64]];   // top, bottom, radius at top and bottom
  const INNER = Math.cos(Math.PI / SIDES);
  const TONES = [.46, .64, .80, .92];                    // four pixel sizes only, as parts of a cell: light, two middle tones, shadow
  const clamp01 = (x) => Math.min(1, Math.max(0, x));
  const radius = (y) => Math.max(...TIERS.map(([a, b, r0, r1]) => (y >= a && y <= b ? r0 + (r1 - r0) * (y - a) / (b - a) : 0)));

  // Baubles hang along the garland, closer together towards the bottom.
  const baubles = Array.from({ length: 13 }, (_, i) => {
    const y = -.60 + 1.13 * ((i + .4) / 13) ** .86;
    return { y, turn: -y * TURNS * TAU, r: radius(y) + .015, size: .050 + .018 * ((i * 7) % 3) / 2, red: i % 3 === 1, swing: 0, ox: 0, oy: 0, vx: 0, vy: 0, late: i / 13 };
  });

  // Fairy lights: one square pixel each, wound around the tree along the garland and once more between its turns.
  const lights = Array.from({ length: 78 }, (_, i) => {
    const second = i % 3 === 2, y = .575 - 1.33 * (i + .5) / 78;
    return { y, turn: -y * TURNS * TAU + (second ? Math.PI : 0), r: radius(y) + .01, late: i / 78, beat: 1.2 + ((i * 37) % 11) * .16, phase: i * 2.4 };
  });
  const glow = document.createElement('canvas'); glow.width = glow.height = 64;
  { const x = glow.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,214,140,.95)'); g.addColorStop(.22, 'rgba(255,190,104,.42)'); g.addColorStop(.55, 'rgba(255,170,84,.11)'); g.addColorStop(1, 'rgba(255,170,84,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); }
  function shine(angle, lit) {
    const side = Math.max(3, Math.round(cell * 1.45 * scale)) / scale;
    for (const l of lights) {
      const on = clamp01((lit * 1.12 - l.late) / .05), th = l.turn + angle, Z = Math.cos(th) * l.r; if (on <= 0 || Z < -.01) continue;
      const x = cx + Math.sin(th) * l.r * S, y = cy + (l.y + TILT * Z) * S, beat = calm ? .85 : .72 + .28 * Math.sin(clock * l.beat + l.phase), s = S * (.27 + .25 * (1 - on)) * (.8 + .4 * beat);
      ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = on * beat; ctx.drawImage(glow, x - s / 2, y - s / 2, s, s);
      ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1; ctx.fillStyle = beat > .8 ? '#fff6de' : '#ffe2a8'; ctx.fillRect(Math.round((x - side / 2) * scale) / scale, Math.round((y - side / 2) * scale) / scale, side, side);
    }
    ctx.globalAlpha = 1;
  }

  // The presents are one picture, cut along the edges of its six boxes so that they can land one after another.
  const CUT = [[30, 768, 399, 758, 399, 945, 30, 945], [738, 716, 1012, 716, 1012, 945, 738, 945], [399, 608, 612, 608, 612, 612, 738, 612, 738, 945, 399, 945],
    [110, 590, 292, 590, 292, 608, 399, 608, 399, 758, 110, 768], [611, 490, 945, 490, 945, 716, 738, 716, 738, 612, 611, 612], [278, 282, 611, 282, 611, 608, 278, 608]];
  const boxes = CUT.map((cut, i) => {
    const at = cut.map((n, k) => (n - (k % 2 ? 122.5 : 27.5)) / 983), xs = at.filter((_, k) => k % 2 === 0), ys = at.filter((_, k) => k % 2);
    return { at, x: (Math.min(...xs) + Math.max(...xs)) / 2, y: Math.max(...ys), late: i / 6, ox: 0, oy: 0, vx: 0, vy: 0 };
  });
  // The box at the very top can be opened, so it is the one that keeps hopping. While it is open it is missing from the pile.
  const special = boxes[5]; let gone = false, opened = false;
  const pileSize = () => S * .98, pileLeft = () => cx - pileSize() / 2, pileTop = () => cy + S * 1.12 - pileSize() * .822;
  function take(away) { gone = away; opened = true; if (!away) { special.oy = -S * .42; special.vy = 0; } }

  const dusk = document.createElement('canvas'); dusk.width = dusk.height = 64;
  { const x = dusk.getContext('2d'), g = x.createRadialGradient(32, 32, 6, 32, 32, 32); g.addColorStop(0, 'rgba(6,16,22,.75)'); g.addColorStop(.55, 'rgba(6,16,22,.38)'); g.addColorStop(1, 'rgba(6,16,22,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); }

  const INKS = ['#0a3d3a', '#6a161c', '#0d1c20'];
  // The shadows of the snow as a dark veil, laid over the pixels so that they look soaked in.
  function veil(snow, tile) {
    const c = document.createElement('canvas'), x = c.getContext('2d', { willReadFrequently: true }); c.width = canvas.width / 2; c.height = canvas.height / 2;
    const k = tile * scale / 2; for (let ty = 0; ty < c.height; ty += k) for (let tx = 0; tx < c.width; tx += k) x.drawImage(snow, tx, ty, k, k);
    const img = x.getImageData(0, 0, c.width, c.height), p = img.data;
    for (let i = 0; i < p.length; i += 4) { p[i + 3] = Math.min(150, (255 - p[i]) * 1.5); p[i] = 4; p[i + 1] = 12; p[i + 2] = 16; }
    x.putImageData(img, 0, 0); return c;
  }

  let W, H, S, scale, cell, cols, rows, cx, cy, dots, relief, top, topShadow, balls, presents;
  function resize(snow, flake, flakeShadow, tile, baubleImages, giftImage) {
    presents = giftImage; top = flake; topShadow = flakeShadow; balls = baubleImages;
    W = canvas.clientWidth; H = canvas.clientHeight; scale = Math.min(devicePixelRatio || 1, 2);
    canvas.width = Math.round(W * scale); canvas.height = Math.round(H * scale);
    S = Math.min(W * .755, H * .39); cx = W / 2; cy = H * .475;
    cell = Math.round(Math.max(5.6, S / 56) * scale) / scale;      // whole screen pixels keep every square sharp
    cols = Math.ceil(S * .71 / cell) * 2; rows = Math.ceil(S * 1.78 / cell);
    dots = Array.from({ length: cols * rows }, (_, i) => {
      const gx = i % cols, gy = Math.floor(i / cols);
      return { u: (gx + .5 - cols / 2) * cell / S, v: (gy + .5) * cell / S - .88, r: 0, ink: 0, ox: 0, oy: 0, vx: 0, vy: 0, a: Math.random(), late: (1 - gy / rows) * .62 + Math.random() * .10 };
    });
    relief = veil(snow, tile);
  }

  // What a ray through (u, v) meets: returns [pixel size, ink] or null.
  function look(u, v, facets, angle) {
    let near = -9, tone = 0, ink = 0;
    for (let k = 0; k < 3; k++) {
      const [a, b, r0, r1] = TIERS[k]; if (v < a - .1 || v > b + .12) continue;
      let y = v, z = 0, hit = 0, back = 0, t = 0;
      for (let pass = 0; pass < 3; pass++) {
        t = (y - a) / (b - a); const D = (r0 + (r1 - r0) * Math.min(1.1, Math.max(0, t))) * INNER; z = 9; back = -9;
        for (let i = 0; i < SIDES; i++) {
          const f = facets[k][i], q = (D - u * f[0]) / f[1];
          if (f[1] > 0) { if (q < z) { z = q; hit = i; } } else if (q > back) back = q;
        }
        y = v - TILT * z;
      }
      if (t < 0 || t > 1 || z < back || z <= near) continue;
      near = z; tone = facets[k][hit][2]; ink = 0;
      if (k && y < TIERS[k - 1][1] + .055) tone = 3;                                   // shadow of the tier above
      const w = (((Math.atan2(u, z) - angle) / TAU + y * TURNS) % 1 + 1) % 1, off = Math.min(w, 1 - w) / TURNS;   // distance to the garland
      if (off < .021) { tone = 2; ink = 1; } else if (off < .044) tone = -1;            // red band between two clear edges
    }
    if (near > -9) return tone < 0 ? null : [TONES[tone], ink];
    if (v > .58 && v < .80 && Math.abs(u) < .085) return [TONES[3], 2];
    return null;
  }

  function hull(points) {
    points.sort((p, q) => p[0] - q[0] || p[1] - q[1]);
    const half = (list) => { const h = []; for (const p of list) { while (h.length > 1 && (h.at(-1)[0] - h.at(-2)[0]) * (p[1] - h.at(-2)[1]) <= (h.at(-1)[1] - h.at(-2)[1]) * (p[0] - h.at(-2)[0])) h.pop(); h.push(p); } h.pop(); return h; };
    return [...half(points), ...half([...points].reverse())];
  }

  function spring(o, dt) {
    const drag = Math.exp(-3.4 * dt); o.vx = (o.vx - o.ox * 30 * dt) * drag; o.vy = (o.vy - o.oy * 30 * dt) * drag; o.ox += o.vx * dt; o.oy += o.vy * dt;
  }
  let clock = 0, hop = 0;
  function hang(b, angle, progress) {
    const p = clamp01((progress - .66 - b.late * .16) / .16); if (p <= 0) return;
    const th = b.turn + angle, X = Math.sin(th) * b.r, Z = Math.cos(th) * b.r, grow = 1 + 1.9 * (p - 1) ** 3 + .9 * (p - 1) ** 2;   // lands with a small overshoot
    const s = S * b.size * (1 + Z * .3) * 2.5 * grow, x = cx + X * S + b.ox, y = cy + (b.y + TILT * Z + .045) * S + b.oy - (1 - p) ** 2 * H * .12;
    if (Z > 0) ctx.drawImage(dusk, x - s * .36, y - s * .27, s, s);
    const img = balls[b.red ? 1 : 0]; if (!img.width) return;
    // Every bauble swings from its own cap, a little all the time and widely after a tap.
    ctx.save(); ctx.translate(x, y - s * .46); ctx.rotate(calm ? 0 : Math.sin(clock * (1.7 + b.late * .8) + b.turn * 3) * .11 + Math.sin(clock * 8 + b.turn) * b.swing * .6);
    ctx.drawImage(img, -s * .47, -s * .06, s * .94, s * .94); ctx.restore();
  }

  // The pile stands in front of the trunk. Every box pops up a little above its place and drops onto the pile.
  function pile(progress, dt) {
    const size = pileSize(), left = pileLeft(), up = pileTop(); let still = !gone; if (!presents.width) return;
    // Something inside wants to get out: one box after another gives a small hop.
    if (!calm && progress > .92 && clock > hop) { hop = clock + .9; const b = opened || Math.floor(clock * 1.7) % 3 === 0 ? boxes[Math.floor(clock * 1.7) % 6] : special; b.vy -= S * (b === special ? .42 : .20); b.vx += S * (b.x < .5 ? -.05 : .05); }
    for (const b of boxes) { spring(b, dt); b.p = clamp01((progress - .56 - b.late * .20) / .13); if (b.p < 1 || Math.abs(b.ox) + Math.abs(b.oy) > .15) still = false; }
    for (const b of boxes.slice(0, 3)) if (b.p > 0) { ctx.globalAlpha = b.p * .75; ctx.drawImage(dusk, left + (b.x - .215) * size, up + (b.y - .085) * size, size * .47, size * .15); }
    ctx.globalAlpha = 1;
    if (still) { ctx.drawImage(presents, left, up, size, size); return; }
    for (const b of boxes) {
      if (b.p <= 0 || (gone && b === special)) continue; const grow = 1 + 2.2 * (b.p - 1) ** 3 + 1.2 * (b.p - 1) ** 2, bx = left + b.x * size, by = up + b.y * size;
      ctx.save(); ctx.translate(bx + b.ox, by - Math.abs(b.oy) - (1 - b.p) ** 2 * H * .10); ctx.rotate(b.ox * .004); ctx.scale(grow, grow); ctx.translate(-bx, -by); ctx.beginPath();
      for (let i = 0; i < b.at.length; i += 2) ctx[i ? 'lineTo' : 'moveTo'](left + b.at[i] * size, up + b.at[i + 1] * size);
      ctx.closePath(); ctx.clip(); ctx.drawImage(presents, left, up, size, size); ctx.restore();
    }
  }

  function draw(progress, angle, dt, lit = 0) {
    if (!dots) return; clock += dt;
    ctx.setTransform(scale, 0, 0, scale, 0, 0); ctx.clearRect(0, 0, W, H);
    const facets = TIERS.map((_, k) => Array.from({ length: SIDES }, (_, i) => {
      const a = angle + (i + k * .5) * TAU / SIDES, light = Math.sin(a) * -.66 + Math.cos(a) * .60 + .12;
      return [Math.sin(a), Math.cos(a) || 1e-6, light > .74 ? 0 : light > .42 ? 1 : light > -.02 ? 2 : 3];
    }));

    // Baubles on the far side first; the body of the tree then cuts away what it hides.
    for (const b of baubles) { spring(b, dt); b.swing *= Math.exp(-1.2 * dt); if (Math.cos(b.turn + angle) <= 0) hang(b, angle, progress); }
    ctx.globalCompositeOperation = 'destination-out'; ctx.beginPath();
    TIERS.forEach(([a, b, r0, r1], k) => {
      const ring = []; for (let i = 0; i < SIDES; i++) { const th = angle + (i + .5 + k * .5) * TAU / SIDES; for (const [y, r] of [[a, r0], [b, r1]]) ring.push([Math.sin(th) * r, y + TILT * Math.cos(th) * r]); }
      hull(ring).forEach(([u, v], i) => ctx[i ? 'lineTo' : 'moveTo'](cx + u * S, cy + v * S)); ctx.closePath();
    });
    ctx.fill(); ctx.globalCompositeOperation = 'source-over';

    const quick = Math.min(1, dt * 16);
    const squares = [[], [], []];
    for (const d of dots) {
      spring(d, dt);
      const q = clamp01((progress - d.late * .72) / .20); if (q <= 0) { d.r = 0; continue; }
      const seen = look(d.u, d.v, facets, angle);
      if (seen) d.ink = seen[1];
      d.r += ((seen ? seen[0] * cell : 0) - d.r) * quick; const side = Math.round(d.r * scale); if (side < 2) continue;
      // The pixels fall straight down their own column and pile up from the ground.
      squares[d.ink].push(Math.round((cx + d.u * S + d.ox) * scale - side / 2), Math.round((cy + d.v * S + d.oy - (1 - q) ** 2 * H * .95) * scale - side / 2), side);
    }
    // Drawn in whole screen pixels: first the lit rims of the snow at the lower right, then the dye.
    ctx.setTransform(1, 0, 0, 1, 0, 0); const rim = Math.max(1, Math.round(scale * .9));
    ctx.fillStyle = '#fff'; for (const list of squares) for (let i = 0; i < list.length; i += 3) ctx.fillRect(list[i] + rim, list[i + 1] + rim, list[i + 2], list[i + 2]);
    squares.forEach((list, ink) => { ctx.fillStyle = INKS[ink]; for (let i = 0; i < list.length; i += 3) ctx.fillRect(list[i], list[i + 1], list[i + 2], list[i + 2]); });
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    ctx.globalCompositeOperation = 'source-atop'; ctx.drawImage(relief, 0, 0, W, H); ctx.globalCompositeOperation = 'source-over';

    if (lit > 0) shine(angle, lit);
    const front = baubles.filter((b) => Math.cos(b.turn + angle) > 0).sort((p, q) => Math.cos(p.turn + angle) - Math.cos(q.turn + angle));
    for (const b of front) hang(b, angle, progress);

    pile(progress, dt);

    // The snowflake lands last.
    const p = clamp01((progress - .80) / .17);
    if (p > 0 && top.width) {
      const s = S * .47 * (1 + (1 - p) ** 2 * 1.6), y = cy - S * .86 - (1 - p) ** 3 * H * .3;
      const place = (img, dx, dy, size) => { ctx.save(); ctx.translate(cx + dx, y + dy); ctx.rotate(angle * .45); ctx.drawImage(img, -size / 2, -size / 2, size, size); ctx.restore(); };
      ctx.globalAlpha = .42 * p; place(topShadow, s * .035, s * .055, s * 1.143); ctx.globalAlpha = Math.min(1, p * 3); place(top, 0, 0, s); ctx.globalAlpha = 1;
    }
    // Together the lights warm the snow behind the tree.
    if (lit > 0) { const s = S * 2.5; ctx.globalCompositeOperation = 'destination-over'; ctx.globalAlpha = .6 * lit; ctx.drawImage(glow, cx - s / 2, cy - s / 2, s, s); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; }
  }
  // Tapping blows the tree apart. Springs pull it back together.
  function burst(x, y) {
    const push = (o, px, py, force) => { const dx = px - x, dy = py - y, l = Math.hypot(dx, dy) + 1, f = force * Math.exp(-l / 120); o.vx += dx / l * f; o.vy += dy / l * f; };
    for (const d of dots) push(d, cx + d.u * S, cy + d.v * S, 700 + d.a * 1400);
    for (const b of baubles) { push(b, cx, cy + b.y * S, 900); b.swing = 1; }
    for (const b of boxes) { push(b, cx + (b.x - .5) * S, cy + (b.y + .2) * S, 420); b.vy -= S * (.35 + Math.random() * .5); }
  }
  // Where the pile and its top box are, measured from the corner of the canvas.
  const places = () => { const z = pileSize(); return { frame: [cx, cy, S], cell: cell * 1.5, pile: [pileLeft(), pileTop() + z * .16, z, z * .68], box: [pileLeft() + z * .4313, pileTop() + z * .3337, z * .3398] }; };
  return { resize, draw, burst, places, take };
}
