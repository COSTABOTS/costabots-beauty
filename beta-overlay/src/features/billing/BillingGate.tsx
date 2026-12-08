import { useCallback, useEffect, useRef, useState, type PropsWithChildren } from 'react';
import { useBeautyBusiness } from '../beauty/context/BeautyBusinessProvider';
import { AuthLoading } from '../auth/components/AuthShell';
import { createCheckout, loadBillingAccess, openCustomerPortal } from './billingService';
import { BillingStatusPage } from './BillingStatusPage';
import type { BillingAccess } from './types';
import './billing.css';

type Snapshot = { businessId: string; access?: BillingAccess; error?: string };

export function BillingGate({ children }: PropsWithChildren) {
  const { business: { id: businessId } } = useBeautyBusiness();
  const [snapshot, setSnapshot] = useState<Snapshot | null>(null);
  const [redirectError, setRedirectError] = useState('');
  const [busy, setBusy] = useState(false);
  const busyRef = useRef(false);
  const generation = useRef(0);
  const successfulReturn = useRef(window.location.pathname === '/billing/return' && new URLSearchParams(window.location.search).get('checkout') === 'success');
  const current = snapshot?.businessId === businessId ? snapshot : null;
  const refresh = useCallback(async () => {
    const id = ++generation.current;
    try {
      const access = await loadBillingAccess(businessId);
      if (id === generation.current) setSnapshot({ businessId, access });
    } catch (caught) {
      if (id === generation.current) setSnapshot({ businessId, error: caught instanceof Error ? caught.message : 'No hemos podido comprobar el pago.' });
    }
  }, [businessId]);

  useEffect(() => {
    setRedirectError('');
    void refresh();
    const onFocus = () => { void refresh(); };
    window.addEventListener('focus', onFocus);
    // Refresh a mounted panel after impagos/cancelaciones; the DB remains the booking authority.
    const interval = window.setInterval(onFocus, 60_000);
    return () => {
      generation.current++;
      window.removeEventListener('focus', onFocus);
      window.clearInterval(interval);
    };
  }, [refresh]);

  useEffect(() => {
    if (window.location.pathname === '/billing/return') {
      const url = new URL(window.location.href);
      url.searchParams.delete('session_id'); // Never use the browser return as payment proof.
      url.searchParams.delete('checkout');
      window.history.replaceState(window.history.state, '', '/' + url.search + url.hash);
    }
    if (!successfulReturn.current) return;
    let attempts = 0;
    const interval = window.setInterval(() => {
      void refresh();
      if (++attempts >= 8) { successfulReturn.current = false; window.clearInterval(interval); }
    }, 3_000);
    return () => window.clearInterval(interval);
  }, [refresh]);

  if (!current) return <AuthLoading label="Comprobando la suscripción…" />;
  if (current.error || !current.access) {
    return <main className="billing-shell"><section className="billing-card"><h1>No podemos comprobar el pago</h1><p>{current.error}</p><button className="auth-primary-button" onClick={() => void refresh()} type="button">Volver a intentar</button></section></main>;
  }
  const access = current.access;
  const redirect = async (action: () => Promise<string>) => {
    if (busyRef.current) return;
    busyRef.current = true;
    setBusy(true);
    setRedirectError('');
    try {
      window.location.assign(await action());
    } catch (caught) {
      setRedirectError(caught instanceof Error ? caught.message : 'No hemos podido continuar.');
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  };
  if (!access.subjectEnrolled && access.allowed && access.state === 'not_enrolled') return <>{children}</>;
  const message = redirectError ? <aside className="billing-banner billing-banner--warning" role="alert">{redirectError}</aside> : null;
  if (access.subjectEnrolled && access.allowed && (access.state === 'active' || access.state === 'grace')) {
    return <>{message}<BillingBanner access={access} busy={busy} onPortal={() => void redirect(() => openCustomerPortal(businessId))} />{children}</>;
  }
  return <>{message}<BillingStatusPage access={access} busy={busy} onCheckout={() => void redirect(() => createCheckout(businessId))} onPortal={() => void redirect(() => openCustomerPortal(businessId))} onRefresh={() => void refresh()} /></>;
}

function BillingBanner({ access, busy, onPortal }: { access: BillingAccess; busy: boolean; onPortal: () => void }) {
  if (!access.canManageBilling && access.state !== 'grace') return null;
  return <aside className={`billing-banner ${access.state === 'grace' ? 'billing-banner--warning' : ''}`} role={access.state === 'grace' ? 'status' : undefined}>
    <span>{access.state === 'grace' ? 'Tu pago necesita atención. Conservas el acceso temporalmente.' : 'Suscripción TEST activa.'}</span>
    {access.canManageBilling && <button className="auth-link-button" disabled={busy} onClick={onPortal} type="button">Gestionar suscripción</button>}
  </aside>;
}
