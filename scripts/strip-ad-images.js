// Toglie dalla build mobile le immagini delle pubblicità: le app le caricano da jessocial.com (lib/ads.ts).
const fs = require('fs');
const path = require('path');
const out = path.join(__dirname, '..', 'out');
for (const name of fs.readdirSync(out)) {
  if (name === 'adv-clean' || name === 'ads.json' || /^adv.*\.png$/.test(name)) fs.rmSync(path.join(out, name), { recursive: true });
}
console.log('✓ ad images removed from mobile bundle');
