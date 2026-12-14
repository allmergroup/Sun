const DAY = 86400000;
const dayAt = (year, month, day) => Date.UTC(year, month - 1, day) / DAY;
const FORMATS = new Map(), formatOf = (locale, options) => { const key = locale + JSON.stringify(options); if (!FORMATS.has(key)) FORMATS.set(key, new Intl.DateTimeFormat(locale, options)); return FORMATS.get(key); };
const dayOf = (when, zone) => {
  const date = new Date(when), p = {};
  for (const { type, value } of formatOf("en-US", { timeZone: zone, year: "numeric", month: "numeric", day: "numeric" }).formatToParts(date)) p[type] = +value;
  return dayAt(p.year, p.month, p.day);
};
const partsOf = day => { const d = new Date(day * DAY); return { year: d.getUTCFullYear(), month: d.getUTCMonth() + 1, n: d.getUTCDate() }; };
const sayDay = (day, locale, options) => formatOf(locale, { ...options, timeZone: "UTC" }).format(new Date(day * DAY));
const daysInMonth = (year, month) => partsOf(dayAt(year, month + 1, 0)).n;
const midnights = (now, n = 3) => Array.from({ length: n }, (_, i) => { const d = new Date(now); return { at: new Date(d.getFullYear(), d.getMonth(), d.getDate() + i + 1).getTime() + 1000, state: {} }; });

// Solar position, NOAA solar calculator formulas
const RAD = Math.PI / 180;
function solar(ms) {
  const T = (ms / DAY + 2440587.5 - 2451545) / 36525;
  const L0 = (280.46646 + T * (36000.76983 + T * 0.0003032)) % 360;
  const M = (357.52911 + T * (35999.05029 - 0.0001537 * T)) * RAD;
  const e = 0.016708634 - T * (0.000042037 + 0.0000001267 * T);
  const C = Math.sin(M) * (1.914602 - T * (0.004817 + 0.000014 * T))
    + Math.sin(2 * M) * (0.019993 - 0.000101 * T) + Math.sin(3 * M) * 0.000289;
  const omega = (125.04 - 1934.136 * T) * RAD;
  const lambda = L0 + C - 0.00569 - 0.00478 * Math.sin(omega);
  const eps = (23 + (26 + (21.448 - T * (46.815 + T * (0.00059 - T * 0.001813))) / 60) / 60 + 0.00256 * Math.cos(omega)) * RAD;
  const decl = Math.asin(Math.sin(eps) * Math.sin(lambda * RAD));
  const y = Math.tan(eps / 2) ** 2, l = L0 * RAD;
  const eqTime = 4 / RAD * (y * Math.sin(2 * l) - 2 * e * Math.sin(M) + 4 * e * y * Math.sin(M) * Math.cos(2 * l)
    - 0.5 * y * y * Math.sin(4 * l) - 1.25 * e * e * Math.sin(2 * M));
  return { decl, eqTime, lambda: ((lambda % 360) + 360) % 360 };
}
// dir: -1 sunrise, +1 sunset. null when the sun stays up or down
function sunEvent(base, lat, lon, dir) {
  let t = base + (720 - 4 * lon) * 60000;
  for (let i = 0; i < 4; i++) {
    const s = solar(t);
    const cosH = Math.cos(90.833 * RAD) / (Math.cos(lat * RAD) * Math.cos(s.decl)) - Math.tan(lat * RAD) * Math.tan(s.decl);
    if (cosH < -1 || cosH > 1) return null;
    t = base + (720 - 4 * lon - s.eqTime + dir * 4 * Math.acos(cosH) / RAD) * 60000;
  }
  return t;
}
// Equinoxes (q 0 March, 2 September) and solstices between two times
function seasons(start, end) {
  const out = [], quarter = ms => Math.floor(solar(ms).lambda / 90);
  for (let a = start; a < end; a += 10 * DAY) {
    const q = quarter(a + 10 * DAY);
    if (q === quarter(a)) continue;
    let lo = a, hi = a + 10 * DAY;
    while (hi - lo > 60000) { const mid = (lo + hi) / 2; if (quarter(mid) === q) hi = mid; else lo = mid; }
    out.push({ at: hi, q });
  }
  return out;
}

