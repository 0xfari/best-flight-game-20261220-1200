// Flight HUD: compass strip, speed and altitude tapes, mission card,
// score panel, circular minimap, target marker, warnings and menus.
import { roundRect } from "./aircraft.js";
import { RINGS, RUNWAY, terrainHeight } from "./world.js";

const FONT = "system-ui, -apple-system, 'Segoe UI', sans-serif";
const MONO = "ui-monospace, 'SF Mono', Menlo, monospace";

function panel(ctx, x, y, w, h, alpha = 0.62) {
  ctx.fillStyle = `rgba(10,16,30,${alpha})`;
  roundRect(ctx, x, y, w, h, 12);
  ctx.fill();
  ctx.strokeStyle = "rgba(140,200,255,0.45)";
  ctx.lineWidth = 1.5;
  ctx.stroke();
}

export function drawHud(ctx, w, h, state) {
  const { plane, gauges } = state;
  drawCompass(ctx, w, gauges.headingDeg, state.targetBearing);
  drawTape(ctx, 26, h * 0.3, h * 0.34, "SPD", gauges.speedKt, "kt", 10, "#7ee2ff");
  drawTape(ctx, w - 104, h * 0.3, h * 0.34, "ALT", gauges.altFt, "ft", 200, "#ffd98a");
  drawMissionCard(ctx, state);
  drawScorePanel(ctx, w, state);
  if (!state.cockpit) drawMinimap(ctx, w, h, state);
  drawTargetMarker(ctx, w, h, state);
  if (state.warning) drawWarning(ctx, w, h, state.warning);
  if (state.banner && state.bannerT > 0) drawBanner(ctx, w, h, state.banner);
  ctx.fillStyle = "rgba(232,236,246,0.82)";
  ctx.font = `600 ${Math.max(11, h * 0.017)}px ${FONT}`;
  ctx.textAlign = "left";
  if (!state.cockpit) ctx.fillText("W/S pitch · A/D roll · Shift/Ctrl throttle · G gear · F flaps · C camera · P pause", 24, h - 18);
  // Centre reticle with pitch ladder.
  ctx.save();
  ctx.translate(w / 2, h / 2);
  ctx.rotate(-plane.roll * 0.55);
  ctx.strokeStyle = "rgba(140,255,190,0.85)";
  ctx.lineWidth = 2;
  for (const deg of [-20, -10, 10, 20]) {
    const y = (deg / 20) * h * 0.07 - plane.pitch * h * 0.16;
    ctx.beginPath();
    ctx.moveTo(-54, y); ctx.lineTo(-22, y); ctx.lineTo(-14, y + (deg > 0 ? 6 : -6));
    ctx.moveTo(54, y); ctx.lineTo(22, y); ctx.lineTo(14, y + (deg > 0 ? 6 : -6));
    ctx.stroke();
  }
  ctx.restore();
  ctx.strokeStyle = "#ffd94d";
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(w / 2 - 26, h / 2); ctx.lineTo(w / 2 - 8, h / 2);
  ctx.moveTo(w / 2 + 8, h / 2); ctx.lineTo(w / 2 + 26, h / 2);
  ctx.moveTo(w / 2, h / 2 - 4); ctx.lineTo(w / 2, h / 2 + 10);
  ctx.stroke();
}

