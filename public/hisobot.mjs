// Sifat hisoboti, tanlab tekshirish, xodimlarni ulash va QR varaqlar ekranlari.
import { MEYOR, BOSQICH, NUQTA, nom } from './savollar.mjs';
const OY = ['Yanvar', 'Fevral', 'Mart', 'Aprel', 'May', 'Iyun', 'Iyul', 'Avgust', 'Sentabr', 'Oktabr', 'Noyabr', 'Dekabr'];
const foiz = (a, b) => b ? Math.round(a / b * 100) : null, yoz = f => f == null ? 'yo\'q' : f + '%';
const buOy = () => new Date(Date.now() + 18e6).toISOString().slice(0, 7) + '-01', surish = (o, n) => { const [y, m] = o.split('-').map(Number); return new Date(Date.UTC(y, m - 1 + n, 1)).toISOString().slice(0, 10); };
const TUR = { kt_vaqti: 'insult', trombolizis_vaqti: 'insult', trombektomiya_vaqti: 'insult', ekg_vaqti_ts: 'infarkt', tlt_vaqt: 'infarkt', pci_vaqt: 'infarkt' };
export function hisobot({ S, $, esc, sorov, varaq, yop, xatoK, xabar, tasdiq, hm, chiz, holat, tg }) {
  const H = { oy: buOy(), qidir: '' }; let navbat = 0;
  const yukla = async () => { const n = ++navbat; H.s = H.n = null; H.xato = null; chiz(); try { const j = S.sahifa === 'nazorat' ? await sorov({ amal: 'nazorat', oy: H.oy }) : await sorov({ amal: 'sifat', oy: H.oy }); if (n !== navbat) return; if (j.royxat) H.n = j.royxat; else H.s = j.sifat; } catch (e) { if (n === navbat) H.xato = e.message; } chiz(); };
  const yopiq = () => H.oy < buOy();
  const sonlar = a => {
    const j = k => a.reduce((s, m) => s + m[k], 0), v = j('vaqtlar'), F = (l, i, q, yomon) => `<dt>${esc(l)}${i ? `<small>${esc(i)}</small>` : ''}</dt><dd class="${yomon ? 'yomon' : ''}">${esc(q)}</dd>`;
    const q = foiz(j('yakunlangan'), j('reestrda')), jo = foiz(j('joyida'), v), nz = foiz(j('nazorat_mos'), j('nazorat_jami'));
    return `<dl class="son">${F('Joyida yozilgan vaqtlar', `${j('joyida')} / ${v}`, yoz(jo), jo != null && jo < 80)}${F('Kechikib yozilgan', '', yoz(foiz(j('kech'), v)))}${F('Ketma-ket bosilgan', '20 soniya ichida bir necha bosqich', yoz(foiz(j('ketma'), v)))}${F('Internetsiz bosilgan', '', yoz(foiz(j('oflayn'), v)))}${F('QR bilan tasdiqlangan', '', yoz(foiz(j('qr'), v)))}${F('Tuzatilgan vaqtlar', '', yoz(foiz(j('tuzatilgan'), v)))}
    ${F('Ilova orqali kiritilgan bemorlar', `reestrdagi ${j('reestrda')} tadan ${j('yakunlangan')}`, yoz(q == null ? null : Math.min(100, q)), q != null && q < 80)}${F('24 soatdan beri yakunlanmagan', '', j('ochiq_24'), j('ochiq_24') > 0)}${F('Kasallik tarixi bilan mosligi', `${j('tekshirilgan')} bemor tekshirilgan, 5 daqiqagacha farq mos`, yoz(nz), nz != null && nz < 85)}</dl>`;
  };
  const mediana = m => { const a = Object.entries(m.mediana); return a.length ? `<h2>Kelgandan boshlab, o'rtacha (mediana)</h2><dl class="son">${a.map(([k, d]) => { const me = MEYOR[TUR[k]][k]; return `<dt>${esc(nom(TUR[k], k))}<small>${TUR[k]}, me'yor ${me} daqiqa</small></dt><dd class="${d > me ? 'yomon' : ''}">${d} daq</dd>`; }).join('')}</dl>` : ''; };
  const holatM = m => `<h2>Mas'ul va oylik tasdiq</h2><p class="mut">Mas'ul: ${esc(m.masul || 'tayinlanmagan')}. ${m.tasdiq ? 'Oy tasdiqlangan.' : yopiq() ? 'Oy hali tasdiqlanmagan.' : 'Oy tugagach tasdiqlanadi.'}</p>`;
  const boshqa = m => (S.xodim.boshqaradi || S.xodim.masul) ? `<h2>Boshqarish</h2><div class="g"><button class="b" data-a="h_xodimlar" data-v="${esc(m.muassasa)}">Xodimlarni ulash</button><button class="b och" data-a="h_qr" data-v="${esc(m.muassasa)}">QR varaqlarni chop etish</button></div>` : '';
  const bosh = (l, q) => `<header>${S.sahifa || H.m ? `<button class="b kv" data-a="h_orqa" aria-label="Orqaga">‹</button>` : ''}<h1>${esc(l)}<small>${esc(q)}</small></h1></header>${holat()}`;
  const oylar = () => `<div class="oy" style="display:flex;gap:8px;align-items:center;margin-bottom:12px"><button class="b kv" data-a="h_oy" data-v="-1" aria-label="Oldingi oy">‹</button><b style="flex:1;text-align:center">${OY[+H.oy.slice(5, 7) - 1]} ${H.oy.slice(0, 4)}</b><button class="b kv" data-a="h_oy" data-v="1" aria-label="Keyingi oy" ${yopiq() ? '' : 'disabled style="opacity:.4"'}>›</button></div>`;
  const kutish = () => H.xato ? `<p class="nav">${esc(H.xato)}</p><button class="b" data-a="h_qayta">Qayta urinish</button>` : '<p class="mut">Yuklanmoqda</p>';
  function sahifa() {
    if (S.sahifa === 'nazorat') return nazorat();
    if (!H.s && !H.xato && !H.bosh) { H.bosh = true; setTimeout(yukla, 0); }
    const katta = S.xodim?.daraja !== 'muassasa', m = H.s && (katta ? H.s.find(x => x.muassasa === H.m) : H.s[0]);
    if (!H.s) return bosh('Sifat hisoboti', S.xodim?.fio || '') + oylar() + kutish();
    if (m) return bosh('Sifat hisoboti', m.muassasa) + oylar() + sonlar([m]) + mediana(m) + holatM(m) + (S.xodim.masul && m.muassasa === S.xodim.muassasa && yopiq() && !m.tasdiq ? '<button class="b" data-a="h_tasdiq">Oyni tasdiqlayman</button>' : '') + boshqa(m);
    if (!katta) return bosh('Sifat hisoboti', S.xodim.muassasa) + '<p class="mut">Muassasangiz ro\'yxatda topilmadi.</p>';
    const bor = H.s.filter(x => x.kartalar || x.reestrda).sort((a, b) => (foiz(a.joyida, a.vaqtlar) ?? 101) - (foiz(b.joyida, b.vaqtlar) ?? 101)), a = H.hammasi ? H.s : bor;
    return bosh('Sifat hisoboti', S.xodim.daraja === 'viloyat' ? 'Viloyat' : 'Respublika') + oylar() + sonlar(H.s) + `<p class="mut">Oyni tasdiqlagan muassasalar: ${H.s.filter(x => x.tasdiq).length} / ${bor.length}</p>`
      + (S.xodim.boshqaradi ? '<button class="b" style="margin-top:12px" data-a="h_nazorat">Tanlab tekshirish</button>' : '')
      + `<h2>Muassasalar</h2><p class="mut">Joyida yozish ulushi past bo'lganlar yuqorida.</p>${a.map(x => { const f = foiz(x.joyida, x.vaqtlar); return `<button class="bemor" data-a="h_m" data-v="${esc(x.muassasa)}"><span><b style="font-size:16px;color:var(--ink)">${esc(x.muassasa)}</b>${x.yakunlangan} / ${x.reestrda} bemor ilovadan${x.ochiq_24 ? `, ${x.ochiq_24} ta yakunlanmagan` : ''}</span><span class="t">${yoz(f)}</span></button>`; }).join('') || '<p class="mut">Bu oyda yozuv yo\'q.</p>'}<button class="b och" data-a="h_hammasi">${H.hammasi ? 'Faqat yozuvi borlar' : 'Barcha muassasalar'}</button>`;
  }
  function nazorat() {
    const b = bosh('Tanlab tekshirish', 'Kasallik tarixi bilan solishtirish') + oylar(); if (!H.n) return b + kutish();
    const q = H.n.filter(x => !x.natija), t = H.n.filter(x => x.natija);
    return b + `<p class="mut">Tizim har muassasadan 2 ta bemorni o'zi tanlaydi, sifati past bo'lsa 4 ta. Vaqtlarni kasallik tarixi yoki uskuna jurnalidan yozing. Ilovadagi vaqt siz yozib bo'lgach ko'rinadi. O'z shifoxonangizni boshqa administrator tekshiradi.</p><h2>Tekshirilmagan: ${q.length}</h2>`
      + q.map(x => `<button class="bemor" data-a="h_tek" data-v="${x.id}"><span><b style="font-size:16px;color:var(--ink)">№${esc(x.kt_no)}, ${esc(x.tur)}</b>${esc(x.muassasa)}, ${esc(x.kun)}</span><span class="t">›</span></button>`).join('')
      + (t.length ? `<h2>Tekshirilgan: ${t.length}</h2>${t.map(x => `<button class="bemor" data-a="h_nat" data-v="${x.id}"><span><b style="font-size:16px;color:var(--ink)">№${esc(x.kt_no)}, ${esc(x.tur)}</b>${esc(x.muassasa)}</span><span class="t">${x.natija.filter(n => n.farq != null && Math.abs(n.farq) <= 5).length} / ${x.natija.length}</span></button>`).join('')}` : '');
  }
  const farqlar = x => varaq(`<h2>№${esc(x.kt_no)}: natija</h2><dl class="son">${x.natija.map(n => `<dt>${esc(nom(x.tur, n.kalit))}<small>ilovada ${hm(n.ilova)}, hujjatda ${n.qogoz ? hm(n.qogoz) : "yo'q"}</small></dt><dd class="${n.farq == null || Math.abs(n.farq) > 5 ? 'yomon' : ''}">${n.farq == null ? "yo'q" : n.farq === 0 ? 'mos' : Math.abs(n.farq) + ' daq'}</dd>`).join('')}</dl>${x.izoh ? `<p class="mut">${esc(x.izoh)}</p>` : ''}<button class="b och" data-a="yop">Yopish</button>`, { yop });
  function tekshir(x) {
    const k = BOSQICH[x.tur].map(b => b[0]).filter(b => x.kalitlar.includes(b));
    varaq(`<h2>№${esc(x.kt_no)}, ${esc(x.kun)}</h2><p class="mut">${esc(x.muassasa)}. Hujjatda yozilmagan vaqtni bo'sh qoldiring.</p><form class="g">${k.map(b => `<label>${esc(nom(x.tur, b))}<input type="time" id="n_${b}"></label>`).join('')}<label>Izoh<input id="n_izoh" autocomplete="off"></label><p class="err" role="alert"></p><button class="b katta">Solishtirish</button><button type="button" class="b och" data-a="yop">Yopish</button></form>`, {
      yop, saqla: async () => { const q = Object.fromEntries(k.map(b => [b, $('n_' + b).value || null])); if (!Object.values(q).some(Boolean)) return xatoK('Kamida bitta vaqtni kiriting.');
        try { x.natija = (await sorov({ amal: 'nazorat_yoz', tekshiruv: x.id, qogoz: q, izoh: $('n_izoh').value })).natija; x.izoh = $('n_izoh').value; farqlar(x); chiz(); } catch (e) { xatoK(e.message); } } });
  }
  async function xodimlar(mu) {
    let a; try { a = (await sorov({ amal: 'xodimlar', muassasa: mu })).xodimlar; } catch (e) { return xabar(e.message, 1); }
    const bajar = async (o, m) => { try { await sorov(o); xabar(m); H.s = null; H.bosh = false; chiz(); xodimlar(mu); } catch (e) { xatoK(e.message); } };
    varaq(`<h2>Xodimlar</h2><p class="mut">${esc(mu)}</p><p class="err" role="alert" style="min-height:0"></p>${a.map(x => `<div class="q"><b>${esc(x.fio)}</b><span></span><span></span><div class="n"><span class="${x.telefonlar ? 'yax' : 'mey'}">${x.telefonlar ? x.telefonlar + ' ta telefon ulangan' : 'Ulanmagan'}</span>${x.masul ? '<span class="yax">Mas\'ul</span>' : ''}<button class="chip" data-a="kod" data-v="${x.id}">Kod berish</button>${x.telefonlar ? `<button class="chip" data-a="uz" data-v="${x.id}">Uzish</button>` : ''}${S.xodim.boshqaradi && !x.masul ? `<button class="chip" data-a="masul" data-v="${x.id}">Mas'ul qilish</button>` : ''}</div></div>`).join('') || '<p class="mut">Reestrda bu muassasa xodimlari yo\'q.</p>'}<button class="b och" style="margin-top:12px" data-a="yop">Yopish</button>`, {
      yop, masul: v => bajar({ amal: 'masul_qoy', muassasa: mu, profil: v }, "Mas'ul tayinlandi"), uz: v => tasdiq('Telefonni uzasizmi?', "Xodim ilovaga kira olmay qoladi. Qayta ulash uchun yangi kod kerak.", 'Ha, uzilsin', () => bajar({ amal: 'uz', profil: v }, 'Uzildi')),
      kod: async v => { try { const k = (await sorov({ amal: 'kod', profil: v })).kod; varaq(`<h2>Ulanish kodi</h2><p class="mut">${esc(a.find(x => x.id === v).fio)} shu kodni o'z telefonidan botga yuboradi. Kod bir marta va 24 soat ishlaydi.</p><p style="font-size:30px;font-weight:700;letter-spacing:2px;text-align:center;user-select:all">${esc(k)}</p><button class="b och" data-a="orqa">Xodimlarga qaytish</button>`, { orqa: () => xodimlar(mu) }); } catch (e) { xatoK(e.message); } } });
  }
  async function qr(mu, yangi) {
    let n; try { n = (await sorov({ amal: 'qr', muassasa: mu, yangi })).nuqtalar; } catch (e) { return xabar(e.message, 1); }
    const u = new URL('qr.html', location.href); u.hash = new URLSearchParams({ m: mu, ...n }).toString();
    varaq(`<h2>QR varaqlar</h2><p class="mut">${Object.values(NUQTA).map(x => esc(x.l)).join(', ')}. Har biri o'z xonasi eshigiga yopishtiriladi.</p><div class="g"><button class="b katta" data-a="och">Chop etish sahifasi</button><button class="b och" data-a="yangi">Eskilarini bekor qilib, yangilash</button><button class="b och" data-a="yop">Yopish</button></div>`, {
      yop, och: () => tg().openLink ? tg().openLink(u.href) : open(u.href), yangi: () => tasdiq('Yangi kodlar kerakmi?', 'Hozir yopishtirilgan varaqlar ishlamay qoladi.', 'Ha, yangilansin', () => qr(mu, true)) });
  }
  function bos(a, v) {
    switch (a) {
      case 'orqa': if (S.sahifa === 'nazorat') { S.sahifa = S.xodim.yozadi ? 'hisobot' : null; return yukla(); } if (H.m) { H.m = null; return chiz(); } S.sahifa = null; return chiz();
      case 'oy': if (+v > 0 && !yopiq()) return; H.oy = surish(H.oy, +v); return yukla(); case 'qayta': return yukla(); case 'm': H.m = v; chiz(); return scrollTo(0, 0); case 'hammasi': H.hammasi = !H.hammasi; return chiz();
      case 'nazorat': S.sahifa = 'nazorat'; if (!yopiq()) H.oy = surish(buOy(), -1); return yukla();
      case 'tek': return tekshir(H.n.find(x => x.id === +v)); case 'nat': return farqlar(H.n.find(x => x.id === +v)); case 'xodimlar': return xodimlar(v); case 'qr': return qr(v);
      case 'tasdiq': return tasdiq('Oyni tasdiqlaysizmi?', "Shu oydagi ma'lumotlar to'g'riligini tekshirganingizni bildirasiz. Bekor qilib bo'lmaydi.", 'Ha, tasdiqlayman', async () => { try { await sorov({ amal: 'oy_tasdiq', oy: H.oy }); xabar('Tasdiqlandi'); yukla(); } catch (e) { xabar(e.message, 1); } });
    }
  }
  return { sahifa, bos, och: () => { S.sahifa = 'hisobot'; H.m = null; H.oy = buOy(); H.bosh = true; yukla(); scrollTo(0, 0); } };
}
