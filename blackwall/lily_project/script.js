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
  for (const c of columns) {
    const appear = ease((t - c.delay) / 1.5);
    if (!appear) continue;
    const head = (c.offset + t * c.speed) % (H + c.length);
    const g = ctx.createLinearGradient(0, head - c.length, 0, head);
    g.addColorStop(0, col(25, 0));
    g.addColorStop(1, col(50, 0.5 * appear));
    ctx.fillStyle = g;
    ctx.fillRect(c.x, head - c.length, 8, c.length);

    // flickering data blocks
    ctx.fillStyle = col(60, rand(0.05, 0.3) * appear);
    ctx.fillRect(c.x, Math.floor(rand(0, H) / 18) * 18, 8, rand(2, 12));
  }
}

// Colour theme: green first, red after a breach
let breached = false;
let mix = 0, bloom = 0, last = performance.now();
const col = (light, alpha = 1) => {
  const k = light / 50;
  const channel = (g, r) => Math.min(255, Math.round((g + (r - g) * mix) * k));
  return `rgba(${channel(0, 255)},${channel(255, 20)},${channel(60, 45)},${alpha})`;
};

function drawSmiley(t) {
  const r = Math.min(W, H) * 0.24;
  ctx.save();
  ctx.translate(W / 2, H * 0.43 + Math.sin(t) * 6);
  ctx.globalAlpha = ease((t - 1) / 2) * clamp(1 - mix * 1.5);
  ctx.strokeStyle = ctx.fillStyle = col(60);
  ctx.shadowColor = col(50);
  ctx.shadowBlur = 20;
  ctx.lineWidth = 6;
  ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.arc(0, r * 0.08, r * 0.55, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke();
  const blink = t % 4 > 3.85 ? 0.1 : 1;
  for (const x of [-0.35, 0.35]) {
    ctx.beginPath();
    ctx.ellipse(x * r, -r * 0.25, r * 0.08, r * 0.14 * blink, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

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
function drawBloom(t) {
  // fade to black behind the bouquet (lower this to keep more of the red wall)
  ctx.fillStyle = `rgba(0,0,0,${0.92 * mix})`;
  ctx.fillRect(0, 0, W, H);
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
  if (mix < 0.67) drawSmiley(t);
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