function drawCompass(ctx, w, headingDeg, targetBearing) {
  const cw = Math.min(520, w * 0.44), x = w / 2 - cw / 2, y = 16;
  panel(ctx, x, y, cw, 46, 0.55);
  const pxPerDeg = cw / 90;
  const labels = { 0: "N", 45: "NE", 90: "E", 135: "SE", 180: "S", 225: "SW", 270: "W", 315: "NW" };
  ctx.save();
  roundRect(ctx, x, y, cw, 46, 12);
  ctx.clip();
  for (let d = -60; d <= 60; d += 5) {
    const deg = ((Math.round(headingDeg / 5) * 5 + d) % 360 + 360) % 360;
    const offset = ((deg - headingDeg + 540) % 360) - 180;
    const tx = w / 2 + offset * pxPerDeg;
    if (tx < x || tx > x + cw) continue;
    ctx.strokeStyle = "rgba(232,236,246,0.8)";
    ctx.lineWidth = deg % 45 === 0 ? 2.5 : 1.2;
    ctx.beginPath();
    ctx.moveTo(tx, y + 30);
    ctx.lineTo(tx, y + (deg % 45 === 0 ? 16 : 23));
    ctx.stroke();
    if (labels[deg]) {
      ctx.fillStyle = deg === 0 ? "#ffd94d" : "#e8ecf6";
      ctx.font = `bold 17px ${FONT}`;
      ctx.textAlign = "center";
      ctx.fillText(labels[deg], tx, y + 15);
    }
  }
  if (targetBearing !== null && targetBearing !== undefined) {
    const offset = ((targetBearing - headingDeg + 540) % 360) - 180;
    const tx = Math.max(x + 12, Math.min(x + cw - 12, w / 2 + offset * pxPerDeg));
    ctx.fillStyle = "#ffb84d";
    ctx.beginPath();
    ctx.moveTo(tx, y + 44); ctx.lineTo(tx - 7, y + 32); ctx.lineTo(tx + 7, y + 32);
    ctx.closePath(); ctx.fill();
  }
  ctx.restore();
  ctx.fillStyle = "#ffd94d";
  ctx.beginPath();
  ctx.moveTo(w / 2, y + 46); ctx.lineTo(w / 2 - 8, y + 58); ctx.lineTo(w / 2 + 8, y + 58);
  ctx.closePath(); ctx.fill();
  panel(ctx, w / 2 - 56, y + 58, 112, 34, 0.66);
  ctx.fillStyle = "#ffffff";
  ctx.font = `bold 20px ${MONO}`;
  ctx.textAlign = "center";
  ctx.fillText(`HDG ${String(Math.round(headingDeg) % 360).padStart(3, "0")}°`, w / 2, y + 82);
}

function drawTape(ctx, x, y, height, label, value, unit, step, color) {
  panel(ctx, x, y, 78, height, 0.55);
  ctx.save();
  roundRect(ctx, x, y, 78, height, 12);
  ctx.clip();
  const pxPerUnit = height / (step * 6);
  const base = Math.round(value / step) * step;
  ctx.font = `600 13px ${MONO}`;
  ctx.textAlign = "center";
  for (let i = -4; i <= 4; i++) {
    const v = base + i * step;
    if (v < 0) continue;
    const ty = y + height / 2 - (v - value) * pxPerUnit;
    ctx.strokeStyle = "rgba(232,236,246,0.55)";
    ctx.beginPath(); ctx.moveTo(x + 8, ty); ctx.lineTo(x + 24, ty); ctx.stroke();
    ctx.fillStyle = "rgba(232,236,246,0.85)";
    ctx.fillText(String(v), x + 50, ty + 4);
  }
  ctx.restore();
  ctx.fillStyle = color;
  roundRect(ctx, x + 4, y + height / 2 - 19, 70, 38, 8);
  ctx.fill();
  ctx.fillStyle = "#0a1020";
  ctx.font = `bold 21px ${MONO}`;
  ctx.textAlign = "center";
  ctx.fillText(String(Math.round(value)), x + 39, y + height / 2 + 7);
  ctx.fillStyle = color;
  ctx.font = `bold 14px ${FONT}`;
  ctx.fillText(`${label} ${unit}`, x + 39, y - 8);
}

function drawMissionCard(ctx, state) {
  panel(ctx, 22, 18, 302, 104, 0.66);
  ctx.textAlign = "left";
  ctx.fillStyle = "#ffb84d";
  ctx.font = `bold 14px ${FONT}`;
  ctx.fillText(`DAWN PATROL · LEG ${Math.min(state.ringIndex + 1, 9)}/9`, 40, 44);
  ctx.fillStyle = "#ffffff";
  ctx.font = `bold 24px ${FONT}`;
  ctx.fillText(state.missionName, 40, 74);
  ctx.fillStyle = "#bcd2ee";
  ctx.font = `600 15px ${FONT}`;
  const dist = state.targetDist === null ? "" : `${(state.targetDist / 1000).toFixed(2)} km · `;
  ctx.fillText(`${dist}${state.missionHint}`, 40, 98);
  // Ring progress pips.
  for (let i = 0; i < 8; i++) {
    ctx.fillStyle = state.cleared.has(i) ? "#37e08b" : i === state.ringIndex ? "#ffd94d" : "rgba(180,200,230,0.4)";
    ctx.beginPath(); ctx.arc(48 + i * 26, 114, 6, 0, Math.PI * 2); ctx.fill();
  }
}

