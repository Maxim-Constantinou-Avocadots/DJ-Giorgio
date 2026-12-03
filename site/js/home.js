// Home page behaviour. Data comes from Wix through the modules in /js/wix/ (installed next to the
// pages): the calendar reads the "Calendar" CMS collection, the booking request is the
// "Booking request" Wix Form rendered from its live schema. Nothing here names a form field.

const CALENDAR = "Calendar";
const BOOKING_FORM_ID = "688add83-4008-4adb-bf4a-afd3c3d16a0c";
const CONTACT_FORM_ID = "43c40f3d-8a6d-4050-ae02-ffcbbde20286";
const WHATSAPP = "https://wa.me/35796552794";
// To use the client's licensed track: upload it next to the pages (e.g. /audio/track.mp3) and set it here.
const TRACK_URL = null;

const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
const esc = (v) => String(v ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const ARROW = '<svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M3 8h10M9 4l4 4-4 4"/></svg>';

/* ─── Sound: autoplay when allowed, with an explicit play/pause control ─────────────────── */
const sound = (() => {
  let ac, master, analyser, audioEl, noise, timer, pauseTimer, operation = 0, nextTime = 0, stepIndex = 0, playing = false;
  const listeners = new Set();
  const bins = new Uint8Array(32);
  const emit = () => listeners.forEach((fn) => fn(playing));
  const CHORDS = [[55, 220, 261.6, 329.6], [43.65, 174.6, 220, 261.6], [65.41, 196, 261.6, 329.6], [49, 196, 246.9, 293.7]];

  function init() {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ac = new AC();
    master = ac.createGain();
    master.gain.value = 0;
    analyser = ac.createAnalyser();
    analyser.fftSize = 64;
    analyser.smoothingTimeConstant = 0.8;
    master.connect(analyser);
    analyser.connect(ac.destination);
    if (TRACK_URL) {
      audioEl = new Audio(TRACK_URL);
      audioEl.loop = true;
      ac.createMediaElementSource(audioEl).connect(master);
      return;
    }
    noise = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
    const d = noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  function schedule() {
    const spb = 60 / 122 / 4;
    while (nextTime < ac.currentTime + 0.12) {
      hit(stepIndex, nextTime, spb);
      nextTime += spb;
      stepIndex = (stepIndex + 1) % 64;
    }
  }
  function hit(s, t, spb) {
    const b = s % 16, chord = CHORDS[Math.floor(s / 16)];
    if (b % 4 === 0) kick(t);
    if (b % 4 === 2) { noiseHit(t, "highpass", 7500, 0.2, 0.05); bass(chord[0], t); }
    if (b % 2 === 1) noiseHit(t, "highpass", 9000, 0.06, 0.03);
    if (b === 4 || b === 12) noiseHit(t, "bandpass", 1400, 0.32, 0.16);
    if (b === 0) pad(chord.slice(1), t, spb * 16);
  }
  function kick(t) {
    const o = ac.createOscillator(), g = ac.createGain();
    o.frequency.setValueAtTime(150, t);
    o.frequency.exponentialRampToValueAtTime(42, t + 0.12);
    g.gain.setValueAtTime(0.9, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.38);
    o.connect(g).connect(master);
    o.start(t); o.stop(t + 0.4);
  }
  function noiseHit(t, type, freq, vol, dur) {
    const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
    s.buffer = noise; f.type = type; f.frequency.value = freq;
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    s.connect(f).connect(g).connect(master);
    s.start(t); s.stop(t + dur + 0.02);
  }
  function bass(freq, t) {
    const o = ac.createOscillator(), f = ac.createBiquadFilter(), g = ac.createGain();
    o.type = "sawtooth"; o.frequency.value = freq * 2;
    f.type = "lowpass"; f.frequency.value = 380;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.2, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.2);
    o.connect(f).connect(g).connect(master);
    o.start(t); o.stop(t + 0.22);
  }
  function pad(chord, t, dur) {
    const f = ac.createBiquadFilter(), g = ac.createGain();
    f.type = "lowpass";
    f.frequency.setValueAtTime(600, t);
    f.frequency.linearRampToValueAtTime(1700, t + dur * 0.5);
    f.frequency.linearRampToValueAtTime(700, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(0.045, t + 0.4);
    g.gain.linearRampToValueAtTime(0.0001, t + dur);
    f.connect(g).connect(master);
    for (const freq of chord) for (const detune of [-7, 7]) {
      const o = ac.createOscillator();
      o.type = "sawtooth"; o.frequency.value = freq; o.detune.value = detune;
      o.connect(f); o.start(t); o.stop(t + dur + 0.05);
    }
  }
  async function start({ automatic = false } = {}) {
    if (playing) return true;
    const request = ++operation;
    clearTimeout(pauseTimer);
    try {
      if (!ac) init();
      if (!ac) return false;
      // Always request playback, including when a new context starts suspended.
      // Bound the autoplay wait because blocked resume() promises can remain pending.
      const resume = ac.resume();
      const media = audioEl ? audioEl.play() : Promise.resolve();
      const playback = Promise.all([resume, media]);
      let deadline;
      const started = automatic
        ? await Promise.race([playback.then(() => true), new Promise((resolve) => { deadline = setTimeout(() => resolve(false), 750); })])
        : (await playback, true);
      clearTimeout(deadline);
      if (!started || request !== operation || ac.state !== "running") return false;
      master.gain.setTargetAtTime(0.5, ac.currentTime, 0.4);
      if (!audioEl) {
        nextTime = ac.currentTime + 0.06;
        clearInterval(timer);
        timer = setInterval(schedule, 25);
      }
      playing = true;
      emit();
      return true;
    } catch {
      if (request === operation) {
        playing = false;
        clearInterval(timer);
        audioEl?.pause();
        emit();
      }
      return false;
    }
  }
  function pause() {
    operation++;
    playing = false;
    clearInterval(timer);
    clearTimeout(pauseTimer);
    audioEl?.pause();
    if (ac) {
      master.gain.setTargetAtTime(0, ac.currentTime, 0.12);
      pauseTimer = setTimeout(() => { if (!playing) ac.suspend().catch(() => {}); }, 500);
    }
    emit();
  }
  return {
    subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn); },
    get playing() { return playing; },
    levels() { if (!playing || !analyser) return null; analyser.getByteFrequencyData(bins); return bins; },
    start,
    pause,
  };
})();

// A visitor's pause choice survives navigation and reloads in this tab.
const MUSIC_PREFERENCE = "giorgio-music-paused";
let musicPaused = false;
try { musicPaused = sessionStorage.getItem(MUSIC_PREFERENCE) === "true"; } catch {}
function rememberMusicPause(paused) {
  musicPaused = paused;
  try { sessionStorage.setItem(MUSIC_PREFERENCE, String(paused)); } catch {}
}
function showSoundState(on) {
  $$("[data-sound]").forEach((btn) => {
    btn.setAttribute("aria-pressed", String(on));
    const label = on ? "Pause music" : "Play music";
    btn.setAttribute("aria-label", label);
    btn.setAttribute("title", label);
    const icon = $(".eqi", btn);
    if (icon) {
      icon.classList.toggle("on", on);
      icon.innerHTML = on
        ? '<svg width="18" height="18" viewBox="0 0 18 18" fill="currentColor" aria-hidden="true"><rect x="4" y="3" width="3" height="12" rx="1"/><rect x="11" y="3" width="3" height="12" rx="1"/></svg>'
        : '<svg width="18" height="18" viewBox="0 0 18 18" fill="currentColor" aria-hidden="true"><path d="M5 3.5a.7.7 0 0 1 1.05-.6l8 5a.7.7 0 0 1 0 1.2l-8 5A.7.7 0 0 1 5 13.5z"/></svg>';
    }
    const t = $("[data-sound-text]", btn);
    if (t) t.textContent = label;
  });
}
function stopMusicUnlock() {
  document.removeEventListener("click", unlockMusic, true);
  document.removeEventListener("pointerup", unlockMusic, true);
  document.removeEventListener("keydown", unlockMusic, true);
}
function unlockMusic(event) {
  if (!event.isTrusted || musicPaused || event.target?.closest?.("[data-sound]")) return;
  if (event.type === "keydown" && (event.repeat || !["Enter", " "].includes(event.key))) return;
  void sound.start().then((started) => { if (started) stopMusicUnlock(); });
}
$$("[data-sound]").forEach((btn) => btn.addEventListener("click", () => {
  stopMusicUnlock();
  if (sound.playing) {
    rememberMusicPause(true);
    sound.pause();
  } else {
    rememberMusicPause(false);
    void sound.start();
  }
}));
sound.subscribe(showSoundState);
showSoundState(false);
if (!musicPaused) {
  document.addEventListener("click", unlockMusic, true);
  document.addEventListener("pointerup", unlockMusic, true);
  document.addEventListener("keydown", unlockMusic, true);
  void sound.start({ automatic: true }).then((started) => { if (started) stopMusicUnlock(); });
}

