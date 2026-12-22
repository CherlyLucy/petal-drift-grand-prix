// Items that create comebacks: boost, shield, a dropped peel,
// a homing paper plane and a brief invincible firework star.
import { ITEM_TABLE } from "./config.js";
import { hitKart } from "./kart.js";
import { pick } from "./random.js";

export function grantItem(kart, random) {
  if (kart.item) return false;
  kart.item = pick(random, ITEM_TABLE[Math.min(7, kart.position - 1)]);
  return true;
}

export function useItem(kart, race, events) {
  const item = kart.item;
  if (!item || kart.spinTime > 0) return;
  kart.item = null;
  if (item === "boost") {
    kart.boostTime = Math.max(kart.boostTime, 1.5);
    events.push({ type: "boost", kart });
  } else if (item === "shield") {
    kart.shieldTime = 9;
    events.push({ type: "shield", kart });
  } else if (item === "star") {
    kart.starTime = 5.5;
    kart.boostTime = Math.max(kart.boostTime, 2.2);
    events.push({ type: "star", kart });
  } else if (item === "peel") {
    race.peels.push({
      x: kart.x - Math.cos(kart.angle) * 44,
      y: kart.y - Math.sin(kart.angle) * 44,
      owner: kart,
      age: 0,
    });
    events.push({ type: "peel", kart });
  } else if (item === "plane") {
    const ahead = race.karts
      .filter((other) => other !== kart && !other.finished && other.progress > kart.progress)
      .sort((a, b) => a.progress - b.progress)[0];
    race.planes.push({
      x: kart.x, y: kart.y, angle: kart.angle,
      target: ahead || null, owner: kart, life: 7,
    });
    events.push({ type: "plane", kart });
  }
}

export function updateItems(race, dt, events) {
  for (const box of race.itemRows) {
    box.taken = Math.max(0, box.taken - dt);
    if (box.taken > 0) continue;
    for (const kart of race.karts) {
      if (!kart.item && Math.hypot(kart.x - box.x, kart.y - box.y) < 42) {
        if (grantItem(kart, race.random)) {
          box.taken = 6;
          events.push({ type: "pickup", kart, x: box.x, y: box.y });
        }
        break;
      }
    }
  }
  for (const pad of race.boostPads) {
    for (const kart of race.karts) {
      if (Math.hypot(kart.x - pad.x, kart.y - pad.y) < 52 && kart.boostTime < 0.4) {
        kart.boostTime = Math.max(kart.boostTime, 1.05);
        events.push({ type: "pad", kart, x: pad.x, y: pad.y });
      }
    }
  }
  race.peels = race.peels.filter((peel) => {
    peel.age += dt;
    if (peel.age > 26) return false;
    for (const kart of race.karts) {
      if (peel.age < 0.7 && kart === peel.owner) continue;
      if (Math.hypot(kart.x - peel.x, kart.y - peel.y) < 34) {
        hitKart(kart, events, "peel");
        return false;
      }
    }
    return true;
  });
  race.planes = race.planes.filter((plane) => {
    plane.life -= dt;
    if (plane.life <= 0) return false;
    if (plane.target && !plane.target.finished) {
      const want = Math.atan2(plane.target.y - plane.y, plane.target.x - plane.x);
      let turn = want - plane.angle;
      while (turn > Math.PI) turn -= Math.PI * 2;
      while (turn < -Math.PI) turn += Math.PI * 2;
      plane.angle += Math.max(-2.6 * dt, Math.min(2.6 * dt, turn));
    }
    plane.x += Math.cos(plane.angle) * 540 * dt;
    plane.y += Math.sin(plane.angle) * 540 * dt;
    for (const kart of race.karts) {
      if (kart === plane.owner) continue;
      if (Math.hypot(kart.x - plane.x, kart.y - plane.y) < 38) {
        hitKart(kart, events, "plane");
        return false;
      }
    }
    return true;
  });
  // Kart-to-kart contact: a star kart barges through, others just rub.
  for (let i = 0; i < race.karts.length; i++) {
    for (let j = i + 1; j < race.karts.length; j++) {
      const a = race.karts[i];
      const b = race.karts[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const dist = Math.hypot(dx, dy);
      if (dist > 0 && dist < 52) {
        const push = (52 - dist) / 2;
        const ux = dx / dist;
        const uy = dy / dist;
        a.x -= ux * push; a.y -= uy * push;
        b.x += ux * push; b.y += uy * push;
        if (a.starTime > 0) hitKart(b, events, "star");
        if (b.starTime > 0) hitKart(a, events, "star");
      }
    }
  }
}