function drawScorePanel(ctx, w, state) {
  const x = w - 278;
  panel(ctx, x, 18, 256, 116, 0.66);
  ctx.textAlign = "left";
  ctx.fillStyle = "#ffffff";
  ctx.font = `bold 27px ${MONO}`;
  ctx.fillText(String(state.score).padStart(6, "0"), x + 18, 52);
  ctx.fillStyle = "#ffb84d";
  ctx.font = `bold 14px ${FONT}`;
  ctx.fillText("SCORE", x + 150, 52);
  const mins = Math.floor(state.elapsed / 60), secs = Math.floor(state.elapsed % 60);
  ctx.fillStyle = "#bcd2ee";
  ctx.font = `600 16px ${MONO}`;
  ctx.fillText(`${mins}:${String(secs).padStart(2, "0")}  ×${state.combo} COMBO`, x + 18, 76);
  bar(ctx, x + 18, 92, 100, "FUEL", state.fuel / 100, state.fuel < 22 ? "#ff6b6b" : "#ffb84d");
  bar(ctx, x + 138, 92, 100, "HULL", 1 - state.damage / 100, state.damage > 60 ? "#ff6b6b" : "#37e08b");
}

function bar(ctx, x, y, w, label, frac, color) {
  ctx.fillStyle = "#bcd2ee";
  ctx.font = `bold 11px ${FONT}`;
  ctx.textAlign = "left";
  ctx.fillText(label, x, y);
  ctx.fillStyle = "rgba(255,255,255,0.18)";
  roundRect(ctx, x, y + 5, w, 9, 4); ctx.fill();
  ctx.fillStyle = color;
  roundRect(ctx, x, y + 5, Math.max(4, w * Math.max(0, Math.min(1, frac))), 9, 4); ctx.fill();
}

function drawMinimap(ctx, w, h, state) {
  const r = Math.min(96, h * 0.135);
  const cx = w - r - 30, cy = h - r - 42;
  ctx.fillStyle = "rgba(10,22,40,0.72)";
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = "rgba(140,200,255,0.6)";
  ctx.lineWidth = 2; ctx.stroke();
  ctx.save();
  ctx.beginPath(); ctx.arc(cx, cy, r - 2, 0, Math.PI * 2); ctx.clip();
  const scale = r / 2500;
  const toMap = (x, z) => [cx + (x - state.plane.x) * scale, cy + (z - state.plane.z) * scale];
  // Land blobs sampled from the real heightfield.
  for (let gx = -2400; gx <= 2400; gx += 240) {
    for (let gz = -2800; gz <= 2000; gz += 240) {
      const hgt = terrainHeight(gx, gz);
      if (hgt < 2) continue;
      const [mx, my] = toMap(gx, gz);
      ctx.fillStyle = hgt > 300 ? "rgba(240,238,245,0.9)" : hgt > 120 ? "rgba(120,150,95,0.9)" : "rgba(84,150,90,0.9)";
      ctx.beginPath(); ctx.arc(mx, my, 240 * scale * 0.72, 0, Math.PI * 2); ctx.fill();
    }
  }
  const [rx, ry] = toMap(RUNWAY.x, RUNWAY.z);
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(rx - 3, ry - 16, 6, 32);
  RINGS.forEach((ring, i) => {
    const [mx, my] = toMap(ring.x, ring.z);
    ctx.strokeStyle = state.cleared.has(i) ? "#37e08b" : i === state.ringIndex ? "#ffd94d" : "rgba(110,220,255,0.75)";
    ctx.lineWidth = i === state.ringIndex ? 3 : 2;
    ctx.beginPath(); ctx.arc(mx, my, i === state.ringIndex ? 8 : 5.5, 0, Math.PI * 2); ctx.stroke();
  });
  ctx.restore();
  ctx.fillStyle = "#e8ecf6";
  ctx.font = `bold 13px ${FONT}`;
  ctx.textAlign = "center";
  ctx.fillText("N", cx, cy - r + 17);
  // Own ship arrow.
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(state.plane.heading);
  ctx.fillStyle = "#ffd94d";
  ctx.strokeStyle = "#0a1020";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(0, -13); ctx.lineTo(8, 10); ctx.lineTo(0, 5); ctx.lineTo(-8, 10);
  ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.restore();
}