/* ─── The logomark, exploded: hero and contact band ──────────────────────────────────────── */
const MARK = [
  [0, 95, 20, 48, 0], [31.5, 67, 20, 110, 0], [62.5, 29, 20, 49, 0], [62.5, 160, 20, 49, 0],
  [69.5, 88, 6, 62, 1], [94, 0, 20, 49, 0], [94, 95, 20, 48, 0], [94, 189, 20, 49, 0],
  [101, 60, 6, 24, 1], [101, 154, 6, 24, 1], [125, 95, 20, 48, 0], [125, 160, 20, 49, 0],
  [132, 31, 6, 53, 1], [157, 93, 20, 84, 0], [164, 69, 6, 15, 1], [189, 95, 20, 48, 0],
];
const SCALE = 3.4;
$$("[data-eq]").forEach((box) => {
  const layers = [0, 1, 2].map((n) => `<div class="lay l${n + 1}">` + MARK.map(([x, y, w, h, thin], i) => i % 3 !== n ? "" :
    `<div class="pw" style="left:${x * SCALE}px;top:${y * SCALE}px;width:${w * SCALE}px;height:${h * SCALE}px"><div class="pl" data-i="${i}"><div class="pi d${i % 5}${thin ? " thin" : ""}"></div></div></div>`).join("") + "</div>");
  box.innerHTML = layers.join("");
  if (!box.hasAttribute("data-interactive")) return;

  const host = box.closest("section");
  // Scale the graphic so it fits the hero: its height, and beside the headline on wide screens.
  const fit = () => {
    const w = host.offsetWidth, inner = Math.min(w, 1280) - 80, byWidth = w > 1000 ? (inner * 0.38) / 711 : 1;
    box.style.setProperty("--hs", Math.min(1, (host.offsetHeight * 0.88) / 810, byWidth).toFixed(3));
  };
  fit();
  if ("ResizeObserver" in window) new ResizeObserver(fit).observe(host); else window.addEventListener("resize", fit);
  host.addEventListener("pointermove", (e) => {
    const r = host.getBoundingClientRect();
    host.style.setProperty("--px", (((e.clientX - r.left) / r.width - 0.5) * 36).toFixed(1));
    host.style.setProperty("--py", (((e.clientY - r.top) / r.height - 0.5) * 28).toFixed(1));
  });
  host.addEventListener("pointerleave", () => { host.style.setProperty("--px", "0"); host.style.setProperty("--py", "0"); });

  const bars = $$(".pl", box);
  let raf = 0;
  const loop = () => {
    const lv = sound.levels();
    if (!lv) return;
    bars.forEach((b) => { const i = +b.dataset.i; b.style.transform = `scaleY(${(0.5 + (lv[(i * 3 + 1) % 22] / 255) * 0.8).toFixed(3)})`; });
    raf = requestAnimationFrame(loop);
  };
  sound.subscribe((on) => {
    box.classList.toggle("live", on);
    cancelAnimationFrame(raf);
    if (on) loop(); else bars.forEach((b) => (b.style.transform = ""));
  });
});

/* ─── Marquee: duplicate once for a seamless loop ────────────────────────────────────────── */
const mq = $("#marquee");
if (mq) Array.from(mq.children).forEach((el) => { const c = el.cloneNode(true); c.setAttribute("aria-hidden", "true"); mq.appendChild(c); });

/* ─── Mobile menu ────────────────────────────────────────────────────────────────────────── */
const menuBtn = $("#menu-btn"), menu = $("#menu");
const setMenu = (open) => { menuBtn?.setAttribute("aria-expanded", String(open)); if (menu) menu.hidden = !open; };
menuBtn?.addEventListener("click", () => setMenu(menuBtn.getAttribute("aria-expanded") !== "true"));
$$("a", menu || document.createElement("div")).forEach((a) => a.addEventListener("click", () => setMenu(false)));

/* ─── Reveal on scroll (everything shows after a few seconds regardless) ─────────────────── */
const reveal = $$("[data-rv]");
if ("IntersectionObserver" in window) {
  const io = new IntersectionObserver((entries) => entries.forEach((x) => {
    if (x.isIntersecting) { x.target.classList.add("in"); io.unobserve(x.target); }
  }), { threshold: 0.12, rootMargin: "0px 0px -6% 0px" });
  reveal.forEach((el) => io.observe(el));
} else reveal.forEach((el) => el.classList.add("in"));
setTimeout(() => reveal.forEach((el) => el.classList.add("in")), 9000);

/* ─── Calendar ───────────────────────────────────────────────────────────────────────────── */
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const MS = MONTHS.map((m) => m.slice(0, 3));
const DOW = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const pad2 = (n) => String(n).padStart(2, "0");
const keyOf = (y, m, d) => `${y}-${pad2(m + 1)}-${pad2(d)}`;
const parts = (key) => key.split("-").map(Number);
const dayOfWeek = (key) => { const [y, m, d] = parts(key); return new Date(Date.UTC(y, m - 1, d)).getUTCDay(); };
const longDate = (key) => { const [y, m, d] = parts(key); return `${DOW[dayOfWeek(key)]} ${d} ${MS[m - 1]} ${y}`; };

const now = new Date();
const todayKey = keyOf(now.getFullYear(), now.getMonth(), now.getDate());
const cal = { y: now.getFullYear(), m: now.getMonth(), events: {}, loaded: {}, sel: null, loading: false, error: "" };
let wixItems = null;

function toEvent(item) {
  const date = typeof item.date === "string" ? item.date.slice(0, 10) : "";
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return null;
  return {
    key: date,
    title: String(item.title || "") || (item.private ? "Private event" : "Live set"),
    priv: !!item.private,
    venue: String(item.venue || ""), city: String(item.city || ""), country: String(item.country || ""),
    time: String(item.startTime || ""),
  };
}
const metaOf = (e) => (e.priv ? "Details are kept private" : [e.venue, e.city, e.country].filter(Boolean).join(" · "));

