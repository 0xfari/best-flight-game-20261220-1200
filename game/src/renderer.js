// Software 3D renderer: painter-sorted terrain heightfield, ocean glints,
// lit city blocks, glowing course rings, runway, clouds and aurora ribbons.
import { BUILDINGS, CLOUDS, MAIL_PODS, RINGS, RUNWAY, TREES, hash2, ringNormal, terrainHeight } from "./world.js";

export const SKIES = {
  dawn: { top: "#2b3a6e", mid: "#7a5aa0", low: "#ff9e5e", sun: "#ffd98a", fog: "rgba(255,170,110,", amb: 1 },
  day: { top: "#2f7fd0", mid: "#7ec3ee", low: "#dff3ff", sun: "#fff6d8", fog: "rgba(200,230,250,", amb: 1.08 },
  dusk: { top: "#141a3d", mid: "#4a2f6e", low: "#c7517a", sun: "#ffb0c8", fog: "rgba(150,90,140,", amb: 0.72 },
};

export function makeCamera(plane, cockpit) {
  const fwd = { x: Math.sin(plane.heading), z: -Math.cos(plane.heading) };
  const lookPitch = plane.pitch * 0.55 - (cockpit ? 0.02 : 0.10);
  const cam = cockpit
    ? { x: plane.x, y: plane.y + 3, z: plane.z }
    : { x: plane.x - fwd.x * 46, y: plane.y + 15, z: plane.z - fwd.z * 46 };
  const f = { x: fwd.x * Math.cos(lookPitch), y: Math.sin(lookPitch), z: fwd.z * Math.cos(lookPitch) };
  const r = { x: Math.cos(plane.heading), y: 0, z: Math.sin(plane.heading) };
  const u = {
    x: r.y * f.z - r.z * f.y,
    y: r.z * f.x - r.x * f.z,
    z: r.x * f.y - r.y * f.x,
  };
  return { cam, f, r, u, roll: plane.roll * (cockpit ? 0.92 : 0.55) };
}

export function projector(camera, w, h) {
  const focal = h * 1.05;
  const cosR = Math.cos(-camera.roll), sinR = Math.sin(-camera.roll);
  return (x, y, z) => {
    const dx = x - camera.cam.x, dy = y - camera.cam.y, dz = z - camera.cam.z;
    const depth = dx * camera.f.x + dy * camera.f.y + dz * camera.f.z;
    if (depth < 4) return null;
    let sx = (dx * camera.r.x + dy * camera.r.y + dz * camera.r.z) / depth;
    let sy = (dx * camera.u.x + dy * camera.u.y + dz * camera.u.z) / depth;
    const rx = sx * cosR - sy * sinR;
    const ry = sx * sinR + sy * cosR;
    return { x: w / 2 + rx * focal, y: h / 2 - ry * focal, depth, scale: focal / depth };
  };
}

export function drawSky(ctx, w, h, plane, skyName, time) {
  const sky = SKIES[skyName] || SKIES.dawn;
  const grad = ctx.createLinearGradient(0, 0, 0, h * 0.78);
  grad.addColorStop(0, sky.top);
  grad.addColorStop(0.52, sky.mid);
  grad.addColorStop(0.82, sky.low);
  grad.addColorStop(1, sky.low);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);
  if (skyName !== "day") {
    for (let i = 0; i < 130; i++) {
      const sx = hash2(i, 97) * w, sy = hash2(i, 101) * h * 0.42;
      ctx.fillStyle = `rgba(255,255,255,${0.25 + hash2(i, 103) * 0.65})`;
      ctx.fillRect(sx, sy, 2, 2);
    }
  }
  // Sun low over the harbour, offset by heading so turns feel real.
  const sunAngle = ((plane.heading + Math.PI * 0.78) % (Math.PI * 2)) - Math.PI;
  const sunX = w / 2 - Math.sin(sunAngle) * w * 0.62;
  const sunY = h * (skyName === "day" ? 0.2 : 0.42);
  if (Math.abs(sunAngle) < 1.5) {
    const glow = ctx.createRadialGradient(sunX, sunY, 0, sunX, sunY, h * 0.42);
    glow.addColorStop(0, sky.sun);
    glow.addColorStop(0.14, "rgba(255,205,130,0.75)");
    glow.addColorStop(1, "rgba(255,170,110,0)");
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = "#fff3cf";
    ctx.beginPath(); ctx.arc(sunX, sunY, h * 0.045, 0, Math.PI * 2); ctx.fill();
  }
  if (skyName === "dusk") drawAurora(ctx, w, h, time);
}

