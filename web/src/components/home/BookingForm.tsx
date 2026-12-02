import { useEffect, useMemo, useRef } from "react";
import { useWixForm, FORM_ERROR } from "../../hooks/forms/useWixForm";
import type { FormDto, FormFieldDto, FormValues } from "../../wix/forms/types";

// The booking request is the Wix Form Giorgio edits in his dashboard: its fields, steps, wording
// and thank-you all come from the live schema. Nothing here names a field. The calendar's chosen
// day goes into the form's first date field, found by its kind.

const WHATSAPP = "https://wa.me/35796552794";

const TIPS: [RegExp, string][] = [
  [/destination/i, "Destination weddings: add the country and venue so the proposal can include travel."],
  [/wedding/i, "Weddings: add your must-play and do-not-play songs in the last step."],
  [/private|party|birthday/i, "Tell Giorgio the mood: a sophisticated atmosphere or a high-energy party."],
  [/corporate|brand/i, "Note the format: a networking reception, a dinner or a full celebration."],
];

function longDate(key: string) {
  if (!/^\d{4}-\d{2}-\d{2}/.test(key)) return key;
  const [y, m, d] = key.slice(0, 10).split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
}

function display(field: FormFieldDto, value: unknown): string {
  if (value == null || value === "" || (Array.isArray(value) && !value.length)) return "";
  const label = (v: unknown) => field.choices.find((c) => c.value === v)?.label ?? String(v);
  if (Array.isArray(value)) return value.map(label).join(", ");
  if (field.control === "date") return longDate(String(value));
  if (field.choices.length) return label(value);
  if (typeof value === "object") return "";
  return String(value);
}

function Mark({ f }: { f: FormDto }) {
  if (f.requiredIndicator === "NONE") return null;
  return <span aria-hidden="true">{f.requiredIndicator === "TEXT" ? " (Required)" : " *"}</span>;
}

