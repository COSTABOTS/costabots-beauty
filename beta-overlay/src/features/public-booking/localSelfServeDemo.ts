import { createMockPublicBooking } from "./mockPublicBooking.ts";
import { CONFIG_KEY, normalizeStudio, themes, type DemoStudio } from "./aura-demo-config.mjs";
import type { PublicBookingAdapter } from "./types";

export const SELF_SERVE_PROFILE = CONFIG_KEY;
export const SELF_SERVE_APPOINTMENTS = "aura.selfserve.appointments.v1";
export type StorageForDemo = Pick<Storage, "getItem" | "setItem">;
type DemoAppointment = {
  id: string; businessName: string; businessCreatedAt: string; date: string; time: string;
  serviceName: string; durationMinutes: number; staffName: string; staffId?:string; customerName: string;
  status: string; source: "web"; createdAt: string; requestId: string; startsAt: string;
};

function read(storage: Pick<Storage, "getItem">, key: string): unknown {
  try { return JSON.parse(storage.getItem(key) ?? "null"); } catch { return null; }
}

export function readDemoStudio(storage: Pick<Storage, "getItem">): DemoStudio | null {
  return normalizeStudio(read(storage, SELF_SERVE_PROFILE));
}

function readAppointments(storage: StorageForDemo): DemoAppointment[] {
  const list = read(storage, SELF_SERVE_APPOINTMENTS);
  return Array.isArray(list) ? list.filter((x) => x && typeof x === "object" && typeof x.id === "string") : [];
}
const cancelled = (status: string) => status === "cancelled" || status === "cancelada" || status === "canceled" || status === "no_show";
function dayInMadrid(instant: string) {
  const parts = new Intl.DateTimeFormat("en", {timeZone:"Europe/Madrid",year:"numeric",month:"2-digit",day:"2-digit"}).formatToParts(new Date(instant));
  const part = (name:string) => parts.find((p) => p.type === name)?.value;
  return `${part("year")}-${part("month")}-${part("day")}`;
}
function timeInMadrid(instant:string) {
  return new Intl.DateTimeFormat("es-ES", {timeZone:"Europe/Madrid",hour:"2-digit",minute:"2-digit",hourCycle:"h23"}).format(new Date(instant));
}


