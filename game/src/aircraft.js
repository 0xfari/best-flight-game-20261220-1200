// The player's aircraft: a detailed chase-view mail plane with a spinning
// prop, lit nav lights and contrails, plus the cockpit instrument panel.

export function drawChasePlane(ctx, w, h, plane, time) {
  const cx = w / 2, cy = h * 0.69;
  const s = Math.min(w, h) / 980;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(plane.roll * 0.82);
  ctx.scale(s, s);

  // Wing shadow-glow and main wing (swept, tapered, striped tips).
  const wing = ctx.createLinearGradient(-330, 0, 330, 0);
  wing.addColorStop(0, "#8e2f4f");
  wing.addColorStop(0.28, "#e8e3d8");
  wing.addColorStop(0.5, "#f7f2e4");
  wing.addColorStop(0.72, "#e8e3d8");
  wing.addColorStop(1, "#8e2f4f");
  ctx.fillStyle = wing;
  ctx.beginPath();
  ctx.moveTo(-338, 34); ctx.lineTo(-96, -16); ctx.lineTo(96, -16); ctx.lineTo(338, 34);
  ctx.lineTo(318, 62); ctx.lineTo(88, 26); ctx.lineTo(-88, 26); ctx.lineTo(-318, 62);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = "rgba(40,30,50,0.55)"; ctx.lineWidth = 3; ctx.stroke();
  // Aileron lines and tip stripes.
  ctx.strokeStyle = "rgba(90,60,70,0.6)"; ctx.lineWidth = 2;
  for (const side of [-1, 1]) {
    ctx.beginPath(); ctx.moveTo(side * 150, 2); ctx.lineTo(side * 300, 42); ctx.stroke();
    ctx.fillStyle = "#ffb84d";
    ctx.beginPath();
    ctx.moveTo(side * 300, 27); ctx.lineTo(side * 338, 34); ctx.lineTo(side * 318, 62); ctx.lineTo(side * 286, 53);
    ctx.closePath(); ctx.fill();
  }

  // Tailplane and fin.
  ctx.fillStyle = "#ddd5c4";
  ctx.beginPath();
  ctx.moveTo(-128, 128); ctx.lineTo(-30, 104); ctx.lineTo(30, 104); ctx.lineTo(128, 128);
  ctx.lineTo(112, 148); ctx.lineTo(-112, 148); ctx.closePath(); ctx.fill(); ctx.stroke();
  const fin = ctx.createLinearGradient(0, 30, 0, 150);
  fin.addColorStop(0, "#c73e5e"); fin.addColorStop(1, "#7e2440");
  ctx.fillStyle = fin;
  ctx.beginPath();
  ctx.moveTo(-7, 150); ctx.lineTo(-4, 52); ctx.quadraticCurveTo(2, 30, 18, 44);
  ctx.lineTo(26, 150); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = "#ffd98a";
  ctx.font = "bold 26px system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("S", 9, 96);

  // Fuselage body with sunset shading.
  const body = ctx.createLinearGradient(-52, 0, 52, 0);
  body.addColorStop(0, "#9a8f7d");
  body.addColorStop(0.35, "#f4ecd9");
  body.addColorStop(0.55, "#fffaf0");
  body.addColorStop(1, "#8d8271");
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.moveTo(0, -148);
  ctx.bezierCurveTo(40, -128, 52, -70, 50, -6);
  ctx.bezierCurveTo(48, 70, 34, 128, 16, 158);
  ctx.lineTo(-16, 158);
  ctx.bezierCurveTo(-34, 128, -48, 70, -50, -6);
  ctx.bezierCurveTo(-52, -70, -40, -128, 0, -148);
  ctx.closePath(); ctx.fill(); ctx.stroke();
  // Cheatline stripe.
  ctx.fillStyle = "#c73e5e";
  ctx.beginPath();
  ctx.moveTo(-50, 18); ctx.quadraticCurveTo(0, 34, 50, 18);
  ctx.lineTo(48, 44); ctx.quadraticCurveTo(0, 60, -48, 44);
  ctx.closePath(); ctx.fill();

  // Canopy glass with sky reflection and pilot silhouette.
  const glass = ctx.createLinearGradient(-30, -118, 34, -40);
  glass.addColorStop(0, "#bfe6ff");
  glass.addColorStop(0.45, "#3d7fb8");
  glass.addColorStop(1, "#173a5e");
  ctx.fillStyle = glass;
  ctx.beginPath();
  ctx.moveTo(0, -126);
  ctx.bezierCurveTo(30, -116, 38, -78, 34, -44);
  ctx.quadraticCurveTo(0, -30, -34, -44);
  ctx.bezierCurveTo(-38, -78, -30, -116, 0, -126);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = "rgba(20,30,50,0.8)"; ctx.lineWidth = 3; ctx.stroke();
  ctx.fillStyle = "rgba(16,24,40,0.85)";
  ctx.beginPath(); ctx.arc(0, -74, 13, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(0, -48, 17, 12, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = "rgba(255,255,255,0.75)"; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(-22, -112); ctx.quadraticCurveTo(-8, -84, -14, -56); ctx.stroke();

  // Propeller blur disc at the nose.
  ctx.save();
  ctx.translate(0, -150);
  ctx.scale(1, 0.24);
  const prop = ctx.createRadialGradient(0, 0, 8, 0, 0, 118);
  prop.addColorStop(0, "rgba(30,30,40,0.05)");
  prop.addColorStop(0.8, "rgba(30,30,40,0.22)");
  prop.addColorStop(1, "rgba(255,220,160,0.35)");
  ctx.fillStyle = prop;
  ctx.beginPath(); ctx.arc(0, 0, 118, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  ctx.fillStyle = "#2b2f3a";
  ctx.beginPath(); ctx.ellipse(0, -150, 13, 9, 0, 0, Math.PI * 2); ctx.fill();

  // Landing gear when lowered.
  if (plane.gear > 0.05) {
    ctx.strokeStyle = "#333947"; ctx.lineWidth = 7;
    for (const side of [-1, 1]) {
      ctx.beginPath(); ctx.moveTo(side * 34, 52); ctx.lineTo(side * 52, 52 + 58 * plane.gear); ctx.stroke();
      ctx.fillStyle = "#1c1f27";
      ctx.beginPath(); ctx.ellipse(side * 54, 58 + 58 * plane.gear, 13, 17, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#cfd6e4";
      ctx.beginPath(); ctx.arc(side * 54, 58 + 58 * plane.gear, 5, 0, Math.PI * 2); ctx.fill();
    }
  }

  // Navigation lights: red port, green starboard, white strobe.
  const blink = (time * 1.4) % 1 < 0.12;
  glowDot(ctx, -336, 40, "#ff4d4d", 15);
  glowDot(ctx, 336, 40, "#37e08b", 15);
  if (blink) glowDot(ctx, 0, 158, "#ffffff", 22);
  ctx.restore();
}

function glowDot(ctx, x, y, color, r) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, "#ffffff");
  g.addColorStop(0.35, color);
  g.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
}

export function drawCockpit(ctx, w, h, plane, gauges) {
  // Windshield frame and nose.
  ctx.fillStyle = "rgba(18,20,28,0.96)";
  ctx.beginPath();
  ctx.moveTo(0, 0); ctx.lineTo(w * 0.055, 0); ctx.lineTo(w * 0.16, h * 0.72); ctx.lineTo(0, h * 0.78);
  ctx.closePath(); ctx.fill();
  ctx.beginPath();
  ctx.moveTo(w, 0); ctx.lineTo(w * 0.945, 0); ctx.lineTo(w * 0.84, h * 0.72); ctx.lineTo(w, h * 0.78);
  ctx.closePath(); ctx.fill();
  ctx.fillRect(0, 0, w, h * 0.035);
  const nose = ctx.createLinearGradient(w * 0.42, 0, w * 0.58, 0);
  nose.addColorStop(0, "#8d8271"); nose.addColorStop(0.5, "#f7f0dd"); nose.addColorStop(1, "#7d7263");
  ctx.fillStyle = nose;
  ctx.beginPath();
  ctx.moveTo(w * 0.44, h * 0.78); ctx.quadraticCurveTo(w * 0.5, h * 0.6, w * 0.56, h * 0.78);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = "#c73e5e";
  ctx.beginPath();
  ctx.moveTo(w * 0.487, h * 0.685); ctx.lineTo(w * 0.513, h * 0.685); ctx.lineTo(w * 0.52, h * 0.78); ctx.lineTo(w * 0.48, h * 0.78);
  ctx.closePath(); ctx.fill();

  // Instrument panel.
  const py = h * 0.72;
  const panel = ctx.createLinearGradient(0, py, 0, h);
  panel.addColorStop(0, "#2a2f3d"); panel.addColorStop(0.12, "#171b26"); panel.addColorStop(1, "#0c0f16");
  ctx.fillStyle = panel;
  ctx.beginPath();
  ctx.moveTo(0, h); ctx.lineTo(0, py + 26);
  ctx.quadraticCurveTo(w / 2, py - 34, w, py + 26);
  ctx.lineTo(w, h); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = "rgba(255,196,110,0.5)"; ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, py + 26); ctx.quadraticCurveTo(w / 2, py - 34, w, py + 26); ctx.stroke();

  const gy = py + h * 0.135, gr = Math.min(w, h) * 0.082;
  drawGauge(ctx, w * 0.30, gy, gr, "AIRSPEED", "kt", gauges.speedKt, 0, 220, "#7ee2ff");
  drawHorizon(ctx, w * 0.425, gy, gr, plane);
  drawGauge(ctx, w * 0.55, gy, gr, "ALTITUDE", "ft", gauges.altFt, 0, 3000, "#ffd98a");
  drawGauge(ctx, w * 0.675, gy, gr, "HEADING", "deg", gauges.headingDeg, 0, 360, "#9dffb0");
  drawGauge(ctx, w * 0.185, gy, gr * 0.78, "FUEL", "%", gauges.fuel, 0, 100, gauges.fuel < 22 ? "#ff6b6b" : "#ffb84d");
  drawGauge(ctx, w * 0.785, gy, gr * 0.78, "RPM", "x100", plane.throttle * 26, 0, 28, "#ff9de2");

  // Yoke and throttle quadrant.
  ctx.save();
  ctx.translate(w * 0.5, h * 0.985);
  ctx.rotate(plane.roll * 0.7);
  ctx.strokeStyle = "#05070c"; ctx.lineWidth = 17; ctx.lineCap = "round";
  ctx.beginPath(); ctx.moveTo(-86, -52); ctx.quadraticCurveTo(0, -8, 86, -52); ctx.stroke();
  ctx.strokeStyle = "#39415a"; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(-86, -56); ctx.quadraticCurveTo(0, -12, 86, -56); ctx.stroke();
  ctx.restore();
  ctx.fillStyle = "#11141d";
  roundRect(ctx, w * 0.865, py + h * 0.05, 54, h * 0.17, 10); ctx.fill();
  ctx.strokeStyle = "#ffb84d"; ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(w * 0.865 + 27, py + h * 0.2);
  ctx.lineTo(w * 0.865 + 27, py + h * 0.2 - plane.throttle * h * 0.13);
  ctx.stroke();
  ctx.fillStyle = "#ff5d5d";
  ctx.beginPath(); ctx.arc(w * 0.865 + 27, py + h * 0.2 - plane.throttle * h * 0.13, 10, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#e8ecf6";
  ctx.font = `bold ${Math.max(11, h * 0.018)}px system-ui, sans-serif`;
  ctx.textAlign = "center";
  ctx.fillText("THROTTLE", w * 0.865 + 27, py + h * 0.245);
  ctx.fillText(plane.gear > 0.5 ? "GEAR ▼ DOWN" : "GEAR ▲ UP", w * 0.115, py + h * 0.225);
  ctx.fillStyle = plane.gear > 0.5 ? "#37e08b" : "#8b93a8";
  ctx.beginPath(); ctx.arc(w * 0.115, py + h * 0.185, 8, 0, Math.PI * 2); ctx.fill();
}

function drawGauge(ctx, x, y, r, label, unit, value, min, max, color) {
  ctx.fillStyle = "#05080f";
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = "#5a6480"; ctx.lineWidth = 3; ctx.stroke();
  ctx.strokeStyle = "rgba(255,217,138,0.35)"; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.arc(x, y, r - 5, 0, Math.PI * 2); ctx.stroke();
  for (let i = 0; i <= 10; i++) {
    const a = Math.PI * 0.75 + (i / 10) * Math.PI * 1.5;
    ctx.strokeStyle = "#dfe6f5"; ctx.lineWidth = i % 5 === 0 ? 3 : 1.5;
    ctx.beginPath();
    ctx.moveTo(x + Math.cos(a) * (r - 12), y + Math.sin(a) * (r - 12));
    ctx.lineTo(x + Math.cos(a) * (r - 5), y + Math.sin(a) * (r - 5));
    ctx.stroke();
  }
  const frac = Math.max(0, Math.min(1, (value - min) / (max - min)));
  const a = Math.PI * 0.75 + frac * Math.PI * 1.5;
  ctx.strokeStyle = color; ctx.lineWidth = 4; ctx.lineCap = "round";
  ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(a) * (r - 16), y + Math.sin(a) * (r - 16)); ctx.stroke();
  ctx.fillStyle = "#e8ecf6";
  ctx.beginPath(); ctx.arc(x, y, 5, 0, Math.PI * 2); ctx.fill();
  ctx.font = `bold ${Math.max(10, r * 0.24)}px system-ui, sans-serif`;
  ctx.textAlign = "center";
  ctx.fillText(label, x, y + r * 0.52);
  ctx.fillStyle = color;
  ctx.font = `bold ${Math.max(12, r * 0.34)}px ui-monospace, monospace`;
  ctx.fillText(`${Math.round(value)}`, x, y + r * 0.86);
  ctx.fillStyle = "#8b93a8";
  ctx.font = `${Math.max(9, r * 0.2)}px system-ui, sans-serif`;
  ctx.fillText(unit, x, y - r * 0.42);
}

function drawHorizon(ctx, x, y, r, plane) {
  ctx.save();
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.clip();
  ctx.translate(x, y);
  ctx.rotate(-plane.roll);
  const pitchPx = plane.pitch * r * 1.4;
  ctx.fillStyle = "#3d8fd1"; ctx.fillRect(-r * 1.5, -r * 1.5 + pitchPx, r * 3, r * 1.5);
  ctx.fillStyle = "#8a5a33"; ctx.fillRect(-r * 1.5, pitchPx, r * 3, r * 1.5);
  ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(-r, pitchPx); ctx.lineTo(r, pitchPx); ctx.stroke();
  ctx.restore();
  ctx.strokeStyle = "#5a6480"; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = "#ffd98a"; ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(x - r * 0.55, y); ctx.lineTo(x - r * 0.18, y); ctx.lineTo(x, y + r * 0.14);
  ctx.lineTo(x + r * 0.18, y); ctx.lineTo(x + r * 0.55, y);
  ctx.stroke();
  ctx.fillStyle = "#e8ecf6";
  ctx.font = `bold ${Math.max(10, r * 0.24)}px system-ui, sans-serif`;
  ctx.textAlign = "center";
  ctx.fillText("ATTITUDE", x, y + r * 0.62);
}

export function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
