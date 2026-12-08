import { useState } from "react";
import { normalizeLogoData } from "./aura-demo-config.mjs";
import { Scissors, Sparkles, Flower2 } from "lucide-react";
import { premiumProfiles, type PremiumProfileId } from "./premiumProfiles";
import type { PublicBusiness } from "./types";

export function PremiumBrand({ business, demo, profile, assistant = false }: {business?:PublicBusiness;demo?:boolean;profile?:PremiumProfileId;assistant?:boolean}){
 const p=profile?premiumProfiles[profile]:null;
 const [failedLogo,setFailedLogo]=useState<string|null>(null);
 const demoLogo=demo ? normalizeLogoData(business?.config.demoLogo) : null;
 const remote=typeof business?.config.logoUrl==='string' && /^https:\/\//i.test(business.config.logoUrl)?business.config.logoUrl:null;
 const candidate=demoLogo ?? remote;
 const url=candidate && candidate!==failedLogo ? candidate : null;
 return <header className={p?'pb-brand premium-'+profile:'pb-brand pb-no-photo'}><div className="pb-brand-art" aria-hidden="true"/><div className="pb-brand-shade" aria-hidden="true"/><div className="pb-brand-inner">
  <div className="pb-brand-state">{demo?'Demo · Datos ficticios':assistant?'AURA Assistant':'AURA Booking'}</div>
  <div className="pb-identity">{url?<img alt={`Logo de ${business?.name ?? 'AURA'}`} className="pb-partner-logo" src={url} onError={()=>setFailedLogo(url)} />:<BrandMark id={profile} name={business?.name??'Aura'} />}
  <div><small>{p?.eyebrow??"Citas y atención"}</small><strong>{business?.name??p?.name??'Aura'}</strong></div></div>
 </div></header>
}
export function BrandMark({id,name}:{id?:PremiumProfileId;name:string}){
 const icon=id==="barber"?<Scissors size={15}/>:id==="nails"?<Flower2 size={16}/>:<Sparkles size={15}/>;
 return <span aria-hidden="true" className={'pb-brand-mark mark-'+(id??'base')}><span>{id?premiumProfiles[id].mark:(name[0]??'A')}</span>{icon}</span>;
}
