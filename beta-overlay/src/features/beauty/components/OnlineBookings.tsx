import { Copy, ExternalLink, Link2, QrCode, RefreshCw, ShieldCheck } from 'lucide-react';
import QRCode from 'qrcode';
import { useEffect, useMemo, useState } from 'react';
import { beautyEnvironment } from '../../../config/environment';
import { type PublicBookingBranding, type PublicBookingLink, publicBookingLinks } from '../data/publicBookingLinks';
import { AuraFreeBeta } from './AuraFreeBeta';
import { FeatureStateBadge, PageHeader } from './ui';

type Props = { businessId: string; businessName: string; canManage: boolean; mode: 'mock' | 'supabase'; onBack: () => void };
const demoToken = 'demo-public-booking-token-aaaaaaaaaaaaaaaaaaaa';
const blankBranding: PublicBookingBranding = { bookingTitle: 'Reserva tu momento', description: '', accentColor: '#2F6F68', logoUrl: '' };

function publicUrl(token: string | null, slug: string | null) {
  const origin = beautyEnvironment.publicBookingOrigin || (import.meta.env.DEV ? window.location.origin : '');
  if (origin && slug && slug.length <= 56 && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) return `${origin.replace(/\/$/, '')}/reservar/${slug}`;
  return token && origin ? `${origin.replace(/\/$/, '')}/book/${token}` : null;
}
function download(filename: string, content: BlobPart, type: string) {
  const href = URL.createObjectURL(new Blob([content], { type })); const anchor = document.createElement('a'); anchor.href = href; anchor.download = filename; anchor.click(); URL.revokeObjectURL(href);
}

