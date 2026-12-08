// ==UserScript==
// @name         Coin Log vs BO (per TID)
// @namespace    http://tampermonkey.net/
// @version      0.1.1
// @description  Script terpisah (sementara) dari WD Auto Manager. Coin Log (BO Credit Logs, 1 hari = D 01:00:00 – D+1 00:59:59) dicocokin ke BO Transaction New Record (Confirm, confirm D 00:00 – 23:59 WIB) per TID. Arah harus KEBALIK: BO Credit = Coin Log Debit, BO Debit = Coin Log Credit.
// @author       You
// @include      *instant_transaction*
// @include      *instanttransaction*
// @icon         https://www.google.com/s2/favicons?sz=64&domain=ug-admin4.com
// @grant        none
// @updateURL    https://raw.githubusercontent.com/stevenkwok07/cs-helper/main/coin-log-vs-bo.user.js
// @downloadURL  https://raw.githubusercontent.com/stevenkwok07/cs-helper/main/coin-log-vs-bo.user.js
// ==/UserScript==

/* Konsep (v0.1.0)
 * 1. Coin Log  : sama kayak menu 🪙 Coin Log di WD Manager. POST /agent_credit_logs (UG: /agent_credit_logs/<ID agent>),
 *                disaring D 01:00:00 – D+1 00:59:59 (jam Coin Log = jam BO + 1 jam).
 * 2. BO        : Transaction New Record · status Confirm · Fund Method ALL · per jam. Tanggal D 00:00 – 23:59 + kemarin jam 20–23
 *                (trx kemarin yang baru di-confirm hari ini). Yang dipakai = jam CONFIRM-nya masuk D 00:00:00 – 23:59:59 WIB.
 * 3. Per TID   : efek ke coin agent harus sama.
 *                Coin Log : Credit − Debit       BO : Debit − Credit   (kebalik)
 *                  Cocok        = sama
 *                  Arah salah   = nominal sama tapi arahnya nggak kebalik (BO Credit, Coin Log juga Credit / sebaliknya)
 *                  Nominal beda = TID ada di dua-duanya, nominal lain (termasuk TID dobel di Coin Log)
 *                  Coin Log saja / BO saja
 * 4. Coin Log saja (maks 60 TID) dicari lagi di BO per TID (7 hari ke belakang, semua status) -> ketahuan statusnya / tanggal confirm-nya.
 * v0.1.1: PROMOTION / TURNOVER REACHED / CASHREBATE ternyata punya TID yang sama di BO -> ikut dicocokin. Yang dilewati cuma baris Coin Log tanpa TID.
 * Saldo: Credit = coin agent naik. Saldo akhir − awal ≠ total trx (Credit − Debit) -> sisanya top up / mutasi di luar trx ber-TID.
 */
