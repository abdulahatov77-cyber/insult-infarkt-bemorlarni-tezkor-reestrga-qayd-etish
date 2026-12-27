// Bosqichlar, maydonlar va tekshiruvlar. Mini App ham, server ham shu fayldan foydalanadi.
const T = (l, ...v) => ({ l, tip: 'tanlov', v: v.map(x => Array.isArray(x) ? x : [x, x]) });
const N = (l, min, max, birlik = '') => ({ l, tip: 'raqam', min, max, birlik });
const OTK = "Boshqa muassasaga o'tkazildi";
const TLT = 'Serebral angiografiya + Trombolitik terapiya (TLT, trombolizis)', TLTK = 'Faqat trombolitik terapiya (TLT)';
export const HA = "Ha – o'tkazildi", KAG = 'Faqat KAG (diagnostik koronar angiografiya)';
export const ASPECTS = ['c', 'l', 'ic', 'i', 'm1', 'm2', 'm3', 'm4', 'm5', 'm6'];
const umumiy = {
  murojaat_yoli: T('Qanday keldi', ['Tez yordam', 'Tez tibbiy yordam bilan'], ["O'zi keldi", "O'z murojaati bilan"], ['Poliklinika', "Poliklinika yo'llanmasi bilan"], 'Boshqa muassasadan'),
  yuborgan_muassasa: { l: 'Qaysi muassasadan', tip: 'matn' },
  tez_yordam_kelgan_vaqt: { l: 'Tez yordam yetib kelgan vaqt', tip: 'vaqt' },
  qon_bosimi: { l: 'Qon bosimi', tip: 'bosim' },
  birlamchi_yoki_takroriy: T('Birlamchi yoki takroriy', 'Birlamchi', 'Takroriy'),
  aha_bali: N('Savolnoma bali', 0, 18),
  otkazilgan_muassasa: { l: "Qaysi muassasaga o'tkazildi", tip: 'matn' },
  reperfuziya_rad_sababi: T('Reperfuziya nega qilinmadi', "Qarshi ko'rsatma bor", "Preparat yo'q", 'Angiografiya zali / jamoa mavjud emas', 'Bemor yoki qarindoshlari rad etdi', "Boshqa markazga yo'naltirildi", "Transport imkoniyati yo'q", "Vaqt oynasi o'tgan (aniqlashtirildi)", 'Boshqa sabab'),
};
export const MAYDON = {
  insult: { ...umumiy,
    simptom_soat: { ...N('Simptom boshlanganiga necha soat', 1, 999, 'soat'), v: [['Uyquda boshlangan', 'uyqu']] },
    puls: N('Puls', 20, 300), nihss_qabul: N('NIHSS', 0, 42), gcs_bali: N('Glazgo (GCS)', 3, 15),
    tasvir_turi: T('Tekshiruv turi', 'MSKT', 'MRT'),
    tasvir_yoq_sababi: T("KT/MSKT nega qilinmadi", "Muassasada uskuna yo'q", 'Uskuna ishlamayapti', "Bemor ahvoli og'ir", 'Boshqa muassasaga yuborildi', 'Bemor yoki yaqinlari rad etdi', 'Boshqa sabab'),
    insult_turi: T('Insult turi', ['Ishemik', 'Ishemik insult'], ['Gemorragik', 'Gemorragik insult'], ['TIA', 'TIA (Tranzitor ishemik ataka)']),
    mskt_angiografiya: T('MSKT angiografiya qilindimi', 'Ha', "Yo'q"),
    okklyuziya_segmenti: T('Okklyuziya segmenti', 'M1', 'M2', 'M3', 'M4', ['Aniqlanmadi', 'Okklyuziya aniqlanmadi']),
    aspects: { l: 'ASPECTS: zararlangan sohalar', tip: 'kop', bosh: "O'zgarish yo'q (10 ball)", v: ASPECTS.map(a => [a.toUpperCase(), a]) },
    xavf_omil: { l: 'Xavf omillari', tip: 'kop', v: ['Arterial gipertenziya', 'Qandli diabet', 'Yurak aritmiyasi', 'Yurak ishemik kasalligi', 'Avvalgi insult / TIA', 'Chekish', 'Spirtli ichimlik', 'Semizlik', 'Dislipidemiya', 'Irsiy moyillik (qarindoshlarda insult)', "COVID-19 o'tkazgan"].map(x => [x, x]) },
    muolaja_turi: T('Muolaja turi', 'Medikamentoz (konservativ) davo', 'Faqat serebral angiografiya', ['Trombolizis', TLT], ['Tromboaspiratsiya', 'Serebral angiografiya + tromboaspiratsiya'], ['Tromboekstraksiya', 'Serebral angiografiya + tromboekstraksiya (mexanik trombektomiya)'], ['Aspiratsiya + ekstraksiya', 'Kombinatsiyalangan muolaja: tromboaspiratsiya + tromboekstraksiya'], ['Stentlash', 'Serebral angiografiya + stentlash'], ['Ballon (TLBAP)', 'Serebral angiografiya + transluminal ballon angioplastika (TLBAP)'], ['Gemorragik: jarrohlik', "Gemorragik insult bo'yicha jarrohlik amaliyoti"], ["O'tkazildi: MSKT uchun", OTK + ' — MSKT (tekshiruv) uchun'], ["O'tkazildi: angiografiya uchun", OTK + ' — angiografiya va endovaskulyar muolaja uchun'], ["O'tkazildi: stabillashgandan so'ng", OTK + " — stabillashgandan so'ng davolash uchun"], ["O'tkazildi: boshqa sabab", OTK + ' — boshqa sabab']),
  },
  infarkt: { ...umumiy,
    simptom_soat: N('Simptom boshlanganiga necha soat', 1, 999, 'soat'), puls: N('Puls', 20, 300),
    ekg_natija: T('EKG natijasi', "ST ko'tarilishi", 'ST pasayishi', ['Yangi LBBB', 'Yangi chap blokada (LBBB)'], ['Patologik Q', "Patologik Q to'lqini"], 'T inversiya', 'Taxikardiya/aritmiya', 'AV blokada', "O'zgarishsiz"),
    infarkt_turi: T('Tashxis', ['STEMI', "O'KS ST elevatsiya bilan (STEMI)"], ['NSTEMI', "O'KS ST elevatsiyasiz (NSTEMI)"], ['AMI', "O'tkir miokard infarkti (AMI)"]),
    killip: T('Killip', ['I', "Killip I (yo'q)"], ['II', 'Killip II (yengil)'], ['III', "Killip III (o'pka shishi)"], ['IV', 'Killip IV (kardiogen shok)']),
    grace_bali: N('GRACE bali', 1, 372),
    troponin: T('Troponin', 'Normal', 'Yuqori', "O'lchanmagan"), kkfmb: T('KFK-MB', 'Normal', 'Yuqori', "O'lchanmagan"),
    xavf_omil: { l: 'Xavf omillari', tip: 'kop', v: ['Arterial gipertenziya', 'Qandli diabet', 'Chekish', 'Dislipidemiya', 'Semizlik (BMI ≥30)', 'Oilaviy YIK', "Oldin o'tkazilgan MI", 'Insult/TIA anamnezi', 'COVID-19', 'Spirtli ichimlik', 'Yurak aritmiyasi', 'Xavf omili aniqlanmadi'].map(x => [x, x]) },
    muolaja_turi: T('Muolaja turi', ['Stentlash (PCI)', 'KAG + stentlash (PCI)'], ['Ballon (TLBAP)', 'KAG + ballon angioplastika (TLBAP)'], ['Faqat KAG', KAG], ['KAG + trombolizis', 'KAG + trombolitik terapiya (TLT)'], ['Faqat trombolizis', TLTK], ['Trombolizis, keyin stent', 'TLT + KAG + stentlash (Rescue PCI)'], ['Trombolizis, keyin ballon', 'TLT + KAG + ballon angioplastika (Rescue TLBAP)'], 'Medikamentoz davo', ["O'tkazildi: angiografiya uchun", OTK + ' — KAG/angiografiya uchun'], ["O'tkazildi: stabillashgandan so'ng", OTK + " — stabillashgandan so'ng davolash uchun"], ["O'tkazildi: boshqa sabab", OTK + ' — boshqa sabab']),
    angio_natija: T('Angiografiya natijasi', ["Ahamiyatli stenoz yo'q", "Gemodinamik ahamiyatli stenoz yo'q"], ['LM zararlanishi', 'Chap asosiy magistral (LM) zararlanishi'], ["Ko'p tomirli", "Ko'p tomirli diffuz zararlanishi"], "To'liq okklyuziya", ['AKSH tavsiya', 'Operativ davo (AKSH) tavsiya etildi']),
  },
};
const KELDI = ['qabul_vaqt', 'Bemor keldi', ['murojaat_yoli', 'yuborgan_muassasa', 'tez_yordam_kelgan_vaqt', 'simptom_soat', 'qon_bosimi', 'puls']];
export const BOSQICH = {
  insult: [KELDI, ['korik', "Nevrolog ko'rdi", ['nihss_qabul', 'gcs_bali', 'birlamchi_yoki_takroriy']],
    ['kt_vaqti', "KT/MSKT o'tkazildi", ['tasvir_turi', 'insult_turi', 'mskt_angiografiya', 'okklyuziya_segmenti', 'aspects']],
    ['trombolizis_vaqti', 'Trombolizis boshlandi', []], ['trombektomiya_vaqti', 'Trombektomiya boshlandi', ['muolaja_turi']]],
  infarkt: [KELDI, ['ekg_vaqti_ts', "EKG o'tkazildi", ['ekg_natija', 'infarkt_turi']],
    ['korik', "Kardiolog ko'rdi", ['killip', 'grace_bali', 'birlamchi_yoki_takroriy']], ['lab', 'Laboratoriya javobi keldi', ['troponin', 'kkfmb']],
    ['tlt_vaqt', 'Trombolizis boshlandi', []], ['pci_vaqt', 'Angiografiya boshlandi', ['muolaja_turi', 'angio_natija']]],
};
export const SHAXS = {
  kt_no: { l: 'Kasallik tarixi №', tip: 'matn' }, fio: { l: 'F.I.Sh.', tip: 'matn' }, tugilgan_sana: { l: "Tug'ilgan sana", tip: 'sana' },
  jins: T('Jinsi', 'Erkak', 'Ayol'), vazn: N('Vazn', 2, 350, 'kg'), boy: N("Bo'y", 100, 230, 'sm'),
  fuqarolik: T('Fuqaroligi', "O'zbekiston", 'Chet el'), chet_el_davlati: { l: 'Davlati', tip: 'matn' },
  yashash_viloyat: { l: 'Yashash viloyati', tip: 'hudud' }, yashash_tuman: { l: 'Yashash tumani', tip: 'hudud' },
};
export const nom = (tur, k) => BOSQICH[tur].find(b => b[0] === k)?.[1] || MAYDON[tur][k]?.l || SHAXS[k]?.l || k;
const soat = d => d.simptom_soat === 'uyqu' ? null : +d.simptom_soat || null;
const otkaz = d => (d.muolaja_turi || '').startsWith(OTK);

