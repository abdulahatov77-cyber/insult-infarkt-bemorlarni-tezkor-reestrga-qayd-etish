// So'rovlarni qayta ishlash. Bazaga faqat rpc() orqali kiradi, shuning uchun Deno'da ham, Node'da ham ishlaydi.
import { MAYDON, BOSQICH, SHAXS, NUQTA, kerakmi, tekshir, yetishmaydi, qator, nom } from '../public/savollar.mjs';
import { HUDUD } from '../public/hudud.mjs';
const enc = new TextEncoder(), hex = b => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
const hmac = async (k, s) => crypto.subtle.sign('HMAC', await crypto.subtle.importKey('raw', k, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']), enc.encode(s));
export const sha = async s => hex(await crypto.subtle.digest('SHA-256', enc.encode(s)));
const teng = (a, b) => { if (a.length !== b.length) return false; let r = 0; for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i); return r === 0; };
const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const kodYasa = () => { const H = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; return [...crypto.getRandomValues(new Uint8Array(10))].map(x => H[x % 32]).join(''); };
const soat = t => new Date(t).toLocaleTimeString('uz-UZ', { hour: '2-digit', minute: '2-digit', hour12: false, timeZone: 'Asia/Tashkent' });
class Xato extends Error { constructor(m, s = 400) { super(m); this.status = s; } }

export async function initTekshir(initData, token, endi = Date.now()) {
  const p = new URLSearchParams(initData || ''), h = p.get('hash') || ''; p.delete('hash');
  const s = [...p].map(([k, v]) => `${k}=${v}`).sort().join('\n');
  if (!teng(hex(await hmac(await hmac(enc.encode('WebAppData'), token), s)), h)) throw new Xato('Ilovani Telegram botidan oching.', 401);
  const y = endi / 1000 - Number(p.get('auth_date'));
  if (!(y > -300 && y < 86400)) throw new Xato('Sessiya eskirgan. Ilovani yopib, botdan qayta oching.', 401);
  return JSON.parse(p.get('user'));
}
const yozuv = (tur, e, d) => {
  if (!UUID.test(e.sorov || '')) throw new Xato("So'rov raqami noto'g'ri.");
  if (!['tugma', 'matn', 'kechikib', 'oflayn', 'avtomatik', 'qr'].includes(e.manba)) throw new Xato("Manba noto'g'ri.");
  if (e.tur === 'vaqt') {
    if (!BOSQICH[tur].some(b => b[0] === e.kalit)) throw new Xato("Noma'lum bosqich.");
    const y = Number(e.yosh_ms); if (!(y >= 0 && y <= 864e5)) throw new Xato('Vaqt kelajakda yoki 24 soatdan eski.');
    return { sorov: e.sorov, tur: 'vaqt', kalit: e.kalit, yosh_ms: Math.round(y), manba: e.manba, ...(e.manba === 'qr' ? { qr: String(e.qr || '').slice(0, 40) } : {}) };
  }
  if (e.tur !== 'natija') throw new Xato("Noma'lum yozuv.");
  const x = tekshir(MAYDON[tur][e.kalit], e.kalit, e.qiymat, d); if (x) throw new Xato(x);
  d[e.kalit] = String(e.qiymat).trim();
  return { sorov: e.sorov, tur: 'natija', kalit: e.kalit, qiymat: d[e.kalit], manba: e.manba };
};

export function yarat({ rpc: rpc0, token, sir, ilova, telegram }) {
  const rpc = async (n, a) => { try { return await rpc0(n, a); } catch (e) { const m = /TZ:(.*)/.exec(e.message || ''); if (m) throw new Xato(m[1], 409); throw e; } };
  const kors = { 'Access-Control-Allow-Origin': new URL(ilova).origin, 'Access-Control-Allow-Headers': 'content-type, x-init-data', 'Access-Control-Allow-Methods': 'POST', Vary: 'Origin' };
  const javob = (o, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { ...kors, 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });
  const tugma = t => ({ inline_keyboard: [[{ text: t, web_app: { url: ilova } }]] });

  // Telegram sekundiga taxminan 30 ta xabar qabul qiladi
  const tarqat = async (kim, text) => { for (let i = 0; i < kim.length; i += 25) { if (i) await new Promise(r => setTimeout(r, 1100)); await Promise.allSettled(kim.slice(i, i + 25).map(id => telegram('sendMessage', { chat_id: id, text, reply_markup: tugma('Ochish') }))); } };

  async function bot(u) {
    const m = u.message; if (!m || m.chat?.type !== 'private') return;
    const kod = (m.text || '').replace(/^\/start\s*/, '').trim().toUpperCase();
    let x = await rpc('tezkor_doira', { p_tg: m.from.id });
    if (/^[A-Z0-9]{10}$/.test(kod)) {
      const r = await rpc('tezkor_kod_ishlat', { p_hash: await sha(kod), p_tg: m.from.id });
      if (r.xato) return telegram('sendMessage', { chat_id: m.chat.id, text: r.xato }); x = r;
    }
    return telegram('sendMessage', x ? { chat_id: m.chat.id, text: `${x.fio}${x.muassasa ? ', ' + x.muassasa : ''}.\n${x.yozadi ? 'Bemor kelganda shu tugmani bosing.' : 'Sifat hisobotini shu tugma orqali oching.'} Chatga bemor ma'lumotini yozmang.`, reply_markup: tugma('Tezkor qaydni ochish') }
      : { chat_id: m.chat.id, text: "Bu bot faqat xodimlar uchun. Mas'uldan olingan 10 belgili kodni yuboring." });
  }
  async function amal(b, tg) {
    const doira = await rpc('tezkor_doira', { p_tg: tg }), xodim = doira?.yozadi ? await rpc('tezkor_xodim_ol', { p_tg: tg }) : null;
    if (doira) {
      const oy = () => { if (!/^20\d\d-(0[1-9]|1[0-2])-01$/.test(b.oy || '')) throw new Xato("Oy noto'g'ri."); return b.oy; }, mu = () => String(b.muassasa || '').slice(0, 300), izoh = () => String(b.izoh || '').trim().slice(0, 500) || null;
      const pr = () => { if (!UUID.test(b.profil || '')) throw new Xato("Xodim noto'g'ri."); return b.profil; };
      switch (b.amal) {
        case 'royxat': return { xodim: { fio: doira.fio, muassasa: doira.muassasa, daraja: doira.daraja, masul: doira.masul, boshqaradi: doira.boshqaradi, yozadi: doira.yozadi, mskt_bor: xodim?.mskt_bor, angiografiya_bor: xodim?.angiografiya_bor, xabar: xodim?.xabar }, bemorlar: xodim ? await rpc('tezkor_royxat', { p_tg: tg }) : [], yolda: xodim ? await rpc('tezkor_yolda', { p_tg: tg }) : [] };
        case 'xabar': return await rpc('tezkor_xabar_qoy', { p_tg: tg, p_yoq: b.yoq === true });
        case 'sifat': return { sifat: await rpc('tezkor_sifat', { p_tg: tg, p_oy: oy() }) };
        case 'oy_tasdiq': return await rpc('tezkor_oy_tasdiq', { p_tg: tg, p_oy: oy(), p_izoh: izoh() });
        case 'nazorat': return { royxat: await rpc('tezkor_nazorat_royxat', { p_tg: tg, p_oy: oy() }) };
        case 'nazorat_yoz': {
          const q = {}; for (const [k, v] of Object.entries(b.qogoz || {}).slice(0, 12)) { if (v !== null && !/^([01]\d|2[0-3]):[0-5]\d$/.test(v)) throw new Xato('Vaqtni 14:20 kabi yozing.'); q[k] = v; }
          if (!Number.isInteger(b.tekshiruv)) throw new Xato("Tekshiruv noto'g'ri."); return await rpc('tezkor_nazorat_yoz', { p_tg: tg, p_id: b.tekshiruv, p_qogoz: q, p_izoh: izoh() });
        }
        case 'xodimlar': return { xodimlar: await rpc('tezkor_xodimlar', { p_tg: tg, p_muassasa: mu() }) };
        case 'masul_qoy': return await rpc('tezkor_masul_qoy', { p_tg: tg, p_muassasa: mu(), p_profil: pr() });
        case 'uz': return await rpc('tezkor_uz', { p_tg: tg, p_profil: pr() });
        case 'kod': { const kod = kodYasa(); await rpc('tezkor_kod_yarat', { p_tg: tg, p_profil: pr(), p_hash: await sha(kod) }); return { kod }; }
        case 'qr': return { nuqtalar: await rpc('tezkor_nuqtalar', { p_tg: tg, p_muassasa: mu(), p_nuqtalar: Object.fromEntries(Object.entries(NUQTA).map(([k, n]) => [k, n.k])), p_yangi: b.yangi === true }) };
      }
    }
    if (!xodim) throw new Xato("Sizda bemor kiritish huquqi yo'q. Botga ulanish kodini yuboring yoki mas'ulga murojaat qiling.", 403);
    if (b.amal === 'malumot') return await rpc('tezkor_malumot', { p_tg: tg });
    if (!UUID.test(b.id || '')) throw new Xato("Bemor raqami noto'g'ri.");
    if (b.amal === 'och') {
      if (!BOSQICH[b.tur]) throw new Xato("Tur noto'g'ri.");
      const y = (b.yozuvlar || []).slice(0, 20), d = {}, ys = y.map(e => yozuv(b.tur, e, d));
      if (ys[0]?.kalit !== 'qabul_vaqt') throw new Xato("Kelish vaqti yo'q.");
      const p = await rpc('tezkor_och', { p_tg: tg, p_id: b.id, p_tur: b.tur, p_yozuvlar: ys, p_manba: UUID.test(b.manba_id || '') ? b.manba_id : null });
      if (p.yangi) {
        const v = soat(p.vaqt.qabul_vaqt.t);
        await tarqat(await rpc('tezkor_hamkasblar', { p_tg: tg }), `${p.raqam}: ${b.tur}, ${v} da keldi.`);
      }
      return { bemor: p };
    }
    // Yozish va yakunlash uchun joriy holat bazadan olinadi, telefonga ishonilmaydi
    const p = (await rpc('tezkor_royxat', { p_tg: tg })).find(x => x.id === b.id);
    if (!p) throw new Xato("Bemor topilmadi yoki karta yopilgan.", 409);
    if (b.amal === 'yoz') {
      const d = { ...p.d }, y = await rpc('tezkor_yoz', { p_tg: tg, p_bemor: b.id, p_yozuvlar: (b.yozuvlar || []).slice(0, 20).map(e => yozuv(p.tur, e, d)) }), ga = q => q.vaqt.otkazish_vaqti ? q.d.otkazilgan_muassasa : null;
      // Bemor jo'natilganda qabul qiladigan shifoxonaga ismsiz xabar boradi
      if (ga(y) && ga(y) !== ga(p)) await tarqat(await rpc('tezkor_qabulchilar', { p_tg: tg, p_bemor: b.id }), `Yo'lda: ${y.tur}, ${y.raqam}. ${xodim.muassasa} ${soat(y.vaqt.otkazish_vaqti.t)} da jo'natdi.${y.d.nihss_qabul != null ? ` NIHSS ${y.d.nihss_qabul}.` : ''}`);
      return { bemor: y };
    }
    if (b.amal === 'bekor') { if (!UUID.test(b.sorov || '')) throw new Xato("So'rov raqami noto'g'ri."); return { bemor: await rpc('tezkor_bekor', { p_tg: tg, p_bemor: b.id, p_sorov: b.sorov }) }; }
    if (b.amal === 'shaxs') {
      const s = {};
      for (const [k, x] of Object.entries(b.shaxs || {})) { const e = tekshir(SHAXS[k], k, x); if (e) throw new Xato(e); s[k] = String(x).trim(); }
      const t = { ...p.shaxs, ...s }; if (s.yashash_viloyat && !HUDUD[s.yashash_viloyat] || s.yashash_tuman && !HUDUD[t.yashash_viloyat]?.includes(s.yashash_tuman)) throw new Xato("Yashash manzili noto'g'ri.");
      if (s.shifokor_fio && !(await rpc('tezkor_malumot', { p_tg: tg })).shifokorlar.some(x => x.fio === s.shifokor_fio)) throw new Xato("Shifokorni ro'yxatdan tanlang.");
      return { bemor: await rpc('tezkor_shaxs', { p_tg: tg, p_bemor: b.id, p_shaxs: s }) };
    }
    if (b.amal === 'yop') return { bemor: await rpc('tezkor_yop', { p_tg: tg, p_bemor: b.id }) };
    if (b.amal === 'yakunla') {
      const y = yetishmaydi(p); if (y.length) throw new Xato("To'ldirilmagan: " + y.map(f => nom(p.tur, f)).join(', ') + '.');
      const { r, xato, otkazish } = qator(p, xodim); if (xato.length) throw new Xato(xato.join(' '));
      return await rpc('tezkor_yakunla', { p_tg: tg, p_bemor: b.id, p_qator: r, p_otkazish: otkazish, p_tasdiq: b.tasdiq === true });
    }
    throw new Xato("Noma'lum amal.");
  }
  return async req => {
    if (req.method === 'OPTIONS') return new Response(null, { headers: kors });
    if (req.method !== 'POST') return javob({ xato: 'POST kerak.' }, 405);
    try {
      const matn = await req.text(); if (matn.length > 50000) throw new Xato("So'rov juda katta.", 413);
      let b; try { b = JSON.parse(matn); } catch { throw new Xato("So'rov noto'g'ri."); }
      const s = req.headers.get('x-telegram-bot-api-secret-token');
      if (s !== null) { if (!teng(s, sir)) throw new Xato("Ruxsat yo'q.", 401); await bot(b); return javob({ ok: true }); }
      const u = await initTekshir(req.headers.get('x-init-data'), token);
      return javob(await amal(b, u.id));
    } catch (e) {
      if (e instanceof Xato) return javob({ xato: e.message }, e.status);
      console.error('tezkor', e.message); return javob({ xato: "Serverda xato. Qayta urinib ko'ring." }, 500);
    }
  };
}