const wall = (ms, zone) => {
  const p = {};
  for (const { type, value } of formatOf("en-US", { timeZone: zone, hourCycle: "h23", year: "numeric", month: "numeric", day: "numeric", hour: "numeric", minute: "numeric", second: "numeric" }).formatToParts(new Date(ms))) p[type] = +value;
  return Date.UTC(p.year, p.month - 1, p.day, p.hour % 24, p.minute, p.second);
};
// Everything about one local calendar day
function info(day, place, zone) {
  let base = day * DAY;
  const noon = base + (720 - 4 * place.lon) * 60000;
  base += (day - dayOf(noon, zone)) * DAY;
  const rise = sunEvent(base, place.lat, place.lon, -1), set = sunEvent(base, place.lat, place.lon, 1);
  const length = rise !== null && set !== null ? set - rise : place.lat * solar(noon).decl > 0 ? DAY : 0;
  return { day, rise, set, length, clock: set === null ? null : wall(set, zone) - day * DAY };
}

const secs = ms => Math.round(Math.abs(ms) / 1000);
const dur = ms => { const s = secs(ms), m = Math.floor(s / 60); return s < 60 ? s + " s" : s < 600 && s % 60 ? m + " min " + (s % 60) + " s" : s < 3600 ? Math.round(s / 60) + " min" : Math.floor(m / 60) + " h " + (m % 60) + " min"; };
const tiny = ms => { const s = secs(ms), m = Math.round(s / 60); return s < 60 ? s + "s" : s < 3600 ? m + "m" : Math.floor(m / 60) + "h " + (m % 60) + "m"; };
const mid = ms => { const s = secs(ms), m = Math.floor(s / 60); return s < 60 ? s + "s" : s < 600 && s % 60 ? m + "m " + (s % 60) + "s" : tiny(ms); };
const sunsetWords = (ms, say = dur) => ms === null ? "no sunset" : !secs(ms) ? "same" : say(ms) + (ms > 0 ? " later" : " earlier");
const lightWords = (ms, say = dur) => !secs(ms) ? "same" : say(ms) + (ms > 0 ? " more" : " less");
const signed = ms => (!secs(ms) ? "" : ms > 0 ? "+" : "−") + dur(ms);

const GOLD = "#D4AF37", COOL = "#8FA9C4", INK = "#EDEDED", GRAY = "#EDEDEDB3", TRACK = "#D4AF3740", GROUND = "#000000";
const tone = ms => ms === null || !secs(ms) ? INK : ms > 0 ? GOLD : COOL;
const t = (s, font, weight, o = {}) => Text(String(s), { font, weight, color: INK, lineLimit: 1, ...o });
const g = (s, font = 13, o = {}) => t(s, font, "regular", { color: GRAY, ...o });

// The motif: the sun on its path over the horizon. k: 0 sunrise, 1 sunset
const arc = (R, k, up) => {
  const w = 2 * R + 16, h = R + 16, cy = R + 8, path = to => Path({ d: [["A", 0.5, cy / h, R / Math.min(w, h), 180, to]], width: w, height: h, stroke: to === 360 ? TRACK : GOLD, lineWidth: 8, lineCap: "round" });
  return ZStack({ width: w, height: h, align: "topLeading", label: up ? "Sun is up" : "Sun is down" },
    path(360), k > 0.01 ? path(180 + 180 * k) : null,
    Circle({ fill: INK, width: 16, height: 16, offset: { x: w / 2 - R * Math.cos(Math.PI * k) - 8, y: cy - R * Math.sin(Math.PI * k) - 8 } }));
};
const dial = (R, k, up, ...words) => ZStack({ align: "bottom", width: 2 * R + 16, height: R + 16 }, arc(R, k, up), VStack({ spacing: 0, padding: { bottom: 1 } }, words));

const STEP = 3 * 3600000;   // the sun moves along its path in steps of 3 hours

// The same path of the sun as a ring, three quarters round
const ring = (D, k, up) => {
  const r = (D - 16) / 2, turn = (135 + 270 * k) * RAD, part = (to, color) => Circle({ stroke: color, lineWidth: 10, lineCap: "round", trim: [0, to], rotation: 135, width: 2 * r, height: 2 * r });
  return ZStack({ width: D, height: D, label: up ? "Sun is up" : "Sun is down" }, part(0.75, TRACK), k > 0.01 ? part(0.75 * k, GOLD) : null,
    Circle({ fill: INK, width: 16, height: 16, offset: { x: r * Math.cos(turn), y: r * Math.sin(turn) } }));
};

