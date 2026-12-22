// Rival drivers: follow the racing line, brake for curvature,
// drift the long bends, use items, and rubber-band gently.
import { clamp } from "./random.js";
import { kartAngleTo } from "./kart.js";
import { sampleAt } from "./track.js";

export function aiInput(kart, race, dt) {
  kart.laneTimer -= dt;
  if (kart.laneTimer <= 0) {
    kart.laneTimer = 2.4 + ((kart.position * 13) % 5);
    kart.lane = clamp(kart.lane + (Math.sin(race.time * 0.7 + kart.position * 2.1) > 0 ? 26 : -26), -58, 58);
  }
  const lookAhead = 26 + Math.abs(kart.speed) * 0.075;
  const target = sampleAt(race.track, kart.sampleIndex + lookAhead);
  // Aim inside the bend: shift the target toward the apex by curvature.
  const apexShift = clamp(-target.curve * 260, -46, 46);
  const tx = target.x + target.nx * (kart.lane + apexShift);
  const ty = target.y + target.ny * (kart.lane + apexShift);
  const headingError = kartAngleTo(kart, tx, ty);
  const steer = clamp(headingError * 2.4, -1, 1);

  const bend = Math.abs(sampleAt(race.track, kart.sampleIndex + 34).curve);
  let desired = 372 * kart.skill;
  if (bend > 0.55) desired *= 0.62;
  else if (bend > 0.32) desired *= 0.78;
  // Gentle rubber-banding keeps the pack — and the items — in play.
  const gap = race.player.progress - kart.progress;
  desired *= clamp(1 + gap / 2600, 0.9, 1.1);
  if (kart.offTrack) desired = Math.min(desired, 210);

  const throttle = kart.speed < desired ? 1 : kart.speed > desired + 60 ? -0.35 : 0.25;
  const drift = bend > 0.4 && kart.speed > 255 && Math.abs(steer) > 0.45;
  return { steer, throttle, drift };
}

export function aiWantsItem(kart, race, dt) {
  if (!kart.item) return false;
  kart.itemTimer -= dt;
  if (kart.itemTimer > 0) return false;
  kart.itemTimer = 3 + (kart.position % 4);
  if (kart.item === "shield") return kart.position <= 4;
  if (kart.item === "peel") return race.karts.some((other) => other !== kart && kart.progress - other.progress > 0 && kart.progress - other.progress < 60);
  if (kart.item === "plane") return kart.position > 1;
  return true;
}
