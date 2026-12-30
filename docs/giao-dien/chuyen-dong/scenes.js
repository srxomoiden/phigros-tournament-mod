const SONGS = [["Glass Meridian", "Ayane Holt", "IN 15.8", "glass"], ["Paper Lanterns", "mizuki.k", "IN 15.4", "lantern"], ["Red Shift Parade", "Orbit Drive", "AT 16.6", "shift"],
  ["Tidal Archive", "Nocturne Lab", "IN 16.1", "tide"], ["Violet Engine", "KORA-9", "AT 16.9", "violet"]];
const level = (s) => (s.startsWith("AT") ? [84, 84, 92] : [207, 47, 57]);

function head(t, title, { x = 222, code } = {}) {
  const k = out(seg(t, 0, 0.45));
  alpha(k, () => shift(-70 * (1 - k), 0, () => {
    icon("arrow-left", 37, 986, 56); bar(188, 966, 10, 104, WHITE, 0.2);
    text(title, x, 1014, 56);
    if (code) { text("Code", 608, 1014, 30, WHITE, 0.5); bar(700, 986, 210, 56, WHITE, 0.12); text(code, 797, 1014, 34, WHITE, 1, 1); bar(2054, 976, 260, 76, WHITE, 0.12); text("Invite", 2174, 1014, 32, WHITE, 1, 1); }
  }));
}
/** a button that breathes while it waits, sinks under a finger, and floods with colour */
function button(t, label, colour, { x = 2000, y = 68, w = 320, h = 76, pressed = 99, done, a = 1 } = {}) {
  const sink = seg(t, pressed - 0.05, pressed + 0.05) - seg(t, pressed + 0.08, pressed + 0.3), wait = t < pressed ? (0.5 + 0.5 * Math.sin(t * 4.2)) : 0;
  alpha(a, () => at(x + w / 2 - 10, y + h / 2, 1 - 0.07 * sink, () => {
    if (wait) { c.save(); shape(x - 8, y - 6, w + 16, h + 12); c.strokeStyle = rgb(colour, 0.15 + 0.5 * wait); c.lineWidth = 4; c.stroke(); c.restore(); }
    bar(x, y, w, h, colour); shine(x, y, w, h, (t % 2.6) / 0.9, WHITE, 0.55, 90);
    text(t > pressed + 0.1 && done ? done : label, x + w / 2 - 10, y + 38, 34, INK, 1, 1);
  }));
}

