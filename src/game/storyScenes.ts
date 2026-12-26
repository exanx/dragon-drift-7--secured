// Live animated 2D Canvas scenes matching Dragon Drift's soft, lineless, glowing layered art style.

export interface StorySlideSpec {
  id: string;
  chapter: string;
  title: string;
  body: string;
  durationMs: number;
}

export const STORY_SLIDES: ReadonlyArray<StorySlideSpec> = Object.freeze([
  {
    id: 'jade-throne',
    chapter: 'Chapter I',
    title: 'The Jade Throne',
    body: 'For a thousand years, the Emperor Dragon watched over the sky kingdom, keeping peace with the light of the sacred Dragon Pearl.',
    durationMs: 6800,
  },
  {
    id: 'eight-tribes',
    chapter: 'Chapter II',
    title: 'The Eight Tribes',
    body: 'Then eight dark dragon tribes rose in rebellion. Their armies swept across the heavens, stole the throne, and shattered the Pearl into drifting orbs of light.',
    durationMs: 7400,
  },
  {
    id: 'exile',
    chapter: 'Chapter III',
    title: 'The Exile',
    body: 'Cast down from his palace and stripped of his strength, the fallen Emperor now wanders the realms as the eight tribes hunt him through the clouds.',
    durationMs: 7200,
  },
  {
    id: 'return',
    chapter: 'Chapter IV',
    title: 'The Return',
    body: 'Gather the scattered orbs, grow strong once more, and outfly the rebel armies to win back the kingdom.',
    durationMs: 7000,
  },
]);

interface TribePalette {
  id: string;
  shade: string;
  core: string;
  belly: string;
  accent: string;
  horn: string;
  wing: boolean;
  halo?: boolean;
  bullHorns?: boolean;
  phoenixWing?: boolean;
}

// Mirrors the 8 jewel-toned Oni tribes defined in renderer.ts
const EIGHT_TRIBES: ReadonlyArray<TribePalette> = [
  { id: 'indigo', shade: '#1a1230', core: '#3b2b66', belly: '#6b5a9e', accent: '#ffc45a', horn: '#e9c46a', wing: false },
  { id: 'crimson', shade: '#260912', core: '#781c2e', belly: '#c44d47', accent: '#ff5a49', horn: '#e9c46a', wing: false, bullHorns: true },
  { id: 'teal', shade: '#0b1f26', core: '#164e58', belly: '#4d9496', accent: '#ff8a3d', horn: '#e9c46a', wing: true },
  { id: 'emerald', shade: '#091f18', core: '#144f3a', belly: '#4c9a78', accent: '#7affb2', horn: '#c9d89c', wing: false },
  { id: 'plum', shade: '#1f0e29', core: '#512363', belly: '#965ba8', accent: '#f29bff', horn: '#e8c9e0', wing: false, halo: true },
  { id: 'bronze', shade: '#21120a', core: '#663419', belly: '#b86c39', accent: '#ffb347', horn: '#f0c97a', wing: true },
  { id: 'cobalt', shade: '#09142b', core: '#18356b', belly: '#4d7dc4', accent: '#70d4ff', horn: '#c2dcff', wing: true },
  { id: 'rose', shade: '#18131a', core: '#3d2838', belly: '#8c4d64', accent: '#ff789c', horn: '#f2b8c6', wing: true, phoenixWing: true },
];

const ORB_COLORS = ['#ffd98a', '#ff9ebb', '#6ee7d8', '#c49aff', '#fff2be', '#70d4ff', '#ffaa66'];

function seeded(n: number): number {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}

interface SkyStar {
  x: number;
  y: number;
  r: number;
  twinkle: number;
  phase: number;
}

interface ShardSpec {
  angle: number;
  speed: number;
  size: number;
  color: string;
  phase: number;
}

const STARS: ReadonlyArray<SkyStar> = Array.from({ length: 48 }, (_, i) => ({
  x: seeded(i * 3 + 1),
  y: seeded(i * 3 + 2) * 0.68,
  r: 0.7 + seeded(i * 3 + 3) * 1.9,
  twinkle: 1.4 + seeded(i * 7 + 5) * 2.4,
  phase: seeded(i * 11 + 2) * Math.PI * 2,
}));