function renderCalendar() {
  if (!$("#cal-grid")) return;
  $("#cal-month").innerHTML = `${MONTHS[cal.m]} <span class="yr">${cal.y}</span>`;
  $("#cal-prev").disabled = cal.y === now.getFullYear() && cal.m === now.getMonth();
  const first = new Date(cal.y, cal.m, 1), lead = (first.getDay() + 6) % 7, dim = new Date(cal.y, cal.m + 1, 0).getDate();
  let html = "";
  for (let i = 0; i < lead; i++) html += "<span></span>";
  for (let d = 1; d <= dim; d++) {
    const key = keyOf(cal.y, cal.m, d), e = cal.events[key], past = key < todayKey;
    const cls = `day ${e ? (e.priv ? "private" : "booked") : "open"}${past ? " past" : ""}${key === todayKey ? " today" : ""}${cal.sel === key ? " sel" : ""}${cal.pick === key ? " pick" : ""}`;
    const label = `${longDate(key)}${e ? (e.priv ? ", private booking" : `, booked: ${e.title}${e.city ? ` in ${e.city}` : ""}`) : past ? "" : ", open, request this date"}`;
    html += `<button type="button" class="${cls}" data-day="${key}"${past ? " disabled" : ""} aria-label="${esc(label)}"><span class="n" style="font-size:20px;font-weight:700;line-height:1">${d}</span><span class="ct">${esc(e ? (e.priv ? "Private" : e.city) : "")}</span>${!e && !past ? '<span class="rq" aria-hidden="true">+</span>' : ""}</button>`;
  }
  const grid = $("#cal-grid");
  grid.innerHTML = html;
  grid.style.opacity = cal.loading ? "0.55" : "1";
  grid.setAttribute("aria-busy", String(cal.loading));
  const err = $("#cal-error");
  err.hidden = !cal.error;
  err.textContent = cal.error;

  const upcoming = Object.values(cal.events).filter((e) => e.key >= todayKey).sort((a, b) => a.key.localeCompare(b.key));
  const p = (cal.sel && cal.events[cal.sel]) || upcoming[0];
  const panel = $("#cal-panel");
  if (p) {
    const [y, m, d] = parts(p.key);
    panel.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;gap:12px;margin-bottom:18px;font-size:13px">
        <span style="color:#d4d4d8;font-weight:600">${cal.sel ? `${p.priv ? "Private booking" : "Booked"} · ${esc(longDate(p.key))}` : "Next up"}</span>
        ${cal.sel ? '<button type="button" data-clear style="background:none;border:0;color:#fff;text-decoration:underline;cursor:pointer;font-size:13px;min-height:32px">Show next date</button>' : ""}
      </div>
      <div style="display:flex;gap:20px;align-items:center">
        <div class="dblock${p.priv ? " hatch" : ""}" style="width:112px;height:124px;border-radius:22px;gap:2px">
          <span style="font-size:12px;font-weight:600">${DOW[dayOfWeek(p.key)].toUpperCase()}</span>
          <span class="dsp" style="font-size:52px;font-weight:800;line-height:.95">${d}</span>
          <span style="font-size:12px;font-weight:600">${MS[m - 1].toUpperCase()} ${y}</span>
        </div>
        <div style="display:flex;flex-direction:column;gap:6px;min-width:0">
          <span class="dsp" style="font-size:28px;font-weight:700;line-height:1.05;text-transform:uppercase;overflow-wrap:anywhere">${esc(p.title)}</span>
          ${metaOf(p) ? `<span style="color:#d4d4d8;font-size:15px">${esc(metaOf(p))}</span>` : ""}
          ${p.time && !p.priv ? `<span style="color:var(--color-muted-foreground);font-size:14px">From ${esc(p.time)}</span>` : ""}
        </div>
      </div>`;
  } else {
    panel.innerHTML = `
      <div style="display:flex;flex-direction:column;gap:10px">
        <span style="color:#d4d4d8;font-weight:600;font-size:13px">Next up</span>
        <span class="dsp" style="font-size:28px;font-weight:700;line-height:1.05;text-transform:uppercase">The calendar is open</span>
        <span style="color:var(--color-muted-foreground);font-size:15px">${wixItems ? "No dates are booked yet. Pick any day to request it." : "Loading the calendar…"}</span>
      </div>`;
  }
  $("#cal-upcoming").innerHTML = upcoming.length
    ? '<div style="font-size:13px;color:var(--color-muted-foreground);font-weight:600;margin:8px 0 0 4px">Upcoming</div>' +
      upcoming.slice(0, 5).map((e) => {
        const [, m, d] = parts(e.key);
        return `<button type="button" class="row" data-jump="${e.key}">
          <span class="dblock${e.priv ? " hatch" : ""}" style="width:56px;height:56px;border-radius:14px"><span class="dsp" style="font-size:22px;font-weight:800;line-height:1">${d}</span><span style="font-size:10px;font-weight:600">${MS[m - 1].toUpperCase()}</span></span>
          <span style="flex:1;display:flex;flex-direction:column;min-width:0"><span style="font-weight:600">${esc(e.title)}</span><span style="font-size:13px;color:var(--color-muted-foreground)">${esc(e.priv ? longDate(e.key) : [e.venue, e.city].filter(Boolean).join(" · ") || longDate(e.key))}</span></span>
          <span class="bdg ${e.priv ? "priv" : "live"}">${e.priv ? "Private" : "Live"}</span>
        </button>`;
      }).join("")
    : "";
}

async function loadMonth() {
  const id = `${cal.y}-${pad2(cal.m + 1)}`;
  if (cal.loaded[id] || !wixItems) return;
  cal.loading = true; cal.error = ""; renderCalendar();
  try {
    const page = await wixItems.queryItems(CALENDAR, {
      filters: [{ field: "date", op: "between", value: [new Date(Date.UTC(cal.y, cal.m, 1)), new Date(Date.UTC(cal.y, cal.m + 1, 1))] }],
      sort: [{ field: "date", direction: "asc" }],
      limit: 100,
    });
    page.items.forEach((it) => { const e = toEvent(it); if (e) cal.events[e.key] = e; });
    cal.loaded[id] = true;
  } catch {
    cal.error = "The calendar could not load this month. Any date can still be requested.";
  }
  cal.loading = false;
  renderCalendar();
}

$("#cal-prev")?.addEventListener("click", () => { const d = new Date(cal.y, cal.m - 1, 1); cal.y = d.getFullYear(); cal.m = d.getMonth(); cal.sel = null; renderCalendar(); loadMonth(); });
$("#cal-next")?.addEventListener("click", () => { const d = new Date(cal.y, cal.m + 1, 1); cal.y = d.getFullYear(); cal.m = d.getMonth(); cal.sel = null; renderCalendar(); loadMonth(); });
$("#cal-grid")?.addEventListener("click", (e) => {
  const b = e.target.closest("[data-day]");
  if (!b || b.disabled) return;
  const key = b.dataset.day;
  if (cal.events[key]) { cal.sel = key; renderCalendar(); } else openBooking(key);
});
$("#cal-panel")?.addEventListener("click", (e) => { if (e.target.closest("[data-clear]")) { cal.sel = null; renderCalendar(); } });
$("#cal-upcoming")?.addEventListener("click", (e) => {
  const b = e.target.closest("[data-jump]");
  if (!b) return;
  const [y, m] = parts(b.dataset.jump);
  cal.y = y; cal.m = m - 1; cal.sel = b.dataset.jump;
  renderCalendar(); loadMonth();
});

renderCalendar();
import("/js/wix/items.js")
  .then(async (mod) => {
    wixItems = mod;
    const page = await mod.queryItems(CALENDAR, {
      filters: [{ field: "date", op: "ge", value: new Date(Date.UTC(now.getFullYear(), now.getMonth(), 1)) }],
      sort: [{ field: "date", direction: "asc" }],
      limit: 100,
    });
    page.items.forEach((it) => { const e = toEvent(it); if (e) cal.events[e.key] = e; });
    const months = page.hasNext ? 1 : 24;
    for (let i = 0; i < months; i++) { const d = new Date(now.getFullYear(), now.getMonth() + i, 1); cal.loaded[`${d.getFullYear()}-${pad2(d.getMonth() + 1)}`] = true; }
    renderCalendar();
  })
  .catch(() => { wixItems = wixItems || {}; cal.error = "The calendar could not load. Any date can still be requested."; renderCalendar(); });

/* ─── Booking request: the Wix Form, rendered from its schema ─────────────────────────────── */
const modal = $("#booking"), body = $("#bk-body"), sub = $("#bk-sub");
const INLINE = !!modal && modal.hasAttribute("data-inline");
const CONTACT = modal?.dataset.formKind === "contact";
// A service page names its occasion on <main data-occasion>; its form starts with that choice made.
const PAGE_OCC = $("main[data-occasion]")?.dataset.occasion || "";
function scrollToForm() {
  if (!modal) return;
  const r = modal.getBoundingClientRect();
  if (r.top > 70 && r.top < innerHeight * 0.5) return;
  if (lenis) lenis.scrollTo(modal, { offset: -100 });
  else modal.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "start" });
}
let forms = null, store = null, unsub = null, pendingDate = null, pendingPresets = null, renderedKey = "";

const TIPS = [
  [/destination/i, "Destination weddings: add the country and venue so the proposal can include travel."],
  [/wedding/i, "Weddings: add your must-play and do-not-play songs in the last step."],
  [/private|party|birthday/i, "Tell Giorgio the mood: a sophisticated atmosphere or a high-energy party."],
  [/corporate|brand/i, "Note the format: a networking reception, a dinner or a full celebration."],
];
const INPUT_TYPES = { email: "email", phone: "tel", url: "url", password: "password", number: "number", date: "date", time: "time", datetime: "datetime-local" };

function display(f, v) {
  if (v == null || v === "" || (Array.isArray(v) && !v.length) || typeof v === "object" && !Array.isArray(v)) return "";
  const label = (x) => (f.choices.find((c) => c.value === x) || {}).label || String(x);
  if (Array.isArray(v)) return v.map(label).join(", ");
  if (f.control === "date" && /^\d{4}-\d{2}-\d{2}/.test(String(v))) return longDate(String(v).slice(0, 10));
  return f.choices.length ? label(v) : String(v);
}
const mark = (form, f) => !f.required ? " (optional)" : form.requiredIndicator === "NONE" ? "" : form.requiredIndicator === "TEXT" ? " (Required)" : " *";

function fieldHtml(form, f, s) {
  const v = s.values[f.target], id = `bk-${f.target}`;
  const lbl = (tag = "label") => `<${tag}${tag === "label" ? ` for="${id}"` : ""}${f.showLabel ? "" : ' class="sr-only"'}>${esc(f.label)}${mark(form, f)}</${tag}>`;
  const after = `${f.description ? `<span class="help">${esc(f.description)}</span>` : ""}<span class="er" id="err-${f.target}" data-err="${f.target}"></span>`;
  if (f.control === "radio" || (f.control === "select" && f.choices.length <= 6) || f.control === "checkboxGroup" || f.control === "tags") {
    const multi = f.control === "checkboxGroup" || f.control === "tags";
    const tiles = !multi && f.choices.length >= 5;
    const btns = f.choices.map((c) => `<button type="button" class="${tiles ? "tile" : "chip"}" role="${multi ? "checkbox" : "radio"}" data-choice="${esc(f.target)}" data-value="${esc(c.value)}"${multi ? " data-multi" : ""}${f.readOnly ? " disabled" : ""}>${esc(c.label)}</button>`).join("");
    return `<fieldset class="fld" style="border:0;padding:0;margin:0" aria-describedby="err-${f.target}">${lbl("legend")}<div class="${tiles ? "gf" : ""}" style="${tiles ? "" : "display:flex;gap:8px;flex-wrap:wrap"}" role="${multi ? "group" : "radiogroup"}">${btns}</div>${after}</fieldset>`;
  }
  if (f.control === "checkbox") {
    return `<div class="fld"><label style="display:flex;gap:12px;align-items:center;color:#fff;font-size:15px"><input type="checkbox" id="${id}" name="${esc(f.target)}" ${v === true ? "checked" : ""} style="width:20px;height:20px;accent-color:var(--color-primary)">${esc(f.label)}${mark(form, f)}</label>${after}</div>`;
  }
  if (f.control === "select") {
    return `<div class="fld">${lbl()}<select id="${id}" name="${esc(f.target)}"><option value="">${esc(f.placeholder || "Choose…")}</option>${f.choices.map((c) => `<option value="${esc(c.value)}"${v === c.value ? " selected" : ""}>${esc(c.label)}</option>`).join("")}</select>${after}</div>`;
  }
  if (f.control === "textarea") {
    return `<div class="fld">${lbl()}<textarea id="${id}" name="${esc(f.target)}" rows="4"${f.placeholder ? ` placeholder="${esc(f.placeholder)}"` : ""}${f.validation.maxLength ? ` maxlength="${f.validation.maxLength}"` : ""}${f.readOnly ? " readonly" : ""} aria-describedby="err-${f.target}">${esc(v || "")}</textarea>${after}</div>`;
  }
  if (f.control === "date") {
    const minD = f.validation.minDate ? String(f.validation.minDate).slice(0, 10) : "", maxD = f.validation.maxDate ? String(f.validation.maxDate).slice(0, 10) : "";
    const set = v && /^\d{4}-\d{2}-\d{2}/.test(String(v));
    return `<div class="fld">${lbl()}<div class="dp" data-dp="${esc(f.target)}" data-min="${esc(minD)}" data-max="${esc(maxD)}"><button type="button" class="dp-btn${set ? " set" : ""}" id="${id}" aria-haspopup="dialog" aria-expanded="false" aria-describedby="err-${f.target}"${f.readOnly ? " disabled" : ""}><svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" aria-hidden="true"><rect x="2.5" y="3.5" width="13" height="12" rx="3"/><path d="M2.5 7.5h13M6 2v3M12 2v3"/></svg><span data-dp-text>${esc(set ? longDate(String(v).slice(0, 10)) : (f.placeholder || "Pick a date"))}</span></button><div class="dp-pop" role="dialog" aria-label="Choose a date" hidden></div></div><span class="help" data-datenote></span>${after}</div>`;
  }
  const type = INPUT_TYPES[f.control] || (["text"].includes(f.control) ? "text" : null);
  if (!type) return `<div class="fld">${lbl("span")}<span class="help">This question can be answered by email or WhatsApp.</span></div>`;
  const val = f.validation, attrs = [
    f.control === "number" ? `min="${val.minimum ?? ""}" max="${val.maximum ?? ""}" step="${val.multipleOf ?? "any"}" inputmode="numeric"` : "",
    f.control === "date" && val.minDate ? `min="${esc(val.minDate.slice(0, 10))}"` : "",
    f.control === "date" && val.maxDate ? `max="${esc(val.maxDate.slice(0, 10))}"` : "",
    f.identifier === "CONTACTS_EMAIL" ? 'autocomplete="email"' : f.identifier === "CONTACTS_PHONE" ? 'autocomplete="tel"' : f.identifier === "CONTACTS_FIRST_NAME" ? 'autocomplete="given-name"' : "",
    f.placeholder ? `placeholder="${esc(f.placeholder)}"` : "",
    f.readOnly ? "readonly" : "",
  ].filter(Boolean).join(" ");
  return `<div class="fld">${lbl()}<input type="${type}" id="${id}" name="${esc(f.target)}" value="${esc(v ?? "")}" ${attrs} aria-describedby="err-${f.target}">${f.control === "date" ? '<span class="help" data-datenote></span>' : ""}${after}</div>`;
}

