import { API } from './sozlama.mjs';
import { MAYDON, BOSQICH, SHAXS, nom, kerakmi, kutilayotgan, avtoMuolaja, yetishmaydi, tekshir, ogohlar, variantlar, keyingiBosqich, meyor, NUQTA, qrOqi, davomYozuv } from './savollar.mjs';
import { hisobot } from './hisobot.mjs';
import { HUDUD } from './hudud.mjs';
import { tahlil, sonlar } from './tahlil.mjs';
const $ = i => document.getElementById(i), esc = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const hm = t => new Date(t).toLocaleTimeString('uz-UZ', { hour: '2-digit', minute: '2-digit', hour12: false, timeZone: 'Asia/Tashkent' });
const uid = () => crypto.randomUUID(), xot = { ol(k, z) { try { return JSON.parse(localStorage.getItem(k)) ?? z; } catch { return z; } }, qoy(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* xotira yopiq */ } } };
// navbat: yuborilmagan yozuvlar. Internet uzilsa ham bosilgan payt (bosh) saqlanadi.
const S = { srv: {}, navbat: [], xodim: null, ekran: null, yolda: [], sahifa: null, rad_yoz: [], almash: {}, uzildi: false, soat: 0 };
let tg, kalit = 'tz';

function qolla(p, op) {
  p = p ? structuredClone(p) : { id: op.id, raqam: op.tur === 'insult' ? 'INS yangi' : 'INF yangi', tur: op.tur, shaxs: {}, vaqt: {}, d: {}, tarix: [], oldingi: op.oldingi };
  for (const y of op.yozuvlar) if (y.tur === 'vaqt') p.vaqt[y.kalit] = { t: new Date(y.bosh).toISOString(), at: new Date(y.at).toISOString(), manba: y.manba }; else p.d[y.kalit] = y.qiymat;
  return p;
}
const asl = id => S.almash[id] || id;
const bemor = i => { const id = asl(i); return S.navbat.filter(o => o.id === id).reduce(qolla, S.srv[id]); };
const hammasi = () => [...new Set([...S.navbat.filter(o => o.op === 'och').map(o => o.id).reverse(), ...Object.keys(S.srv)])].map(bemor);
const saqla = () => { xot.qoy(kalit + ':navbat', S.navbat); xot.qoy(kalit + ':rad', S.rad_yoz); xot.qoy(kalit + ':srv', Object.values(S.srv).map(p => ({ ...p, shaxs: {}, tarix: [] }))); };
let xt; const xabar = (m, x) => { const e = $('xabar'); e.textContent = m; e.className = x ? 'x' : ''; e.hidden = false; clearTimeout(xt); xt = setTimeout(() => e.hidden = true, x ? 6000 : 2200); };

