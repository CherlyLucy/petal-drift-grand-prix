// All drawing: festival circuit, karts with drift sparks and boost
// flames, item boxes, and a HUD with lap, position, item and minimap.
import { ITEM_LABEL, TOTAL_LAPS, VIEW_H, VIEW_W } from "./config.js";
import { SHORTCUT } from "./track.js";

export function cameraFor(race) {
  const p = race.player;
  const look = 90;
  return {
    x: p.x + Math.cos(p.angle) * look * Math.min(1, Math.abs(p.speed) / 340),
    y: p.y + Math.sin(p.angle) * look * Math.min(1, Math.abs(p.speed) / 340),
    zoom: 1.02,
  };
}

function toScreen(cam, x, y) {
  return [(x - cam.x) * cam.zoom + VIEW_W / 2, (y - cam.y) * cam.zoom + VIEW_H / 2];
}

function pathTrack(ctx, cam, track) {
  ctx.beginPath();
  track.samples.forEach((s, i) => {
    const [x, y] = toScreen(cam, s.x, s.y);
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  });
  ctx.closePath();
}

function drawGround(ctx, cam, race) {
  const grad = ctx.createLinearGradient(0, 0, 0, VIEW_H);
  grad.addColorStop(0, "#5da85c");
  grad.addColorStop(1, "#478a4e");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  // Mowing stripes drifting with the world.
  ctx.save();
  ctx.globalAlpha = 0.07;
  ctx.fillStyle = "#ffffff";
  const stripe = 180 * cam.zoom;
  const off = ((-cam.y * cam.zoom) % (stripe * 2) + stripe * 2) % (stripe * 2);
  for (let y = off - stripe * 2; y < VIEW_H; y += stripe * 2) ctx.fillRect(0, y, VIEW_W, stripe);
  ctx.restore();
  // The festival pond in the infield.
  const [px, py] = toScreen(cam, 120, -300);
  ctx.fillStyle = "#3d7ea6";
  ctx.beginPath();
  ctx.ellipse(px, py, 300 * cam.zoom, 190 * cam.zoom, 0.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "rgb(255 255 255 / 22%)";
  ctx.beginPath();
  ctx.ellipse(px - 70 * cam.zoom, py - 45 * cam.zoom, 150 * cam.zoom, 62 * cam.zoom, 0.4, 0, Math.PI * 2);
  ctx.fill();
  drawDecor(ctx, cam, race);
}

function drawDecor(ctx, cam, race) {
  for (const tree of race.decor.trees) {
    const [x, y] = toScreen(cam, tree.x, tree.y);
    if (x < -90 || x > VIEW_W + 90 || y < -90 || y > VIEW_H + 90) continue;
    const r = tree.r * cam.zoom;
    ctx.fillStyle = "rgb(0 0 0 / 18%)";
    ctx.beginPath(); ctx.ellipse(x + 8, y + 10, r, r * 0.72, 0, 0, Math.PI * 2); ctx.fill();
    const blossom = tree.hue > 0.55;
    ctx.fillStyle = blossom ? "#f2a7c3" : "#2f7a3e";
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = blossom ? "#fbc9da" : "#43a356";
    ctx.beginPath(); ctx.arc(x - r * 0.3, y - r * 0.32, r * 0.62, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = blossom ? "#fff0f5" : "#5fbf74";
    ctx.beginPath(); ctx.arc(x + r * 0.34, y + r * 0.2, r * 0.4, 0, Math.PI * 2); ctx.fill();
  }
}

function drawTrackSurface(ctx, cam, race) {
  const track = race.track;
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  // Dirt shortcut first, under the asphalt edges.
  const [sx1, sy1] = toScreen(cam, SHORTCUT.x1, SHORTCUT.y1);
  const [sx2, sy2] = toScreen(cam, SHORTCUT.x2, SHORTCUT.y2);
  ctx.strokeStyle = "#b08954";
  ctx.lineWidth = SHORTCUT.width * 2 * cam.zoom;
  ctx.beginPath(); ctx.moveTo(sx1, sy1); ctx.lineTo(sx2, sy2); ctx.stroke();
  ctx.strokeStyle = "#c69c63";
  ctx.lineWidth = (SHORTCUT.width * 2 - 26) * cam.zoom;
  ctx.beginPath(); ctx.moveTo(sx1, sy1); ctx.lineTo(sx2, sy2); ctx.stroke();

  const layers = [
    [track.halfWidth * 2 + 34, "#e8e3d5"],
    [track.halfWidth * 2 + 18, "#d64550"],
    [track.halfWidth * 2, "#4a4f5e"],
    [track.halfWidth * 2 - 14, "#565c6e"],
  ];
  for (const [width, color] of layers) {
    pathTrack(ctx, cam, track);
    ctx.strokeStyle = color;
    ctx.lineWidth = width * cam.zoom;
    ctx.stroke();
  }
  // Kerb dashes: alternating red and white blocks on both edges.
  for (let i = 0; i < track.samples.length; i += 4) {
    const s = track.samples[i];
    for (const side of [-1, 1]) {
      const [x, y] = toScreen(cam, s.x + s.nx * side * (track.halfWidth + 5), s.y + s.ny * side * (track.halfWidth + 5));
      if (x < -40 || x > VIEW_W + 40 || y < -40 || y > VIEW_H + 40) continue;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(Math.atan2(s.ty, s.tx));
      ctx.fillStyle = (i / 4) % 2 === 0 ? "#e63946" : "#f6f1e7";
      ctx.fillRect(-13 * cam.zoom, -8 * cam.zoom, 26 * cam.zoom, 16 * cam.zoom);
      ctx.restore();
    }
  }
  // Centre dashes.
  ctx.strokeStyle = "rgb(255 244 200 / 75%)";
  ctx.lineWidth = 5 * cam.zoom;
  ctx.setLineDash([34 * cam.zoom, 40 * cam.zoom]);
  pathTrack(ctx, cam, track);
  ctx.stroke();
  ctx.setLineDash([]);
  drawStartLine(ctx, cam, race);
  drawBoostPads(ctx, cam, race);
  drawLanterns(ctx, cam, race);
}

function drawStartLine(ctx, cam, race) {
  const s = race.track.samples[0];
  const angle = Math.atan2(s.ty, s.tx);
  const [cx, cy] = toScreen(cam, s.x, s.y);
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(angle);
  const cell = 23 * cam.zoom;
  for (let row = 0; row < 2; row++) {
    for (let col = -4; col < 4; col++) {
      ctx.fillStyle = (row + col) % 2 === 0 ? "#16161c" : "#ffffff";
      ctx.fillRect(row * cell - cell, col * cell, cell, cell);
    }
  }
  ctx.restore();
  // Start gantry banner.
  const [gx, gy] = toScreen(cam, s.x - s.tx * 10, s.y - s.ty * 10);
  ctx.save();
  ctx.translate(gx, gy);
  ctx.rotate(angle + Math.PI / 2);
  ctx.fillStyle = "#7c2d5e";
  ctx.fillRect(-150 * cam.zoom, -118 * cam.zoom, 300 * cam.zoom, 44 * cam.zoom);
  ctx.fillStyle = "#ffd98a";
  ctx.font = `900 ${30 * cam.zoom}px Trebuchet MS, sans-serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("PETAL DRIFT GP", 0, -95 * cam.zoom);
  ctx.restore();
}

function drawBoostPads(ctx, cam, race) {
  for (const pad of race.boostPads) {
    const [x, y] = toScreen(cam, pad.x, pad.y);
    if (x < -80 || x > VIEW_W + 80 || y < -80 || y > VIEW_H + 80) continue;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(pad.angle);
    ctx.fillStyle = "#ff9f1c";
    ctx.beginPath();
    ctx.moveTo(-34 * cam.zoom, -30 * cam.zoom);
    ctx.lineTo(16 * cam.zoom, 0);
    ctx.lineTo(-34 * cam.zoom, 30 * cam.zoom);
    ctx.lineTo(-14 * cam.zoom, 0);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#ffe29a";
    ctx.beginPath();
    ctx.moveTo(-8 * cam.zoom, -30 * cam.zoom);
    ctx.lineTo(40 * cam.zoom, 0);
    ctx.lineTo(-8 * cam.zoom, 30 * cam.zoom);
    ctx.lineTo(10 * cam.zoom, 0);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
}

function drawLanterns(ctx, cam, race) {
  for (const lantern of race.decor.lanterns) {
    const [x, y] = toScreen(cam, lantern.x, lantern.y);
    if (x < -60 || x > VIEW_W + 60 || y < -60 || y > VIEW_H + 60) continue;
    const flicker = 0.82 + 0.18 * Math.sin(race.time * 3 + lantern.phase);
    const glow = ctx.createRadialGradient(x, y, 2, x, y, 46 * cam.zoom);
    glow.addColorStop(0, `rgb(255 190 90 / ${0.5 * flicker})`);
    glow.addColorStop(1, "rgb(255 190 90 / 0)");
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(x, y, 46 * cam.zoom, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#5b3a29";
    ctx.fillRect(x - 2, y, 4, 22 * cam.zoom);
    ctx.fillStyle = "#ffb84d";
    ctx.beginPath(); ctx.ellipse(x, y - 8 * cam.zoom, 11 * cam.zoom, 14 * cam.zoom, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#ffe6a3";
    ctx.beginPath(); ctx.ellipse(x, y - 8 * cam.zoom, 6 * cam.zoom, 9 * cam.zoom, 0, 0, Math.PI * 2); ctx.fill();
  }
}

function drawItemBoxes(ctx, cam, race) {
  for (const box of race.itemRows) {
    if (box.taken > 0) continue;
    const [x, y] = toScreen(cam, box.x, box.y);
    if (x < -60 || x > VIEW_W + 60 || y < -60 || y > VIEW_H + 60) continue;
    const bob = Math.sin(race.time * 2.6 + box.phase) * 4;
    ctx.save();
    ctx.translate(x, y + bob);
    ctx.rotate(Math.sin(race.time * 1.8 + box.phase) * 0.18);
    const s = 21 * cam.zoom;
    ctx.fillStyle = "rgb(80 200 255 / 38%)";
    ctx.strokeStyle = "#bdf3ff";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(-s, -s, s * 2, s * 2, 8);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#ffffff";
    ctx.font = `900 ${30 * cam.zoom}px Trebuchet MS, sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("?", 0, 2);
    ctx.restore();
  }
  for (const peel of race.peels) {
    const [x, y] = toScreen(cam, peel.x, peel.y);
    ctx.fillStyle = "#ffd9ec";
    ctx.beginPath(); ctx.ellipse(x, y, 17 * cam.zoom, 12 * cam.zoom, 0.6, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#ff8fb8";
    ctx.beginPath(); ctx.ellipse(x, y - 4 * cam.zoom, 10 * cam.zoom, 7 * cam.zoom, 0.6, 0, Math.PI * 2); ctx.fill();
  }
  for (const plane of race.planes) {
    const [x, y] = toScreen(cam, plane.x, plane.y);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(plane.angle);
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.moveTo(26 * cam.zoom, 0);
    ctx.lineTo(-20 * cam.zoom, -15 * cam.zoom);
    ctx.lineTo(-9 * cam.zoom, 0);
    ctx.lineTo(-20 * cam.zoom, 15 * cam.zoom);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = "#c9d4e8";
    ctx.stroke();
    ctx.restore();
  }
}

export function drawKart(ctx, cam, kart, race) {
  const [x, y] = toScreen(cam, kart.x, kart.y);
  if (x < -110 || x > VIEW_W + 110 || y < -110 || y > VIEW_H + 110) return;
  const z = cam.zoom;
  // Skid marks under the kart.
  ctx.strokeStyle = "rgb(20 20 26 / 42%)";
  ctx.lineWidth = 7 * z;
  ctx.lineCap = "round";
  for (const mark of kart.skid) {
    const [mx, my] = toScreen(cam, mark.x, mark.y);
    ctx.globalAlpha = Math.min(1, mark.life);
    ctx.beginPath(); ctx.moveTo(mx, my); ctx.lineTo(mx + 3, my + 3); ctx.stroke();
  }
  ctx.globalAlpha = 1;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(kart.angle);
  ctx.scale(z, z);
  // Shadow.
  ctx.fillStyle = "rgb(0 0 0 / 28%)";
  ctx.beginPath(); ctx.ellipse(4, 9, 34, 21, 0, 0, Math.PI * 2); ctx.fill();
  // Boost flame reads before anything else.
  if (kart.boostTime > 0 || kart.starTime > 0) {
    const flame = 34 + Math.sin(race.time * 42 + kart.position) * 10;
    const grad = ctx.createLinearGradient(-26, 0, -26 - flame, 0);
    grad.addColorStop(0, "#fff3b0");
    grad.addColorStop(0.45, "#ff9f1c");
    grad.addColorStop(1, "rgb(255 70 40 / 0)");
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(-24, -10);
    ctx.lineTo(-26 - flame, 0);
    ctx.lineTo(-24, 10);
    ctx.closePath();
    ctx.fill();
  }
  // Wheels.
  ctx.fillStyle = "#191922";
  for (const [wx, wy] of [[17, -19], [17, 12], [-19, -20], [-19, 13]]) {
    ctx.beginPath(); ctx.roundRect(wx, wy, 15, 8, 3); ctx.fill();
  }
  // Body: nose, cockpit tub, rear wing.
  ctx.fillStyle = kart.color;
  ctx.beginPath();
  ctx.moveTo(34, 0);
  ctx.quadraticCurveTo(30, -15, 8, -16);
  ctx.lineTo(-22, -15);
  ctx.quadraticCurveTo(-30, 0, -22, 15);
  ctx.lineTo(8, 16);
  ctx.quadraticCurveTo(30, 15, 34, 0);
  ctx.fill();
  ctx.fillStyle = kart.dark;
  ctx.beginPath(); ctx.roundRect(-30, -20, 10, 40, 4); ctx.fill();
  ctx.fillStyle = "rgb(255 255 255 / 85%)";
  ctx.beginPath(); ctx.roundRect(6, -5, 22, 10, 5); ctx.fill();
  ctx.fillStyle = kart.dark;
  ctx.beginPath(); ctx.ellipse(-4, 0, 15, 12, 0, 0, Math.PI * 2); ctx.fill();
  // Driver helmet with a stripe.
  ctx.fillStyle = kart.helmet;
  ctx.beginPath(); ctx.arc(-4, 0, 10.5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = kart.color;
  ctx.beginPath(); ctx.roundRect(-14, -3.4, 21, 6.8, 3); ctx.fill();
  ctx.restore();
  // Drift sparks: blue, then orange at full charge.
  if (kart.drifting !== 0 && kart.driftCharge > 0.12) {
    ctx.fillStyle = kart.driftCharge > 0.85 ? "#ff9f1c" : "#57c8ff";
    for (let i = 0; i < 7; i++) {
      const a = race.time * 9 + i * 0.9 + kart.position;
      const sx = x - Math.cos(kart.angle) * 24 * z + Math.cos(a) * 17 * z;
      const sy = y - Math.sin(kart.angle) * 24 * z + Math.sin(a) * 13 * z;
      ctx.beginPath(); ctx.arc(sx, sy, (2.6 + (i % 3)) * z, 0, Math.PI * 2); ctx.fill();
    }
  }
  if (kart.shieldTime > 0) {
    ctx.strokeStyle = "rgb(140 230 255 / 85%)";
    ctx.fillStyle = "rgb(140 230 255 / 16%)";
    ctx.lineWidth = 3.5;
    ctx.beginPath(); ctx.arc(x, y, 46 * z, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  }
  if (kart.starTime > 0) {
    ctx.fillStyle = "#ffe45e";
    for (let i = 0; i < 5; i++) {
      const a = race.time * 5 + (i * Math.PI * 2) / 5;
      ctx.beginPath();
      ctx.arc(x + Math.cos(a) * 44 * z, y + Math.sin(a) * 34 * z, 5 * z, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  if (kart.spinTime > 0) {
    ctx.fillStyle = "#ffe45e";
    ctx.font = `900 ${24 * z}px Trebuchet MS, sans-serif`;
    ctx.textAlign = "center";
    ctx.fillText("✦ ✦ ✦", x, y - 48 * z);
  }
  // Name plate, and a marker over the player.
  ctx.font = `800 ${15 * z}px Trebuchet MS, sans-serif`;
  ctx.textAlign = "center";
  ctx.fillStyle = "rgb(16 18 40 / 62%)";
  const label = kart.isPlayer ? "YOU" : kart.name.toUpperCase();
  const w = ctx.measureText(label).width + 16;
  ctx.beginPath(); ctx.roundRect(x - w / 2, y - 58 * z, w, 21 * z, 10); ctx.fill();
  ctx.fillStyle = kart.isPlayer ? "#ffd94d" : "#ffffff";
  ctx.fillText(label, x, y - 42 * z);
  if (kart.isPlayer) {
    ctx.fillStyle = "#ffd94d";
    ctx.beginPath();
    ctx.moveTo(x, y - 64 * z + Math.sin(race.time * 5) * 3);
    ctx.lineTo(x - 9 * z, y - 78 * z);
    ctx.lineTo(x + 9 * z, y - 78 * z);
    ctx.closePath();
    ctx.fill();
  }
}

function drawPetals(ctx, race) {
  ctx.fillStyle = "rgb(255 183 213 / 75%)";
  for (let i = 0; i < 42; i++) {
    const speed = 26 + (i % 5) * 9;
    const x = ((i * 173 + race.time * speed) % (VIEW_W + 80)) - 40;
    const y = ((i * 97 + race.time * (14 + (i % 4) * 6)) % (VIEW_H + 60)) - 30;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(race.time * (0.8 + (i % 3) * 0.4) + i);
    ctx.beginPath(); ctx.ellipse(0, 0, 6, 3.4, 0, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
}

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = "rgb(17 20 52 / 78%)";
  ctx.strokeStyle = "rgb(255 214 150 / 65%)";
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 16); ctx.fill(); ctx.stroke();
}

function formatTime(seconds) {
  const m = Math.floor(seconds / 60);
  const s = seconds - m * 60;
  return `${m}:${s.toFixed(2).padStart(5, "0")}`;
}

function drawMinimap(ctx, race) {
  const x = VIEW_W - 252;
  const y = VIEW_H - 252;
  panel(ctx, x, y, 232, 232);
  const scale = 0.072;
  const ox = x + 116;
  const oy = y + 138;
  ctx.strokeStyle = "rgb(255 255 255 / 88%)";
  ctx.lineWidth = 13;
  ctx.lineJoin = "round";
  ctx.beginPath();
  race.track.samples.forEach((s, i) => {
    const mx = ox + s.x * scale;
    const my = oy + s.y * scale;
    if (i === 0) ctx.moveTo(mx, my);
    else ctx.lineTo(mx, my);
  });
  ctx.closePath();
  ctx.stroke();
  ctx.strokeStyle = "#565c6e";
  ctx.lineWidth = 8;
  ctx.stroke();
  for (const kart of race.karts) {
    ctx.fillStyle = kart.color;
    ctx.strokeStyle = kart.isPlayer ? "#ffffff" : "rgb(0 0 0 / 45%)";
    ctx.lineWidth = kart.isPlayer ? 3 : 1.5;
    ctx.beginPath();
    ctx.arc(ox + kart.x * scale, oy + kart.y * scale, kart.isPlayer ? 8 : 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  ctx.fillStyle = "#ffd98a";
  ctx.font = "800 14px Trebuchet MS, sans-serif";
  ctx.textAlign = "left";
  ctx.fillText("BLOSSOM BEND", x + 16, y + 24);
}

function drawHud(ctx, race) {
  const p = race.player;
  // Position + lap, top left.
  panel(ctx, 18, 18, 292, 104);
  ctx.textAlign = "left";
  ctx.fillStyle = "#ffd94d";
  ctx.font = "900 52px Trebuchet MS, sans-serif";
  const suffix = ["st", "nd", "rd"][p.position - 1] || "th";
  ctx.fillText(`${p.position}${suffix}`, 36, 82);
  ctx.fillStyle = "#ffffff";
  ctx.font = "900 30px Trebuchet MS, sans-serif";
  ctx.fillText(`LAP ${Math.min(TOTAL_LAPS, p.lap)}/${TOTAL_LAPS}`, 158, 58);
  ctx.fillStyle = "#cdd6ff";
  ctx.font = "700 19px Trebuchet MS, sans-serif";
  ctx.fillText(formatTime(race.time), 158, 90);
  // Item slot, top right.
  panel(ctx, VIEW_W - 270, 18, 252, 104);
  ctx.fillStyle = "#ffd98a";
  ctx.font = "800 15px Trebuchet MS, sans-serif";
  ctx.fillText("ITEM · SPACE", VIEW_W - 248, 46);
  ctx.fillStyle = p.item ? "#ffffff" : "rgb(255 255 255 / 45%)";
  ctx.font = "900 27px Trebuchet MS, sans-serif";
  ctx.fillText(p.item ? ITEM_LABEL[p.item] : "— empty —", VIEW_W - 248, 86);
  // Speed + drift charge, bottom left.
  panel(ctx, 18, VIEW_H - 122, 252, 104);
  ctx.fillStyle = "#ffffff";
  ctx.font = "900 42px Trebuchet MS, sans-serif";
  ctx.fillText(`${Math.round(Math.abs(p.speed) * 0.36)}`, 36, VIEW_H - 62);
  ctx.font = "800 17px Trebuchet MS, sans-serif";
  ctx.fillStyle = "#cdd6ff";
  ctx.fillText("km/h", 132, VIEW_H - 62);
  ctx.fillStyle = "rgb(255 255 255 / 22%)";
  ctx.beginPath(); ctx.roundRect(36, VIEW_H - 46, 214, 13, 7); ctx.fill();
  ctx.fillStyle = p.driftCharge > 0.85 ? "#ff9f1c" : "#57c8ff";
  ctx.beginPath();
  ctx.roundRect(36, VIEW_H - 46, 214 * Math.min(1, p.driftCharge / 0.9), 13, 7);
  ctx.fill();
  ctx.fillStyle = "#ffd98a";
  ctx.font = "800 13px Trebuchet MS, sans-serif";
  ctx.fillText("DRIFT BOOST", 182, VIEW_H - 62);
  drawMinimap(ctx, race);
  // Centre announcements: countdown, lap calls, item hits.
  if (race.banner && race.bannerTime > 0) {
    ctx.save();
    ctx.globalAlpha = Math.min(1, race.bannerTime * 2);
    ctx.textAlign = "center";
    ctx.font = "900 92px Trebuchet MS, sans-serif";
    ctx.lineWidth = 12;
    ctx.strokeStyle = "rgb(60 16 64 / 85%)";
    ctx.strokeText(race.banner, VIEW_W / 2, 190);
    ctx.fillStyle = "#ffd94d";
    ctx.fillText(race.banner, VIEW_W / 2, 190);
    ctx.restore();
  }
  if (race.message && race.messageTime > 0) {
    ctx.save();
    ctx.globalAlpha = Math.min(1, race.messageTime * 2);
    ctx.textAlign = "center";
    ctx.font = "900 34px Trebuchet MS, sans-serif";
    ctx.lineWidth = 8;
    ctx.strokeStyle = "rgb(17 20 52 / 85%)";
    ctx.strokeText(race.message, VIEW_W / 2, VIEW_H - 150);
    ctx.fillStyle = "#ffffff";
    ctx.fillText(race.message, VIEW_W / 2, VIEW_H - 150);
    ctx.restore();
  }
  if (race.paused) {
    ctx.fillStyle = "rgb(10 12 36 / 55%)";
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    ctx.fillStyle = "#ffffff";
    ctx.font = "900 64px Trebuchet MS, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("PAUSED", VIEW_W / 2, VIEW_H / 2);
    ctx.font = "700 22px Trebuchet MS, sans-serif";
    ctx.fillText("Press P to keep racing", VIEW_W / 2, VIEW_H / 2 + 44);
  }
}

export function drawRace(ctx, race) {
  const cam = cameraFor(race);
  drawGround(ctx, cam, race);
  drawTrackSurface(ctx, cam, race);
  drawItemBoxes(ctx, cam, race);
  const sorted = [...race.karts].sort((a, b) => a.y - b.y);
  for (const kart of sorted) drawKart(ctx, cam, kart, race);
  drawPetals(ctx, race);
  drawHud(ctx, race);
}
