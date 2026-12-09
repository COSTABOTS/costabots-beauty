import {mkdtemp,cp,rm,writeFile,rename,symlink} from 'node:fs/promises';
import {spawnSync} from 'node:child_process';
import {join,resolve} from 'node:path';
const cwd=process.cwd();
const work=await mkdtemp(join(cwd,'.aura-beta-build-'));
try {
 for(const path of ['src','index.html','vite.config.ts']) await cp(join(cwd,path),join(work,path),{recursive:true});
 await cp(join(cwd,'beta-overlay','src'),join(work,'src'),{recursive:true,force:true});
 await symlink(resolve(cwd,'node_modules'),join(work,'node_modules'),'dir');
 const index=(await import('node:fs')).readFileSync(join(work,'index.html'),'utf8').replace('</head>','<meta name="robots" content="noindex,nofollow"></head>');
 await writeFile(join(work,'index.html'),index);
 // The closed entry is static. Only the dedicated callback on the confirmed host may use Beauty Auth.
 const candidate=process.env.VITE_SUPABASE_PUBLISHABLE_KEY ?? '';
 const isAnon = (()=>{try {return JSON.parse(Buffer.from(candidate.split('.')[1] ?? '', 'base64url').toString('utf8')).role==='anon';}catch{return false;}})();
 const browserKey=/^sb_publishable_[A-Za-z0-9_-]+$/.test(candidate)||isAnon?candidate:'';
 const env={...process.env,VITE_AURA_REHEARSAL_HOST:'aura.costabots.com',VITE_SUPABASE_PUBLISHABLE_KEY:browserKey};
 await writeFile(join(work,'src','main.tsx'),`
 import React,{useEffect,useState} from 'react';
 import {createRoot} from 'react-dom/client';
 import {createClient} from '@supabase/supabase-js';
 import {AuthNotice} from './features/auth/components/AuthShell';
 import './features/auth/auth.css';
 const callback=location.pathname.replace(/\\/$/,'')==='/auth/confirmacion';
 const confirmedHost=location.protocol==='https:' && location.hostname===import.meta.env.VITE_AURA_REHEARSAL_HOST;
 const destination='https://orixkcaufgaxaebwpnux.supabase.co';
 function Callback() {
  const [phase,setPhase]=useState('closed');
  const [client,setClient]=useState<ReturnType<typeof createClient>|null>(null);
  useEffect(()=>{
   if(!callback||!confirmedHost)return;
   const fragment=new URLSearchParams(location.hash.slice(1));
   const access_token=fragment.get('access_token'),refresh_token=fragment.get('refresh_token');
   if (!access_token||!refresh_token||!['invite','signup'].includes(fragment.get('type')??''))return;
   history.replaceState(null,'',location.pathname);
   const endpoint=import.meta.env.VITE_SUPABASE_URL?.replace(/\\/$/,'');
   const key=import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;
   if(endpoint!==destination||!key){setPhase('error');return;}
   const scoped=createClient(endpoint,key,{auth:{storageKey:'aura-rehearsal-v1',persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}});
   setPhase('waiting');
   void scoped.auth.setSession({access_token,refresh_token})
    .then(async ({error})=>{if(error)throw error;const actual=await scoped.auth.getUser();if(actual.error||!actual.data.user?.email_confirmed_at)throw Error();setClient(scoped);setPhase('verified');})
    .catch(()=>setPhase('error'));
  },[]);
  const prepare=async()=>{
   if(!client||phase!=='verified')return;
   setPhase('preparing');
   const {error}=await client.rpc('complete_aura_rehearsal_signup',{p_business_name:'Aura · Negocio ficticio',p_owner_name:'Titular de prueba',p_business_type:'barber_shop',p_phone:'+34000000000',p_timezone:'Europe/Madrid',p_currency:'EUR'});
   setPhase(error?'denied':'created');
  };
  if(!callback)return <AuthNotice title="El alta de Aura aún no está abierta" detail="La beta tendrá 14 días gratis desde que publiques tu enlace, sin tarjeta ni renovación automática." action={<a className="auth-link-button" href="/">Ya tengo cuenta</a>}/>;
  const copy={closed:'Solo se puede completar la comprobación con el enlace de una cuenta de prueba autorizada.',waiting:'Verificando el enlace…',verified:'Correo confirmado. Puedes solicitar la preparación del negocio ficticio.',preparing:'Preparando el negocio de prueba…',error:'Este enlace no se ha podido confirmar. La prueba sigue cerrada.',denied:'La cuenta no tiene acceso al ensayo o el permiso ha caducado.',created:'Negocio ficticio preparado. No se han activado cobros ni reservas públicas.'}[phase];
  return <AuthNotice title="Confirmación de correo de Aura" detail={copy??''} action={phase==='verified'?<button className="auth-primary-button" type="button" onClick={()=>void prepare()}>Preparar negocio de prueba</button>:<a className="auth-link-button" href="/">Volver a Aura</a>} />;
 }
 createRoot(document.getElementById('root')!).render(<Callback/>);
 `);
 const b=spawnSync(process.execPath,[join(cwd,'node_modules','vite','bin','vite.js'),'build','--base','/beta-aura/'],{cwd:work,env,stdio:'inherit'});
 if(b.status!==0) throw new Error('Compilación de Aura cerrada fallida.');
 await rm(join(cwd,'dist','beta-aura'),{recursive:true,force:true});
 await rename(join(work,'dist'),join(cwd,'dist','beta-aura'));
} finally{await rm(work,{recursive:true,force:true});}