export function OnlineBookingsPage({ businessId, businessName, canManage, mode, onBack }: Props) {
  const [link, setLink] = useState<PublicBookingLink | null>(null);
  const [visibleToken, setVisibleToken] = useState<string | null>(null);
  const [slug, setSlug] = useState<string | null>(null);
  const [recoverable, setRecoverable] = useState(false);
  const [branding, setBranding] = useState<PublicBookingBranding>(blankBranding);
  const [loading, setLoading] = useState(mode === 'supabase'); const [saving, setSaving] = useState(false); const [error, setError] = useState(''); const [qr, setQr] = useState(''); const [copyStatus, setCopyStatus] = useState('');
  const url = useMemo(() => publicUrl(visibleToken, slug), [visibleToken, slug]);
  const enabled = mode === 'mock' || Boolean(beautyEnvironment.publicBookingOrigin);

  useEffect(() => {
    if (mode !== 'supabase') return;
    let active = true;
    void publicBookingLinks.status(businessId).then((result) => { if (!active) return; setLink(result.link); setVisibleToken(result.token ?? null); setSlug(result.slug ?? null); setRecoverable(result.recoverable === true); setBranding({ ...blankBranding, ...(result.link?.public_config ?? {}) }); }).catch((reason) => active && setError(reason instanceof Error ? reason.message : 'No hemos podido cargar el enlace.')).finally(() => active && setLoading(false));
    return () => { active = false; };
  }, [businessId, mode]);
  useEffect(() => { if (!url) { setQr(''); return; } void QRCode.toDataURL(url, { errorCorrectionLevel: 'M', margin: 4, width: 320, color: { dark: '#173230', light: '#FFFFFF' } }).then(setQr).catch(() => setError('No hemos podido generar el código QR.')); }, [url]);

  async function generate() {
    if (!canManage || !enabled || saving || loading) return;
    if (link?.active && !window.confirm('El enlace y QR actuales dejarán de funcionar. ¿Quieres regenerarlos?')) return;
    setSaving(true); setError('');
    try {
      if (mode === 'mock') { setLink({ id: 'demo-link', active: true, created_at: new Date().toISOString(), revoked_at: null, public_config: branding }); setVisibleToken(demoToken); }
      else { const result = await publicBookingLinks.generate(businessId, branding, Boolean(link?.active)); setLink(result.link); setVisibleToken(result.token ?? null); setSlug(result.slug ?? null); setRecoverable(result.recoverable === true); }
    } catch (reason) { setError(reason instanceof Error ? reason.message : 'No hemos podido generar el enlace.'); } finally { setSaving(false); }
  }
  async function revoke() {
    if (!canManage || !link?.active || saving || !window.confirm('El enlace y su QR dejarán de funcionar inmediatamente. Las citas ya confirmadas no cambiarán. ¿Quieres revocarlo?')) return;
    setSaving(true); setError(''); try { if (mode === 'mock') setLink({ ...link, active: false, revoked_at: new Date().toISOString() }); else setLink((await publicBookingLinks.revoke(businessId)).link); setVisibleToken(null); setSlug(null); } catch (reason) { setError(reason instanceof Error ? reason.message : 'No hemos podido revocar el enlace.'); } finally { setSaving(false); }
  }
  async function saveBranding() {
    if (!canManage || !link?.active || mode === 'mock' || saving) return;
    setSaving(true); setError(''); try { setLink((await publicBookingLinks.updateConfig(businessId, branding)).link); } catch (reason) { setError(reason instanceof Error ? reason.message : 'No hemos podido guardar el branding.'); } finally { setSaving(false); }
  }
  async function copy() {
    if (!url) return;
    try {
      await navigator.clipboard.writeText(url);
      setCopyStatus('Enlace copiado.');
    } catch {
      setCopyStatus('No se pudo copiar. Mantén pulsado el enlace para copiarlo.');
    }
  }
  async function downloadQr(kind: 'png' | 'svg') { if (!url) return; if (kind === 'png') return download(`aura-reservas-${businessName}.png`, await QRCode.toDataURL(url, { errorCorrectionLevel: 'M', margin: 4, width: 1200 }), 'image/png'); download(`aura-reservas-${businessName}.svg`, await QRCode.toString(url, { type: 'svg', errorCorrectionLevel: 'M', margin: 4 }), 'image/svg+xml'); }

  return <div className="beauty-page online-bookings-page">
    <PageHeader eyebrow="Reservas online" title="Tu enlace de reservas" action={<button aria-label="Volver" className="icon-button-soft" onClick={onBack} type="button">←</button>} />
    {mode === 'supabase' && canManage && <AuraFreeBeta key={businessId} businessId={businessId} revision={link?.id ?? null} />}
    {!enabled && <div className="online-bookings-notice"><ShieldCheck size={20} /><span><strong>Reservas online no activadas</strong><small>Este entorno todavía no tiene configurado el origen público de AURA Booking.</small></span></div>}
    {error && <p className="form-error" role="alert">{error}</p>}
    {loading ? <div className="empty-state"><span className="beauty-data-spinner" /><p>Cargando tu enlace…</p></div> : <>
      <section className="online-bookings-hero"><span><QrCode size={28} /></span><div>{mode === 'mock' ? <FeatureStateBadge state="demo" /> : <small className={link?.active ? 'online-bookings-status is-active' : 'online-bookings-status'}>{link?.active ? 'ENLACE ACTIVO' : 'SIN ENLACE ACTIVO'}</small>}<h2>{link?.active ? 'Tu enlace está activo' : 'Empieza a recibir reservas online'}</h2><p>{link?.active ? 'Compártelo en Instagram, Google o donde tus clientes te encuentren.' : 'Crea un enlace y QR únicos para que tus clientes reserven desde la web.'}</p></div></section>
      {!link?.active && <div className="online-bookings-actions online-bookings-actions--publish"><button className="primary-detail-action" disabled={!canManage || !enabled || saving} onClick={() => void generate()} type="button">{saving ? 'Publicando…' : 'Publicar mi enlace'}</button></div>}
      <details className="online-bookings-card"><summary>Personalizar mi página (opcional)</summary><p>Puedes hacerlo ahora o volver más tarde.</p><label>Título<input value={branding.bookingTitle ?? ''} onChange={(event) => setBranding({ ...branding, bookingTitle: event.target.value })} disabled={!canManage} /></label><label>Descripción<input value={branding.description ?? ''} onChange={(event) => setBranding({ ...branding, description: event.target.value })} disabled={!canManage} /></label><label>Logo (URL opcional)<input inputMode="url" placeholder="https://…" value={branding.logoUrl ?? ''} onChange={(event) => setBranding({ ...branding, logoUrl: event.target.value })} disabled={!canManage} /></label><label>Color principal<input aria-label="Color principal" type="color" value={branding.accentColor || '#2F6F68'} onChange={(event) => setBranding({ ...branding, accentColor: event.target.value })} disabled={!canManage} /></label>{link?.active && mode === 'supabase' && <button className="secondary-button" disabled={!canManage || saving} onClick={() => void saveBranding()} type="button">Guardar cambios</button>}</details>
      {url ? <section className="online-bookings-share"><div className="online-bookings-qr">{qr && <img alt={`Código QR de ${businessName}`} src={qr} />}</div><div><h3>Enlace listo para compartir</h3><code className="aura-share-url">{url}</code><p>{recoverable ? "Puedes volver a copiar este mismo enlace o descargar su QR desde este panel." : "Guárdalo ahora: este enlace de formato anterior solo se muestra al generarlo."}</p><div className="online-bookings-actions"><button className="primary-detail-action" onClick={() => void copy()} type="button"><Copy size={17} />Copiar enlace</button><button onClick={() => window.open(url, '_blank', 'noopener,noreferrer')} type="button"><ExternalLink size={17} />Ver página de reservas</button><button onClick={() => void downloadQr('png')} type="button">Descargar QR</button><button onClick={() => void downloadQr('svg')} type="button">QR vectorial</button></div><p role="status">{copyStatus}</p></div></section> : link?.active ? <section className="online-bookings-lost"><Link2 size={21} /><span><strong>Enlace activo</strong><small>Por seguridad el enlace sólo se muestra al generarlo. Regénéralo si necesitas copiarlo o descargar su QR otra vez.</small></span></section> : null}
      {link?.active && canManage && <details className="online-bookings-card"><summary>Administrar enlace</summary><div className="online-bookings-actions"><button disabled={!enabled || saving} onClick={() => void generate()} type="button"><RefreshCw size={17} />Regenerar enlace y QR</button><button className="danger-action" disabled={saving} onClick={() => void revoke()} type="button">Revocar enlace</button></div></details>}
    </>}
  </div>;
}
