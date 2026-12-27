// Yozilgan yoki aytib yozdirilgan gapdan bosqich, vaqt va natijani ajratadi.
import { MAYDON } from './savollar.mjs';
const NUM = { bir: 1, ikki: 2, uch: 3, "to'rt": 4, besh: 5, olti: 6, yetti: 7, sakkiz: 8, "to'qqiz": 9, "o'n": 10, yigirma: 20, "o'ttiz": 30, qirq: 40, ellik: 50, oltmish: 60, yetmish: 70, sakson: 80, "to'qson": 90, yuz: 100 };
const CY = { а: 'a', б: 'b', в: 'v', г: 'g', д: 'd', е: 'e', ё: 'yo', ж: 'j', з: 'z', и: 'i', й: 'y', к: 'k', л: 'l', м: 'm', н: 'n', о: 'o', п: 'p', р: 'r', с: 's', т: 't', у: 'u', ф: 'f', х: 'x', ц: 'ts', ч: 'ch', ш: 'sh', ъ: "'", ь: '', э: 'e', ю: 'yu', я: 'ya', ў: "o'", қ: 'q', ғ: "g'", ҳ: 'h', ы: 'i' };
export const sonlar = s => { const o = []; let c = null; for (const w of s.split(/\s+/)) { const v = NUM[w]; if (!v) { if (c != null) o.push(c); c = null; o.push(w); continue; } if (c == null) c = v; else if (v === 100 && c < 10) c *= 100; else if (v < 100 && c % 100 === 0 || v < 10 && c % 10 === 0) c += v; else { o.push(c); c = v; } } if (c != null) o.push(c); return o.join(' '); };
const MAP = { insult: { kt: 'kt_vaqti', tl: 'trombolizis_vaqti', te: 'trombektomiya_vaqti', pci: 'trombektomiya_vaqti', nk: 'korik' }, infarkt: { ekg: 'ekg_vaqti_ts', tl: 'tlt_vaqt', pci: 'pci_vaqt', lab: 'lab', nk: 'korik' } };
// tur: tanlangan bemorning turi yoki null. Natija: {xato} yoki {yangi?, bosqich?, d, yosh?}
export function tahlil(gap, tur, endi = Date.now()) {
  let s = gap.toLowerCase().replace(/[ʻʼ‘’`´]/g, "'").replace(/[а-яёўқғҳ]/g, c => CY[c] ?? c), x; const d = {};
  if (/\w(madi|mayapti|mayapmiz|maydi|magan|masin)\b|\bemas\b|yo'q/.test(s)) return { xato: 'Inkor gap. Hech narsa yozilmadi.' };
  s = sonlar(s.replace(/,/g, ' '));
  const ol = (re, fn) => { if (x = s.match(re)) { fn(x); s = s.replace(re, ' '); } };
  ol(/(?:qon )?bosim\S*\s*(\d{2,3})\s*(?:ga|\/|na|ustiga)?\s*(\d{2,3})/, x => d.qon_bosimi = x[1] + '/' + x[2]); ol(/puls\S*\s*(\d{2,3})/, x => d.puls = x[1]);
  ol(/(?:nihss|nihs|nixss)\D{0,5}(\d{1,2})/, x => d.nihss_qabul = x[1]); ol(/(?:gcs|glazgo)\D{0,5}(\d{1,2})/, x => d.gcs_bali = x[1]);
  ol(/killip\s*(\d|iv|i{1,3})\b/, x => { const n = { 1: 0, 2: 1, 3: 2, 4: 3, i: 0, ii: 1, iii: 2, iv: 3 }[x[1]]; if (n != null) d.killip = MAYDON.infarkt.killip.v[n][1]; });
  if (/gemorra/.test(s)) d.insult_turi = 'Gemorragik insult'; else if (/ishemi[kc]/.test(s)) d.insult_turi = 'Ishemik insult'; else if (/\btia\b/.test(s)) d.insult_turi = 'TIA (Tranzitor ishemik ataka)';
  if (/\bnstemi\b/.test(s)) d.infarkt_turi = "O'KS ST elevatsiyasiz (NSTEMI)"; else if (/\bstemi\b/.test(s)) d.infarkt_turi = "O'KS ST elevatsiya bilan (STEMI)";
  ol(/\bm\s?([1-4])\b/, x => { d.mskt_angiografiya = 'Ha'; d.okklyuziya_segmenti = 'M' + x[1]; }); ol(/troponin\S*\s*(yuqori|normal)/, x => d.troponin = x[1] === 'yuqori' ? 'Yuqori' : 'Normal');
  if (/mskt/.test(s)) d.tasvir_turi = 'MSKT'; else if (/\bmrt\b/.test(s)) d.tasvir_turi = 'MRT';
  const k = [];
  if (/\bkt\b|\bk t\b|ka ?te\b|mskt|\bmrt\b|tomogra/.test(s)) k.push('kt'); if (/\bekg\b|e ?ka ?ge|kardiogra/.test(s)) k.push('ekg'); if (/trombol|\btlt\b/.test(s)) k.push('tl'); const te = /trombe[kc]/.test(s); if (te) k.push('te');
  if (!te && /stent|\bpci\b|angioplas|\bkag\b|\bangiografiya/.test(s.replace(/mskt.angiografiya/g, ''))) k.push('pci'); if (/laborator|analiz/.test(s)) k.push('lab'); if (/(nevrolog|kardiolog)\S* ko'r/.test(s)) k.push('nk');
  const ot = /insult/.test(s.replace(/ishemi[kc] insult|gemorra\S* insult/g, '')) ? 'insult' : /infarkt/.test(s) ? 'infarkt' : null, keldi = /keldi|kelgan|kelindi|yangi|keltir/.test(s);
  let yosh = 0, m, aniq = false;
  if (/yarim soat (oldin|avval)/.test(s)) { yosh = 18e5; aniq = true; }
  else if (m = s.match(/(\d+)\s*(daqiqa|minut|min|soat)\S*\s*(oldin|avval)/)) { yosh = m[1] * (m[2] === 'soat' ? 36e5 : 6e4); aniq = true; }
  else if ((m = s.match(/\b(\d{1,2})[:.](\d{2})\b/) || s.match(/soat (\d{1,2}) (\d{1,2})\b/)) && m[1] < 24 && m[2] < 60) { const t = new Date(endi); t.setHours(m[1], m[2], 0, 0); yosh = endi - t; if (yosh < 0) yosh += 864e5; aniq = true; if (yosh > 432e5) return { xato: 'Bu vaqt kelajakda ko\'rinadi.' }; }
  else if (/oldin|avval|soat|\d/.test(s)) return { xato: 'Raqam yoki vaqt tushunarsiz. Masalan: "KT 14:20 da" yoki "10 daqiqa oldin".' };
  if (yosh > 864e5) return { xato: 'Vaqt 24 soatdan eski.' };
  if (k.length > 1) return { xato: 'Bir nechta bosqich bor. Har birini alohida yozing.' };
  const yangi = !k.length && keldi && ot || null, t = yangi || tur;
  if (!t) return { xato: 'Avval bemorni tanlang.' };
  if (!yangi && ot && ot !== tur) return { xato: `Tanlangan bemor ${tur} bemori.` };
  const bosqich = yangi ? 'qabul_vaqt' : k.length ? MAP[t][k[0]] : null;
  if (k.length && !bosqich) return { xato: `Bu bosqich ${t} kartasida yo'q.` };
  for (const f of Object.keys(d)) if (!MAYDON[t][f]) return { xato: `${MAYDON.insult[f]?.l || MAYDON.infarkt[f]?.l} ${t} kartasida yo'q.` };
  if (!bosqich && !Object.keys(d).length) return { xato: 'Tushunilmadi. Masalan: "KT qilindi, ishemik insult, M1".' };
  return { yangi, bosqich, d, yosh, kech: aniq };
}
