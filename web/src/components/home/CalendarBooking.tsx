import { useCallback, useEffect, useMemo, useState } from "react";
import { queryItems } from "../../wix/cms/items";
import type { CmsItem } from "../../wix/cms/types";
import type { FormDto } from "../../wix/forms/types";
import BookingForm from "./BookingForm";

// The calendar reads the "Calendar" CMS collection Giorgio fills in his dashboard: one item per
// booked date (title, date, private, venue, city, country, startTime). Every other day is open
// and opens the booking request with that day filled in.

export const COLLECTION = "Calendar";
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const MS = MONTHS.map((m) => m.slice(0, 3));
const DOW = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

type Ev = { key: string; title: string; priv: boolean; venue: string; city: string; country: string; time: string };

const pad = (n: number) => String(n).padStart(2, "0");
const keyOf = (y: number, m: number, d: number) => `${y}-${pad(m + 1)}-${pad(d)}`;
const monthId = (y: number, m: number) => `${y}-${pad(m + 1)}`;
const parts = (key: string) => key.split("-").map(Number) as [number, number, number];
const dayOfWeek = (key: string) => { const [y, m, d] = parts(key); return new Date(Date.UTC(y, m - 1, d)).getUTCDay(); };
const longDate = (key: string) => { const [y, m, d] = parts(key); return `${DOW[dayOfWeek(key)]} ${d} ${MS[m - 1]} ${y}`; };

function toEvent(item: CmsItem): Ev | null {
  const date = typeof item.date === "string" ? item.date.slice(0, 10) : "";
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return null;
  return {
    key: date,
    title: String(item.title ?? "") || (item.private ? "Private event" : "Live set"),
    priv: !!item.private,
    venue: String(item.venue ?? ""),
    city: String(item.city ?? ""),
    country: String(item.country ?? ""),
    time: String(item.startTime ?? ""),
  };
}

