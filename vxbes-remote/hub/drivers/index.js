// Alle Treiber an einer Stelle. Neue Geräteart = Klasse schreiben, hier eintragen.
import LgWebOs from './lgwebos.js';
import FireTv, { AndroidTv } from './android.js';
import { SamsungTv, SonyBravia, Roku } from './tvs.js';
import { PjLinkProjector, PlayStation, WakeOnLanDevice } from './av.js';
import { HueBridge, WizLight, GoveeLight, Shelly, Tasmota, Yeelight } from './lights.js';
import { HomeAssistant } from './homeassistant.js';

export const DRIVERS = [
  LgWebOs, FireTv, AndroidTv, SamsungTv, SonyBravia, Roku,
  PjLinkProjector, PlayStation,
  HueBridge, WizLight, GoveeLight, Shelly, Tasmota, Yeelight,
  WakeOnLanDevice, HomeAssistant,
];

export const BY_TYPE = Object.fromEntries(DRIVERS.map((d) => [d.type, d]));

export function describeDrivers() {
  return DRIVERS.map((d) => ({
    type: d.type, label: d.label, category: d.category, fields: d.fields,
    capabilities: d.capabilities, beta: d.beta, setupHint: d.setupHint,
  }));
}