function drawTargetMarker(ctx, w, h, state) {
  if (!state.targetScreen) return;
  const { x, y } = state.targetScreen;
  const clampedX = Math.max(70, Math.min(w - 70, x));
  const clampedY = Math.max(130, Math.min(h - 130, y));
  ctx.strokeStyle = "#ffd94d";
  ctx.lineWidth = 2.5;
  const s = 17;
  for (const [dx, dy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    ctx.beginPath();
    ctx.moveTo(clampedX + dx * s, clampedY + dy * s - dy * 9);
    ctx.lineTo(clampedX + dx * s, clampedY + dy * s);
    ctx.lineTo(clampedX + dx * s - dx * 9, clampedY + dy * s);
    ctx.stroke();
  }
  ctx.fillStyle = "#ffd94d";
  ctx.font = `bold 14px ${MONO}`;
  ctx.textAlign = "center";
  if (state.targetDist !== null) ctx.fillText(`${Math.round(state.targetDist)} m`, clampedX, clampedY + 36);
}

function drawWarning(ctx, w, h, text) {
  const blink = Math.floor(performance.now() / 280) % 2 === 0;
  panel(ctx, w / 2 - 150, h * 0.2, 300, 46, 0.78);
  ctx.fillStyle = blink ? "#ff5d5d" : "#ffd94d";
  ctx.font = `bold 26px ${FONT}`;
  ctx.textAlign = "center";
  ctx.fillText(text, w / 2, h * 0.2 + 32);
}

function drawBanner(ctx, w, h, text) {
  ctx.save();
  ctx.globalAlpha = Math.min(1, state_alpha(h));
  ctx.fillStyle = "rgba(10,16,30,0.55)";
  roundRect(ctx, w / 2 - 330, h * 0.27, 660, 64, 16);
  ctx.fill();
  ctx.strokeStyle = "rgba(255,217,77,0.8)";
  ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = "#ffd94d";
  ctx.font = `bold 34px ${FONT}`;
  ctx.textAlign = "center";
  ctx.fillText(text, w / 2, h * 0.27 + 43);
  ctx.restore();
}
function state_alpha() { return 1; }

export function drawTitle(ctx, w, h, best) {
  const grad = ctx.createLinearGradient(0, h * 0.3, 0, h);
  grad.addColorStop(0, "rgba(8,12,28,0)");
  grad.addColorStop(1, "rgba(8,12,28,0.82)");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);
  ctx.textAlign = "center";
  ctx.fillStyle = "#ffd94d";
  ctx.font = `bold ${Math.min(30, w * 0.026)}px ${FONT}`;
  ctx.fillText("✦  D A W N   P A T R O L   O V E R   T H E   A R C H I P E L A G O  ✦", w / 2, h * 0.16);
  ctx.shadowColor = "rgba(0,0,0,0.65)";
  ctx.shadowBlur = 18;
  ctx.fillStyle = "#ffffff";
  ctx.font = `900 ${Math.min(104, w * 0.085)}px ${FONT}`;
  ctx.fillText("SOLSTICE SKYLINE", w / 2, h * 0.16 + Math.min(104, w * 0.085));
  ctx.shadowBlur = 0;
  ctx.fillStyle = "#ffe3ae";
  ctx.font = `600 ${Math.min(25, w * 0.021)}px ${FONT}`;
  ctx.fillText("Thread 8 glowing rings over volcano, harbour city and snow summit — then grease the landing.", w / 2, h * 0.16 + Math.min(104, w * 0.085) + 42);

  const cards = [
    ["🛩  FLY", "W/S pitch · A/D roll\nMouse yoke · Q/E rudder"],
    ["◎  MISSIONS", "8 rings + mail pods\nCombo for clean lines"],
    ["⛽  DECIDE", "Fuel, hull, flaps, gear\nStall & terrain bite"],
    ["🛬  LAND", "Gear down, gentle sink\nGrade S for a greaser"],
  ];
  const cardW = Math.min(272, w * 0.215), cardH = 104;
  const totalW = cardW * 4 + 54;
  cards.forEach(([title, body], i) => {
    const x = w / 2 - totalW / 2 + i * (cardW + 18);
    const y = h * 0.68;
    panel(ctx, x, y, cardW, cardH, 0.72);
    ctx.fillStyle = "#ffd94d";
    ctx.font = `bold 19px ${FONT}`;
    ctx.fillText(title, x + cardW / 2, y + 34);
    ctx.fillStyle = "#e8ecf6";
    ctx.font = `600 16px ${FONT}`;
    body.split("\n").forEach((line, j) => ctx.fillText(line, x + cardW / 2, y + 62 + j * 23));
  });
  const pulse = 0.82 + 0.18 * Math.sin(performance.now() / 320);
  ctx.fillStyle = `rgba(255,184,77,${pulse})`;
  roundRect(ctx, w / 2 - 225, h * 0.68 + 126, 450, 56, 28);
  ctx.fill();
  ctx.fillStyle = "#241407";
  ctx.font = `bold 23px ${FONT}`;
  ctx.fillText("▶  PRESS ENTER / CLICK TO FLY", w / 2, h * 0.68 + 163);
  if (best > 0) {
    ctx.fillStyle = "#bcd2ee";
    ctx.font = `600 17px ${FONT}`;
    ctx.fillText(`Best patrol score: ${best}`, w / 2, h * 0.68 + 208);
  }
}