const PEARL_SHARDS: ReadonlyArray<ShardSpec> = Array.from({ length: 30 }, (_, i) => ({
  angle: (i / 30) * Math.PI * 2 + (seeded(i * 5 + 1) - 0.5) * 0.25,
  speed: 0.22 + seeded(i * 5 + 2) * 0.78,
  size: 2.6 + seeded(i * 5 + 3) * 5.2,
  color: ORB_COLORS[i % ORB_COLORS.length],
  phase: seeded(i * 5 + 4) * Math.PI * 2,
}));

function drawSoftGlow(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  innerColor: string,
  outerColor: string
): void {
  const g = ctx.createRadialGradient(x, y, 0, x, y, radius);
  g.addColorStop(0, innerColor);
  g.addColorStop(1, outerColor);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fill();
}

function drawLayeredMountains(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  offsetX: number,
  baseYRatio: number,
  amp: number,
  color: string,
  peaks: number,
  phaseSeed: number
): void {
  const baseY = h * baseYRatio;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(-20, h + 10);
  const steps = 48;
  for (let i = 0; i <= steps; i++) {
    const u = i / steps;
    const x = -20 + u * (w + 40);
    const px = u * peaks + offsetX;
    const ridge =
      Math.sin(px * Math.PI * 2 + phaseSeed) * 0.5 +
      Math.sin(px * Math.PI * 4.2 + phaseSeed * 1.7) * 0.28 +
      Math.sin(px * Math.PI * 7.5 + phaseSeed * 0.6) * 0.14;
    const y = baseY - (ridge * 0.5 + 0.5) * amp;
    ctx.lineTo(x, y);
  }
  ctx.lineTo(w + 20, h + 10);
  ctx.closePath();
  ctx.fill();
}

