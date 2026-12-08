const canvas = document.getElementById('c');
const ctx = canvas.getContext('2d');

// ===== Tweak these =====

// =======================

let W, H, columns = [], sparks = [], start = performance.now();

const clamp = v => Math.max(0, Math.min(1, v));
const ease = v => 1 - Math.pow(1 - clamp(v), 3);
const rand = (a, b) => a + Math.random() * (b - a);

function resize() {
  const dpr = window.devicePixelRatio || 1;
  W = innerWidth; H = innerHeight;
  canvas.width = W * dpr; canvas.height = H * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  columns = Array.from({ length: Math.ceil(W / 14) }, (_, i) => ({
    x: i * 14, speed: rand(40, 220), offset: rand(0, H),
    length: rand(60, 300), delay: rand(0, 1.5)
  }));
  sparks = Array.from({ length: 90 }, () => ({
    a: rand(0, Math.PI * 2), r: rand(40, 380), s: rand(0.05, 0.3), size: rand(1, 4)
  }));
}

// The wall: falling data streaks that build up from nothing
function drawWall(t) {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  if (mix) columns.forEach((c, n) => {
    const head = (c.offset * 2.7 + t * c.speed * 1.4) % (H + 220);
    for (let k = 0; k < 220; k += 8) {
      ctx.fillStyle = `rgba(255,${k ? 20 : 110},${k ? 45 : 130},${mix * (1 - k / 220) * (n % 2 ? 0.45 : 0.75)})`;
      ctx.fillRect(c.x + 7, head - k, 2.4, 2.4);
    }
  });
  columns.forEach((c, n) => {
    const appear = ease((t - c.delay) / 1.5);
    if (!appear) return;
    const depth = 0.35 + (n * 7 % 10) / 15;   // near and far streams
    const head = (c.offset + t * c.speed * depth) % (H + c.length);
    for (let k = 0; k < c.length; k += 9) {
      const fade = 1 - k / c.length;
      const size = (k < 9 ? 3.5 : 2.4) * depth * (0.5 + fade * 0.5);
      const flicker = 0.7 + 0.3 * Math.sin(t * 5 + n + k);
      ctx.fillStyle = col(k < 9 ? 75 : 50, fade * fade * depth * flicker * appear);
      ctx.fillRect(c.x + Math.sin(k * 0.04 + n) * 2, head - k, size, size);
    }
  });
  ctx.restore();
}

// Colour theme: green first, red after a breach
let breached = false;
let mix = 0, bloom = 0, last = performance.now();
const col = (light, alpha = 1) => {
  const k = light / 50;
  const channel = (g, r) => Math.min(255, Math.round((g + (r - g) * mix) * k));
  return `rgba(${channel(0, 255)},${channel(110, 20)},${channel(255, 45)},${alpha})`;
};

// ===== Withered lily: drooping stem, hanging petals, dull colours =====
const wilted = [];
function wiltShape(x, y, degrees, length, width, count, light, curl) {
  const a = degrees * Math.PI / 180;
  for (let k = 0; k < count; k++) {
    const u = Math.random();
    const side = k % 3 ? rand(-1, 1) : (k % 2 ? 1 : -1);
    const w = side * width * Math.sin(Math.PI * u) * (1 - u * 0.5); // shrivelled tip
    wilted.push({ x: x + Math.cos(a) * u * length - Math.sin(a) * w + curl * u * u,
                  y: y + Math.sin(a) * u * length + Math.cos(a) * w,
                  light: light + rand(-8, 10), phase: rand(0, 6.3) });
  }
}
// bent stem, ending in a hanging head at (85, -300)
for (let k = 0; k < 1000; k++) {
  const u = Math.random(), v = 1 - u;
  const bx = 2 * v * u * 0 + u * u * 85, by = v * v * 0 + 2 * v * u * -245 + u * u * -300;
  const cx = 3 * v * u * u * 5, cy = -u * v * 180;
  wilted.push({ x: bx - cx + rand(-3, 3), y: by + cy + rand(-3, 3), light: rand(30, 48), phase: rand(0, 6.3) });
}
[[55, 125, 24, 18], [75, 150, 22, 6], [95, 140, 22, -10], [118, 115, 20, -22], [40, 95, 18, 20]]
  .forEach(([deg, length, width, curl]) => wiltShape(85, -300, deg, length, width, 380, 50, curl));