// 1 the waiting room ------------------------------------------------------------------------------------------------
function seat(t, x, side, name, tag, rks, when, from, host) {
  const k = out5(seg(t, 0.12, 0.72)), on = out(seg(t, when, when + 0.45)), colour = P[side];
  alpha(seg(t, 0.1, 0.35), () => shift(from * (1 - k), 0, () => {
    const pop = 1 + 0.025 * Math.sin(seg(t, when, when + 0.5) * 3.14);
    at(x + 400, 710, pop, () => {
      bar(x, 500, 800, 420, WHITE, 0.1);
      const base = lerp(0.2, 0.62 * P.flood + 0.16, on);
      if (side === "me") fade(x, 500, lerp(520, 800, on), 420, colour, base, lerp(0, 0.16, on)); else inside(x, 500, 800, 420, () => { const g = lerp(520, 912, on); fade(x + 800 - g, 500, g + 120, 420, colour, lerp(0, 0.16, on), base); });
      cover(side === "me" ? "a" : "b", x, 500, 320, 420);
      bar(side === "me" ? x : x + 788, 500, 12, 420, colour, 0.95);
      shine(x, 500, 800, 420, seg(t, when, when + 0.6), WHITE, 0.55);
      if (t > 1 && t < when) shine(x, 500, 800, 420, ((t + (side === "me" ? 0 : 1.1)) % 2.4) / 1.1, colour, 0.22);
      if (host) icon("crown", x + 312, 816 + 14 * (1 - back(seg(t, 0.7, 1))), 52, P.gold);
      text(name, x + 298, 762, 60); text(tag, x + 280, 694, 34, WHITE, 0.6); text(rks, x + 262, 628, 34, WHITE, 0.6);
      const c1 = back(seg(t, when, when + 0.35), 3);
      if (on > 0) at(x + 266, 558, c1, () => icon("check", x + 244, 536, 44, WHITE, 1, 3)); else icon("check", x + 244, 536, 44, WHITE, 0.25);
      text(on > 0 ? "Ready" : "Not ready", x + 302, 558, 34, WHITE, on > 0 ? 1 : 0.5);
    });
  }));
}
function waiting(t) {
  const R1 = 2.1, R2 = 3.3, FLIP = 4.15;
  backdrop(t, 1, 0);
  head(t, "Lumi's match", { code: "K7Q2MX" });
  const gone = out(seg(t, FLIP - 0.1, FLIP + 0.35));
  alpha(1 - gone * 0.86, () => {
    seat(t, 435, "me", "Lumi", "#2418", "RKS 15.87", R2, -900, true);
    seat(t, 1275, "them", "Kaito_Mochi", "#0814", "RKS 15.92", R1, 900);
    const v = seg(t, 0.62, 0.95), beat = t > R2 ? Math.sin(seg(t, R2 + 0.1, R2 + 0.6) * 3.14) * 0.35 : 0;
    alpha(v * 2, () => at(1204, 710, lerp(2.4, 1, back(v)) + beat, () => { bar(1165, 668, 100, 84, WHITE); text("VS", 1204, 710, 44, INK, 1, 1); }));
    shards(1204, 710, seg(t, 0.85, 1.5), [P.me, P.them, WHITE], { n: 22, reach: 620 });
    const w = out(seg(t, 0.5, 1));
    bar(410, 332, 1660 * w, 108, WHITE, 0.12); bar(410, 332, 850 * out(seg(t, 0.62, 1.1)), 108, WHITE);
    const n = seg(t, 0.8, 1.5);
    alpha(seg(t, 0.85, 1.1), () => { text("15.0 - 16.9", 570, 400, 44, INK, 1, 1); text("Constant", 570, 360, 24, INK, 1, 1); text("3", 805, 400, 44, INK, 1, 1); text("Songs", 805, 360, 24, INK, 1, 1); text(String(Math.round(96 * out(n))), 1050, 400, 44, INK, 1, 1); text("Charts you both have", 1050, 360, 24, INK, 1, 1); text("Modifiers off, mirror allowed, no restart", 1304, 386, 30, WHITE, 0.9); });
    alpha(seg(t, 0.8, 1.1), () => { text(t > R1 ? "Kaito_Mochi is ready." : "Waiting for Kaito_Mochi to be ready.", 100, 126, 32); text("When you both are, a coin flip decides who picks first.", 100, 80, 28, WHITE, 0.5); });
    button(t, "Ready", P.me, { pressed: R2, done: "Ready", a: seg(t, 0.8, 1.1) });
  });
  tap(t, 2140, 104, R2);
  // the coin: a face of each side, thin while it turns
  const f = seg(t, FLIP, FLIP + 1.25);
  if (f > 0) {
    const turns = both(f) * Math.PI * 7, face = Math.cos(turns) >= 0 ? "them" : "me", thin = Math.max(0.04, Math.abs(Math.cos(turns))), up = Math.sin(f * 3.14) * 210, s = back(seg(t, FLIP, FLIP + 0.3)) * (1 + 0.12 * Math.sin(seg(t, FLIP + 1.25, FLIP + 1.6) * 3.14));
    const x = 1200, y = 610 + up;
    c.save(); c.translate(x, H - y); c.scale(thin * s, s);
    c.beginPath(); c.arc(0, 0, 178, 0, 7); c.fillStyle = rgb(P[face]); c.fill(); c.beginPath(); c.arc(0, 0, 154, 0, 7); c.save(); c.clip(); c.drawImage(ART[face === "me" ? "a" : "b"], -160, -160, 320, 320); c.restore(); c.lineWidth = 8; c.strokeStyle = rgb(WHITE, 0.9); c.beginPath(); c.arc(0, 0, 166, 0, 7); c.stroke(); c.restore();
    shards(1200, 610, seg(t, FLIP + 1.25, FLIP + 2), [P.me, WHITE, P.gold], { n: 26, reach: 760, seed: 9 });
    const s2 = out(seg(t, FLIP + 1.3, FLIP + 1.65));
    alpha(s2, () => { const wide = 620 * s2; bar(1200 - wide / 2 + 12, 296, wide, 92, P.me); text("Lumi picks first", 1200, 342, 46, INK, seg(t, FLIP + 1.4, FLIP + 1.7), 1); });
  }
}

