// Gerätesuche im Heimnetz. Mehrere Wege parallel, weil kein Hersteller denselben nutzt:
//  - SSDP/UPnP: LG, Samsung, Sony, Roku, Hue, Fire TV (DIAL)
//  - UDP-Rundruf: WiZ, Govee, Yeelight, PlayStation
//  - Port-Abfrage im eigenen /24-Netz: Fire/Android TV (ADB 5555), Beamer (PJLink 4352),
//    Home Assistant (8123), Shelly/Tasmota (HTTP)
// Ergebnis: Vorschläge {type, host, name, hint}. Hinzufügen entscheidet der Kunde.

import dgram from 'node:dgram';
import { request, probePort, localIPv4, broadcastAddresses, udpRequest } from './util.js';

const SSDP_ADDR = '239.255.255.250';

export function parseSsdp(text) {
  const headers = {};
  for (const line of String(text).split(/\r?\n/).slice(1)) {
    const i = line.indexOf(':');
    if (i > 0) headers[line.slice(0, i).trim().toLowerCase()] = line.slice(i + 1).trim();
  }
  return headers;
}

/** Ordnet eine SSDP-Antwort einer Geräteart zu (ohne Netzwerkzugriff, gut testbar). */
export function classifySsdp(h, xml = '') {
  const all = `${h.server || ''} ${h.st || ''} ${h.nt || ''} ${h.usn || ''} ${xml}`.toLowerCase();
  if (h['hue-bridgeid'] || /ipbridge|philips hue/.test(all)) return 'hue';
  if (/webos|lge-com|lg smart tv/.test(all)) return 'lg-webos';
  if (/roku/.test(all)) return 'roku';
  if (/samsung.*(tv|remotecontrolreceiver)|tizen/.test(all)) return 'samsung-tizen';
  if (/scalarwebapi|bravia|sony.*tv/.test(all)) return 'sony-bravia';
  if (/amazon|aftmm|aftt|aftka|aftr|fire ?tv/.test(all)) return 'firetv';
  if (/android ?tv|google tv|chromecast/.test(all)) return 'androidtv';
  return null;
}

function friendlyName(xml) {
  return xml.match(/<friendlyName>([^<]+)<\/friendlyName>/i)?.[1]?.trim() || null;
}

async function ssdpSearch(timeout) {
  const found = new Map();
  const sock = dgram.createSocket({ type: 'udp4', reuseAddr: true });
  const targets = ['ssdp:all', 'urn:lge-com:service:webos-second-screen:1', 'roku:ecp', 'urn:dial-multiscreen-org:service:dial:1', 'urn:schemas-sony-com:service:ScalarWebAPI:1', 'urn:samsung.com:device:RemoteControlReceiver:1'];
  await new Promise((resolve) => {
    sock.on('error', resolve);
    sock.on('message', (msg, rinfo) => {
      const h = parseSsdp(msg.toString());
      const key = `${rinfo.address}|${h.location || ''}`;
      if (!found.has(key)) found.set(key, { address: rinfo.address, headers: h });
    });
    sock.bind(() => {
      for (const st of targets) {
        const m = `M-SEARCH * HTTP/1.1\r\nHOST: ${SSDP_ADDR}:1900\r\nMAN: "ssdp:discover"\r\nMX: 2\r\nST: ${st}\r\n\r\n`;
        sock.send(m, 1900, SSDP_ADDR, () => {});
      }
      setTimeout(resolve, timeout);
    });
  });
  try { sock.close(); } catch { /* schon zu */ }

  // Beschreibungen parallel holen: Ein Router antwortet oft mit Dutzenden Einträgen.
  const described = await Promise.all([...found.values()].map(async ({ address, headers }) => {
    let type = classifySsdp(headers);
    let name = null;
    if (headers.location) {
      try {
        const r = await request(headers.location, { json: false, timeout: 1500 });
        type = classifySsdp(headers, r.text) || type;
        name = friendlyName(r.text);
      } catch { /* Beschreibung nicht abrufbar */ }
    }
    return { address, type, name };
  }));
  const results = [];
  const byKey = new Map();
  for (const { address, type, name } of described) {
    if (!type) continue;
    const key = `${type}|${address}`;
    if (byKey.has(key)) { byKey.get(key).name ||= name; continue; }
    const item = { type, host: address, name: name || null, via: 'ssdp' };
    byKey.set(key, item);
    results.push(item);
  }
  return results;
}

