// Lizenzprüfung ohne Server.
//
// Warum offline: Wir versprechen "keine Cloud, kein Konto". Also darf auch die
// Pro-Freischaltung nicht nach Hause telefonieren. Ein Lizenzschlüssel ist ein
// kleiner Datensatz (Lizenz-Nr., Plan, Datum) mit einer Ed25519-Signatur. Nur
// wer den privaten Schlüssel hat (Kai, nie im Repo), kann gültige Lizenzen
// erzeugen; der Hub prüft sie mit dem öffentlichen Schlüssel unten.
//
// Vor dem Verkaufsstart: `node tools/lizenz.js init` erzeugt ein eigenes
// Schlüsselpaar und trägt den öffentlichen Schlüssel in license-public.pem ein.

import crypto from 'node:crypto';
import fs from 'node:fs';

export const FREE_LIMITS = { devices: 3, scenes: 1 };

function publicKey() {
  const file = new URL('./license-public.pem', import.meta.url);
  const pem = process.env.VXBES_LICENSE_PUBKEY || fs.readFileSync(file, 'utf8');
  return crypto.createPublicKey(pem);
}

/** Prüft einen Schlüssel "VXBES-<daten>.<signatur>". Gibt die Daten oder null zurück. */
export function verifyLicense(key) {
  try {
    const m = String(key || '').trim().match(/^VXBES-([A-Za-z0-9_-]+)\.([A-Za-z0-9_-]+)$/);
    if (!m) return null;
    const payload = Buffer.from(m[1], 'base64url');
    const sig = Buffer.from(m[2], 'base64url');
    if (!crypto.verify(null, payload, publicKey(), sig)) return null;
    const data = JSON.parse(payload.toString());
    if (data.plan !== 'pro') return null;
    return data;
  } catch {
    return null;
  }
}

export function signLicense(privateKeyPem, data) {
  const payload = Buffer.from(JSON.stringify({ plan: 'pro', ...data }));
  const sig = crypto.sign(null, payload, crypto.createPrivateKey(privateKeyPem));
  return `VXBES-${payload.toString('base64url')}.${sig.toString('base64url')}`;
}

export function limits(licenseKey) {
  const lic = verifyLicense(licenseKey);
  return lic ? { plan: 'pro', license: { id: lic.id, issued: lic.issued }, devices: Infinity, scenes: Infinity } : { plan: 'free', ...FREE_LIMITS };
}