// 2 picks and bans --------------------------------------------------------------------------------------------------
const TURNS = [["me", "Pick", 1, 1.5, 2.0], ["them", "Pick", 2, 0, 3.4], ["them", "Ban", 3, 0, 6.0], ["me", "Ban", 0, 7.0, 7.5]], LAST = 8.7;
function picks(t) {
  const n = TURNS.findIndex((u) => t < u[4]), turn = TURNS[n < 0 ? 4 : n], side = turn?.[0], pull = !turn ? 0 : side === "me" ? 0.5 : -0.5;
  backdrop(t + 7, 1.15, pull);
  const start = n > 0 ? TURNS[n - 1][4] + 0.1 : 0.5, colour = turn ? P[side] : P.gold;
  head(t, turn ? "Pick and ban" : "Songs set");
  // the time left, in the colour of whose turn it is, then red and beating
  let left = turn ? (n === 2 ? 30 - seg(t, start, start + 0.7) * 24.9 - Math.max(0, t - start - 0.7) * 2.1 : 30 - (t - start) * 3) : 0;
  left = clamp(left, 0, 30);
  const late = turn && left < 5.2, beat = late ? 1 - (left % 1) : 0;
  bar(0, 1068, W + 10, 12, WHITE, 0.1); if (turn) { bar(0, 1068, (W * left) / 30, 12, late ? mix(RED, WHITE, 0.35 * (1 - beat)) : colour); glowline((W * left) / 30, 1074, late ? RED : colour); }
  // the turns, a light going from one to the next
  const names = [...TURNS.map((u) => [u[0], u[1]]), [null, "Decider"]], cur = n < 0 ? 4 : n;
  names.forEach(([who, what], i) => {
    const x = 657 + i * 337, k = out(seg(t, 0.15 + i * 0.05, 0.5 + i * 0.05)), on = i === cur ? out(seg(t, start, start + 0.3)) : 0, was = i < cur, own = who ? P[who] : P.gold;
    alpha(k, () => shift(0, 50 * (1 - k), () => {
      bar(x, 982, 331, 64, WHITE, 0.1); if (was) bar(x, 982, 331, 64, own, 0.28 * P.flood + 0.06); bar(x, 982, 331 * on, 64, own);
      if (who) { cover(who === "me" ? "a" : "b", x + 105, 994, 40, 40); text(what, x + 157, 1014, 28, on > 0.5 ? INK : WHITE, on > 0.5 ? 1 : 0.85); } else text(what, x + 157, 1014, 28, on > 0.5 ? INK : WHITE, on > 0.5 ? 1 : 0.6, 1);
      if (i === cur) shine(x, 982, 331, 64, ((t - start) % 2.2) / 0.9, WHITE, 0.6, 80);
    }));
  });
  SONGS.forEach((s, i) => {
    const x = 218 + i * 428, y = 334, k = back(seg(t, 0.25 + i * 0.075, 0.75 + i * 0.075), 1.2), u = TURNS.find((v) => v[2] === i), done = u && t >= u[4], own = u ? P[u[0]] : P.gold;
    const since = u ? t - u[4] : -1, ban = done && u[1] === "Ban", pick = done && u[1] === "Pick", last = !u && t > LAST - 0.75;
    const chosen = u && u[3] && t > u[3] && !done ? out(seg(t, u[3], u[3] + 0.2)) : 0;
    const hit = done ? Math.sin(seg(t, u[4], u[4] + 0.38) * 3.14) : 0, shake = ban ? Math.sin(since * 60) * 10 * (1 - seg(since, 0.1, 0.42)) : 0;
    const drop = ban ? 16 * out(seg(since, 0.25, 0.6)) : 0, up = (chosen + (pick ? 1 : 0) + (last ? out(seg(t, LAST - 0.75, LAST - 0.4)) : 0)) * 18;
    alpha(seg(t, 0.25 + i * 0.075, 0.45 + i * 0.075), () => shift(shake + 120 * (1 - k), -420 * (1 - k) + up - drop, () => at(x + 120, y + 295, 1 + 0.05 * hit + 0.03 * chosen, () => {
      const edge = chosen ? P[u[0]] : pick || last ? own : null;
      bar(x - 6, y - 7, 416, 604, edge ?? WHITE, edge ? 0.95 : ban ? 0.06 : 0.1);
      cover(s[3], x + 5, y + 7, 390, 576, { zoom: 1.12 + 0.06 * Math.sin(t * 0.5 + i) + 0.1 * hit, dx: Math.sin(t * 0.4 + i * 1.3) * 26, grey: ban ? seg(since, 0.1, 0.5) : 0, a: ban ? lerp(1, 0.38, seg(since, 0.1, 0.5)) : 1 });
      inside(x + 5, y + 7, 390, 576, () => { const g = c.createLinearGradient(0, H - y - 330, 0, H - y); g.addColorStop(0, "rgba(0,0,0,0)"); g.addColorStop(1, "rgba(0,0,0,.88)"); c.fillStyle = g; c.fillRect(x - 200, H - y - 330, 700, 330); if (pick) { c.fillStyle = rgb(own, 0.16 * P.flood); c.fillRect(x - 200, H - y - 600, 700, 600); } });
      const dim = ban ? 0.5 : 1;
      text(s[1], x - 116, 382, 25, WHITE, 0.8 * dim); text(s[0], x - 103, 421, 34, WHITE, dim); bar(x - 81, 449, 132, 46, level(s[2]), dim); text(s[2], x - 21, 472, 27, WHITE, dim, 1);
      if (chosen) { c.save(); shape(x - 10, y - 12, 424, 614); c.setLineDash([130, 60]); c.lineDashOffset = -t * 420; c.lineWidth = 7; c.strokeStyle = rgb(WHITE, 0.95); c.stroke(); c.restore(); }
      if (pick) { shine(x, y, 404, 590, seg(since, 0, 0.5), WHITE, 0.95, 170); const w = out(seg(since, 0.08, 0.34)); bar(x, 864, 404 * w, 60, own); alpha(seg(since, 0.2, 0.36), () => { cover(u[0] === "me" ? "a" : "b", x + 143, 873, 42, 42); text("Pick", x + 194, 894, 28, INK); }); }
      if (ban) {
        const mx = x + 129, my = 652, a = out(seg(since, 0, 0.13)), b = out(seg(since, 0.1, 0.23)), r = 96; c.save(); c.lineCap = "butt"; c.lineWidth = 26; c.strokeStyle = rgb(RED);
        const line = (x0, y0, x1, y1, q) => { if (q <= 0) return; c.beginPath(); c.moveTo(x0, H - y0); c.lineTo(lerp(x0, x1, q), H - lerp(y0, y1, q)); c.stroke(); };
        line(mx - r, my + r, mx + r, my - r, a); line(mx + r, my + r, mx - r, my - r, b); c.restore();
        bar(x, 864, 404 * out(seg(since, 0.2, 0.42)), 60, RED); alpha(seg(since, 0.3, 0.45), () => { cover(u[0] === "me" ? "a" : "b", x + 143, 873, 42, 42); text("Ban", x + 194, 894, 28, WHITE); });
      }
      if (last) { shine(x, y, 404, 590, seg(t, LAST - 0.7, LAST - 0.1), P.gold, 0.95, 190); shine(x, y, 404, 590, seg(t, LAST + 0.5, LAST + 1.1), P.gold, 0.6, 190); bar(x, 864, 404 * out(seg(t, LAST - 0.6, LAST - 0.3)), 60, P.gold); text("Decider", x + 188, 894, 28, INK, seg(t, LAST - 0.45, LAST - 0.25), 1); }
    })));
    if (u) shards(x + 130, y + 300, seg(since, 0.02, 0.75), ban ? [RED, [120, 30, 36]] : [own, WHITE], { n: 20, reach: 430, seed: i * 31, flat: 0.9 });
    if (!u) shards(x + 130, y + 300, seg(t, LAST - 0.7, LAST + 0.1), [P.gold, WHITE], { n: 24, reach: 460, seed: 77, flat: 0.9 });
  });
  // the two players, the one choosing lit
  [["me", "A", "Lumi", "#2418", 158], ["them", "B", "Kaito_Mochi", "#0814", 76]].forEach(([who, letter, name, tag, y]) => {
    const on = who === side ? out(seg(t, start, start + 0.3)) : 0, k = out(seg(t, 0.3, 0.7));
    alpha(k, () => shift(-90 * (1 - k), 0, () => { bar(115, y, 621, 72, WHITE, 0.1); fade(115, y, 621 * on, 72, P[who], 0.85 * P.flood + 0.1, 0.2); bar(115, y, 9, 72, P[who]); text(letter, 140, y + 36, 32, P.gold); cover(who === "me" ? "a" : "b", 190, y + 10, 52, 52); const w = text(name, 256, y + 36, 34); text(tag, 268 + w, y + 36, 23, WHITE, 0.6); text(on ? (turn[1] === "Pick" ? "Picking" : "Banning") + ".".repeat(1 + (Math.floor(t * 3) % 3)) : "", 560, y + 36, 28, WHITE, on); }));
  });
  if (turn) {
    const k = out(seg(t, start, start + 0.3)); alpha(k, () => shift(50 * (1 - k), 0, () => { text(side === "me" ? `${turn[1]} one chart` : `Kaito_Mochi ${turn[1] === "Pick" ? "picks" : "bans"}`, 790, 206, 44); text(turn[1] === "Pick" ? "The one left at the end is the decider." : "Picked charts are safe. At 0 one is banned at random.", 790, 154, 28, WHITE, 0.5); }));
    at(2150, 234, 1 + (late ? 0.35 * (1 - out(beat)) : 0), () => text(String(Math.ceil(left)), 2150, 234, 84, late ? RED : WHITE, 1, 1));
    if (side === "me" && turn[3]) { const ready = t > turn[3]; button(ready ? t : 0, turn[1], ready ? (turn[1] === "Ban" ? RED : P.me) : [90, 96, 106], { pressed: turn[4] - 0.08, a: ready ? 1 : 0.55 }); }
  } else alpha(seg(t, LAST, LAST + 0.3), () => { text("The match starts in a moment", 790, 180, 40); });
  TURNS.forEach((u) => { if (u[3]) { tap(t, 218 + u[2] * 428 + 130, 640, u[3]); tap(t, 2140, 104, u[4] - 0.08); } });
}
function glowline(x, y, colour) { const g = c.createRadialGradient(x, H - y, 0, x, H - y, 90); g.addColorStop(0, rgb(colour, 0.9)); g.addColorStop(1, rgb(colour, 0)); c.fillStyle = g; c.fillRect(x - 90, H - y - 90, 180, 180); }

