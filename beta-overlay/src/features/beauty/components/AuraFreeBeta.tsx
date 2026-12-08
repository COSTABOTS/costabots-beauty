import { useEffect, useState } from 'react';
import { supabase } from '../../../lib/supabaseClient';

type Status = { started_at: string | null; ends_at: string | null; state: 'not_started' | 'active' | 'ended'; interested: boolean };
type Result = { tag: 'pending' | 'error' | 'none' } | { tag: 'ready'; beta: Status };
async function load(id: string, interest = false): Promise<Result> {
  const {data,error} = await supabase.rpc('get_aura_free_beta', {p_business_id:id,p_interest:interest}).maybeSingle();
  if (error) return {tag:'error'};
  return data ? {tag:'ready',beta:data as Status} : {tag:'none'};
}
export function AuraFreeBeta({businessId,revision}:{businessId:string;revision:string|null}) {
  const [result,setResult]=useState<Result>({tag:'pending'});
  const [busy,setBusy]=useState(false);
  const [notice,setNotice]=useState('');
  useEffect(()=>{
    let current=true;
    void load(businessId).then((value)=>{if(current)setResult(value);}).catch(()=>{if(current)setResult({tag:'error'});});
    return ()=>{current=false;};
  },[businessId,revision]);
  if(result.tag!=='ready') return null;
  const beta=result.beta;
  const until=beta.ends_at ? new Intl.DateTimeFormat('es-ES',{dateStyle:'long',timeStyle:'short',timeZone:'Europe/Madrid'}).format(new Date(beta.ends_at)) : '';
  async function expressInterest() {
    setBusy(true);setNotice('');
    try {
      const updated=await load(businessId,true);
      if(updated.tag==='ready'&&updated.beta.interested)setResult(updated);
      else setNotice('El titular del negocio puede dejar su interés. No se ha registrado ni cobrado nada.');
    } catch {setNotice('No hemos podido guardar tu interés. Inténtalo otra vez.');}
    finally {setBusy(false);}
  }
  return <section className="online-bookings-card" aria-label="Beta gratuita de Aura">
    <h3>{beta.state==='ended'?'Tu beta ha terminado':'Beta gratuita de 14 días'}</h3>
    <p>{beta.state==='not_started'?'Tu prueba empieza al publicar el enlace de reservas.':beta.state==='active'?`Puedes recibir nuevas reservas hasta el ${until} (hora peninsular).`:'El enlace ya no recibe reservas nuevas. Tus citas confirmadas siguen en la agenda.'}</p>
    <p>Sin tarjeta, sin cobros y sin renovación automática.</p>
    {beta.interested?<p role="status">Interés registrado. No has contratado nada.</p>:beta.state!=='not_started'&&<button className="secondary-button" type="button" disabled={busy} onClick={()=>void expressInterest()}>Avisadme para seguir por 14,90 €/mes + IVA</button>}
    {notice&&<p role="status">{notice}</p>}
  </section>;
}
