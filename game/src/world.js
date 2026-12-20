// The Solstice Archipelago: deterministic islands, a lit harbour city,
// a volcano, a runway strip and the dawn-patrol ring course.

export const RUNWAY = { x: 0, z: -1900, length: 760, width: 96, height: 44, heading: 0 };

const ISLANDS = [
  { x: 0, z: 1050, r: 950, h: 78 },
  { x: -80, z: -150, r: 1180, h: 165 },
  { x: 720, z: -980, r: 850, h: 470 },
  { x: -1020, z: -1380, r: 780, h: 390 },
  { x: 980, z: 620, r: 640, h: 205 },
  { x: -1080, z: 520, r: 700, h: 155 },
  { x: 0, z: -1950, r: 860, h: 62 },
  { x: 1450, z: -1750, r: 620, h: 260 },
  { x: -1550, z: -500, r: 560, h: 190 },
];

export function hash2(x, z) {
  let n = Math.sin(x * 127.1 + z * 311.7) * 43758.5453;
  return n - Math.floor(n);
}

function ridgeNoise(x, z) {
  return Math.sin(x * 0.0042 + Math.sin(z * 0.0031) * 2.1) * 0.5
       + Math.sin(z * 0.0053 + Math.sin(x * 0.0027) * 1.7) * 0.35
       + Math.sin((x + z) * 0.011) * 0.15;
}

export function terrainHeight(x, z) {
  let h = -26;
  for (const isle of ISLANDS) {
    const dx = x - isle.x, dz = z - isle.z;
    const d2 = (dx * dx + dz * dz) / (isle.r * isle.r);
    if (d2 < 2.6) h = Math.max(h, isle.h * Math.exp(-d2 * 1.55) - 18);
  }
  if (h > 4) h += ridgeNoise(x, z) * Math.min(64, h * 0.34);
  // Flatten the airfield plateau so the strip sits on honest ground.
  const rx = Math.abs(x - RUNWAY.x), rz = Math.abs(z - RUNWAY.z);
  if (rx < 260 && rz < 560) {
    const blend = Math.max(0, 1 - Math.max(rx / 260, rz / 560));
    h = h * (1 - blend) + RUNWAY.height * blend;
  }
  return h;
}

export const RINGS = [
  { x: 0, y: 218, z: 420, r: 58, name: "Harbour Gate" },
  { x: -430, y: 250, z: -160, r: 56, name: "City Lights" },
  { x: 180, y: 330, z: -560, r: 56, name: "Ridge Runner" },
  { x: 720, y: 520, z: -980, r: 60, name: "Summit Ring" },
  { x: -240, y: 390, z: -1180, r: 56, name: "Volcano Shoulder" },
  { x: -1020, y: 455, z: -1380, r: 60, name: "Crater Crown" },
  { x: -420, y: 300, z: -1720, r: 56, name: "Dusk Descent" },
  { x: 0, y: 190, z: -1420, r: 58, name: "Final Approach" },
];

export const MAIL_PODS = [
  { x: -210, y: 205, z: 760 }, { x: 330, y: 265, z: 60 },
  { x: -640, y: 300, z: -420 }, { x: 430, y: 430, z: -800 },
  { x: -560, y: 360, z: -1050 }, { x: 260, y: 250, z: -1560 },
];

// Harbour city blocks on the west coast of the main island.
export const BUILDINGS = (() => {
  const blocks = [];
  for (let i = 0; i < 150; i++) {
    const gx = -760 + (i % 15) * 62 + hash2(i, 7) * 26;
    const gz = -430 + Math.floor(i / 15) * 74 + hash2(i, 13) * 30;
    const shore = terrainHeight(gx, gz);
    if (shore < 6 || shore > 120) continue;
    const tall = 34 + hash2(i, 29) * hash2(i, 31) * 150;
    blocks.push({ x: gx, z: gz, w: 30 + hash2(i, 3) * 22, d: 30 + hash2(i, 5) * 22, h: tall, base: Math.max(8, shore - 4), seed: i });
  }
  return blocks;
})();

export const CLOUDS = (() => {
  const puffs = [];
  for (let i = 0; i < 90; i++) {
    puffs.push({
      x: -2400 + hash2(i, 41) * 4800,
      y: 340 + hash2(i, 43) * 260,
      z: -2800 + hash2(i, 47) * 4800,
      s: 90 + hash2(i, 53) * 190,
    });
  }
  return puffs;
})();

export const TREES = (() => {
  const trees = [];
  for (let i = 0; i < 700; i++) {
    const x = -2100 + hash2(i, 61) * 4200;
    const z = -2600 + hash2(i, 67) * 4400;
    const h = terrainHeight(x, z);
    if (h > 16 && h < 250) trees.push({ x, z, y: h, s: 9 + hash2(i, 71) * 13 });
  }
  return trees;
})();

export function ringNormal(index) {
  const a = RINGS[Math.max(0, index - 1)];
  const b = RINGS[Math.min(RINGS.length - 1, index + 1)];
  const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z;
  const len = Math.hypot(dx, dy, dz) || 1;
  return { x: dx / len, y: dy / len, z: dz / len };
}
