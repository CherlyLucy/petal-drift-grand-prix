// The Blossom Bend circuit: a closed spline sampled into a racing line,
// with item rows, boost pads, a dirt shortcut and festival decoration.
import { TRACK_HALF_WIDTH } from "./config.js";
import { makeRandom } from "./random.js";

// Control points of the loop, clockwise from the start straight (bottom).
const CONTROL = [
  [0, 620], [520, 640], [980, 560], [1240, 300], [1180, -40],
  [820, -160], [700, -470], [980, -760], [760, -1080], [280, -1120],
  [-80, -920], [-40, -560], [-420, -430], [-760, -560], [-980, -300],
  [-900, 60], [-560, 210], [-430, 520],
];

function catmullRom(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  return [
    0.5 * (2 * p1[0] + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
    0.5 * (2 * p1[1] + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
  ];
}

export function buildTrack() {
  const samples = [];
  const perSegment = 36;
  for (let i = 0; i < CONTROL.length; i++) {
    const p0 = CONTROL[(i - 1 + CONTROL.length) % CONTROL.length];
    const p1 = CONTROL[i];
    const p2 = CONTROL[(i + 1) % CONTROL.length];
    const p3 = CONTROL[(i + 2) % CONTROL.length];
    for (let j = 0; j < perSegment; j++) {
      const [x, y] = catmullRom(p0, p1, p2, p3, j / perSegment);
      samples.push({ x, y, tx: 1, ty: 0, nx: 0, ny: 1, curve: 0 });
    }
  }
  const n = samples.length;
  let length = 0;
  for (let i = 0; i < n; i++) {
    const a = samples[i];
    const b = samples[(i + 1) % n];
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const d = Math.hypot(dx, dy) || 1;
    a.tx = dx / d;
    a.ty = dy / d;
    a.nx = -a.ty;
    a.ny = a.tx;
    a.step = d;
    length += d;
  }
  for (let i = 0; i < n; i++) {
    const prev = samples[(i - 6 + n) % n];
    const next = samples[(i + 6) % n];
    samples[i].curve = Math.atan2(next.ty, next.tx) - Math.atan2(prev.ty, prev.tx);
  }
  return { samples, length, halfWidth: TRACK_HALF_WIDTH };
}

export function sampleAt(track, index) {
  const n = track.samples.length;
  return track.samples[((Math.round(index) % n) + n) % n];
}

// Nearest centreline sample near a hint index (karts keep their last index,
// so progress tracking stays cheap and never jumps across the infield).
export function nearestSample(track, x, y, hint) {
  const n = track.samples.length;
  let best = hint;
  let bestDist = Infinity;
  for (let offset = -70; offset <= 90; offset++) {
    const i = (((hint + offset) % n) + n) % n;
    const s = track.samples[i];
    const d = (s.x - x) ** 2 + (s.y - y) ** 2;
    if (d < bestDist) {
      bestDist = d;
      best = i;
    }
  }
  const s = track.samples[best];
  const lateral = (x - s.x) * s.nx + (y - s.y) * s.ny;
  return { index: best, lateral, distance: Math.sqrt(bestDist) };
}

// The dirt shortcut cuts the hairpin on the east side; it is slower dirt
// but much shorter, and a boost pad at its mouth makes it worth finding.
export const SHORTCUT = { x1: 640, y1: -120, x2: 1010, y2: -690, width: 50 };

export function onShortcut(x, y) {
  const { x1, y1, x2, y2, width } = SHORTCUT;
  const dx = x2 - x1;
  const dy = y2 - y1;
  const t = Math.max(0, Math.min(1, ((x - x1) * dx + (y - y1) * dy) / (dx * dx + dy * dy)));
  const px = x1 + dx * t;
  const py = y1 + dy * t;
  return Math.hypot(x - px, y - py) < width;
}

export function buildItemRows(track) {
  const rows = [];
  const at = [0.12, 0.32, 0.52, 0.72, 0.85];
  for (const frac of at) {
    const index = Math.floor(frac * track.samples.length);
    const s = sampleAt(track, index);
    for (const side of [-52, 0, 52]) {
      rows.push({
        x: s.x + s.nx * side,
        y: s.y + s.ny * side,
        taken: 0,
        phase: rows.length * 0.7,
      });
    }
  }
  return rows;
}

export function buildBoostPads(track) {
  const pads = [];
  for (const frac of [0.2, 0.44, 0.66, 0.86]) {
    const s = sampleAt(track, Math.floor(frac * track.samples.length));
    pads.push({ x: s.x, y: s.y, angle: Math.atan2(s.ty, s.tx) });
  }
  pads.push({ x: 660, y: -150, angle: Math.atan2(-540, 370) });
  return pads;
}

// Deterministic festival dressing placed clear of the racing surface.
export function buildDecor(track, seed = 7) {
  const random = makeRandom(seed);
  const trees = [];
  const lanterns = [];
  let guard = 0;
  while (trees.length < 150 && guard++ < 4000) {
    const x = -1250 + random() * 2750;
    const y = -1350 + random() * 2250;
    let clear = true;
    for (let i = 0; i < track.samples.length; i += 6) {
      const s = track.samples[i];
      if ((s.x - x) ** 2 + (s.y - y) ** 2 < 170 ** 2) { clear = false; break; }
    }
    if (clear && !onShortcut(x, y)) {
      trees.push({ x, y, r: 20 + random() * 22, hue: random() });
    }
  }
  for (let i = 0; i < track.samples.length; i += 16) {
    const s = track.samples[i];
    const side = i % 32 === 0 ? 1 : -1;
    lanterns.push({
      x: s.x + s.nx * side * (TRACK_HALF_WIDTH + 34),
      y: s.y + s.ny * side * (TRACK_HALF_WIDTH + 34),
      phase: random() * Math.PI * 2,
    });
  }
  return { trees, lanterns };
}
