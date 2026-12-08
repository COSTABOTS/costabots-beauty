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
 // This deliberately isolated production preview cannot perform public signup, billing or use the real Beauty API.
 const env={...process.env,VITE_PRODUCT_ID:'costabots-beauty',VITE_APP_ENV:'production',
  VITE_SUPABASE_URL:'https://aura-confirmation-rehearsal.supabase.co',VITE_EXPECTED_SUPABASE_PROJECT_REF:'aura-confirmation-rehearsal',
  VITE_SUPABASE_PUBLISHABLE_KEY:'inactive-preview-no-access',VITE_BEAUTY_DATA_MODE:'mock',
  VITE_BEAUTY_PUBLIC_SIGNUP_ENABLED:'false',VITE_BEAUTY_BILLING_ENABLED:'false',
  VITE_AURA_BETA_RELEASE_APPROVED:'false',VITE_AURA_GUIDED_ONLY:'true',
  VITE_BEAUTY_PUBLIC_API_BASE_URL:'',VITE_BEAUTY_PUBLIC_BOOKING_ORIGIN:'',VITE_AURA_TURNSTILE_SITE_KEY:''};
 // Force a closed preview before rendering. Does not read Auth or register a service worker on the shared origin.
 await writeFile(join(work,'src','main.tsx'),`
 import React from 'react';
 import {createRoot} from 'react-dom/client';
 import {AuthNotice} from './features/auth/components/AuthShell';
 import './features/auth/auth.css';
 const confirmation=location.pathname.replace(/\\/$/,'')==='/auth/confirmacion';
 createRoot(document.getElementById('root')!).render(<AuthNotice
  title={confirmation?'Confirmación de correo de Aura':'El alta de Aura aún no está abierta'}
  detail={confirmation?'Estamos verificando el retorno desde el correo. Esta página aún no activa cuentas.':'La beta se está preparando. Tendrás 14 días gratis desde que publiques tu enlace, sin tarjeta ni renovación automática.'}
  action={<a className="auth-link-button" href="/">Ya tengo cuenta</a>} />);
 `);
 const b=spawnSync(process.execPath,[join(cwd,'node_modules','vite','bin','vite.js'),'build','--base','/beta-aura/'],{cwd:work,env,stdio:'inherit'});
 if(b.status!==0) throw new Error('Compilación de Aura cerrada fallida.');
 await rm(join(cwd,'dist','beta-aura'),{recursive:true,force:true});
 await rename(join(work,'dist'),join(cwd,'dist','beta-aura'));
} finally{await rm(work,{recursive:true,force:true});}