// Contact messages use a separate Wix form; the booking schema stays unchanged.
function renderContact(s) {
  if (s.outcome) {
    renderedKey = "contact-outcome";
    body.innerHTML = `<div role="status" class="contact-form-result"><h3 class="h-xl">Message sent</h3><p>Thanks for your message. Giorgio will reply by email.</p><button type="button" class="btn b-blue" data-restart>Send another message</button></div>`;
    return;
  }
  if (!s.form) {
    renderedKey = "contact-loading";
    body.innerHTML = `<p role="${s.errors["@form"] ? "alert" : "status"}" class="contact-form-result">${s.errors["@form"] ? esc(s.errors["@form"]) : "Loading the contact form…"}</p>`;
    return;
  }
  if (s.closed) {
    body.innerHTML = `<p class="contact-form-result">The contact form is currently unavailable. Please email <a href="mailto:George.an@hotmail.com">George.an@hotmail.com</a> or message <a href="${WHATSAPP}">WhatsApp</a>.</p>`;
    return;
  }
  const form = s.form, fields = form.fields;
  const key = "contact|" + fields.map((f) => f.target).join(",");
  if (key !== renderedKey) {
    renderedKey = key;
    body.innerHTML = `<form id="bk-form" class="contact-message-form" novalidate>
      ${fields.map((f) => fieldHtml(form, f, s)).join("")}
      <p class="er" id="bk-form-error" role="alert" hidden></p>
      <div class="bk-actions"><button type="submit" class="btn b-blue" data-primary>Send message</button></div>
      <p class="contact-form-note">Giorgio will reply to the email address you provide.</p>
    </form>`;
  }
  const formEl = $("#bk-form");
  for (const f of fields) {
    const input = formEl.elements.namedItem(f.target);
    if (input) {
      if (document.activeElement !== input) input.value = String(s.values[f.target] ?? "");
      input.required = f.required;
      input.toggleAttribute("aria-invalid", !!s.errors[f.target]);
    }
    const error = $(`[data-err="${CSS.escape(f.target)}"]`, formEl);
    if (error) error.textContent = s.errors[f.target] || "";
  }
  const error = $("#bk-form-error", formEl);
  error.hidden = !s.errors["@form"];
  error.textContent = s.errors["@form"] || "";
  const primary = $("[data-primary]", formEl);
  primary.disabled = s.loading;
  primary.setAttribute("aria-busy", String(s.loading));
  primary.textContent = s.loading ? "Sending…" : "Send message";
}

function renderBooking(s) {
  if (CONTACT) { renderContact(s); return; }
  if (s.outcome) {
    if (s.outcome.url) { s.outcome.newTab ? window.open(s.outcome.url, "_blank", "noopener") : window.location.assign(s.outcome.url); return; }
    renderedKey = "outcome";
    const paras = ("Thanks—your enquiry has been received. Giorgio will contact you using the details provided.").split("\n").filter(Boolean).map((p) => `<p style="margin:0;max-width:480px;color:#d4d4d8;font-size:17px">${esc(p)}</p>`).join("");
    body.innerHTML = `<div class="stp" style="padding:48px 32px 52px;display:flex;flex-direction:column;align-items:center;text-align:center;gap:22px">
      <img src="https://static.wixstatic.com/shapes/2ea7da_e7ae50786e6944968e41195b4c461b51.svg" alt="" width="92" height="105"><h3 class="h-xl" style="font-size:44px">Enquiry received</h3>${paras}
      <div style="display:flex;gap:12px;flex-wrap:wrap;justify-content:center"><a class="btn b-blue" href="${WHATSAPP}">Message on WhatsApp</a>${INLINE ? '<button type="button" class="btn b-ghost" data-restart>Send another request</button>' : '<button type="button" class="btn b-ghost" data-close>Close</button>'}</div></div>`;
    return;
  }
  if (!s.form) {
    renderedKey = "loading";
    body.innerHTML = s.errors["@form"]
      ? `<p class="er" role="alert" style="padding:32px;margin:0">${esc(s.errors["@form"])}</p>`
      : '<div style="padding:32px;display:flex;flex-direction:column;gap:16px"><div class="sk" style="height:34px;width:50%"></div><div class="gf"><div class="sk" style="height:64px"></div><div class="sk" style="height:64px"></div><div class="sk" style="height:64px"></div><div class="sk" style="height:64px"></div></div></div>';
    return;
  }
  const form = s.form;
  if (pendingDate) {
    const df = form.fields.find((f) => f.control === "date");
    const d = pendingDate; pendingDate = null;
    if (df) { store.setValue(df.target, d); return; }
  }
  if (pendingPresets) {
    const wanted = pendingPresets.map((p) => p.toLowerCase());
    pendingPresets = null;
    const sets = {};
    for (const f of form.fields) {
      const c = f.choices.find((ch) => wanted.includes(String(ch.label).toLowerCase()));
      if (c) sets[f.target] = f.control === "checkboxGroup" || f.control === "tags" ? [c.value] : c.value;
    }
    const keys = Object.keys(sets);
    if (keys.length) { keys.forEach((k) => store.setValue(k, sets[k])); return; }
  }
  if (s.closed) {
    renderedKey = "closed";
    body.innerHTML = `<p style="padding:32px;margin:0;color:#d4d4d8">${esc(form.disabledMessage || "Booking requests are paused right now. Please get in touch by email or WhatsApp.")}</p>`;
    return;
  }
  const step = form.steps[s.step] || form.steps[0];
  const last = s.step >= form.steps.length - 1;
  const fields = form.fields.filter((f) => f.stepId === step.id);
  const key = step.id + "|" + fields.map((f) => f.target + ":" + f.choices.length).join(",");

  // Render the inputs once per step; later renders only touch values, errors and buttons.
  if (key !== renderedKey) {
    renderedKey = key;
    const progress = form.steps.length > 1
      ? `<ol style="display:flex;gap:10px;padding:24px 32px 0;margin:0;list-style:none" class="bk-progress" aria-label="Progress">${form.steps.map((st, i) => `<li class="pg${i <= s.step ? " on" : ""}"${i === s.step ? ' aria-current="step"' : ""}><i></i><span>${esc(st.name || `Step ${i + 1}`)}</span></li>`).join("")}</ol>`
      : "";
    body.innerHTML = `${progress}<p class="bk-step-count" role="status">Step ${s.step + 1} of ${form.steps.length} — ${esc(step.name || "Your enquiry")}</p><div class="gm">
      <form id="bk-form" novalidate style="padding:32px;display:flex;flex-direction:column;gap:24px;min-height:440px">
        <div class="stp" style="display:flex;flex-direction:column;gap:22px">
          ${step.name ? `<h3 class="dsp" style="margin:0;font-size:30px;font-weight:800;text-transform:uppercase">${esc(step.name)}</h3>` : ""}
          ${fields.map((f) => fieldHtml(form, f, s)).join("")}
        </div>
        <p class="er" id="bk-form-error" role="alert" style="margin:0" hidden></p>
        <div class="bk-actions" style="display:flex;justify-content:space-between;gap:12px;margin-top:auto;padding-top:8px">
          ${s.step > 0 ? `<button type="button" class="btn b-ghost" data-back>${esc(form.previousText || "Back")}</button>` : INLINE ? "<span></span>" : '<button type="button" class="btn b-ghost" data-close>Cancel</button>'}
          ${last ? `<button type="submit" class="btn b-coral" data-primary>Request availability &amp; proposal</button>` : `<button type="submit" class="btn b-blue" data-primary>${esc(form.nextText || "Continue")} ${ARROW}</button>`}
        </div>
        <div class="bk-next"><strong>What happens next?</strong><p>Giorgio will reply by email to confirm availability and discuss your personalised proposal. This is an enquiry. Your booking is confirmed separately.</p></div>
      </form>
      <aside class="rail" style="background:#0c0c10;border-left:1px solid rgb(255 255 255 / .08);padding:32px 28px;display:flex;flex-direction:column;gap:16px">
        <span style="font-size:13px;font-weight:600;color:var(--color-muted-foreground)">Booking notes</span>
        <div style="background:#141419;border-radius:16px;padding:14px 16px;font-size:14px;display:flex;flex-direction:column;gap:8px"><span data-note-date></span><span data-note-tip style="color:var(--color-muted-foreground)"></span></div>
        <span style="font-size:13px;font-weight:600;color:var(--color-muted-foreground);margin-top:8px">Your request</span>
        <div data-summary style="display:flex;flex-direction:column;gap:10px"></div>
      </aside></div>`;
  }
  patchBooking(s, form, fields, last);
}

