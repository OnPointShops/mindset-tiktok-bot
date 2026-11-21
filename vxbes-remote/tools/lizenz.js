#!/usr/bin/env node
// Lizenzschlüssel für VXBES Remote Pro erzeugen.
//
//   node tools/lizenz.js init            einmalig: eigenes Schlüsselpaar anlegen
//   node tools/lizenz.js neu             neue Pro-Lizenz ausgeben (nach Zahlungseingang)
//
// Der private Schlüssel liegt in ~/.vxbes-lizenz/private.pem und kommt NIE ins Repo.
// Wer ihn hat, kann beliebig viele Lizenzen erzeugen – also sichern (z. B. Passwortmanager).
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { signLicense } from '../hub/lib/license.js';

const dir = process.env.VXBES_LICENSE_DIR || path.join(os.homedir(), '.vxbes-lizenz');
const privFile = path.join(dir, 'private.pem');
const pubFile = new URL('../hub/lib/license-public.pem', import.meta.url);
const cmd = process.argv[2];

if (cmd === 'init') {
  if (fs.existsSync(privFile)) { console.log(`Es gibt schon einen Schlüssel: ${privFile}. Nichts geändert.`); process.exit(0); }
  const { privateKey, publicKey } = crypto.generateKeyPairSync('ed25519');
  fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
  fs.writeFileSync(privFile, privateKey.export({ type: 'pkcs8', format: 'pem' }), { mode: 0o600 });
  fs.writeFileSync(pubFile, publicKey.export({ type: 'spki', format: 'pem' }));
  console.log(`Fertig. Privater Schlüssel: ${privFile} (sichern!). Öffentlicher Schlüssel eingetragen – jetzt committen.`);
} else if (cmd === 'neu') {
  const priv = fs.readFileSync(privFile, 'utf8');
  const id = crypto.randomBytes(5).toString('hex').toUpperCase();
  const key = signLicense(priv, { id, issued: new Date().toISOString().slice(0, 10) });
  fs.appendFileSync(path.join(dir, 'ausgegeben.csv'), `${new Date().toISOString()};${id}\n`);
  console.log(key);
} else {
  console.log('Benutzung: node tools/lizenz.js init | neu');
}
