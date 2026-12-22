// Kart physics: arcade grip, drift that charges a mini-turbo,
// one clean spin per hit, and grass that genuinely slows you down.
import { angleWrap, clamp } from "./random.js";
import { nearestSample, onShortcut, sampleAt } from "./track.js";

export function makeKart(racer, slot, track) {
  const row = Math.floor(slot / 2);
  const col = slot % 2;
  const startIndex = track.samples.length - 26 - row * 13;
  const s = sampleAt(track, startIndex);
  const side = col === 0 ? -42 : 42;
  return {
    ...racer,
    isPlayer: slot === 0,
    x: s.x + s.nx * side,
    y: s.y + s.ny * side,
    angle: Math.atan2(s.ty, s.tx),
    vx: 0,
    vy: 0,
    speed: 0,
    sampleIndex: ((startIndex % track.samples.length) + track.samples.length) % track.samples.length,
    progress: -26 - row * 13,
    lap: 1,
    position: slot + 1,
    item: null,
    boostTime: 0,
    shieldTime: 0,
    starTime: 0,
    spinTime: 0,
    driftCharge: 0,
    drifting: 0,
    offTrack: false,
    finished: false,
    finishTime: 0,
    skill: 0.9 + ((slot * 37) % 10) / 55,
    lane: (col === 0 ? -1 : 1) * (18 + (slot % 3) * 14),
    laneTimer: slot * 1.7,
    itemTimer: 2 + slot,
    skid: [],
  };
}

export function updateKart(kart, input, dt, track, events) {
  const near = nearestSample(track, kart.x, kart.y, kart.sampleIndex);
  const n = track.samples.length;
  let delta = near.index - kart.sampleIndex;
  if (delta > n / 2) delta -= n;
  if (delta < -n / 2) delta += n;
  kart.progress += delta;
  kart.sampleIndex = near.index;
  kart.lateral = near.lateral;
  kart.offTrack = Math.abs(near.lateral) > track.halfWidth && !onShortcut(kart.x, kart.y);
  kart.onDirt = onShortcut(kart.x, kart.y) && Math.abs(near.lateral) > track.halfWidth;

  kart.boostTime = Math.max(0, kart.boostTime - dt);
  kart.shieldTime = Math.max(0, kart.shieldTime - dt);
  kart.starTime = Math.max(0, kart.starTime - dt);
  if (kart.spinTime > 0) {
    kart.spinTime -= dt;
    kart.angle += dt * 11;
    kart.vx *= Math.pow(0.12, dt);
    kart.vy *= Math.pow(0.12, dt);
    moveKart(kart, dt);
    return;
  }

  const forwardX = Math.cos(kart.angle);
  const forwardY = Math.sin(kart.angle);
  let forwardSpeed = kart.vx * forwardX + kart.vy * forwardY;
  const sideSpeed = -kart.vx * forwardY + kart.vy * forwardX;

  const wantDrift = input.drift && Math.abs(input.steer) > 0.1 && forwardSpeed > 190;
  if (wantDrift && kart.drifting === 0) kart.drifting = Math.sign(input.steer);
  if (!input.drift && kart.drifting !== 0) {
    if (kart.driftCharge > 0.85) {
      kart.boostTime = Math.max(kart.boostTime, 0.85);
      events.push({ type: "miniturbo", kart });
    } else if (kart.driftCharge > 0.45) {
      kart.boostTime = Math.max(kart.boostTime, 0.4);
      events.push({ type: "miniturbo", kart });
    }
    kart.drifting = 0;
    kart.driftCharge = 0;
  }
  if (kart.drifting !== 0) {
    kart.driftCharge = Math.min(1.2, kart.driftCharge + dt * (0.55 + Math.abs(kart.drifting) * 0.2));
    kart.angle += kart.drifting * 2.55 * dt * clamp(forwardSpeed / 260, 0.35, 1.15);
    if (Math.random() < 0.75) {
      kart.skid.push({ x: kart.x - forwardX * 18, y: kart.y - forwardY * 18, life: 1.4 });
    }
  } else {
    const steerRate = 2.5 * clamp(Math.abs(forwardSpeed) / 240, 0, 1.1);
    kart.angle += input.steer * steerRate * dt * (forwardSpeed < 0 ? -1 : 1);
  }

  let topSpeed = 372;
  if (kart.offTrack) topSpeed = 168;
  else if (kart.onDirt) topSpeed = 300;
  if (kart.boostTime > 0) topSpeed = 560;
  if (kart.starTime > 0) topSpeed = Math.max(topSpeed, 520);

  const accel = kart.boostTime > 0 || kart.starTime > 0 ? 560 : 330;
  if (input.throttle > 0) forwardSpeed += accel * input.throttle * dt;
  if (input.throttle < 0) forwardSpeed += 300 * input.throttle * dt;
  forwardSpeed -= forwardSpeed * (kart.offTrack ? 0.85 : 0.22) * dt;
  forwardSpeed = clamp(forwardSpeed, -130, topSpeed + (forwardSpeed > topSpeed ? -dt * 240 : 0));
  if (forwardSpeed > topSpeed) forwardSpeed = Math.max(topSpeed, forwardSpeed - dt * 300);

  // Grip: kill most sideways slide, less while drifting so the kart arcs.
  const grip = kart.drifting !== 0 ? 2.1 : 9.5;
  const keptSide = sideSpeed * Math.exp(-grip * dt);
  const fx = Math.cos(kart.angle);
  const fy = Math.sin(kart.angle);
  kart.vx = fx * forwardSpeed - fy * keptSide;
  kart.vy = fy * forwardSpeed + fx * keptSide;
  kart.speed = forwardSpeed;
  moveKart(kart, dt);
  kart.skid = kart.skid.filter((mark) => (mark.life -= dt) > 0).slice(-90);
}

function moveKart(kart, dt) {
  kart.x += kart.vx * dt;
  kart.y += kart.vy * dt;
  kart.x = clamp(kart.x, -1420, 1580);
  kart.y = clamp(kart.y, -1520, 980);
}

// A hit spins the kart exactly once unless a shield or star absorbs it.
export function hitKart(kart, events, cause) {
  if (kart.spinTime > 0 || kart.finished) return false;
  if (kart.starTime > 0) return false;
  if (kart.shieldTime > 0) {
    kart.shieldTime = 0;
    events.push({ type: "shieldpop", kart, cause });
    return false;
  }
  kart.spinTime = 1.15;
  kart.drifting = 0;
  kart.driftCharge = 0;
  kart.boostTime = 0;
  events.push({ type: "spin", kart, cause });
  return true;
}

export function kartAngleTo(kart, x, y) {
  return angleWrap(Math.atan2(y - kart.y, x - kart.x) - kart.angle);
}