[[150, 95, 17, -110], [25, 90, 16, -150], [130, 65, 13, -210]]
  .forEach(([deg, length, width, y]) => wiltShape(4, y, deg, length, width, 300, 34, 12));


// Transparent red lilies: six curved, pointed petals plus stamens
function drawLily(x, y, r, spin, alpha, open = 1) {
  if (r <= 0) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(spin);
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = `rgba(255,70,90,${alpha})`;
  ctx.fillStyle = `rgba(220,0,40,${alpha * 0.35})`;
  for (let i = 0; i < 6; i++) {
    const angle = (i - 2.5) * (0.12 + (Math.PI / 3 - 0.12) * open);
    ctx.save();
    ctx.rotate(angle);
    const len = r * (i % 2 ? 1 : 0.85);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.bezierCurveTo(len * 0.35, -len * 0.3, len * 0.2, -len * 0.75, len * 0.12, -len);
    ctx.bezierCurveTo(-len * 0.12, -len * 0.75, -len * 0.3, -len * 0.35, 0, 0);
    ctx.fill(); ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(r * 0.3, -r * 0.2, r * 0.5, -r * 0.45);
    ctx.stroke();
    ctx.strokeRect(r * 0.5 - 2, -r * 0.45 - 2, 4, 4);
    ctx.restore();
  }
  ctx.restore();
}

// Point on a curved branch, u from 0 (base) to 1 (tip)
function along(p, u) {
  const v = 1 - u;
  return [0, 1].map(i => v*v*p[0][i] + 2*v*u*p[1][i] + u*u*p[2][i]);
}

// Draws the branch only as far as it has grown
function drawBranch(p, grown, width) {
  if (grown <= 0) return;
  for (let i = 0; i < 40 * grown; i++) {
    const a = along(p, i / 40), b = along(p, Math.min((i + 1) / 40, grown));
    ctx.lineWidth = width * (1 - 0.6 * i / 40);
    ctx.beginPath(); ctx.moveTo(...a); ctx.lineTo(...b); ctx.stroke();
  }
}

function drawLeaf([x, y], size, angle) {
  if (size <= 0) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.quadraticCurveTo(size * 0.5, -size * 0.3, size, 0);
  ctx.quadraticCurveTo(size * 0.5, size * 0.2, 0, 0);
  ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(size * 0.85, 0); ctx.stroke();
  ctx.restore();
}

// Stem first, then side branches and leaves, finishing at the flower's centre
function drawPlant(grow) {
  const s = Math.min(W, H), cx = W / 2, cy = H * 0.38;
  const stem = [[cx, H], [cx - s * 0.18, (H + cy) / 2], [cx, cy]];
  ctx.save();
  ctx.strokeStyle = '#d10028';
  ctx.fillStyle = 'rgba(150,0,30,0.5)';
  ctx.shadowColor = '#ff0033';
  ctx.shadowBlur = 14;
  ctx.lineCap = 'round';
  drawBranch(stem, grow, 9);
  [[0.25, -1], [0.45, 1], [0.65, -1]].forEach(([at, side]) => {
    const g = clamp((grow - at) / 0.3);
    const base = along(stem, at);
    const tip = [base[0] + side * s * 0.2, base[1] - s * 0.14];
    const twig = [base, [base[0] + side * s * 0.12, base[1] - s * 0.02], tip];
    drawBranch(twig, g, 5);
    drawLeaf(along(twig, 0.5), s * 0.12 * clamp(g * 2 - 1), side > 0 ? 0.2 : Math.PI - 0.2);
    // small bud at the end of each side branch
    const bud = clamp((g - 0.8) * 5);
    if (bud) drawLily(...tip, s * 0.06 * bud, side * 0.5, 0.8, 0.15);
  });
  ctx.restore();
}

