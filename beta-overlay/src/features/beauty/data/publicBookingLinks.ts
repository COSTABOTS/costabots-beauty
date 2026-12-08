import { supabase } from '../../../lib/supabaseClient';

export type PublicBookingBranding = { bookingTitle?: string; description?: string; logoUrl?: string; accentColor?: string };
export type PublicBookingLink = { id: string; active: boolean; created_at: string; revoked_at: string | null; public_config: PublicBookingBranding };
type Action = 'status' | 'generate' | 'revoke' | 'update_config';

async function call(action: Action, businessId: string, publicConfig?: PublicBookingBranding, rotate?: boolean) {
  const { data, error } = await supabase.functions.invoke('beauty-public-booking-manager', { body: { action, businessId, publicConfig, rotate } });
  const errorResponse = (error as { context?: unknown } | null)?.context;
  const errorBody = errorResponse instanceof Response ? await errorResponse.json().catch(() => null) as {error?:string} | null : null;
  const code = errorBody?.error ?? data?.error;
  if (code) {
    if (code === 'PUBLIC_BOOKING_SETUP_INCOMPLETE') throw new Error('Activa un servicio para reservas online, asígnalo a un profesional y dale un turno que cubra su duración.');
    if (code === 'PUBLIC_BOOKING_BETA_ENDED') throw new Error('Tu beta ha terminado. Tus citas confirmadas siguen en la agenda.');
    if (code === 'BOOKING_SUBSCRIPTION_REQUIRED') throw new Error('Activa tu suscripción para abrir las reservas online.');
    if (code === 'INSUFFICIENT_BUSINESS_PERMISSION') throw new Error('No tienes permisos para gestionar el enlace.');
    if (code === 'PUBLIC_LINK_NOT_FOUND') throw new Error('No hay un enlace activo para este negocio.');
    throw new Error('La API de reservas online todavía no está disponible.');
  }
  if (error || !data) throw new Error('No hemos podido gestionar las reservas online.');
  return data as { link: PublicBookingLink | null; token?: string | null; slug?: string | null; recoverable?: boolean };
}

export const publicBookingLinks = {
  status: (businessId: string) => call('status', businessId),
  generate: (businessId: string, publicConfig: PublicBookingBranding, rotate = false) => call('generate', businessId, publicConfig, rotate),
  revoke: (businessId: string) => call('revoke', businessId),
  updateConfig: (businessId: string, publicConfig: PublicBookingBranding) => call('update_config', businessId, publicConfig),
};
