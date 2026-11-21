# Fremde Bestandteile

| Bestandteil | Wofür | Lizenz |
|---|---|---|
| [ws](https://github.com/websockets/ws) (npm) | Websocket-Verbindungen zu LG- und Samsung-Fernsehern | MIT |
| `hub/drivers/lg-pairing.json` aus dem npm-Paket [lgtv2](https://github.com/hobbyquaker/lgtv2) (© Sebastian Raff) | Kopplungs-Manifest, das LG-Fernseher bei der ersten Verbindung erwarten | MIT (Paket). Das Manifest selbst ist von LG signiert; der TV zeigt daher beim Koppeln "LG Remote App". |

Die Gerätesteuerung nutzt ausschließlich die lokalen Netzwerk-Schnittstellen der Geräte (LG SSAP, Android Debug Bridge, Philips Hue API, PJLink, Roku ECP, Sony Bravia IP Control, Samsung Remote, WiZ, Govee LAN, Shelly, Tasmota, Yeelight, Home Assistant REST). Es wurde kein Hersteller-Code dekompiliert.

Markennamen (LG, webOS, Amazon, Fire TV, Samsung, Sony, Bravia, PlayStation, Roku, Philips Hue, WiZ, Govee, Shelly, Tasmota, Yeelight, Home Assistant, Epson, NEC, Panasonic, BenQ) gehören ihren Inhabern und werden nur zur Beschreibung der Kompatibilität genannt.