// One large lily on top of the plant
// ===== Particle flower (flat, with layered glow) =====
const THEME = 'red'; // change to 'blue' for a blue and violet flower
const HUES = THEME === 'blue'
  ? { petal: 232, heart: 280, leaf: 205 }
  : { petal: 350, heart: 325, leaf: 5 };

// All coordinates are in "flower units": screen bottom at y = 0, up is negative
const HEAD = -400; // height of the flower head
const dots = [];
function addDot(x, y, order, hue, light, size = 1.6) {
  dots.push({ x, y, order, size, hue, light, phase: rand(0, 6.3), colour: `hsl(${hue},100%,${light}%)` });
}

// pointed shape filled with dots, used for petals and leaves
const headShapes = [];
function addShape(x, y, angle, length, width, count, order, hue, light) {
  if (y === HEAD) headShapes.push({ angle, length, width });
  for (let i = 0; i < count; i++) {
    const u = Math.random();
    const edge = i % 4 === 0, spine = i % 9 === 0;
    const side = spine ? 0 : edge ? (i % 8 ? 1 : -1) : rand(-1, 1);
    const w = side * width * Math.sin(Math.PI * Math.pow(u, 0.8));
    addDot(x + Math.cos(angle) * u * length - Math.sin(angle) * w,
           y + Math.sin(angle) * u * length + Math.cos(angle) * w,
           order + u * 0.1, hue, edge || spine ? light + 20 : light + rand(-12, 8));
  }
}

// stem (appears first)
for (let i = 0; i < 1100; i++) {
  const u = Math.random();
  addDot(Math.sin(u * Math.PI * 2) * 12 * (1 - u * 0.3) + rand(-4, 4), u * HEAD, u * 0.35, HUES.leaf, rand(40, 65));
}
// four leaves
[[-2.75, 100, 95, 40], [-0.4, 100, 130, 40], [-2.3, 75, 220, 28], [-0.85, 80, 255, 28]]
  .forEach(([angle, length, height, width]) =>
    addShape(5, -height, angle, length, width * 0.7, 500, height / 1100 + 0.05, HUES.leaf, 50));
// petals: outer, middle, then inner (degrees, length, width)
[[[232, 308, 255, 285, 270], 160, 30, HUES.petal, 38, 0.36],
 [[180, 0, -22, 202, -42, 222, -68, 248], 130, 28, HUES.petal, 45, 0.4],
 [[190, -10, 215, -35, 240, -60, 270], 108, 27, HUES.petal, 55, 0.52],
 [[225, 248, 270, 292, 315], 105, 22, HUES.heart, 65, 0.65]]
  .forEach(([angles, length, width, hue, light, order]) =>
    angles.forEach(a => addShape(0, HEAD, a * Math.PI / 180, length, width, 480, order, hue, light)));
// golden centre
for (let i = 0; i < 150; i++) addDot(rand(-22, 22), HEAD + rand(-85, -30), 0.85, 45, 70, 2);

// ambience: rising embers and drifting petals across the whole screen
const embers = Array.from({ length: 220 }, (_, i) => ({
  x: Math.random(), y: Math.random(), speed: rand(0.01, 0.05), size: rand(1, 3), petal: i % 12 === 0
}));

