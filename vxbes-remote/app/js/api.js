// Verbindung zum VXBES Hub. Die App wird vom Hub selbst ausgeliefert, also
// spricht sie mit derselben Adresse. Das Token kommt aus der PIN-Freischaltung.

const KEY = 'vxbes.token';

function getToken() { try { return localStorage.getItem(KEY) || ''; } catch { return ''; } }
function setToken(t) { try { if (t) localStorage.setItem(KEY, t); else localStorage.removeItem(KEY); } catch { /* privat-Modus */ } }

export class ApiError extends Error {
  constructor(message, status, code) { super(message); this.status = status; this.code = code; }
}

export async function api(path, { method = 'GET', body, timeout = 30000 } = {}) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), timeout);
  let res;
  try {
    res = await fetch(`/api${path}`, {
      method,
      headers: { 'content-type': 'application/json', ...(getToken() ? { authorization: `Bearer ${getToken()}` } : {}) },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: ctrl.signal,
    });
  } catch (e) {
    throw new ApiError(e.name === 'AbortError' ? 'Der Hub antwortet nicht rechtzeitig.' : 'Hub nicht erreichbar. Läuft er, und ist das Handy im selben WLAN?', 0, 'offline');
  } finally {
    clearTimeout(t);
  }
  let data = {};
  try { data = await res.json(); } catch { /* leer */ }
  if (res.status === 401 && data.code === 'pin') { setToken(''); window.dispatchEvent(new CustomEvent('vx:needpin')); }
  if (!res.ok) throw new ApiError(data.error || `Fehler ${res.status}`, res.status, data.code);
  return data;
}

export const hub = {
  hello: () => api('/hello'),
  async pair(pin) {
    const r = await api('/pair', { method: 'POST', body: { pin, name: deviceName() } });
    setToken(r.token);
    return r;
  },
  info: () => api('/info'),
  devices: () => api('/devices').then((r) => r.devices),
  addDevice: (d) => api('/devices', { method: 'POST', body: d }),
  updateDevice: (id, p) => api(`/devices/${id}`, { method: 'PATCH', body: p }),
  removeDevice: (id) => api(`/devices/${id}`, { method: 'DELETE' }),
  connect: (id) => api(`/devices/${id}/connect`, { method: 'POST', timeout: 95000 }),
  status: (id) => api(`/devices/${id}/status`),
  cmd: (id, cmd, args = {}) => api(`/devices/${id}/command`, { method: 'POST', body: { cmd, args }, timeout: 95000 }),
  discover: () => api('/discover', { timeout: 60000 }),
  scenes: () => api('/scenes').then((r) => r.scenes),
  saveScene: (s) => (s.id ? api(`/scenes/${s.id}`, { method: 'PUT', body: s }) : api('/scenes', { method: 'POST', body: s })),
  removeScene: (id) => api(`/scenes/${id}`, { method: 'DELETE' }),
  runScene: (id) => api(`/scenes/${id}/run`, { method: 'POST', timeout: 180000 }),
  setLicense: (key) => api('/license', { method: 'POST', body: { key } }),
  clients: () => api('/clients').then((r) => r.clients),
  removeClient: (id) => api(`/clients/${id}`, { method: 'DELETE' }),
  pin: () => api('/pin'),
  newPin: () => api('/clients/new-pin', { method: 'POST' }),
  logout: () => setToken(''),
};

function deviceName() {
  const ua = navigator.userAgent;
  if (/iPhone/.test(ua)) return 'iPhone';
  if (/iPad/.test(ua)) return 'iPad';
  if (/Android/.test(ua)) return 'Android-Handy';
  if (/Mac/.test(ua)) return 'Mac';
  if (/Windows/.test(ua)) return 'Windows-PC';
  return 'Browser';
}

/** Live-Ereignisse vom Hub. Baut die Verbindung bei Abbruch selbst wieder auf. */
export function events(onEvent, onState) {
  let es;
  let retry = 1000;
  const open = () => {
    es = new EventSource(`/api/events?token=${encodeURIComponent(getToken())}`);
    es.onopen = () => { retry = 1000; onState?.(true); };
    es.onmessage = (m) => { try { onEvent(JSON.parse(m.data)); } catch { /* ignorieren */ } };
    es.onerror = () => {
      onState?.(false);
      es.close();
      setTimeout(open, retry);
      retry = Math.min(retry * 2, 15000);
    };
  };
  open();
  return () => es?.close();
}