export default function BookingForm({
  formId,
  initialForm,
  startDate,
  bookedDates,
  onClose,
}: {
  formId: string;
  initialForm?: FormDto;
  startDate?: string;
  bookedDates: Record<string, "booked" | "private">;
  onClose: () => void;
}) {
  const f = useWixForm(formId, { initialForm });
  const formEl = useRef<HTMLFormElement>(null);

  // Prefill the chosen calendar day once the schema is in.
  const dateField = f.form?.fields.find((x) => x.control === "date");
  const prefilled = useRef(false);
  useEffect(() => {
    if (prefilled.current || !dateField || !startDate) return;
    prefilled.current = true;
    f.setValues((v: FormValues) => ({ ...v, [dateField.target]: startDate }));
  }, [dateField, startDate, f]);

  const firstChoice = f.form?.fields.find((x) => x.control === "radio");
  const occasion = firstChoice ? String(f.values[firstChoice.target] ?? "") : "";
  const tip = TIPS.find(([re]) => re.test(occasion))?.[1] ?? "Pick the occasion and Giorgio will tailor the proposal to it.";
  const chosenDate = dateField ? String(f.values[dateField.target] ?? "") : "";
  const dateState = chosenDate ? bookedDates[chosenDate.slice(0, 10)] : undefined;

  const summary = useMemo(
    () => (f.form?.fields ?? []).map((x) => ({ k: x.label, v: display(x, f.values[x.target]) })).filter((r) => r.v),
    [f.form, f.values],
  );

  // The owner's submit settings win: a redirect or checkout URL is followed, never rendered.
  useEffect(() => {
    const url = f.outcome?.url;
    if (!url) return;
    if (f.outcome?.newTab) window.open(url, "_blank", "noopener");
    else window.location.assign(url);
  }, [f.outcome]);

  const subtitle = [occasion && (firstChoice ? display(firstChoice, occasion) : occasion), chosenDate && longDate(chosenDate)].filter(Boolean).join(" · ") || "New booking request";

  // ---- render states ----------------------------------------------------------------------------
  const header = (
    <div style={{ padding: "28px 32px 0", display: "flex", justifyContent: "space-between", gap: 16, alignItems: "flex-start" }}>
      <div>
        <h2 className="h-xl" style={{ fontSize: 34, lineHeight: 1 }}>Book Giorgio</h2>
        <p style={{ margin: "8px 0 0", color: "var(--color-muted-foreground)", fontSize: 14 }}>{subtitle}</p>
      </div>
      <button type="button" className="ib" onClick={onClose} aria-label="Close booking request">
        <svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true"><path d="M2 2l10 10M12 2L2 12" /></svg>
      </button>
    </div>
  );

  if (f.outcome) {
    const paragraphs = (f.outcome.message || "Thank you. Your request is with Giorgio.").split("\n").filter(Boolean);
    return (
      <>
        {header}
        <div className="stp" style={{ padding: "48px 32px 52px", display: "flex", flexDirection: "column", alignItems: "center", textAlign: "center", gap: 22 }}>
          <img src="/brand/mark-full.svg" alt="" width={92} height={105} />
          <h3 className="h-xl" style={{ fontSize: 44 }}>Request sent</h3>
          {paragraphs.map((p, i) => (
            <p key={i} style={{ margin: 0, maxWidth: 480, color: "#d4d4d8", fontSize: 17 }}>{p}</p>
          ))}
          <div style={{ display: "flex", gap: 12, flexWrap: "wrap", justifyContent: "center" }}>
            <a className="btn b-blue" href={WHATSAPP}>Message on WhatsApp</a>
            <button type="button" className="btn b-ghost" onClick={onClose}>Close</button>
          </div>
        </div>
      </>
    );
  }

  if (!f.form) {
    return (
      <>
        {header}
        <div style={{ padding: 32, display: "flex", flexDirection: "column", gap: 16 }}>
          {f.errors[FORM_ERROR] ? (
            <p className="er" role="alert">{f.errors[FORM_ERROR]}</p>
          ) : (
            <>
              <div className="sk" style={{ height: 34, width: "50%" }} />
              <div className="gf">{[0, 1, 2, 3].map((i) => <div key={i} className="sk" style={{ height: 64 }} />)}</div>
              <div className="sk" style={{ height: 50 }} />
            </>
          )}
        </div>
      </>
    );
  }

  const form = f.form;
  if (f.closed) {
    return (
      <>
        {header}
        <p style={{ padding: 32, margin: 0, color: "#d4d4d8" }}>{form.disabledMessage || "Booking requests are paused right now. Please get in touch by email or WhatsApp."}</p>
      </>
    );
  }

  const step = form.steps[f.step] ?? form.steps[0];
  const last = f.step >= form.steps.length - 1;
  const fields = form.fields.filter((x) => x.stepId === step.id);

  return (
    <>
      {header}
      {form.steps.length > 1 && (
        <ol style={{ display: "flex", gap: 10, padding: "24px 32px 0", margin: 0, listStyle: "none" }} aria-label="Progress">
          {form.steps.map((s, i) => (
            <li key={s.id} className={`pg${i <= f.step ? " on" : ""}`} aria-current={i === f.step ? "step" : undefined}>
              <i />
              <span className="hide-m">{s.name || `Step ${i + 1}`}</span>
            </li>
          ))}
        </ol>
      )}
      <div className="gm">
        <form
          ref={formEl}
          noValidate
          onSubmit={async (e) => {
            e.preventDefault();
            if (!last) {
              f.next(e);
              return;
            }
            await f.submit(e);
          }}
          style={{ padding: 32, display: "flex", flexDirection: "column", gap: 24, minHeight: 440 }}
        >
          <div key={step.id} className="stp" style={{ display: "flex", flexDirection: "column", gap: 22 }}>
            {step.name && <h3 className="dsp" style={{ margin: 0, fontSize: 30, fontWeight: 800, textTransform: "uppercase" }}>{step.name}</h3>}
            {fields.map((field) => (
              <Field key={field.target} field={field} f={f} form={form} dateState={field === dateField ? dateState : undefined} />
            ))}
          </div>
          {f.errors[FORM_ERROR] && <p className="er" role="alert" style={{ margin: 0 }}>{f.errors[FORM_ERROR]}</p>}
          <div style={{ display: "flex", justifyContent: "space-between", gap: 12, marginTop: "auto", paddingTop: 8 }}>
            {f.step > 0 ? (
              <button type="button" className="btn b-ghost" onClick={f.previous}>{form.previousText || "Back"}</button>
            ) : (
              <button type="button" className="btn b-ghost" onClick={onClose}>Cancel</button>
            )}
            {last ? (
              <button type="submit" className="btn b-coral" disabled={f.loading}>{f.loading ? "Sending…" : form.submitText || "Send request"}</button>
            ) : (
              <button type="submit" className="btn b-blue">
                {form.nextText || "Continue"}
                <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true"><path d="M3 8h10M9 4l4 4-4 4" /></svg>
              </button>
            )}
          </div>
        </form>
        <aside className="rail" style={{ background: "#0c0c10", borderLeft: "1px solid rgb(255 255 255 / .08)", padding: "32px 28px", display: "flex", flexDirection: "column", gap: 16 }}>
          <span style={{ fontSize: 13, fontWeight: 600, color: "var(--color-muted-foreground)" }}>Booking notes</span>
          <div style={{ background: "#141419", borderRadius: 16, padding: "14px 16px", fontSize: 14, display: "flex", flexDirection: "column", gap: 8 }}>
            <span>
              {!chosenDate
                ? "Pick any date. Open dates on the calendar are the quickest to confirm."
                : dateState
                  ? `${longDate(chosenDate)} shows as booked. Send the request anyway and Giorgio will let you know.`
                  : `${longDate(chosenDate)} is open on the calendar.`}
            </span>
            <span style={{ color: "var(--color-muted-foreground)" }}>{tip}</span>
          </div>
          <span style={{ fontSize: 13, fontWeight: 600, color: "var(--color-muted-foreground)", marginTop: 8 }}>Your request</span>
          {summary.length === 0 && <span style={{ fontSize: 14, color: "var(--color-subtle)" }}>Your answers appear here as you go.</span>}
          {summary.map((r) => (
            <div key={r.k} style={{ display: "flex", justifyContent: "space-between", gap: 12, fontSize: 14, borderBottom: "1px solid rgb(255 255 255 / .08)", paddingBottom: 10 }}>
              <span style={{ color: "var(--color-subtle)" }}>{r.k}</span>
              <span style={{ textAlign: "right", overflowWrap: "anywhere" }}>{r.v}</span>
            </div>
          ))}
        </aside>
      </div>
    </>
  );
}

