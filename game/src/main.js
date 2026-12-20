// Solstice Skyline — dawn patrol flight game.
// Fly the ring course over a volcanic archipelago, collect mail pods,
// mind fuel and hull, then land on the strip. Keyboard + mouse, offline.
import { drawChasePlane, drawCockpit } from "./aircraft.js";
import { createAudio } from "./audio.js";
import { drawEndScreen, drawHud, drawPaused, drawTitle } from "./hud.js";
import { createInput, readControls } from "./input.js";
import {
  drawCity, drawClouds, drawPods, drawRings, drawRunway, drawSky,
  drawTerrain, drawTraffic, drawTrail, drawTrees, makeCamera, projector,
} from "./renderer.js";
import { MAIL_PODS, RINGS, RUNWAY, ringNormal, terrainHeight } from "./world.js";

const canvas = document.getElementById("sky");
const status = document.getElementById("status");
const ctx = canvas.getContext("2d");
const audio = createAudio();
const params = new URLSearchParams(location.search);
const shot = params.get("shot");

let W = 0, H = 0;
function resize() {
  const dpr = Math.min(2, devicePixelRatio || 1);
  W = innerWidth; H = innerHeight;
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
addEventListener("resize", resize);
resize();

function freshPlane() {
  return {
    x: 0, y: 235, z: 1320, heading: 0, pitch: 0.02, roll: 0,
    speed: 74, throttle: 0.72, gear: 0, gearTarget: 0, flaps: 0,
    verticalSpeed: 0,
  };
}

const state = {
  screen: "title",
  plane: freshPlane(),
  sky: "dawn",
  cockpit: false,
  ringIndex: 0,
  cleared: new Set(),
  podsTaken: new Set(),
  score: 0, combo: 1, elapsed: 0, fuel: 100, damage: 0,
  banner: "", bannerT: 0, warning: "",
  won: false, endReason: "", landingGrade: "",
  trail: [], time: 0, wind: 3.5,
  best: Number(localStorage.getItem("solstice-skyline-best") || 0),
};

function resetFlight() {
  state.plane = freshPlane();
  state.ringIndex = 0;
  state.cleared = new Set();
  state.podsTaken = new Set();
  state.score = 0; state.combo = 1; state.elapsed = 0;
  state.fuel = 100; state.damage = 0;
  state.banner = "DAWN PATROL — FOLLOW THE GOLD RING";
  state.bannerT = 3.2;
  state.won = false; state.endReason = ""; state.landingGrade = "";
  state.trail = [];
  state.sky = "dawn";
}

function gauges() {
  const p = state.plane;
  return {
    speedKt: p.speed * 1.94,
    altFt: Math.max(0, p.y * 3.28),
    headingDeg: ((p.heading * 180 / Math.PI) % 360 + 360) % 360,
    fuel: state.fuel,
  };
}

function targetInfo() {
  const p = state.plane;
  if (state.ringIndex < RINGS.length) {
    const ring = RINGS[state.ringIndex];
    return { x: ring.x, y: ring.y, z: ring.z, name: ring.name, hint: "fly through the gold ring" };
  }
  return { x: RUNWAY.x, y: RUNWAY.height + 24, z: RUNWAY.z, name: "Land the Patrol", hint: "gear down (G), gentle sink" };
}

function stepPhysics(dt, controls) {
  const p = state.plane;
  state.elapsed += dt;
  state.time += dt;
  if (state.bannerT > 0) state.bannerT -= dt;

  p.throttle = Math.max(0, Math.min(1, p.throttle + controls.throttle * dt * 0.55));
  if (state.fuel <= 0) p.throttle = Math.max(0, p.throttle - dt * 0.4);
  state.fuel = Math.max(0, state.fuel - dt * (0.32 + p.throttle * 0.85));

  const authority = Math.max(0.35, Math.min(1.15, p.speed / 70));
  p.roll += (controls.roll * 0.95 - p.roll) * Math.min(1, dt * 3.2);
  p.pitch += (controls.pitch * 0.42 - p.pitch) * Math.min(1, dt * 2.4);
  p.heading += (Math.sin(p.roll) * 0.62 + controls.yaw * 0.28) * authority * dt;

  const thrust = p.throttle * 46;
  const drag = p.speed * 0.16 + p.gear * 5.5 + p.flaps * 4 + (controls.brake ? 26 : 0);
  const gravityAlongPath = Math.sin(p.pitch) * 30;
  p.speed = Math.max(16, Math.min(128, p.speed + (thrust - drag - gravityAlongPath) * dt));

  const stallSpeed = 34 - p.flaps * 7;
  const stalled = p.speed < stallSpeed;
  const liftSink = stalled ? (stallSpeed - p.speed) * 0.85 : 0;
  const fwdX = Math.sin(p.heading), fwdZ = -Math.cos(p.heading);
  p.verticalSpeed = Math.sin(p.pitch) * p.speed - liftSink;
  p.x += (fwdX * Math.cos(p.pitch) * p.speed + state.wind * 0.6) * dt;
  p.z += fwdZ * Math.cos(p.pitch) * p.speed * dt;
  p.y += p.verticalSpeed * dt;
  p.y = Math.min(p.y, 1150);
  p.gear += Math.max(-dt * 0.7, Math.min(dt * 0.7, p.gearTarget - p.gear));

  // Contrail history.
  state.trail.push({ x: p.x - fwdX * 16, y: p.y - 2, z: p.z - fwdZ * 16 });
  if (state.trail.length > 46) state.trail.shift();

  // Sky drifts dawn -> day -> dusk across the patrol.
  state.sky = state.elapsed < 95 ? "dawn" : state.elapsed < 210 ? "day" : "dusk";

  checkRingCrossing();
  checkPods();
  checkGround(dt, stalled);
  audio.update(p.throttle, gauges().speedKt);
}

let prevRingSide = null;
function checkRingCrossing() {
  const p = state.plane;
  if (state.ringIndex >= RINGS.length) { prevRingSide = null; return; }
  const ring = RINGS[state.ringIndex];
  const n = ringNormal(state.ringIndex);
  const side = (p.x - ring.x) * n.x + (p.y - ring.y) * n.y + (p.z - ring.z) * n.z;
  const radial = Math.hypot(
    p.x - ring.x - n.x * side,
    p.y - ring.y - n.y * side,
    p.z - ring.z - n.z * side,
  );
  if (prevRingSide !== null && Math.sign(side) !== Math.sign(prevRingSide) && Math.abs(side) < 90) {
    if (radial < ring.r) {
      const centred = 1 - radial / ring.r;
      const points = Math.round((500 + centred * 700) * state.combo);
      state.score += points;
      state.cleared.add(state.ringIndex);
      state.banner = `${ring.name.toUpperCase()}  +${points}${centred > 0.72 ? "  ·  DEAD CENTRE!" : ""}`;
      state.bannerT = 2.6;
      state.combo = Math.min(8, state.combo + 1);
      state.ringIndex += 1;
      audio.ring();
      announce(state.banner);
      if (state.ringIndex >= RINGS.length) {
        state.banner = "COURSE CLEAR — BRING HER HOME TO THE STRIP";
        state.bannerT = 3.4;
      }
    } else if (radial < ring.r * 2.4) {
      state.banner = "MISSED THE RING — COMBO LOST, LOOP BACK";
      state.bannerT = 2.4;
      state.combo = 1;
      audio.warn();
    }
  }
  prevRingSide = side;
}

function checkPods() {
  const p = state.plane;
  MAIL_PODS.forEach((pod, i) => {
    if (state.podsTaken.has(i)) return;
    if (Math.hypot(p.x - pod.x, p.y - pod.y, p.z - pod.z) < 42) {
      state.podsTaken.add(i);
      const points = 300 * state.combo;
      state.score += points;
      state.fuel = Math.min(100, state.fuel + 9);
      state.banner = `MAIL POD SNAGGED  +${points}  ·  +FUEL`;
      state.bannerT = 2.2;
      audio.pod();
    }
  });
}

function checkGround(dt, stalled) {
  const p = state.plane;
  const ground = Math.max(0, terrainHeight(p.x, p.z));
  const agl = p.y - ground;
  state.warning = "";
  if (stalled) state.warning = "⚠ STALL — NOSE DOWN, ADD POWER";
  else if (agl < 65 && p.verticalSpeed < -9) state.warning = "⚠ PULL UP — TERRAIN";
  else if (state.fuel < 14) state.warning = "⚠ LOW FUEL — LAND SOON";
  else if (state.ringIndex >= RINGS.length && agl < 130 && p.gear < 0.5) state.warning = "⚠ GEAR UP — PRESS G";

  const onRunway = Math.abs(p.x - RUNWAY.x) < RUNWAY.width / 2 + 8
    && Math.abs(p.z - RUNWAY.z) < RUNWAY.length / 2;
  if (p.y <= ground + 4) {
    if (onRunway && p.gear > 0.7) {
      landPatrol();
    } else if (onRunway) {
      endFlight(false, "Belly landing on the strip — gear was up.");
    } else if (ground <= 1) {
      endFlight(false, "Ditched in the harbour. The mail is soggy.");
    } else {
      const impact = Math.abs(p.verticalSpeed) + Math.max(0, p.speed - 55) * 0.4;
      if (impact > 26 || p.gear < 0.5) {
        endFlight(false, "Hard arrival on the hillside.");
      } else {
        state.damage = Math.min(100, state.damage + impact * 1.6);
        p.y = ground + 26;
        p.pitch = Math.max(p.pitch, 0.12);
        state.banner = "ROUGH TOUCH — HULL DAMAGED, CLIMB AWAY";
        state.bannerT = 2.6;
        audio.thud();
        if (state.damage >= 100) endFlight(false, "Hull gave up after one bounce too many.");
      }
    }
  }
}

function landPatrol() {
  const p = state.plane;
  const sink = Math.abs(p.verticalSpeed);
  const speedKt = gauges().speedKt;
  let grade, points;
  if (sink < 4 && speedKt < 105) { grade = "S — GREASER"; points = 2500; }
  else if (sink < 8 && speedKt < 130) { grade = "A — SMOOTH"; points = 1800; }
  else if (sink < 14) { grade = "B — FIRM"; points = 1100; }
  else { grade = "C — ARRIVAL"; points = 600; state.damage = Math.min(95, state.damage + 25); }
  const fuelBonus = Math.round(state.fuel) * 6;
  const hullBonus = Math.round(100 - state.damage) * 8;
  const timeBonus = Math.max(0, Math.round((420 - state.elapsed) * 4));
  state.score += points + fuelBonus + hullBonus + timeBonus;
  state.landingGrade = grade;
  audio.fanfare();
  endFlight(true, `Touchdown ${grade}. Fuel +${fuelBonus} · Hull +${hullBonus} · Time +${timeBonus}.`);
}

function endFlight(won, reason) {
  if (state.screen === "over") return;
  state.won = won;
  state.endReason = reason;
  state.screen = "over";
  if (state.score > state.best) {
    state.best = state.score;
    try { localStorage.setItem("solstice-skyline-best", String(state.best)); } catch { /* private mode */ }
  }
  announce(`${won ? "Patrol complete" : "Patrol over"}. ${reason} Score ${state.score}.`);
}

function announce(message) { status.textContent = message; }

function render() {
  const p = state.plane;
  const camera = makeCamera(p, state.cockpit);
  const project = projector(camera, W, H);
  drawSky(ctx, W, H, p, state.sky, state.time);
  drawTerrain(ctx, project, p, state.sky, state.time);
  drawRunway(ctx, project, state.time);
  drawCity(ctx, project, p, state.sky, state.time);
  drawTrees(ctx, project, p);
  drawPods(ctx, project, state.podsTaken, state.time);
  drawRings(ctx, project, state.ringIndex, state.time, state.cleared);
  drawTraffic(ctx, project, state.time);
  drawClouds(ctx, project, p, state.sky);
  if (!state.cockpit) {
    drawTrail(ctx, project, state.trail);
    drawChasePlane(ctx, W, H, p, state.time);
  } else {
    drawCockpit(ctx, W, H, p, gauges());
  }

  if (state.screen === "title") { drawTitle(ctx, W, H, state.best); return; }
  const target = targetInfo();
  const targetScreen = project(target.x, target.y, target.z);
  const targetDist = Math.hypot(p.x - target.x, p.y - target.y, p.z - target.z);
  const targetBearing = ((Math.atan2(target.x - p.x, -(target.z - p.z)) * 180 / Math.PI) + 360) % 360;
  drawHud(ctx, W, H, {
    plane: p, cockpit: state.cockpit, gauges: gauges(), ringIndex: state.ringIndex, cleared: state.cleared,
    missionName: target.name, missionHint: target.hint,
    targetDist, targetBearing, targetScreen,
    score: state.score, combo: state.combo, elapsed: state.elapsed,
    fuel: state.fuel, damage: state.damage,
    warning: state.screen === "play" ? state.warning : "",
    banner: state.banner, bannerT: state.bannerT,
    podsTaken: state.podsTaken, won: state.won, endReason: state.endReason,
    landingGrade: state.landingGrade,
  });
  if (state.screen === "paused") drawPaused(ctx, W, H);
  if (state.screen === "over") drawEndScreen(ctx, W, H, state, state.best);
}

// Screenshot staging: deterministic hero moments of the real game.
function stageShot(name) {
  resetFlight();
  state.screen = "play";
  const p = state.plane;
  if (name === "cover") {
    Object.assign(p, { x: 150, y: 208, z: 1120, heading: -0.19, pitch: 0.03, roll: -0.2, speed: 76, throttle: 0.78, gear: 0 });
    state.elapsed = 38; state.score = 1840; state.combo = 3; state.fuel = 86;
    state.banner = ""; state.bannerT = 0;
  } else if (name === "cockpit") {
    state.cockpit = true;
    state.ringIndex = 8;
    state.cleared = new Set([0, 1, 2, 3, 4, 5, 6, 7]);
    Object.assign(p, { x: 6, y: 152, z: -1520, heading: 0.01, pitch: -0.05, roll: 0.04, speed: 52, throttle: 0.42, gear: 1, gearTarget: 1, flaps: 1 });
    state.elapsed = 286; state.score = 9840; state.combo = 6; state.fuel = 41;
    state.banner = ""; state.bannerT = 0;
  } else if (name === "aurora") {
    state.sky = "dusk";
    state.ringIndex = 5;
    state.cleared = new Set([0, 1, 2, 3, 4]);
    Object.assign(p, { x: -400, y: 478, z: -720, heading: -0.76, pitch: 0.02, roll: 0.3, speed: 82, throttle: 0.84, gear: 0 });
    state.elapsed = 238; state.score = 7210; state.combo = 5; state.fuel = 58; state.damage = 12;
    state.banner = ""; state.bannerT = 0;
  } else {
    state.screen = "title";
    Object.assign(p, { x: -160, y: 268, z: 1020, heading: 0.22, pitch: 0.02, roll: -0.22, speed: 72, throttle: 0.7, gear: 0 });
    state.elapsed = 20;
  }
  // Seed a contrail behind the staged plane.
  const fwdX = Math.sin(p.heading), fwdZ = -Math.cos(p.heading);
  state.trail = Array.from({ length: 40 }, (_, i) => ({
    x: p.x - fwdX * (18 + i * 13),
    y: p.y - 2 - i * 0.55,
    z: p.z - fwdZ * (18 + i * 13),
  }));
  state.time = 12.5;
  render();
  render();
  window.__shotReady = true;
}

if (shot) {
  stageShot(shot);
} else {
  const input = createInput(canvas, {
    onKey(code) {
      audio.start();
      if (code === "Enter" && (state.screen === "title" || state.screen === "over")) {
        resetFlight(); state.screen = "play"; announce("Dawn patrol started. Follow the gold ring.");
      } else if ((code === "KeyP" || code === "Escape") && state.screen === "play") state.screen = "paused";
      else if ((code === "KeyP" || code === "Escape") && state.screen === "paused") state.screen = "play";
      else if (code === "KeyR" && state.screen !== "title") { resetFlight(); state.screen = "play"; }
      else if (code === "KeyC") state.cockpit = !state.cockpit;
      else if (code === "KeyG" && state.screen === "play") {
        state.plane.gearTarget = state.plane.gearTarget > 0.5 ? 0 : 1;
        state.banner = state.plane.gearTarget ? "GEAR COMING DOWN" : "GEAR COMING UP";
        state.bannerT = 1.6;
      } else if (code === "KeyF" && state.screen === "play") {
        state.plane.flaps = state.plane.flaps > 0.5 ? 0 : 1;
        state.banner = state.plane.flaps ? "FLAPS DOWN — SLOWER STALL" : "FLAPS UP";
        state.bannerT = 1.6;
      } else if (code === "KeyM") {
        state.banner = audio.toggleMute() ? "SOUND OFF" : "SOUND ON";
        state.bannerT = 1.4;
      }
    },
    onPointer() {
      audio.start();
      if (state.screen === "title" || state.screen === "over") {
        resetFlight(); state.screen = "play";
      }
    },
    onWheel(dir) {
      state.plane.throttle = Math.max(0, Math.min(1, state.plane.throttle + dir * 0.07));
    },
  });

  let last = performance.now();
  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (state.screen === "play") {
      stepPhysics(dt, readControls(input));
    } else if (state.screen === "title") {
      // Gentle autopilot orbit behind the title.
      state.time += dt;
      const p = state.plane;
      p.heading += dt * 0.045;
      p.roll = Math.sin(state.time * 0.4) * 0.24;
      p.x += Math.sin(p.heading) * p.speed * dt;
      p.z += -Math.cos(p.heading) * p.speed * dt;
      p.y = 262 + Math.sin(state.time * 0.5) * 22;
      const fwdX = Math.sin(p.heading), fwdZ = -Math.cos(p.heading);
      state.trail.push({ x: p.x - fwdX * 16, y: p.y - 2, z: p.z - fwdZ * 16 });
      if (state.trail.length > 46) state.trail.shift();
      if (Math.hypot(p.x, p.z - 300) > 1500) Object.assign(p, freshPlane(), { y: 262 });
    }
    render();
  }
  announce("Solstice Skyline. Press Enter or click to fly the dawn patrol.");
  requestAnimationFrame(frame);
}