async function sorov(b) {
  let r, j;
  try { r = await fetch(API, { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Init-Data': tg.initData }, body: JSON.stringify(b), signal: AbortSignal.timeout(15000) }); j = await r.json(); }
  catch { throw Object.assign(new Error("Internet yo'q."), { tarmoq: true }); }
  if (!r.ok) throw Object.assign(new Error(j.xato || 'Xato.'), { tarmoq: r.status >= 500, status: r.status });
  return j;
}
let ketyapti = null;
const yubor = () => ketyapti ??= (async () => {
  try {
    while (S.navbat.length) {
      const o = S.navbat[0], n = Date.now();
      const ys = o.yozuvlar.map(y => ({ sorov: y.sorov, tur: y.tur, kalit: y.kalit, qiymat: y.qiymat, yosh_ms: y.tur === 'vaqt' ? Math.max(0, n - y.bosh) : undefined, qr: y.qr, manba: !['kechikib', 'avtomatik', 'qr'].includes(y.manba) && n - y.at > 6e4 ? 'oflayn' : y.manba }));
      try { const j = await sorov({ amal: o.op, id: o.id, tur: o.tur, manba_id: o.manba_id, yozuvlar: ys }); S.uzildi = false; S.navbat.shift(); const yid = j.bemor.id;
        // hamkasb shu bemorni oldinroq qabul qilgan: keyingi yozuvlar uning kartasiga ulanadi
        if (yid !== o.id) { S.almash[o.id] = yid; for (const x of S.navbat) if (x.id === o.id) x.id = yid; if (S.ekran === o.id) S.ekran = yid; xabar(`Hamkasbingiz qabul qilgan: ${j.bemor.raqam}`); }
        S.srv = { [yid]: j.bemor, ...S.srv }; S.srv[yid] = j.bemor; }
      catch (e) {
        if (e.tarmoq || e.status === 401 || e.status === 403) { S.uzildi = true; if (!e.tarmoq) xabar(e.message, 1); break; }
        // rad etilgan yozuvlar jim yo'qolmaydi: xodim ko'rib chiqquncha ekranda turadi
        const raqam = bemor(o.id)?.raqam || '', q = [o, ...S.navbat.slice(1).filter(x => o.op === 'och' && x.id === o.id)]; S.navbat = S.navbat.filter(x => !q.includes(x));
        S.rad_yoz.push({ raqam, xato: e.message, matn: q.flatMap(x => x.yozuvlar).filter(y => y.manba !== 'avtomatik').map(y => nom(o.tur, y.kalit) + ' ' + (y.tur === 'vaqt' ? hm(y.bosh) : qisqa(o.tur, y.kalit, y.qiymat))).join(', ') });
        xabar('Yozuv saqlanmadi. Ekrandagi ogohlantirishni o\'qing.', 1);
      }
      saqla();
    }
  } finally { saqla(); chiz(); }
})().finally(() => { ketyapti = null; });
const qosh = (p, op, ys, q = {}) => { const at = Date.now(); S.navbat.push({ op, id: asl(p.id), tur: p.tur, ...q, yozuvlar: ys.map(y => ({ sorov: uid(), at, ...y })) }); saqla(); chiz(); yubor().then(() => { if (S.navbat.length && !S.uzildi) yubor(); }); };
async function yangila() {
  if (S.navbat.length) { await yubor(); if (S.navbat.length) return; }
  try { const j = await sorov({ amal: 'royxat' }); if (S.navbat.length) return; S.xodim = j.xodim; S.yolda = j.yolda; S.srv = Object.fromEntries(j.bemorlar.map(p => [p.id, p])); S.uzildi = false; S.rad = null; saqla(); S.mal ??= await sorov({ amal: 'malumot' }).catch(() => undefined); }
  catch (e) { S.uzildi = true; if (!e.tarmoq) S.rad = e.message; }
  chiz();
}
function vaqtYoz(p, k, yosh = 0, manba = 'tugma', d = {}, qr) {
  const ys = [{ tur: 'vaqt', kalit: k, bosh: Date.now() - yosh, manba, qr }], m = d.muolaja_turi ? null : avtoMuolaja(p.tur, k, p.d);
  if (m) ys.push({ tur: 'natija', kalit: 'muolaja_turi', qiymat: m, manba: 'avtomatik' });
  for (const [f, v] of Object.entries(d)) ys.push({ tur: 'natija', kalit: f, qiymat: v, manba });
  for (const y of ys.slice(1)) if (y.manba === 'qr') y.manba = 'tugma';
  tg.HapticFeedback?.notificationOccurred('success'); qosh(p, 'yoz', ys); xabar(`${nom(p.tur, k)}: ${hm(ys[0].bosh)}`); keyingi(p.id, k);
}
function och(tur, yosh = 0, manba = 'tugma', d = {}) {
  const p = { id: uid(), tur }; S.ekran = p.id; tg.HapticFeedback?.notificationOccurred('success');
  qosh(p, 'och', [{ tur: 'vaqt', kalit: 'qabul_vaqt', bosh: Date.now() - yosh, manba }, ...Object.entries(d).map(([f, v]) => ({ tur: 'natija', kalit: f, qiymat: v, manba }))]); keyingi(p.id, 'qabul_vaqt');
}
function qabulQil(m) {
  const boshla = tur => { const p = { id: uid(), tur }, ys = [{ tur: 'vaqt', kalit: 'qabul_vaqt', bosh: Date.now(), manba: 'tugma' }, ...Object.entries(davomYozuv(m, tur)).map(([f, v]) => ({ tur: 'natija', kalit: f, qiymat: v, manba: 'avtomatik' }))];
    S.ekran = p.id; S.yolda = S.yolda.filter(x => x.id !== m.id); qosh(p, 'och', ys, { manba_id: m.id, oldingi: m }); keyingi(p.id, 'qabul_vaqt'); };
  tasdiq(`${m.raqam} yetib keldimi?`, `${m.muassasa} dan ${m.tur} bemori. Ma'lumotlari yangi kartaga ko'chadi.`, 'Ha, keldi', () => boshla(m.tur));
}
// QR skaner: kod xonani bildiradi, bemor ochiq kartalardan tanlanadi
function skaner(id) {
  if (!tg.showScanQrPopup || tg.isVersionAtLeast && !tg.isVersionAtLeast('6.4')) return xabar("Telegram'ni yangilang: bu versiyada skaner yo'q.", 1);
  tg.showScanQrPopup({ text: 'Xona eshigidagi QR kodni oling' }, matn => { const q = qrOqi(matn); if (!q) { xabar('Bu ilovaning QR kodi emas.', 1); return true; } setTimeout(() => qrYoz(q, id), 0); return true; });
}
function qrYoz(q, id) {
  const bosildi = Date.now(), n = NUQTA[q.nuqta], k = p => n.k.find(x => BOSQICH[p.tur].some(b => b[0] === x)), a = (id ? [bemor(id)] : hammasi()).filter(p => k(p) && !p.vaqt.otkazish_vaqti && !p.vaqt[k(p)]);
  const yoz = p => { S.ekran = p.id; chiz(); vaqtYoz(p, k(p), Date.now() - bosildi, 'qr', {}, q.kod); };
  if (!a.length) return xabar(id ? `${n.l}: bu karta uchun kerak emas yoki allaqachon yozilgan.` : `${n.l}: mos ochiq karta yo'q.`, 1);
  if (a.length === 1) return yoz(a[0]);
  varaq(`<h2>${esc(n.l)}: qaysi bemor?</h2><div class="g">${a.map(p => `<button class="b katta" data-a="t" data-v="${esc(p.id)}">${esc(p.raqam)}, ${otgan(p)}</button>`).join('')}<button class="b och" data-a="yop">Bekor</button></div>`, { yop, t: v => { yop(); yoz(bemor(v)); } });
}
const keyingi = (id, k) => { const p = bemor(id), f = p && kutilayotgan(p, k)[0]; f ? savol(id, f, k) : yop(); };

// ---- pastki varaq
let ish = {};
const varaq = (h, a) => { ish = a; $('varaq').firstElementChild.innerHTML = h; $('varaq').hidden = false; $('varaq').querySelector('input,.b')?.focus({ preventScroll: true }); };
const yop = () => { $('varaq').hidden = true; ish = {}; };
$('varaq').onclick = e => { if (e.target === $('varaq')) return yop(); const b = e.target.closest('[data-a]'); if (b) ish[b.dataset.a]?.(b.dataset.v, b); };
$('varaq').addEventListener('submit', e => { e.preventDefault(); ish.saqla?.(); });
const xatoK = m => { const e = $('varaq').querySelector('.err'); if (e) e.textContent = m || ''; };
const soatdan = s => { const [h, m] = s.split(':').map(Number), t = new Date(); t.setHours(h, m, 0, 0); return t > Date.now() ? t - 864e5 : +t; };
function savol(id, f, k) {
  if (MAYDON[bemor(id).tur][f].muassasa && S.mal) return muassasaTanla(id, f, k);
  const p = bemor(id), m = { ...MAYDON[p.tur][f], v: variantlar(p, f, S.xodim) }, eski = p.d[f], qoy = v => {
    v = String(v).trim(); let x = tekshir(m, f, v, p.d);
    if (!x && f === 'tez_yordam_kelgan_vaqt' && Date.parse(v) > Date.parse(p.vaqt.qabul_vaqt.t)) x = 'Bu vaqt kelish vaqtidan keyin.';
    if (x) return xatoK(x); qosh(p, 'yoz', [{ tur: 'natija', kalit: f, qiymat: v, manba: 'tugma' }]); k ? keyingi(id, k) : yop();
  };
  const op = (m.v || []).map(([q, v]) => `<button type="button" class="b" data-a="t" data-v="${esc(v)}" aria-pressed="${m.tip === 'kop' ? (eski ? JSON.parse(eski).includes(v) : false) : eski === v}">${esc(q)}</button>`).join('');
  const ki = { raqam: `<input id="k" inputmode="decimal" autocomplete="off" aria-label="${esc(m.l)}" placeholder="${m.min}–${m.max} ${esc(m.birlik || '')}" value="${eski && eski !== 'uyqu' ? esc(eski) : ''}">`, bosim: `<input id="k" inputmode="text" autocomplete="off" aria-label="${esc(m.l)}" placeholder="160/90" value="${esc(eski)}">`, matn: `<input id="k" autocomplete="off" aria-label="${esc(m.l)}" value="${esc(eski)}">`, vaqt: `<input id="k" type="time" aria-label="${esc(m.l)}" value="${eski ? hm(eski) : ''}">` }[m.tip] || '';
  varaq(`<h2>${esc(m.l)}</h2><form class="g">${ki}<div class="g2">${op}</div>${m.bosh ? `<button type="button" class="b" data-a="bosh">${esc(m.bosh)}</button>` : ''}<p class="err" role="alert"></p>${ki || m.tip === 'kop' ? '<button class="b katta">Saqlash</button>' : ''}<button type="button" class="b och" data-a="yop">${k ? "Keyin to'ldiraman" : 'Yopish'}</button></form>`, {
    yop, bosh: () => qoy('[]'), t: (v, b) => m.tip === 'kop' ? b.setAttribute('aria-pressed', b.getAttribute('aria-pressed') !== 'true') : qoy(v),
    saqla: () => { if (m.tip === 'kop') return qoy(JSON.stringify([...$('varaq').querySelectorAll('[aria-pressed=true]')].map(b => b.dataset.v)));
      let v = $('k').value.trim(); if (m.tip === 'raqam') v = sonlar(v.toLowerCase()).replace(',', '.'); if (m.tip === 'bosim') v = sonlar(v.toLowerCase()).replace(/^(\d{2,3})\D+(\d{2,3})$/, '$1/$2'); if (m.tip === 'vaqt') { if (!v) return xatoK('Vaqtni kiriting.'); v = new Date(soatdan(v)).toISOString(); } qoy(v); } });
}
function muassasaTanla(id, f, k) {
  const p = bemor(id), t = p.d.muolaja_turi || '', a = S.mal.muassasalar.filter(m => !(/MSKT/.test(t) && !m.mskt) && !(/angiograf|KAG/.test(t) && !m.angio));
  const qoy = v => { const x = tekshir(MAYDON[p.tur][f], f, v); if (x) return xatoK(x); qosh(p, 'yoz', [{ tur: 'natija', kalit: f, qiymat: v, manba: 'tugma' }]); k ? keyingi(id, k) : yop(); };
  const chiq = () => { const q = $('k').value.trim().toLowerCase(), r = a.filter(m => (m.nomi + ' ' + (m.viloyat || '')).toLowerCase().includes(q)); $('mr').innerHTML = r.slice(0, 25).map(m => `<button type="button" class="b" style="text-align:left" data-a="t" data-v="${esc(m.nomi)}">${esc(m.nomi)}<br><small style="font-weight:400">${esc(m.viloyat || '')}</small></button>`).join('') + (r.length > 25 ? `<p class="mut">Yana ${r.length - 25} ta. Nomini yozib qisqartiring.</p>` : '') || "<p class=\"mut\">Mos muassasa topilmadi.</p>"; };
  varaq(`<h2>${esc(MAYDON[p.tur][f].l)}</h2><form class="g"><input id="k" autocomplete="off" aria-label="Muassasani qidirish" placeholder="Nomi yoki viloyati"><p class="err" role="alert" style="min-height:0"></p><div id="mr" class="g" style="max-height:42vh;overflow:auto"></div><button type="button" class="b och" data-a="boshqa">Ro'yxatda yo'q, yozganimcha saqlash</button><button type="button" class="b och" data-a="yop">${k ? "Keyin to'ldiraman" : 'Yopish'}</button></form>`,
    { yop, t: qoy, boshqa: () => qoy($('k').value.trim()), saqla: () => { const b = $('mr').querySelectorAll('.b'); b.length === 1 ? b[0].click() : xatoK("Ro'yxatdan tanlang."); } }); chiq(); $('k').oninput = chiq;
}
function kechik(id, k) {
  const p = bemor(id); const y = ms => { yop(); vaqtYoz(p, k, ms, 'kechikib'); };
  varaq(`<h2>${esc(nom(p.tur, k))}: qachon?</h2><form class="g"><div class="g2">${[5, 10, 15, 30].map(n => `<button type="button" class="b" data-a="d" data-v="${n}">${n} daqiqa oldin</button>`).join('')}</div><label>Aniq vaqt<input id="k" type="time"></label><p class="err" role="alert"></p><button class="b katta">Saqlash</button><button type="button" class="b och" data-a="yop">Yopish</button></form>`,
    { yop, d: n => y(n * 6e4), saqla: () => $('k').value ? y(Date.now() - soatdan($('k').value)) : xatoK('Vaqtni kiriting.') });
}
const tasdiq = (s, m, t, fn) => varaq(`<h2>${esc(s)}</h2><p style="white-space:pre-line">${esc(m)}</p><div class="g"><button class="b katta" data-a="ha">${esc(t)}</button><button class="b och" data-a="yop">Bekor</button></div>`, { yop, ha: () => { yop(); fn(); } });
$('gap').onsubmit = e => {
  e.preventDefault(); const g = $('matn').value.trim(); if (!g) return; const p = bemor(S.ekran), r = tahlil(g, p?.tur || null); if (r.xato) return xabar(r.xato, 1);
  const t = r.yangi || p.tur; const dd = { ...(r.yangi ? {} : p.d) }; for (const [f, v] of Object.entries(r.d)) { const x = tekshir(MAYDON[t][f], f, v, dd); if (x) return xabar(x, 1); dd[f] = v; }
  const bosildi = Date.now(), bor = !r.yangi && r.bosqich && p.vaqt[r.bosqich], vaqtli = r.bosqich && !(bor && !r.kech && Object.keys(r.d).length);
  const L = [r.yangi ? `Yangi bemor: ${r.yangi}` : p.raqam]; if (vaqtli) L.push(`${nom(t, r.bosqich)}: ${hm(bosildi - r.yosh)}${bor ? ` (oldin ${hm(bor.t)})` : ''}`); for (const [f, v] of Object.entries(r.d)) L.push(`${nom(t, f)}: ${v}`);
  tasdiq("To'g'rimi?", L.join('\n'), 'Ha, yozilsin', () => { $('matn').value = ''; const y = Date.now() - bosildi + r.yosh, mb = r.kech ? 'kechikib' : 'matn';
    if (r.yangi) och(r.yangi, y, mb, r.d); else if (vaqtli) vaqtYoz(p, r.bosqich, y, mb, r.d); else qosh(p, 'yoz', Object.entries(r.d).map(([f, v]) => ({ tur: 'natija', kalit: f, qiymat: v, manba: 'matn' }))); });
};

// ---- ekranlar
const otgan = p => { const m = Math.max(0, Math.floor((Date.now() - Date.parse(p.vaqt.qabul_vaqt.t)) / 6e4)); return m < 60 ? m + ' daq' : Math.floor(m / 60) + ' soat ' + m % 60 + ' daq'; };
const qisqa = (tur, f, v) => { const m = MAYDON[tur][f]; if (m.tip === 'kop') { const a = JSON.parse(v); return a.length ? a.map(x => m.v.find(o => o[1] === x)[0]).join(', ') : m.bosh; } if (m.tip === 'vaqt') return hm(v); return m.v?.find(o => o[1] === v)?.[0] ?? v + (m.birlik ? ' ' + m.birlik : ''); };
const holat = () => holat1() + (S.rad_yoz.length ? `<div class="nav"><b>Saqlanmagan yozuvlar</b>${S.rad_yoz.map(r => `<p>${esc(r.raqam)}: ${esc(r.matn)}. ${esc(r.xato)}</p>`).join('')}<button class="b och" data-a="radok">Ko'rib chiqdim</button></div>` : '');
const holat1 = () => S.rad ? `<div class="nav">${esc(S.rad)}</div>` : S.uzildi ? `<div class="nav">Aloqa yo'q. ${S.navbat.length ? S.navbat.length + ' ta yozuv telefonda saqlandi, aloqa tiklansa yuboriladi.' : "Ro'yxat yangilanmagan bo'lishi mumkin."}</div>` : '';
const eski = p => Date.now() - Date.parse(p.vaqt.qabul_vaqt.t) > 864e5;
const oldingi = o => { const q = Object.entries(o.vaqt).filter(([k]) => k !== 'qabul_vaqt').sort((a, b) => Date.parse(a[1].t) - Date.parse(b[1].t)).map(([k, v]) => `${nom(o.tur || 'insult', k)} ${hm(v.t)}`); const d = o.d; return [...q, d.nihss_qabul != null && `NIHSS ${d.nihss_qabul}`, d.qon_bosimi && `bosim ${d.qon_bosimi}`].filter(Boolean).join(', '); };
function royxat() {
  const l = hammasi();
  if (S.xodim && !S.xodim.yozadi) return H.sahifa();
  return `<header><h1>Tezkor qayd<small>${esc(S.xodim ? S.xodim.fio + ', ' + S.xodim.muassasa : '')}</small></h1></header>${holat()}<div class="g"><button class="b katta" data-a="och" data-v="insult">Insult keldi</button><button class="b katta" data-a="och" data-v="infarkt">Infarkt keldi</button></div>
  ${S.yolda.length ? `<h2>Yo'lda, sizga kelmoqda</h2>${S.yolda.map(m => `<div class="yol"><b>${esc(m.raqam)}, ${esc(m.tur)}</b><p class="mut">${esc(m.muassasa)}</p><p class="mut">${esc(oldingi(m))}</p><button class="b" data-a="keldi" data-v="${esc(m.id)}">Yetib keldi</button></div>`).join('')}` : ''}
  <h2>Ochiq kartalar</h2>${l.length ? l.map(p => { const q = BOSQICH[p.tur].filter(b => p.vaqt[b[0]]).at(-1); return `<button class="bemor" data-a="kir" data-v="${esc(p.id)}"><span><b style="color:var(--ink)">${esc(p.raqam)}</b>${esc(q?.[1] || '')}, ${esc(q ? hm(p.vaqt[q[0]].t) : '')}</span>${eski(p) ? '<span class="og">Yakunlanmagan</span>' : `<span class="t">${otgan(p)}</span>`}</button>`; }).join('') : "<p class=\"mut\">Ochiq karta yo'q. Bemor kelganda yuqoridagi tugmani bosing.</p>"}
  <div class="g" style="margin-top:24px"><button class="b och" data-a="skaner">QR skaner</button><button class="b och" data-a="hisobot">Sifat hisoboti</button><button class="b och" data-a="xabar">Telefonga xabar: ${S.xodim?.xabar === false ? "o'chirilgan" : 'yoqilgan'}</button></div>`;
}
const meyorYoz = (p, k) => { const x = meyor(p, k); if (!x) return ''; return x.bajarildi ? `<span class="${x.kech ? 'og' : 'yax'}">${x.n} daqiqada, me'yor ${x.m}</span>` : x.kech ? `<span class="og">Me'yordan ${x.n - x.m} daqiqa o'tdi</span>` : `<span class="mey">Me'yor ${x.m} daqiqa, ${x.m - x.n} qoldi</span>`; };
function karta(p) {
  const n = keyingiBosqich(p, S.xodim), y = yetishmaydi(p);
  return `<header><button class="b kv" data-a="orqa" aria-label="Orqaga">‹</button><h1>${esc(p.raqam)}<small>${esc(p.tur)}, kelganiga ${otgan(p)}</small></h1></header>${holat()}${n ? `<button class="b katta" data-a="bos" data-v="${n[0]}">${esc(n[1])}</button><p style="margin:6px 0 0">${meyorYoz(p, n[0])}</p>` : ''}${n && Object.values(NUQTA).some(q => q.k.includes(n[0])) ? '<button class="b och" style="margin-top:8px" data-a="skaner">QR skaner bilan</button>' : ''}${p.oldingi ? `<h2>Jo'natgan muassasa</h2><p class="mut">${esc(p.oldingi.muassasa)}, ${esc(p.oldingi.raqam)}</p><p class="mut">${esc(oldingi({ ...p.oldingi, tur: p.oldingi.tur || p.tur }))}</p>` : ''}
  <h2>Bosqichlar</h2>${BOSQICH[p.tur].filter(b => p.vaqt[b[0]] || !(S.xodim?.angiografiya_bor === false && /^(pci|trombektomiya)_/.test(b[0]))).map(([k, l, fs]) => { const e = p.vaqt[k];
    return `<div class="q"><b>${esc(l)}</b>${e ? `<span class="t">${hm(e.t)}</span><button class="kech" data-a="kech" data-v="${k}">Tuzatish</button>` : `<button class="kech" data-a="bos" data-v="${k}">Hozir</button><button class="kech" data-a="kech" data-v="${k}">Kechikib</button>`}<div class="n">${n?.[0] === k ? '' : meyorYoz(p, k)}${fs.filter(f => kerakmi(p.tur, f, p.d, p.vaqt) && (e || p.d[f] != null && f !== 'muolaja_turi')).map(f => `<button class="chip ${p.d[f] == null ? 'yoq' : ''}" data-a="savol" data-v="${f}">${esc(nom(p.tur, f))}${p.d[f] == null ? '' : ': <b>' + esc(qisqa(p.tur, f, p.d[f])) + '</b>'}</button>`).join('')}${e?.manba === 'qr' ? '<span class="yax">QR bilan</span>' : ''}${ogohlar(p, k).map(o => `<span class="og">${esc(o)}</span>`).join('')}</div></div>`; }).join('')}
  <h2>Reestr kartasi</h2><p class="mut">${y.length ? `${y.length} ta maydon qoldi.` : "Hammasi to'ldirildi."}</p><div class="g"><button class="b" data-a="shaxs">Shaxsiy ma'lumot va yakunlash</button><button class="b och" data-a="bekor">Oxirgi yozuvimni bekor qilish</button></div>
  <h2>O'zgarishlar tarixi</h2>${p.tarix.map(t => `<p class="mut">${hm(t.at)}, ${esc(t.kim)}: ${esc(nom(p.tur, t.kalit))} ${t.tur === 'bekor' ? 'bekor qilindi' : esc(t.tur === 'vaqt' ? hm(t.t) : qisqa(p.tur, t.kalit, t.qiymat))} (${esc(t.manba)})</p>`).join('')}<button class="b xavf" data-a="yopk">Xato ochilgan kartani yopish</button>`;
}
function shaxsForma(id) {
  const p = bemor(id), s = p.shaxs || {}, kl = yetishmaydi(p).filter(f => MAYDON[p.tur][f]), D = { fuqarolik: "O'zbekiston", ...s };
  const sel = (f, a, v) => `<label>${esc(SHAXS[f].l)}<select id="s_${f}"><option value=""></option>${a.map(x => `<option ${x === v ? 'selected' : ''}>${esc(x)}</option>`).join('')}</select></label>`;
  varaq(`<h2>${esc(p.raqam)}: yakunlash</h2>${kl.length ? `<p class="mut">Avval shularni to'ldiring:</p><div class="n" style="display:flex;flex-wrap:wrap;gap:6px;margin-bottom:12px">${kl.map(f => `<button class="chip yoq" data-a="kl" data-v="${f}">${esc(nom(p.tur, f))}</button>`).join('')}</div>` : ''}<form class="g">
  ${['kt_no', 'fio'].map(f => `<label>${SHAXS[f].l}<input id="s_${f}" autocomplete="off" value="${esc(D[f])}"></label>`).join('')}<label>${esc(SHAXS.tugilgan_sana.l)}<input id="s_tugilgan_sana" type="date" value="${esc(D.tugilgan_sana)}"></label>${sel('jins', ['Erkak', 'Ayol'], D.jins)}
  <div class="g2">${['vazn', 'boy'].map(f => `<label>${esc(SHAXS[f].l)}, ${SHAXS[f].birlik}<input id="s_${f}" inputmode="decimal" autocomplete="off" value="${esc(D[f])}"></label>`).join('')}</div>${sel('fuqarolik', ["O'zbekiston", 'Chet el'], D.fuqarolik)}<div id="uz" class="g">${sel('yashash_viloyat', Object.keys(HUDUD), D.yashash_viloyat)}${sel('yashash_tuman', HUDUD[D.yashash_viloyat] || [], D.yashash_tuman)}</div><label id="chet">Davlati<input id="s_chet_el_davlati" autocomplete="off" value="${esc(D.chet_el_davlati)}"></label>
  ${sel('shifokor_fio', (S.mal?.shifokorlar || []).map(x => x.fio), D.shifokor_fio)}<label>${SHAXS.shifokor_tel.l}<input id="s_shifokor_tel" type="tel" autocomplete="off" placeholder="+998 90 123 45 67" value="${esc(D.shifokor_tel)}"></label>
  <p class="err" role="alert"></p><button class="b">Saqlash</button><button type="button" class="b katta" data-a="yak">Reestrga yozish</button><button type="button" class="b och" data-a="yop">Yopish</button></form>`, {
    yop, kl: async f => { if (await saq(true)) savol(id, f); }, saqla: async () => { if (await saq()) { yop(); xabar('Saqlandi'); } },
    yak: async () => { if (!await saq()) return; const q = yetishmaydi(bemor(id)); if (q.length) return xatoK("To'ldirilmagan: " + q.map(f => nom(p.tur, f)).join(', ') + '.');
      const yoz = async tasdiqli => { try { const j = await sorov({ amal: 'yakunla', id, tasdiq: tasdiqli }); if (j.tasdiq) return tasdiq('Tekshiring', j.tasdiq, 'Ha, yozilsin', () => yoz(true)); delete S.srv[id]; S.ekran = null; saqla(); yop(); chiz(); xabar(`${p.raqam} reestrga yozildi`); } catch (e) { $('varaq').hidden ? xabar(e.message, 1) : xatoK(e.message); } }; await yoz(false); } });
  const saq = async qisman => { const o = {}; for (const f of Object.keys(SHAXS)) { const v = $('s_' + f).value.trim(); if (v && v !== s[f]) { const x = tekshir(SHAXS[f].tip === 'hudud' ? { l: SHAXS[f].l, tip: 'matn' } : SHAXS[f], f, v.replace(',', f === 'vazn' ? '.' : ',')); if (x && !qisman) { xatoK(x); return false; } if (!x) o[f] = f === 'vazn' ? v.replace(',', '.') : v; } }
    try { await yubor(); if (S.navbat.length) throw new Error("Aloqa yo'q. Yakunlash uchun internet kerak."); if (Object.keys(o).length) S.srv[id] = (await sorov({ amal: 'shaxs', id, shaxs: o })).bemor; Object.assign(s, o); chiz(); return true; } catch (e) { xatoK(e.message); return false; } };
  const kor = () => { const c = $('s_fuqarolik').value === 'Chet el'; $('uz').hidden = c; $('uz').style.display = c ? 'none' : ''; $('chet').style.display = c ? '' : 'none'; }; kor(); $('s_fuqarolik').onchange = kor;
  $('s_shifokor_fio').onchange = e => { $('s_shifokor_tel').value = S.mal?.shifokorlar.find(x => x.fio === e.target.value)?.tel || ''; };
  $('s_yashash_viloyat').onchange = e => { $('s_yashash_tuman').innerHTML = '<option value=""></option>' + (HUDUD[e.target.value] || []).map(x => `<option>${esc(x)}</option>`).join(''); };
}
$('ilova').onclick = async e => {
  const b = e.target.closest('[data-a]'); if (!b) return; const v = b.dataset.v, id = asl(S.ekran), p = bemor(id);
  if (b.dataset.a.startsWith('h_')) return H.bos(b.dataset.a.slice(2), v);
  switch (b.dataset.a) {
    case 'och': return och(v); case 'kir': S.ekran = v; chiz(); return scrollTo(0, 0); case 'orqa': S.ekran = null; return chiz();
    case 'keldi': return qabulQil(S.yolda.find(m => m.id === v)); case 'skaner': return skaner(id); case 'hisobot': return H.och();
    case 'radok': S.rad_yoz = []; saqla(); return chiz();
    case 'xabar': try { S.xodim.xabar = (await sorov({ amal: 'xabar', yoq: S.xodim.xabar === false })).xabar; chiz(); xabar(S.xodim.xabar ? 'Yangi bemor haqida xabar keladi' : 'Yangi bemor haqida xabar kelmaydi'); } catch (x) { xabar(x.message, 1); } return;
    case 'bos': return vaqtYoz(p, v); case 'kech': return kechik(id, v); case 'savol': return savol(id, v); case 'shaxs': return shaxsForma(id);
    case 'yopk': return tasdiq('Kartani yopasizmi?', `${p.raqam} ro'yxatdan chiqadi va reestrga yozilmaydi.`, 'Ha, yopilsin', async () => { try { await yubor(); await sorov({ amal: 'yop', id }); delete S.srv[id]; S.ekran = null; saqla(); chiz(); } catch (x) { xabar(x.message, 1); } });
    case 'bekor': try { await yubor(); if (S.navbat.length) throw new Error("Bekor qilish uchun internet kerak."); S.srv[id] = (await sorov({ amal: 'bekor', id, sorov: uid() })).bemor; saqla(); chiz(); xabar('Bekor qilindi'); } catch (x) { xabar(x.message, 1); }
  }
};
const orqaga = () => { if (S.ekran) S.ekran = null; else S.sahifa = null; yop(); chiz(); };
const H = hisobot({ S, $, esc, sorov, varaq, yop, xatoK, xabar, tasdiq, hm, chiz: () => chiz(), holat, tg: () => tg });
function chiz() { const p = S.ekran && bemor(S.ekran); if (S.ekran && !p) { S.ekran = null; } $('ilova').innerHTML = S.rad && !S.xodim ? `<header><h1>Tezkor qayd</h1></header>${holat()}` : p ? karta(p) : S.sahifa ? H.sahifa() : royxat(); $('past').hidden = !!(S.rad && !S.xodim) || !p && (S.sahifa || S.xodim && !S.xodim.yozadi); tg.BackButton?.[p || S.sahifa ? 'show' : 'hide'](); }

async function boshla() {
  for (let i = 0; i < 50 && !window.Telegram?.WebApp; i++) await new Promise(r => setTimeout(r, 100));
  tg = window.Telegram?.WebApp; if (!tg?.initData) { $('ilova').innerHTML = '<header><h1>Tezkor qayd</h1></header><p>Bu ilova Telegram botidan ochiladi.</p>'; return; }
  tg.ready(); tg.expand(); const mavzu = () => document.documentElement.classList.toggle('dark', tg.colorScheme === 'dark'); mavzu(); tg.onEvent('themeChanged', mavzu); tg.BackButton?.onClick(orqaga);
  kalit = 'tz:' + (tg.initDataUnsafe?.user?.id || ''); S.navbat = xot.ol(kalit + ':navbat', []); S.rad_yoz = xot.ol(kalit + ':rad', []); S.srv = Object.fromEntries(xot.ol(kalit + ':srv', []).map(p => [p.id, p])); chiz();
  await yangila(); const sp = tg.initDataUnsafe?.start_param, t = sp && hammasi().find(p => p.raqam === sp); if (t) { S.ekran = t.id; chiz(); }
  addEventListener('online', yangila); document.addEventListener('visibilitychange', () => document.hidden || yangila()); setInterval(() => document.hidden || yangila(), 10000);
}
boshla();