function patchBooking(s, form, fields, last) {
  const formEl = $("#bk-form");
  if (!formEl) return;
  for (const f of fields) {
    const v = s.values[f.target], err = s.errors[f.target] || "";
    $$(`[data-choice="${CSS.escape(f.target)}"]`, formEl).forEach((b) => {
      const on = Array.isArray(v) ? v.includes(b.dataset.value) : v === b.dataset.value;
      b.classList.toggle("on", on);
      b.setAttribute("aria-checked", String(on));
    });
    const input = formEl.elements.namedItem(f.target);
    if (input && "value" in input && input.type !== "checkbox" && document.activeElement !== input) {
      const want = v == null ? "" : String(v);
      if (input.value !== want) input.value = want;
    }
    if (input && input.toggleAttribute) input.toggleAttribute("aria-invalid", !!err);
    if (f.control === "date") {
      const dpEl = $(`[data-dp="${CSS.escape(f.target)}"]`, formEl);
      const key = v ? String(v).slice(0, 10) : "";
      const ok = /^\d{4}-\d{2}-\d{2}$/.test(key);
      if (dpEl) {
        $("[data-dp-text]", dpEl).textContent = ok ? longDate(key) : (f.placeholder || "Pick a date");
        $(".dp-btn", dpEl).classList.toggle("set", ok);
        $(".dp-btn", dpEl).toggleAttribute("aria-invalid", !!err);
      }
    }
    const errEl = $(`[data-err="${CSS.escape(f.target)}"]`, formEl);
    if (errEl) errEl.textContent = err;
  }
  const formErr = $("#bk-form-error");
  formErr.hidden = !s.errors["@form"];
  formErr.textContent = s.errors["@form"] || "";
  const primary = $("[data-primary]", formEl);
  if (primary) { primary.disabled = s.loading; primary.setAttribute("aria-busy", String(s.loading)); }

  // Rail and subtitle, from the schema and the current values only.
  const df = form.fields.find((f) => f.control === "date");
  const choice = form.fields.find((f) => f.control === "radio");
  const date = df ? String(s.values[df.target] || "").slice(0, 10) : "";
  const occ = choice ? display(choice, s.values[choice.target]) : "";
  const booked = date && cal.events[date];
  // The calendar shows the date that is in the form.
  const picked = /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : null;
  if (picked !== (cal.pick || null)) { cal.pick = picked; renderCalendar(); }
  $("[data-note-date]").textContent = !date
    ? "Pick any date. Open dates on the calendar are the quickest to confirm."
    : booked ? `${longDate(date)} shows as booked. Send the request anyway and Giorgio will let you know.` : `${longDate(date)} is open on the calendar.`;
  $("[data-note-tip]").textContent = (TIPS.find(([re]) => re.test(occ)) || [, "Pick the occasion and Giorgio will tailor the proposal to it."])[1];
  const dn = $("[data-datenote]", formEl);
  if (dn) { dn.textContent = booked ? `This date shows as ${booked.priv ? "a private booking" : "booked"}. You can still ask.` : ""; dn.style.color = "var(--color-destructive)"; }
  const rows = form.fields.map((f) => [f.label, display(f, s.values[f.target])]).filter((r) => r[1]);
  $("[data-summary]").innerHTML = rows.length
    ? rows.map(([k, v]) => `<div class="rail-row"><span>${esc(k)}</span><span>${esc(v)}</span></div>`).join("")
    : '<span style="font-size:14px;color:var(--color-subtle)">Your answers appear here as you go.</span>';
  sub.textContent = [occ, date && /^\d{4}-\d{2}-\d{2}$/.test(date) ? longDate(date) : ""].filter(Boolean).join(" · ") || "New enquiry";
}

body.addEventListener("click", (e) => {
  const c = e.target.closest("[data-choice]");
  if (c && store) {
    const s = store.getState(), t = c.dataset.choice, v = c.dataset.value;
    if (c.hasAttribute("data-multi")) {
      const arr = Array.isArray(s.values[t]) ? s.values[t] : [];
      store.setValue(t, arr.includes(v) ? arr.filter((x) => x !== v) : arr.concat(v));
    } else store.setValue(t, v);
    store.validate(t);
    return;
  }
  if (e.target.closest("[data-back]") && store) store.previous();
});
body.addEventListener("input", (e) => {
  const el = e.target;
  if (!store || !el.name) return;
  if (el.type === "checkbox") store.setValue(el.name, el.checked);
  else if (el.type === "number") store.setValue(el.name, el.value === "" ? "" : Number(el.value));
  else store.setValue(el.name, el.value);
});
body.addEventListener("change", (e) => { if (e.target.tagName === "SELECT" && store) store.setValue(e.target.name, e.target.value); });
body.addEventListener("focusout", (e) => { if (store && e.target.name) store.validate(e.target.name); });
body.addEventListener("submit", (e) => {
  if (!store) return;
  const s = store.getState();
  if (s.form && s.step < s.form.steps.length - 1) store.next(e); else store.submit(e);
});

async function openBooking(date, presets, quiet) {
  modal.hidden = false;
  if (INLINE && !quiet) scrollToForm();
  // An inline form already in progress keeps its answers: a picked date or setup is added to it.
  const live = INLINE && store ? store.getState() : null;
  if (live && live.form && !live.outcome) {
    const df = date && live.form.fields.find((f) => f.control === "date");
    if (df) store.setValue(df.target, date);
    if (presets && presets.length) { pendingPresets = presets; renderBooking(store.getState()); }
    return;
  }
  if (PAGE_OCC) presets = [PAGE_OCC].concat(presets || []);
  if (!INLINE) { document.body.style.overflow = "hidden"; lenis?.stop(); }
  try {
    if (!forms) forms = await import("/js/wix/form-store.js");
    if (unsub) unsub();
    store = forms.createFormStore({ formId: CONTACT ? CONTACT_FORM_ID : BOOKING_FORM_ID });
    renderedKey = "";
    pendingDate = date || null;
    pendingPresets = presets || null;
    unsub = store.subscribe(renderBooking);
    renderBooking(store.getState());
    store.start();
  } catch {
    body.innerHTML = `<p class="er" role="alert" style="padding:32px;margin:0">The ${CONTACT ? "contact" : "booking"} form could not load. Please email <a href="mailto:George.an@hotmail.com">George.an@hotmail.com</a> or message <a href="${WHATSAPP}">WhatsApp</a>.</p>`;
  }
  if (!quiet) setTimeout(() => $("button, input", modal)?.focus({ preventScroll: INLINE }), 60);
}
function closeBooking() {
  if (INLINE) return;
  modal.hidden = true;
  document.body.style.overflow = "";
  dpClose();
  if (!document.documentElement.classList.contains("is-loading")) lenis?.start();
  if (unsub) { unsub(); unsub = null; }
  if (store) { store.stop(); store = null; }
  if (cal.pick) { cal.pick = null; renderCalendar(); }
}
modal.addEventListener("click", (e) => { if (e.target.closest("[data-restart]")) { openBooking(null); return; } if (e.target === modal || e.target.closest("[data-close]")) closeBooking(); });
window.addEventListener("keydown", (e) => { if (e.key === "Escape" && !modal.hidden) closeBooking(); });
document.addEventListener("click", (e) => {
  const b = e.target.closest("[data-book]");
  if (b && !b.closest("#booking")) { e.preventDefault(); if (INLINE) scrollToForm(); else openBooking(null); }
});