widget = {
  layout: 2,
  initialState: { lat: null, lon: null, city: "", view: 0 },
  refreshMinutes: 720,
  async load(ctx) {
    let here;
    try { here = await location.current({ maxAge: 3600, place: true }); }
    catch (e) { if (ctx.state.lat === null) throw e; ctx.state.lat = null; ctx.state.lon = null; ctx.state.city = ""; return; }
    ctx.state.lat = Math.round(here.latitude * 100) / 100;
    ctx.state.lon = Math.round(here.longitude * 100) / 100;
    ctx.state.city = here.place?.city ?? here.place?.name ?? "";
  },
  actions: {
    async refresh(ctx) { await widget.load(ctx); },
    turn(ctx) { ctx.state.view = (ctx.state.view + 1) % 3; },
  },
  leftOut: { small: ["refresh"], medium: ["refresh", "turn"], large: ["turn"], extraLarge: ["turn"] },
  timeline(ctx) {
    const hours = Array.from({ length: 10 }, (_, i) => ({ at: (Math.floor(ctx.now / STEP) + i + 1) * STEP, state: {} }));
    return [...hours, ...midnights(ctx.now)].sort((a, b) => a.at - b.at);
  },
  render(ctx) {
    const f = ctx.family, zone = ctx.timeZone, W = ctx.width, s = ctx.state, xl = f === "extraLarge";
    const root = { containerBackground: { linear: [GROUND, GROUND] }, tint: GOLD, color: INK, design: "rounded", padding: 4, maxWidth: "infinity", maxHeight: "infinity" };
    const again = o => Button({ action: "refresh" }, Icon("arrow-clockwise", { label: "Refresh", font: 17, color: GRAY, width: 32, height: 32, frameAlign: "topTrailing", ...o }));
    if (s.lat === null) return VStack({ ...root, spacing: 8 },
      dial(f === "small" || f === "medium" ? 40 : 80, 0, false), t("Sunset", 17, "semibold"),
      g(ctx.loadError ? "No location yet" : "Finding you"), f === "small" || f === "medium" ? null : again({ frameAlign: "center" }));

    const day = dayOf(ctx.now, zone), now = info(day, s, zone);
    const seen = Math.floor(ctx.now / STEP) * STEP;
    const k = now.rise === null || now.set === null ? 0 : Math.max(0, Math.min(1, (seen - now.rise) / (now.set - now.rise)));
    const up = now.rise !== null && now.set !== null && seen >= now.rise && seen < now.set;
    const hm = ms => ms === null ? "—" : formatOf("en-GB", { timeZone: zone, hour: "numeric", minute: "2-digit", hourCycle: ctx.units.hours === 12 ? "h12" : "h23" }).format(new Date(Math.round(ms / 60000) * 60000)).replace(/\s?[ap]\.?m\.?$/i, "");

    const { year, month, n } = partsOf(day);
    const monthDay = dayAt(year, month - 1, Math.min(n, daysInMonth(year, month - 1)));
    const rows = [["Yesterday", "Day", day - 1], ["Week ago", "Week", day - 7], ["Month ago", "Month", monthDay]].map(([name, short, d]) => {
      const then = info(d, s, zone);
      return { name, short, sun: now.clock === null || then.clock === null ? null : now.clock - then.clock, light: now.length - then.length };
    });

    if (f === "small") {
      const r = rows[s.view % 3], than = ["than yesterday", "than a week ago", "than a month ago"][s.view % 3];
      return VStack({ ...root, spacing: 8 },
        dial(52, k, up, g("Sunset"), t(hm(now.set), 28, "bold", { accentable: true })),
        Button({ action: "turn", margin: { horizontal: -4, bottom: -4 } },
          VStack({ spacing: 2, maxWidth: "infinity", height: 46, border: { color: TRACK, width: 1 }, cornerRadius: 14 },
            t(sunsetWords(r.sun, tiny), 15, "semibold", { color: tone(r.sun) }),
            g(than))));
    }

    const list = seasons(ctx.now - 200 * DAY, ctx.now + 200 * DAY);
    const at = q => dayOf(q.at, zone);
    const next = list.find(q => q.q % 2 === 0 && at(q) >= day);
    const last = [...list].reverse().find(q => q.q % 2 === 0 && q.at < next.at);
    const speed = d => info(d, s, zone).length - info(d - 1, s, zone).length;
    const left = at(next) - day, pace = speed(day), before = speed(day - 7), peak = speed(at(next));
    const inDays = left === 0 ? "today" : left === 1 ? "in 1 day" : "in " + left + " days";

    if (f === "medium") return HStack({ ...root, spacing: 8, align: "center" },
      ZStack({ width: 116, height: 116 }, ring(116, k, up),
        VStack({ spacing: 0 }, g("Sunset", 15), t(hm(now.set), 28, "bold", { accentable: true }))),
      VStack({ align: "leading", spacing: 8, maxWidth: "infinity", frameAlign: "leading" },
        VStack({ spacing: 4, maxWidth: "infinity" },
          HStack({ spacing: 4, maxWidth: "infinity" }, g("Ago", 13, { width: 40, frameAlign: "leading" }), g("Change", 13, { maxWidth: "infinity", frameAlign: "trailing" }), g("Light", 13, { width: 46, frameAlign: "trailing" })),
          rows.map((r, i) => HStack({ spacing: 4, maxWidth: "infinity" },
            g(["Day", "Week", "Month"][i], 13, { width: 40, frameAlign: "leading" }),
            t(sunsetWords(r.sun, tiny), 13, "semibold", { color: tone(r.sun), maxWidth: "infinity", frameAlign: "trailing" }),
            t((!secs(r.light) ? "" : r.light > 0 ? "+" : "−") + (secs(r.light) < 60 ? secs(r.light) + "s" : Math.round(secs(r.light) / 60) + "m"), 13, "regular", { color: GRAY, width: 46, frameAlign: "trailing" })))),
        VStack({ align: "leading", spacing: 4 },
          t("Daylight " + signed(pace) + " a day", 13, "semibold"),
          g(left ? "Equinox " + inDays : "Equinox today"))));

    const R = 72;
    const column = (s, width, o) => t(s, 13, "semibold", { width, frameAlign: "trailing", ...o });
    const table = VStack({ spacing: 8, maxWidth: "infinity" },
      HStack({ spacing: 8, maxWidth: "infinity" }, g("Today vs", 13, { maxWidth: "infinity", frameAlign: "leading" }), g("Sunset", 13, { width: 112, frameAlign: "trailing" }), g("Daylight", 13, { width: 104, frameAlign: "trailing" })),
      rows.map(r => HStack({ spacing: 8, maxWidth: "infinity", height: 20 },
        t(r.name, 13, "regular", { maxWidth: "infinity", frameAlign: "leading" }),
        column(sunsetWords(r.sun, mid), 112, { color: tone(r.sun) }),
        column(lightWords(r.light, mid), 104, { color: GRAY, weight: "regular" }))));
    const bar = W - 40, done = Math.max(0, Math.min(1, (day - at(last)) / (at(next) - at(last))));
    const head = ZStack({ align: "topTrailing", maxWidth: "infinity" },
      HStack({ maxWidth: "infinity" }, Spacer({ minLength: 0 }), dial(R, k, up, g("Sunset", 15), t(hm(now.set), 34, "bold", { accentable: true })), Spacer({ minLength: 0 })),
      again());
    const equinox = VStack({ spacing: 6, align: "leading", maxWidth: "infinity" },
      HStack({ maxWidth: "infinity" }, t("Equinox " + sayDay(at(next), ctx.locale, { day: "numeric", month: "short" }), 15, "semibold"), Spacer({ minLength: 4 }), g(inDays)),
      ZStack({ align: "leading", width: bar, height: 6, label: "Time from the last equinox to the next" },
        Capsule({ fill: TRACK, width: bar, height: 6 }), Capsule({ fill: GOLD, width: Math.max(6, bar * done), height: 6 })),
      g("Daylight now " + signed(pace) + " a day"),
      g("A week ago " + signed(before) + " a day"),
      g("At equinox " + signed(peak) + " a day"));
    const top = [head,
      g(dur(now.length) + " of daylight", 15, { padding: { top: 2 } }),
      Spacer({ height: 8 }), table, Spacer({ height: 6 }), equinox];

    if (!xl) return VStack({ ...root, spacing: 0 }, top, Spacer({ minLength: 0 }));

    const curve = Array.from({ length: 53 }, (_, i) => Math.round(speed(day - 182 + i * 7) / 1000));
    const most = Math.max(60, ...curve.map(Math.abs));
    return VStack({ ...root, spacing: 0 }, top, Spacer({ minLength: 16 }),
      VStack({ spacing: 8, align: "leading", maxWidth: "infinity" },
        t("Daylight change per day", 15, "semibold"),
        Chart({ type: "line", data: curve, color: GOLD, lineWidth: 3, smooth: true, xAxis: false, yAxis: false, domain: [-most, most], goal: 0, mark: { at: 26, dot: 10, rule: true }, height: 120, maxWidth: "infinity" }),
        HStack({ maxWidth: "infinity" }, g("6 months ago"), Spacer({ minLength: 4 }), g("today"), Spacer({ minLength: 4 }), g("in 6 months"))));
  },
};