export function drawEndScreen(ctx, w, h, state, best) {
  ctx.fillStyle = "rgba(8,12,28,0.66)";
  ctx.fillRect(0, 0, w, h);
  panel(ctx, w / 2 - 330, h * 0.2, 660, h * 0.56, 0.88);
  ctx.textAlign = "center";
  ctx.fillStyle = state.won ? "#37e08b" : "#ff6b6b";
  ctx.font = `900 ${Math.min(58, w * 0.05)}px ${FONT}`;
  ctx.fillText(state.won ? "PATROL COMPLETE!" : "PATROL OVER", w / 2, h * 0.2 + 78);
  ctx.fillStyle = "#ffffff";
  ctx.font = `600 23px ${FONT}`;
  ctx.fillText(state.endReason, w / 2, h * 0.2 + 122);
  const rows = [
    ["Final score", String(state.score)],
    ["Rings cleared", `${state.cleared.size} / 8`],
    ["Mail pods", `${state.podsTaken.size} / 6`],
    ["Landing grade", state.landingGrade || "—"],
    ["Hull remaining", `${Math.max(0, Math.round(100 - state.damage))}%`],
    ["Best score", String(Math.max(best, state.score))],
  ];
  rows.forEach(([label, value], i) => {
    const y = h * 0.2 + 176 + i * 42;
    ctx.fillStyle = "#bcd2ee";
    ctx.font = `600 20px ${FONT}`;
    ctx.textAlign = "left";
    ctx.fillText(label, w / 2 - 240, y);
    ctx.fillStyle = "#ffd94d";
    ctx.font = `bold 23px ${MONO}`;
    ctx.textAlign = "right";
    ctx.fillText(value, w / 2 + 240, y);
  });
  ctx.textAlign = "center";
  ctx.fillStyle = "#ffb84d";
  roundRect(ctx, w / 2 - 170, h * 0.2 + h * 0.56 - 76, 340, 52, 26);
  ctx.fill();
  ctx.fillStyle = "#241407";
  ctx.font = `bold 23px ${FONT}`;
  ctx.fillText("↻  FLY AGAIN (ENTER)", w / 2, h * 0.2 + h * 0.56 - 42);
}

export function drawPaused(ctx, w, h) {
  ctx.fillStyle = "rgba(8,12,28,0.55)";
  ctx.fillRect(0, 0, w, h);
  panel(ctx, w / 2 - 280, h * 0.34, 560, 220, 0.9);
  ctx.textAlign = "center";
  ctx.fillStyle = "#ffffff";
  ctx.font = `900 52px ${FONT}`;
  ctx.fillText("PAUSED", w / 2, h * 0.34 + 78);
  ctx.fillStyle = "#bcd2ee";
  ctx.font = `600 20px ${FONT}`;
  ctx.fillText("P / Esc resume · R restart · C camera · M mute", w / 2, h * 0.34 + 126);
  ctx.fillText("Shift/Ctrl throttle · G gear · F flaps · B brake", w / 2, h * 0.34 + 160);
}
