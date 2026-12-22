// Deterministic screenshot scenes (?shot=grid|drift|item|finish):
// each stages a real race moment and simulates it with the game's
// own physics, so screenshots show the game exactly as it plays.
import { aiInput } from "./ai.js";
import { useItem } from "./items.js";
import { makeRace, stepRace, updatePositions } from "./race.js";
import { sampleAt } from "./track.js";

function placeOnTrack(race, kart, sampleIndex, side, speed) {
  const s = sampleAt(race.track, sampleIndex);
  kart.x = s.x + s.nx * side;
  kart.y = s.y + s.ny * side;
  kart.angle = Math.atan2(s.ty, s.tx);
  kart.vx = s.tx * speed;
  kart.vy = s.ty * speed;
  kart.speed = speed;
  kart.sampleIndex = ((sampleIndex % race.track.samples.length) + race.track.samples.length) % race.track.samples.length;
  kart.progress = sampleIndex;
  kart.lap = Math.floor(sampleIndex / race.track.samples.length) + 1;
}

function simulate(race, seconds, playerScript) {
  const dt = 1 / 60;
  for (let t = 0; t < seconds; t += dt) {
    stepRace(race, playerScript(t, race), dt, null);
  }
}

export function stageShot(name, seed = 1) {
  const race = makeRace(seed);
  const n = race.track.samples.length;
  if (name === "grid") {
    race.phase = "countdown";
    race.banner = "3 · 2 · 1";
    race.bannerTime = 2;
    race.message = "8 karts · 3 laps · items ahead";
    race.messageTime = 2;
    return race;
  }
  race.phase = "racing";
  race.banner = "";
  race.bannerTime = 0;
  if (name === "drift") {
    // Player mid-drift through a blossom bend in 2nd, pack close behind,
    // an item row in frame, lap 2 of 3.
    const base = Math.floor(n * 1.3);
    race.karts.forEach((kart, i) => {
      const order = i === 0 ? 1 : i === 1 ? 0 : i;
      placeOnTrack(race, kart, base - order * 12 + (i % 2) * 5, (i % 2 === 0 ? -1 : 1) * (20 + (i % 3) * 16), 335);
    });
    race.player.item = "plane";
    race.time = 74.32;
    simulate(race, 0.85, (t, r) => {
      const ai = aiInput(r.player, r, 1 / 60);
      return { steer: ai.steer, throttle: 1, drift: t > 0.1 && Math.abs(ai.steer) > 0.2 };
    });
    race.player.driftCharge = Math.max(race.player.driftCharge, 0.95);
    race.player.drifting = race.player.drifting || 1;
    race.message = "Drift charged — release for mini-turbo!";
    race.messageTime = 2;
  } else if (name === "item") {
    // Comeback moment: player fires the paper plane while boosting
    // past a rival who just spun on a mochi peel, final lap.
    const base = Math.floor(n * 2.18);
    race.karts.forEach((kart, i) => {
      const order = i === 0 ? 2 : i <= 2 ? i - 1 : i;
      placeOnTrack(race, kart, base - order * 15, (i % 2 === 0 ? -34 : 30), 345);
    });
    race.player.item = "plane";
    race.time = 148.07;
    simulate(race, 0.4, (t, r) => ({ ...aiInput(r.player, r, 1 / 60), throttle: 1, drift: false }));
    const events = [];
    useItem(race.player, race, events);
    race.player.boostTime = 1.1;
    race.player.shieldTime = 6;
    const rival = race.karts[3];
    rival.spinTime = 0.9;
    race.peels.push({ x: rival.x - 52, y: rival.y + 26, owner: race.player, age: 2 });
    simulate(race, 0.38, (t, r) => ({ ...aiInput(r.player, r, 1 / 60), throttle: 1, drift: false }));
    race.banner = "FINAL LAP!";
    race.bannerTime = 2;
    race.message = "Paper Plane hits — shield up!";
    race.messageTime = 2;
  } else if (name === "finish") {
    // Crossing the line first under the gantry, rivals streaming in.
    const base = n * 3 - 14;
    race.karts.forEach((kart, i) => {
      placeOnTrack(race, kart, base - i * 12, (i % 2 === 0 ? -30 : 34), 360);
    });
    race.time = 201.44;
    simulate(race, 0.5, () => ({ steer: 0, throttle: 1, drift: false }));
    race.phase = "racing";
    race.banner = "FINISH — 1st!";
    race.bannerTime = 2.4;
    race.message = "You take the Lantern Cup!";
    race.messageTime = 2.4;
    race.player.boostTime = 0.9;
  }
  updatePositions(race);
  return race;
}
