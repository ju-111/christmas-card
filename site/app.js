(() => {
  const $ = (id) => document.getElementById(id);
  const C = window.CONTENT, calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
  const ease = (t) => 1 - (1 - t) ** 3;
  const page = $('page');

  /* ---------- content ---------- */
  $('to').textContent = C.to; $('from').textContent = C.from;
  $('tag').insertAdjacentHTML('afterbegin', emblem()); $('close').insertAdjacentHTML('beforeend', `<div class="seal">${emblem()}<button class="ring" type="button" aria-label="Glocken läuten" aria-expanded="false"><img class="bells" src="img/glocken.webp" alt=""></button></div>`);
  $('signature').textContent = C.signature;
  const note = document.querySelector('.note'), lines = [...document.querySelectorAll('.line')];
  for (const n of C.date) { const s = document.createElement('span'); s.textContent = n; $('date').append(s); }
  const digits = [...$('date').children], INKS = ['#0a3d3a', '#0d1c20', '#6a161c'];

  const cards = C.cards.map((data, i) => {
    const el = document.createElement('article'); el.className = 'card';
    el.innerHTML = '<div class="paper" inert><p class="time"></p><h2></h2><p class="text"></p><div class="hours" aria-hidden="true">' + '<i></i>'.repeat(24) + '</div></div><div class="slab"></div><canvas class="floor" aria-hidden="true"></canvas><img class="thing" alt=""><canvas class="snow" aria-hidden="true"></canvas><button class="open" type="button"></button>';
    const q = (s) => el.querySelector(s);
    q('.time').textContent = data.time; q('h2').textContent = data.title; q('.text').textContent = data.text;
    q('.thing').src = data.image; q('.open').setAttribute('aria-label', `Karte ${i + 1} öffnen`);
    const ink = INKS[i % 3]; el.style.setProperty('--accent', ink);
    for (const hour of data.hours || [parseInt(data.time, 10) % 24]) el.querySelectorAll('.hours i')[hour]?.classList.add('now');
    $('day').append(el);
    const card = { el, i, paper: q('.paper'), thing: q('.thing'), button: q('.open'), spin: 0,
      floor: q('.floor'), slab: q('.slab'), patch: { canvas: q('.snow'), dye: [1, 3, 5].map((k) => parseInt(ink.slice(k, k + 2), 16) / 255), press: 0, t: 0, clock: 0, span: 2.1, linear: false, dir: [0, 0], tap: [0, 0], reach: 1, seed: i * 17.3 + 2, mark: null, done: false } };
    card.inner = () => { const s = getComputedStyle(card.paper); return card.paper.clientWidth - parseFloat(s.paddingLeft) - parseFloat(s.paddingRight); };
    card.button.addEventListener('click', (e) => open(card, e));
    return card;
  });

  /* ---------- snow patches ---------- */
  const dpr = devicePixelRatio || 1;
  // Copies the card's real text, letter by letter, so it can be pressed into the snow exactly where the browser placed it.
  function write(x, el, origin) {
    const css = getComputedStyle(el), range = document.createRange(), node = el.firstChild; if (!node) return;
    x.font = `${css.fontWeight} ${css.fontSize} ${css.fontFamily}`; x.textAlign = 'left'; x.fillStyle = x.strokeStyle = css.getPropertyValue('--ink').trim();
    x.lineWidth = parseFloat(css.getPropertyValue('--press')) || 0; x.lineJoin = 'round';
    const up = x.measureText('H').fontBoundingBoxAscent;
    [...node.data].forEach((letter, i) => {
      if (letter === ' ') return; range.setStart(node, i); range.setEnd(node, i + 1);
      const r = range.getBoundingClientRect(), left = r.left - origin.left, line = r.top - origin.top + up;
      x.fillText(letter, left, line); if (x.lineWidth && x.lineWidth !== 1) x.strokeText(letter, left, line);
    });
  }
  function sheet(patch) {
    const c = document.createElement('canvas'), k = patch.fine; c.width = Math.round(patch.w * k); c.height = Math.round(patch.h * k);
    const x = c.getContext('2d'); x.scale(k, k); return [c, x];
  }
  function measure(card) {
    const { el, paper, slab, patch } = card;
    const clock = paper.querySelector('.time'); clock.style.fontSize = '';   // the time fills the card from edge to edge
    clock.style.fontSize = Math.min(1.6, card.inner() / clock.offsetWidth) * parseFloat(getComputedStyle(clock).fontSize) + 'px';
    const h = paper.querySelector('h2'); h.style.fontSize = '';   // long German words shrink until they fit
    for (let s = parseFloat(getComputedStyle(h).fontSize); s > 20 && h.scrollWidth > h.clientWidth; s--) h.style.fontSize = s + 'px';
    patch.w = el.offsetWidth; patch.h = el.offsetHeight; patch.x = el.offsetLeft; patch.y = el.offsetTop;
    patch.scale = Math.min(dpr, innerWidth < 800 ? 2 : 1.25);
    patch.fine = clamp(dpr, 2, 3);        // the packed snow is drawn only once, so it can afford full sharpness
    patch.card = [paper.offsetLeft + paper.offsetWidth / 2, paper.offsetTop + paper.offsetHeight / 2, paper.offsetWidth / 2, paper.offsetHeight / 2];
    patch.thing = [slab.offsetLeft + slab.offsetWidth / 2, slab.offsetTop + slab.offsetHeight / 2, slab.offsetWidth / 2, slab.offsetHeight / 2];
    card.button.style.height = paper.offsetHeight + 'px';
    // The number is pressed into the loose snow, so it is swept away together with it.
    const [c, x] = sheet(patch), [mx, my, hw, hh] = patch.card; x.textAlign = 'center'; x.fillStyle = '#6a161c';
    const big = hw * 1.45; x.font = `800 ${big}px "Anybody Wide", sans-serif`; x.fillText(card.i + 1, mx, my + big * .35);
    x.font = '500 16px "Martian Mono", monospace'; x.textAlign = 'left'; if (card.i === 0) x.fillText('antippen', mx - hw + 24, my + hh - 24);
    for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {   // printer's crosses at the four corners
      const u = mx + a * (hw + 13), v = my + b * (hh + 17); if (a === 1 && b === 1 || a === -1 && b === 1 && card.i % 2) continue; x.fillRect(u - 7, v - 1, 14, 2); x.fillRect(u - 1, v - 7, 2, 14);
    }
    Snow.forget(patch.mark); patch.mark = Snow.text(c); if (el.classList.contains('opened')) setReach(patch);   // the phone was turned after opening
    Snow.draw(patch);
    const [f, y] = sheet(patch), origin = el.getBoundingClientRect(); for (const part of paper.querySelectorAll('.time, h2, .text')) write(y, part, origin);
    for (const hour of paper.querySelectorAll('.hours i')) {
      const r = hour.getBoundingClientRect(); y.fillStyle = hour.className ? INKS[card.i % 3] : '#0d1c20'; y.fillRect(r.left - origin.left, r.top - origin.top, r.width, r.height);
    }
    patch.floorText = Snow.text(f); Snow.draw(patch, card.floor); Snow.forget(patch.floorText); patch.floorText = null;
  }

  // The secret behind the bells: the red snow around them is blown away and white snow with red writing lies beneath.
  const HOLLY = '#6a161c', secret = $('secret'), ring = document.querySelector('.ring'), seal = ring.parentElement;
  const door = { el: $('door'), floor: $('door').querySelector('.floor'), start: 0,
    patch: { canvas: $('door').querySelector('.snow'), dye: [-1, 0, 0], tint: [106 / 255, 22 / 255, 28 / 255, 1], press: 0, t: 0, clock: 0, span: 2.3, linear: false, dir: [0, 0], tap: [0, 0], reach: 1, seed: 61, mark: null, done: false } };
  function fitSecret() {
    secret.style.fontSize = ''; secret.textContent = '';
    const parts = breakLines(C.secret, innerWidth < 800 ? 3 : 2).map((t) => { const s = document.createElement('span'); s.textContent = t; secret.append(s, ' '); return s; });
    const css = getComputedStyle(secret), size = parseFloat(css.fontSize), pad = (parseFloat(css.paddingLeft) + parseFloat(css.paddingRight)) / size;
    // The padding grows with the letters, so both together have to fill the field.
    secret.style.fontSize = Math.min(secret.clientWidth / (Math.max(...parts.map((s) => s.offsetWidth)) / size + pad), innerHeight * .15) + 'px';
    note.style.setProperty('--door', secret.offsetHeight + 'px');
  }
  function measureDoor() {
    const { el, patch } = door, origin = el.getBoundingClientRect(), lip = parseFloat(getComputedStyle(note).getPropertyValue('--lip'));
    const area = (node, more) => { const r = node.getBoundingClientRect(); return [r.left - origin.left + r.width / 2, r.top - origin.top + r.height / 2, r.width / 2 + more, r.height / 2 + more]; };
    patch.w = el.offsetWidth; patch.h = el.offsetHeight; patch.x = 0; patch.y = note.offsetTop + el.offsetTop;
    patch.scale = Math.min(dpr, innerWidth < 800 ? 2 : 1.25); patch.fine = Math.min(clamp(dpr, 2, 3), 3200 / patch.w);
    patch.card = area(secret, 0); patch.thing = area(seal, lip);
    const [mx, my, half] = area(seal, 0), cell = half / 4;
    const stamp = (x, ink) => { x.fillStyle = ink; for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) if (bit(r, c)) x.fillRect(mx - half + c * cell, my - half + r * cell, cell, cell); };
    const [c, x] = sheet(patch); stamp(x, '#faecd8'); Snow.forget(patch.mark); patch.mark = Snow.text(c);
    const [f, y] = sheet(patch); stamp(y, HOLLY); for (const line of secret.children) write(y, line, origin);
    patch.floorText = Snow.text(f); Snow.draw(patch, door.floor); Snow.forget(patch.floorText); patch.floorText = null;
    if (note.classList.contains('found')) { setReach(patch); Snow.draw(patch); }
  }
  ring.addEventListener('click', (e) => {
    unlockSound(); play(C.ring, .42); if (note.classList.contains('found')) return;
    const { el, patch } = door; note.classList.add('found'); el.inert = false; ring.setAttribute('aria-expanded', 'true');
    if (Snow) {
      const box = el.getBoundingClientRect(); patch.tap = e.detail ? [e.clientX - box.left, e.clientY - box.top] : patch.thing.slice(0, 2); setReach(patch);
      if (calm) { patch.t = 1; patch.done = true; } else { door.start = performance.now(); whoosh(); }
      Snow.draw(patch);
    }
    scrollTo({ top: document.documentElement.scrollHeight, behavior: calm ? 'auto' : 'smooth' });
  });

  // How far the snow has to be blown from the tapped spot to clear the whole card.
  function setReach(patch) {
    patch.reach = Math.max(...[[0, 0], [patch.w, 0], [0, patch.h], [patch.w, patch.h]].map(([x, y]) => Math.hypot(x - patch.tap[0], y - patch.tap[1]))) + 70;
  }
  function open(card, e) {
    unlockSound();
    const { patch, el } = card;
    if (!patch.card || el.classList.contains('opened')) return;
    const box = el.getBoundingClientRect(), byKey = !e.detail;
    patch.tap = byKey ? [patch.card[0], patch.card[1]] : [e.clientX - box.left, e.clientY - box.top];
    setReach(patch);
    patch.press = 1; card.pressing = false;
    el.classList.add('opened'); card.paper.inert = false; card.button.remove();
    card.spin = 1;
    if (calm) { patch.t = 1; patch.done = true; Snow.draw(patch); return; }
    card.start = performance.now();
    whoosh();
  }

  function sweep({ patch, start }, now) {
    if (!start || patch.done) return;
    patch.clock = (now - start) / 1000; patch.t = clamp(patch.clock / patch.span);
    if (patch.clock > patch.span + 1.9) patch.done = true;
    Snow.draw(patch);
  }
  function stepCard(card, now, dt) {
    const { patch, el, thing } = card, box = el.getBoundingClientRect();
    const visible = box.bottom > -80 && box.top < innerHeight + 80;
    if (visible && !patch.press && !card.pressing && box.top < innerHeight * .62) card.pressing = now;
    if (card.pressing) {
      patch.press = calm ? 1 : clamp((now - card.pressing) / 1100); const p = patch.press; patch.press = ease(p);
      Snow.draw(patch); if (p >= 1) { patch.press = 1; card.pressing = false; }
    }
    sweep(card, now);
    if (visible && el.classList.contains('opened')) {
      card.spin *= Math.exp(-2.1 * dt);
      const drift = calm ? 0 : (box.top + box.height / 2 - innerHeight / 2) / innerHeight, side = card.i % 2 ? -1 : 1;
      thing.style.transform = `translate3d(0,${drift * -26}px,0) rotate(${side * (drift * 9 + card.spin * 24 - 5) + (calm ? 0 : swing(card.sway, dt))}deg) scale(${1 - card.spin * .12})`;
    }
  }

  // Every chrome object keeps moving a little: idle is its angle at rest, more is what a tap adds, pace is its rhythm.
  // A tap makes it swing wider and faster, then it calms down.
  function sway(el, origin, idle, more, pace) {
    const s = { idle, more, pace, kick: 0, power: 0, phase: Math.random() * 6 };
    el.style.transformOrigin = origin; el.addEventListener('click', () => { s.kick = Math.min(1.4, s.kick + 1); }); return s;
  }
  function swing(s, dt) {
    s.kick *= Math.exp(-1.15 * dt); s.power += (s.kick - s.power) * (1 - Math.exp(-14 * dt)); s.phase += (s.pace + s.power * 7) * dt;
    return Math.sin(s.phase) * (s.idle + s.power * s.more);
  }
  const SWAYS = { 'img/schlitten.webp': ['50% 86%', 1.8, 9, 1.6], 'img/schlittschuhe.webp': ['50% 6%', 2.6, 15, 1.8], 'img/kranz.webp': ['50% 5%', 2.4, 15, 1.5] };
  cards.forEach((card, i) => { card.sway = sway(card.thing, ...(SWAYS[C.cards[i].image] || ['50% 50%', 2, 12, 1.6])); });
  // Selector, origin, idle, more, pace, then: angle at rest, tilt and float while scrolling, growth after a tap.
  const loose = [['.bow', '50% 50%', 3, 17, 1.7, 0, 0, 0, .10], ['.hat', '50% 82%', 2.2, 13, 1.5, -4, 12, 18, .03], ['.bells', '50% 12%', 4, 24, 2.4, 0, 10, 0, .06]].map(([s, origin, idle, more, pace, rest, tilt, float, grow]) => {
    const el = document.querySelector(s); return { el, rest, tilt, float, grow, s: sway(el, origin, idle, more, pace) };
  });
  const bells = loose[2]; let nextRing = 0;
  ring.addEventListener('click', (e) => { if (!e.detail) bells.s.kick = 1; });
  function stepLoose({ el, rest, tilt, float, grow, s }, now, dt) {
    const box = el.parentElement.getBoundingClientRect();
    if (box.top > innerHeight + 80 || box.top + box.height < -80) return;
    // Until their door is open the bells ring by themselves, so that they ask to be tapped.
    if (s === bells.s && now > nextRing && box.top + box.height * .6 < innerHeight && !note.classList.contains('found')) { nextRing = now + 2600; s.kick = Math.max(s.kick, .8); if (audio?.state === 'running') play(C.ring, .28); }
    const drift = (box.top + box.height / 2 - innerHeight / 2) / innerHeight, angle = swing(s, dt);
    el.style.transform = `translate3d(0,${drift * -float}px,0) rotate(${rest + drift * tilt + angle}deg) scale(${1 + s.power * grow})`;
  }

  /* ---------- opening gust ---------- */
  const hero = $('hero');
  const gust = { canvas: $('gust'), press: 0, t: 0, clock: 0, span: 5.8, linear: true, seed: 5, mark: null, done: false, card: [0, 0, 1, 1], thing: [0, 0, 1, 1] };
  function setGust() {
    gust.w = hero.offsetWidth; gust.h = hero.offsetHeight; gust.x = 0; gust.y = 0; gust.scale = Math.min(dpr, innerWidth < 800 ? 1.75 : 1); gust.fine = clamp(dpr, 1, 2);
    const a = -.62; gust.dir = [Math.cos(a), Math.sin(a)]; gust.tap = [-90, gust.h + 90];
    gust.reach = (gust.w + 90) * gust.dir[0] + (-gust.h - 90) * gust.dir[1] + 190;
    // The only thing to see before the first touch. It is pressed into the snow and blown away with it.
    const [c, x] = sheet(gust); x.font = '500 18px "Martian Mono", monospace'; x.textAlign = 'center'; x.fillStyle = '#6a161c'; x.fillText('antippen', gust.w / 2, gust.h / 2);
    Snow.forget(gust.mark); gust.mark = Snow.text(c);
  }

  // Where the letters of the headline really begin: tall letters such as the h rise above their line box.
  function headlineTop() {
    const h1 = hero.querySelector('h1'), row = innerWidth < 800 ? [lines[0]] : lines.slice(0, 2), x = document.createElement('canvas').getContext('2d');
    return h1.offsetTop + Math.min(...row.map((l) => {
      const css = getComputedStyle(l); x.font = `${css.fontWeight} ${css.fontSize} ${css.fontFamily}`; const m = x.measureText(l.textContent);
      return l.offsetTop + (l.offsetHeight + m.fontBoundingBoxAscent - m.fontBoundingBoxDescent) / 2 - m.actualBoundingBoxAscent;
    }));
  }
  const headlineGap = () => (innerWidth < 800 ? 20 : 40);

  /* ---------- chrome snowflake ---------- */
  const flakeCanvas = $('flake'), fx = flakeCanvas.getContext('2d'), flake = new Image(), shadow = document.createElement('canvas');
  let fw, fh, fs, size, turn = -.5;
  function sizeFlake() {
    fw = hero.offsetWidth; fh = hero.offsetHeight; fs = Math.min(dpr, 2);
    flakeCanvas.width = fw * fs; flakeCanvas.height = fh * fs;
    // As large as it can be without its tips turning into the headline.
    size = Math.min(fw * 2.3, (headlineTop() - headlineGap() * .8 - fh * .045) * 2 / .95);
  }
  function makeShadow() {
    shadow.width = shadow.height = 96; const x = shadow.getContext('2d');
    x.drawImage(flake, 6, 6, 84, 84); x.globalCompositeOperation = 'source-in'; x.fillStyle = '#10243a'; x.fillRect(0, 0, 96, 96);
  }
  function drawFlake(y, time) {
    if (y > fh || !flake.width) return;
    const angle = turn, cx = fw * .66, cy = fh * .045 - y * .12;
    fx.setTransform(fs, 0, 0, fs, 0, 0); fx.clearRect(0, 0, fw, fh);
    const place = (img, dx, dy, s) => { fx.save(); fx.translate(cx + dx, cy + dy); fx.rotate(angle); fx.drawImage(img, -s / 2, -s / 2, s, s); fx.restore(); };
    place(flake, 0, 0, size);
    // The glint stays put in the room while the chrome turns beneath it.
    const sweep = ((time * .11 + y * .0016) % 1) * 1.7 - .35, gx = fw * sweep;
    const g = fx.createLinearGradient(gx - fw * .26, 0, gx + fw * .26, fw * .22);
    g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(.5, 'rgba(255,255,255,.95)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    fx.globalCompositeOperation = 'source-atop'; fx.globalAlpha = .45; fx.fillStyle = g; fx.fillRect(0, 0, fw, fh);
    fx.globalCompositeOperation = 'destination-over'; fx.globalAlpha = .42; place(shadow, size * .026, size * .042, size * 1.143);
    fx.globalAlpha = 1; fx.globalCompositeOperation = 'source-over';
  }

  /* ---------- loose powder over the page ---------- */
  const pc = $('powder'), px = pc.getContext('2d'); let pw, ph, bits = [], puffs = [], stir = 0;
  function sizePowder() {
    pw = innerWidth; ph = innerHeight; const s = Math.min(dpr, 2); pc.width = pw * s; pc.height = ph * s; px.setTransform(s, 0, 0, s, 0, 0);
    bits = Array.from({ length: pw < 800 ? 40 : 80 }, () => ({ x: Math.random() * pw, y: Math.random() * ph, z: .3 + Math.random() ** 2 * .9, p: Math.random() * 9 }));
  }
  const grain = (x, y, r, a) => {
    px.globalAlpha = a; px.fillStyle = '#8fa2c0'; px.beginPath(); px.arc(x + r * .3, y + r * .38, r, 0, 6.2832); px.fill();
    px.fillStyle = '#fff'; px.beginPath(); px.arc(x, y, r, 0, 6.2832); px.fill();
  };
  function drawPowder(dt, time, speed) {
    px.clearRect(0, 0, pw, ph);
    stir += (clamp(Math.abs(speed) / 900) - stir) * (1 - Math.exp(-(Math.abs(speed) > 200 ? 6 : 1.1) * dt));   // scrolling stirs the powder up, then it settles
    if (stir > .02) for (const b of bits) {
      b.x += (Math.sin(time * .7 + b.p) * 14 + 9 + speed * .05 * Math.sin(b.p * 3)) * b.z * dt; b.y += (24 * b.z - speed * .30 * b.z) * dt;
      b.x = (b.x + pw + 20) % (pw + 20); b.y = ((b.y % (ph + 20)) + ph + 20) % (ph + 20);
      grain(b.x - 10, b.y - 10, b.z * 2.6, stir * .9);
    }
    puffs = puffs.filter((p) => (p.age += dt) < p.life);
    for (const p of puffs) { const d = Math.exp(-3 * dt); p.vx *= d; p.vy = p.vy * d + 90 * dt; p.x += p.vx * dt; p.y += p.vy * dt; grain(p.x, p.y, p.r, 1 - p.age / p.life); }
    px.globalAlpha = 1;
  }
  addEventListener('pointerup', (e) => {
    if (calm) return;
    for (let i = 0; i < 18; i++) { const a = Math.random() * 6.28, v = 60 + Math.random() * 260; puffs.push({ x: e.clientX, y: e.clientY, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 60, r: .8 + Math.random() * 2.6, age: 0, life: .5 + Math.random() * .7 }); }
  });

  /* ---------- sound, made in the browser ---------- */
  let audio, master, noise, song, muted = false; const LOUD = 2.2;   // makes the snow sounds about as loud as the music
  function unlockSound() {
    if (audio) { audio.resume(); return; }
    const A = window.AudioContext || window.webkitAudioContext; if (!A) return;
    if (navigator.audioSession) navigator.audioSession.type = 'playback';   // on an iPhone: like the music, not silenced by the switch at the side
    audio = new A(); Object.values(clips).forEach(unpack); master = audio.createGain(); master.gain.value = LOUD; master.connect(audio.destination);
    noise = audio.createBuffer(1, audio.sampleRate * 3, audio.sampleRate);
    const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  // Phones allow music only after a real tap, and a swipe does not count. So every touch tries again until it plays.
  // The file itself is mixed quietly with a soft start and end, because an iPhone ignores volume set by a page.
  if (C.music) {
    song = new Audio(C.music); song.loop = true; song.preload = 'auto';
    const touches = ['click', 'touchend', 'keydown'];
    const begin = () => song.play().then(() => { touches.forEach((t) => removeEventListener(t, begin)); $('sound').hidden = false; }).catch(() => {});
    touches.forEach((t) => addEventListener(t, begin));
    // Leaving the page pauses the music, coming back continues it.
    let resume = false;
    document.addEventListener('visibilitychange', () => { if (document.hidden) { resume = !song.paused; song.pause(); } else if (resume) song.play().catch(() => {}); });
  }
  function hiss(at, length, type, from, peak, to, q, loud, attack) {
    const s = audio.createBufferSource(), f = audio.createBiquadFilter(), g = audio.createGain();
    s.buffer = noise; f.type = type; f.Q.value = q;
    f.frequency.setValueAtTime(from, at); f.frequency.exponentialRampToValueAtTime(peak, at + length * .35); f.frequency.exponentialRampToValueAtTime(to, at + length);
    g.gain.setValueAtTime(.0001, at); g.gain.exponentialRampToValueAtTime(loud, at + length * attack); g.gain.exponentialRampToValueAtTime(.0001, at + length);
    s.connect(f).connect(g).connect(master); s.start(at, Math.random() * (3 - length), length + .05);
  }
  function whoosh() {
    if (!audio) return; const t = audio.currentTime + .01;
    hiss(t, 2.1, 'bandpass', 320, 1500, 420, .6, .20, .25); hiss(t, 1.6, 'highpass', 3000, 5200, 6500, .3, .035, .2);
    for (let i = 0; i < 34; i++) hiss(t + Math.random() ** 1.6 * 1.3, .03 + Math.random() * .05, 'bandpass', 900 + Math.random() * 2200, 1500, 700, 1.4, .05 + Math.random() * .09, .15);
  }
  // Recorded sounds: loaded with the page, unpacked at the first tap. The same sound never plays twice at once.
  const clips = {}; for (const name of [C.snow, C.ring, C.hat, ...C.cards.map((c) => c.sound)]) if (name) clips[name] = { data: fetch(name).then((r) => (r.ok ? r.arrayBuffer() : null)).catch(() => null) };
  function unpack(clip) {
    clip.sound = clip.data.then((data) => data && new Promise((done) => { audio.decodeAudioData(data, done, () => done(null)); }));
  }
  async function play(name, loud) {
    const clip = clips[name], sound = clip && audio && await clip.sound; if (!sound) return;
    if (clip.voice) clip.voice.stop();
    const g = audio.createGain(), s = clip.voice = audio.createBufferSource(); g.gain.value = loud; s.buffer = sound; s.connect(g).connect(master); s.start();
  }
  cards.forEach((card, i) => card.thing.addEventListener('click', () => { unlockSound(); play(C.cards[i].sound, .5); }));
  document.querySelector('.hat').addEventListener('click', () => { unlockSound(); play(C.hat, .5); });
  addEventListener('click', unlockSound);   // any first tap prepares the sound, so the bells can ring when the end is reached
  $('sound').addEventListener('click', () => {
    unlockSound(); muted = !muted; if (audio) master.gain.setTargetAtTime(muted ? 0 : LOUD, audio.currentTime, .05); song.muted = muted;
    $('sound').textContent = muted ? 'Ton an' : 'Ton aus';
  });

  /* ---------- tree ---------- */
  const treeCanvas = $('dots'), tree = createTree(treeCanvas, calm); let treeAngle = 0;
  treeCanvas.addEventListener('click', (e) => {
    const b = treeCanvas.getBoundingClientRect(); unlockSound(); if (!calm) tree.burst(e.clientX - b.left, e.clientY - b.top);
    if (audio) hiss(audio.currentTime + .01, .7, 'bandpass', 500, 1700, 600, .7, .1, .2);
  });

  /* ---------- one loop for everything ---------- */
  let pace = .016, owed = 0, skip = false, y = scrollY, speed = 0, last = performance.now(), begun = 0;
  function frame(now) {
    const dt = Math.min(.05, (now - last) / 1000), time = now / 1000; last = now;
    const before = y; y += (scrollY - y) * (1 - Math.exp(-9 * dt)); if (dt) speed += ((y - before) / dt - speed) * (1 - Math.exp(-8 * dt));
    if (!calm) turn += (.05 + speed * .00085) * dt;

    if (y < hero.offsetHeight) {
      drawFlake(y, calm ? 0 : time);
      const age = begun ? (now - begun) / 1000 : 9, gone = clamp(y / (hero.offsetHeight * .8));
      field.draw(calm ? 1 : clamp((age - 2.2) / 3.4) * (1 - gone * .9));
      if (!calm) stretchHeadline(clamp((age - 1.4) / 3), gone);
    }
    if (Snow) {
      if (begun && !gust.done) {
        gust.clock = (now - begun) / 1000; gust.t = clamp(gust.clock / gust.span); Snow.draw(gust);
        if (gust.clock > gust.span + 1.9) { gust.done = true; gust.canvas.remove(); }
      }
      for (const c of cards) stepCard(c, now, dt);
      sweep(door, now);
    }
    if (!calm) for (const item of loose) stepLoose(item, now, dt);
    const tb = $('tree').getBoundingClientRect();
    if (tb.top < innerHeight && tb.bottom > 0) {
      if (!calm) treeAngle += (.42 + clamp(speed * .0011, -3, 3)) * dt;
      const run = (innerHeight * .75 - tb.top) / (tb.height - innerHeight * .55);
      // On a slow device the tree is drawn on every second frame, so that scrolling stays smooth.
      pace += (dt - pace) * .05; owed += dt; skip = pace > .021 && !skip;
      if (!skip) { tree.draw(calm ? 1 : clamp(run), treeAngle, Math.min(.05, owed)); owed = 0; }
      if (!calm) digits.forEach((d, i) => { d.style.fontStretch = digitFit[i] + (NARROW - digitFit[i]) * (1 - ease(clamp(run * 1.5 - i * .3))) + '%'; });
    }
    const nb = note.getBoundingClientRect();
    if (nb.top < innerHeight * 1.05) ending.draw(calm ? 1 : clamp((innerHeight - nb.top) / (innerHeight * .62)));
    if ($('note').getBoundingClientRect().top < innerHeight * .78) writeNote();
    if (!calm) drawPowder(dt, time, speed);
    requestAnimationFrame(frame);
  }

  /* ---------- printed layer ---------- */
  const TILE = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--tile'));
  // Top right corner of the opening. Its left edge breaks up into the letters of "mon bébé".
  const field = createDye($('field'), '#0a3d3a', TILE, (cols, rows) => {
    const solid = Math.round(cols * (innerWidth < 800 ? .60 : .42)), end = Math.floor((headlineTop() - headlineGap()) / fieldCell());
    return (c, r) => (r >= end || c >= solid + 8 || (c >= solid && !bit(r, c - solid)) ? -1 : Math.min(1, (c / (solid + 8)) * .5 + (r / end) * .2 + speckle(c, r) * .3));
  });
  const fieldCell = () => innerWidth / (innerWidth < 800 ? 26 : 60);
  const ending = createDye($('last'), '#6a161c', TILE, () => (c, r) => (r < 8 ? (bit(c, 7 - r) ? .35 + (7 - r) / 7 * .4 + speckle(c, r) * .25 : -1) : Math.max(0, .3 - r * .02) + speckle(c, r) * .25));
  let lineWide = WIDE, lineFit = [], digitFit = [], noteLines = [], noted = false;
  function stretchHeadline(arrive, gone) {
    // The lines open to their full width, then trade widths while they scroll away.
    lines.forEach((l, i) => {
      const rest = lineFit[i], other = i % 2 ? lineWide : NARROW, now = NARROW + (rest - NARROW) * (1 - (1 - arrive) ** 4);
      l.style.fontStretch = now + (other - now) * gone + '%';
    });
  }
  function fitType() {
    const phone = innerWidth < 800, h1 = hero.querySelector('h1'), space = h1.clientWidth;
    if (phone) lineFit = lines.map((l) => fitLine([l], space));
    else { const a = fitLine(lines.slice(0, 2), space - parseFloat(getComputedStyle(h1).columnGap) - 2); lineFit = [a, a, fitLine([lines[2]], innerWidth < 1100 ? space : space - $('tag').offsetWidth - 50)]; }
    // Side by side, "christmas" may only take the room that "merry" gives up.
    lines[0].style.fontStretch = NARROW + '%'; lineWide = phone ? WIDE : fitLine([lines[1]], space - lines[0].offsetWidth - parseFloat(getComputedStyle(h1).columnGap) - 2);
    lines.slice(0, 2).forEach((l, i) => { l.style.fontStretch = lineFit[i] + '%'; });
    // Long names are set narrower, so they never run into the bow.
    const names = [$('to'), $('from')], list = $('to').parentElement, room = list.clientWidth - Math.max(...[...list.querySelectorAll('dt')].map((d) => d.offsetWidth)) - parseFloat(getComputedStyle(list).columnGap);
    const nameWidth = Math.min(110, ...names.map((n) => fitLine([n], room))); for (const n of names) n.style.fontStretch = nameWidth + '%';
    digitFit = digits.map((d) => fitLine([d], phone || innerHeight > innerWidth ? $('date').clientWidth - parseFloat(getComputedStyle($('date')).paddingLeft) * 2 : $('date').clientWidth * .48));
    const count = Math.max(1, Math.round(C.note.length / (phone ? 13.5 : 17)));
    $('note').textContent = ''; noteLines = breakLines(C.note, count).map((t, i) => { const s = document.createElement('span'); s.textContent = t + ' ';
      // The heart is drawn, because phones like to turn the character into a coloured emoji.
      s.innerHTML = s.innerHTML.replace('♥', '<svg class="heart" viewBox="0 0 20 18" role="img" aria-label="Herz"><path d="M10 18C4.6 13.4 0 9.9 0 5.4 0 2.3 2.3 0 5.2 0 7.200 0 9 1.100 10 3 11 1.100 12.800 0 14.800 0 17.700 0 20 2.300 20 5.400 20 9.900 15.400 13.400 10 18Z"/></svg>'); s.style.setProperty('--after', i * .16 + 's'); $('note').append(s); return s; });
    // The longest line fills the width; the others keep their natural length.
    $('note').style.fontSize = ''; const longest = Math.max(...noteLines.map((s) => s.offsetWidth)), size = parseFloat(getComputedStyle($('note')).fontSize);
    $('note').style.fontSize = Math.min(size * $('note').clientWidth / longest, innerHeight * (phone ? .25 : .21)) + 'px';
  }
  function writeNote() {
    if (noted) return; noted = true;
    note.classList.add('written');
  }
  function layout() {
    fitType(); fitSecret();
    field.resize(snowImage, 0, 0, fieldCell(), true);
    ending.resize(snowImage, 0, note.offsetTop, innerWidth / (innerWidth < 800 ? 24 : 56), false);
    sizeFlake(); sizePowder(); tree.resize(snowImage, flake, shadow, TILE, balls, gifts); if (Snow) { if (!begun) { setGust(); Snow.draw(gust); } cards.forEach(measure); measureDoor(); }
  }
  // The page stays under its snow until it is touched. Sound has to be unlocked within the touch itself.
  const root = document.documentElement; root.classList.add('covered');
  const firstTouch = new Promise((go) => { const touches = ['touchend', 'click', 'keydown'], on = () => { touches.forEach((t) => removeEventListener(t, on)); unlockSound(); go(); }; touches.forEach((t) => addEventListener(t, on)); });
  const load = (img, src) => new Promise((done) => { img.onload = img.onerror = done; img.src = src; });
  const snowImage = new Image(), balls = [new Image(), new Image()], gifts = new Image();
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  Promise.race([Promise.all([load(snowImage, 'img/snow.webp'), load(flake, 'img/flake.webp'), load(balls[0], 'img/kugel-chrom.webp'), load(balls[1], 'img/kugel-rot.webp'), load(gifts, 'img/geschenke.webp'), ...['800 64px Anybody', '800 64px "Anybody Narrow"', '800 64px "Anybody Wide"', '500 16px "Martian Mono"', '500 64px "Playfair Display"'].map((f) => document.fonts.load(f, 'antippen 123')), ...cards.map((c) => c.thing.complete || new Promise((r) => { c.thing.onload = c.thing.onerror = r; }))]), wait(5000)]).then(async () => {
    while (!innerWidth || !innerHeight) await wait(100);   // opened in a hidden window: there is nothing to measure yet
    if (Snow) Snow.setSnow(snowImage); else cards.forEach((c) => { c.el.classList.add('opened'); c.paper.inert = false; c.button.remove(); });
    makeShadow(); layout();
    document.documentElement.classList.add('ready'); document.documentElement.classList.toggle('moving', !calm); document.documentElement.classList.toggle('pressed', !!Snow);
    if (!Snow || calm) { gust.done = true; gust.canvas.remove(); root.classList.remove('covered'); }
    // iPhone toolbars change the height while scrolling, so only a new width counts as a resize.
    let width = innerWidth; addEventListener('resize', () => { if (innerWidth && innerWidth !== width) { width = innerWidth; layout(); } });
    if (!gust.done) {
      await firstTouch; root.classList.remove('covered'); begun = performance.now();
      // Should the browser hold the sound back, it is left out rather than played too late.
      audio?.resume().then(() => { if (performance.now() - begun < 800) play(C.snow, .42); });
    }
    requestAnimationFrame((n) => { last = n; frame(n); });
  });
  if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
})();