// Maydon hozirgi holatda so'raladimi
export function kerakmi(tur, f, d, v = {}) {
  switch (f) {
    case 'yuborgan_muassasa': return d.murojaat_yoli === 'Boshqa muassasadan';
    case 'tez_yordam_kelgan_vaqt': return d.murojaat_yoli === 'Tez tibbiy yordam bilan';
    case 'tasvir_turi': return !!v.kt_vaqti;
    case 'tasvir_yoq_sababi': return tur === 'insult' && !v.kt_vaqti;
    case 'mskt_angiografiya': return !!v.kt_vaqti && d.insult_turi === 'Ishemik insult';
    case 'okklyuziya_segmenti': case 'aspects': return !!v.kt_vaqti && d.insult_turi === 'Ishemik insult' && d.mskt_angiografiya === 'Ha';
    case 'grace_bali': return /NSTEMI/.test(d.infarkt_turi || '');
    case 'angio_natija': return d.muolaja_turi === KAG;
    case 'otkazilgan_muassasa': return otkaz(d);
    case 'reperfuziya_rad_sababi': {
      const s = soat(d); if (!s || !d.muolaja_turi) return false;
      const m = d.muolaja_turi.toLowerCase();
      if (tur === 'insult') return d.insult_turi === 'Ishemik insult' && s <= 4 && !v.trombolizis_vaqti && !v.trombektomiya_vaqti && !/tlt|trombolit|tromboekstr|tromboaspir/.test(m);
      return /\(STEMI\)/.test(d.infarkt_turi || '') && s <= 12 && !v.pci_vaqt && !v.tlt_vaqt && !/stent|pci|tlt|trombolit/.test(m);
    }
    default: return true;
  }
}
// Trombolizisdan keyin avtomatik qo'yilgan muolaja trombektomiya/angiografiyada qayta so'raladi
const avtoMi = d => d.muolaja_turi === TLT || d.muolaja_turi === TLTK;
export function kutilayotgan(p, k) {
  const v = p.vaqt; return BOSQICH[p.tur].find(b => b[0] === k)[2].filter(f => kerakmi(p.tur, f, p.d, v) && (p.d[f] == null || f === 'muolaja_turi' && avtoMi(p.d)));
}
export const avtoMuolaja = (tur, k, d) => d.muolaja_turi ? null : k === 'trombolizis_vaqti' ? TLT : k === 'tlt_vaqt' ? TLTK : null;
export function yetishmaydi(p) {
  const d = p.d, s = p.shaxs || {}, r = [];
  const fs = [...new Set([...BOSQICH[p.tur].filter(b => !/tromb|tlt|pci/.test(b[0])).flatMap(b => b[2]), ...(p.tur === 'insult' ? ['tasvir_yoq_sababi'] : []), 'xavf_omil', 'aha_bali', 'muolaja_turi', ...(p.tur === 'infarkt' ? ['angio_natija'] : []), 'otkazilgan_muassasa', 'reperfuziya_rad_sababi'])];
  for (const f of fs) if (kerakmi(p.tur, f, d, p.vaqt) && d[f] == null && f !== 'okklyuziya_segmenti') r.push(f);
  for (const f of ['kt_no', 'fio', 'tugilgan_sana', 'jins', 'vazn', 'boy', 'fuqarolik']) if (!s[f]) r.push(f);
  if (s.fuqarolik) for (const f of s.fuqarolik === 'Chet el' ? ['chet_el_davlati'] : ['yashash_viloyat', 'yashash_tuman']) if (!s[f]) r.push(f);
  return r;
}
export function tekshir(m, f, x, d = {}) {
  const s = String(x ?? '').trim();
  if (!m) return "Noma'lum maydon.";
  if (s.length > 300) return `${m.l}: juda uzun.`;
  if (m.tip === 'raqam' && !(m.v?.some(o => o[1] === s)) && !(/^\d{1,4}(\.\d)?$/.test(s) && +s >= m.min && +s <= m.max)) return `${m.l} ${m.min} dan ${m.max} gacha bo'lishi kerak.`;
  if (m.tip === 'tanlov' && !m.v.some(o => o[1] === s)) return `${m.l}: noto'g'ri javob.`;
  if (m.tip === 'kop') { try { const a = JSON.parse(s); if (!Array.isArray(a) || a.some(y => !m.v.some(o => o[1] === y)) || !a.length && !m.bosh) return `${m.l}: kamida bittasini tanlang.`; } catch { return `${m.l}: noto'g'ri javob.`; } }
  if (m.tip === 'bosim') { const [, a, b] = s.match(/^(\d{2,3})\/(\d{2,3})$/) || []; if (!(a >= 50 && a <= 300 && b >= 30 && b <= 200 && +b < +a)) return "Qon bosimi noto'g'ri. Masalan: 160/90."; }
  if (m.tip === 'matn' && s.length < 2 && f !== 'kt_no' || !s) return `${m.l} kiritilmagan.`;
  if (f === 'fio' && (!/^[\p{L}'ʻʼ‘’`.\- ]+$/u.test(s) || !/\s/.test(s))) return 'F.I.Sh. ni to\'liq, faqat harflar bilan yozing.';
  if (m.tip === 'sana') { const t = Date.parse(s + 'T00:00:00Z'); if (!/^\d{4}-\d\d-\d\d$/.test(s) || !(t > Date.now() - 125 * 31557600000 && t < Date.now() - 31557600000)) return `${m.l} noto'g'ri.`; }
  if (m.tip === 'vaqt') { const t = Date.parse(s); if (!(t <= Date.now() + 6e4 && t > Date.now() - 7 * 864e5)) return `${m.l} noto'g'ri.`; }
  if (f === 'nihss_qabul' || f === 'gcs_bali') { const n = f === 'nihss_qabul' ? s : d.nihss_qabul, g = f === 'gcs_bali' ? s : d.gcs_bali; if (n != null && g != null && +g <= 8 && +n < 7) return `Glazgo ${g} va NIHSS ${n} bir-biriga zid. Qayta tekshiring.`; }
  return null;
}
export function ogohlar(p, k) {
  const e = p.vaqt[k], o = []; if (!e) return o;
  const t = Date.parse(e.t), at = Date.parse(e.at), q = p.vaqt.qabul_vaqt;
  if (at - t > 12e4) o.push('Kechikib kiritilgan');
  if (k !== 'qabul_vaqt' && q && t < Date.parse(q.t)) o.push('Kelish vaqtidan oldin');
  if (Object.entries(p.vaqt).some(([j, x]) => j !== k && at - Date.parse(x.at) >= 0 && at - Date.parse(x.at) < 2e4)) o.push('Ketma-ket bosilgan');
  if (k === 'trombolizis_vaqti' && p.d.insult_turi === 'Gemorragik insult') o.push('Gemorragik insult belgilangan');
  if (k === 'trombolizis_vaqti' && !(p.vaqt.kt_vaqti && Date.parse(p.vaqt.kt_vaqti.t) <= t)) o.push("Undan oldin KT vaqti yo'q");
  if (k === 'ekg_vaqti_ts' && p.d.ekg_natija === "ST ko'tarilishi" && /NSTEMI/.test(p.d.infarkt_turi || '')) o.push('EKG natijasi va tashxis mos emas');
  return o;
}
// Reestr qatorini tuzadi (nomlar reestr formasidagi bilan bir xil)
export function qator(p, xodim) {
  const d = p.d, s = p.shaxs, v = k => p.vaqt[k] ? new Date(p.vaqt[k].t).toISOString() : null, xato = [];
  const q = p.vaqt.qabul_vaqt;
  for (const [k, l] of BOSQICH[p.tur]) if (p.vaqt[k] && Date.parse(p.vaqt[k].t) < Date.parse(q.t)) xato.push(`${l}: kelish vaqtidan oldin.`);
  const M = MAYDON[p.tur];
  if (d.tez_yordam_kelgan_vaqt && d.murojaat_yoli === 'Tez tibbiy yordam bilan' && Date.parse(d.tez_yordam_kelgan_vaqt) > Date.parse(q.t)) xato.push('Tez yordam vaqti kelish vaqtidan keyin.');
  if (p.tur === 'insult' && /TLT/.test(d.muolaja_turi || '') && !v('trombolizis_vaqti')) xato.push('Trombolizis tanlangan, vaqti belgilanmagan.');
  if (p.tur === 'insult' && /tromboaspir|tromboekstr/.test(d.muolaja_turi || '') && !v('trombektomiya_vaqti')) xato.push('Trombektomiya tanlangan, vaqti belgilanmagan.');
  if (p.tur === 'infarkt' && !otkaz(d)) {
    if (/TLT|trombolit/.test(d.muolaja_turi || '') && !v('tlt_vaqt')) xato.push('Trombolizis tanlangan, vaqti belgilanmagan.');
    if (/KAG/.test(d.muolaja_turi || '') && !v('pci_vaqt')) xato.push('Angiografiya tanlangan, vaqti belgilanmagan.');
  }
  if (p.tur === 'infarkt' && !v('ekg_vaqti_ts')) xato.push('EKG vaqti belgilanmagan.');
  const f = k => M[k] && kerakmi(p.tur, k, d, p.vaqt) ? d[k] ?? null : null, h = soat(d);
  const r = {
    kt_no: s.kt_no, qabul_vaqt: v('qabul_vaqt'), murojaat_yoli: f('murojaat_yoli'), yuborgan_muassasa: f('yuborgan_muassasa'), tez_yordam_kelgan_vaqt: f('tez_yordam_kelgan_vaqt'),
    fio: s.fio, tugilgan_sana: s.tugilgan_sana, tugilgan_yil: String(s.tugilgan_sana || '').slice(0, 4), jins: s.jins, vazn: +s.vazn, boy: Math.round(+s.boy), fuqarolik: s.fuqarolik,
    yashash_viloyat: s.fuqarolik === 'Chet el' ? null : s.yashash_viloyat, yashash_tuman: s.fuqarolik === 'Chet el' ? null : s.yashash_tuman, chet_el_davlati: s.fuqarolik === 'Chet el' ? s.chet_el_davlati : null,
    simptom_vaqt: d.simptom_soat === 'uyqu' ? 'Uyquda boshlangan' : h > 24 ? (p.tur === 'insult' ? '24 soatdan ortiq' : "24 soatdan ko'p") : `${h} soat`,
    qon_bosimi: d.qon_bosimi, puls: +d.puls, birlamchi_yoki_takroriy: d.birlamchi_yoki_takroriy, aha_bali: +d.aha_bali, xavf_omil: JSON.parse(d.xavf_omil || '[]'),
    muolaja_turi: d.muolaja_turi, otkazilgan_muassasa: f('otkazilgan_muassasa'), reperfuziya_rad_sababi: f('reperfuziya_rad_sababi'),
    shifokor_fio: xodim.fio, shifokor_tel: xodim.telefon, status: otkaz(d) ? 'otkazildi' : 'active',
  };
  if (p.tur === 'insult') {
    const a = kerakmi('insult', 'aspects', d, p.vaqt) ? JSON.parse(d.aspects || '[]') : [];
    Object.assign(r, { nihss_qabul: +d.nihss_qabul, gcs_bali: d.gcs_bali, insult_turi: d.insult_turi, mskt: p.vaqt.kt_vaqti ? HA : "Yo'q – boshqa sabab", kt_vaqti: v('kt_vaqti'), tasvir_turi: f('tasvir_turi'), tasvir_yoq_sababi: f('tasvir_yoq_sababi'),
      mskt_angiografiya: f('mskt_angiografiya'), okklyuziya_segmenti: f('okklyuziya_segmenti'), aspects_baholandi: f('aspects') != null, trombolizis_vaqti: v('trombolizis_vaqti'), trombektomiya_vaqti: v('trombektomiya_vaqti') });
    for (const k of ASPECTS) r['aspects_' + k] = a.includes(k);
  } else Object.assign(r, { infarkt_turi: d.infarkt_turi, killip: d.killip, grace_bali: f('grace_bali') == null ? null : +d.grace_bali, ekg_natija: [d.ekg_natija], ekg_vaqti_ts: v('ekg_vaqti_ts'), troponin: d.troponin, kkfmb: d.kkfmb, tlt_vaqt: v('tlt_vaqt'), pci_vaqt: v('pci_vaqt'), angio_natija: f('angio_natija'),
    otkazish_sababi: otkaz(d) ? d.muolaja_turi.split('—')[1].trim() : null });
  return { r, xato };
}
