// Chop etiladigan QR varaqlar. Ma'lumot manzilning # qismida keladi va serverga yuborilmaydi.
import { NUQTA } from './savollar.mjs';
const p = new URLSearchParams(location.hash.slice(1)), v = document.getElementById('v');
for (const [k, n] of Object.entries(NUQTA)) {
  const kod = p.get(k); if (!/^[0-9a-f]{32}$/.test(kod || '')) continue;
  const q = window.qrcode(0, 'M'); q.addData(`TQ:${k}:${kod}`); q.make();
  const s = document.createElement('section'), h = document.createElement('h2'), m = document.createElement('p'), r = document.createElement('div'), i = document.createElement('p');
  h.textContent = n.l; m.textContent = p.get('m'); r.innerHTML = q.createSvgTag({ cellSize: 8, margin: 16, scalable: true }); i.textContent = 'Bemor shu xonaga kirganda ilovada "QR skaner" tugmasini bosing.'; s.append(h, m, r, i); v.append(s);
}
document.getElementById('chop').onclick = () => print();
