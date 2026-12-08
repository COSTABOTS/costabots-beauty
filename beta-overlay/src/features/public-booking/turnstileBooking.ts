type Turnstile = {
  render(node: HTMLElement, options: Record<string, unknown>): string;
  execute(id: string): void;
  remove(id: string): void;
};
const source = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
let loading: Promise<Turnstile> | undefined;
const getAPI = () => (window as Window & { turnstile?: Turnstile }).turnstile;
function verificationError(code = "BOT_VERIFICATION_FAILED") {
  return Object.assign(new Error("No hemos podido verificar la reserva."), { code });
}
async function load(): Promise<Turnstile> {
  const ready = getAPI();
  if (ready) return ready;
  if (!loading) loading = new Promise<Turnstile>((resolve, reject) => {
    const script = document.createElement("script");
    script.async = true;
    script.src = source;
    const timer = window.setTimeout(() => fail(), 12_000);
    const fail = () => { window.clearTimeout(timer); script.remove(); reject(verificationError()); };
    script.onerror = fail;
    script.onload = () => { const api = getAPI(); if (!api) { fail(); return; } window.clearTimeout(timer); resolve(api); };
    document.head.append(script);
  }).catch(error => { loading = undefined; throw error; });
  return loading;
}
export async function freshBookingVerification(): Promise<string> {
  const sitekey = import.meta.env?.VITE_AURA_TURNSTILE_SITE_KEY?.trim();
  const element = document.getElementById("aura-booking-verification");
  if (!sitekey || !element) throw verificationError("PUBLIC_WRITES_DISABLED");
  const api = await load();
  if (!element.isConnected) throw verificationError();
  return new Promise((resolve, reject) => {
    let id: string | undefined;
    let complete = false;
    const finish = (token?: string) => {
      if (complete) return;
      complete = true;
      window.clearTimeout(timer);
      if (id) { try { api.remove(id); } catch { /* already removed */ } }
      if (token) resolve(token); else reject(verificationError());
    };
    const timer = window.setTimeout(() => finish(), 90_000);
    try {
      id = api.render(element, {
        sitekey, appearance: "interaction-only", execution: "execute", size: "flexible",
        "response-field": false, retry: "never", "refresh-expired": "never",
        callback: (token: string) => finish(token),
        "error-callback": () => { finish(); return true; },
        "expired-callback": () => finish(),
        "timeout-callback": () => finish(),
      });
      if (!id) { finish(); return; }
      if (!complete) api.execute(id);
    } catch { finish(); }
  });
}