async function udpScans(timeout) {
  const out = [];
  const bcasts = broadcastAddresses();
  const jobs = [];
  for (const b of bcasts) {
    jobs.push(udpRequest({ host: b, port: 38899, message: '{"method":"getPilot","params":{}}', broadcast: true, multi: true, timeout })
      .then((rs) => rs.forEach((r) => out.push({ type: 'wiz', host: r.address, name: 'WiZ Lampe', via: 'udp' }))));
    for (const [port, model] of [[9302, 'ps5'], [987, 'ps4']]) {
      jobs.push(udpRequest({ host: b, port, message: 'SRCH * HTTP/1.1\ndevice-discovery-protocol-version:00030010\n', broadcast: true, multi: true, timeout })
        .then((rs) => rs.forEach((r) => {
          const name = r.data.match(/host-name:(.*)/)?.[1]?.trim();
          out.push({ type: 'playstation', host: r.address, name: name || model.toUpperCase(), model, via: 'udp' });
        })));
    }
  }
  jobs.push(udpRequest({ host: '239.255.255.250', port: 4001, message: '{"msg":{"cmd":"scan","data":{"account_topic":"reserve"}}}', multi: true, timeout, bindPort: 4002 })
    .then((rs) => rs.forEach((r) => { try { const d = JSON.parse(r.data).msg.data; out.push({ type: 'govee', host: d.ip || r.address, name: `Govee ${d.sku || ''}`.trim(), via: 'udp' }); } catch { /* fremd */ } })));
  jobs.push(udpRequest({ host: '239.255.255.250', port: 1982, message: 'M-SEARCH * HTTP/1.1\r\nHOST: 239.255.255.250:1982\r\nMAN: "ssdp:discover"\r\nST: wifi_bulb\r\n', multi: true, timeout })
    .then((rs) => rs.forEach((r) => out.push({ type: 'yeelight', host: r.address, name: 'Yeelight', via: 'udp' }))));
  await Promise.all(jobs);
  return out;
}

/** Fragt im eigenen Netz typische Ports ab. Begrenzt auf /24, damit es schnell bleibt. */
async function portScan({ hosts, concurrency = 64 } = {}) {
  if (!hosts) {
    hosts = [];
    for (const i of localIPv4()) {
      if (!/^(10|172\.(1[6-9]|2\d|3[01])|192\.168)\./.test(i.address)) continue; // nur private Netze
      const p = i.address.split('.').slice(0, 3).join('.');
      for (let k = 1; k < 255; k++) hosts.push(`${p}.${k}`);
    }
  }
  const out = [];
  const queue = [...new Set(hosts)];
  const worker = async () => {
    while (queue.length) {
      const h = queue.shift();
      const [adb, pj, ha, web] = await Promise.all([probePort(h, 5555), probePort(h, 4352), probePort(h, 8123), probePort(h, 80)]);
      if (adb) out.push({ type: 'firetv', host: h, name: 'Fire TV / Android TV (ADB offen)', via: 'port', hint: 'Fire TV oder Android TV – Art beim Hinzufügen wählen' });
      if (pj) out.push({ type: 'pjlink', host: h, name: 'Beamer (PJLink)', via: 'port' });
      if (ha) out.push({ type: 'homeassistant', host: `${h}:8123`, name: 'Home Assistant', via: 'port' });
      if (web) {
        try {
          const r = await request(`http://${h}/shelly`, { timeout: 800 });
          if (r.status === 200 && (r.data?.type || r.data?.gen || r.data?.model)) out.push({ type: 'shelly', host: h, name: `Shelly ${r.data.name || r.data.model || r.data.type || ''}`.trim(), via: 'http' });
          else {
            const t = await request(`http://${h}/cm?cmnd=Status`, { timeout: 800 });
            if (t.data?.Status) out.push({ type: 'tasmota', host: h, name: t.data.Status.DeviceName || t.data.Status.FriendlyName?.[0] || 'Tasmota', via: 'http' });
          }
        } catch { /* kein bekanntes Webgerät */ }
      }
    }
  };
  await Promise.all(Array.from({ length: concurrency }, worker));
  return out;
}

export async function discover({ timeout = 3000, scanPorts = true, hosts } = {}) {
  const parts = await Promise.allSettled([ssdpSearch(timeout), udpScans(timeout), scanPorts ? portScan({ hosts }) : Promise.resolve([])]);
  const merged = [];
  const seen = new Set();
  for (const p of parts) {
    if (p.status !== 'fulfilled') continue;
    for (const item of p.value) {
      const key = `${item.type}|${item.host}`;
      // SSDP-Fund ersetzt den allgemeineren Port-Fund am selben Gerät (z. B. Fire TV)
      if (item.via === 'port' && merged.some((m) => m.host === item.host && ['firetv', 'androidtv'].includes(m.type))) continue;
      if (seen.has(key)) continue;
      seen.add(key);
      merged.push(item);
    }
  }
  return merged;
}
