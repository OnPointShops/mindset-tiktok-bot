// Test-Lizenzen: Für jeden Testlauf wird ein eigenes Schlüsselpaar erzeugt und nur
// im Speicher gehalten. So liegt kein signierfähiger Schlüssel im Repo – wer das
// Repo kopiert, kann damit keine Pro-Lizenzen fälschen.
import crypto from 'node:crypto';
import { signLicense } from '../../hub/lib/license.js';

export function testLicenseKit() {
  const { privateKey, publicKey } = crypto.generateKeyPairSync('ed25519');
  process.env.VXBES_LICENSE_PUBKEY = publicKey.export({ type: 'spki', format: 'pem' });
  const priv = privateKey.export({ type: 'pkcs8', format: 'pem' });
  return (id = 'TEST') => signLicense(priv, { id, issued: '2026-11-22' });
}