function drawAurora(ctx, w, h, time) {
  for (let band = 0; band < 3; band++) {
    ctx.beginPath();
    for (let x = 0; x <= w; x += 24) {
      const y = h * (0.1 + band * 0.055) + Math.sin(x * 0.006 + time * 0.35 + band * 1.7) * h * 0.045;
      if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    for (let x = w; x >= 0; x -= 24) {
      const y = h * (0.24 + band * 0.055) + Math.sin(x * 0.006 + time * 0.35 + band * 1.7) * h * 0.045;
      ctx.lineTo(x, y);
    }
    ctx.closePath();
    const g = ctx.createLinearGradient(0, h * 0.05, 0, h * 0.34);
    g.addColorStop(0, "rgba(90,255,190,0)");
    g.addColorStop(0.45, `rgba(90,255,190,${0.36 - band * 0.07})`);
    g.addColorStop(1, "rgba(150,90,255,0)");
    ctx.fillStyle = g;
    ctx.fill();
  }
}

function shade(hex, f) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.min(255, ((n >> 16) & 255) * f);
  const g = Math.min(255, ((n >> 8) & 255) * f);
  const b = Math.min(255, (n & 255) * f);
  return `rgb(${r | 0},${g | 0},${b | 0})`;
}

function terrainColor(hgt, slope, x, z, sky) {
  let base;
  if (hgt < 1) base = "#1d5f86";
  else if (hgt < 9) base = "#e6cf9a";
  else if (hgt < 70) base = hash2(x >> 6, z >> 6) > 0.55 ? "#4d8f4a" : "#67a854";
  else if (hgt < 170) base = hash2(x >> 6, z >> 6) > 0.5 ? "#3d7a44" : "#558c4e";
  else if (hgt < 290) base = "#6d7a58";
  else if (hgt < 370) base = "#7a6a63";
  else base = "#f2eef2";
  const light = (0.72 + Math.max(0, 0.5 - slope) * 0.75) * sky.amb;
  return shade(base, light);
}

export function drawTerrain(ctx, project, plane, skyName, time) {
  const sky = SKIES[skyName] || SKIES.dawn;
  const step = 115, radius = 2550;
  const cx = Math.round(plane.x / step) * step;
  const cz = Math.round(plane.z / step) * step;
  const cells = [];
  for (let gx = cx - radius; gx < cx + radius; gx += step) {
    for (let gz = cz - radius; gz < cz + radius; gz += step) {
      const mx = gx + step / 2, mz = gz + step / 2;
      const dist = Math.hypot(mx - plane.x, mz - plane.z);
      if (dist > radius) continue;
      cells.push({ gx, gz, dist });
    }
  }
  cells.sort((a, b) => b.dist - a.dist);
  for (const cell of cells) {
    const { gx, gz } = cell;
    const corners = [
      [gx, gz], [gx + step, gz], [gx + step, gz + step], [gx, gz + step],
    ].map(([x, z]) => {
      const y = Math.max(0, terrainHeight(x, z));
      return { p: project(x, y, z), y, x, z };
    });
    if (corners.some((c) => !c.p)) continue;
    const avgY = corners.reduce((s, c) => s + c.y, 0) / 4;
    const slope = Math.max(...corners.map((c) => c.y)) - Math.min(...corners.map((c) => c.y));
    ctx.beginPath();
    corners.forEach((c, i) => (i === 0 ? ctx.moveTo(c.p.x, c.p.y) : ctx.lineTo(c.p.x, c.p.y)));
    ctx.closePath();
    if (avgY < 1.5) {
      const glint = hash2(gx >> 4, gz >> 4);
      const wave = 0.5 + 0.5 * Math.sin(time * 1.6 + gx * 0.02 + gz * 0.017);
      ctx.fillStyle = shade(glint > 0.86 ? "#3f9db8" : "#1d5f86", (0.82 + wave * 0.3) * sky.amb);
    } else {
      ctx.fillStyle = terrainColor(avgY, slope / step, gx, gz, sky);
    }
    ctx.fill();
    const fogA = Math.max(0, (cell.dist - 1300) / 1500) * 0.55;
    if (fogA > 0.02) {
      ctx.fillStyle = sky.fog + fogA.toFixed(3) + ")";
      ctx.fill();
    }
  }
}