// 3 the countdown, on the sound's own beats, and the way into the song ------------------------------------------------
const BEAT = 1.2, LEAD = 0.5; // the sound's beats are 1.2 s apart, the second thump 0.26 s after the first
const thump = (u) => (u < 0 ? 0 : Math.exp(-u * 9) * 1 + (u > 0.26 ? Math.exp(-(u - 0.26) * 9) * 0.55 : 0));
function pulse(u) { // a heartbeat as a line, u from its first thump
  const bump = (at0, w, h) => h * Math.exp(-(((u - at0) / w) ** 2)); return bump(-0.05, 0.018, -34) + bump(0, 0.02, 250) + bump(0.045, 0.02, -120) + bump(0.26, 0.024, 120) + bump(0.31, 0.024, -52);
}
function countdown(t, song, art) {
  const n = Math.floor((t - LEAD) / BEAT), u = t - LEAD - n * BEAT, live = n >= 0 && n < 3, end = LEAD + 3 * BEAT, kick = live ? thump(u) : t >= end ? thump(t - end) * 0.6 : 0;
  c.fillStyle = "#000"; c.fillRect(0, 0, W, H);
  const tint = [P.me, P.gold, P.them][clamp(n, 0, 2)];
  full(art, 1.1 + 0.012 * t + 0.035 * kick, seg(t, 0, 0.5), lerp(0.76, 0.6, seg(t, end - 0.2, end + 0.5)));
  // both sides' colours close in with each beat
  const close = 170 + 150 * clamp(n + 1, 0, 3) + 80 * kick, a = 0.55 * P.flood + 0.15, off = out(seg(t, end, end + 0.5));
  alpha(1 - off, () => { fade(-60 - 700 * off, 0, close + 400, H, P.me, a, 0); fade(W + 290 - close - 400 + 700 * off, 0, close + 460, H, P.them, 0, a); });
  // the line, beating like the sound, straight as a judgement line at the end
  const flat = 1 - out(seg(t, end, end + 0.35)), speed = 640, y0 = 540;
  c.save(); c.beginPath();
  for (let x = 0; x <= W; x += 5) { const time = t - (W / 2 - x) / -speed - 0; let y = 0; const local = t + (x - W / 2) / speed; for (let i = 0; i < 3; i++) { const when = LEAD + i * BEAT; if (local <= t + 0.001 || true) y += (t >= when ? pulse(local - when - 0) : 0) * (t >= when ? Math.exp(-(t - when) * 0.9) : 0); } c.lineTo(x, H - y0 - y * flat); }
  c.lineJoin = "round"; c.lineWidth = 20; c.strokeStyle = rgb(tint, 0.22 + 0.3 * kick); c.stroke(); c.lineWidth = 6; c.strokeStyle = rgb(mix(WHITE, P.gold, seg(t, end, end + 0.4)), 0.95 * seg(t, 0.1, 0.4)); c.stroke(); c.restore();
  if (live) {
    const s = lerp(1.7, 1, out5(seg(u, 0, 0.28))) + 0.05 * kick, go = seg(u, BEAT - 0.22, BEAT);
    for (let i = 0; i < 2; i++) { const r = seg(u, i * 0.26, i * 0.26 + 0.75); if (r > 0 && r < 1) { c.save(); const w = lerp(260, 1150 - i * 300, out(r)), h = w * 0.82; shape(1200 - w / 2 + (h * SLOPE) / 2, 540 - h / 2, w, h); c.lineWidth = 9 * (1 - r); c.strokeStyle = rgb(tint, 0.9 * (1 - r)); c.stroke(); c.restore(); } }
    alpha(seg(u, 0, 0.06) * (1 - go), () => at(1200, 540, s + 0.25 * inn(go), () => { const w = 330, h = 330; bar(1200 - w / 2 + (h * SLOPE) / 2, 540 - h / 2, w, h, INK, 0.82); bar(1200 - w / 2 + (h * SLOPE) / 2, 540 - h / 2, w, 14, tint); text(String(3 - n), 1200, 545, 260, WHITE, 1, 1); }));
    shards(1200, 540, seg(u, 0, 0.7), [tint, WHITE], { n: 14, reach: 800, seed: n * 13, size: 42 });
  }
  const k = out(seg(t, 0.15, 0.6)) * (1 - seg(t, end, end + 0.3));
  alpha(k, () => { shift(-60 * (1 - out(seg(t, 0.15, 0.6))), 0, () => { text(song[0], 110, 150, 70); text(song[1], 96, 92, 32, WHITE, 0.6); bar(130, 200, 170, 56, level(song[2])); text(song[2], 207, 228, 33, WHITE, 1, 1); }); text(song[4] ?? "Song 1 of 3", 2290, 92, 40, WHITE, 0.8, 2); });
}
/** the game's own loading screen, only sketched */
function loading(t, song, art) {
  c.fillStyle = "#000"; c.fillRect(0, 0, W, H); full(art, 1.05 + 0.01 * t, 1, 0.55);
  cover(art, 1290, 250, 960, 580, { zoom: 1.02 }); bar(1290, 250, 960, 5, WHITE); bar(1290, 826, 960, 4, WHITE);
  bar(330, 560, 820, 170, [0, 0, 0], 0.66); text(song[0], 370, 668, 64); text(song[1], 354, 604, 32, WHITE, 0.7); bar(1020, 560, 130, 170, WHITE); text(song[2].split(" ")[1].split(".")[0], 1064, 662, 62, INK, 1, 1); text(song[2].split(" ")[0], 1058, 600, 26, INK, 1, 1);
  text("(màn loading của game, vẽ phác)", 300, 480, 30, WHITE, 0.55); text("Loading...", 2260, 90, 34, WHITE, 0.55 + 0.35 * Math.sin(t * 5), 2);
}
const CROSS = LEAD + 3 * BEAT + 0.12, FADE = 0.75;
function start(t, song, art) { countdown(t, song, art); const k = both(seg(t, CROSS, CROSS + FADE)); if (k > 0) alpha(k, () => loading(t - CROSS, song, art)); }

