import {
  ArrowLeft,
  BriefcaseBusiness,
  Check,
  Clock3,
  Scissors,
  UserRound,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { resetMockBeautyDemo } from '../data/mockBeautyRepository';
import type { BusinessProfileInput, RepositoryBusiness } from '../data/types';
import { FeatureStateBadge, PageHeader } from './ui';
import { WhatsAppSettings } from './WhatsAppIntegration';

export type SetupProgress = {
  business: boolean;
  staff: boolean;
  services: boolean;
  assignment: boolean;
  schedule: boolean;
  complete: boolean;
  completedCount: number;
};

const timezones = [
  'Europe/Madrid',
  'Atlantic/Canary',
  'Europe/Lisbon',
  'Europe/London',
  'Europe/Paris',
  'America/New_York',
  'America/Mexico_City',
  'America/Bogota',
  'America/Argentina/Buenos_Aires',
];

function validate(value: BusinessProfileInput) {
  if (!value.name.trim()) return 'El nombre comercial es obligatorio.';
  try {
    new Intl.DateTimeFormat('es-ES', { timeZone: value.timezone }).format();
  } catch {
    return 'Selecciona una zona horaria válida.';
  }
  if (!/^[A-Z]{3}$/.test(value.currency)) return 'La moneda debe ser un código ISO de tres letras.';
  if (value.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.email)) return 'Introduce un email válido.';
  if (value.phone && !/^[+()\d\s.-]{6,30}$/.test(value.phone)) return 'Introduce un teléfono válido.';
  return '';
}

export function BusinessProfileForm({
  business,
  canManage,
  onSave,
}: {
  business: RepositoryBusiness;
  canManage: boolean;
  onSave: (value: BusinessProfileInput) => Promise<string>;
}) {
  const initial = useMemo<BusinessProfileInput>(() => ({
    name: business.name,
    phone: business.phone,
    email: business.email,
    address: business.address,
    timezone: business.timezone,
    currency: business.currency,
  }), [business]);
  const [value, setValue] = useState(initial);
  const [error, setError] = useState('');
  const [saved, setSaved] = useState(false);
  const [saving, setSaving] = useState(false);
  useEffect(() => setValue(initial), [initial]);
  const set = <K extends keyof BusinessProfileInput>(key: K, next: BusinessProfileInput[K]) => {
    setSaved(false);
    setValue((current) => ({ ...current, [key]: next }));
  };
  return (
    <form
      className="beauty-command-form business-profile-form"
      onSubmit={(event) => {
        event.preventDefault();
        const message = validate(value);
        setError(message);
        if (message) return;
        setSaving(true);
        void onSave({ ...value, name: value.name.trim(), currency: value.currency.toUpperCase() })
          .then(() => setSaved(true))
          .catch((cause) => setError(cause instanceof Error ? cause.message : 'No hemos podido guardar el negocio.'))
          .finally(() => setSaving(false));
      }}
    >
      <label><span>Nombre comercial *</span><input disabled={!canManage} maxLength={160} onChange={(event) => set('name', event.target.value)} required value={value.name} /></label>
      <div className="form-columns">
        <label><span>Teléfono</span><input disabled={!canManage} inputMode="tel" onChange={(event) => set('phone', event.target.value)} value={value.phone} /></label>
        <label><span>Email</span><input disabled={!canManage} onChange={(event) => set('email', event.target.value)} type="email" value={value.email} /></label>
      </div>
      <label><span>Dirección (opcional)</span><input disabled={!canManage} maxLength={300} onChange={(event) => set('address', event.target.value)} value={value.address} /></label>
      <div className="form-columns">
        <label><span>Zona horaria *</span><select disabled={!canManage} onChange={(event) => set('timezone', event.target.value)} value={value.timezone}>{timezones.map((timezone) => <option key={timezone}>{timezone}</option>)}</select></label>
        <label><span>Moneda *</span><input disabled={!canManage} maxLength={3} onChange={(event) => set('currency', event.target.value.toUpperCase())} value={value.currency} /></label>
      </div>
      {!canManage && <p className="form-help">Tu rol permite consultar estos datos, pero solo owner y admin pueden modificarlos.</p>}
      {error && <p className="form-error" role="alert">{error}</p>}
      {saved && <p className="form-success"><Check size={16} />Datos guardados</p>}
      <button className="form-submit" disabled={!canManage || saving} type="submit">{saving ? 'Guardando…' : 'Guardar datos del negocio'}</button>
    </form>
  );
}