/* ─── Services: stacked cards, scrolling band, live bars, setup builder ──────────────────────── */
const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const VIZ = [[22, .5], [8, .34, 1], [22, .78], [22, .42], [8, .6, 1], [22, 1], [22, .64], [8, .28, 1], [22, .86], [22, .48], [8, .7, 1], [22, .38]];
const svxCards = $$(".svx-card");
const vizzes = $$("[data-viz]").map((el, n) => {
  el.innerHTML = VIZ.map(([w, h, thin]) => `<span class="svx-bar${thin ? " thin" : ""}" style="width:${w}px;--h:${h}"><i></i></span>`).join("");
  return { el, n, bars: $$(".svx-bar i", el), cur: VIZ.map(() => 1), px: null, on: false };
});
vizzes.forEach((v) => {
  const card = v.el.closest(".svx-card");
  card.addEventListener("pointermove", (e) => { const r = v.el.getBoundingClientRect(); v.px = (e.clientX - r.left) / r.width; });
  card.addEventListener("pointerleave", () => { v.px = null; });
});
if ("IntersectionObserver" in window) {
  const vio = new IntersectionObserver((es) => es.forEach((x) => { const v = vizzes.find((z) => z.el === x.target); if (v) v.on = x.isIntersecting; }));
  vizzes.forEach((v) => vio.observe(v.el));
} else vizzes.forEach((v) => (v.on = true));

const band = $("[data-scroll-x]"), svxSection = $("#services");
let svxTick = false;
function svxScroll() {
  svxTick = false;
  if (band) {
    const r = svxSection.getBoundingClientRect();
    const p = Math.min(1, Math.max(0, (innerHeight - r.top) / (innerHeight + r.height)));
    band.style.transform = `translate3d(${(-p * Math.max(0, band.scrollWidth - innerWidth * 0.6)).toFixed(1)}px,0,0)`;
  }
  svxCards.forEach((card, i) => {
    const inner = $(".svx-in", card), next = svxCards[i + 1];
    let p = 0;
    if (next && getComputedStyle(card).position === "sticky") {
      const gap = next.getBoundingClientRect().top - card.getBoundingClientRect().top;
      p = Math.min(1, Math.max(0, 1 - gap / inner.offsetHeight));
    }
    inner.style.setProperty("--p", p.toFixed(3));
    inner.style.setProperty("--sc", (1 - p * 0.06).toFixed(4));
  });
}
if (!reduceMotion) {
  addEventListener("scroll", () => { if (!svxTick) { svxTick = true; requestAnimationFrame(svxScroll); } }, { passive: true });
  addEventListener("resize", svxScroll);
  svxScroll();
  const vizLoop = (t) => {
    const lv = sound.levels();
    for (const v of vizzes) {
      if (!v.on) continue;
      v.bars.forEach((bar, i) => {
        const x = (i + 0.5) / v.bars.length;
        let s = 0.82 + Math.sin(t / 520 + i * 0.9 + v.n * 2) * 0.12;
        if (v.px !== null) s += Math.exp(-Math.pow((x - v.px) * 5, 2)) * 0.55;
        if (lv) s += (lv[(i * 2 + v.n * 3 + 1) % 22] / 255) * 0.6 - 0.15;
        v.cur[i] += (s - v.cur[i]) * 0.2;
        bar.style.setProperty("--s", v.cur[i].toFixed(3));
      });
    }
    requestAnimationFrame(vizLoop);
  };
  requestAnimationFrame(vizLoop);
}

// Setup builder: the three steps are the form's own "What would you like to book?" choices.
const meter = $("[data-meter]");
const METER = [.35, .5, .3, .62, .45, .78, .55, .9, .7, 1, .6, .82];
if (meter) meter.innerHTML = METER.map((h, i) => `<i class="${i % 4 === 2 ? "c" : ""}" style="height:${h * 100}%"></i>`).join("");
let setupChoice = "DJ only";
function setTier(btn) {
  setupChoice = btn.dataset.tier;
  $$(".svx-tier").forEach((b) => { const on = b === btn; b.classList.toggle("on", on); b.setAttribute("aria-checked", String(on)); });
  const lit = Math.round((+btn.dataset.level / 3) * METER.length);
  $$("i", meter).forEach((bar, i) => { bar.classList.toggle("lit", i < lit); bar.style.transform = i < lit ? "scaleY(1)" : "scaleY(.55)"; });
}
$$(".svx-tier").forEach((b) => b.addEventListener("click", () => setTier(b)));
if ($(".svx-tier.on")) setTier($(".svx-tier.on"));
$("[data-book-setup]")?.addEventListener("click", () => openBooking(null, [setupChoice]));
$$("[data-book-occasion]").forEach((b) => b.addEventListener("click", () => openBooking(null, [b.dataset.bookOccasion])));

/* ─── Booking form date field: branded picker in place of the browser's own ─────────────────── */
const dpState = { el: null, y: 0, m: 0 };
const ICON_PREV = '<svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M13 8H3M7 4L3 8l4 4"/></svg>';
const ICON_NEXT = '<svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M3 8h10M9 4l4 4-4 4"/></svg>';
function dpValue(dp) {
  const st = store ? store.getState() : null, v = st && st.values[dp.dataset.dp] ? String(st.values[dp.dataset.dp]).slice(0, 10) : "";
  return /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : "";
}
function dpRender() {
  const dp = dpState.el;
  if (!dp) return;
  const sel = dpValue(dp), min = [todayKey, dp.dataset.min].filter(Boolean).sort().pop(), max = dp.dataset.max || "";
  const { y, m } = dpState, lead = (new Date(y, m, 1).getDay() + 6) % 7, dim = new Date(y, m + 1, 0).getDate();
  let cells = "";
  for (let i = 0; i < lead; i++) cells += "<span></span>";
  for (let d = 1; d <= dim; d++) {
    const key = keyOf(y, m, d), e = cal.events[key], off = key < min || (max && key > max);
    cells += `<button type="button" class="dp-day${e ? " taken" : ""}${key === sel ? " on" : ""}${key === todayKey ? " today" : ""}" data-dp-day="${key}" tabindex="-1"${off ? " disabled" : ""}${key === sel ? ' aria-pressed="true"' : ""} aria-label="${esc(longDate(key) + (e ? ", shows as booked" : ""))}">${d}</button>`;
  }
  const prevOff = keyOf(y, m, 0) < min, nextOff = max && keyOf(y, m + 1, 1) > max;
  $(".dp-pop", dp).innerHTML = `<div class="dp-head"><span class="dp-month">${MONTHS[m]} <span>${y}</span></span><div class="dp-nav"><button type="button" class="ib" data-dp-nav="-1" aria-label="Previous month"${prevOff ? " disabled" : ""}>${ICON_PREV}</button><button type="button" class="ib" data-dp-nav="1" aria-label="Next month"${nextOff ? " disabled" : ""}>${ICON_NEXT}</button></div></div>
    <div class="dp-dow" aria-hidden="true"><span>Mo</span><span>Tu</span><span>We</span><span>Th</span><span>Fr</span><span>Sa</span><span>Su</span></div>
    <div class="dp-grid">${cells}</div>
    <div class="dp-foot"><span><i class="dp-key"></i>Shows as booked, you can still ask</span>${sel ? '<button type="button" class="dp-clear" data-dp-clear>Clear</button>' : ""}</div>`;
}
function dpFocus() {
  const dp = dpState.el;
  if (dp) ($(".dp-day.on:not([disabled])", dp) || $(".dp-day.today:not([disabled])", dp) || $(".dp-day:not([disabled])", dp))?.focus();
}
function dpOpen(dp) {
  dpClose();
  const v = dpValue(dp), base = v ? parts(v) : [now.getFullYear(), now.getMonth() + 1];
  dpState.el = dp; dpState.y = base[0]; dpState.m = base[1] - 1;
  dpRender();
  $(".dp-pop", dp).hidden = false;
  $(".dp-btn", dp).setAttribute("aria-expanded", "true");
  dpFocus();
}
function dpClose(focusButton) {
  const dp = dpState.el;
  dpState.el = null;
  if (!dp || !dp.isConnected) return;
  $(".dp-pop", dp).hidden = true;
  $(".dp-btn", dp).setAttribute("aria-expanded", "false");
  if (focusButton) $(".dp-btn", dp).focus();
}
body.addEventListener("click", (e) => {
  const btn = e.target.closest(".dp-btn");
  if (btn) { const dp = btn.closest("[data-dp]"); if (dpState.el === dp) dpClose(); else dpOpen(dp); return; }
  const nav = e.target.closest("[data-dp-nav]");
  if (nav && dpState.el) { const d = new Date(dpState.y, dpState.m + Number(nav.dataset.dpNav), 1); dpState.y = d.getFullYear(); dpState.m = d.getMonth(); dpRender(); return; }
  const day = e.target.closest("[data-dp-day]");
  if (day && dpState.el && store) { const t = dpState.el.dataset.dp; dpClose(true); store.setValue(t, day.dataset.dpDay); store.validate(t); return; }
  if (e.target.closest("[data-dp-clear]") && dpState.el && store) { const t = dpState.el.dataset.dp; dpClose(true); store.setValue(t, ""); return; }
  if (dpState.el && !e.target.closest("[data-dp]")) dpClose();
});
body.addEventListener("keydown", (e) => {
  if (!dpState.el) return;
  if (e.key === "Escape") { e.stopPropagation(); dpClose(true); return; }
  const day = e.target.closest && e.target.closest("[data-dp-day]");
  const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[e.key];
  if (!day || !step) return;
  e.preventDefault();
  const [y, m, d] = parts(day.dataset.dpDay), n = new Date(y, m - 1, d + step);
  if (n.getFullYear() !== dpState.y || n.getMonth() !== dpState.m) { dpState.y = n.getFullYear(); dpState.m = n.getMonth(); dpRender(); }
  const target = $(`[data-dp-day="${keyOf(n.getFullYear(), n.getMonth(), n.getDate())}"]:not([disabled])`, dpState.el);
  if (target) target.focus(); else dpFocus();
});