// 4 while a song plays -----------------------------------------------------------------------------------------------
function playing(t) {
  c.fillStyle = "#000"; c.fillRect(0, 0, W, H); full("lantern", 1.05, 1, 0.72);
  bar(300, 60, 1800, 8, P.gold, 0); c.fillStyle = rgb([255, 236, 159], 0.9); c.fillRect(0, H - 250, W, 7);
  for (let i = 0; i < 16; i++) { const when = 0.35 + i * 0.27, d = (when - t) * 1150; if (d > 900) continue; const x = 640 + rand(i + 5) * 1150; if (d > 0) { const col = i % 5 === 3 ? P.them : i % 4 === 2 ? P.gold : P.me; c.fillStyle = rgb(col); c.fillRect(x - 105, H - 250 - d - 12, 210, 24); c.strokeStyle = "#fff"; c.lineWidth = 3; c.strokeRect(x - 105, H - 250 - d - 12, 210, 24); } else { const k = seg(-d / 1150, 0, 0.4); if (k < 1) { c.save(); c.translate(x, H - 250); c.rotate(0.78); c.strokeStyle = rgb([255, 236, 159], 1 - k); c.lineWidth = 9 * (1 - k); const r = 40 + 90 * out(k); c.strokeRect(-r, -r, r * 2, r * 2); c.restore(); } } }
  text("0412870", 2330, 1010, 58, WHITE, 1, 2); text("Paper Lanterns", 60, 60, 34); text("IN Lv.15", 2330, 60, 34, WHITE, 1, 2); text("128", 1200, 1010, 76, WHITE, 1, 1); text("COMBO", 1200, 955, 28, WHITE, 1, 1);
  // the board: the rows change places, the lead pops and takes the colour of who has it
  const swap = both(seg(t, 1.9, 2.3)), mine = 99.02 + 0.16 * seg(t, 0, 1.9) + 0.1 * seg(t, 1.9, 4), other = 99.14 + 0.02 * Math.sin(t), lead = mine - other, first = swap > 0.5;
  const row = (y, who, value, name, place, flash) => { fade(52, y - 27, 560, 54, P[who], who === "me" ? 0.5 : 0.34, 0); shine(52, y - 27, 560, 54, flash, WHITE, 0.6, 60); bar(52, y - 27, 7, 54, P[who]); text(String(place), 76, y, 34, WHITE, 0.95); text(digits(value), 116, y, 34); text(name, 262, y, 30, WHITE, 0.8); };
  const hop = Math.sin(swap * 3.14) * 34, flash = seg(t, 2.1, 2.6);
  shift(-hop, 0, () => row(lerp(640, 702, 1 - swap === 1 ? 0 : swap), "me", mine, "Lumi", first ? 1 : 2, flash)); shift(hop, 0, () => row(lerp(702, 640, swap), "them", other, "Kaito_Mochi", first ? 2 : 1, 0));
  const pop = 1 + 0.45 * (seg(t, 2.05, 2.12) - out(seg(t, 2.12, 2.5)));
  text("Total", 66, 582, 34, WHITE, 0.9); at(190, 582, pop, () => text((lead > 0 ? "+" : "") + digits(lead), 156, 582, 36, lead > 0 ? P.me : P.them));
}