function drawBloom(t) {
  ctx.fillStyle = `rgba(0,0,0,${0.45 * mix})`; // higher = dimmer wall
  ctx.fillRect(0, 0, W, H);
  if (!mix) return;

  const u = Math.min(W / 420, H / 670);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';

  // soft glow behind the flower head
  const glow = ctx.createRadialGradient(W / 2, H + HEAD * u, 0, W / 2, H + HEAD * u, 330 * u);
  glow.addColorStop(0, `hsla(${HUES.heart},100%,45%,${0.28 * mix})`);
  glow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, H);

  embers.forEach((e, i) => {
    const y = (((e.y - t * e.speed) % 1) + 1) % 1 * H;
    const x = e.x * W + Math.sin(t * 0.7 + i) * 20;
    ctx.fillStyle = `hsla(${i % 3 ? HUES.petal : HUES.heart},100%,70%,${mix * (0.45 + 0.35 * Math.sin(t * 2 + i))})`;
    if (!e.petal) return ctx.fillRect(x, y, e.size, e.size);
    ctx.beginPath();
    ctx.ellipse(x, y, e.size * 4, e.size * 1.5, t * 0.6 + i, 0, Math.PI * 2);
    ctx.fill();
  });

  ctx.translate(W / 2, H);
  ctx.scale(u, u);
  ctx.globalCompositeOperation = 'lighter';

  // large glowing rings behind the flower, with light radiating outward
  const halo = ease((bloom - 0.75) / 0.25);
  const cy = HEAD - 40;
  const light = ctx.createRadialGradient(0, cy, 40, 0, cy, 280);
  light.addColorStop(0, `hsla(${HUES.heart},100%,60%,${0.14 * halo})`);
  light.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = light;
  ctx.fillRect(-280, cy - 280, 560, 560);

  ctx.shadowColor = `hsl(${HUES.petal},100%,60%)`;
  ctx.shadowBlur = 7;
  ctx.lineWidth = 1.5;
  ctx.setLineDash([3, 3]);
  [[0, 0, 200], [-55, 25, 135], [55, 25, 135], [0, -45, 135]].forEach(([x, y, r], i) => {
    const from = -Math.PI / 2 + t * 0.05 * (i % 2 ? 1 : -1);
    ctx.strokeStyle = `hsla(${HUES.heart},100%,70%,${0.4 * halo})`;
    ctx.beginPath();
    ctx.arc(x, cy + y, r, from, from + Math.PI * 2 * halo);
    ctx.stroke();
  });
  ctx.setLineDash([]);
  ctx.shadowBlur = 0;

  // pulses of light travelling outward
  for (let k = 0; k < 3; k++) {
    const p = (t * 0.25 + k / 3) % 1;
    ctx.strokeStyle = `hsla(${HUES.petal},100%,70%,${halo * (1 - p) * 0.22})`;
    ctx.beginPath(); ctx.arc(0, cy, 200 + p * 90, 0, Math.PI * 2); ctx.stroke();
  }
  ctx.fillStyle = '#ffe9ee';
  for (let i = 0; i < 120; i++) {
    ctx.globalAlpha = halo * (0.35 + 0.35 * Math.sin(t * 2 + i));
    const r = 195 * Math.sqrt((i + 0.5) / 120), a = i * 2.4 + t * 0.03;
    ctx.fillRect(Math.cos(a) * r, HEAD - 40 + Math.sin(a) * r, 1.8, 1.8);
  }

  ctx.restore();
}

// ===== One flower that revives: each living dot starts on the withered plant =====
const WILT_SIZE = 1.3; // size of the withered flower
let pairs;
function pairDots() {
  // match stem to stem, leaves to leaves, head to head
  const parts = [
    [dots.slice(0, 1100), wilted.slice(0, 1000), 'y'],
    [dots.slice(1100, 3100), wilted.slice(2900), 'x'],
    [dots.slice(3100), wilted.slice(1000, 2900), 'x']
  ];
  return parts.flatMap(([alive, dead, axis]) => {
    alive.sort((m, n) => m[axis] - n[axis]);
    dead.sort((m, n) => m[axis] - n[axis]);
    return alive.map((d, i) => [d, dead[Math.floor(i * dead.length / alive.length)]]);
  });
}

