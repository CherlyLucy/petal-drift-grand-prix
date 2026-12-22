// Race-wide tuning: one place for lap count, kart colours and item odds.
export const VIEW_W = 1280;
export const VIEW_H = 800;
export const TOTAL_LAPS = 3;
export const TRACK_HALF_WIDTH = 92;

export const RACERS = [
  { name: "You", color: "#ffcf3f", dark: "#b97b12", helmet: "#fff3d6" },
  { name: "Momo", color: "#ff5d8f", dark: "#a92c55", helmet: "#ffe3ee" },
  { name: "Pip", color: "#39c2d7", dark: "#177184", helmet: "#dcfbff" },
  { name: "Suki", color: "#8b6ff0", dark: "#5136a8", helmet: "#eee8ff" },
  { name: "Bram", color: "#5ec962", dark: "#2c7a34", helmet: "#e4ffd9" },
  { name: "Noor", color: "#ff8a3d", dark: "#b04e12", helmet: "#ffecd9" },
  { name: "Tilly", color: "#4d7cff", dark: "#2749a8", helmet: "#e1eaff" },
  { name: "Gus", color: "#e5484d", dark: "#8f2226", helmet: "#ffe1e1" },
];

// Comeback odds by race position: leaders mostly draw defence,
// the back of the field draws the race-changing items.
export const ITEM_TABLE = [
  ["shield", "peel", "boost"],
  ["shield", "peel", "boost", "boost"],
  ["boost", "peel", "shield", "plane"],
  ["boost", "plane", "shield", "peel"],
  ["boost", "boost", "plane", "shield"],
  ["plane", "boost", "boost", "star"],
  ["plane", "star", "boost", "boost"],
  ["star", "plane", "boost", "boost"],
];

export const ITEM_LABEL = {
  boost: "Lantern Boost",
  shield: "Bubble Shield",
  peel: "Mochi Peel",
  plane: "Paper Plane",
  star: "Firework Star",
};