function drawMistBank(
  ctx: CanvasRenderingContext2D,
  w: number,
  y: number,
  radius: number,
  drift: number,
  color: string,
  alpha: number
): void {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = color;
  const count = 8;
  const span = w + radius * 4;
  for (let i = 0; i < count; i++) {
    const raw = (i / count) * span + drift;
    const cx = (((raw % span) + span) % span) - radius * 2;
    const cy = y + Math.sin(i * 1.9 + drift * 0.004) * radius * 0.24;
    const rx = radius * (1.2 + seeded(i * 13 + 7) * 0.8);
    const ry = radius * (0.34 + seeded(i * 17 + 3) * 0.18);
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawPagoda(
  ctx: CanvasRenderingContext2D,
  cx: number,
  baseY: number,
  scale: number,
  bodyColor: string,
  windowGlow: number
): void {
  ctx.save();
  ctx.translate(cx, baseY);
  ctx.scale(scale, scale);

  // Floating jade rock pedestal
  ctx.fillStyle = bodyColor;
  ctx.beginPath();
  ctx.moveTo(-78, 8);
  ctx.quadraticCurveTo(-52, 54, -8, 66);
  ctx.quadraticCurveTo(46, 56, 78, 8);
  ctx.closePath();
  ctx.fill();

  const tiers = [
    { y: 0, width: 64, height: 26, roof: 92 },
    { y: -26, width: 48, height: 22, roof: 72 },
    { y: -48, width: 34, height: 20, roof: 54 },
  ];

  for (const tier of tiers) {
    // Tier walls
    ctx.fillStyle = bodyColor;
    ctx.fillRect(-tier.width / 2, tier.y - tier.height, tier.width, tier.height + 2);

    // Curved upturned eaves
    const hw = tier.roof / 2;
    const ry = tier.y - tier.height;
    ctx.beginPath();
    ctx.moveTo(-hw - 6, ry + 5);
    ctx.quadraticCurveTo(-tier.width * 0.55, ry - 4, -tier.width * 0.42, ry - 9);
    ctx.lineTo(tier.width * 0.42, ry - 9);
    ctx.quadraticCurveTo(tier.width * 0.55, ry - 4, hw + 6, ry + 5);
    ctx.quadraticCurveTo(0, ry + 1, -hw - 6, ry + 5);
    ctx.closePath();
    ctx.fill();

    // Warm sanctuary windows
    if (windowGlow > 0.02) {
      ctx.save();
      ctx.fillStyle = `rgba(255, 222, 138, ${0.78 * windowGlow})`;
      const winCount = tier.width > 55 ? 3 : tier.width > 40 ? 2 : 1;
      for (let i = 0; i < winCount; i++) {
        const wx = winCount === 1 ? 0 : (i - (winCount - 1) / 2) * 14;
        ctx.beginPath();
        ctx.roundRect(wx - 3.2, ry + 5, 6.4, tier.height - 9, 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  // Spire finial
  ctx.fillStyle = bodyColor;
  ctx.beginPath();
  ctx.moveTo(-4, -77);
  ctx.lineTo(0, -106);
  ctx.lineTo(4, -77);
  ctx.closePath();
  ctx.fill();

  if (windowGlow > 0.05) {
    drawSoftGlow(ctx, 0, -108, 12, `rgba(255, 232, 160, ${0.75 * windowGlow})`, 'rgba(255, 210, 100, 0)');
  }

  ctx.restore();
}

function drawDragonPearl(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  pulse: number,
  crackAmount = 0
): void {
  drawSoftGlow(
    ctx,
    x,
    y,
    r * (3.6 + pulse * 0.45),
    `rgba(255, 234, 168, ${0.48 + pulse * 0.16})`,
    'rgba(255, 198, 92, 0)'
  );
  drawSoftGlow(
    ctx,
    x,
    y,
    r * 1.9,
    'rgba(255, 250, 224, 0.72)',
    'rgba(255, 220, 128, 0)'
  );

  // Outer orb body
  const g = ctx.createRadialGradient(x - r * 0.3, y - r * 0.3, r * 0.1, x, y, r);
  g.addColorStop(0, '#fffdf4');
  g.addColorStop(0.52, '#ffe49e');
  g.addColorStop(1, '#e89d42');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();

  // Inner dragon-swirl crescent
  ctx.save();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.65)';
  ctx.lineWidth = Math.max(1.2, r * 0.1);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(x, y, r * 0.62, pulse * 1.8, pulse * 1.8 + Math.PI * 1.2);
  ctx.stroke();
  ctx.restore();

  // Fracture lines when the Eight Tribes shatter the pearl
  if (crackAmount > 0.02) {
    ctx.save();
    ctx.strokeStyle = `rgba(255, 255, 255, ${Math.min(1, crackAmount)})`;
    ctx.lineWidth = 1.6 + crackAmount * 1.4;
    ctx.lineCap = 'round';
    for (let i = 0; i < 6; i++) {
      const ang = (i / 6) * Math.PI * 2 + 0.3;
      const len = r * (0.4 + crackAmount * 0.75);
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + Math.cos(ang + 0.18) * len * 0.52, y + Math.sin(ang + 0.18) * len * 0.52);
      ctx.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len);
      ctx.stroke();
    }
    ctx.restore();
  }
}

function drawEmperorDragon(
  ctx: CanvasRenderingContext2D,
  samplePoint: (dist: number) => { x: number; y: number },
  scale: number,
  segments: number,
  time: number,
  auraAlpha = 0.42
): void {
  const step = 9.5 * scale;
  const head = samplePoint(0);
  const neck = samplePoint(step);
  const heading = Math.atan2(head.y - neck.y, head.x - neck.x);

  // Soft radiant aura behind the Emperor Dragon
  if (auraAlpha > 0.02) {
    drawSoftGlow(
      ctx,
      head.x,
      head.y,
      54 * scale,
      `rgba(255, 224, 130, ${auraAlpha})`,
      'rgba(255, 198, 92, 0)'
    );
  }

  // Flowing layered tail segments from back to front (soft lineless shading)
  for (let i = segments; i >= 1; i--) {
    const p = samplePoint(i * step);
    const prev = samplePoint((i - 1) * step);
    const ang = Math.atan2(prev.y - p.y, prev.x - p.x);
    const frac = i / segments;
    const radius = Math.max(2.6 * scale, (11.5 - frac * 8.2) * scale);

    // Subtle dorsal spine fin on every second segment
    if (i % 2 === 1 && i < segments - 1) {
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(ang);
      ctx.fillStyle = '#ff9852';
      ctx.beginPath();
      ctx.moveTo(-radius * 0.4, -radius * 0.72);
      ctx.quadraticCurveTo(-radius * 1.15, -radius * 1.85, -radius * 1.45, -radius * 0.65);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    // Outer jade-gold rim shade
    ctx.fillStyle = '#c86a28';
    ctx.beginPath();
    ctx.arc(p.x, p.y, radius * 1.06, 0, Math.PI * 2);
    ctx.fill();

    // Rich golden-vermilion body core
    ctx.fillStyle = i % 3 === 0 ? '#f0a63a' : '#e68c32';
    ctx.beginPath();
    ctx.arc(p.x, p.y, radius * 0.94, 0, Math.PI * 2);
    ctx.fill();

    // Soft pale-gold underbelly highlight
    ctx.fillStyle = '#ffe5a2';
    ctx.beginPath();
    ctx.ellipse(
      p.x + Math.sin(ang) * radius * 0.25,
      p.y - Math.cos(ang) * radius * 0.25,
      radius * 0.62,
      radius * 0.42,
      ang,
      0,
      Math.PI * 2
    );
    ctx.fill();
  }

  // Luminous lotus tail plume
  const tailPt = samplePoint(segments * step);
  const tailPrev = samplePoint((segments - 1) * step);
  const tailAng = Math.atan2(tailPt.y - tailPrev.y, tailPt.x - tailPrev.x);
  ctx.save();
  ctx.translate(tailPt.x, tailPt.y);
  ctx.rotate(tailAng);
  const wave = Math.sin(time * 5.2) * 0.16;
  ctx.fillStyle = '#ffdf8c';
  ctx.beginPath();
  ctx.moveTo(-2 * scale, 0);
  ctx.quadraticCurveTo(11 * scale, (-9 + wave * 12) * scale, 22 * scale, (-2 + wave * 16) * scale);
  ctx.quadraticCurveTo(11 * scale, (9 + wave * 10) * scale, -2 * scale, 0);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // Emperor Dragon head (soft lineless layered shapes)
  ctx.save();
  ctx.translate(head.x, head.y);
  ctx.rotate(heading);

  // Flowing golden whiskers
  ctx.strokeStyle = 'rgba(255, 240, 190, 0.85)';
  ctx.lineWidth = Math.max(1.1, 1.8 * scale);
  ctx.lineCap = 'round';
  const wSway = Math.sin(time * 4.5) * 3.5 * scale;
  ctx.beginPath();
  ctx.moveTo(10 * scale, 2 * scale);
  ctx.quadraticCurveTo(22 * scale, 8 * scale + wSway, 30 * scale, 2 * scale - wSway * 0.5);
  ctx.moveTo(9 * scale, -3 * scale);
  ctx.quadraticCurveTo(20 * scale, -10 * scale - wSway * 0.7, 27 * scale, -7 * scale + wSway * 0.5);
  ctx.stroke();

  // Mane tuft
  ctx.fillStyle = '#c84b34';
  ctx.beginPath();
  ctx.ellipse(-6 * scale, 0, 13 * scale, 11 * scale, 0, 0, Math.PI * 2);
  ctx.fill();

  // Crown antlers
  ctx.strokeStyle = '#ffe59c';
  ctx.lineWidth = Math.max(1.8, 3 * scale);
  ctx.beginPath();
  ctx.moveTo(-3 * scale, -5 * scale);
  ctx.quadraticCurveTo(-13 * scale, -18 * scale, -24 * scale, -15 * scale);
  ctx.moveTo(-11 * scale, -12 * scale);
  ctx.lineTo(-14 * scale, -20 * scale);
  ctx.stroke();

  // Snout & cranium
  ctx.fillStyle = '#f2ae3d';
  ctx.beginPath();
  ctx.ellipse(2 * scale, 0, 14.5 * scale, 9.8 * scale, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(12 * scale, 1 * scale, 8.5 * scale, 5.6 * scale, 0.08, 0, Math.PI * 2);
  ctx.fill();

  // Soft cream cheek highlight
  ctx.fillStyle = '#fff0c4';
  ctx.beginPath();
  ctx.ellipse(4 * scale, 3 * scale, 8 * scale, 3.6 * scale, 0.05, 0, Math.PI * 2);
  ctx.fill();

  // Warm glowing eye
  drawSoftGlow(ctx, 6 * scale, -2.5 * scale, 5.6 * scale, 'rgba(255, 250, 210, 0.9)', 'rgba(255, 220, 120, 0)');
  ctx.fillStyle = '#2d1a0d';
  ctx.beginPath();
  ctx.arc(6.5 * scale, -2.6 * scale, 1.9 * scale, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

function drawOniDragon(
  ctx: CanvasRenderingContext2D,
  tribe: TribePalette,
  x: number,
  y: number,
  angle: number,
  scale: number,
  time: number,
  silhouetteAlpha = 0
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.scale(scale, scale);

  const sway = Math.sin(time * 6.5 + tribe.id.length * 1.7);

  // Subtle ambient glow tinted to the tribe accent
  drawSoftGlow(
    ctx,
    0,
    0,
    30,
    silhouetteAlpha > 0 ? 'rgba(20, 12, 34, 0.35)' : `${tribe.accent}33`,
    'rgba(0, 0, 0, 0)'
  );

  // Optional floating halo (Plum tribe signature)
  if (tribe.halo && silhouetteAlpha < 0.8) {
    ctx.strokeStyle = `${tribe.accent}bb`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(-8, -10, 11, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Serpentine tail segments
  for (let i = 5; i >= 1; i--) {
    const tx = -i * 11;
    const ty = Math.sin(time * 6.2 - i * 0.8 + tribe.id.length) * (2.6 + i * 0.7);
    const tr = Math.max(2.6, 8.8 - i * 1.15);
    ctx.fillStyle = silhouetteAlpha > 0.65 ? tribe.shade : i % 2 === 0 ? tribe.shade : tribe.core;
    ctx.beginPath();
    ctx.arc(tx, ty, tr, 0, Math.PI * 2);
    ctx.fill();
    if (silhouetteAlpha < 0.65) {
      ctx.fillStyle = tribe.belly;
      ctx.beginPath();
      ctx.arc(tx, ty + tr * 0.25, tr * 0.45, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Distinct wings for winged tribes (Teal, Bronze, Cobalt, Rose)
  if (tribe.wing) {
    const flap = sway * 7;
    ctx.fillStyle = silhouetteAlpha > 0.65 ? tribe.shade : tribe.core;
    ctx.beginPath();
    ctx.moveTo(-6, -4);
    if (tribe.phoenixWing) {
      ctx.quadraticCurveTo(-18, -26 + flap, -34, -18 + flap);
      ctx.quadraticCurveTo(-24, -8 + flap * 0.4, -12, -2);
    } else {
      ctx.quadraticCurveTo(-14, -22 + flap, -28, -12 + flap);
      ctx.quadraticCurveTo(-18, -4 + flap * 0.3, -8, -1);
    }
    ctx.closePath();
    ctx.fill();
  }

  // Spirit body head
  ctx.fillStyle = silhouetteAlpha > 0.65 ? tribe.shade : tribe.core;
  ctx.beginPath();
  ctx.ellipse(2, 0, 12.5, 9, 0, 0, Math.PI * 2);
  ctx.fill();

  // Horns matching tribe identity
  ctx.strokeStyle = silhouetteAlpha > 0.65 ? tribe.accent : tribe.horn;
  ctx.lineWidth = 2.4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  if (tribe.bullHorns) {
    ctx.moveTo(-2, -6);
    ctx.quadraticCurveTo(-8, -16, 4, -18);
  } else {
    ctx.moveTo(-2, -6);
    ctx.quadraticCurveTo(-12, -16, -20, -13);
  }
  ctx.stroke();

  // Glowing tribe eye
  ctx.fillStyle = tribe.accent;
  ctx.beginPath();
  ctx.arc(6.5, -2.2, 2.3, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

function drawSkyStars(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  time: number,
  alpha: number
): void {
  if (alpha <= 0.01) return;
  ctx.save();
  for (const s of STARS) {
    const twinkle = 0.45 + 0.55 * Math.sin(time * s.twinkle + s.phase);
    ctx.globalAlpha = alpha * twinkle;
    ctx.fillStyle = '#fff5d6';
    ctx.beginPath();
    ctx.arc(s.x * w, s.y * h, s.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function renderJadeThrone(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  time: number,
  slideTime: number,
  reduced: boolean
): void {
  const t = reduced ? time * 0.4 : time;

  // Serene golden-violet dawn sky
  const sky = ctx.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, '#1f2654');
  sky.addColorStop(0.36, '#5c4b82');
  sky.addColorStop(0.68, '#d98a73');
  sky.addColorStop(1, '#f4c587');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);

  drawSkyStars(ctx, w, h, t, 0.58);

  // Warm rising sun halo behind the throne
  const cx = w * 0.5;
  const pearlY = h * 0.36;
  drawSoftGlow(ctx, cx, pearlY, Math.min(w, h) * 0.44, 'rgba(255, 224, 152, 0.52)', 'rgba(255, 178, 92, 0)');

  // Distant misty jade mountain silhouettes
  drawLayeredMountains(ctx, w, h, t * 0.008, 0.66, h * 0.14, 'rgba(54, 48, 92, 0.45)', 2.4, 0.8);
  drawLayeredMountains(ctx, w, h, t * 0.015, 0.75, h * 0.15, 'rgba(35, 28, 62, 0.68)', 1.9, 2.2);

  // Sanctuary pagoda on floating jade peak
  const pagodaScale = Math.min(w / 420, h / 560) * 0.92;
  drawPagoda(ctx, cx, h * 0.57, pagodaScale, '#1d163b', 0.85 + Math.sin(t * 2.1) * 0.15);

  // Drifting golden mist
  drawMistBank(ctx, w, h * 0.63, 46, t * 14, '#ffe5b8', 0.24);
  drawMistBank(ctx, w, h * 0.74, 58, -t * 10, '#f5c095', 0.2);

  // Sacred Dragon Pearl hovering gracefully over the palace
  const pearlBob = Math.sin(t * 1.9) * 8;
  const pulse = 0.5 + 0.5 * Math.sin(t * 2.6);
  const scale = Math.min(w, h) / 480;
  drawDragonPearl(ctx, cx, pearlY + pearlBob, Math.max(16, 22 * scale), pulse, 0);

  // Emperor Dragon peacefully orbiting in a figure-eight around the Pearl
  const rx = Math.min(w * 0.34, 195);
  const ry = Math.min(h * 0.12, 68);
  drawEmperorDragon(
    ctx,
    (dist) => {
      const lag = dist * 0.0165;
      const u = t * 1.15 - lag;
      return {
        x: cx + Math.sin(u) * rx,
        y: pearlY + pearlBob + Math.sin(u * 2) * ry * 0.75,
      };
    },
    Math.max(0.75, Math.min(1.18, scale * 1.02)),
    18,
    t,
    0.45 + Math.min(0.2, slideTime * 0.04)
  );
}

function renderEightTribes(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  time: number,
  slideTime: number,
  reduced: boolean
): void {
  const t = reduced ? time * 0.45 : time;
  // Smooth storm takeover during the first 1.2s, Pearl shatters around 1.8s
  const stormMix = Math.min(1, slideTime / 1.4);
  const shatterProgress = Math.max(0, Math.min(1, (slideTime - 1.5) / 1.3));
  const crackAmt = Math.max(0, Math.min(1, (slideTime - 0.75) / 0.85));

  const sky = ctx.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, '#180d2e');
  sky.addColorStop(0.42, '#421738');
  sky.addColorStop(0.78, '#6e2438');
  sky.addColorStop(1, '#260d22');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);

  drawSkyStars(ctx, w, h, t, 0.35);

  const cx = w * 0.5;
  const cy = h * 0.38;
  const minDim = Math.min(w, h);
  const scale = minDim / 480;

  // Crimson storm glow behind the clash
  drawSoftGlow(
    ctx,
    cx,
    cy,
    minDim * 0.48,
    `rgba(232, 74, 95, ${0.28 + stormMix * 0.16})`,
    'rgba(80, 14, 34, 0)'
  );

  // Darkened pagoda & peaks below
  drawLayeredMountains(ctx, w, h, t * 0.012, 0.72, h * 0.16, 'rgba(32, 12, 34, 0.72)', 2.1, 1.5);
  drawPagoda(ctx, cx, h * 0.61, Math.min(w / 440, h / 560) * 0.86, '#14091f', 0.25);

  // All 8 rebel Oni dragon tribes converging symmetrically toward the Pearl
  const approach = Math.min(1, slideTime / 1.9);
  const ease = 1 - Math.pow(1 - approach, 3);
  const orbitBase = Math.max(minDim * 0.21, 98);
  const startRadius = Math.max(w, h) * 0.65;

  EIGHT_TRIBES.forEach((tribe, idx) => {
    const baseAngle = (idx / 8) * Math.PI * 2 + (slideTime * 0.24);
    const radius =
      startRadius + (orbitBase - startRadius) * ease + Math.sin(t * 2.2 + idx * 1.1) * 14;
    const ox = cx + Math.cos(baseAngle) * radius * (w > h ? 1.18 : 0.96);
    const oy = cy + Math.sin(baseAngle) * radius * 0.74;
    const faceAngle = Math.atan2(cy - oy, cx - ox);
    drawOniDragon(ctx, tribe, ox, oy, faceAngle, Math.max(0.72, scale * 0.92), t, 0);
  });

  // Pearl cracking -> luminous shatter shockwave -> 30 multicolored orbs scattering
  if (shatterProgress < 0.08) {
    drawDragonPearl(ctx, cx, cy, Math.max(18, 24 * scale), 0.5 + 0.5 * Math.sin(t * 9), crackAmt);
  } else {
    // Expanding radiant ring shockwave
    const ringAlpha = Math.max(0, 1 - shatterProgress * 1.15);
    if (ringAlpha > 0.02) {
      ctx.save();
      ctx.strokeStyle = `rgba(255, 242, 198, ${ringAlpha})`;
      ctx.lineWidth = 4 * (1 - shatterProgress * 0.5);
      ctx.beginPath();
      ctx.arc(cx, cy, shatterProgress * minDim * 0.45, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Scattered glowing orbs drifting outward across the heavens
    const driftTime = Math.max(0, slideTime - 1.5);
    PEARL_SHARDS.forEach((shard) => {
      const dist = (0.1 + shard.speed * 0.52) * minDim * Math.min(1.5, driftTime * 0.55);
      const sx = cx + Math.cos(shard.angle + Math.sin(t * 0.9 + shard.phase) * 0.08) * dist;
      const sy = cy + Math.sin(shard.angle) * dist * 0.72 + Math.sin(t * 2 + shard.phase) * 8;
      drawSoftGlow(ctx, sx, sy, shard.size * 2.8, `${shard.color}aa`, `${shard.color}00`);
      ctx.fillStyle = '#fffdf4';
      ctx.beginPath();
      ctx.arc(sx, sy, shard.size * 0.62, 0, Math.PI * 2);
      ctx.fill();
    });
  }

  drawMistBank(ctx, w, h * 0.68, 52, -t * 28, '#28102c', 0.46);
}

function renderExile(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  time: number,
  _slideTime: number,
  reduced: boolean
): void {
  const t = reduced ? time * 0.42 : time;
  const scale = Math.min(w, h) / 480;

  // Moody twilight cloud canyon
  const sky = ctx.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, '#0f1636');
  sky.addColorStop(0.46, '#262b57');
  sky.addColorStop(0.78, '#4a3358');
  sky.addColorStop(1, '#18142b');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);

  drawSkyStars(ctx, w, h, t, 0.72);

  // Pale crescent moon in the distance
  const moonX = w * 0.76;
  const moonY = h * 0.2;
  drawSoftGlow(ctx, moonX, moonY, 72, 'rgba(204, 224, 255, 0.3)', 'rgba(130, 160, 220, 0)');
  ctx.fillStyle = '#eef4ff';
  ctx.beginPath();
  ctx.arc(moonX, moonY, 20, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#191f44';
  ctx.beginPath();
  ctx.arc(moonX + 7, moonY - 4, 17, 0, Math.PI * 2);
  ctx.fill();

  // Parallax mountain canyon rolling past
  drawLayeredMountains(ctx, w, h, t * 0.055, 0.62, h * 0.17, 'rgba(28, 28, 60, 0.56)', 2.8, 0.4);
  drawLayeredMountains(ctx, w, h, t * 0.11, 0.73, h * 0.18, 'rgba(18, 16, 40, 0.84)', 2.2, 1.9);

  // Pursuing dark shadows from the eight tribes darting behind the Emperor
  EIGHT_TRIBES.forEach((tribe, idx) => {
    const laneY = h * (0.2 + (idx % 4) * 0.125);
    const speed = 58 + (idx % 3) * 24;
    const span = w + 260;
    const rawX = w + 120 - ((t * speed + idx * (span / 8)) % span);
    const waveY = laneY + Math.sin(t * 2.3 + idx * 1.4) * 14;
    drawOniDragon(
      ctx,
      tribe,
      rawX,
      waveY,
      Math.PI + Math.cos(t * 2.3 + idx) * 0.12,
      Math.max(0.54, scale * 0.66),
      t,
      0.45
    );
  });

  // Drifting mist banks framing the canyon
  drawMistBank(ctx, w, h * 0.58, 50, -t * 52, '#3d3969', 0.34);

  // Younger, shorter exiled Emperor Dragon weaving downward through the clouds
  const headX = w * 0.42 + Math.sin(t * 1.1) * w * 0.07;
  const headY = h * 0.4 + Math.sin(t * 1.8) * h * 0.07;
  drawEmperorDragon(
    ctx,
    (dist) => {
      const lag = dist * 0.022;
      return {
        x: headX - dist * 0.94,
        y: headY - dist * 0.16 + Math.sin(t * 2.2 - lag * 1.5) * 16,
      };
    },
    Math.max(0.68, scale * 0.84),
    10,
    t,
    0.3
  );

  // Foreground dark storm mist
  drawMistBank(ctx, w, h * 0.72, 62, -t * 78, '#161128', 0.52);
}

function renderReturn(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  time: number,
  slideTime: number,
  reduced: boolean
): void {
  const t = reduced ? time * 0.42 : time;
  const scale = Math.min(w, h) / 480;
  // Dragon visibly grows stronger and longer as slideTime progresses
  const power = Math.min(1, slideTime / 4.2);

  // Radiant sunrise returning over the sky kingdom
  const sky = ctx.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, '#183059');
  sky.addColorStop(0.38, '#3f6d8c');
  sky.addColorStop(0.68, '#d9a473');
  sky.addColorStop(1, '#ffebb3');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);

  // Warm sun rising high at upper right
  const sunX = w * 0.74;
  const sunY = h * 0.25 - power * h * 0.05;
  drawSoftGlow(
    ctx,
    sunX,
    sunY,
    Math.min(w, h) * (0.4 + power * 0.12),
    'rgba(255, 244, 196, 0.72)',
    'rgba(255, 200, 112, 0)'
  );

  drawLayeredMountains(ctx, w, h, t * 0.025, 0.65, h * 0.14, 'rgba(42, 74, 102, 0.42)', 2.4, 2.7);
  drawLayeredMountains(ctx, w, h, t * 0.05, 0.76, h * 0.15, 'rgba(26, 42, 68, 0.62)', 1.8, 0.9);
  drawMistBank(ctx, w, h * 0.66, 48, -t * 32, '#fff0cc', 0.28);

  // Scattering rebel shadows fading toward the left edge
  EIGHT_TRIBES.slice(0, 5).forEach((tribe, idx) => {
    const retreatX = w * (0.28 - power * 0.42) - idx * 36 + Math.sin(t + idx) * 14;
    const retreatY = h * (0.18 + idx * 0.09);
    ctx.save();
    ctx.globalAlpha = Math.max(0.1, 0.68 - power * 0.56);
    drawOniDragon(ctx, tribe, retreatX, retreatY, Math.PI + 0.18, Math.max(0.45, scale * 0.58), t, 0.6);
    ctx.restore();
  });

  // Glowing stream of scattered orbs spiraling right into the ascending Emperor Dragon
  const headX = w * 0.58 + Math.sin(t * 1.1) * 18;
  const headY = h * 0.38 - power * 20 + Math.cos(t * 1.6) * 12;

  for (let i = 0; i < 16; i++) {
    const prog = (t * 0.48 + i / 16) % 1;
    const ox = w * 1.06 + (headX - w * 1.06) * prog;
    const arcY = h * 0.22 + (i % 5) * (h * 0.085);
    const oy = arcY + (headY - arcY) * Math.pow(prog, 1.3) + Math.sin(t * 3.5 + i) * 10 * (1 - prog);
    const col = ORB_COLORS[i % ORB_COLORS.length];
    const r = (4.5 + (i % 3) * 1.8) * (1 - prog * 0.25);
    drawSoftGlow(ctx, ox, oy, r * 3.2, `${col}b8`, `${col}00`);
    ctx.fillStyle = '#fffdf4';
    ctx.beginPath();
    ctx.arc(ox, oy, r * 0.65, 0, Math.PI * 2);
    ctx.fill();
  }

  // Rising golden ring pulse when absorbing strength
  const segCount = Math.round(11 + power * 10);
  drawEmperorDragon(
    ctx,
    (dist) => {
      const wave = Math.sin(t * 3.1 - dist * 0.032) * 16;
      return {
        x: headX - dist * 0.92,
        y: headY + dist * 0.28 + wave,
      };
    },
    Math.max(0.76, scale * (0.94 + power * 0.16)),
    segCount,
    t,
    0.5 + power * 0.24
  );

  drawMistBank(ctx, w, h * 0.74, 56, -t * 22, '#ffe8b8', 0.28);
}

export function renderStoryScene(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  slideIndex: number,
  elapsedSec: number,
  slideElapsedSec: number,
  reducedMotion: boolean
): void {
  if (slideIndex === 0) {
    renderJadeThrone(ctx, width, height, elapsedSec, slideElapsedSec, reducedMotion);
  } else if (slideIndex === 1) {
    renderEightTribes(ctx, width, height, elapsedSec, slideElapsedSec, reducedMotion);
  } else if (slideIndex === 2) {
    renderExile(ctx, width, height, elapsedSec, slideElapsedSec, reducedMotion);
  } else {
    renderReturn(ctx, width, height, elapsedSec, slideElapsedSec, reducedMotion);
  }
}