function drawFlower(t) {
  pairs = pairs || pairDots();
  const u = Math.min(W / 430, H / 670);
  const appear = ease((t - 0.5) / 2);
  const lerp = (a, b, k) => a + (b - a) * k;
  ctx.save();
  ctx.translate(W / 2, H);
  ctx.scale(u, u);
  ctx.globalCompositeOperation = 'lighter';

  // dark petal silhouettes hide the rings behind the flower head
  const solidness = clamp((bloom - 0.75) / 0.25);
  if (solidness) {
    ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = '#0c0003';
    ctx.globalAlpha = 0.9 * solidness;
    for (const p of headShapes) {
      ctx.save();
      ctx.translate(Math.sin(t + HEAD * 0.008) * HEAD * -0.012, HEAD);
      ctx.rotate(p.angle);
      ctx.beginPath();
      for (let i = 0; i <= 40; i++) {
        const v = i <= 20 ? i / 20 : (40 - i) / 20;
        const side = i <= 20 ? 1 : -1;
        ctx.lineTo(v * p.length, side * p.width * Math.sin(Math.PI * Math.pow(v, 0.8)));
      }
      ctx.fill();
      ctx.restore();
    }
    ctx.globalCompositeOperation = 'lighter';
  }

  for (const [d, w] of pairs) {
    // revival travels from the stem up to the petals
    let k = clamp((bloom - d.order * 0.4) / 0.6);
    k = k * k * (3 - 2 * k);
    const fromX = w.x * WILT_SIZE - 40, fromY = w.y * WILT_SIZE;
    const sway = Math.sin(t * lerp(0.6, 1, k) + d.y * 0.008) * d.y * -0.012;
    const hue = lerp(212, d.hue < 180 ? d.hue + 360 : d.hue, k);
    ctx.globalAlpha = appear * (0.65 + 0.25 * Math.sin(t * 2 + d.phase));
    ctx.fillStyle = `hsl(${hue},${lerp(45, 100, k)}%,${lerp(w.light, d.light, k)}%)`;
    ctx.fillRect(lerp(fromX, d.x, k) + sway, lerp(fromY, d.y, k), d.size * lerp(1.15, 1, k), d.size * lerp(1.15, 1, k));
  }

  // petals fall only while withered
  ctx.fillStyle = 'hsl(212,50%,55%)';
  for (let i = 0; i < 7; i++) {
    const fall = (t * 0.06 + i / 7) % 1;
    ctx.globalAlpha = appear * (1 - fall) * 0.8 * clamp(1 - bloom * 4);
    ctx.beginPath();
    ctx.ellipse(70 + Math.sin(t + i * 2) * 45 + (i - 3) * 15, -300 + fall * 300, 9, 4, t + i, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

// Random horizontal slices shift sideways
function glitch(t) {
  const strong = !breached && Math.random() < 0.03;
  if (!strong) return;
  for (let i = 0; i < 4; i++) {
    const y = rand(0, H - 30), h = rand(3, 28), dx = rand(-35, 35);
    const dpr = canvas.width / W;
    ctx.drawImage(canvas, 0, y * dpr, canvas.width, h * dpr, dx, y, W, h);
  }
}

function frame(now) {
  const t = (now - start) / 1000;
  const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
  last = now;
  mix = clamp(mix + (breached ? dt : -dt) / 2);          // 2s colour fade
  bloom = clamp(bloom + (breached ? dt / 8 : -dt / 2));   // 8s growth and bloom
  ctx.fillStyle = '#010302';
  ctx.fillRect(0, 0, W, H);
  drawWall(t);
  drawBloom(t);
  drawFlower(t);
  glitch(t);

  // scanlines
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  for (let y = 0; y < H; y += 4) ctx.fillRect(0, y, W, 1);

  requestAnimationFrame(frame);
}

addEventListener('resize', resize);
const button = document.getElementById('hack');
function toggle() {
  breached = !breached;
  document.getElementById('label').textContent = breached ? 'Jack Out' : 'Jack In';
}
button.addEventListener('click', toggle);
addEventListener('keydown', e => { if (e.key.toLowerCase() === 'f' && !e.repeat) toggle(); });
resize();
requestAnimationFrame(frame);