/* ─── Smooth scrolling (Lenis, loaded from the page head; off for reduced motion) ──────────── */
let lenis = null;
if (window.Lenis && !reduceMotion) {
  lenis = new window.Lenis({ lerp: 0.09, wheelMultiplier: 0.9, autoRaf: true, anchors: true, allowNestedScroll: true });
  const root = document.documentElement;
  if (root.classList.contains("is-loading")) {
    lenis.stop();
    new MutationObserver((_, obs) => { if (!root.classList.contains("is-loading")) { obs.disconnect(); if (modal.hidden) lenis.start(); } }).observe(root, { attributes: true, attributeFilter: ["class"] });
  }
}

/* ─── Copy buttons (contact page) and the on-page booking form ─────────────────────────────── */
const copyStatus = $("[data-copy-status]");
$$("[data-copy]").forEach((btn) => btn.addEventListener("click", async () => {
  const label = btn.textContent;
  let ok = true;
  try { await navigator.clipboard.writeText(btn.dataset.copy); } catch { ok = false; }
  btn.textContent = ok ? "Copied" : "Copy failed";
  if (copyStatus) copyStatus.textContent = ok ? `${btn.dataset.copyLabel || "Text"} copied` : "Copy failed";
  setTimeout(() => { btn.textContent = label; }, 1600);
}));
if (INLINE) openBooking(null, null, true);

/* ─── Testimonials: from the "Testimonials" CMS collection; the section stays hidden until it has reviews ─── */
const tmSection = $("#testimonials");
if (tmSection) {
  import("/js/wix/items.js")
    .then((mod) => mod.queryItems("Testimonials", { sort: [{ field: "order", direction: "asc" }], limit: 20 }))
    .then((page) => {
      const reviews = page.items
        .map((it) => ({ quote: String(it.quote || "").trim(), name: String(it.name || "").trim(), type: String(it.eventType || "").trim(), date: typeof it.eventDate === "string" ? it.eventDate.slice(0, 10) : "" }))
        .filter((r) => r.quote);
      // A service page lists reviews for its own kind of event first.
      const match = tmSection.dataset.tmMatch ? new RegExp(tmSection.dataset.tmMatch, "i") : null;
      if (match) reviews.sort((a, b) => Number(match.test(b.type)) - Number(match.test(a.type)));
      if (reviews.length) setupTestimonials(reviews);
    })
    .catch(() => {});
}
function setupTestimonials(reviews) {
  tmSection.hidden = false;
  const slides = $(".tm-slides", tmSection), dots = $(".tm-dots", tmSection), count = $(".tm-count", tmSection);
  const DUR = 8000, many = reviews.length > 1, holds = new Set();
  let i = 0, timer = 0, started = 0, remain = DUR;
  tmSection.style.setProperty("--tm-dur", DUR + "ms");
  dots.innerHTML = reviews.map((r, n) => `<button type="button" class="tm-dot" role="tab" data-tm-go="${n}" aria-label="${esc(`Review ${n + 1} of ${reviews.length}${r.name ? ", " + r.name : ""}`)}"><i></i></button>`).join("");
  if (!many) { $(".tm-nav", tmSection).hidden = true; dots.hidden = true; count.hidden = true; }
  const schedule = (ms) => {
    clearTimeout(timer);
    started = performance.now(); remain = ms;
    if (many && !reduceMotion && !holds.size) timer = setTimeout(() => show(i + 1, false), ms);
  };
  function show(n, byUser) {
    i = (n + reviews.length) % reviews.length;
    const r = reviews[i];
    const words = r.quote.split(/\s+/).map((w, k) => `<span class="w"><span style="animation-delay:${Math.min(k * 22, 900)}ms">${esc(w)}</span></span>`).join(" ");
    const size = r.quote.length > 320 ? " s" : r.quote.length > 180 ? " m" : "";
    let when = "";
    if (/^\d{4}-\d{2}-\d{2}$/.test(r.date)) { const [y, m] = parts(r.date); when = `${MONTHS[m - 1]} ${y}`; }
    slides.setAttribute("aria-live", byUser ? "polite" : "off");
    slides.innerHTML = `<figure class="tm-slide${size}" role="group" aria-roledescription="slide" aria-label="${i + 1} of ${reviews.length}"><blockquote><p>${words}</p></blockquote><figcaption>${r.name ? `<span class="tm-name">${esc(r.name)}</span>` : ""}${r.type ? `<span class="bdg live">${esc(r.type)}</span>` : ""}${when ? `<span class="tm-date">${when}</span>` : ""}</figcaption></figure>`;
    $$(".tm-dot", dots).forEach((b, k) => {
      const on = k === i;
      b.classList.toggle("on", on);
      b.setAttribute("aria-selected", String(on));
      const bar = $("i", b);
      bar.style.animation = "none"; void bar.offsetWidth; bar.style.animation = "";
    });
    count.textContent = `${String(i + 1).padStart(2, "0")} / ${String(reviews.length).padStart(2, "0")}`;
    schedule(DUR);
  }
  const hold = (why) => { if (holds.has(why)) return; holds.add(why); tmSection.classList.add("paused"); clearTimeout(timer); remain = Math.max(400, remain - (performance.now() - started)); };
  const release = (why) => { if (!holds.delete(why) || holds.size) return; tmSection.classList.remove("paused"); schedule(remain); };
  $$("[data-tm]", tmSection).forEach((b) => b.addEventListener("click", () => show(i + Number(b.dataset.tm), true)));
  dots.addEventListener("click", (e) => { const b = e.target.closest("[data-tm-go]"); if (b) show(Number(b.dataset.tmGo), true); });
  const stage = $(".tm-stage", tmSection);
  stage.addEventListener("pointerenter", () => hold("hover"));
  stage.addEventListener("pointerleave", () => release("hover"));
  tmSection.addEventListener("focusin", () => hold("focus"));
  tmSection.addEventListener("focusout", (e) => { if (!tmSection.contains(e.relatedTarget)) release("focus"); });
  tmSection.addEventListener("keydown", (e) => { if (many && (e.key === "ArrowLeft" || e.key === "ArrowRight") && !e.target.closest("input, textarea")) { e.preventDefault(); show(i + (e.key === "ArrowRight" ? 1 : -1), true); } });
  let sx = null;
  stage.addEventListener("pointerdown", (e) => { sx = e.clientX; });
  stage.addEventListener("pointerup", (e) => { if (sx !== null && many && Math.abs(e.clientX - sx) > 50) show(i + (e.clientX < sx ? 1 : -1), true); sx = null; });
  if ("IntersectionObserver" in window) new IntersectionObserver(([x]) => (x.isIntersecting ? release("offscreen") : hold("offscreen")), { threshold: 0.3 }).observe(stage);
  hold("offscreen");
  show(0, false);
}

