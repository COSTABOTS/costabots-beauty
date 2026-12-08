import React from "react";
import ReactDOM from "react-dom/client";
import { PublicBookingApp } from "./features/public-booking/PublicBookingApp";
import { createLocalSelfServeAdapter, readDemoStudio } from "./features/public-booking/localSelfServeDemo";
import { isPremiumProfile,premiumProfiles } from "./features/public-booking/premiumProfiles";
const params = new URLSearchParams(location.search);
const input = params.get("studio");
const tryLocal = params.get("local") === "1";
let studio = null;
try { if (tryLocal) studio = readDemoStudio(localStorage); } catch { /* local storage might be blocked */ }
const profile = studio?.sector ?? (isPremiumProfile(input) ? input : "barber");
if (studio) document.documentElement.dataset.auraTheme = studio.theme;
const adapter = studio ? createLocalSelfServeAdapter(localStorage, studio) : undefined;
ReactDOM.createRoot(document.getElementById("premium-root")!).render(
  <React.StrictMode>{tryLocal
    ? <nav className="pb-preview-select pb-local-links" aria-label="Zona de prueba"><a href="/panel">Abrir mi panel</a><a href="/alta">Configurar demo</a></nav>
    : <nav aria-label="Cambiar negocio de muestra" className="pb-preview-select">{Object.entries(premiumProfiles).map(([id,value])=><a key={id} href={`?studio=${id}`} aria-current={id===profile?"page":undefined}>{id === "nails" ? "Uñas" : value.label}</a>)}</nav>}
    {tryLocal && !studio ? <main className="public-booking pb-premium pb-guided"><section className="pb-shell"><section className="pb-panel"><h1>Configura tu demo primero</h1><p>El negocio de prueba solo existe en el navegador en el que hiciste el alta.</p></section></section></main>
      : <PublicBookingApp token={null} demo demoBrand={profile} adapter={adapter} demoCustom={Boolean(studio)} />}
  </React.StrictMode>);
