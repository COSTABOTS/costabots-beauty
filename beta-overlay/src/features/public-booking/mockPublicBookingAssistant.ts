import { createMockPublicBooking, type PublicBookingDemoBrand } from './mockPublicBooking.ts';
import type { AssistantMessage, AssistantReply, AssistantSelection, AssistantSession, PublicBookingAssistantAdapter } from './assistantTypes.ts';
import type { PublicSlot } from './types.ts';

function id(prefix: string) { return `${prefix}-${crypto.randomUUID()}`; }
function message(role: AssistantMessage['role'], text: string): AssistantMessage { return { id: id(role), role, text, createdAt: new Date().toISOString() }; }
function normalize(value: string) { return value.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase(); }

/** Local-only deterministic stand-in. It intentionally never calls Gemini or Supabase. */
export function createMockPublicBookingAssistant(brand?: PublicBookingDemoBrand): PublicBookingAssistantAdapter {
  const booking = createMockPublicBooking({brand});
  const records = new Map<string, AssistantSession>();
  const slots = new Map<string, PublicSlot[]>();
  return {
    business: (token) => booking.business(token),
    async start() {
      const greeting = message('assistant', 'Hola, soy AURA. ¿Qué servicio te gustaría reservar?');
      const session: AssistantSession = { id: id('assistant-demo'), secret: id('secret'), expiresAt: new Date(Date.now() + 20 * 60_000).toISOString(), messages: [greeting], selection: {} };
      records.set(session.id, session);
      return session;
    },
    async message(input) {
      const current = records.get(input.session.id);
      if (!current || current.secret !== input.session.secret) throw Object.assign(new Error('Sesión caducada'), { code: 'ASSISTANT_SESSION_EXPIRED' });
      const text = normalize(input.text);
      const selection: AssistantSelection = { ...current.selection };
      const customer = message('customer', input.text);
      let replyText = '¿Qué servicio te gustaría reservar?';
      let prompt: AssistantReply['prompt'] = 'service';
      let suggestions: PublicSlot[] | undefined;
      const services = await booking.services(input.token);
      const selectedService = [...services].sort((a,b)=>b.name.length-a.name.length).find(service=>text.includes(normalize(service.name))) ?? services.find(service => (text.includes('cort') && service.id === 'demo-corte') || (text.includes('color') && service.id === 'demo-color') || (text.includes('manicura')&&service.id==='demo-manicura'));
      if (selectedService) selection.service = selectedService;
      if (selection.service && !selection.staff) {
        const professionals = await booking.staff(input.token, selection.service.id);
        const selectedStaff = professionals.find((staff) => text.includes(normalize(staff.name)));
        if (selectedStaff) selection.staff = selectedStaff;
        if (!selection.staff) { replyText = `${selection.service.name}. ¿Con quién te gustaría reservar?`; prompt = 'staff'; }
      }
      if (selection.service && selection.staff) {
        const date = /manana|mañana/.test(text) ? new Date(Date.now() + 86_400_000).toISOString().slice(0, 10) : /\b20\d\d-\d\d-\d\d\b/.exec(input.text)?.[0];
        if (date) selection.date = date;
        if (!selection.date) { replyText = `Perfecto, con ${selection.staff.name}. ¿Qué día te vendría bien?`; prompt = 'date'; }
      }
      if (selection.service && selection.staff && selection.date) {
        const available = await booking.availability(input.token, selection.service.id, selection.date, selection.staff.id);
        slots.set(current.id, available);
        const hour = /\b(\d{1,2})[:.,](\d{2})\b/.exec(input.text);
        const label = hour ? `${hour[1].padStart(2, '0')}:${hour[2]}` : null;
        const chosen = label ? available.find((slot) => slot.label === label) : undefined;
        if (chosen) selection.slot = chosen;
        if (!selection.slot) { replyText = `¿A qué hora te vendría bien?${available.length ? ` Tengo ${available.slice(0, 3).map((slot) => slot.label).join(', ')}.` : ' Ese día no quedan huecos.'}`; prompt = 'time'; suggestions = available.slice(0, 3); }
      }
      if (selection.slot) { replyText = `Perfecto. Tengo las ${selection.slot.label} con ${selection.slot.staff_display_name}. ¿Quieres confirmar la cita?`; prompt = 'confirmation'; }
      const reply = message('assistant', replyText);
      const session = { ...current, selection, messages: [...current.messages, customer, reply] };
      records.set(session.id, session);
      return { session, reply, selection, prompt, suggestions };
    },
    async confirm(input) {
      const current = records.get(input.session.id);
      const selection = current?.selection;
      if (!current || !selection?.service || !selection.slot) throw Object.assign(new Error('Faltan datos'), { code: 'ASSISTANT_SELECTION_INCOMPLETE' });
      const publicSession = await booking.startSession(input.token);
      const prepared = await booking.prepare({ token: input.token, session: publicSession, serviceId: selection.service.id, staffId: selection.slot.staff_id, startsAt: selection.slot.starts_at, customerName: input.customerName, customerPhone: input.customerPhone, privacyAccepted: input.privacyAccepted, marketingConsent: input.marketingConsent });
      return booking.confirm({ token: input.token, session: { ...publicSession, version: prepared.version }, idempotencyKey: input.idempotencyKey });
    },
  };
}
