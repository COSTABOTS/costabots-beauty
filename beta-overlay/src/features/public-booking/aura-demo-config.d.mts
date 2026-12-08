export type Sector = "barber" | "salon" | "nails";
export type ThemeId = "rose" | "ruby" | "blue" | "sage";
export type DemoStudio = { businessName:string; sector:Sector; theme:ThemeId; createdAt:string; services:Service[]; staff:Staff[]; logoData:string|null; publicLink:string };
type Service = {id:string;name:string;durationMinutes:number;priceCents:number};
type Staff = {id:string;name:string};
export const CONFIG_KEY: string;
export const themes: Readonly<Record<ThemeId,{label:string;accent:string;deep:string;light:string;surface:string}>>;
export function normalizeStudio(raw:unknown): DemoStudio | null;
export function normalizeLogoData(value:unknown):string|null;
