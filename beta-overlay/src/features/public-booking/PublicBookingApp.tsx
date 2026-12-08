import { bookingIdempotencyKey } from "./bookingCredential";
import { PremiumBrand } from "./PremiumBrand";
import { isPremiumProfile, type PremiumProfileId } from "./premiumProfiles";
import { createConfirmationRetry } from "./confirmationRetry";
import { useEffect, useMemo, useRef, useState } from "react";
import { Check, ChevronLeft, Clock3, LockKeyhole, Sparkles, UserRound } from "lucide-react";
import { createMockPublicBooking, type PublicBookingDemoBrand, type PublicBookingDemoScenario } from "./mockPublicBooking";
import { publicBookingClient } from "./publicBookingClient";
import type { Confirmation, PublicBookingAdapter, PublicBusiness, PublicService, PublicSlot, PublicStaff } from "./types";
import "./publicBooking.css";
import "./premium.css";
import "./guided.css";

type Step = "service" | "staff" | "date" | "time" | "details" | "summary" | "confirmed";
const steps: Step[] = ["service", "staff", "date", "time", "details", "summary"];
const labels: Record<Step, string> = { service: "Servicio", staff: "Profesional", date: "Fecha", time: "Hora", details: "Tus datos", summary: "Confirmar", confirmed: "Cita confirmada" };

function todayIn(timezone: string) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: timezone, year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(new Date())
    .reduce<Record<string, string>>((result, part) => ({ ...result, [part.type]: part.value }), {});
}

function availableDates(timezone: string) {
  const base = todayIn(timezone);
  const start = new Date(`${base.year}-${base.month}-${base.day}T12:00:00Z`);
  return Array.from({ length: 14 }, (_, offset) => {
    const date = new Date(start); date.setUTCDate(start.getUTCDate() + offset);
    return date.toISOString().slice(0, 10);
  });
}

function formatDate(value: string, timezone: string, compact = false) {
  return new Intl.DateTimeFormat("es-ES", { timeZone: timezone, weekday: compact ? "short" : "long", day: "numeric", month: compact ? undefined : "long" }).format(new Date(`${value}T12:00:00Z`));
}

function money(value: number, currency: string) {
  return new Intl.NumberFormat("es-ES", { style: "currency", currency, minimumFractionDigits: Number.isInteger(value) ? 0 : 2, maximumFractionDigits: 2 }).format(value);
}

function readableError(error: unknown) {
  const code = (error as { code?: string })?.code;
  if (code === "AVAILABILITY_CHANGED") return "Ese horario acaba de ocuparse. Elige otra hora disponible.";
  if (code === "BOOKING_SUBSCRIPTION_REQUIRED") return "La reserva online no está disponible en este momento. Consulta al negocio.";
  if (code === "PUBLIC_WRITES_DISABLED") return "La reserva online aún no está activada para este negocio.";
  if (code === "BOT_VERIFICATION_FAILED" || code === "ANTI_BOT_TOKEN_REQUIRED") return "No hemos podido verificar la reserva. Inténtalo de nuevo.";
  if (code === "PUBLIC_LINK_NOT_FOUND") return "Este enlace de reserva ya no está disponible.";
  return "No hemos podido completar la solicitud. Inténtalo de nuevo.";
}

export function isPublicBookingRoute(location = window.location) {
  const match = /^\/book\/([A-Za-z0-9_-]{43,128})\/?$/.exec(location.pathname);
  return { token: match?.[1] ?? null, demo: new URLSearchParams(location.search).get("demo") === "booking" };
}