export function createLocalSelfServeAdapter(storage: StorageForDemo, studio: DemoStudio): PublicBookingAdapter {
  const base = createMockPublicBooking({ brand: studio.sector });
  const preparations = new Map<string,{staffId:string; staffName:string; startsAt:string; service:DemoStudio["services"][number]}>();
  const configKey = JSON.stringify([studio.sector, studio.businessName, studio.createdAt]);
  const occupied = (instant: string, staffId: string, staffName: string, duration: number, list = readAppointments(storage)) => {
    type PanelState = {status?:Record<string,string>;manual?:Array<{id:string;date:string;time:string;staffName:string;staffId?:string;status:string;durationMinutes?:number}>};
    const panel = read(storage, "aura.selfserve.panel.v1") as Record<string,PanelState> | null;
    const state = panel?.[studio.createdAt] ?? panel?.[configKey];
    const overrides = state?.status;
    const webOverlap = list.some((item) => item.businessCreatedAt === studio.createdAt && (item.staffId ? item.staffId === staffId : item.staffName === staffName) &&
      !cancelled(overrides?.[`web:${item.id}`] ?? item.status) && typeof item.startsAt === "string" &&
      Date.parse(item.startsAt) < Date.parse(instant) + duration * 60_000 &&
      Date.parse(item.startsAt) + (item.durationMinutes || duration) * 60_000 > Date.parse(instant));
    if (webOverlap) return true;
    const date = dayInMadrid(instant);
    const minute = (value:string) => Number(value.slice(0,2))*60 + Number(value.slice(3,5));
    const start = minute(timeInMadrid(instant));
    return Array.isArray(state?.manual) && state.manual.some((row) => row && row.date === date &&
      (row.staffId ? row.staffId === staffId : row.staffName === staffName) && typeof row.time === "string" &&
      !cancelled(overrides?.[row.id] ?? row.status) &&
      minute(row.time) < start + duration &&
      minute(row.time) + (row.durationMinutes || duration) > start);
  };
  const availableProfile = () => {
    const current = readDemoStudio(storage);
    return current !== null && JSON.stringify(current) === JSON.stringify(studio);
  };
  const adapter: PublicBookingAdapter = {
    ...base,
    async business(token) {
      const initial = await base.business(token);
      return {...initial,name:studio.businessName,config:{...initial.config,accentColor:themes[studio.theme].accent,demoLogo:studio.logoData??""}};
    },
    async services() {
      return studio.services.map(({id,name,durationMinutes,priceCents})=>({id,name,description:null,durationMinutes,price:priceCents/100,currency:"EUR"}));
    },
    async staff(_token, serviceId) {
      return studio.services.some(s=>s.id===serviceId) ? studio.staff : [];
    },
    async availability(token, serviceId, date, staffId) {
      const service=studio.services.find(s=>s.id===serviceId);
      if (!availableProfile() || !service) return [];
      const list=readAppointments(storage), people=studio.staff.filter(s=>!staffId||s.id===staffId);
      if(!people.length)return [];
      const baseline=await base.availability(token,serviceId,date,"demo-ana");
      return baseline.flatMap((slot)=> {
        const member=people.find(p=>!occupied(slot.starts_at,p.id,p.name,service.durationMinutes,list));
        return member?[{...slot,staff_id:member.id,staff_display_name:member.name}]:[];
      });
    },
    async prepare(input) {
      const day = dayInMadrid(input.startsAt), service=studio.services.find(s=>s.id===input.serviceId);
      const slot = (await adapter.availability(input.token,input.serviceId,day,input.staffId)).find((candidate) =>
        candidate.starts_at === input.startsAt && candidate.staff_id === input.staffId);
      if (!slot || !service) return {outcome:"unavailable",version:input.session.version,starts_at:null,service_name:"",staff_display_name:""};
      preparations.set(input.session.sessionId,{staffId:slot.staff_id,staffName:slot.staff_display_name,startsAt:slot.starts_at,service});
      return {outcome:"ready",version:input.session.version+1,starts_at:slot.starts_at,service_name:service.name,staff_display_name:slot.staff_display_name};
    },
    async confirm(input) {
      const confirmed = (item:DemoAppointment) => ({outcome:"confirmed" as const,appointment_id:item.id,
        starts_at:item.startsAt,ends_at:null,service_name:item.serviceName,staff_display_name:item.staffName,customer_id:null});
      const unavailable = {outcome:"unavailable" as const, appointment_id:null,starts_at:null,ends_at:null,service_name:null,staff_display_name:null,customer_id:null};
      if (!availableProfile()) return unavailable;
      const list = readAppointments(storage);
      const replay = list.find((item) => item.businessCreatedAt === studio.createdAt && item.requestId === input.idempotencyKey);
      if (replay) return confirmed(replay);
      const pending = preparations.get(input.session.sessionId);
      if (!pending || occupied(pending.startsAt,pending.staffId,pending.staffName,pending.service.durationMinutes,list)) return unavailable;
      const entry:DemoAppointment = {id:crypto.randomUUID(),businessName:studio.businessName,businessCreatedAt:studio.createdAt,
        date:dayInMadrid(pending.startsAt),time:timeInMadrid(pending.startsAt),serviceName:pending.service.name,
        durationMinutes:pending.service.durationMinutes,staffName:pending.staffName,staffId:pending.staffId,customerName:"Cliente de prueba",
        status:"confirmed",source:"web",createdAt:new Date().toISOString(),requestId:input.idempotencyKey,startsAt:pending.startsAt};
      // Local demonstration only: neither the details form nor a payment is persisted or sent.
      storage.setItem(SELF_SERVE_APPOINTMENTS, JSON.stringify([...list,entry]));
      preparations.delete(input.session.sessionId);
      return confirmed(entry);
    },
  };
  return adapter;
}