export default function CalendarBooking({
  initialItems,
  initialHasNext,
  formId,
  initialForm,
}: {
  initialItems: CmsItem[];
  initialHasNext: boolean;
  formId: string;
  initialForm?: FormDto;
}) {
  const now = new Date();
  const todayKey = keyOf(now.getFullYear(), now.getMonth(), now.getDate());
  const [view, setView] = useState({ y: now.getFullYear(), m: now.getMonth() });
  const [events, setEvents] = useState<Record<string, Ev>>(() => {
    const map: Record<string, Ev> = {};
    for (const it of initialItems) { const e = toEvent(it); if (e) map[e.key] = e; }
    return map;
  });
  // Months whose dates are known: the server read covers this month onward unless it was cut short.
  const [loaded, setLoaded] = useState<Record<string, boolean>>(() => {
    const out: Record<string, boolean> = {};
    if (!initialHasNext) for (let i = 0; i < 24; i++) { const d = new Date(now.getFullYear(), now.getMonth() + i, 1); out[monthId(d.getFullYear(), d.getMonth())] = true; }
    else out[monthId(now.getFullYear(), now.getMonth())] = true;
    return out;
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [sel, setSel] = useState<string | null>(null);
  const [booking, setBooking] = useState<{ date?: string } | null>(null);

  const mId = monthId(view.y, view.m);
  useEffect(() => {
    if (loaded[mId]) return;
    let live = true;
    setLoading(true);
    setError("");
    queryItems(COLLECTION, {
      filters: [{ field: "date", op: "between", value: [new Date(Date.UTC(view.y, view.m, 1)), new Date(Date.UTC(view.y, view.m + 1, 1))] }],
      sort: [{ field: "date", direction: "asc" }],
      limit: 100,
    })
      .then((page) => {
        if (!live) return;
        setEvents((prev) => {
          const next = { ...prev };
          for (const it of page.items) { const e = toEvent(it); if (e) next[e.key] = e; }
          return next;
        });
        setLoaded((prev) => ({ ...prev, [mId]: true }));
      })
      .catch(() => live && setError("The calendar could not load this month. Any date can still be requested."))
      .finally(() => live && setLoading(false));
    return () => { live = false; };
  }, [mId, loaded, view.y, view.m]);

  // Lock the page behind the booking request; Escape closes it.
  useEffect(() => {
    if (!booking) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setBooking(null);
    window.addEventListener("keydown", onKey);
    return () => { document.body.style.overflow = prev; window.removeEventListener("keydown", onKey); };
  }, [booking]);

  // Open the request from anywhere on the page: <a href="#book"> or a [data-book] button.
  useEffect(() => {
    const open = (e: Event) => {
      const t = (e.target as HTMLElement | null)?.closest?.("[data-book]");
      if (!t) return;
      e.preventDefault();
      setBooking({});
    };
    document.addEventListener("click", open);
    return () => document.removeEventListener("click", open);
  }, []);

  const upcoming = useMemo(() => Object.values(events).filter((e) => e.key >= todayKey).sort((a, b) => a.key.localeCompare(b.key)), [events, todayKey]);
  const panel = (sel && events[sel]) || upcoming[0] || null;
  const booked = useMemo(() => Object.fromEntries(Object.values(events).map((e) => [e.key, e.priv ? "private" : "booked"])) as Record<string, "booked" | "private">, [events]);

  const first = new Date(view.y, view.m, 1);
  const lead = (first.getDay() + 6) % 7;
  const dim = new Date(view.y, view.m + 1, 0).getDate();
  const days: ({ blank: true; id: string } | { blank: false; key: string; d: number; ev?: Ev; past: boolean })[] = [];
  for (let i = 0; i < lead; i++) days.push({ blank: true, id: `b${i}` });
  for (let d = 1; d <= dim; d++) {
    const key = keyOf(view.y, view.m, d);
    days.push({ blank: false, key, d, ev: events[key], past: key < todayKey });
  }

  const go = useCallback((delta: number) => {
    setSel(null);
    setView((v) => { const d = new Date(v.y, v.m + delta, 1); return { y: d.getFullYear(), m: d.getMonth() }; });
  }, []);
  const isCurrentMonth = view.y === now.getFullYear() && view.m === now.getMonth();

  const meta = (e: Ev) => (e.priv ? "Details are kept private" : [e.venue, e.city, e.country].filter(Boolean).join(" · "));

  return (
    <>
      <div className="gcal">
        <div data-rv="" style={{ background: "var(--color-surface)", border: "1px solid var(--color-border)", borderRadius: 28, padding: 28 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 24, gap: 12 }}>
            <h3 className="dsp" aria-live="polite" style={{ margin: 0, fontSize: 40, fontWeight: 700, lineHeight: 1, textTransform: "uppercase", letterSpacing: "-.03em" }}>
              {MONTHS[view.m]} <span style={{ color: "#52525b" }}>{view.y}</span>
            </h3>
            <div style={{ display: "flex", gap: 8 }}>
              <button type="button" className="ib" style={{ width: 48, height: 48 }} onClick={() => go(-1)} disabled={isCurrentMonth} aria-label="Previous month">
                <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true"><path d="M13 8H3M7 4L3 8l4 4" /></svg>
              </button>
              <button type="button" className="ib" style={{ width: 48, height: 48 }} onClick={() => go(1)} aria-label="Next month">
                <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true"><path d="M3 8h10M9 4l4 4-4 4" /></svg>
              </button>
            </div>
          </div>
          <div className="g7" aria-hidden="true" style={{ marginBottom: 8, fontSize: 12, color: "var(--color-subtle)", fontWeight: 600, textAlign: "center" }}>
            {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((d) => <span key={d}>{d}</span>)}
          </div>
          <div className="g7" style={{ opacity: loading ? 0.55 : 1, transition: "opacity .3s" }} aria-busy={loading}>
            {days.map((c) =>
              c.blank ? (
                <span key={c.id} />
              ) : (
                <button
                  key={c.key}
                  type="button"
                  className={`day ${c.ev ? (c.ev.priv ? "private" : "booked") : "open"}${c.past ? " past" : ""}${c.key === todayKey ? " today" : ""}${sel === c.key ? " sel" : ""}`}
                  disabled={c.past}
                  onClick={() => (c.ev ? setSel(c.key) : setBooking({ date: c.key }))}
                  aria-label={`${longDate(c.key)}${c.ev ? (c.ev.priv ? ", private booking" : `, booked: ${c.ev.title}${c.ev.city ? ` in ${c.ev.city}` : ""}`) : c.past ? "" : ", open, request this date"}`}
                >
                  <span className="n" style={{ fontSize: 20, fontWeight: 700, lineHeight: 1 }}>{c.d}</span>
                  <span className="ct">{c.ev ? (c.ev.priv ? "Private" : c.ev.city) : ""}</span>
                  {!c.ev && !c.past && <span className="rq" aria-hidden="true">+</span>}
                </button>
              ),
            )}
          </div>
          {error && <p className="er" role="alert" style={{ margin: "14px 0 0" }}>{error}</p>}
          <div style={{ display: "flex", gap: 22, flexWrap: "wrap", marginTop: 22, fontSize: 13, color: "var(--color-muted-foreground)", alignItems: "center" }}>
            <span style={{ display: "inline-flex", gap: 8, alignItems: "center" }}><i style={{ width: 16, height: 16, borderRadius: 5, background: "var(--color-primary)" }} />Booked event</span>
            <span style={{ display: "inline-flex", gap: 8, alignItems: "center" }}><i className="hatch" style={{ width: 16, height: 16, borderRadius: 5, border: "1px solid" }} />Private booking</span>
            <span style={{ display: "inline-flex", gap: 8, alignItems: "center" }}><i style={{ width: 16, height: 16, borderRadius: 5, boxShadow: "inset 0 0 0 1px rgb(255 255 255 / .4)" }} />Open, tap to request</span>
          </div>
        </div>

        <div data-rv="" style={{ display: "flex", flexDirection: "column", gap: 16, transitionDelay: ".15s" }}>
          <div key={panel?.key ?? "none"} className="fi" style={{ background: "#0c0c10", border: "1px solid var(--color-border)", borderRadius: 28, padding: 24 }}>
            {panel ? (
              <>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, marginBottom: 18, fontSize: 13 }}>
                  <span style={{ color: "#d4d4d8", fontWeight: 600 }}>{sel ? `${panel.priv ? "Private booking" : "Booked"} · ${longDate(panel.key)}` : "Next up"}</span>
                  {sel && <button type="button" onClick={() => setSel(null)} style={{ background: "none", border: 0, color: "#fff", textDecoration: "underline", cursor: "pointer", fontSize: 13, minHeight: 32 }}>Show next date</button>}
                </div>
                <div style={{ display: "flex", gap: 20, alignItems: "center" }}>
                  <div className={`dblock${panel.priv ? " hatch" : ""}`} style={{ width: 112, height: 124, borderRadius: 22, gap: 2 }}>
                    <span style={{ fontSize: 12, fontWeight: 600 }}>{DOW[dayOfWeek(panel.key)].toUpperCase()}</span>
                    <span className="dsp" style={{ fontSize: 52, fontWeight: 800, lineHeight: 0.95 }}>{parts(panel.key)[2]}</span>
                    <span style={{ fontSize: 12, fontWeight: 600 }}>{MS[parts(panel.key)[1] - 1].toUpperCase()} {parts(panel.key)[0]}</span>
                  </div>
                  <div style={{ display: "flex", flexDirection: "column", gap: 6, minWidth: 0 }}>
                    <span className="dsp" style={{ fontSize: 28, fontWeight: 700, lineHeight: 1.05, textTransform: "uppercase", overflowWrap: "anywhere" }}>{panel.title}</span>
                    {meta(panel) && <span style={{ color: "#d4d4d8", fontSize: 15 }}>{meta(panel)}</span>}
                    {panel.time && !panel.priv && <span style={{ color: "var(--color-muted-foreground)", fontSize: 14 }}>From {panel.time}</span>}
                  </div>
                </div>
              </>
            ) : (
              <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                <span style={{ color: "#d4d4d8", fontWeight: 600, fontSize: 13 }}>Next up</span>
                <span className="dsp" style={{ fontSize: 28, fontWeight: 700, lineHeight: 1.05, textTransform: "uppercase" }}>The calendar is open</span>
                <span style={{ color: "var(--color-muted-foreground)", fontSize: 15 }}>No dates are booked yet. Pick any day to request it.</span>
              </div>
            )}
          </div>

          {upcoming.length > 0 && <div style={{ fontSize: 13, color: "var(--color-muted-foreground)", fontWeight: 600, margin: "8px 0 0 4px" }}>Upcoming</div>}
          {upcoming.slice(0, 5).map((e) => {
            const [y, m, d] = parts(e.key);
            return (
              <button key={e.key} type="button" className="row" onClick={() => { setView({ y, m: m - 1 }); setSel(e.key); }}>
                <span className={`dblock${e.priv ? " hatch" : ""}`} style={{ width: 56, height: 56, borderRadius: 14 }}>
                  <span className="dsp" style={{ fontSize: 22, fontWeight: 800, lineHeight: 1 }}>{d}</span>
                  <span style={{ fontSize: 10, fontWeight: 600 }}>{MS[m - 1].toUpperCase()}</span>
                </span>
                <span style={{ flex: 1, display: "flex", flexDirection: "column", minWidth: 0 }}>
                  <span style={{ fontWeight: 600 }}>{e.title}</span>
                  <span style={{ fontSize: 13, color: "var(--color-muted-foreground)" }}>{e.priv ? longDate(e.key) : [e.venue, e.city].filter(Boolean).join(" · ") || longDate(e.key)}</span>
                </span>
                <span className={`bdg ${e.priv ? "priv" : "live"}`}>{e.priv ? "Private" : "Live"}</span>
              </button>
            );
          })}

          <div style={{ border: "1px dashed rgb(255 255 255 / .22)", borderRadius: 22, padding: "20px 22px", display: "flex", alignItems: "center", justifyContent: "space-between", gap: 16, flexWrap: "wrap" }}>
            <span style={{ color: "#d4d4d8", fontSize: 15, maxWidth: 220 }}>Have a date in mind that isn’t this month?</span>
            <button type="button" className="btn b-white" style={{ minHeight: 46 }} onClick={() => setBooking({})}>Request a booking</button>
          </div>
        </div>
      </div>

      {booking && (
        <div className="modal" onClick={() => setBooking(null)}>
          <div className="mbox" role="dialog" aria-modal="true" aria-label="Booking request" onClick={(e) => e.stopPropagation()}>
            <BookingForm formId={formId} initialForm={initialForm} startDate={booking.date} bookedDates={booked} onClose={() => setBooking(null)} />
          </div>
        </div>
      )}
    </>
  );
}