export function drawRunway(ctx, project, time) {
  const hw = RUNWAY.width / 2, hl = RUNWAY.length / 2, y = RUNWAY.height + 1.5;
  const quad = (x0, z0, x1, z1, fill) => {
    const pts = [[x0, z0], [x1, z0], [x1, z1], [x0, z1]].map(([x, z]) => project(x, y, z));
    if (pts.some((p) => !p)) return;
    ctx.beginPath();
    pts.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
  };
  quad(-hw - 26, RUNWAY.z - hl - 30, hw + 26, RUNWAY.z + hl + 30, "#8a8f7a");
  quad(-hw, RUNWAY.z - hl, hw, RUNWAY.z + hl, "#2e3242");
  quad(-hw, RUNWAY.z - hl, -hw + 5, RUNWAY.z + hl, "#f5f2e8");
  quad(hw - 5, RUNWAY.z - hl, hw, RUNWAY.z + hl, "#f5f2e8");
  for (let i = 0; i < 11; i++) {
    const z = RUNWAY.z - hl + 40 + i * 66;
    quad(-3.4, z, 3.4, z + 34, "#ffd94d");
  }
  for (let i = -3; i <= 3; i++) {
    if (i === 0) continue;
    quad(i * 12 - 3.4, RUNWAY.z + hl - 64, i * 12 + 3.4, RUNWAY.z + hl - 8, "#ffffff");
  }
  // Edge lights and approach strobes, chasing toward the threshold.
  for (let i = 0; i <= 12; i++) {
    const z = RUNWAY.z - hl + (i / 12) * RUNWAY.length;
    for (const side of [-1, 1]) {
      const p = project(side * (hw + 9), y + 2, z);
      if (!p) continue;
      const r = Math.max(1.6, p.scale * 2.4);
      ctx.fillStyle = "#ffe9a8";
      ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, Math.PI * 2); ctx.fill();
    }
  }
  for (let i = 0; i < 6; i++) {
    const z = RUNWAY.z + hl + 60 + i * 55;
    const p = project(0, y + 2, z);
    if (!p) continue;
    const on = (time * 2.2 - i * 0.18) % 1 < 0.3;
    ctx.fillStyle = on ? "#ffffff" : "rgba(255,255,255,0.35)";
    ctx.beginPath(); ctx.arc(p.x, p.y, Math.max(2, p.scale * (on ? 4.4 : 2.4)), 0, Math.PI * 2); ctx.fill();
  }
  // Tower and hangars beside the strip.
  drawBox(ctx, project, 215, RUNWAY.height, RUNWAY.z + 120, 34, 88, 34, "#d8dce8", "#8d94ad", 99);
  drawBox(ctx, project, -235, RUNWAY.height, RUNWAY.z - 60, 110, 42, 70, "#b8576a", "#7e3a4a", 98);
  drawBox(ctx, project, -235, RUNWAY.height, RUNWAY.z + 90, 110, 42, 70, "#5e7fa8", "#3e5878", 97);
}