// 5 between two songs -----------------------------------------------------------------------------------------------
function between(t) {
  backdrop(t + 20, 1, 0.4 * out(seg(t, 2.1, 2.7)));
  head(t, "Song 3 of 3");
  const rows = [[1, "me", 99.1, 99.62], [3, "them", 99.54, 98.85], [2, null]];
  rows.forEach(([i, who, a, b], j) => {
    const y = 726 - j * 156, k = out5(seg(t, 0.2 + j * 0.1, 0.75 + j * 0.1)), s = SONGS[i];
    alpha(seg(t, 0.2 + j * 0.1, 0.4 + j * 0.1), () => shift(-420 * (1 - k), 0, () => {
      bar(110, y, 1460, 138, WHITE, who ? 0.1 : 0.16); if (!who) { fade(110, y, 1460, 138, P.gold, 0.26 + 0.1 * Math.sin(t * 3), 0); shine(110, y, 1460, 138, ((t - 1) % 2.4) / 1.1, P.gold, 0.4); }
      cover(s[3], 110, y, 230, 138, { zoom: 1.15, dx: Math.sin(t * 0.5 + j) * 10 }); text(s[0], 346, y + 95, 36); bar(344, y + 17, 108, 40, level(s[2])); text(s[2], 393, y + 37, 24, WHITE, 1, 1);
      if (!who) { text("Decider", 462, y + 37, 26, P.gold); text("Up next", 1510, y + 69, 32, WHITE, 1, 2); return; }
      cover(who === "me" ? "a" : "b", 472, y + 18, 38, 38); text("Pick", 520, y + 37, 26, WHITE, 0.6);
      const n = out(seg(t, 0.55 + j * 0.35, 1.15 + j * 0.35)), done = seg(t, 1.15 + j * 0.35, 1.4 + j * 0.35), win = a > b;
      const cell = (x, v, mine, won) => { if (won) fade(x - 160, y, 190, 138, P[mine], 0, 0.75 * done * (0.4 + 0.6 * P.flood)); at(x - 60, y + 69, 1 + (won ? 0.14 * Math.sin(done * 3.14) : 0), () => text(digits(v * n), x, y + 69, 38, WHITE, won ? 1 : lerp(1, 0.5, done), 2)); };
      cell(1350, a, "me", win); cell(1520, b, "them", !win);
    }));
  });
  alpha(seg(t, 0.4, 0.6), () => { cover("a", 1265, 880, 48, 48); cover("b", 1435, 880, 48, 48); bar(1254, 872, 48, 5, P.me); bar(1424, 872, 48, 5, P.them); });
  // the totals pull on each other, and the edge stops where the lead is
  const n = out(seg(t, 1.5, 2.2)), k = out(seg(t, 0.5, 0.9)), pull = 0.5 + 0.06 * Math.sin(seg(t, 1.5, 2.2) * 9.4) * (1 - seg(t, 1.5, 2.2)) + 0.1 * back(seg(t, 2.1, 2.6), 3), full0 = 1460 * k, edge = full0 * pull;
  alpha(k, () => { bar(110, 272, full0, 108, P.them, 0.5 * P.flood + 0.12); bar(110, 272, edge, 108, P.me); bar(110 + edge - 8, 262, 16, 128, WHITE, 1); shine(110, 272, edge, 108, seg(t, 2.2, 2.9), WHITE, 0.7); text("Lumi", 128, 326, 34, INK); text(digits(198.64 * n), 110 + edge - 46, 326, 52, INK, 1, 2); text("Kaito_Mochi", 110 + edge + 40, 326, 34, WHITE, 0.95); text(digits(198.47 * n), 1520, 326, 48, WHITE, 1, 2); });
  alpha(seg(t, 2.3, 2.6), () => text("You lead by 0.17% before the last song.", 80, 220, 30, WHITE, 0.75));
  const m = out(seg(t, 0.35, 0.85)); alpha(m, () => shift(160 * (1 - m), 0, () => { cover("shift", 1753, 582, 567, 348, { zoom: 1.12 + 0.04 * Math.sin(t), dx: Math.sin(t * 0.6) * 18 }); bar(1753, 922, 567, 8, P.gold); text("Red Shift Parade", 1660, 534, 44); text("Orbit Drive", 1650, 484, 28, WHITE, 0.6); bar(1675, 394, 170, 56, level("AT")); text("AT 16.6", 1752, 422, 33, WHITE, 1, 1); text("Your best 98.74%", 1880, 422, 28, WHITE, 0.6); text("Kaito_Mochi is ready", 1950, 126, 30, WHITE, 1, 2); text("Starts by itself in 0:42", 1950, 84, 28, WHITE, 0.6, 2); }));
  button(t, "Ready", P.me, { a: seg(t, 0.6, 0.9), pressed: 3.7 }); tap(t, 2140, 104, 3.7);
}

