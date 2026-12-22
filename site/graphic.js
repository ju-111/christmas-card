// The flat, printed half of the page: dye on snow, the "mon bébé" pattern and type stretched to an exact width.

// "mon bébé" has 8 letters, and a computer stores each letter as 8 bits. Together that is a square of 8 by 8 cells.
// Every broken colour edge on the page is made of this pattern.
const LETTERS = [...'mon bébé'].map((c) => c.charCodeAt(0));
const bit = (letter, place) => LETTERS[((letter % 8) + 8) % 8] >> (7 - place) & 1;

function emblem() {
  let d = '';
  for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) if (bit(r, c)) d += `M${c} ${r}h1v1h-1z`;
  return `<svg class="emblem" viewBox="0 0 8 8" shape-rendering="crispEdges" aria-hidden="true"><path d="${d}"/></svg>`;
}

// A sheet of snow soaked in one colour. s is the pixel density; the offset lines it up with the snow of the page.
function dyeSheet(snow, color, W, H, s, offsetX, offsetY, tile) {
  const full = document.createElement('canvas'), x = full.getContext('2d'); full.width = W; full.height = H;
  for (let pass = 0; pass < 3; pass++) {                // the snow multiplied with itself brings out its relief
    if (pass) x.globalCompositeOperation = 'multiply';
    for (let ty = -(offsetY % tile); ty < H / s; ty += tile) for (let tx = -(offsetX % tile); tx < W / s; tx += tile) x.drawImage(snow, tx * s, ty * s, tile * s, tile * s);
  }
  x.globalCompositeOperation = 'multiply'; x.fillStyle = color; x.fillRect(0, 0, W, H);
  x.globalCompositeOperation = 'lighter'; x.globalAlpha = .16; x.fillRect(0, 0, W, H);
  return full;
}

// A field of colour sprayed onto the snow. It keeps the relief of the snow and spreads cell by cell.
// plan(cols, rows) returns a function (col, row) => moment between 0 and 1 at which the cell appears, or -1 for no cell.
function createDye(canvas, color, tile, plan) {
  const ctx = canvas.getContext('2d'); let W, H, cell, cells = [], paint, shown = -1;
  function resize(snow, offsetX, offsetY, cellSize, fromRight) {
    const s = Math.min(devicePixelRatio || 1, 2), w = canvas.clientWidth, h = canvas.clientHeight;
    W = canvas.width = Math.round(w * s); H = canvas.height = Math.round(h * s); cell = Math.round(cellSize * s);
    paint = ctx.createPattern(dyeSheet(snow, color, W, H, s, offsetX, offsetY, tile), 'no-repeat');
    const cols = Math.ceil(W / cell), rows = Math.ceil(H / cell), when = plan(cols, rows); cells = []; shown = -1;
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      const t = when(c, r); if (t >= 0) cells.push([fromRight ? W - (c + 1) * cell : c * cell, r * cell, t]);
    }
  }
  function draw(progress) {
    if (Math.abs(progress - shown) < .0015 && (progress !== 1 || shown === 1)) return;
    shown = progress; ctx.clearRect(0, 0, W, H); if (progress <= 0) return;
    ctx.fillStyle = paint; ctx.beginPath();
    for (const [x, y, t] of cells) {
      const q = Math.min(1, (progress * 1.25 - t) / .25); if (q <= 0) continue;
      const size = Math.round(cell * (1 - (1 - q) ** 3)), gap = (cell - size) >> 1; ctx.rect(x + gap, y + gap, size, size);
    }
    ctx.fill();
  }
  return { resize, draw };
}
const speckle = (c, r) => { const v = Math.sin(c * 127.1 + r * 311.7) * 43758.5453; return v - Math.floor(v); };

// Sets a line to exactly the given width by changing how wide its letters are drawn.
const NARROW = 50, WIDE = 150;
function fitLine(parts, target) {
  const width = (w) => { let sum = 0; for (const p of parts) { p.style.fontStretch = w + '%'; sum += p.offsetWidth; } return sum; };
  for (const p of parts) p.style.fontSize = '';
  let lo = NARROW, hi = WIDE; const least = width(lo);
  if (least > target) { for (const p of parts) p.style.fontSize = parseFloat(getComputedStyle(p).fontSize) * target / least + 'px'; return lo; }
  for (let i = 0; i < 9; i++) { const mid = (lo + hi) / 2; if (width(mid) > target) hi = mid; else lo = mid; }
  width(lo); return lo;
}
// Breaks a sentence into lines of similar length.
function breakLines(text, count) {
  const words = text.split(' '); let best = null, score = Infinity;
  (function go(from, lines) {
    if (lines.length === count - 1 || from === words.length) {
      const all = from < words.length ? [...lines, words.slice(from).join(' ')] : lines, m = all.reduce((s, l) => s + l.length ** 2, 0);
      if (m < score && from <= words.length) { score = m; best = all; } return;
    }
    for (let to = from + 1; to <= words.length; to++) go(to, [...lines, words.slice(from, to).join(' ')]);
  })(0, []);
  return best;
}