export function PublicBookingApp({ token, demo = false, adapter, demoBrand, demoScenario, demoCustom=false }: { token: string | null; demo?: boolean; adapter?: PublicBookingAdapter; demoBrand?: PublicBookingDemoBrand; demoScenario?: PublicBookingDemoScenario; demoCustom?: boolean }) {
  const api = useMemo(() => adapter ?? (demo ? createMockPublicBooking({ brand: demoBrand, scenario: demoScenario }) : publicBookingClient), [adapter, demo, demoBrand, demoScenario]);
  const profile = demo && isPremiumProfile(demoBrand) ? demoBrand : undefined;
  const effectiveToken = token ?? "demo-public-booking-token-aaaaaaaaaaaaaaaaaaaa";
  const [business, setBusiness] = useState<PublicBusiness | null>(null);
  const [services, setServices] = useState<PublicService[]>([]);
  const [staff, setStaff] = useState<PublicStaff[]>([]);
  const [step, setStep] = useState<Step>("service");
  const [service, setService] = useState<PublicService | null>(null);
  const [selectedStaff, setSelectedStaff] = useState<PublicStaff | null>(null);
  const [date, setDate] = useState<string | null>(null);
  const [slots, setSlots] = useState<PublicSlot[]>([]);
  const [slot, setSlot] = useState<PublicSlot | null>(null);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [privacy, setPrivacy] = useState(false);
  const [marketing, setMarketing] = useState(false);
  const [confirmation, setConfirmation] = useState<Confirmation | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [availabilityError, setAvailabilityError] = useState<string | null>(null);
  const [availabilityAttempt, setAvailabilityAttempt] = useState(0);
  const [page, setPage] = useState(0);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const previousStep = useRef<Step>("service");
  const confirmingRef = useRef(false);
  const [unresolved, setUnresolved] = useState(false);
  const [confirmationRetry] = useState(createConfirmationRetry);

  const timezone = business?.timezone ?? "Europe/Madrid";
  const dates = useMemo(() => availableDates(timezone), [timezone]);
  const accent = business?.config.accentColor ?? "#2F6F68";
  const currentStep = steps.indexOf(step);
  const move = (next: Step) => { setPage(0); setStep(next); };
  useEffect(() => {
    if (previousStep.current !== step) {
      previousStep.current = step;
      titleRef.current?.focus({ preventScroll: true });
    }
  }, [step]);

  useEffect(() => {
    if (!token && !demo) return;
    let active = true;
    Promise.all([api.business(effectiveToken), api.services(effectiveToken)]).then(([nextBusiness, nextServices]) => {
      if (active) { setBusiness(nextBusiness); setServices(nextServices); }
    }).catch((reason) => active && setError(readableError(reason)));
    return () => { active = false; };
  }, [api, demo, effectiveToken, token]);

  useEffect(() => {
    if (!service) return;
    let active = true;
    api.staff(effectiveToken, service.id).then((list) => { if (active) setStaff(list); })
      .catch((reason) => { if (active) setError(readableError(reason)); });
    return () => { active = false; };
  }, [api, effectiveToken, service]);

  useEffect(() => {
    if (!service || !date) { setBusy(false); return; }
    let active = true;
    setSlots([]); setSlot(null); setAvailabilityError(null); setBusy(true);
    api.availability(effectiveToken, service.id, date, selectedStaff?.id ?? null)
      .then((list) => { if (active) setSlots(list); })
      .catch((reason) => { if (active) setAvailabilityError(readableError(reason)); })
      .finally(() => { if (active) setBusy(false); });
    return () => { active = false; };
  }, [api, availabilityAttempt, date, effectiveToken, selectedStaff, service]);

  function chooseService(item: PublicService) {
    if (item.id !== service?.id) setStaff([]);
    setService(item); setSelectedStaff(null); setDate(null); setSlot(null); setError(null); move("staff");
  }

  async function finish() {
    if (!service || !slot || !name.trim() || !phone.trim() || !privacy || confirmingRef.current) return;
    confirmingRef.current = true;
    setBusy(true); setError(null);
    try {
      const result = await confirmationRetry.run(async () => {
        const session = await api.startSession(effectiveToken);
        const preparation = await api.prepare({
          token: effectiveToken, session, serviceId: service.id, staffId: slot.staff_id, startsAt: slot.starts_at,
          customerName: name.trim(), customerPhone: phone.trim(), privacyAccepted: privacy, marketingConsent: marketing,
        });
        if (preparation.outcome !== "ready") return null;
        return { token: effectiveToken, session: { ...session, version: preparation.version }, idempotencyKey: bookingIdempotencyKey() };
      }, (input) => { setUnresolved(true); return api.confirm(input); });
      setUnresolved(false);
      if (result?.outcome !== "confirmed") {
        setAvailabilityAttempt((n) => n + 1); move("time");
        setError("Ese horario ya no está disponible. Elige otro."); return;
      }
      setConfirmation(result); move("confirmed");
    } catch (reason) {
      setError(confirmationRetry.hasPending()
        ? "No hemos recibido la confirmación. Comprueba esta misma cita sin cerrar la página ni crear otra. Si no responde, consulta al negocio."
        : readableError(reason));
    }
    finally { confirmingRef.current = false; setBusy(false); }
  }

  if (!token && !demo) return <PublicShell accent={accent}><section className="pb-empty"><h1>Enlace no válido</h1><p>Comprueba el enlace de reserva e inténtalo de nuevo.</p></section></PublicShell>;
  if (!business) return <PublicShell accent={accent}><section className="pb-empty">{!error && <span className="pb-spinner" />}<p role="status">{error ?? "Cargando tu reserva…"}</p></section></PublicShell>;
  if (step === "confirmed" && confirmation) return <PublicShell accent={accent} business={business} demo={demo} profile={profile} step={step}><section className="pb-confirmed"><span className="pb-check"><Check size={26} /></span><p className="pb-eyebrow">{demo ? "Cita de prueba confirmada" : "Cita confirmada"}</p><h1 ref={titleRef} tabIndex={-1}>¡Hasta pronto, {name.trim().split(" ")[0]}!</h1><div className="pb-confirm-card"><strong>{confirmation.service_name}</strong><span>{formatDate(date!, timezone)} · {slot?.label}</span><span>{confirmation.staff_display_name}</span></div>{demo && <small>No se ha creado ninguna cita real.</small>}{demoCustom && <a className="pb-confirm-panel-link" href="/panel">Ver en mi panel de prueba</a>}</section></PublicShell>;

  const shown = <T,>(entries: T[], size: number) => entries.slice(Math.min(page, Math.max(0, Math.ceil(entries.length / size) - 1)) * size, (Math.min(page, Math.max(0, Math.ceil(entries.length / size) - 1)) + 1) * size);
  const pager = (length: number, size: number, label: string) => {
    const total = Math.ceil(length / size);
    if (total < 2) return null;
    const visible = Math.min(page, total - 1);
    return <nav className="pb-pages" aria-label={`Páginas de ${label}`}><button disabled={visible === 0} onClick={() => setPage(visible - 1)}>Anterior</button><span aria-live="polite">{visible + 1} / {total}</span><button disabled={visible === total - 1} onClick={() => setPage(visible + 1)}>Más {label}</button></nav>;
  };
  const heading = (title: string, context?: string) => <><h1 ref={titleRef} tabIndex={-1}>{title}</h1>{context && <p className="pb-guided-hint">{context}</p>}</>;
  const back = () => {
    if (currentStep < 1 || unresolved || (step === "summary" && busy)) return;
    setError(null);
    move(steps[currentStep - 1]);
  };
  return <PublicShell accent={accent} business={business} demo={demo} profile={profile} step={step}>
    <div className="pb-stepbar"><p className="pb-step">{currentStep + 1} de {steps.length} · {labels[step]}</p>{currentStep > 0 && !unresolved && !(step === "summary" && busy) && <Back onClick={back} />}</div>
    <div className="pb-progress" aria-hidden="true">{steps.map((item, index) => <span className={index <= currentStep ? "is-current" : ""} key={item} />)}</div>
    {error && <div className="pb-alert" role="alert">{error}</div>}

    {step === "service" && <section className="pb-panel">{heading((!demo && business.config.bookingTitle) || "Elige un servicio", (!demo && business.config.description) || "Precio y duración antes de reservar.")}
      <div className="pb-guided-services">{shown(services, 4).map((item) => {
        const index = services.indexOf(item);
        return <button type="button" className="pb-guided-service" key={item.id} onClick={() => chooseService(item)}>{profile && !demoCustom && index < 3 ? <span aria-hidden="true" className={`pb-highlight-photo gallery-${profile}`} style={{backgroundPositionX:`${index * 50}%`}} /> : <span aria-hidden="true" className="pb-service-icon">✦</span>}
          <span className="pb-guided-service-copy"><strong>{item.name}</strong><small>{money(item.price, item.currency)} · {item.durationMinutes} min</small></span><ChevronLeft className="pb-next-icon" size={17} aria-hidden="true" />
        </button>;
      })}</div>{services.length === 0 && <p>No hay servicios disponibles para reservar.</p>}{pager(services.length, 4, "servicios")}</section>}

    {step === "staff" && <section className="pb-panel">{heading("¿Con quién?", service?.name)}<div className="pb-cards">
      <button className="pb-card pb-any" onClick={() => { setDate(null); setSelectedStaff(null); move("date"); }}><span><strong>Sin preferencia</strong><small>Ver horarios de todo el equipo</small></span><Sparkles size={19} aria-hidden="true" /></button>
      {shown(staff, 4).map((item) => <button className="pb-card" key={item.id} onClick={() => { setDate(null); setSelectedStaff(item); move("date"); }}><span className="pb-avatar" aria-hidden="true">{item.name.slice(0, 1)}</span><strong>{item.name}</strong><UserRound size={18} aria-hidden="true" /></button>)}
    </div>{pager(staff.length, 4, "profesionales")}</section>}

    {step === "date" && <section className="pb-panel">{heading("Elige un día", selectedStaff?.name ?? "Todo el equipo")}<div className="pb-dates">{shown(dates, 7).map((item) => <button key={item} aria-label={formatDate(item, timezone)} className={date === item ? "is-selected" : ""} onClick={() => { if (date !== item) { setSlots([]); setSlot(null); setBusy(true); } setDate(item); move("time"); }}><small>{formatDate(item, timezone, true).split(" ")[0]}</small><strong>{new Date(`${item}T12:00:00Z`).getUTCDate()}</strong><small>{new Intl.DateTimeFormat("es-ES", { timeZone: timezone, month: "short" }).format(new Date(`${item}T12:00:00Z`))}</small></button>)}</div>{pager(dates.length, 7, "días")}</section>}

    {step === "time" && <section className="pb-panel">{heading("Elige una hora", formatDate(date!, timezone))}
      {busy ? <Loading /> : availabilityError ? <div className="pb-empty"><p role="alert">{availabilityError}</p><button className="pb-link" onClick={() => setAvailabilityAttempt((attempt) => attempt + 1)}>Reintentar</button></div> : slots.length ? <><div className="pb-times">{shown(slots, 8).map((item) => <button key={`${item.starts_at}-${item.staff_id}`} onClick={() => { setSlot(item); setError(null); move("details"); }}><Clock3 size={15} aria-hidden="true" /><strong>{item.label}</strong>{!selectedStaff && <small>{item.staff_display_name}</small>}</button>)}</div>{pager(slots.length, 8, "horas")}</> : <div className="pb-empty"><p>No quedan horarios para ese día.</p><button className="pb-link" onClick={back}>Elegir otro día</button></div>}
    </section>}

    {step === "details" && <form className="pb-panel" onSubmit={(event) => { event.preventDefault(); if (name.trim() && phone.trim() && privacy) move("summary"); }}>{heading("Tus datos", demo ? "Usa datos inventados para esta prueba." : undefined)}<label>Nombre<input required value={name} autoComplete={demo ? "off" : "name"} onChange={(event) => setName(event.target.value)} placeholder="Tu nombre" /></label><label>Teléfono<input required type="tel" value={phone} autoComplete={demo ? "off" : "tel"} onChange={(event) => setPhone(event.target.value)} placeholder="600 000 000" /></label><label className="pb-checkbox"><input type="checkbox" required checked={privacy} onChange={(event) => setPrivacy(event.target.checked)} />{demo ? "Acepto simular esta reserva." : "Acepto la política de privacidad para gestionar esta reserva."}</label>{!demo && <label className="pb-checkbox"><input type="checkbox" checked={marketing} onChange={(event) => setMarketing(event.target.checked)} />Quiero recibir novedades y promociones.</label>}<button className="pb-primary" type="submit" disabled={!name.trim() || !phone.trim() || !privacy}>Ver resumen</button></form>}
    {step === "summary" && <section className="pb-panel">{heading("Revisa tu cita")}<div className="pb-summary"><p><span>Servicio</span><strong>{service?.name}</strong></p><p><span>Profesional</span><strong>{slot?.staff_display_name}</strong></p><p><span>Día y hora</span><strong>{formatDate(date!, timezone)} · {slot?.label}</strong></p><p><span>Precio</span><strong>{service && money(service.price, service.currency)}</strong></p></div>{!demo && <div id="aura-booking-verification" className="pb-verification"/>}<button className="pb-primary" disabled={busy} onClick={finish}>{busy ? "Confirmando…" : unresolved ? "Comprobar esta cita" : demo ? "Confirmar cita de prueba" : "Confirmar cita"}</button><small className="pb-secure"><LockKeyhole size={14} /> Volvemos a comprobar la hora al confirmar.</small></section>}
  </PublicShell>;
}

function PublicShell({ children, accent, business, demo, profile, step }: { children: React.ReactNode; accent: string; business?: PublicBusiness; demo?: boolean; profile?:PremiumProfileId; step?: Step }) {
 return <main className="public-booking pb-premium pb-guided" data-step={step} style={{ "--pb-accent": accent } as React.CSSProperties}><section className="pb-shell"><PremiumBrand business={business} demo={demo} profile={profile}/>{children}<footer className="pb-brand-footer">Aura <span>by CostaBots</span></footer></section></main>;
}
function Back({ onClick }: { onClick: () => void }) { return <button type="button" className="pb-back" onClick={onClick}><ChevronLeft size={17} aria-hidden="true" /> Atrás</button>; }
function Loading() { return <div className="pb-empty" role="status"><span className="pb-spinner" /><p>Buscando horarios…</p></div>; }
