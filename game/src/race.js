// Race state and rules: countdown, laps, positions, finish order.
import { RACERS, TOTAL_LAPS } from "./config.js";
import { aiInput, aiWantsItem } from "./ai.js";
import { makeKart, updateKart } from "./kart.js";
import { updateItems, useItem } from "./items.js";
import { buildBoostPads, buildDecor, buildItemRows, buildTrack } from "./track.js";
import { makeRandom } from "./random.js";

export function makeRace(seed = 1) {
  const track = buildTrack();
  const race = {
    track,
    decor: buildDecor(track),
    itemRows: buildItemRows(track),
    boostPads: buildBoostPads(track),
    karts: RACERS.map((racer, slot) => makeKart(racer, slot, track)),
    peels: [],
    planes: [],
    random: makeRandom(seed * 7919 + 13),
    phase: "countdown",
    countdown: 3.6,
    time: 0,
    banner: "3",
    bannerTime: 1,
    message: "",
    messageTime: 0,
    paused: false,
    finishOrder: [],
    lastCount: 3,
  };
  race.player = race.karts[0];
  updatePositions(race);
  return race;
}

export function updatePositions(race) {
  const ranked = [...race.karts].sort((a, b) => {
    if (a.finished && b.finished) return a.finishTime - b.finishTime;
    if (a.finished) return -1;
    if (b.finished) return 1;
    return b.progress - a.progress;
  });
  ranked.forEach((kart, i) => { kart.position = i + 1; });
  return ranked;
}

export function stepRace(race, playerInput, dt, audio) {
  const events = [];
  if (race.paused || race.phase === "finished") return events;
  race.bannerTime = Math.max(0, race.bannerTime - dt);
  race.messageTime = Math.max(0, race.messageTime - dt);

  if (race.phase === "countdown") {
    race.countdown -= dt;
    const count = Math.ceil(race.countdown - 0.6);
    if (count !== race.lastCount && count >= 0) {
      race.lastCount = count;
      race.banner = count === 0 ? "GO!" : String(count);
      race.bannerTime = 0.95;
      if (audio) audio.count(count === 0);
    }
    if (race.countdown <= 0.6) {
      race.phase = "racing";
      race.banner = "GO!";
      race.bannerTime = 0.9;
    }
    return events;
  }

  race.time += dt;
  const n = race.track.samples.length;
  for (const kart of race.karts) {
    if (kart.finished) {
      updateKart(kart, aiInput(kart, race, dt), dt, race.track, events);
      continue;
    }
    const input = kart.isPlayer ? playerInput : aiInput(kart, race, dt);
    updateKart(kart, input, dt, race.track, events);
    if (!kart.isPlayer && aiWantsItem(kart, race, dt)) useItem(kart, race, events);
    const lap = Math.floor(kart.progress / n) + 1;
    if (lap > kart.lap) {
      kart.lap = lap;
      if (kart.isPlayer && lap <= TOTAL_LAPS) {
        race.banner = lap === TOTAL_LAPS ? "FINAL LAP!" : `LAP ${lap}`;
        race.bannerTime = 1.6;
        if (audio) audio.lap();
      }
    }
    if (kart.progress >= n * TOTAL_LAPS && !kart.finished) {
      kart.finished = true;
      kart.finishTime = race.time;
      race.finishOrder.push(kart);
      if (kart.isPlayer) {
        race.phase = "finished";
        race.banner = "FINISH!";
        race.bannerTime = 2.4;
        if (audio) audio.fanfare();
      }
    }
  }
  updateItems(race, dt, events);
  updatePositions(race);
  for (const event of events) {
    if (event.kart && event.kart.isPlayer) {
      if (event.type === "pickup") race.message = "Item ready — press Space!";
      if (event.type === "spin") race.message = "Spun out!";
      if (event.type === "miniturbo") race.message = "Mini-turbo!";
      if (event.type === "pad") race.message = "Boost pad!";
      if (race.message) race.messageTime = 1.5;
    }
    if (audio) {
      if (event.type === "pickup" && event.kart.isPlayer) audio.pickup();
      if ((event.type === "boost" || event.type === "pad" || event.type === "miniturbo") && event.kart.isPlayer) audio.boost();
      if (event.type === "spin" && event.kart.isPlayer) audio.spin();
      if (event.type === "shield" && event.kart.isPlayer) audio.shield();
      if (event.type === "plane") audio.plane();
    }
  }
  return events;
}