type F = ReturnType<typeof useWixForm>;

function Field({ field, f, form, dateState }: { field: FormFieldDto; f: F; form: FormDto; dateState?: "booked" | "private" }) {
  const err = f.errors[field.target];
  const labelText = (
    <>
      {form.requiredIndicatorBefore && field.required && <Mark f={form} />}
      {field.label}
      {!form.requiredIndicatorBefore && field.required && <Mark f={form} />}
    </>
  );
  const help = field.description ? <span className="help">{field.description}</span> : null;
  const error = <span id={`err-${field.target}`} className="er" role={err ? "alert" : undefined}>{err}</span>;
  const value = f.values[field.target];
  const set = (v: unknown) => f.setValues((prev: FormValues) => ({ ...prev, [field.target]: v }));
  const v = field.validation;

  // Single choice → large tiles (the occasion picker) or chips.
  if (field.control === "radio" || (field.control === "select" && field.choices.length <= 6)) {
    const tiles = field.choices.length >= 5;
    return (
      <fieldset className="fld" style={{ border: 0, padding: 0, margin: 0 }} aria-describedby={`err-${field.target}`}>
        <legend style={{ marginBottom: 8, ...(field.showLabel ? {} : { position: "absolute", width: 1, height: 1, overflow: "hidden", clip: "rect(0 0 0 0)" }) }}>{labelText}</legend>
        <div className={tiles ? "gf" : undefined} style={tiles ? undefined : { display: "flex", gap: 8, flexWrap: "wrap" }}>
          {field.choices.map((c) => {
            const on = value === c.value;
            return (
              <button key={c.value} type="button" role="radio" aria-checked={on} name={field.target} className={`${tiles ? "tile" : "chip"}${on ? " on" : ""}`} onClick={() => set(c.value)} onBlur={() => f.validate(field.target)} disabled={field.readOnly}>
                {c.label}
              </button>
            );
          })}
        </div>
        {help}
        {error}
      </fieldset>
    );
  }

  if (field.control === "checkboxGroup" || field.control === "tags") {
    const arr = Array.isArray(value) ? (value as string[]) : [];
    return (
      <fieldset className="fld" style={{ border: 0, padding: 0, margin: 0 }} aria-describedby={`err-${field.target}`}>
        <legend style={{ marginBottom: 8 }}>{labelText}</legend>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          {field.choices.map((c) => {
            const on = arr.includes(c.value);
            return (
              <button key={c.value} type="button" role="checkbox" aria-checked={on} className={`chip${on ? " on" : ""}`} disabled={field.readOnly}
                onClick={() => set(on ? arr.filter((x) => x !== c.value) : [...arr, c.value])} onBlur={() => f.validate(field.target)}>
                {c.label}
              </button>
            );
          })}
        </div>
        {help}
        {error}
      </fieldset>
    );
  }

  if (field.control === "checkbox") {
    return (
      <div className="fld">
        <label style={{ display: "flex", gap: 12, alignItems: "center", color: "#fff", fontSize: 15 }}>
          <input type="checkbox" name={field.target} checked={!!value} onChange={(e) => set(e.target.checked)} onBlur={() => f.validate(field.target)} aria-describedby={`err-${field.target}`} style={{ width: 20, height: 20, accentColor: "var(--color-primary)" }} />
          {labelText}
        </label>
        {help}
        {error}
      </div>
    );
  }

  if (field.control === "select") {
    return (
      <label className="fld">
        {labelText}
        <select {...f.bind(field.target)} disabled={field.readOnly}>
          <option value="">{field.placeholder || "Choose…"}</option>
          {field.choices.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
        </select>
        {help}
        {error}
      </label>
    );
  }

  if (field.control === "textarea") {
    return (
      <label className="fld">
        {labelText}
        <textarea rows={4} {...f.bind(field.target)} placeholder={field.placeholder} readOnly={field.readOnly} />
        {help}
        {error}
      </label>
    );
  }

  if (field.control === "number" || field.control === "rating") {
    return (
      <label className="fld">
        {labelText}
        <input type="number" inputMode="numeric" {...f.bind(field.target)} min={v.minimum} max={v.maximum} step={v.multipleOf ?? "any"} placeholder={field.placeholder} readOnly={field.readOnly}
          onChange={(e) => set(e.target.value === "" ? "" : Number(e.target.value))} />
        {help}
        {error}
      </label>
    );
  }

  const types: Record<string, string> = { email: "email", phone: "tel", url: "url", password: "password", date: "date", time: "time", datetime: "datetime-local", text: "text" };
  const type = types[field.control];
  if (type) {
    return (
      <label className="fld">
        {labelText}
        <input type={type} {...f.bind(field.target)} placeholder={field.placeholder || (field.control === "phone" && field.phoneCountry === "CY" ? "+357 …" : undefined)}
          min={field.control === "date" ? v.minDate : undefined} max={field.control === "date" ? v.maxDate : undefined} readOnly={field.readOnly}
          autoComplete={field.identifier === "CONTACTS_EMAIL" ? "email" : field.identifier === "CONTACTS_PHONE" ? "tel" : field.identifier === "CONTACTS_FIRST_NAME" ? "given-name" : undefined} />
        {dateState && <span className="help" style={{ color: "var(--color-destructive)" }}>This date shows as {dateState === "private" ? "a private booking" : "booked"}. You can still ask.</span>}
        {help}
        {error}
      </label>
    );
  }

  return (
    <div className="fld">
      {labelText}
      <span className="help">This question can be answered by email or WhatsApp.</span>
    </div>
  );
}