// 6 the result ------------------------------------------------------------------------------------------------------
function result(t) {
  const WIN = 2.0; backdrop(t + 30, 1.2, 1.4 * out(seg(t, WIN, WIN + 0.6)));
  const n = out(seg(t, 0.4, WIN)), a = 297.76 * n, b = 297.67 * n * (1 - 0.0004 * Math.sin(t * 11) * (1 - n)), won = out(seg(t, WIN, WIN + 0.35)), show = seg(t, 0.1, 0.4);
  alpha(won, () => fade(-300, 0, 1700 * won, H, P.me, 0.36 * P.flood, 0));
  const track = (y, x, who, name, v, win) => alpha(show, () => { bar(x, y, 1000, 120, WHITE, 0.1); const w = 1000 * clamp((v / 297.76) ** 3); if (win) bar(x, y, w, 120, mix(P[who], WHITE, 0)); else fade(x, y, w, 120, P[who], 0.55 * P.flood + 0.1, 0.12); if (win) shine(x, y, 1000, 120, ((t - WIN) % 2.3) / 0.9, WHITE, 0.7); cover(who === "me" ? "a" : "b", x + 38, y + 22, 76, 76); const words = (ink) => { text(name, x + 134, y + 60, 42, ink); at(x + 850, y + 60, 1 + (win ? 0.12 * Math.sin(seg(t, WIN, WIN + 0.4) * 3.14) : 0), () => text(digits(v), x + 952, y + 60, 68, ink, 1, 2)); }; words(WHITE); if (win) inside(x, y, w, 120, () => { bar(x, y, w, 120, P[who]); shine(x, y, 1000, 120, ((t - WIN) % 2.3) / 0.9, WHITE, 0.7); cover("a", x + 38, y + 22, 76, 76); words(INK); }); });
  track(480, 108, "me", "Lumi", a, true); track(348, 74, "them", "Kaito_Mochi", b, false);
  const s = back(seg(t, WIN + 0.05, WIN + 0.45), 1.6);
  if (t > WIN) { alpha(seg(t, WIN, WIN + 0.15), () => at(260, 820, lerp(1.5, 1, s), () => { bar(128, 662, 306, 316, P.me); cover("a", 136, 670, 290, 300); shine(136, 670, 290, 300, seg(t, WIN + 0.2, WIN + 0.8), WHITE, 0.9); }));
    const drop = seg(t, WIN + 0.3, WIN + 0.75), y = 890 + 260 * (1 - drop) ** 2 - (drop > 0.7 ? Math.sin(((drop - 0.7) / 0.3) * 3.14) * -26 : 0); alpha(drop * 3, () => at(520, y + 30, 1, () => icon("crown", 490, y, 64, P.gold, 1, 2.2), 0.3 * (1 - drop)));
    const k = out(seg(t, WIN + 0.15, WIN + 0.5)); alpha(k, () => shift(-60 * (1 - k), 0, () => { text("Lumi", 470, 834, 84); text("wins by 0.09%", 452, 744, 44, P.gold); }));
    shards(300, 800, seg(t, WIN + 0.05, WIN + 1.4), [P.me, WHITE, P.gold], { n: 46, reach: 1150, seed: 4, size: 46, flat: 0.8 }); shards(700, 700, seg(t, WIN + 0.6, WIN + 1.9), [P.gold, P.me], { n: 26, reach: 900, seed: 60, size: 36, flat: 0.8 }); }
  [[1, "me", 99.1, 99.62], [3, "them", 99.54, 98.85], [2, null, 99.12, 99.2]].forEach(([i, who, p, q], j) => { const x = 1250 - j * 42.3, y = 712 - j * 158, k = out5(seg(t, 0.3 + j * 0.12, 0.9 + j * 0.12)), s2 = SONGS[i]; alpha(k, () => shift(500 * (1 - k), 0, () => { bar(x, y, 1080, 138, WHITE, 0.1); cover(s2[3], x, y, 180, 138, { zoom: 1.2 }); text(s2[0], x + 186, y + 95, 36); bar(x + 184, y + 17, 108, 40, level(s2[2])); text(s2[2], x + 233, y + 37, 24, WHITE, 1, 1); if (who) { cover(who === "me" ? "a" : "b", x + 312, y + 18, 38, 38); text("Pick", x + 360, y + 37, 26, WHITE, 0.6); } else text("Decider", x + 302, y + 37, 26, P.gold); fade(x + (p > q ? 700 : 870), y, 190, 138, p > q ? P.me : P.them, 0, 0.7 * (0.4 + 0.6 * P.flood)); text(digits(p), x + 860, y + 69, 36, WHITE, p > q ? 1 : 0.5, 2); text(digits(q), x + 1030, y + 69, 36, WHITE, q > p ? 1 : 0.5, 2); })); });
  const g = out(seg(t, WIN + 0.8, WIN + 1.2)); alpha(g, () => shift(0, -120 * (1 - g), () => { bar(1810, 66, 270, 144, P.me); icon("refresh-cw", 1896, 126, 60, INK); text("Rematch", 1926, 104, 26, INK, 1, 1); bar(2090, 66, 360, 144, WHITE); icon("arrow-left", 2221, 126, 60, INK); text("Back to 1v1", 2251, 104, 26, INK, 1, 1); }));
  text("3 songs, constant 15.0 - 16.9", 80, 138, 30, WHITE, 0.7 * show);
}

