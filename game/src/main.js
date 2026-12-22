// Entry point: title screen, race loop, results, screenshot scenes.
import { makeAudio } from "./audio.js";
import { makeInput } from "./input.js";
import { useItem } from "./items.js";
import { makeRace, stepRace, updatePositions } from "./race.js";
import { drawRace } from "./render.js";
import { stageShot } from "./shots.js";

const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
const titleCard = document.getElementById("title-card");
const resultsCard = document.getElementById("results-card");
const params = new URLSearchParams(location.search);
const shot = params.get("shot");
const seed = Number(params.get("seed") || 1);

let race = makeRace(seed);
let running = false;
const audio = makeAudio();
const input = makeInput(canvas);

function showResults() {
  const ranked = updatePositions(race);
  const place = race.player.position;
  const suffix = ["st", "nd", "rd"][place - 1] || "th";
  document.getElementById("results-title").textContent =
    place === 1 ? "🏮 You win the Lantern Cup!" : `You finished ${place}${suffix}`;
  document.getElementById("results-list").innerHTML = ranked
    .map((kart, i) => `<li class="${kart.isPlayer ? "you" : ""}"><span>${i + 1}. ${kart.name}</span><span>${kart.finished ? kart.finishTime.toFixed(2) + "s" : "—"}</span></li>`)
    .join("");
  resultsCard.hidden = false;
}

function startRace() {
  audio.unlock();
  race = makeRace(seed + Math.floor(Math.random() * 1000));
  titleCard.hidden = true;
  resultsCard.hidden = true;
  running = true;
}

document.getElementById("start-button").addEventListener("click", startRace);
document.getElementById("again-button").addEventListener("click", startRace);
window.addEventListener("keydown", (event) => {
  if (!running && (event.key === "Enter" || event.key === " ")) startRace();
});

if (shot) {
  // Screenshot mode: stage the scene, hide cards, draw one still frame.
  race = stageShot(shot, seed);
  titleCard.hidden = true;
  resultsCard.hidden = true;
  drawRace(ctx, race);
  document.title = `shot:${shot} ready`;
} else {
  let last = performance.now();
  let resultsShown = false;
  function frame(now) {
    const dt = Math.min(0.033, (now - last) / 1000);
    last = now;
    if (running) {
      if (input.consumePause()) race.paused = !race.paused;
      const state = input.read();
      if (input.consumeItem() && race.phase === "racing") {
        const events = [];
        useItem(race.player, race, events);
      }
      stepRace(race, state, dt, audio);
      audio.engine(Math.min(1, Math.abs(race.player.speed) / 420), race.player.boostTime > 0);
      if (race.phase === "finished" && !resultsShown) {
        resultsShown = true;
        setTimeout(showResults, 1600);
      }
      if (race.phase !== "finished") resultsShown = false;
    } else {
      race.time += dt;
    }
    drawRace(ctx, race);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