/* ─── Gallery page: photos from the "Gallery" CMS collection, category filters and a lightbox ─── */
const glRoot = $("[data-gallery]");
if (glRoot) {
  Promise.all([import("/js/wix/items.js"), import("/js/wix/media.js")])
    .then(([items, media]) => items.queryItems("Gallery", { sort: [{ field: "order", direction: "asc" }], limit: 100 }).then((page) => setupGallery(page.items, media)))
    .catch(() => setupGallery([], null));
}
function setupGallery(rows, media) {
  const grid = $(".gl-grid", glRoot), filters = $(".gl-filters", glRoot), empty = $(".gl-empty", glRoot), countEl = $("[data-gl-count]", glRoot);
  const photos = media ? rows.filter((r) => r.image).map((r) => {
    const ratio = Number(media.imgRatio(r.image)) || 0.75;
    return { src: r.image, title: String(r.title || "").trim(), cat: String(r.category || "").trim(), ratio };
  }) : [];
  countEl.textContent = photos.length ? `${photos.length} photo${photos.length === 1 ? "" : "s"}` : "";
  if (!photos.length) { grid.hidden = true; empty.hidden = false; return; }
  const cats = [...new Set(photos.map((p) => p.cat).filter(Boolean))];
  let active = "", shown = photos;
  if (cats.length > 1) {
    filters.hidden = false;
    filters.innerHTML = ["", ...cats].map((c) => `<button type="button" class="chip${c ? "" : " on"}" data-gl-cat="${esc(c)}" aria-pressed="${c ? "false" : "true"}">${esc(c || "All")}</button>`).join("");
  }
  const BRAND = '<div class="gl-brand" aria-hidden="true" style="--d:70ms"><img src="https://static.wixstatic.com/shapes/2ea7da_9ba8172a49a844a2bff776434d32bdaa.svg" alt="" width="54" height="62"><span class="h-xl">You can just dance</span></div>';
  function render() {
    shown = active ? photos.filter((p) => p.cat === active) : photos;
    const tiles = shown.map((p, n) => {
      const h = (w) => Math.round(w * p.ratio);
      const cap = p.cat || p.title ? `<span class="gl-cap">${p.cat ? `<span class="bdg live">${esc(p.cat)}</span>` : ""}${p.title ? `<span>${esc(p.title)}</span>` : ""}</span>` : "";
      return `<button type="button" class="gl-tile" data-gl-open="${n}" style="--d:${Math.min(n, 8) * 70}ms" aria-label="${esc((p.title || "Photo") + ", view larger")}"><span class="gl-ph" style="aspect-ratio: 1 / ${p.ratio.toFixed(4)}"><img src="${esc(media.imgSrc(p.src, 720, h(720)))}" srcset="${esc(media.imgSrcSet(p.src, [480, 720, 1080], p.ratio))}" sizes="(max-width: 600px) 100vw, (max-width: 1000px) 50vw, 400px" alt="${esc(p.title)}" width="720" height="${h(720)}" loading="lazy"></span>${cap}</button>`;
    });
    if (!active) tiles.splice(Math.min(1, tiles.length), 0, BRAND);
    grid.style.setProperty("--cols", String(Math.min(3, tiles.length)));
    grid.innerHTML = tiles.join("");
  }
  render();
  filters.addEventListener("click", (e) => {
    const b = e.target.closest("[data-gl-cat]");
    if (!b) return;
    active = b.dataset.glCat;
    $$("[data-gl-cat]", filters).forEach((x) => { const on = x === b; x.classList.toggle("on", on); x.setAttribute("aria-pressed", String(on)); });
    render();
    countEl.textContent = `${shown.length} photo${shown.length === 1 ? "" : "s"}`;
  });

  const lb = $("#lightbox"), fig = $(".lb-fig", lb), img = $(".lb-img", lb), cap = $(".lb-cap", lb), num = $(".lb-count", lb);
  let cur = 0, opener = null, sx = null;
  function lbShow(n) {
    cur = (n + shown.length) % shown.length;
    const p = shown[cur];
    img.src = media.imgSrc(p.src, 1800, Math.round(1800 * p.ratio));
    img.alt = p.title;
    img.style.aspectRatio = `1 / ${p.ratio.toFixed(4)}`;
    cap.textContent = p.title;
    num.textContent = `${cur + 1} / ${shown.length}`;
    $$("[data-lb]", lb).forEach((b) => b.classList.toggle("off", shown.length < 2));
    fig.classList.remove("in"); void fig.offsetWidth; fig.classList.add("in");
  }
  function lbOpen(n, from) {
    opener = from;
    lb.hidden = false;
    document.body.style.overflow = "hidden";
    lenis?.stop();
    lbShow(n);
    $(".lb-close", lb).focus();
  }
  function lbClose() {
    lb.hidden = true;
    document.body.style.overflow = "";
    lenis?.start();
    opener?.focus({ preventScroll: true });
  }
  grid.addEventListener("click", (e) => { const t = e.target.closest("[data-gl-open]"); if (t) lbOpen(Number(t.dataset.glOpen), t); });
  lb.addEventListener("click", (e) => {
    const nav = e.target.closest("[data-lb]");
    if (nav) { lbShow(cur + Number(nav.dataset.lb)); return; }
    if (e.target.closest("[data-lb-close]") || e.target === lb) lbClose();
  });
  lb.addEventListener("keydown", (e) => {
    if (e.key === "Escape") { e.stopPropagation(); lbClose(); }
    else if (e.key === "ArrowRight" || e.key === "ArrowLeft") { e.preventDefault(); if (shown.length > 1) lbShow(cur + (e.key === "ArrowRight" ? 1 : -1)); }
    else if (e.key === "Tab") {
      const f = $$("button:not(.off)", lb), first = f[0], last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    }
  });
  lb.addEventListener("pointerdown", (e) => { sx = e.clientX; });
  lb.addEventListener("pointerup", (e) => { if (sx !== null && shown.length > 1 && Math.abs(e.clientX - sx) > 50) lbShow(cur + (e.clientX < sx ? 1 : -1)); sx = null; });
}

/* ─── About page: words brighten as they scroll into view; counters count up ───────────────── */
const revealBlocks = $$("[data-reveal-words]").map((el) => {
  el.innerHTML = el.textContent.trim().split(/\s+/).map((w) => `<span class="rw">${esc(w)}</span>`).join(" ");
  return { el, words: $$(".rw", el) };
});
if (revealBlocks.length && !reduceMotion) {
  let rwTick = false;
  const paint = () => {
    rwTick = false;
    const vh = innerHeight;
    for (const b of revealBlocks) {
      const r = b.el.getBoundingClientRect();
      if (r.bottom < -vh || r.top > vh * 2) continue;
      for (const w of b.words) {
        const p = Math.min(1, Math.max(0, (vh * 0.8 - w.getBoundingClientRect().top) / (vh * 0.3)));
        w.style.opacity = (0.16 + p * 0.84).toFixed(3);
      }
    }
  };
  addEventListener("scroll", () => { if (!rwTick) { rwTick = true; requestAnimationFrame(paint); } }, { passive: true });
  addEventListener("resize", paint);
  paint();
}
const counters = $$("[data-count]");
if (counters.length && !reduceMotion && "IntersectionObserver" in window) {
  counters.forEach((el) => { el.textContent = "0"; });
  const cio = new IntersectionObserver((entries) => entries.forEach((x) => {
    if (!x.isIntersecting) return;
    cio.unobserve(x.target);
    const el = x.target, to = Number(el.dataset.count), t0 = performance.now();
    const step = (t) => { const p = Math.min(1, (t - t0) / 1200); el.textContent = String(Math.round(to * (1 - Math.pow(1 - p, 3)))); if (p < 1) requestAnimationFrame(step); };
    requestAnimationFrame(step);
  }), { threshold: 0.6 });
  counters.forEach((el) => cio.observe(el));
}

/* ─── Services page: each chapter's level meter fills as you read it; the jump bar follows ─── */
const svChapters = $$("[data-sv-ch]");
if (svChapters.length) {
  const SVM = [.42, .7, .3, .55, .86, .48, 1, .62, .36, .78, .52, .92, .4, .66];
  const svMeters = svChapters.map((ch) => {
    const m = $("[data-sv-meter]", ch);
    m.innerHTML = SVM.map((h, i) => `<i class="${i % 4 === 3 ? "c" : ""}" style="--h:${h}"></i>`).join("");
    return $$("i", m);
  });
  const pill = $(".sv-pill"), links = $$("[data-sv-link]");
  let svTick = false;
  const svPaint = () => {
    svTick = false;
    const vh = innerHeight;
    let current = -1;
    svChapters.forEach((ch, n) => {
      const r = ch.getBoundingClientRect();
      if (r.top < vh * 0.45 && r.bottom > vh * 0.45) current = n;
      const p = reduceMotion ? 1 : Math.min(1, Math.max(0, (vh * 0.75 - r.top) / (r.height * 0.7)));
      const lit = Math.round(p * SVM.length);
      svMeters[n].forEach((bar, i) => bar.classList.toggle("lit", i < lit));
    });
    const first = svChapters[0].getBoundingClientRect(), last = svChapters[svChapters.length - 1].getBoundingClientRect();
    pill?.classList.toggle("show", first.top < vh * 0.5 && last.bottom > vh * 0.3);
    links.forEach((a, n) => { const on = n === current; a.classList.toggle("on", on); if (on) a.setAttribute("aria-current", "true"); else a.removeAttribute("aria-current"); });
  };
  addEventListener("scroll", () => { if (!svTick) { svTick = true; requestAnimationFrame(svPaint); } }, { passive: true });
  addEventListener("resize", svPaint);
  svPaint();
}

/* ─── Service pages: a "Check your date" bar on phones, hidden at the top and once the form is in view ─── */
const spBar = $("[data-sp-bar]");
if (spBar && "IntersectionObserver" in window) {
  const seen = new Map();
  const io = new IntersectionObserver((entries) => {
    entries.forEach((x) => seen.set(x.target, x.isIntersecting));
    spBar.classList.toggle("show", ![...seen.values()].some(Boolean));
  });
  [$(".sp-hero"), $("#book"), $(".sv-close")].filter(Boolean).forEach((el) => io.observe(el));
}