function drawBox(ctx, project, x, base, z, w, h, d, face, side, seed) {
  const hw = w / 2, hd = d / 2, top = base + h;
  const c = [
    project(x - hw, base, z - hd), project(x + hw, base, z - hd),
    project(x + hw, base, z + hd), project(x - hw, base, z + hd),
    project(x - hw, top, z - hd), project(x + hw, top, z - hd),
    project(x + hw, top, z + hd), project(x - hw, top, z + hd),
  ];
  if (c.some((p) => !p)) return null;
  const poly = (idx, fill) => {
    ctx.beginPath();
    idx.forEach((i, j) => (j === 0 ? ctx.moveTo(c[i].x, c[i].y) : ctx.lineTo(c[i].x, c[i].y)));
    ctx.closePath(); ctx.fillStyle = fill; ctx.fill();
  };
  poly([3, 2, 6, 7], face);
  poly([1, 2, 6, 5], side);
  poly([4, 5, 6, 7], shade(face, 1.18));
  return c;
}

export function drawCity(ctx, project, plane, skyName, time) {
  const sorted = [...BUILDINGS].sort((a, b) =>
    Math.hypot(b.x - plane.x, b.z - plane.z) - Math.hypot(a.x - plane.x, a.z - plane.z));
  for (const b of sorted) {
    const dist = Math.hypot(b.x - plane.x, b.z - plane.z);
    if (dist > 2400) continue;
    const lit = skyName !== "day";
    const face = lit ? "#3a3f5e" : "#c9c2b4";
    const side = lit ? "#2a2e48" : "#a89f8e";
    const c = drawBox(ctx, project, b.x, b.base, b.z, b.w, b.h, b.d, face, side, b.seed);
    if (!c || dist > 1500) continue;
    // Window grid on the south face, warm at dawn and dusk.
    const rows = Math.max(2, Math.floor(b.h / 17));
    const cols = 4;
    for (let row = 0; row < rows; row++) {
      for (let col = 0; col < cols; col++) {
        if (hash2(b.seed * 31 + row, col * 7) < (lit ? 0.42 : 0.72)) continue;
        const fx = (col + 0.5) / cols, fy = (row + 0.5) / rows;
        const bx = c[3].x + (c[2].x - c[3].x) * fx;
        const by = c[3].y + (c[2].y - c[3].y) * fx;
        const tx = c[7].x + (c[6].x - c[7].x) * fx;
        const ty = c[7].y + (c[6].y - c[7].y) * fx;
        const wx = bx + (tx - bx) * fy, wy = by + (ty - by) * fy;
        const s = Math.max(1.1, c[3].scale * 2.6);
        ctx.fillStyle = lit ? "rgba(255,205,120,0.95)" : "rgba(90,130,170,0.8)";
        ctx.fillRect(wx - s / 2, wy - s / 2, s, s * 1.25);
      }
    }
    if (b.h > 130 && (time + b.seed * 0.13) % 1.6 < 0.18) {
      const p = project(b.x, b.base + b.h + 4, b.z);
      if (p) {
        ctx.fillStyle = "#ff4d4d";
        ctx.beginPath(); ctx.arc(p.x, p.y, Math.max(2, p.scale * 3), 0, Math.PI * 2); ctx.fill();
      }
    }
  }
}

export function drawTrees(ctx, project, plane) {
  for (const tree of TREES) {
    const dist = Math.hypot(tree.x - plane.x, tree.z - plane.z);
    if (dist > 1250) continue;
    const base = project(tree.x, tree.y, tree.z);
    const tip = project(tree.x, tree.y + tree.s, tree.z);
    if (!base || !tip) continue;
    const wdt = Math.max(1.4, base.scale * tree.s * 0.34);
    ctx.fillStyle = "#24522e";
    ctx.beginPath();
    ctx.moveTo(base.x - wdt, base.y);
    ctx.lineTo(tip.x, tip.y);
    ctx.lineTo(base.x + wdt, base.y);
    ctx.closePath(); ctx.fill();
  }
}