(() => {
'use strict';
if (window.top !== window.self) return;
if (document.documentElement.dataset.clvbJalan) return;
document.documentElement.dataset.clvbJalan = '1';

// ---------- util ----------
const $ = (s, el = document) => el.querySelector(s);
const sleep = ms => new Promise(r => setTimeout(r, ms));
const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const angka = s => { const n = parseFloat(String(s).replace(/,/g, '')); return isNaN(n) ? 0 : n; };
const rp = v => { const neg = v < 0; v = Math.abs(Math.round(v * 100)); const r = Math.floor(v / 100), k = v % 100;
  return (neg ? '-' : '') + String(r).replace(/\B(?=(\d{3})+(?!\d))/g, '.') + (k ? ',' + String(k).padStart(2, '0') : ''); };
const sgn = v => (Math.round(v) > 0 ? '+' : '') + rp(v);
const csrf = () => ($('meta[name="csrf-token"]') || {}).content || ($('input[name="_token"]') || {}).value || '';
const geser = (tgl, n) => { const [y, m, d] = tgl.split('-').map(Number); return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10); };
const hariWIB = mundur => new Date(Date.now() + 7 * 3600e3 - mundur * 864e5).toISOString().slice(0, 10);
const awalJam = (tgl, h) => { const [y, m, d] = tgl.split('-').map(Number); return Date.UTC(y, m - 1, d, h) - 7 * 3600e3; };   // epoch ms jam h WIB
const fmtWIB = t => new Date(t + 7 * 3600e3).toISOString().slice(0, 19).replace('T', ' ');
const jamGeser = (s, jam) => { const t = Date.UTC(+s.slice(0, 4), +s.slice(5, 7) - 1, +s.slice(8, 10), +s.slice(11, 13) + jam, +s.slice(14, 16), +s.slice(17, 19));
  return new Date(t).toISOString().slice(0, 19).replace('T', ' '); };
// TID: huruf besar, buang buntut "-xxx" / spasi, angka tanpa nol depan
const kTid = s => { const t = String(s || '').trim().split('-', 1)[0].trim().split(/\s+/)[0].toUpperCase(); return /^\d+$/.test(t) ? t.replace(/^0+(?=\d)/, '') : t; };
const TOL = 5;   // pembulatan sen
async function paralel(list, n, fn){
  let i = 0; const kerja = async () => { while(i < list.length){ const x = list[i++]; await fn(x); } };
  await Promise.all(Array.from({length: Math.min(n, list.length)}, kerja));
}
function cekRes(r){
  if(r.redirected && /login|signin/i.test(r.url)) throw new Error('sesi BO habis — login ulang');
  if(!r.ok) throw new Error('HTTP ' + r.status);
}
async function salin(t){
  try{ await navigator.clipboard.writeText(t); }
  catch(e){ const ta = document.createElement('textarea'); ta.value = t; document.body.appendChild(ta); ta.select(); document.execCommand('copy'); ta.remove(); }
}

// ---------- 1. COIN LOG ----------
const clAwal = t => t + ' 01:00:00', clAkhir = t => geser(t, 1) + ' 00:59:59';
let clUrlCache = null;
async function clUrl(){
  if(clUrlCache) return clUrlCache;
  let u = location.origin + '/agent_credit_logs';
  try{ const g = await fetch(u, {credentials: 'same-origin'}); if(g.ok){ const m = (await g.text()).match(/agent_credit_logs\/(\d+)/); if(m) u += '/' + m[1]; } }catch(e){}
  return (clUrlCache = u);
}
// UG (/agent_credit_logs/<ID>): 1 tanggal = D 12:00 – D+1 11:59 -> tarik D−1 s/d D. BO lain: D s/d D+1.
async function clRange(tgl){ return /\/agent_credit_logs\/\d+$/.test(await clUrl()) ? {date: geser(tgl, -1), date_end: tgl} : {date: tgl, date_end: geser(tgl, 1)}; }
async function tarikCoinLog(tgl){
  const r = await fetch(await clUrl(), {method: 'POST', credentials: 'same-origin',
    headers: {'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8', 'X-Requested-With': 'XMLHttpRequest'},
    body: new URLSearchParams(Object.assign({_token: csrf()}, await clRange(tgl))).toString()});
  cekRes(r);
  const doc = new DOMParser().parseFromString(await r.text(), 'text/html');
  const tb = doc.querySelector('#credit-logs') || doc.querySelector('table');
  if(!tb) throw new Error('tabel Credit Logs nggak ketemu (sesi BO habis?)');
  const a = clAwal(tgl), z = clAkhir(tgl), rows = [];
  for(const tr of tb.querySelectorAll('tbody tr')){
    const c = tr.cells; if(c.length < 8) continue;
    const t = c[1].textContent.trim();
    if(!/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(t) || t < a || t > z) continue;
    rows.push({t, tid: c[2].textContent.trim(), tipe: c[3].textContent.trim().replace(/\s+/g, ' '),
      deb: angka(c[4].textContent), kre: angka(c[5].textContent), bal: angka(c[6].textContent), by: c[7].textContent.trim()});
  }
  return rows;   // paling baru di atas
}

// ---------- 2. BO Transaction New Record ----------
const GIGA = /^\/transactions\//.test(location.pathname);
const TRX = GIGA ? {form: '/transactions/transaction_new_record', ajax: '/transactions/transaction_new_record_ajax'} : {form: '/transaction', ajax: '/transaction_ajax'};
const HDR = {'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8', 'X-Requested-With': 'XMLHttpRequest'};
let formCache = null;
async function formBO(){
  if(formCache) return formCache;
  const r = await fetch(TRX.form, {credentials: 'include'}); cekRes(r);
  const f = new DOMParser().parseFromString(await r.text(), 'text/html').getElementById('searchForm');
  if(!f) throw new Error('form Transaction New Record nggak ketemu');
  const opsi = n => [...((f.querySelector(`[name="${n}"]`) || {}).options || [])];
  const confirm = opsi('status').find(o => /^confirm/i.test(o.text.trim()));
  const stAll = opsi('status').find(o => /^all$/i.test(o.text.trim()) || o.value === 'all');
  const fmAll = opsi('fund_methods[]').find(o => /^all$/i.test(o.text.trim()) || o.value === 'all');
  const kolCari = f.querySelector('[name="form_option"]') ? 'form_option' : f.querySelector('[name="search_criteria"]') ? 'search_criteria' : '';
  const optTid = kolCari ? opsi(kolCari).find(o => /transaction\s*id/i.test(o.text)) : null;
  if(!confirm) throw new Error('filter status Confirm di BO nggak kebaca');
  const pairs = [];
  [...f.elements].forEach(el => {
    if(!el.name || el.disabled || el.multiple) return;
    if(/^(submit|button|file|checkbox|radio)$/i.test(el.type || '')) return;   // Show Promotion / Subsidi = OFF
    pairs.push([el.name, el.tagName === 'SELECT' ? (([...el.options].find(o => o.selected) || el.options[0] || {}).value || '') : (el.value || '')]);
  });
  return (formCache = {pairs, confirm: confirm.value, stAll: stAll ? stAll.value : '', fmAll: fmAll ? fmAll.value : 'all', kolCari, optTid: optTid ? optTid.value : ''});
}
// parser baris (UG & GIGA): [Debit, Credit] dari .amount_font, jam pertama = Transaction Date, jam terakhir = confirm
const tidDari = seg => ((seg.match(/form\/[^"']*["'][^>]*>\s*([A-Za-z0-9]{5,})\s*<\/a>/) || seg.match(/>\s*(\d{5,})\s*<\/a>/) || [])[1] || '');
const fmDari = seg => { const m = seg.match(/<td align="center">\s*([^<]+?)\s*<\/td>/); if(m) return m[1].trim();
  const c = seg.split(/<td\b/).slice(1); return c[7] ? c[7].slice(c[7].indexOf('>') + 1, c[7].indexOf('</td>')).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim() : ''; };
function bacaBO(s){
  const out = [], i = s.indexOf('<tbody'); if(i < 0) return out;
  let z = s.indexOf('<tfoot', i); if(z < 0) z = s.lastIndexOf('</tbody>');
  s = s.slice(i, z > i ? z : s.length).replace(/<!--[\s\S]*?-->/g, '');
  const re = /<tr[^>]*>\s*<td[^>]*>\s*\d+\s*<\/td>/g, pos = []; let m; while((m = re.exec(s))) pos.push(m.index);
  for(let k = 0; k < pos.length; k++){
    const seg = s.slice(pos[k], k + 1 < pos.length ? pos[k + 1] : s.length);
    const tid = tidDari(seg); if(!tid) continue;
    const a = [...seg.matchAll(/class="amount_font[^"]*"[^>]*>([^<]*)</g)].map(x => angka(x[1]));
    if(a.length < 2) continue;   // tanpa kolom Debit + Credit = arah nggak bisa dipastiin
    const um = seg.match(/member_details\/[^"'>]*["'][^>]*>([\s\S]*?)<\/a>/);
    const user = um ? (um[1].replace(/<[^>]+>/g, ' ').trim().split(/\s+/).filter(w => !/^new$/i.test(w)).pop() || '') : '';
    const jam = seg.match(/\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}/g) || [];
    const st = (seg.replace(/<[^>]+>/g, ' ').match(/\b(Confirmed|Confirm|In Progress|Rejected|Reject|Cancelled|Cancel)\b/i) || ['', ''])[1];
    out.push({tid, k: kTid(tid), user, debit: a[0], credit: a[1], fm: fmDari(seg), trxT: jam[0] || '', conf: jam[jam.length - 1] || '', status: st});
  }
  return out;
}
async function postBO(isi){
  const F = await formBO(), body = new URLSearchParams();
  F.pairs.forEach(([k, v]) => { if(k === '_token') v = csrf() || v; if(k in isi) v = isi[k]; body.append(k, v); });
  body.append('fund_methods[]', F.fmAll); body.append('promo_data', '');
  let e0;
  for(let n = 0; n < 3; n++){
    try{ const r = await fetch(TRX.ajax, {method: 'POST', credentials: 'include', headers: HDR, body: body.toString()}); cekRes(r); return bacaBO(await r.text()); }
    catch(e){ e0 = e; if(/sesi BO habis/.test(e.message)) break; await sleep(800 * (n + 1)); }
  }
  throw e0;
}
// potongan per jam: tgl 00–23 + kemarin 20–23
function potongan(tgl){
  const out = [];
  for(let h = 20; h < 24; h++) out.push(awalJam(geser(tgl, -1), h));
  for(let h = 0; h < 24; h++) out.push(awalJam(tgl, h));
  return out.filter(a => a <= Date.now());
}
async function tarikBO(tgl, prog){
  const F = await formBO(), pot = potongan(tgl), out = []; let selesai = 0, gagal = '';
  await paralel(pot, 6, async a => {
    if(gagal) return;
    try{
      const isi = {daterange: fmtWIB(a) + ' - ' + fmtWIB(a + 3600e3 - 1000), status: F.confirm, form_option: 'Search'};
      out.push(...await postBO(isi));
    }catch(e){ gagal = gagal || e.message; }
    prog(++selesai, pot.length);
  });
  if(gagal) throw new Error('BO: ' + gagal);
  const lihat = new Set();   // baris dobel di batas jam
  return out.filter(x => { if(lihat.has(x.k)) return false; lihat.add(x.k); return true; });
}
// cari 1 TID di BO (7 hari ke belakang s/d tgl, semua status)
async function cariTidBO(tid, tgl){
  const F = await formBO(); if(!F.kolCari || !F.optTid) return null;
  const isi = {daterange: geser(tgl, -7) + ' 00:00:00 - ' + geser(tgl, 1) + ' 23:59:59', status: F.stAll};
  isi[F.kolCari] = F.optTid;
  if(F.kolCari === 'form_option') isi.transaction_id = tid; else isi.search_field = tid;
  const L = await postBO(isi);
  return L.find(x => x.k === kTid(tid)) || null;
}

// ---------- 3. COCOKIN ----------
function cocokin(tgl, cl, bo){
  const wA = tgl + ' 00:00:00', wZ = tgl + ' 23:59:59';    // jam confirm BO = jam Coin Log − 1 jam
  const lewat = {}, C = new Map();
  for(const x of cl){
    if(!x.tid){ const o = lewat[x.tipe] || (lewat[x.tipe] = {n: 0, deb: 0, kre: 0}); o.n++; o.deb += x.deb; o.kre += x.kre; continue; }
    const k = kTid(x.tid); (C.get(k) || C.set(k, []).get(k)).push(x);
  }
  const B = new Map(), besok = [];
  for(const b of bo){
    if(!b.conf || b.conf < wA) continue;                    // confirm sebelum tgl -> Coin Log tgl kemarin
    if(b.conf > wZ){ if(b.trxT.slice(0, 10) === tgl) besok.push(b); continue; }   // confirm sesudah -> Coin Log besok
    B.set(b.k, b);
  }
  const cocok = [], arah = [], beda = [], logSaja = [], boSaja = [];
  for(const [k, L] of C){
    const b = B.get(k), logNet = L.reduce((t, x) => t + x.kre - x.deb, 0);
    const info = {tid: L[0].tid, tipe: [...new Set(L.map(x => x.tipe))].join(' + '), t: L[0].t, n: L.length,
      logDeb: L.reduce((t, x) => t + x.deb, 0), logKre: L.reduce((t, x) => t + x.kre, 0), logNet};
    if(!b){ logSaja.push(info); continue; }
    const boNet = b.debit - b.credit, y = Object.assign(info, {user: b.user, fm: b.fm, boDeb: b.debit, boKre: b.credit, boNet, conf: b.conf, trxT: b.trxT});
    if(Math.abs(logNet - boNet) <= TOL) (L.length > 1 ? beda : cocok).push(Object.assign(y, L.length > 1 ? {ket: 'TID ' + L.length + '× di Coin Log (net pas)'} : {}));
    else if(Math.abs(logNet + boNet) <= TOL && boNet) arah.push(Object.assign(y, {ket: 'BO ' + (b.credit ? 'Credit' : 'Debit') + ' → Coin Log harusnya ' + (b.credit ? 'Debit' : 'Credit') + ', tapi ' + (y.logKre ? 'Credit' : 'Debit')}));
    else beda.push(Object.assign(y, {ket: (L.length > 1 ? 'TID ' + L.length + '× di Coin Log · ' : '') + 'selisih ' + sgn(logNet - boNet)}));
  }
  for(const [k, b] of B) if(!C.has(k)) boSaja.push(b);
  const sum = (L, f) => L.reduce((t, x) => t + f(x), 0);
  const akhir = cl[0], awal = cl[cl.length - 1];
  return {tgl, cocok, arah, beda, logSaja, boSaja, besok, lewat,
    nLog: cl.length, nLogTid: C.size, nBO: B.size,
    saldoAwal: awal ? awal.bal - awal.kre + awal.deb : 0, saldoAkhir: akhir ? akhir.bal : 0, gerak: sum(cl, x => x.kre - x.deb),
    efLogSaja: sum(logSaja, x => x.logNet), efBoSaja: sum(boSaja, x => x.debit - x.credit), efBeda: sum(beda, x => x.logNet - x.boNet), efArah: sum(arah, x => x.logNet - x.boNet)};
}

// ---------- 4. UI ----------
const css = document.createElement('style');
css.textContent = `
#clvb-btn{position:fixed;left:14px;bottom:14px;z-index:2147483000;background:#2a2550;color:#fff;border:1px solid #6d5dfc;border-radius:20px;padding:8px 14px;font:600 13px system-ui;cursor:pointer;box-shadow:0 4px 14px #0006}
#clvb{position:fixed;left:14px;bottom:58px;z-index:2147483000;width:min(1100px,calc(100vw - 28px));max-height:calc(100vh - 80px);overflow:auto;background:#15132a;color:#e8e6ff;border:1px solid #3b3670;border-radius:12px;padding:14px 16px;font:13px/1.45 system-ui;box-shadow:0 10px 40px #000a;display:none}
#clvb h3{margin:0 0 2px;font-size:16px}#clvb small{color:#9a96c0}
#clvb .bar{display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin:10px 0}
#clvb button{background:#2a2550;color:#e8e6ff;border:1px solid #4b4590;border-radius:6px;padding:5px 10px;cursor:pointer;font:inherit}
#clvb button:hover{background:#3a3470}#clvb button:disabled{opacity:.5;cursor:default}
#clvb input[type=date]{background:#0e0c20;color:#e8e6ff;border:1px solid #4b4590;border-radius:6px;padding:4px 6px;font:inherit}
#clvb .grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(170px,1fr));gap:8px;margin:8px 0}
#clvb .c{background:#1d1a38;border:1px solid #2f2a5c;border-radius:8px;padding:8px 10px;cursor:default}
#clvb .c.klik{cursor:pointer}#clvb .c.on{outline:2px solid #6d5dfc}
#clvb .c b{display:block;font-size:17px}#clvb .ok{color:#4ade80}#clvb .bad{color:#f87171}#clvb .warn{color:#fbbf24}
#clvb table{width:100%;border-collapse:collapse;margin-top:6px;font-size:12px}
#clvb th,#clvb td{border-bottom:1px solid #2a2650;padding:4px 6px;text-align:left;vertical-align:top}
#clvb th{position:sticky;top:-14px;background:#15132a;color:#9a96c0;font-weight:600}
#clvb td.n{text-align:right;font-variant-numeric:tabular-nums;white-space:nowrap}#clvb td.m{font-family:ui-monospace,monospace}
#clvb .x{float:right;background:none;border:none;font-size:18px;color:#9a96c0}`;
document.head.appendChild(css);
const btn = document.createElement('button'); btn.id = 'clvb-btn'; btn.textContent = '🪙 Coin Log vs BO';
const pn = document.createElement('div'); pn.id = 'clvb';
pn.innerHTML = `<button class="x" type="button" id="clvb-x">×</button>
  <h3>🪙 Coin Log vs BO per TID <small>v0.1.1</small></h3>
  <small>Coin Log <b>D 01:00:00 – D+1 00:59:59</b> vs BO Transaction New Record <b>Confirm</b>, jam confirm <b>D 00:00 – 23:59</b> WIB.
  Arah harus kebalik: <b>BO Credit = Coin Log Debit</b>, <b>BO Debit = Coin Log Credit</b>.</small>
  <div class="bar"><button type="button" id="clvb-prev">◀</button><input type="date" id="clvb-tgl"><button type="button" id="clvb-next">▶</button>
    <button type="button" id="clvb-go">🔍 Cek</button><span id="clvb-st"></span></div>
  <div id="clvb-hasil"></div>`;
document.body.append(btn, pn);
const tglEl = $('#clvb-tgl'), st = $('#clvb-st'), hasilEl = $('#clvb-hasil');
tglEl.value = hariWIB(1);
btn.onclick = () => { pn.style.display = pn.style.display === 'block' ? 'none' : 'block'; };
$('#clvb-x').onclick = () => { pn.style.display = 'none'; };
const setTgl = t => { if(t > hariWIB(0)) t = hariWIB(0); tglEl.value = t; };
$('#clvb-prev').onclick = () => setTgl(geser(tglEl.value || hariWIB(1), -1));
$('#clvb-next').onclick = () => setTgl(geser(tglEl.value || hariWIB(1), 1));
$('#clvb-go').onclick = () => jalan();

let H = null, run = 0, tab = 'masalah';
async function jalan(){
  const tgl = tglEl.value; if(!/^\d{4}-\d{2}-\d{2}$/.test(tgl)) return;
  const id = ++run, t0 = Date.now(), aktif = () => id === run;
  $('#clvb-go').disabled = true; st.className = ''; H = null; hasilEl.innerHTML = '';
  let pLog = '⏳', pBO = '0/?';
  const tulis = () => { if(aktif()) st.textContent = `Coin Log ${pLog} · BO ${pBO}`; };
  tulis();
  try{
    const [cl, bo] = await Promise.all([
      tarikCoinLog(tgl).then(r => { pLog = '✓ ' + r.length + ' baris'; tulis(); return r; }),
      tarikBO(tgl, (a, b) => { pBO = a + '/' + b + ' jam'; tulis(); })
    ]);
    if(!aktif()) return;
    let r = cocokin(tgl, cl, bo);
    // Coin Log saja -> cari per TID di BO (maks 60). Ketemu + Confirm + jam confirm masuk tgl ini (trx lebih lama dari kemarin 20:00) -> ikut dicocokin.
    const cari = r.logSaja.slice(0, 60), hasilCari = new Map(); let n = 0;
    if(cari.length){
      await paralel(cari, 4, async x => {
        let v; try{ const b = await cariTidBO(x.tid, tgl); v = b ? b : 'nggak ada'; }catch(e){ v = 'gagal: ' + e.message; }
        hasilCari.set(kTid(x.tid), v);
        if(aktif()) st.textContent = `Cari TID Coin Log saja di BO ${++n}/${cari.length}…`;
      });
      if(!aktif()) return;
      const tambah = [...hasilCari.values()].filter(b => typeof b === 'object' && /^confirm/i.test(b.status));
      if(tambah.length) r = cocokin(tgl, cl, bo.concat(tambah));
      r.logSaja.forEach(x => { if(hasilCari.has(kTid(x.tid))) x.cari = hasilCari.get(kTid(x.tid)); });
    }
    if(!aktif()) return;
    r.detik = ((Date.now() - t0) / 1000).toFixed(1);
    H = r; tab = (r.arah.length + r.beda.length + r.logSaja.length + r.boSaja.length) ? 'masalah' : 'cocok';
    render();
    st.textContent = `✓ ${tgl} · ${r.detik} dtk`;
  }catch(e){
    if(!aktif()) return;
    st.className = 'bad'; st.textContent = '⚠ ' + e.message + ' — klik Cek lagi';
  }finally{ if(aktif()) $('#clvb-go').disabled = false; }
}
const ketCari = x => !x.cari ? '' : typeof x.cari === 'string' ? 'BO: ' + x.cari
  : `BO: ${x.cari.status || '?'} · confirm ${x.cari.conf} (Coin Log ${jamGeser(x.cari.conf, 1)}) · ${x.cari.user} · Dr ${rp(x.cari.debit)} / Cr ${rp(x.cari.credit)}`
    + (Math.abs((x.cari.debit - x.cari.credit) + x.logNet) <= TOL && x.logNet ? ' · ⚠ arah nggak kebalik' : '');
function baris(){
  const r = H, L = [];
  const p = (jenis, x) => L.push(Object.assign({jenis}, x));
  if(tab === 'masalah' || tab === 'arah') r.arah.forEach(x => p('Arah nggak kebalik', x));
  if(tab === 'masalah' || tab === 'beda') r.beda.forEach(x => p('Nominal beda', x));
  if(tab === 'masalah' || tab === 'log') r.logSaja.forEach(x => p('Coin Log saja', Object.assign({}, x, {ket: ketCari(x)})));
  if(tab === 'masalah' || tab === 'bo') r.boSaja.forEach(b => p('BO saja', {tid: b.tid, user: b.user, fm: b.fm, boDeb: b.debit, boKre: b.credit, boNet: b.debit - b.credit, conf: b.conf, trxT: b.trxT, ket: 'nggak ada di Coin Log ' + clAwal(r.tgl).slice(5) + ' – ' + clAkhir(r.tgl).slice(5)}));
  if(tab === 'besok') r.besok.forEach(b => p('Confirm besok', {tid: b.tid, user: b.user, fm: b.fm, boDeb: b.debit, boKre: b.credit, boNet: b.debit - b.credit, conf: b.conf, trxT: b.trxT, ket: 'Transaction Date ' + r.tgl + ', confirm ' + b.conf + ' → Coin Log tgl berikutnya'}));
  if(tab === 'cocok') r.cocok.forEach(x => p('Cocok', x));
  return L;
}
function render(){
  const r = H; if(!r){ hasilEl.innerHTML = ''; return; }
  const kartu = (k, judul, v, kls, sub) => `<div class="c klik${tab === k ? ' on' : ''}" data-tab="${k}"><small>${judul}</small><b class="${kls}">${v}</b>${sub ? '<small>' + sub + '</small>' : ''}</div>`;
  const nMasalah = r.arah.length + r.beda.length + r.logSaja.length + r.boSaja.length;
  const lewat = Object.entries(r.lewat).map(([t, o]) => `${esc(t)} ${o.n}× (${sgn(o.kre - o.deb)})`).join(' · ');
  const L = baris();
  hasilEl.innerHTML = `
    <div class="grid">
      <div class="c"><small>Coin Log ${esc(clAwal(r.tgl).slice(5))} – ${esc(clAkhir(r.tgl).slice(5))}</small><b>${r.nLog} baris</b><small>${r.nLogTid} TID dicocokin</small></div>
      <div class="c"><small>Saldo Coin Log</small><b>${rp(r.saldoAkhir)}</b><small>awal ${rp(r.saldoAwal)} · naik ${sgn(r.saldoAkhir - r.saldoAwal)}<br>trx Credit − Debit ${sgn(r.gerak)}${Math.abs(r.saldoAkhir - r.saldoAwal - r.gerak) > TOL ? ' · di luar trx (top up dll) ' + sgn(r.saldoAkhir - r.saldoAwal - r.gerak) : ''}</small></div>
      <div class="c"><small>BO confirm ${esc(r.tgl.slice(5))} 00:00 – 23:59</small><b>${r.nBO} TID</b></div>
      ${kartu('masalah', 'Total masalah', nMasalah, nMasalah ? 'bad' : 'ok', nMasalah ? 'efek coin ' + sgn(r.efArah + r.efBeda + r.efLogSaja - r.efBoSaja) : 'semua pas ✓')}
      ${kartu('cocok', 'Cocok (arah kebalik ✓)', r.cocok.length, 'ok')}
      ${kartu('arah', 'Arah nggak kebalik', r.arah.length, r.arah.length ? 'bad' : 'ok', r.arah.length ? sgn(r.efArah) : '')}
      ${kartu('beda', 'Nominal beda / dobel', r.beda.length, r.beda.length ? 'bad' : 'ok', r.beda.length ? sgn(r.efBeda) : '')}
      ${kartu('log', 'Coin Log saja', r.logSaja.length, r.logSaja.length ? 'warn' : 'ok', r.logSaja.length ? sgn(r.efLogSaja) : '')}
      ${kartu('bo', 'BO saja', r.boSaja.length, r.boSaja.length ? 'warn' : 'ok', r.boSaja.length ? 'efek ' + sgn(r.efBoSaja) : '')}
      ${kartu('besok', 'BO confirm besok (info)', r.besok.length, '', 'trx tgl ini, masuk Coin Log besok')}
    </div>
    ${lewat ? `<small>Coin Log tanpa TID (nggak dicocokin): ${lewat}</small>` : ''}
    <div class="bar"><b>${esc({masalah: 'Semua masalah', cocok: 'Cocok', arah: 'Arah nggak kebalik', beda: 'Nominal beda / dobel', log: 'Coin Log saja', bo: 'BO saja', besok: 'BO confirm besok'}[tab])}</b> <small>(${L.length})</small>
      <span style="flex:1"></span><button type="button" id="clvb-copy">⧉ Salin tabel</button><button type="button" id="clvb-xlsx">⬇ Excel</button></div>
    ${L.length ? `<table><thead><tr><th>Jenis</th><th>TID</th><th>User</th><th>Coin Log</th><th class="n">CL Debit</th><th class="n">CL Credit</th><th>BO</th><th class="n">BO Debit</th><th class="n">BO Credit</th><th>Keterangan</th></tr></thead><tbody>
      ${L.slice(0, 1000).map(x => `<tr><td class="${/Cocok/.test(x.jenis) ? 'ok' : /saja|besok/.test(x.jenis) ? 'warn' : 'bad'}">${esc(x.jenis)}</td><td class="m">${esc(x.tid)}</td><td>${esc(x.user || '')}</td>
        <td>${x.t ? esc(x.tipe) + '<br><small>' + esc(x.t) + '</small>' : '-'}</td><td class="n">${x.logDeb ? rp(x.logDeb) : ''}</td><td class="n">${x.logKre ? rp(x.logKre) : ''}</td>
        <td>${x.conf ? esc(x.fm || '') + '<br><small>confirm ' + esc(x.conf) + '</small>' : '-'}</td><td class="n">${x.boDeb ? rp(x.boDeb) : ''}</td><td class="n">${x.boKre ? rp(x.boKre) : ''}</td>
        <td><small>${esc(x.ket || '')}</small></td></tr>`).join('')}
      </tbody></table>${L.length > 1000 ? '<small>… ditampilin 1.000 baris pertama, sisanya ada di Excel / Salin</small>' : ''}` : '<div class="ok" style="margin:6px 0">Nggak ada baris.</div>'}`;
}
const kolom = ['Jenis', 'TID', 'User', 'Coin Log tipe', 'Coin Log jam', 'CL Debit', 'CL Credit', 'BO fund method', 'BO confirm', 'BO Debit', 'BO Credit', 'Keterangan'];
const keBaris = x => [x.jenis, x.tid, x.user || '', x.tipe || '', x.t || '', x.logDeb || '', x.logKre || '', x.fm || '', x.conf || '', x.boDeb || '', x.boKre || '', x.ket || ''];
hasilEl.addEventListener('click', e => {
  const c = e.target.closest('.c.klik'); if(c){ tab = c.dataset.tab; render(); return; }
  if(e.target.closest('#clvb-copy')){ const L = baris(); salin([kolom, ...L.map(keBaris)].map(b => b.join('\t')).join('\n')); st.textContent = '✓ ' + L.length + ' baris disalin'; }
  if(e.target.closest('#clvb-xlsx')){
    const sh = (nama, L) => ({nama, kolom, baris: L.map(keBaris), uang: [5, 6, 9, 10]});
    const simpan = tab; const ambil = t => { tab = t; const L = baris(); tab = simpan; return L; };
    unduh(xlsx([sh('Masalah', ambil('masalah')), sh('Cocok', ambil('cocok')), sh('Confirm besok', ambil('besok'))]),
      'coinlog-vs-bo_' + location.host.split('.')[0] + '_' + H.tgl + '.xlsx');
  }
});

// ---------- xlsx mini (zip STORE, tanpa library) ----------
const CRC = (() => { const t = new Uint32Array(256); for(let n = 0; n < 256; n++){ let c = n; for(let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; }
  return b => { let c = 0xFFFFFFFF; for(let i = 0; i < b.length; i++) c = t[(c ^ b[i]) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; }; })();
function zip(files){
  const enc = new TextEncoder(), parts = [], cent = []; let off = 0;
  for(const [nama, isi] of files){
    const nm = enc.encode(nama), d = enc.encode(isi), crc = CRC(d), lh = new DataView(new ArrayBuffer(30));
    lh.setUint32(0, 0x04034b50, true); lh.setUint16(4, 20, true); lh.setUint32(14, crc, true); lh.setUint32(18, d.length, true); lh.setUint32(22, d.length, true); lh.setUint16(26, nm.length, true);
    parts.push(lh.buffer, nm, d);
    const ch = new DataView(new ArrayBuffer(46));
    ch.setUint32(0, 0x02014b50, true); ch.setUint16(4, 20, true); ch.setUint16(6, 20, true); ch.setUint32(16, crc, true); ch.setUint32(20, d.length, true); ch.setUint32(24, d.length, true); ch.setUint16(28, nm.length, true); ch.setUint32(42, off, true);
    cent.push(ch.buffer, nm); off += 30 + nm.length + d.length;
  }
  const cLen = cent.reduce((s, x) => s + x.byteLength, 0), e = new DataView(new ArrayBuffer(22));
  e.setUint32(0, 0x06054b50, true); e.setUint16(8, files.length, true); e.setUint16(10, files.length, true); e.setUint32(12, cLen, true); e.setUint32(16, off, true);
  return new Blob([...parts, ...cent, e.buffer], {type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'});
}
function xlsx(sheets){
  const x = s => String(s).replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
  const kol = i => (i >= 26 ? String.fromCharCode(64 + Math.floor(i / 26)) : '') + String.fromCharCode(65 + i % 26);
  const sel = (v, i, n, s) => v === '' || v == null ? '' : typeof v === 'number' ? `<c r="${kol(i)}${n}"${s ? ' s="' + s + '"' : ''}><v>${v}</v></c>` : `<c r="${kol(i)}${n}" t="inlineStr"${s ? ' s="' + s + '"' : ''}><is><t>${x(v)}</t></is></c>`;
  const sheetXml = sh => { const u = new Set(sh.uang || []);
    return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><sheetData>`
      + [sh.kolom, ...sh.baris].map((b, j) => `<row r="${j + 1}">` + b.map((v, i) => sel(v, i, j + 1, j === 0 ? 1 : (u.has(i) && typeof v === 'number' ? 2 : 0))).join('') + '</row>').join('') + '</sheetData></worksheet>'; };
  const styles = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><numFmts count="1"><numFmt numFmtId="164" formatCode="#,##0.00"/></numFmts><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="3"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/><xf numFmtId="164" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/></cellXfs></styleSheet>';
  const ns = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
  return zip([
    ['[Content_Types].xml', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>'
      + sheets.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('')
      + '<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>'],
    ['_rels/.rels', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="' + ns + '/officeDocument" Target="xl/workbook.xml"/></Relationships>'],
    ['xl/workbook.xml', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="' + ns + '"><sheets>'
      + sheets.map((sh, i) => `<sheet name="${x(sh.nama)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('') + '</sheets></workbook>'],
    ['xl/_rels/workbook.xml.rels', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'
      + sheets.map((_, i) => `<Relationship Id="rId${i + 1}" Type="${ns}/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('')
      + `<Relationship Id="rId${sheets.length + 1}" Type="${ns}/styles" Target="styles.xml"/></Relationships>`],
    ['xl/styles.xml', styles],
    ...sheets.map((sh, i) => [`xl/worksheets/sheet${i + 1}.xml`, sheetXml(sh)])
  ]);
}
function unduh(blob, nama){
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = nama;
  document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 30000);
}
})();