export function ConfigurationPage({
  businessId,
  business,
  canManage,
  mode,
  onBack,
  onOpenOnboarding,
  onSave,
  progress,
  whatsappEnabled,
  guidedOnly = false,
}: {
  businessId: string;
  business: RepositoryBusiness;
  canManage: boolean;
  mode: 'mock' | 'supabase';
  onBack: () => void;
  onOpenOnboarding: () => void;
  onSave: (value: BusinessProfileInput) => Promise<string>;
  progress: SetupProgress;
  whatsappEnabled: boolean;
  guidedOnly?: boolean;
}) {
  return <div className="beauty-page configuration-page">
    <PageHeader eyebrow="Preferencias esenciales" title="Configuración" action={<div className="heading-actions">{mode === 'mock' && <FeatureStateBadge state="demo" />}<button aria-label="Volver" className="icon-button-soft" onClick={onBack} type="button"><ArrowLeft /></button></div>} />
    <section className="setup-status-card">
      <span><strong>{progress.complete ? 'Agenda preparada' : 'Configuración pendiente'}</strong><small>{progress.complete ? 'WhatsApp se gestiona por separado en esta pantalla' : `${progress.completedCount} de 5 requisitos completados`}</small></span>
      <button onClick={onOpenOnboarding} type="button">{progress.complete ? 'Revisar onboarding' : 'Continuar onboarding'}</button>
    </section>
    <section className="configuration-section"><h2>Datos del negocio</h2><p>Información visible y valores usados por la agenda.</p><BusinessProfileForm business={business} canManage={canManage} onSave={onSave} /></section>
    {!guidedOnly && mode === 'supabase' && <WhatsAppSettings businessId={businessId} businessPhone={business.phone} canManage={canManage} enabled={whatsappEnabled} />}
    {mode === 'mock' && <section className="configuration-section configuration-section--reset"><h2>Demostración</h2><p>Restaura NØR Barber Club y elimina únicamente los cambios guardados en este navegador.</p><button className="danger-inline" onClick={() => { if (window.confirm('¿Restablecer la demo y descartar los cambios guardados en este navegador?')) resetMockBeautyDemo(); }} type="button">Restablecer demo</button></section>}
  </div>;
}

export function OnboardingPage({
  business,
  canManage,
  mode,
  onBack,
  onOpenBookings,
  onOpenSchedules,
  onOpenServices,
  onOpenServiceTemplates,
  onOpenStaff,
  onSaveBusiness,
  progress,
}: {
  business: RepositoryBusiness;
  canManage: boolean;
  mode: 'mock' | 'supabase';
  onBack: () => void;
  onOpenBookings?: () => void;
  onOpenSchedules: () => void;
  onOpenServices: () => void;
  onOpenServiceTemplates: () => void;
  onOpenStaff: () => void;
  onSaveBusiness: (value: BusinessProfileInput) => Promise<string>;
  progress: SetupProgress;
}) {
  const task = !progress.business
    ? { step: 1, title: 'Revisa los datos del negocio', copy: 'Comprueba que el nombre y la zona horaria son correctos.', icon: BriefcaseBusiness }
    : !progress.staff
    ? { step: 1, title: '¿Quién atenderá las citas?', copy: 'Si trabajas por tu cuenta, añádete tú. Puedes sumar al resto del equipo más tarde.', icon: UserRound, label: 'Añadir profesional', action: onOpenStaff }
    : !progress.services || !progress.assignment
    ? { step: 1, title: progress.services ? 'Asigna tu primer servicio' : 'Añade tu primer servicio', copy: progress.services ? 'Elige quién ofrece ese servicio. Así Aura podrá mostrar sus horas libres.' : 'Con uno basta para empezar. Indica el precio y cuánto dura.', icon: Scissors, label: progress.services ? 'Elegir quién lo ofrece' : 'Añadir servicio', action: progress.services ? onOpenStaff : onOpenServices }
    : !progress.schedule
    ? { step: 2, title: '¿Cuándo pueden reservar?', copy: 'Añade un horario para la persona que ofrece ese servicio.', icon: Clock3, label: 'Poner horario', action: onOpenSchedules }
    : { step: 3, title: 'Tu agenda ya está preparada', copy: 'Publica tu enlace para que tus clientes puedan elegir una cita.', icon: BriefcaseBusiness, label: 'Ir a publicar mi enlace', action: onOpenBookings };
  const CurrentIcon = task.icon;
  return <div className="beauty-page onboarding-page aura-guided-setup">
    <PageHeader eyebrow="Puesta en marcha" title="Prepara tus reservas" action={mode === 'mock' ? <FeatureStateBadge state="demo" /> : undefined} />
    <p className="onboarding-step-label">Paso {task.step} de 3</p>
    <div className="onboarding-progress" role="progressbar" aria-label="Puesta en marcha" aria-valuemin={0} aria-valuemax={3} aria-valuenow={task.step}><span style={{ width: `${task.step / 3 * 100}%` }} /></div>
    <section className="onboarding-card">
      <span className="onboarding-card__icon"><CurrentIcon aria-hidden="true" /></span>
      <div><h2>{task.title}</h2><p>{task.copy}</p></div>
    </section>
    {!progress.business ? <BusinessProfileForm business={business} canManage={canManage} onSave={onSaveBusiness} /> : <div className="onboarding-action">
      <button disabled={!canManage || !task.action} onClick={task.action} type="button">{task.label}</button>
      {progress.staff && !progress.services && <button className="secondary-action" disabled={!canManage} onClick={onOpenServiceTemplates} type="button">Empezar con una plantilla</button>}
    </div>}
    <button className="onboarding-later" onClick={onBack} type="button">Continuar más tarde</button>
  </div>;
}