export function drawRings(ctx, project, activeIndex, time, cleared) {
  RINGS.forEach((ring, i) => {
    const n = ringNormal(i);
    const side = { x: -n.z, y: 0, z: n.x };
    const sl = Math.hypot(side.x, side.z) || 1;
    side.x /= sl; side.z /= sl;
    const up = {
      x: n.y * side.z - n.z * side.y,
      y: n.z * side.x - n.x * side.z,
      z: n.x * side.y - n.y * side.x,
    };
    const pts = [];
    for (let k = 0; k <= 40; k++) {
      const a = (k / 40) * Math.PI * 2;
      const px = ring.x + (side.x * Math.cos(a) + up.x * Math.sin(a)) * ring.r;
      const py = ring.y + (side.y * Math.cos(a) + up.y * Math.sin(a)) * ring.r;
      const pz = ring.z + (side.z * Math.cos(a) + up.z * Math.sin(a)) * ring.r;
      pts.push(project(px, py, pz));
    }
    if (pts.some((p) => !p)) return;
    const isActive = i === activeIndex;
    const done = cleared.has(i);
    const pulse = isActive ? 0.75 + 0.25 * Math.sin(time * 5) : 1;
    ctx.beginPath();
    pts.forEach((p, j) => (j === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
    ctx.closePath();
    ctx.strokeStyle = done ? "rgba(120,255,170,0.55)" : isActive ? `rgba(255,190,70,${pulse})` : "rgba(110,220,255,0.5)";
    ctx.lineWidth = Math.max(2, pts[0].scale * (isActive ? 5.2 : 3));
    ctx.shadowColor = isActive ? "#ffb84d" : "#6edcff";
    ctx.shadowBlur = isActive ? 22 : 8;
    ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = "rgba(255,255,255,0.9)";
    ctx.lineWidth = Math.max(1, pts[0].scale * 1.4);
    ctx.stroke();
    // Chevron markers around the active ring.
    if (isActive) {
      for (let k = 0; k < 4; k++) {
        const p = pts[k * 10];
        ctx.fillStyle = "#ffd94d";
        ctx.beginPath(); ctx.arc(p.x, p.y, Math.max(3, p.scale * 4.5), 0, Math.PI * 2); ctx.fill();
      }
    }
  });
}

export function drawPods(ctx, project, taken, time) {
  MAIL_PODS.forEach((pod, i) => {
    if (taken.has(i)) return;
    const bob = Math.sin(time * 2.4 + i * 1.9) * 5;
    const p = project(pod.x, pod.y + bob, pod.z);
    if (!p) return;
    const s = Math.max(3, p.scale * 11);
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(Math.sin(time * 1.8 + i) * 0.3);
    ctx.fillStyle = "#ffcf4d";
    ctx.strokeStyle = "#8a5a12";
    ctx.lineWidth = Math.max(1, s * 0.09);
    ctx.beginPath(); ctx.rect(-s, -s * 0.66, s * 2, s * 1.32); ctx.fill(); ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-s, -s * 0.66); ctx.lineTo(0, s * 0.18); ctx.lineTo(s, -s * 0.66);
    ctx.stroke();
    ctx.restore();
    const glow = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, s * 2.6);
    glow.addColorStop(0, "rgba(255,210,90,0.4)");
    glow.addColorStop(1, "rgba(255,210,90,0)");
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(p.x, p.y, s * 2.6, 0, Math.PI * 2); ctx.fill();
  });
}