// the whole film ----------------------------------------------------------------------------------------------------
const LINES = [
  [waiting, 6.4, "1. Phòng chờ", "hai bên trượt vào, Ready thì tràn màu của mình, tung đồng xu"],
  [picks, 10.2, "2. Chọn và cấm", "thanh giờ theo màu người đang chọn, 5 giây cuối đập đỏ, chọn thì quét sáng, cấm thì gạch chéo"],
  [(t) => start(t, SONGS[1], "lantern"), 6.4, "3. Đếm ngược", "khớp từng nhịp tim trong file của bạn, rồi crossfade sang màn loading"],
  [playing, 4, "4. Trong bài", "đổi chỗ khi vượt điểm, mức chênh nảy lên"],
  [between, 4.6, "5. Giữa hai bài", "Acc chạy số, hai màu kéo co theo tổng điểm"],
  [result, 5.6, "6. Kết quả", "đếm tới tổng cuối, vương miện rơi xuống, màu người thắng tràn màn hình"],
];
const starts = LINES.reduce((all, l) => [...all, all.at(-1) + l[1]], [0]), TOTAL = starts.at(-1);
function film(t) {
  const i = Math.max(0, starts.findIndex((s, j) => t < starts[j + 1])), [fn, long, name, note] = LINES[i], u = t - starts[i];
  c.save(); c.beginPath(); c.rect(0, 0, W, H); c.clip(); fn(u);
  // a slanted pass of both colours from one screen to the next
  const o = seg(u, long - 0.24, long), b = seg(u, 0, 0.22);
  if (o > 0 && i < LINES.length - 1) { const w = W + 700; bar(-400, 0, w * out(o), H, P.me); bar(-560, 0, w * out(o), H, [5, 7, 11]); }
  if (i && b < 1) { const x = (W + 900) * both(b); bar(-400 + x, 0, W + 800, H, P.them); bar(-240 + x, 0, W + 800, H, [5, 7, 11]); }
  c.restore();
  c.fillStyle = "#10141c"; c.fillRect(0, H, W, CAP); c.fillStyle = rgb(P.gold); c.fillRect(0, H, 10, CAP);
  const w = text(name, 40, -CAP / 2, 38, P.gold); text(note, 64 + w, -CAP / 2, 32, WHITE, 0.85);
}
