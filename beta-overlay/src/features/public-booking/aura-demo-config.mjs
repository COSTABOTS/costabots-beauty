export const CONFIG_KEY = "aura.selfserve.demo.v1";
export const themes = Object.freeze({
  rose: { label:"Rosa empolvado", accent:"#8a3d60", deep:"#522138", light:"#f9eaf1", surface:"#fff9fc" },
  ruby: { label:"Negro y rojo", accent:"#a2293b", deep:"#21191c", light:"#f5e8e9", surface:"#fff9f9" },
  blue: { label:"Azul noche", accent:"#2e5486", deep:"#182b46", light:"#e7eef9", surface:"#f8fbff" },
  sage: { label:"Verde salvia", accent:"#35614f", deep:"#213c30", light:"#e8f0e9", surface:"#f9fcf8" },
});
export const sectors = Object.freeze({
  barber: {label:"Barbería", theme:"ruby", name:"Corte a tijera", durationMinutes:35, priceCents:2200},
  salon: {label:"Peluquería", theme:"sage", name:"Corte y peinado", durationMinutes:45, priceCents:3800},
  nails: {label:"Uñas y belleza", theme:"rose", name:"Manicura clásica", durationMinutes:35, priceCents:2200}
});
export const cleanName = (value) => typeof value === "string" ? value.trim().replace(/\s+/gu," ") : "";
export const normalizedName = (value) => cleanName(value).normalize("NFC").toLocaleLowerCase("es");
const validName = (value) => typeof value === "string" && value.length >= 2 && value.length <= 60;
const idPattern = /^[a-zA-Z0-9_-]{1,60}$/;
const id = (v, fallback) => typeof v === "string" && idPattern.test(v) ? v : fallback;
export function eurosToCents(raw) {
  const match = /^(\d{1,4})(?:[,.](\d{1,2}))?$/.exec(String(raw).trim());
  return match ? Number(match[1]) * 100 + Number((match[2] || "").padEnd(2,"0")) : null;
}
export function normalizeService(raw, i = 0) {
  const name=cleanName(raw?.name), durationMinutes=Number(raw?.durationMinutes), priceCents=raw?.priceCents;
  if (!validName(name) || !Number.isInteger(durationMinutes) || durationMinutes < 5 || durationMinutes > 480 || durationMinutes % 5 || !Number.isInteger(priceCents) || priceCents < 0 || priceCents > 999999) return null;
  return {id:id(raw?.id, i===0 ? "demo-primer-servicio" : "legacy-serv-"+i),name,durationMinutes,priceCents};
}
export function normalizeStaff(raw, i=0) {
  const name=cleanName(raw?.name);
  return validName(name) ? {id:id(raw?.id, i===0 ? "demo-ana" : "legacy-pro-"+i),name} : null;
}
export const uniqueRows = (items) => new Set(items.map(x=>normalizedName(x.name))).size === items.length && new Set(items.map(x=>x.id)).size === items.length;
// A local demo logo is only the bounded PNG produced by the canvas encoder.
export function normalizeLogoData(value) {
  if(typeof value !== "string" || value.length < 82 || value.length > 230000 ||
     !/^data:image\/png;base64,[A-Za-z0-9+/]+={0,2}$/.test(value))return null;
  try{
    const w=atob(value.slice(22,62));
    const u=i=>w.charCodeAt(i);
    const d=i=>(u(i)*0x1000000+u(i+1)*0x10000+u(i+2)*256+u(i+3));
    if(![137,80,78,71,13,10,26,10].every((n,i)=>u(i)===n) || d(8)!==13 || w.slice(12,16)!=="IHDR")return null;
    const width=d(16),height=d(20);
    return width>=1 && height>=1 && width<=192 && height<=192 ? value : null;
  }catch{return null;}
}
export function normalizeStudio(raw) {
  if (!raw || typeof raw!=="object" || !Object.hasOwn(sectors,raw.sector) || !validName(cleanName(raw.businessName)) ||
      typeof raw.createdAt !== "string" || !raw.createdAt.trim() || raw.createdAt.length > 60) return null;
  const services = (Array.isArray(raw.services) ? raw.services : [{name:raw.serviceName,durationMinutes:raw.durationMinutes,priceCents:raw.priceCents}]).map(normalizeService);
  const staff = (Array.isArray(raw.staff) ? raw.staff : [{name:raw.staffName || "Alex"}]).map(normalizeStaff);
  if (!services.length || !staff.length || services.some(x=>!x) || staff.some(x=>!x) || !uniqueRows(services) || !uniqueRows(staff)) return null;
  return {
    businessName:cleanName(raw.businessName), sector:raw.sector, theme:Object.hasOwn(themes,raw.theme) ? raw.theme : sectors[raw.sector].theme,
    createdAt:raw.createdAt, services, staff, logoData:normalizeLogoData(raw.logoData), publicLink:"/assistant?studio="+raw.sector+"&local=1",
  };
}