export function drawClouds(ctx, project, plane, skyName) {
  const sorted = [...CLOUDS].sort((a, b) =>
    Math.hypot(b.x - plane.x, b.z - plane.z) - Math.hypot(a.x - plane.x, a.z - plane.z));
  for (const cloud of sorted) {
    const dist = Math.hypot(cloud.x - plane.x, cloud.z - plane.z);
    if (dist > 2900 || dist < 300) continue;
    const p = project(cloud.x, cloud.y, cloud.z);
    if (!p) continue;
    const s = p.scale * cloud.s;
    if (s < 4) continue;
    const tint = skyName === "dusk" ? "rgba(190,150,205," : skyName === "day" ? "rgba(255,255,255," : "rgba(255,225,205,";
    for (let i = 0; i < 5; i++) {
      const ox = (hash2(cloud.x, i) - 0.5) * s * 1.5;
      const oy = (hash2(cloud.z, i) - 0.5) * s * 0.34;
      const r = s * (0.34 + hash2(i, cloud.y) * 0.3);
      const g = ctx.createRadialGradient(p.x + ox, p.y + oy, 0, p.x + ox, p.y + oy, r);
      g.addColorStop(0, tint + "0.52)");
      g.addColorStop(1, tint + "0)");
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(p.x + ox, p.y + oy, r, 0, Math.PI * 2); ctx.fill();
    }
  }
}

export function drawTraffic(ctx, project, time) {
  // A rival mail plane circling the summit and a skein of dawn birds.
  const a = time * 0.11;
  const px = 720 + Math.cos(a) * 620, pz = -980 + Math.sin(a) * 620, py = 560 + Math.sin(time * 0.7) * 18;
  const p = project(px, py, pz);
  if (p && p.scale > 0.14) {
    const s = p.scale * 26;
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(Math.sin(a) * 0.5);
    ctx.fillStyle = "#20304e";
    ctx.beginPath();
    ctx.moveTo(-s * 1.7, s * 0.24); ctx.lineTo(0, -s * 0.2); ctx.lineTo(s * 1.7, s * 0.24);
    ctx.lineTo(s * 0.3, s * 0.42); ctx.lineTo(-s * 0.3, s * 0.42);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = "#ff4d4d";
    ctx.beginPath(); ctx.arc(-s * 1.7, s * 0.24, Math.max(1.5, s * 0.09), 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#37e08b";
    ctx.beginPath(); ctx.arc(s * 1.7, s * 0.24, Math.max(1.5, s * 0.09), 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
  for (let i = 0; i < 9; i++) {
    const bx = -300 + i * 36 + Math.sin(time * 0.4 + i) * 22;
    const bz = 180 - Math.abs(i - 4) * 30;
    const by = 330 + Math.sin(time * 2.2 + i * 1.3) * 6;
    const bp = project(bx, by, bz);
    if (!bp || bp.scale < 0.1) continue;
    const s = Math.max(2.5, bp.scale * 7);
    const flap = Math.sin(time * 9 + i * 1.7) * s * 0.55;
    ctx.strokeStyle = "rgba(24,30,48,0.9)";
    ctx.lineWidth = Math.max(1.2, s * 0.16);
    ctx.beginPath();
    ctx.moveTo(bp.x - s, bp.y - flap);
    ctx.quadraticCurveTo(bp.x, bp.y + s * 0.3, bp.x + s, bp.y - flap);
    ctx.stroke();
  }
}

export function drawTrail(ctx, project, trail) {
  for (let i = 0; i < trail.length; i++) {
    const t = trail[i];
    const p = project(t.x, t.y, t.z);
    if (!p) continue;
    const fade = i / trail.length;
    ctx.fillStyle = `rgba(255,244,230,${fade * 0.34})`;
    ctx.beginPath();
    ctx.arc(p.x, p.y, Math.max(1, p.scale * (3 + (1 - fade) * 13)), 0, Math.PI * 2);
    ctx.fill();
  }
}
