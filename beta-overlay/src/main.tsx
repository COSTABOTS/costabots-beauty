import React from 'react';
import ReactDOM from 'react-dom/client';

const shouldResetLocalSession = new URLSearchParams(window.location.search).has('reset');

if (shouldResetLocalSession) {
  sessionStorage.removeItem('costabots_beauty_logged_in');
  sessionStorage.removeItem('costabots_beauty_client_config');
  localStorage.removeItem('costabots_beauty_legacy_settings');
  localStorage.removeItem('costabots_beauty_legacy_date_booking_status');
  window.history.replaceState({}, document.title, window.location.pathname);
}

const root = ReactDOM.createRoot(document.getElementById('root')!);
const publicBookingRoute = /^\/book\/([A-Za-z0-9_-]{43,128})\/?$/.exec(window.location.pathname);
const isShortBookingPath = window.location.pathname === '/reservar' || window.location.pathname.startsWith('/reservar/');
const publicBookingSlug = /^\/reservar\/([a-z0-9]+(?:-[a-z0-9]+)*)\/?$/i.exec(window.location.pathname)?.[1]?.toLowerCase();
const bookingReference = publicBookingSlug && publicBookingSlug.length <= 56
  ? `slug:${publicBookingSlug}` : publicBookingRoute?.[1] ?? null;
const publicBookingDemo = !bookingReference && !isShortBookingPath && new URLSearchParams(window.location.search).get('demo') === 'booking';
const publicBookingDemoBrand = new URLSearchParams(window.location.search).get('brand') === 'coral' ? 'coral' : 'aura';
const demoScenarioValue = new URLSearchParams(window.location.search).get('scenario');
const publicBookingDemoScenario = demoScenarioValue === 'empty' || demoScenarioValue === 'error' || demoScenarioValue === 'slow' ? demoScenarioValue : 'standard';

const appModule = bookingReference || publicBookingDemo
  ? import('./features/public-booking/PublicBookingApp').then(({ PublicBookingApp }) => {
    root.render(<React.StrictMode><PublicBookingApp token={bookingReference} demo={publicBookingDemo} demoBrand={publicBookingDemoBrand} demoScenario={publicBookingDemoScenario} /></React.StrictMode>);
  })
  : isShortBookingPath
  ? Promise.resolve(root.render(<main style={{maxWidth:480,margin:'12vh auto',padding:24,fontFamily:'system-ui'}}><strong>AURA</strong><h1>Enlace de reserva no válido</h1><p>Pide al negocio que te vuelva a compartir su enlace.</p></main>))
  : import('./features/auth/AuthApp').then(({ AuthApp }) => {
    root.render(<React.StrictMode><AuthApp /></React.StrictMode>);
  });

void appModule
  .catch(() => {
    root.render(
      <React.StrictMode>
        <main style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', padding: 24, background: '#f7f3ee', color: '#292724', fontFamily: 'system-ui' }}>
          <section style={{ width: '100%', maxWidth: 460, padding: 28, borderRadius: 24, background: '#fffdfb' }}>
            <strong>AURA <small>by COSTABOTS</small></strong>
            <h1>Configuración no válida</h1>
            <p>La aplicación se ha bloqueado de forma segura. Revisa las variables de entorno.</p>
          </section>
        </main>
      </React.StrictMode>,
    );
  });

if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch((error) => {
      console.info('[COSTABOTS Beauty] Service worker registration skipped:', error);
    });
  });
}

if ('serviceWorker' in navigator && import.meta.env.DEV) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.getRegistrations().then((registrations) => {
      registrations.forEach((registration) => registration.unregister());
    });

    caches.keys().then((keys) => {
      keys.forEach((key) => caches.delete(key));
    });
  });
}
