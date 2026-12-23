// ==UserScript==
// @name         WD Auto Manager (Dashboard)
// @namespace    http://tampermonkey.net/
// @version      3.3.9
// @description  Dashboard auto confirm / reject WD per gateway (jenis bank / e-wallet dibaca dari BO per web) & nominal + Refund Bridge (mode Tab qrishoki: tab mati / ketiduran -> otomatis ambil langsung pakai login qrishoki Chrome ini) + DOUBLE CONFIRM cuma di-reject kalau REFUND (walau gateway diblokir) + NEW MEMBER (WD pertama / "First Time" di BO) bisa ON / OFF: OFF = nggak di-auto confirm / auto reject, dibiarkan pending + CEK INVALID WB100% (WELCOME BONUS 100% + daftar pakai E-wallet / SEABANK / JENIUS / BTPN / JAGO / ALLO: INVALID / CANCEL PROMO = WD ditahan + format CUT SALDO, yang lolos diproses) + pilih manual (centang) + menu WD Manual (salin baris WD pending persis kayak tabel BO, kolom No. s/d Debit, dipisah tab buat ditempel ke sheet; pilih bank / e-wallet yang MANUAL (yang lagi Auto Confirm PG tetap lewat PG, nggak dimanualin), saklar Auto kirim ke Google Sheet tanpa Apps Script: baris WD (K–U) ditulis mulai kolom K di bawah baris terakhir lewat akun robot (Sheets API), TID yang udah ada nggak dikirim ulang, ID (B) / NOMINAL (G) / STATUS (J) + warna MERAH baris itu dibaca balik, dashboard cuma nampilin ID · NOMINAL · STATUS; saklar Auto confirm MANUAL: WD yang udah ketempel & barisnya nggak merah -> J diisi BOT lalu di-confirm di belakang layar pakai payment Manual (payment=0), yang merah dibiarin + note MERAH; WD >= 2 juta baru ditempel & diproses setelah diklik (✓ Proses / ✓ Confirm >= 2jt); WD tetap tampil di dashboard sampai J = SUCCESS; jalur cepat: WD baru langsung ditempel (baca K:M aja), BOT + confirm langsung nyusul, status sheet dibaca tiap 5 detik; 📦 Pindah ke buku coin (E-wallet): baris AUTOWD sampai batas (diatur, default 400) -> stop nempel + LAGI DIPINDAH MOHON TUNGGU -> nunggu semua J SUCCESS (FAILED: tunggu 5 menit / peringatan) -> sheet sumber (pilih dari daftar sheet bot) disalin ke buku tujuan (link + sheet dipilih, ada link buka; kolom dicari dari judul: USERID, TIME, BCA WD xx, NAME, RECEIPT, anti dobel) -> saldo AUTOWD B1-B7 dicocokin sama buku coin baris 4, WD yang udah masuk sheet manual nggak pernah di-confirm PG) + win/lose per betting type untuk WD >= 2 juta + cek risky level member yang main SPORT + Account Management (cari member, Member ID / Agent ID bisa diklik ke Member details, saldo + status + suspend member, lihat rekening terdaftar, Tambah / Ganti / Perbaiki / Aktif-Nonaktif rekening, cek rekening terdaftar di ID lain, Kunci / Buka Kunci dengan cek status) + Adjust Deposit / Withdrawal (paste baris transaksi -> Admin Deposit QRISHOKI, Manual Adjustment, Adjust Withdrawal) + auto Confirm di Instant Transaction + Settlement deposit qrishoki per sesi (S1 00-06, S2 06-18, S3 18-24 WIB per paid date, kotor/bersih, salin 8 kolom ke sheet) + Settlement berjalan di dashboard BO (Active balance qrishoki + WD Pending + WD Success hari ini termasuk fee, salin WEB + nominal) + Balance Mutation Report qrishoki (Settlement hari ini, Gross / Nett bisa di-copy) + Selisih Deposit (qrishoki Success per paid date vs BO Transaction New Record Credit Confirm, keluarin ID + nominal + TID yang selisih) + Auto reject GAGAL PG (WD yang udah dikirim ke PG tapi balik abu / putih & nggak ada di qrishoki -> reject, alasan bisa diatur, default OFF) + Selisih Withdraw (qrishoki Withdraw Report Success, Total Amount vs BO Debit Confirm yang diproses Payment Gateway + yang di-approve akun @qrishoki) + Cek Buku BO UG & GIGA (COIN buku per tanggal = rumus COIN HISTORY!A3 s/d tanggal itu vs saldo akhir Coin Log 01:00:00 – 00:59:59 besoknya, cek utama + Google Sheet semua tab & semua baris (kecuali tab di-lock) vs BO Transaction Summary per fund method + Withdraw (WD yang di-confirm lalu di-adjust balik nggak dihitung selisih) + Promotion + Rebate, Credit Log ber-ID vs UP / CUT CREDIT, cek ID + nominal kalau nggak pas) + Coin Log (BO Credit Logs per hari 01:00:00 – 00:59:59 besoknya, download Excel + salin saldo akhir). Confirm SELALU lewat Payment Gateway (anti Manual). DOUBLE CONFIRM nggak pernah di-confirm. Proses lewat request langsung ke BO + Sesi qrishoki tempel (qrishoki login di profile Chrome lain, tanpa bridge) + Login qrishoki khusus menu Settlement per web (ikut Refund / Chrome ini / Profile lain)
// @author       You
// @include      *instant_transaction*
// @include      *instanttransaction*
// @match        https://linkpembayaran.online/*
// @icon         https://www.google.com/s2/favicons?sz=64&domain=ug-admin4.com
// @grant        GM_xmlhttpRequest
// @grant        GM_getValue
// @grant        GM_setValue
// @grant        GM_info
// @grant        GM_addValueChangeListener
// @grant        GM_removeValueChangeListener
// @connect      raw.githubusercontent.com
// @connect      api.github.com
// @connect      linkpembayaran.online
// @connect      cekrekmega.netlify.app
// @connect      docs.google.com
// @connect      googleusercontent.com
// @connect      oauth2.googleapis.com
// @connect      sheets.googleapis.com
// @updateURL    https://raw.githubusercontent.com/stevenkwok07/cs-helper/main/wd-auto-manager.user.js
// @downloadURL  https://raw.githubusercontent.com/stevenkwok07/cs-helper/main/wd-auto-manager.user.js
// ==/UserScript==

(() => {
'use strict';
// v2.21.0: script pakai GM_xmlhttpRequest (baca refund qrishoki), jadi jalan di sandbox Tampermonkey.
// Variabel / fungsi halaman BO (jQuery, confirm, enablePGAwithdraw) diambil lewat PW (window asli halaman).
const PW = (typeof unsafeWindow !== 'undefined' && unsafeWindow) ? unsafeWindow : window;
if (window.top !== window.self) return;
// v2.32.0: jangan jalan dobel (mis. loader + script lengkap versi lama dua-duanya ON di Tampermonkey)
if (typeof __HOT__ === 'undefined' || !__HOT__) {
  const kunciJalan = 'wdmJalan';
  if (document.documentElement.dataset[kunciJalan]) { console.warn('[WD Manager] udah jalan dari script lain (loader / versi lama) — yang ini berhenti. Matikan salah satu di Tampermonkey.'); return; }
  document.documentElement.dataset[kunciJalan] = '1';
}

// v2.64.0: SESI QRISHOKI TEMPEL — qrishoki login di profile Chrome LAIN (atau profile ini udah login akun qrishoki lain).
//   Cookie sesi qrishoki dari profile asal ditempel di panel Refund, disimpan di GM storage (bukan localStorage halaman, bukan di repo).
//   Semua request qrishoki WD Manager (gmJson) dikirim anonymous + cookie tempelan -> login qrishoki di browser ini nggak kesentuh,
//   profile asal juga tetap login (sesinya dipakai barengan). Jangan klik Logout di profile asal, nanti tempelan ikut mati.
// v2.64.1: sesi tempel disimpan PER WEB BO (domain). Web yang nggak ditempel tetap pakai login qrishoki biasa di Chrome ini.
// v2.64.2: pilihan "Login qrishoki" per web: Chrome ini (biasa) / Profile lain (sesi tempel). Sesi tetap disimpan walau pindah ke biasa.
// ===== MESIN QRISHOKI (v2.27.0) =====
// Dipakai 2 mode sumber refund:
//   'chrome' : tab BO sendiri yang ngambil data qrishoki (GM_xmlhttpRequest, login qrishoki di Chrome ini). Tab qrishoki nggak perlu dibuka.
//   'tab'    : tab qrishoki (linkpembayaran.online) yang dibiarin kebuka ngambil datanya, lalu dioper ke tab BO lewat
//              GM_setValue + GM_addValueChangeListener (instan, tanpa nunggu scan).
// Cepat  (tiap 1 dtk): 1 request = 100 WD terbaru, semua status -> Pending / Refund baru langsung kebaca.
// Lengkap(tiap 30 dtk): semua Refund + status belum selesai, kemarin 00:00 WIB s/d hari ini.
const QH_HOST = 'https://linkpembayaran.online';
const QH_API = QH_HOST + '/api/employee/reports/withdraws';
const QH_LIMIT = 100, QH_MAX_PAGE = 20, QH_FULL_MS = 30000, QH_FEED_BASI = 12000;
const QH_STAT_LIST = ['Pending','Waiting','Scheduled','Draft','Pre-Processing','Processing'];
const K_PING = 'wdm_qh_ping';   // v2.69.0: tab BO nyolek tab qrishoki tiap detik (anti throttle tab belakang)
const K_FEED = 'wdm_qh_feed', K_BOSTAT = 'wdm_bo_stat', K_BOREQ = 'wdm_bo_req', K_BOHOSTS = 'wdm_bo_hosts';
// v2.87.0: K_BOADJ = WD Refund qrishoki yang di BO udah Confirmed -> tab BO cek udah di-adjust (WD REFUND) belum
const K_BOADJ = 'wdm_bo_adj', K_ADJDONE = 'wdm_adj_done';   // v2.87.2: daftar DONE ADJUST dibagi ke semua tab (BO & qrishoki)
const bacaAdjDone = () => { let o = {}; try{ o = GM_getValue(K_ADJDONE, {}) || {}; }catch(e){} return o; };
// v2.31.0: beberapa BO kebuka barengan (UG + GIGA) -> status BO disimpan per BO (K_BOSTAT@host), daftar BO di K_BOHOSTS
function bacaSemuaBO(){
  let reg = {}; try{ reg = GM_getValue(K_BOHOSTS, {}) || {}; }catch(e){}
  const out = {t:0, mode:'', modes:[], jenis:{}, map:{}}, now = Date.now();
  Object.keys(reg).forEach(h => {
    if(now - (reg[h].t||0) > 15000) return;
    let b = null; try{ b = GM_getValue(K_BOSTAT + '@' + h, null); }catch(e){}
    if(!b || now - b.t > 15000) return;
    out.t = Math.max(out.t, b.t); out.modes.push(b.mode); out.jenis[reg[h].jenis || (/portal-(ns)?backoffice|giga/i.test(h) ? 'GIGA' : 'UG')] = true;
    Object.entries(b.map || {}).forEach(([id, x]) => { const l = out.map[id]; if(!l || (x.t||0) > (l.t||0)) out.map[id] = x; });
  });
  out.mode = out.modes.includes('tab') ? 'tab' : (out.modes[0] || '');
  return out.t ? out : null;
}
const qhTid = s => String(s||'').trim().split('-',1)[0].trim().split(/\s+/)[0].toUpperCase();
function qhIsoWIB(mundur, awal){
  const d = new Date(Date.now() + 7*3600e3 - mundur*864e5);
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()) - 7*3600e3 + (awal ? 0 : 864e5-1)).toISOString();
}
function bikinMesinQH(ambil){
  const M = { wl:new Map(), semua:new Map(), refundFull:new Set(), statFull:new Map(), fastMap:new Map(), tFull:0, tFast:0, errFull:'', errFast:'', jFull:false, jFast:false };
  const idDari = x => { const id = qhTid(x.whitelabel_transaction_id); return id && id.length >= 8 ? id : ''; };
  const dataDari = j => { const d = Array.isArray(j && j.data) ? j.data : null; if(!d) throw new Error('format data qrishoki berubah'); return d; };
  M.fast = async () => {
    if(M.jFast) return; M.jFast = true;
    try{
      const data = dataDari(await ambil(QH_API + '?' + new URLSearchParams({page:'1', limit:String(QH_LIMIT)})));
      const m = new Map(); data.forEach(x => { const id = idDari(x); if(id){ m.set(id, String(x.status||'')); M.semua.set(id, String(x.status||'')); M.wl.set(id, String(x.whitelabel_transaction_id)); } });
      M.fastMap = m; M.tFast = Date.now(); M.errFast = '';
    }catch(e){ M.errFast = e.message || 'error'; throw e; }
    finally{ M.jFast = false; }
  };
  M.full = async () => {
    if(M.jFull) return; M.jFull = true;
    try{
      const range = qhIsoWIB(1,true) + ',' + qhIsoWIB(0,false);
      const tarik = async (st, maks) => {
        const out = [];
        for(let page=1; page<=maks; page++){
          const q = new URLSearchParams({page:String(page), limit:String(QH_LIMIT), 'filter[status]':st, 'filter[transaction_date]':range});
          const data = dataDari(await ambil(QH_API + '?' + q.toString()));
          out.push(...data);
          if(data.length < QH_LIMIT) break;
        }
        return out;
      };
      const [rf, ...sts] = await Promise.all([tarik('Refund', QH_MAX_PAGE), ...QH_STAT_LIST.map(st => tarik(st, 5))]);
      const r = new Set(); rf.forEach(x => { if(/^refund$/i.test(String(x.status||''))){ const id = idDari(x); if(id) r.add(id); } });
      const m = new Map(); sts.flat().forEach(x => { const id = idDari(x); if(id) m.set(id, String(x.status||'')); });
      [...rf, ...sts.flat()].forEach(x => { const id = idDari(x); if(id) M.wl.set(id, String(x.whitelabel_transaction_id)); });
      [...rf, ...sts.flat()].forEach(x => { const id = idDari(x); if(id) M.semua.set(id, String(x.status||'')); });
      if(M.semua.size > 5000) M.semua = new Map([...M.semua].slice(-3000));
      if(M.wl.size > 3000) M.wl = new Map([...M.wl].slice(-1500));
      M.refundFull = r; M.statFull = m; M.tFull = Date.now(); M.errFull = '';
    }catch(e){ M.errFull = e.message || 'error'; M.tFull = Date.now() - QH_FULL_MS + 5000; throw e; }   // gagal -> coba lagi 5 dtk
    finally{ M.jFull = false; }
  };
  M.refunds = () => { const r = new Set(M.refundFull); M.fastMap.forEach((st,id) => { if(/^refund$/i.test(st)) r.add(id); }); return r; };
  M.stat = () => {
    const m = new Map(M.statFull);
    M.fastMap.forEach((st,id) => { if(QH_STAT_LIST.some(x => x.toLowerCase() === st.toLowerCase())) m.set(id, st); else m.delete(id); });
    return m;
  };
  M.umur = () => Date.now() - Math.max(M.tFast, M.tFull);
  M.err = () => M.errFast && M.errFull ? M.errFast : (M.umur() > 15000 ? (M.errFast || M.errFull) : '');
  return M;
}
// Tab qrishoki = "pemasok" data refund buat tab BO (mode 'tab'). Nggak ada dashboard di sini, cuma badge kecil.
function workerQH(){
  const f = PW.fetch.bind(PW);
  const M = bikinMesinQH(async url => {
    const r = await f(url, {credentials:'include', headers:{'Accept':'application/json', 'X-Requested-With':'XMLHttpRequest'}});
    if(r.status === 401 || r.status === 419) throw new Error('belum login qrishoki');
    if(!r.ok) throw new Error('qrishoki HTTP ' + r.status);
    return r.json();
  });
  let badge = null, lagiTick = false, tTick = 0;
  const tick = async () => {
    if(lagiTick) return; lagiTick = true; tTick = Date.now();
    try{ await tickIsi(); } finally { lagiTick = false; }
  };
  const tickIsi = async () => {
    // tab BO lagi pakai sumber lain (bukan 'tab') -> nggak usah narik data qrishoki tiap detik, cukup badge status BO
    const bo = bacaSemuaBO();
    const pakaiFeed = !(bo && bo.mode && bo.mode !== 'tab' && Date.now() - bo.t < 15000);
    if(pakaiFeed){
      try{ if(Date.now() - M.tFull > QH_FULL_MS) await M.full(); else await M.fast(); }catch(e){}
      const st = M.stat();
      try{ GM_setValue(K_FEED, {t:Date.now(), refunds:[...M.refunds()], stat:[...st], wl:[...st.keys()].map(id => [id, M.wl.get(id)||'']), err:M.err(), full:M.tFull}); }catch(e){}
    }
    if(!badge && document.body){
      badge = document.createElement('div');
      badge.style.cssText = 'position:fixed;right:12px;bottom:12px;z-index:2147483000;background:#1a1640;color:#fff;border:1px solid #6d28d9;border-radius:999px;padding:6px 12px;font:600 12px system-ui,sans-serif;box-shadow:0 4px 14px rgba(0,0,0,.35);pointer-events:none';
      document.body.appendChild(badge);
    }
    if(badge){
      const e = pakaiFeed ? M.err() : '';
      badge.textContent = e ? '⚠ WD Manager feed: ' + e : pakaiFeed ? '● WD Manager · feed refund aktif (boleh pindah halaman qrishoki, jangan tutup tab ini)' : '● WD Manager · status BO aktif';
      badge.style.borderColor = e ? '#ef4444' : '#22c55e';
    }
    badgeBO(bo);
  };
  // v2.28.0: badge status BO di tiap baris report qrishoki (✓ REJECTED DI BO, dst). Datanya dari tab BO (K_BOSTAT).
  const css = document.createElement('style');
  css.textContent = `.wdm-bo{display:inline-block;margin:0 0 3px;padding:2px 8px;border-radius:999px;font:800 10px/1.4 system-ui,sans-serif;letter-spacing:.3px;color:#fff;white-space:nowrap}
.wdm-bo.rej{background:#0369a1}.wdm-bo.ok{background:#16a34a}.wdm-bo.wait{background:#a16207}.wdm-bo.unk{background:#64748b}
.wdm-bo.bahaya{background:#dc2626;animation:wdmb 1s infinite}@keyframes wdmb{50%{opacity:.45}}
.wdm-rf{display:flex;gap:4px;align-items:center;flex-wrap:wrap;margin-top:4px}
.wdm-rf button{border:0;border-radius:6px;padding:3px 8px;font:800 10px/1.4 system-ui,sans-serif;color:#fff;background:#ea580c;cursor:pointer;white-space:nowrap}
.wdm-rf button.done{background:#475569}.wdm-rf .wdm-bo{margin:0}
tr.wdm-bahaya > td{background:#fee2e2 !important}`;
  (document.head || document.documentElement).appendChild(css);
  // v2.37.0: status BO yang PERNAH kebaca diingat. Pengecekan ulang jalan di belakang; badge cuma berubah kalau statusnya berubah.
  const INGAT = new Map();   // id -> {st, user, t}
  function badgeBO(bo){
    const segar = bo && Date.now() - bo.t < 10000, map = (bo && bo.map) || {}, minta = new Set(), adjMinta = new Set(), adjDone = bacaAdjDone();
    Object.entries(map).forEach(([id, x]) => { const l = INGAT.get(id); if(x && x.st && (!l || (x.t||0) >= (l.t||0))) INGAT.set(id, (l && l.adj && !x.adj) ? Object.assign({}, x, {adj:l.adj}) : x); });
    if(INGAT.size > 5000) [...INGAT.keys()].slice(0, 1000).forEach(k => INGAT.delete(k));
    document.querySelectorAll('table').forEach(t => {
      const ths = [...t.querySelectorAll('thead th')].map(th => th.textContent.replace(/\s+/g,' ').trim().toLowerCase());
      const iW = ths.findIndex(x => /whitelabel transaction id/.test(x)), iS = ths.findIndex(x => /^status$/.test(x)), iA = ths.findIndex(x => /^(total )?amount$/.test(x));
      if(iW < 0 || iS < 0) return;
      t.querySelectorAll('tbody tr').forEach(tr => {
        const cW = tr.children[iW], cS = tr.children[iS]; if(!cW || !cS) return;
        // ambil per potongan teks (sel ini bisa ada username / badge lain nempel di depannya)
        // v2.87.1: whitelabel ID bisa TANPA buntut (mis. cuma "172102423") -> tetap dibaca
        let wlTeks = '';
        const jalan = document.createTreeWalker(cW, NodeFilter.SHOW_TEXT);
        for(let n = jalan.nextNode(); n; n = jalan.nextNode()){ const v = n.nodeValue.trim(); if(/^(?=[A-Za-z0-9]*\d)[A-Za-z0-9]{8,}(-[\w-]+)?$/.test(v)){ wlTeks = v; break; } }
        if(!wlTeks) wlTeks = (cW.innerText || cW.textContent || '').split(/\s+/).find(v => /^(?=[A-Za-z0-9]*\d)[A-Za-z0-9]{8,}(-[\w-]+)?$/.test(v)) || '';
        const asli = wlTeks.split('-',1)[0];
        const id = qhTid(asli);
        if(!id || id.length < 8) return;
        let el = cS.querySelector('.wdm-bo');
        const isi = [...cS.childNodes].filter(n => !(n.nodeType === 1 && (n.classList.contains('wdm-bo') || n.classList.contains('wdm-rf')))).map(n => n.textContent).join(' ');
        const stQH = (isi.match(/\b(Draft|Scheduled|Pending|Waiting|Pre-Processing|Processing|Success|Failed|Expired|Refund)\b/i) || ['',''])[1];
        let x = map[id] || INGAT.get(id);   // belum ada di kiriman terbaru -> pakai status terakhir yang diketahui
        // v2.87.2: DONE ADJUST nggak pernah balik lagi (tab BO lain yang belum ngecek nggak boleh nimpa)
        const adjS = adjDone[id] || (INGAT.get(id) || {}).adj;
        if(x && !x.adj && adjS){ x = Object.assign({}, x, {adj:adjS}); INGAT.set(id, x); }
        const jenisId = /[A-Za-z]/.test(asli) ? 'GIGA' : 'UG';
        const adaBO = segar && (!bo.jenis || !Object.keys(bo.jenis).length || bo.jenis[jenisId]);
        let kls = 'unk', teks = adaBO ? '… cek BO' : '⚠ tab BO ' + jenisId + ' nggak kebuka';
        if(x){
          const st = String(x.st||'');
          if(/^rejected/i.test(st)){ kls = 'rej'; teks = '✓ REJECTED DI BO'; }
          else if(/^(confirm|approved|success|completed)/i.test(st)){ kls = 'ok'; teks = '✓ CONFIRMED DI BO'; }
          else { kls = 'wait'; teks = '⏳ ' + st.toUpperCase() + ' DI BO'; }
        }
        minta.add(asli);   // v2.35.0: semua ID yang tampil dikirim (tab BO yang nentuin perlu dicek ulang atau udah ada di simpanan)
        const bahaya = kls === 'rej' && QH_STAT_LIST.some(s => new RegExp('^' + s + '$', 'i').test(stQH));
        if(bahaya){ kls = 'bahaya'; teks = '⚠ REJECTED DI BO · QRISHOKI ' + stQH.toUpperCase(); }
        tr.classList.toggle('wdm-bahaya', bahaya);
        if(!el){ el = document.createElement('span'); cS.insertBefore(el, cS.firstChild); cS.insertBefore(document.createElement('br'), el.nextSibling); }
        if(el.className !== 'wdm-bo ' + kls) el.className = 'wdm-bo ' + kls;
        if(el.textContent !== teks) el.textContent = teks;
        // v2.87.0: qrishoki REFUND tapi di BO udah CONFIRMED (approve) -> tombol copy buat adjust balik (WD REFUND).
        //   ID (username) dicari tab BO dari Transaction New Record pakai TID. Udah ada Adjustment kredit -> DONE ADJUST.
        let rf = cS.querySelector('.wdm-rf');
        if(/^refund$/i.test(stQH) && kls === 'ok'){
          adjMinta.add(asli);
          if(!rf){ rf = document.createElement('div'); rf.className = 'wdm-rf'; cS.appendChild(rf); }
          let amt = Math.round(Number(x.amt) || 0);
          if(!amt && iA >= 0 && tr.children[iA]) amt = Math.round(parseFloat(String(tr.children[iA].textContent).replace(/[^\d.,]/g,'').replace(/[.,](?=\d{3}(\D|$))/g,'').replace(',','.')) || 0);
          const user = String(x.user || '').trim();
          const salin = user ? 'ID : ' + user + '\nNOMINAL : ' + amt.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',') + '\nWD REFUND\nTID : ' + asli : '';
          const htm = !user ? '<span class="wdm-bo unk">… cari ID di BO</span>'
            : x.adj ? '<span class="wdm-bo ok" title="Adjustment ' + String(x.adj.trx||'').replace(/"/g,'') + ' ' + String(x.adj.jam||'').replace(/"/g,'') + '">✓ DONE ADJUST</span><button class="done" data-wdm-salin="1">⧉ Copy</button>'
            : '<button data-wdm-salin="1">⧉ Copy WD REFUND</button>';
          if(rf.dataset.h !== htm){ rf.dataset.h = htm; rf.innerHTML = htm; }
          rf.dataset.salin = salin;
        } else if(rf) rf.remove();
      });
    });
    try{
      const now = Date.now(); let lama = {}; try{ lama = GM_getValue(K_BOADJ, {}) || {}; }catch(e){}
      const req = (lama && lama.map && typeof lama.map === 'object') ? lama.map : {};
      Object.keys(req).forEach(k => { if(now - req[k] > 20000) delete req[k]; });
      [...adjMinta].slice(0,60).forEach(id => { req[id] = now; });
      if(adjMinta.size || Object.keys(lama.map || {}).length !== Object.keys(req).length) GM_setValue(K_BOADJ, {t:now, map:req});
    }catch(e){}
    // gabung sama permintaan tab qrishoki lain (UG / GIGA) -> nggak saling nimpa
    try{
      const now = Date.now(); let lama = {}; try{ lama = GM_getValue(K_BOREQ, {}) || {}; }catch(e){}
      const req = (lama && lama.map && typeof lama.map === 'object') ? lama.map : {};
      Object.keys(req).forEach(k => { if(now - req[k] > 20000) delete req[k]; });
      [...minta].slice(0,80).forEach(id => { req[id] = now; });
      const ks = Object.keys(req); if(ks.length > 300) ks.sort((a,b) => req[a]-req[b]).slice(0, ks.length-300).forEach(k => delete req[k]);
      GM_setValue(K_BOREQ, {t:now, map:req});
    }catch(e){}
  }
  // ===== v2.39.0: SETTLEMENT BERJALAN (cuma di halaman Withdraw Report qrishoki) =====
  // = Active balance (credit agent) + amount (termasuk fee) WD belum selesai (Pending/Waiting/Scheduled/Draft/Pre-Processing/Processing) + amount WD Success.
  // WD dihitung hari ini 00:00 WIB s/d sekarang (endpoint total qrishoki). Update tiap 10 detik.
  const SB_PENDING = QH_STAT_LIST;
  let sbEl = null, sbT = 0, sbJalan = false, sbData = null, sbErr = '';
  // nama web: dibaca tab BO dari banner kiri atas (disimpan di K_BOHOSTS[host].nama). Bisa diganti manual (GM 'wdm_sb_web').
  const sbWeb = () => {
    let manual = ''; try{ manual = GM_getValue('wdm_sb_web', '') || ''; }catch(e){}
    if(manual) return {nama:manual, manual:true};
    let reg = {}; try{ reg = GM_getValue(K_BOHOSTS, {}) || {}; }catch(e){}
    const x = Object.values(reg).filter(v => v && v.nama).sort((a,b) => (b.t||0) - (a.t||0))[0];
    return {nama: x ? x.nama : '', manual:false};
  };
  const sbFormat = () => { const w = sbWeb().nama || 'WEB'; const v = Math.round(sbData.bal + sbData.pend[0] + sbData.suc[0]); return w + '\n' + v.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ','); };
  const sbRp = v => 'Rp ' + Math.round(Number(v)||0).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  const sbJam = t => new Date(t + 7*3600e3).toISOString().slice(11,19);
  const sbHal = () => /\/reports\/withdraw(s)?\/?$/i.test(location.pathname);
  async function sbAmbil(){
    if(sbJalan) return; sbJalan = true;
    try{
      const h = {headers:{'Accept':'application/json', 'X-Requested-With':'XMLHttpRequest'}, credentials:'include'};
      const j = async u => { const r = await f(u, h); if(r.status === 401 || r.status === 419) throw new Error('belum login qrishoki'); if(!r.ok) throw new Error('qrishoki HTTP ' + r.status); return r.json(); };
      const range = qhIsoWIB(0, true) + ',' + new Date().toISOString();
      // v2.39.1: endpoint /total cuma ngasih amount TANPA fee -> dijumlah per baris: Amount (udah termasuk Downline Fee)
      const tot = async st => {
        let amt = 0, n = 0, fee = 0; const seen = new Set();
        for(let page = 1; page <= 20; page++){
          const x = await j(QH_API + '?' + new URLSearchParams({page:String(page), limit:'1000', 'filter[status]':st, 'filter[transaction_date]':range}));
          if(!x || !Array.isArray(x.data)) throw new Error('format WD report berubah');
          x.data.forEach(r => {
            if(String(r.status||'').toLowerCase() !== st.toLowerCase()) return;
            const id = (r.transaction_id && (r.transaction_id.name || r.transaction_id)) || r.whitelabel_transaction_id; if(id){ const k = String(id); if(seen.has(k)) return; seen.add(k); }
            const fe = Number(r.fee_amount)||0, a = Number(r.amount); amt += isFinite(a) && a ? a : (Number(r.total_downline_amount)||0) + fe; fee += fe; n++;
          });
          if(!(x.links && x.links.next) || x.data.length < 1000) break;
        }
        return [amt, n, fee];
      };
      const [me, suc, ...pend] = await Promise.all([j(QH_HOST + '/api/employee/auth/me'), tot('Success'), ...SB_PENDING.map(tot)]);
      const bal = me && me.data && me.data.agent ? Number(me.data.agent.credit) : NaN;
      if(!isFinite(bal)) throw new Error('active balance nggak kebaca');
      const p = pend.reduce((a, x) => [a[0] + x[0], a[1] + x[1], a[2] + x[2]], [0,0,0]);
      sbData = {bal, pend:p, suc, t:Date.now(), rinci:SB_PENDING.map((st,i) => [st, pend[i]]).filter(x => x[1][1])}; sbErr = '';
    }catch(e){ sbErr = e.message || 'error'; }
    finally{ sbJalan = false; sbT = Date.now(); sbRender(); }
  }
  function sbRender(){
    if(!sbHal()){ if(sbEl){ sbEl.remove(); sbEl = null; } return; }
    if(!sbEl && document.body){
      sbEl = document.createElement('div'); sbEl.id = 'wdm-sb';
      sbEl.style.cssText = 'position:fixed;right:12px;bottom:52px;z-index:2147483000;width:310px;background:#1a1640;color:#e9e7ff;border:1px solid #6d28d9;border-radius:14px;padding:12px 14px;font:13px system-ui,sans-serif;box-shadow:0 8px 24px rgba(0,0,0,.4)';
      sbEl.addEventListener('click', e => {
        const b = e.target.closest('[data-sb]'); if(!b) return;
        if(b.dataset.sb === 'min'){ sbEl.dataset.min = sbEl.dataset.min ? '' : '1'; sbRender(); }
        else if(b.dataset.sb === 'copy' && sbData){ const v = sbFormat(); (navigator.clipboard ? navigator.clipboard.writeText(v) : Promise.reject()).then(() => { b.textContent = '✓ Disalin'; setTimeout(() => sbRender(), 1200); }).catch(() => { const ta = document.createElement('textarea'); ta.value = v; document.body.appendChild(ta); ta.select(); document.execCommand('copy'); ta.remove(); b.textContent = '✓ Disalin'; setTimeout(() => sbRender(), 1200); }); }
        else if(b.dataset.sb === 'web'){ sbEl.dataset.edit = '1'; sbRender(); const i = sbEl.querySelector('input[data-sbw]'); if(i){ i.focus(); i.select(); } }
        else if(b.dataset.sb === 'ref'){ sbAmbil(); }
      });
      sbEl.addEventListener('keydown', e => {
        const i = e.target.closest('input[data-sbw]'); if(!i) return;
        if(e.key === 'Enter' || e.key === 'Escape'){
          if(e.key === 'Enter'){ try{ GM_setValue('wdm_sb_web', i.value.trim().toUpperCase()); }catch(x){} }
          sbEl.dataset.edit = ''; sbRender();
        }
      });
      document.body.appendChild(sbEl);
    }
    if(!sbEl) return;
    const d = sbData, total = d ? d.bal + d.pend[0] + d.suc[0] : 0, web = sbWeb();
    const webHtml = sbEl.dataset.edit
      ? `<div style="margin-top:6px;display:flex;gap:6px;align-items:center"><input data-sbw value="${(web.manual ? web.nama : '').replace(/"/g,'&quot;')}" placeholder="${(web.nama || 'nama web').replace(/"/g,'&quot;')}" style="flex:1;min-width:0;height:28px;background:#0b0a1a;color:#fff;border:1px solid #6d5bd0;border-radius:6px;padding:0 8px;font:700 12px system-ui;text-transform:uppercase"><small style="color:#7d79a8">Enter simpan · kosong = otomatis</small></div>`
      : `<div style="margin-top:6px;font-size:12px;color:#a9a5d1">WEB: <b data-sb="web" title="Klik buat ganti" style="color:#fff;cursor:pointer;border-bottom:1px dashed #6d5bd0">${web.nama || '⚠ belum kebaca (buka tab BO / klik buat isi)'}</b>${web.manual ? ' <small style="color:#7d79a8">(manual)</small>' : ''}</div>`;
    const baris = (l, v, sub) => `<div style="display:flex;justify-content:space-between;gap:8px;margin-top:6px"><span style="color:#a9a5d1">${l}${sub ? ' <small style="color:#7d79a8">' + sub + '</small>' : ''}</span><b style="color:#fff;font-variant-numeric:tabular-nums">${v}</b></div>`;
    const kepala = `<div style="display:flex;align-items:center;gap:6px"><b style="color:#fff;font-size:13px">🧾 Settlement berjalan</b><span style="flex:1"></span>
      <button data-sb="ref" title="Update sekarang" style="background:none;border:0;color:#a78bfa;cursor:pointer;font-size:14px">⟳</button>
      <button data-sb="min" title="Kecilkan / besarkan" style="background:none;border:0;color:#a78bfa;cursor:pointer;font-size:14px">${sbEl.dataset.min ? '▢' : '—'}</button></div>`;
    if(sbEl.dataset.min){ sbEl.innerHTML = kepala + (d ? `<div style="font-size:18px;font-weight:800;color:#fbbf24;margin-top:4px;font-variant-numeric:tabular-nums">${sbRp(total)}</div>` : ''); return; }
    sbEl.innerHTML = kepala
      + (d ? `<div style="font-size:22px;font-weight:800;color:#fbbf24;margin:6px 0 2px;font-variant-numeric:tabular-nums">${sbRp(total)}</div>
        <div style="font-size:11px;color:#7d79a8">Active balance + WD Pending + WD Success (amount + fee) · WD hari ini 00:00 – sekarang</div>
        ${baris('Active balance', sbRp(d.bal))}
        ${baris('WD Pending', sbRp(d.pend[0]), d.pend[1] + ' trx · fee ' + sbRp(d.pend[2]).slice(3) + (d.rinci.length ? ' · ' + d.rinci.map(x => x[0] + ' ' + x[1][1]).join(', ') : ''))}
        ${baris('WD Success', sbRp(d.suc[0]), d.suc[1] + ' trx · fee ' + sbRp(d.suc[2]).slice(3))}
        ${webHtml}
        <div style="display:flex;align-items:center;gap:8px;margin-top:10px"><small style="color:${sbErr ? '#f87171' : '#7d79a8'};flex:1">${sbErr ? '⚠ ' + sbErr + ' · angka terakhir ' + sbJam(d.t) : 'update ' + sbJam(d.t) + ' WIB · tiap 10 dtk'}</small>
        <button data-sb="copy" style="border:0;border-radius:8px;padding:6px 10px;background:#7c3aed;color:#fff;font-weight:700;cursor:pointer;font-size:12px">⧉ Salin WEB + nominal</button></div>`
      : `<div style="margin-top:8px;color:${sbErr ? '#f87171' : '#a9a5d1'}">${sbErr ? '⚠ ' + sbErr : 'Ngambil data…'}</div>`);
  }
  const sbTick = () => { if(!sbHal()){ sbRender(); return; } if(!sbEl) sbRender(); if(Date.now() - sbT > 10000) sbAmbil(); };

  // v2.87.0: klik tombol Copy WD REFUND
  const onSalin = e => {
    const b = e.target.closest && e.target.closest('.wdm-rf [data-wdm-salin]'); if(!b) return;
    e.preventDefault(); e.stopPropagation();
    const v = (b.closest('.wdm-rf').dataset.salin) || ''; if(!v) return;
    const ok = () => { const t = b.textContent; b.textContent = '✓ Disalin'; setTimeout(() => { b.textContent = t; }, 1200); };
    (navigator.clipboard ? navigator.clipboard.writeText(v) : Promise.reject()).then(ok).catch(() => { const ta = document.createElement('textarea'); ta.value = v; document.body.appendChild(ta); ta.select(); document.execCommand('copy'); ta.remove(); ok(); });
  };
  document.addEventListener('click', onSalin, true);
  tick();
  const iv = setInterval(tick, 1000);
  // v2.69.0: Chrome cuma bangunin timer tab BELAKANG 1x / menit -> feed refund putus ~45 dtk tiap menit.
  // Tab BO (kelihatan, nggak di-throttle) nulis K_PING tiap detik; listener ini bukan timer jadi tetap jalan di tab belakang.
  let pingLst = null;
  try{ if(typeof GM_addValueChangeListener === 'function') pingLst = GM_addValueChangeListener(K_PING, (k, o, n, remote) => { if(remote && Date.now() - tTick > 800) tick(); }); }catch(e){}
  // v2.40.0: panel Settlement berjalan pindah ke dashboard WD Manager di tab BO (nggak ditampilin di tab qrishoki lagi)
  const ivSb = 0; void sbTick;
  // v2.33.0: bisa dicopot (ganti versi tanpa reload)
  return { stop(){ clearInterval(iv); clearInterval(ivSb); document.removeEventListener('click', onSalin, true); document.querySelectorAll('.wdm-rf').forEach(n => n.remove()); try{ if(pingLst != null && typeof GM_removeValueChangeListener === 'function') GM_removeValueChangeListener(pingLst); }catch(e){} try{ badge && badge.remove(); }catch(e){} try{ sbEl && sbEl.remove(); }catch(e){} try{ css.remove(); }catch(e){} } };
}

// ===== UPDATE TANPA REFRESH (v2.22.0) =====
// CARA REVISI: edit file ini di GitHub, NAIKIN @version di atas (mis. 2.22.0 -> 2.22.1), commit. Itu aja.
// Tombol ⬆ Update di dashboard nyala kuning -> klik -> versi lama dicopot, versi baru dipasang. Tanpa refresh.
const UPDATE_URL = 'https://raw.githubusercontent.com/stevenkwok07/cs-helper/main/wd-auto-manager.user.js';
const CEK_UPDATE_MENIT = 10;
const VERSION_TERPASANG = (typeof GM_info !== 'undefined' && GM_info && GM_info.script && GM_info.script.version) || '0';

// ===== TAB QRISHOKI =====
// v2.33.0: tab qrishoki ganti versi DI TEMPAT (tanpa reload) begitu tab BO nyimpen versi baru (tombol ⬆ Update / loader).
if (/(^|\.)linkpembayaran\.online$/i.test(location.hostname)) {
  // dipanggil versi lain cuma buat ngambil fungsi worker-nya
  if (typeof __HOT__ === 'object' && __HOT__) { __HOT__.WORKER = workerQH; __HOT__.VERSION = VERSION_TERPASANG; return; }
  if (window.__wdmQhManager) return;   // udah ada yang ngatur tab ini (loader / script lain)
  window.__wdmQhManager = true;
  const verLebih = (x1, y1) => { const x = String(x1).split('.').map(n => parseInt(n,10)||0), y = String(y1).split('.').map(n => parseInt(n,10)||0); for(let i=0;i<Math.max(x.length,y.length);i++){ if((x[i]||0)!==(y[i]||0)) return (x[i]||0)>(y[i]||0); } return false; };
  const lst = typeof GM_addValueChangeListener === 'function' ? GM_addValueChangeListener : undefined;
  const unl = typeof GM_removeValueChangeListener === 'function' ? GM_removeValueChangeListener : undefined;
  const ambilWorker = c => {
    const h = {};
    new Function('GM_getValue','GM_setValue','unsafeWindow','GM_xmlhttpRequest','GM_info','GM_addValueChangeListener','GM_removeValueChangeListener','__HOT__', c.code + '\n//# sourceURL=wd-auto-manager-qh-v' + c.ver + '.user.js')(
      GM_getValue, GM_setValue, PW, GM_xmlhttpRequest, { script: { version: c.ver } }, lst, unl, h);
    if (typeof h.WORKER !== 'function') throw new Error('versi ' + c.ver + ' nggak punya worker qrishoki');
    return h.WORKER;
  };
  let cur = { ver: VERSION_TERPASANG, h: null };
  const pasang = c => {
    let fn;
    try{ fn = ambilWorker(c); }catch(e){ console.error('[WD Manager] versi ' + c.ver + ' gagal dipasang di tab qrishoki', e); return false; }
    try{ cur.h && cur.h.stop && cur.h.stop(); }catch(e){}
    cur = { ver: c.ver, h: fn() };
    console.log('[WD Manager] tab qrishoki pakai v' + c.ver + ' (tanpa reload)');
    return true;
  };
  const cekVersi = () => { let c = null; try{ c = GM_getValue('wdm_upd_cache', null); }catch(e){} if (c && c.code && verLebih(c.ver, cur.ver)) pasang(c); };
  let c0 = null; try{ c0 = GM_getValue('wdm_upd_cache', null); }catch(e){}
  if (!(c0 && c0.code && verLebih(c0.ver, cur.ver) && pasang(c0))) cur.h = workerQH();
  try{ if (lst) lst('wdm_upd_cache', () => setTimeout(cekVersi, 300)); }catch(e){}
  setInterval(cekVersi, 30000);
  return;
}

// #####################################################################
// APP = seluruh isi script. Bisa dicopot (env.stop) & dipasang ulang versi baru tanpa refresh.
// #####################################################################
function APP(env){
const VERSI = env.version;
let appStop = false;   // true = instance ini udah dicopot (proses async yang telat nggak boleh nyentuh apa-apa)

// ===== CONFIG TETAP =====
const JEDA_REJECT_MS = 1200;          // jeda antar reject
const SUDAH_TTL_MS = 3 * 60 * 1000;   // baris yang udah diproses (per aksi) nggak disentuh lagi selama 3 menit
const RETRY_GAGAL_MS = 30 * 1000;     // baris yang gagal diproses dicoba lagi setelah 30 detik
const WARNA_DEFAULT = 'rgb(214, 216, 219)'; // warna baris pending di tabel BO
const BATAS_BIRU = 2000000;           // nominal >= ini = baris biru
// v3.3.0 / v3.3.1: TAMPILAN BARU (susunan ngikutin design/wd-manager). Logika confirm / reject nggak berubah.
//   Balik ke tampilan lama: tombol "Tampilan lama" di kanan atas (disimpan per web, per browser).
const KEY_UI = 'wdm_ui';
const UI_BARU = (() => { try{ return localStorage.getItem(KEY_UI) !== 'lama'; }catch(e){ return true; } })();
const KEY_CFG = 'wdm_cfg_v2', KEY_LOG = 'wdm_log_v2', KEY_STAT = 'wdm_stat_v2';
// ===== REFUND BRIDGE (server lokal) =====
const BRIDGE = 'http://127.0.0.1:8765';
const BRIDGE_TOKEN = 'Steven';
const KEY_DONE = 'wdm_done_bo';   // sama dengan script bridge lama, jadi riwayat reject refund kebawa

// ===== GATEWAY =====
// v2.44.0: daftar ini cuma CADANGAN + sumber alias. Daftar asli dibaca dari dropdown filter Bank (#bank_id)
// di halaman Instant Transaction, jadi jenis bank / e-wallet ngikutin web masing-masing (UG, GIGA, dst).
const BANKS_DEF = [
  {k:'BCA',a:['bca']},
  {k:'BNI',a:['bni']},
  {k:'MANDIRI',a:['mandiri']},
  {k:'BSI',a:['bsi','syariah indonesia']},
  {k:'BRI',a:['bri']},
  {k:'SEABANK',a:['seabank','sea bank']},
  {k:'SUPERBANK',a:['superbank','super bank']},
  {k:'BANK NEO',a:['bank neo','neo commerce','neo']},
  {k:'BANK JAGO',a:['bank jago','jago']},
  {k:'CIMB NIAGA',a:['cimb niaga','niaga','cimb']}
];
const EWALLETS_DEF = [
  {k:'OVO',a:['ovo']},
  {k:'DANA',a:['dana']},
  {k:'LINKAJA',a:['linkaja','link aja']},
  {k:'GOPAY',a:['gopay','go pay']}
];
const KEY_GWBO = 'wdm_gw_bo_' + location.host;
let BANKS = BANKS_DEF.slice(), EWALLETS = EWALLETS_DEF.slice(), GW_SRC = 'cadangan';
let ALL_OPTS = [...BANKS, ...EWALLETS];
// Baca #bank_id. Format UG: "88"=BCA, "51_e"=OVO, "49_p"=pulsa, "61_pg"=PG. Format GIGA: "Bank / BCA", "E-wallet / DANA", "Pulsa / XL".
// Diambil: Bank & E-Wallet. Dibuang: Pulsa, Payment Gateway, yang ada QRIS, dan bank yang namanya sama dengan PG (mis. NETZPAY).
function bacaGwBO(doc){
  const sel=(doc||document).querySelector('select#bank_id, select[name="bank_id[]"]');
  if(!sel) return null;
  const bank=[], ew=[], pg=new Set();
  [...sel.options].forEach(o=>{
    const v=String(o.value||'').trim(), t=String(o.text||'').trim().toUpperCase().replace(/\s+/g,' ');
    if(!t) return;
    let jenis=null, m;
    if(/^\d+_pg$/i.test(v)){ pg.add(t.replace(/^PG\s+/,'')); return; }
    if(/^\d+$/.test(v)) jenis='b';
    else if(/^\d+_e$/i.test(v)) jenis='e';
    else if((m=v.match(/^(bank|e-?wallet)\s*\/\s*(.+)$/i))) jenis=/^bank/i.test(m[1])?'b':'e';
    if(!jenis || /QRIS/.test(t)) return;
    (jenis==='b'?bank:ew).push(t);
  });
  const b=bank.filter(t=>!pg.has(t)), e=ew;
  if(!b.length && !e.length) return null;
  return {b:[...new Set(b)], e:[...new Set(e)]};
}
function pasangGw(d){
  const semua=[...BANKS_DEF, ...EWALLETS_DEF];
  const jadi=nama=>{
    const n=norm(nama);
    const lama=semua.find(o=>o.k===nama || o.a.some(a=>n.includes(' '+a+' ')));
    const a=[nama.toLowerCase().replace(/[^a-z0-9]+/g,' ').trim()];
    if(lama) lama.a.forEach(x=>{ if(!a.includes(x)) a.push(x); });
    return {k:nama, a};
  };
  BANKS=d.b.map(jadi); EWALLETS=d.e.map(jadi);
  ALL_OPTS=[...BANKS, ...EWALLETS];
}
(function initGw(){
  let d=bacaGwBO();
  if(d){ GW_SRC='BO'; try{ localStorage.setItem(KEY_GWBO, JSON.stringify({t:Date.now(), ...d})); }catch(e){} }
  else { try{ const c=JSON.parse(localStorage.getItem(KEY_GWBO)||'null'); if(c && (c.b||[]).length+(c.e||[]).length){ d={b:c.b||[], e:c.e||[]}; GW_SRC='simpanan'; } }catch(e){} }
  if(d) pasangGw(d);
})();
// Cocokin teks Fund Method: alias paling panjang dicek dulu (biar "cimb niaga" menang dari "niaga", "bank neo" dari "neo")
function matchGwList(n){
  let best=null, len=0;
  ALL_OPTS.forEach(o=>o.a.forEach(a=>{ if(a.length>len && n.includes(' '+a+' ')){ best=o; len=a.length; } }));
  return best;
}

// ===== DAFTAR ALASAN REJECT =====
// v2.19.0: alasan reject SELALU diambil dari form reject BO situs yang lagi dipakai (per domain).
// - Disimpan di localStorage per domain, jadi habis reload langsung ada walau tabel lagi kosong.
// - Dimuat ulang dari BO tiap OPSI_TTL_MS (kalau ada WD pending), atau lewat tombol "Muat ulang dari BO".
// - Nggak ada lagi daftar hardcode: alasan yang nggak ada di BO nggak bisa dipilih.
const KEY_OPSI = 'wdm_opsi_bo_' + location.host;
const OPSI_TTL_MS = 10 * 60 * 1000;
let OPSI_BO = [], OPSI_T = 0;
try{
  const o = JSON.parse(localStorage.getItem(KEY_OPSI) || 'null');
  if(o && Array.isArray(o.list)){ OPSI_BO = o.list.filter(x=>typeof x==='string' && x); OPSI_T = +o.t || 0; }
}catch(e){}
const daftarAlasan = () => OPSI_BO;
const alasanValid = a => !!a && OPSI_BO.some(x=>normTeks(x)===normTeks(a));

// ===== SETTINGS =====
// mode per gateway: 'confirm' (muncul di Auto Confirm), 'reject' (muncul di Blokir / Auto Reject),
// atau 'biarin' (v2.76.0: nggak di-confirm, nggak di-reject, dibiarkan pending di form)
const DEF = {
  mode: Object.fromEntries(ALL_OPTS.map(o=>[o.k,'confirm'])),
  autoConfirm: true, autoReject: true,
  remark: 'BANK OFFLINE / BANK GANGGUAN',
  min: 25000, max: 1999999,
  interval: 5, autoDouble: false, confirmMode: 'centang',
  warna: WARNA_DEFAULT, perPage: 10,
  rejectDouble: false, doubleRemark: 'BANK OFFLINE / BANK GANGGUAN',
  dblKuning: true, dblAbu: true,
  refundOn: true, refundSrc: 'chrome', refundAuto: false, autoSuspend: true, refundRemark: 'BANK OFFLINE / BANK GANGGUAN',
  manualRemark: 'BANK OFFLINE / BANK GANGGUAN',
  qhGagalOn: false, qhGagalRemark: 'BANK OFFLINE / BANK GANGGUAN',   // v3.2.0: auto reject WD GAGAL PG (nggak masuk qrishoki)
  cekWB: true,      // v2.92.0: cek INVALID WB100% sebelum auto confirm (yang kena = ditahan + format CUT SALDO)
  newMember: true   // v2.67.0: WD NEW MEMBER (badge "First Time" di BO) ikut diproses otomatis? OFF = dibiarkan pending
};
const cfg = JSON.parse(JSON.stringify(DEF));

function loadCfg(){
  try{
    const s = JSON.parse(localStorage.getItem(KEY_CFG) || 'null');
    if(s){
      Object.keys(DEF).forEach(k=>{
        if(k==='mode'){
          if(s.mode) ALL_OPTS.forEach(o=>{ if(['confirm','reject','biarin'].includes(s.mode[o.k])) cfg.mode[o.k]=s.mode[o.k]; });
        } else if(s[k]!==undefined && typeof s[k]===typeof DEF[k]) cfg[k]=s[k];
      });
    } else {
      // migrasi dari script lama (fs_cfg_v1)
      const o = JSON.parse(localStorage.getItem('fs_cfg_v1') || 'null');
      if(o){
        if(o.aksiTipe) ALL_OPTS.forEach(x=>{
          if(o.aksiTipe[x.k]==='reject' && (!Array.isArray(o.pilih) || o.pilih.includes(x.k))) cfg.mode[x.k]='reject';
        });
        if(Number.isFinite(o.min)) cfg.min=o.min;
        if(Number.isFinite(o.max)) cfg.max=o.max;
        if(OPSI_BO.includes(o.remark)) cfg.remark=o.remark;
      }
    }
    // v2.40.1: jeda settlement (Auto Confirm / Reject dimatiin sementara) tetap kebawa walau halaman di-refresh
    if(s && s.sbJeda && typeof s.sbJeda==='object' && s.sbJeda.t) cfg.sbJeda={c:!!s.sbJeda.c, r:!!s.sbJeda.r, t:+s.sbJeda.t};
  }catch(e){ console.warn('[WDM] gagal muat settings', e); }
  ['remark','doubleRemark','refundRemark','manualRemark','qhGagalRemark'].forEach(k=>{ if(!cfg[k] || typeof cfg[k]!=='string') cfg[k]=DEF[k]; });
  cfg.interval = Math.max(5, Math.min(300, parseInt(cfg.interval)||5));
  // v2.25.0: default interval jadi 5 detik (sekali aja, setting lama 10 detik ikut diganti)
  try{ if(!localStorage.getItem('wdm_iv5')){ if(cfg.interval===10) cfg.interval=5; localStorage.setItem('wdm_iv5','1'); } }catch(e){}
  if(![10,25,50].includes(cfg.perPage)) cfg.perPage = 10;
  if(!['chrome','tab','bridge'].includes(cfg.refundSrc)) cfg.refundSrc = 'chrome';
  if(!['centang','satu'].includes(cfg.confirmMode)) cfg.confirmMode = 'centang';
  cfg.autoDouble = false;    // v2.12.1: double confirm TIDAK PERNAH di-confirm
  cfg.rejectDouble = false;  // v2.13.0: double confirm cuma di-reject lewat cek REFUND
}
function saveCfg(){ try{ localStorage.setItem(KEY_CFG, JSON.stringify(cfg)); }catch(e){} }
loadCfg();

// ===== HELPER =====
const $ = s => document.querySelector('#wdm-root '+s);
const sleep = ms => new Promise(r=>setTimeout(r,ms));
const absUrl = u => new URL(u, location.href).href;
const normTeks = s => String(s||'').toUpperCase().replace(/[^A-Z0-9]+/g,' ').trim();
const esc = s => String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const csrf = () => (document.querySelector('meta[name="csrf-token"]')||{}).content || '';
const pad = n => String(n).padStart(2,'0');
const jam = d => pad(d.getHours())+':'+pad(d.getMinutes())+':'+pad(d.getSeconds());
const tglKey = (d=new Date()) => d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());
// Elemen kelihatan di layar (aman untuk elemen position:fixed seperti modal Bootstrap; offsetParent selalu null di situ)
const vis = e => !!e && e.getClientRects().length>0 && getComputedStyle(e).display!=='none' && getComputedStyle(e).visibility!=='hidden';
function formatRibuan(val){ return String(val).replace(/[^0-9]/g,'').replace(/\B(?=(\d{3})+(?!\d))/g,'.'); }
function unformat(val){ return parseInt(String(val).replace(/\./g,'')) || 0; }
const angka = s => { const n = parseFloat(String(s).replace(/,/g,'')); return isNaN(n) ? null : n; };
async function salin(t){
  try{ await navigator.clipboard.writeText(t); }
  catch(e){ const ta=document.createElement('textarea'); ta.value=t; document.body.appendChild(ta); ta.select(); document.execCommand('copy'); ta.remove(); }
}

// ===== LOG & STATISTIK =====
let LOGS = [];
try{ LOGS = JSON.parse(localStorage.getItem(KEY_LOG)||'[]'); }catch(e){ LOGS=[]; }
function log(tipe, teks, sub){
  if(appStop) return;
  LOGS.unshift({t:Date.now(), tipe, teks, sub:sub||''});
  if(LOGS.length>200) LOGS.length=200;
  try{ localStorage.setItem(KEY_LOG, JSON.stringify(LOGS)); }catch(e){}
  console.log('[WDM] '+teks+(sub?' | '+sub:''));
  renderLog();
}
let STAT = {};
try{ STAT = JSON.parse(localStorage.getItem(KEY_STAT)||'{}'); }catch(e){ STAT={}; }
function tambahStat(jenis, n){
  const k=tglKey(); STAT[k]=STAT[k]||{c:0,r:0}; STAT[k][jenis]+=n;
  const keys=Object.keys(STAT).sort(); while(keys.length>31) delete STAT[keys.shift()];
  try{ localStorage.setItem(KEY_STAT, JSON.stringify(STAT)); }catch(e){}
  renderStat();
}

// ===== BACA TABEL BO =====
const ANCHORS = new Map(); // key -> {href, el}
// DataTables bikin 2 tabel: satu cuma header (clone), satu isi. Ambil yang ada barisnya.
function cariTabel(){
  const t=[...document.querySelectorAll('table')].filter(x=>!x.closest('#wdm-root'));
  const isi=t.filter(x=>x.querySelector('tbody .rejectSingle, tbody .confirm-link, tbody input.multi_check'));
  if(isi.length) return isi.sort((a,b)=>b.querySelectorAll('tbody tr').length-a.querySelectorAll('tbody tr').length)[0];
  const trx=t.filter(x=>[...x.querySelectorAll('thead th')].some(th=>/transaction id/i.test(th.innerText)));
  return trx.sort((a,b)=>b.querySelectorAll('tbody tr').length-a.querySelectorAll('tbody tr').length)[0] || null;
}
function kolom(table){
  const ths=[...table.querySelectorAll('thead th')].map(th=>th.innerText.trim().toLowerCase());
  const f=(re,def)=>{ const i=ths.findIndex(t=>re.test(t)); return i>=0?i:def; };
  return { date:f(/transaction date/,1), trx:f(/transaction id/,2), acc:f(/^account name/,3), user:f(/username/,4), method:f(/fund method/,6), bank:f(/bank details/,7), status:f(/^status/,8), debit:f(/^debit/,10), credit:f(/^credit/,11) };
}
function norm(t){ return ' '+String(t).toLowerCase().replace(/[^a-z0-9]+/g,' ').trim()+' '; }
function matchGw(teks){
  const o=matchGwList(norm(teks));
  return o?o.k:null;
}
function getNominal(tr, td){
  const cell=tr.querySelector('td.td_debit') || td; if(!cell) return null;
  const div=cell.querySelector('div');
  const n=parseFloat((div?div.innerText:cell.innerText).trim().replace(/,/g,''));
  return isNaN(n)?null:Math.floor(n);
}
// Penanda double confirm: teks "double" di baris, atau elemen yang class / onclick / url-nya mengandung "double".
function isDouble(tr){
  if(/double\s*confirm/i.test(tr.innerText)) return true;
  return !!tr.querySelector('[class*="double" i],[onclick*="double" i],[data-url*="double" i],[href*="double" i],[data-double="1"]');
}
// Warna baris di tabel BO. Di BO warnanya nempel di <td>, bukan di <tr>.
function bgBaris(tr){
  const kosong=c=>!c || c==='transparent' || /rgba\(\s*0,\s*0,\s*0,\s*0\s*\)/.test(c);
  let c=getComputedStyle(tr).backgroundColor;
  if(kosong(c)){
    const td=[...tr.children].find(x=>!kosong(getComputedStyle(x).backgroundColor));
    c=td?getComputedStyle(td).backgroundColor:'';
  }
  return kosong(c)?'':c;
}
function rgbDari(c){ const m=String(c).match(/(\d+)\D+(\d+)\D+(\d+)/); return m?[+m[1],+m[2],+m[3]]:null; }
// 'kuning' (oranye/kuning BO), 'abu' (abu-abu), atau '' (lainnya)
function warnaBO(tr){
  if(/table-(orange|warning|yellow)/i.test(tr.className)) return 'kuning';
  const c=bgBaris(tr); if(!c) return '';
  if(c===cfg.warna || c===WARNA_DEFAULT) return 'abu';
  const v=rgbDari(c); if(!v) return '';
  const [r,g,b]=v, mx=Math.max(r,g,b), mn=Math.min(r,g,b);
  if(r>=200 && g>=120 && b<=140 && r-b>=80) return 'kuning';
  if(mx-mn<=20 && mx>=150 && mx<=240) return 'abu';
  return '';
}
function warnaTarget(tr){ return bgBaris(tr)===cfg.warna; }
function tombolReject(tr){
  const el=[...tr.querySelectorAll('a,button')].find(x=>{
    const u=x.getAttribute('data-url')||x.getAttribute('href')||'';
    return /\/reject/i.test(u);
  });
  return el ? (el.getAttribute('data-url')||el.getAttribute('href')) : null;
}

// Rekening tujuan WD: kolom Account Name BO = "NAMA / BANK" + nomor di <div class="text-primary">
function rekDari(td){
  if(!td) return {no:'', nama:''};
  const el=td.querySelector('.text-primary');
  const no=el ? el.textContent.replace(/\s+/g,'').trim() : ((td.innerText.match(/\d[\d\s-]{5,}\d/)||[''])[0].replace(/[\s-]/g,''));
  const c=td.cloneNode(true); if(c.querySelector('.text-primary')) c.querySelector('.text-primary').remove();
  const nama=c.textContent.replace(/\s+/g,' ').trim();
  return {no, nama: nama.replace(no,'').trim()};
}
const ROWEL = new Map(); // key -> {tr, confirmBtn}
function scan(){
  const t=cariTabel(); ANCHORS.clear(); ROWEL.clear();
  if(!t) return [];
  const k=kolom(t), out=[];
  t.querySelectorAll('tbody tr').forEach((tr,i)=>{
    const tds=tr.children; if(tds.length<6) return;
    const dbl=isDouble(tr);
    const cb=tr.querySelector('input.multi_check[name="multi[]"]');
    const confirmBtn=tr.querySelector('a.confirm-link, button.confirm-link');
    const rejectUrl=tombolReject(tr);
    // v2.20.0: tabel Instant Transaction campur Deposit & WD. Deposit (type 1 / cuma ada Credit) bukan urusan WD Manager.
    if(cb && String(cb.dataset.type||'')==='1') return;
    { const deb=angka((tds[k.debit]||{}).innerText), cre=angka((tds[k.credit]||{}).innerText);
      if(!(deb>0) && cre>0) return; }
    // baris dianggap pending kalau ada tombol aksi (checkbox / Confirm / Reject) atau warnanya cocok
    if(!(cb || confirmBtn || rejectUrl || warnaTarget(tr) || dbl)) return;
    const cell=n=>tds[n]?tds[n].innerText.trim().replace(/\s+/g,' '):'';
    const trx=cell(k.trx);
    if(typeof catatAsli==='function') catatAsli(trx);
    const key=(cb&&cb.value) || trx || ('row'+i);
    ROWEL.set(key, {tr, confirmBtn});
    const statusTxt=cell(k.status).replace(/need\s*double\s*confirm/i,'').trim();
    const metodeTxt=cell(k.method);
    let rek=rekDari(tds[k.acc]);
    if(!rek.no) rek=rekDari(tds[k.bank]);
    const userTd=tds[k.user];
    // v2.67.0: NEW MEMBER = BO nampilin badge "First Time" di kolom Username (WD pertama member)
    const first=!!(userTd && ([...userTd.querySelectorAll('.badge,span')].some(b=>/first\s*time/i.test(b.textContent)) || /^\s*first\s*time\b/i.test(userTd.innerText||'')));
    const a=(userTd&&userTd.querySelector('a')) || tr.querySelector('a[href*="member" i]');
    if(a){
      const h=a.getAttribute('href')||'';
      ANCHORS.set(key, { href: (h && h!=='#' && !/^javascript:/i.test(h)) ? absUrl(h) : '', el: a });
    }
    out.push({
      key, id: cb?cb.value:'', trx, waktu: cell(k.date), user: cell(k.user).replace(/^\s*first\s*time\s*/i,'').trim(), first,
      metodeTxt, gw: matchGw(metodeTxt), nominal: getNominal(tr, tds[k.debit]), dbl,
      type: cb?String(cb.dataset.type||''):'', pgw: cb?String(cb.dataset.pgw||''):'',
      rejectUrl, adaConfirm: !!confirmBtn, statusTxt,
      cHref: confirmBtn ? (confirmBtn.getAttribute('href')||'') : '',
      cPay: confirmBtn && confirmBtn.hasAttribute('data-payment') ? String(confirmBtn.dataset.payment) : null, bo: warnaBO(tr), rek: rek.no, rekNama: rek.nama
    });
  });
  return out;
}

// Cara confirm baris ini (dipakai auto & manual)
// v2.12.1: baris DOUBLE CONFIRM nggak pernah dapat jalur confirm.
// v2.26.0: 2 mode confirm
//   'centang' = lewat checkbox, banyak WD 1 request (multi_confirm, payment = PG baris itu)
//   'satu'    = satu per satu lewat tombol Confirm BO -> pilih Payment Gateway (qrishoki) di modal Payment Type
function viaConfirm(r){
  if(r.dbl) return null;   // double confirm = TIDAK BOLEH confirm
  if(cfg.confirmMode==='satu'){
    if(r.adaConfirm) return 'tombol';
    if(r.id) return 'multi';
    return null;
  }
  if(r.id) return 'multi';
  if(r.adaConfirm) return 'tombol';
  return null;
}

// Apa yang bakal dilakukan ke baris ini
// v2.13.0 urutan:
//   1) DOUBLE CONFIRM -> WAJIB cek refund dulu. Refund = reject (kalau auto reject refund ON), bukan refund = dibiarkan manual.
//      Ini berlaku walaupun gateway-nya lagi diblokir (bank gangguan).
//   2) Refund (bukan double) -> reject
//   3) Gateway diblokir -> reject
//   4) Auto confirm
// v2.27.0 PENGAMAN: WD yang barusan di-reject bisa masih nongol di tabel sampai BO refresh.
// Proses real-time nggak boleh nge-confirm WD itu, dan WD yang pernah ada di daftar refund nggak pernah di-confirm.
const DITOLAK = new Map();   // key baris -> waktu di-reject (sukses)
const DITOLAK_TTL_MS = 15 * 60 * 1000;
const udahDitolak = key => { const t=DITOLAK.get(key); if(t && Date.now()-t<DITOLAK_TTL_MS) return true; if(t) DITOLAK.delete(key); return false; };
function rencana(r){
  if(udahDitolak(r.key)) return {a:'manual', why:'udah di-reject (nunggu tabel BO refresh)'};
  if(diSheetManual(r)) return {a:'manual', why:'udah masuk sheet WD Manual — nggak di-proses PG'};
  if(r.dbl){
    if(r.refund) return cfg.refundAuto ? {a:'reject', alasan:cfg.refundRemark, src:'refund'} : {a:'manual', why:'DOUBLE CONFIRM + REFUND (auto reject refund OFF)'};
    if(!cfg.refundOn) return {a:'manual', why:'double confirm — cek refund OFF'};
    if(bridgeErr) return {a:'manual', why:'double confirm — refund nggak bisa dicek (error)'};
    // v3.2.2: double confirm abu-abu "processing to qrishoki" tapi nggak ada di qrishoki = GAGAL PG (dicek ulang ke qrishoki sebelum reject)
    { const g=qgRencana(r); if(g) return g; }
    return {a:'manual', why:'double confirm — bukan refund'};
  }
  if(r.refund) return cfg.refundAuto ? {a:'reject', alasan:cfg.refundRemark, src:'refund'} : {a:'manual', why:'REFUND (auto reject refund OFF)'};
  // v2.67.0: NEW MEMBER (First Time) + toggle OFF -> nggak di-confirm / di-reject otomatis (refund tetap di-reject di atas)
  if(r.first && !cfg.newMember) return {a:'manual', why:'NEW MEMBER (First Time) — proses new member OFF'};
  // v2.20.0: baris OREN di BO = udah dikirim ke Payment Gateway & lagi diproses -> jangan disentuh (cuma refund yang boleh reject)
  if(r.bo==='kuning') return {a:'manual', why:'lagi diproses PG (oren di BO)'};
  // v3.2.0: udah dikirim ke PG, balik abu / putih, nggak ada di daftar qrishoki -> GAGAL PG (dicek ulang ke qrishoki sebelum reject)
  { const g=qgRencana(r); if(g) return g; }
  if(!r.gw) return {a:'manual', why:'gateway tidak dikenal'};
  // v2.76.0: gateway di-BIARIN -> nggak di-confirm & nggak di-reject, dibiarkan pending (refund tetap di-reject di atas)
  if(cfg.mode[r.gw]==='biarin') return {a:'manual', why:'gateway di-BIARIN (dibiarkan pending)'};
  if(cfg.mode[r.gw]==='reject'){
    if(!cfg.autoReject) return {a:'manual', why:'auto reject OFF'};
    if(!alasanValid(cfg.remark)) return {a:'manual', why:OPSI_BO.length?'alasan reject nggak ada di BO':'alasan reject belum dimuat dari BO'};
    return {a:'reject', alasan:cfg.remark, src:'gateway'};
  }
  if(!cfg.autoConfirm) return {a:'manual', why:'auto confirm OFF'};
  // v2.92.0: cek WB100% — INVALID / CANCEL PROMO / belum selesai dicek -> ditahan (nggak di-confirm)
  { const t=wbTahan(r); if(t) return {a:'manual', why:t}; }
  if(REFUND_IDS.has(normTid(r.trx))) return {a:'manual', why:'ada di daftar refund — nggak pernah di-confirm'};
  // bridge nyala tapi error -> jangan confirm dulu, takutnya ada refund yang nggak kedeteksi
  if(cfg.refundOn && bridgeErr) return {a:'manual', why:'refund nggak bisa dicek (error)'};
  if(r.nominal==null || r.nominal<cfg.min || r.nominal>cfg.max) return {a:'manual', why:'di luar batas nominal'};
  const via=viaConfirm(r);
  // anti manual: lewat checkbox wajib ada PG di data-pgw
  if(via==='multi' && (!r.pgw || r.pgw==='0')) return {a:'manual', why:'nggak ada PG (anti manual)'};
  if(via) return {a:'confirm', via};
  return {a:'manual', why:'belum ada tombol Confirm di BO'};
}

// ===== REFUND BRIDGE =====
let REFUND_IDS = new Set(), bridgeErr = '', lastBoSig = '';
// v2.94.0 WD MANUAL: TID yang udah masuk sheet WD Manual (ditransfer manual) -> NGGAK PERNAH di-confirm lewat PG (anti bayar dobel).
//   Disimpan per web di GM (3 hari) + diisi ulang dari kolom M sheet tiap dibaca.
const WM_SHEET_KEY = 'wdm_wm_sent_' + location.host, WM_SHEET_TTL = 3 * 864e5;
const WM_SHEET = new Map();   // TID -> waktu masuk sheet
try{ const o = GM_getValue(WM_SHEET_KEY, {}) || {}; Object.keys(o).forEach(k => { if(Date.now() - o[k] < WM_SHEET_TTL) WM_SHEET.set(k, o[k]); }); }catch(e){}
const wmSheetSimpan = () => { const o = {}; WM_SHEET.forEach((t, k) => { if(Date.now() - t < WM_SHEET_TTL) o[k] = t; }); try{ GM_setValue(WM_SHEET_KEY, o); }catch(e){} };
const diSheetManual = r => !!(r && r.trx && WM_SHEET.has(normTid(r.trx)));
// v3.2.0 GAGAL PG: TID yang udah di-confirm lewat PG dari script ini (per web, 1 hari). Kalau baris WD-nya balik abu / putih
//   (nggak oren) dan TID-nya nggak ada di qrishoki sama sekali (Pending / Processing / Success / Failed / apa pun)
//   -> dianggap nggak masuk qrishoki -> di-reject (saklar Auto reject GAGAL PG, default OFF).
const PGSENT_KEY = 'wdm_pgsent_' + location.host, PGSENT_TTL = 864e5;
const PGSENT = new Map();   // TID -> waktu dikirim ke PG
try{ const o = GM_getValue(PGSENT_KEY, {}) || {}; Object.keys(o).forEach(k => { if(Date.now() - o[k] < PGSENT_TTL) PGSENT.set(k, o[k]); }); }catch(e){}
const pgSentSimpan = () => { const o = {}; PGSENT.forEach((t, k) => { if(Date.now() - t < PGSENT_TTL) o[k] = t; }); try{ GM_setValue(PGSENT_KEY, o); }catch(e){} };
const pgSentCatat = list => { const t = Date.now(); list.forEach(c => { const id = normTid(c && c.trx); if(id) PGSENT.set(id, t); }); pgSentSimpan(); };
// v3.2.2: status BO "processing to qrishoki" (huruf kecil, tulisan BO) = udah pernah dikirim ke qrishoki -> bukti dikirim PG
const QG_KE_QH = /processing\s*to\s*qrishoki/i;
// baris BO tanpa tanda proses (In Progress / Waiting) di kolom status. "processing to qrishoki" bukan tanda proses.
const qgBarisBersih = r => { const t = String(r.statusTxt || '').replace(QG_KE_QH, ''); return !/in\s*progre?ss|processing|waiting|scheduled/i.test(t); };
const QG_WAKTU = new Map();   // TID -> waktu transaksi BO (ms), buat rentang cek ulang qrishoki
function qgRencana(r){
  if(!cfg.qhGagalOn || r.bo === 'kuning') return null;
  const id = normTid(r.trx); if(!id) return null;
  const kirim = PGSENT.has(id), keQh = QG_KE_QH.test(r.statusTxt || '');
  if(!kirim && !keQh) return null;
  if(kirim && Date.now() - PGSENT.get(id) < 20e3) return {a:'manual', why:'barusan dikirim ke PG — nunggu BO / qrishoki update'};   // pengaman balapan 20 dtk
  if(r.qh) return null;                                   // masih ada di daftar Pending qrishoki
  { const w = Date.parse(String(r.waktu || '').slice(0, 19).replace(' ', 'T') + '+07:00'); if(isFinite(w)) QG_WAKTU.set(id, w); }
  if(!qgBarisBersih(r)) return null;
  if(!cfg.autoReject) return {a:'manual', why:'GAGAL PG (nggak masuk qrishoki) — auto reject OFF'};
  if(!alasanValid(cfg.qhGagalRemark)) return {a:'manual', why:'GAGAL PG — alasan reject nggak ada di BO'};
  return {a:'reject', alasan:cfg.qhGagalRemark, src:'qhgagal'};
}
// cek ulang ke qrishoki DETIK INI: semua status, Transaction Date dari (kirim PG paling lama − 30 menit) s/d sekarang. Hasil dipakai 5 detik.
let qgCache = null;
async function qgDiQrishoki(){
  if(qgCache && Date.now() - qgCache.t < 5000) return qgCache.p;
  let a = Date.now() - 30 * 60e3; PGSENT.forEach(t => { if(t - 30 * 60e3 < a) a = t - 30 * 60e3; });
  QG_WAKTU.forEach(t => { if(t - 3 * 3600e3 < a) a = t - 3 * 3600e3; });   // jam BO bisa beda zona -> mundur 3 jam
  if(a < Date.now() - 3 * 864e5) a = Date.now() - 3 * 864e5;
  const p = (async () => {
    const ada = new Map();
    for(let page = 1; page <= 30; page++){
      const q = new URLSearchParams({page:String(page), limit:'1000', 'filter[transaction_date]': new Date(a).toISOString() + ',' + new Date(Date.now() + 60e3).toISOString()});
      const j = await gmJson(QH_API + '?' + q.toString(), 40000);
      if(!j || !Array.isArray(j.data)) throw new Error('format Withdraw Report qrishoki berubah');
      j.data.forEach(x => { const id = qhTid(x.whitelabel_transaction_id); if(id) ada.set(id, String(x.status || '?')); });
      if(!(j.links && j.links.next) || j.data.length < 1000) return ada;
    }
    throw new Error('data qrishoki kebanyakan');
  })();
  qgCache = {t: Date.now(), p};
  p.catch(() => { if(qgCache && qgCache.p === p) qgCache = null; });
  return p;
}
const normTid = s => String(s||'').trim().split('-',1)[0].trim().split(/\s+/)[0].toUpperCase();
function bacaDone(){
  let o={}; try{ o=JSON.parse(localStorage.getItem(KEY_DONE)||'{}')||{}; }catch(e){ o={}; }
  const batas=Date.now()-14*864e5; for(const k in o) if(o[k]<batas) delete o[k];
  return o;
}
let DONE = bacaDone();
function simpanDone(){ try{ localStorage.setItem(KEY_DONE, JSON.stringify(DONE)); }catch(e){} }
// ===== SUMBER REFUND =====
// 'chrome' : tab BO ngambil data qrishoki sendiri (mesin qrishoki di atas, cepat 1 dtk + lengkap 30 dtk)
// 'tab'    : data dioper dari tab qrishoki yang kebuka (instan)
// 'bridge' : cara lama lewat server lokal 127.0.0.1:8765
// ===== SESI QRISHOKI TEMPEL (v2.64.0) =====
const K_QH_SESI = 'wdm_qh_sesi_web', K_QH_CARA = 'wdm_qh_sesi_cara';   // cara: 'opt' = opsi cookie GM_xmlhttpRequest, 'hdr' = header Cookie
// { 'host-bo': 'cookie qrishoki' } -> tiap web BO bisa beda (mis. GIGA login biasa, UG pakai sesi profile lain)
const qhSesiMap = () => { try{ const m = GM_getValue(K_QH_SESI, {}); return m && typeof m === 'object' ? m : {}; }catch(e){ return {}; } };
const K_QH_PAKAI = 'wdm_qh_sesi_pakai';   // { 'host-bo': 'lain' | 'biasa' }
const qhPakaiMap = () => { try{ const m = GM_getValue(K_QH_PAKAI, {}); return m && typeof m === 'object' ? m : {}; }catch(e){ return {}; } };
const qhPakaiLain = () => qhPakaiMap()[location.host] === 'lain';
const qhPakaiSimpan = v => { try{ const m = qhPakaiMap(); m[location.host] = v; GM_setValue(K_QH_PAKAI, m); }catch(e){} };
const qhSesiAda = () => !!qhSesiMap()[location.host];
const qhSesi = () => qhPakaiLain() ? String(qhSesiMap()[location.host] || '') : '';
const qhSesiSimpan = v => { try{ const m = qhSesiMap(); if(v) m[location.host] = v; else delete m[location.host]; GM_setValue(K_QH_SESI, m); }catch(e){} };
try{ if(GM_getValue('wdm_qh_sesi', '')) GM_setValue('wdm_qh_sesi', ''); }catch(e){}   // v2.64.0 nyimpen 1 sesi buat semua web -> dibuang, tempel ulang per web
const qhCara = () => { try{ return GM_getValue(K_QH_CARA, 'opt') === 'hdr' ? 'hdr' : 'opt'; }catch(e){ return 'opt'; } };
// Terima: isi header "Cookie: a=b; c=d" (Network tab), "a=b; c=d", atau baris tabel Application > Cookies (nama<TAB>value<TAB>...)
function rapikanSesi(teks){
  let t = String(teks||'').trim().replace(/^cookie\s*:\s*/i, '');
  if(!t) return '';
  const pasang = [];
  t.split(/\r?\n/).forEach(baris => {
    baris = baris.trim(); if(!baris) return;
    if(baris.includes('\t')){ const k = baris.split('\t'); if(k[0] && k[1]) pasang.push(k[0].trim() + '=' + k[1].trim()); return; }
    baris.replace(/^cookie\s*:\s*/i, '').split(';').forEach(x => { x = x.trim(); if(/^[^=\s]+=./.test(x)) pasang.push(x); });
  });
  return pasang.join('; ');
}
function gmJson(url, tmo, sesiPaksa, caraPaksa){
  return new Promise((res, rej)=>{
    if(typeof GM_xmlhttpRequest !== 'function') return rej(new Error('GM_xmlhttpRequest nggak ada — install ulang script'));
    const keQH = String(url).startsWith(QH_HOST);
    // pilih "Profile lain" tapi sesi belum ditempel -> STOP, jangan diem-diem pakai login qrishoki (akun lain) di Chrome ini
    if(sesiPaksa == null && keQH && qhPakaiLain() && !qhSesiAda()) return rej(new Error('login qrishoki = Profile lain, tapi sesinya belum ditempel'));
    const sesi = sesiPaksa != null ? sesiPaksa : (keQH ? qhSesi() : '');
    const cara = caraPaksa || qhCara();
    const headers = {'Accept':'application/json', 'X-Requested-With':'XMLHttpRequest'};
    const opt = { method:'GET', url, timeout:tmo||20000, anonymous:false, headers };
    if(sesi){
      // anonymous: cookie browser (login qrishoki akun lain di profile ini) nggak dikirim & Set-Cookie balasan nggak nimpa login itu
      opt.anonymous = true; headers.Referer = QH_HOST + '/';
      if(cara === 'hdr') headers.Cookie = sesi; else opt.cookie = sesi;
    }
    GM_xmlhttpRequest(Object.assign(opt, {
      onload: r=>{
        if(r.status===401 || r.status===419 || /\/login/i.test(r.finalUrl||'')) return rej(new Error(sesi ? 'sesi qrishoki tempelan habis / salah — tempel ulang di panel Refund' : 'belum login qrishoki di Chrome ini'));
        if(r.status<200 || r.status>=300) return rej(new Error('qrishoki HTTP '+r.status));
        try{ res(JSON.parse(r.responseText)); }catch(e){ rej(new Error('respon qrishoki bukan JSON (login qrishoki dulu?)')); }
      },
      onerror: ()=>rej(new Error('qrishoki nggak bisa dihubungi')),
      ontimeout: ()=>rej(new Error('qrishoki timeout'))
    }));
  });
}
// v2.65.1: identitas akun qrishoki dari /auth/me (buat mastiin sesi tempel BENERAN kepakai, bukan ketimpa login Chrome ini)
function qhAkun(j){
  const d = (j && j.data) || j || {}, ag = d.agent || {};
  const nama = [d.name || d.username || d.email, ag.name || ag.username || ag.code].filter(Boolean).join(' · ') || 'OK';
  return {key: [d.id, d.username, d.email, ag.id, ag.name].map(x => x == null ? '' : String(x)).join('|'), nama};
}
const QH_ME = QH_HOST + '/api/employee/auth/me';
async function qhAkunChrome(){ try{ return qhAkun(await gmJson(QH_ME, 15000, '')); }catch(e){ return null; } }   // null = Chrome ini nggak login qrishoki
// Tes sesi tempelan ke /auth/me pakai 2 cara (opsi cookie / header Cookie). v2.65.1: cara cuma dianggap jalan kalau akunnya
// BEDA sama login qrishoki Chrome ini — kalau sama, berarti Tampermonkey tetap ngirim cookie browser & sesi tempel nggak kepakai.
async function tesSesiQH(sesi){
  let errAkhir = null, sama = null;
  const chrome = await qhAkunChrome();
  for(const cara of ['opt','hdr']){
    try{
      const a = qhAkun(await gmJson(QH_ME, 15000, sesi, cara));
      if(chrome && a.key === chrome.key){ sama = a; continue; }
      try{ GM_setValue(K_QH_CARA, cara); }catch(e){}
      QH_CEK.set(sesi, {ok:true, cara, nama:a.nama});
      return a.nama;
    }catch(e){ errAkhir = e; if(!/habis|salah/.test(e.message)) break; }
  }
  if(sama) throw new Error('sesi tempel kebaca sebagai akun yang SAMA dengan login qrishoki Chrome ini (' + sama.nama + ') — cookie yang ditempel dari profile yang sama, atau Tampermonkey tetap ngirim cookie browser');
  throw errAkhir || new Error('gagal');
}
// cek otomatis sekali per sesi per buka halaman (sesi yang ditempel versi lama belum pernah dibandingin)
const QH_CEK = new Map();
async function qhCekSesi(sesi){
  const c = QH_CEK.get(sesi); if(c) return c.ok ? c : Promise.reject(new Error(c.err));
  try{ await tesSesiQH(sesi); return QH_CEK.get(sesi); }
  catch(e){ if(/SAMA/.test(e.message)) QH_CEK.set(sesi, {ok:false, err:e.message}); throw e; }
}
// ===== v2.65.0: LOGIN QRISHOKI KHUSUS MENU SETTLEMENT (per web BO) =====
// 'ikut' = sama kayak pilihan di panel Refund · 'biasa' = login qrishoki di Chrome ini · 'lain' = sesi tempel (profile lain).
// Dipakai Settlement berjalan, Balance Mutation, Settlement deposit per sesi. Sesi tempelnya sama (1 per web), cuma pemakaiannya dipisah.
const K_QH_SB = 'wdm_qh_sb_pakai';   // { 'host-bo': 'ikut' | 'biasa' | 'lain' }
const qhSbMap = () => { try{ const m = GM_getValue(K_QH_SB, {}); return m && typeof m === 'object' ? m : {}; }catch(e){ return {}; } };
const qhSbPakai = () => { const v = qhSbMap()[location.host]; return v === 'biasa' || v === 'lain' ? v : 'ikut'; };
const qhSbSimpan = v => { try{ const m = qhSbMap(); if(v === 'biasa' || v === 'lain') m[location.host] = v; else delete m[location.host]; GM_setValue(K_QH_SB, m); }catch(e){} };
const qhSbEfektif = () => { const v = qhSbPakai(); return v === 'ikut' ? (qhPakaiLain() ? 'lain' : 'biasa') : v; };
function gmJsonSB(url, tmo){
  const p = qhSbPakai();
  if(p === 'ikut') return gmJson(url, tmo);
  if(p === 'biasa') return gmJson(url, tmo, '');   // '' = paksa login Chrome ini walau Refund pakai sesi tempel
  const sesi = String(qhSesiMap()[location.host] || '');
  if(!sesi) return Promise.reject(new Error('Settlement: login qrishoki = Profile lain, tapi sesinya belum ditempel'));
  return qhCekSesi(sesi).then(() => gmJson(url, tmo, sesi));
}
const qhSbSaran = () => qhSbEfektif() === 'lain' ? 'cek / tempel ulang sesi profile lain' : 'login qrishoki di Chrome ini';
const MQ = bikinMesinQH(gmJson);
let QH_STAT = new Map(), qhStatErr = '';
const bacaFeed = () => { try{ const f=GM_getValue(K_FEED, null); return f && f.t ? f : null; }catch(e){ return null; } };
function cekFeed(){
  const f=bacaFeed();
  if(!f || Date.now()-f.t>QH_FEED_BASI) throw new Error(typeof GM_addValueChangeListener !== 'function'
    ? 'script di Tampermonkey masih versi lama, belum jalan di tab qrishoki — install ulang dari Tampermonkey'
    : 'tab qrishoki nggak kebuka (buka halaman qrishoki mana aja & biarin kebuka)');
  if(f.err && Date.now()-(f.full||0)>60000) throw new Error('tab qrishoki: '+f.err);
  return f;
}
// v2.68.0: CADANGAN mode Tab qrishoki. Tab qrishoki sering dimatiin Chrome (Memory Saver / ketiduran di belakang)
// -> selama feed-nya basi, tab BO ngambil data qrishoki sendiri (mesin yang sama dengan mode "Qrishoki langsung").
// Begitu tab qrishoki nulis data lagi, balik pakai tab.
let tabCadangan = false;
async function ambilLangsungQH(){
  if(!MQ.tFull || Date.now()-MQ.tFull>QH_FULL_MS) await MQ.full();
  else if(MQ.umur()>2000) await MQ.fast();
  const e=MQ.err(); if(e) throw new Error(e);
  // belum pernah narik lengkap / data udah basi -> JANGAN dianggap "nggak ada refund" (bisa ke-confirm padahal refund)
  if(!MQ.tFull) throw new Error('lagi ngambil data qrishoki pertama kali');
  if(MQ.errFull) throw new Error('tarik lengkap qrishoki gagal: '+MQ.errFull);
  if(MQ.umur()>QH_FEED_BASI) throw new Error('data qrishoki basi');
  return {refunds:MQ.refunds(), stat:MQ.stat(), err:MQ.errFull||''};
}
async function cadanganTab(errTab){
  try{
    const d=await ambilLangsungQH();
    if(!tabCadangan) log('info','Tab qrishoki mati / ketiduran → refund diambil langsung','pakai login qrishoki Chrome ini sampai tab qrishoki jalan lagi');
    tabCadangan=true;
    return d;
  }catch(e){ throw new Error(errTab+' · ambil langsung juga gagal: '+(e.message||'error')+' (login qrishoki di Chrome ini)'); }
}
function tabHidup(){ if(tabCadangan){ tabCadangan=false; log('info','Tab qrishoki jalan lagi → refund dari tab qrishoki'); } }
async function refundBridge(){
  const r=await fetch(BRIDGE+'/refunds',{headers:{'X-WD-Token':BRIDGE_TOKEN}, cache:'no-store'});
  if(!r.ok) throw new Error('Bridge HTTP '+r.status);
  const d=await r.json();
  return new Set((d.refundIds||[]).map(normTid));
}
// Daftar refund TERBARU (dipakai cek ulang tepat sebelum reject refund)
async function fetchRefunds(){
  if(cfg.refundSrc==='bridge') return refundBridge();
  if(cfg.refundSrc==='tab'){
    let f=null; try{ f=cekFeed(); }catch(x){ return (await cadanganTab(x.message)).refunds; }
    tabHidup(); return new Set(f.refunds);
  }
  if(!MQ.tFull) await MQ.full();
  else if(MQ.umur()>2000) await MQ.fast();
  return MQ.refunds();
}
const namaSrc = () => cfg.refundSrc==='bridge' ? 'Refund bridge' : cfg.refundSrc==='tab' ? 'Refund (tab qrishoki)' : 'Refund qrishoki';
const saranSrc = () => cfg.refundSrc==='bridge' ? 'jalankan server lokal' : cfg.refundSrc==='tab' ? 'buka tab qrishoki & biarin kebuka' : qhSesi() ? 'tempel ulang sesi qrishoki di panel Refund' : 'login qrishoki di Chrome ini (atau tempel sesi dari profile lain)';
function semuaBoIds(){
  const t=cariTabel(); if(!t) return [];
  const k=kolom(t), out=new Set();
  t.querySelectorAll('tbody tr').forEach(tr=>{
    const c=tr.children[k.trx]; if(!c) return;
    const id=normTid(c.innerText||c.textContent); if(id && id.length>=8) out.add(id);
  });
  return [...out];
}
async function bridgeSync(){
  if(!cfg.refundOn){ REFUND_IDS=new Set(); bridgeErr=''; return; }
  try{
    const boIds=semuaBoIds(), sig=boIds.slice().sort().join('|');
    if(cfg.refundSrc==='bridge' && sig!==lastBoSig){
      const r=await fetch(BRIDGE+'/bo-ids',{method:'POST', headers:{'Content-Type':'application/json','X-WD-Token':BRIDGE_TOKEN}, body:JSON.stringify({boIds})});
      if(!r.ok) throw new Error('BO publish HTTP '+r.status);
      lastBoSig=sig;
    }
    if(cfg.refundSrc==='bridge'){ REFUND_IDS=await refundBridge(); QH_STAT=new Map(); qhStatErr=''; }
    else if(cfg.refundSrc==='tab'){
      let f=null, ex=null; try{ f=cekFeed(); }catch(x){ ex=x; }
      if(f){ tabHidup(); REFUND_IDS=new Set(f.refunds); QH_STAT=new Map(f.stat); qhStatErr=f.err||''; }
      else { const d=await cadanganTab(ex.message); REFUND_IDS=d.refunds; QH_STAT=d.stat; qhStatErr=d.err; }
    }
    else {
      // data udah disiapin terus di belakang (qhLoop) -> nggak nunggu network kalau masih segar (< 3 dtk)
      if(!MQ.tFull) await MQ.full();
      else if(MQ.umur()>3000) await MQ.fast();
      REFUND_IDS=MQ.refunds(); QH_STAT=MQ.stat(); qhStatErr=MQ.errFull||'';
    }
    if(bridgeErr) log('info',namaSrc()+' tersambung lagi');
    bridgeErr='';
  }catch(e){
    if(!bridgeErr) log('err',namaSrc()+' error', e.message+' ('+saranSrc()+')');
    REFUND_IDS=new Set(); bridgeErr=e.message||'error';
  }
  DONE=bacaDone();
}
function tandaiRefund(){
  ROWS.forEach(r=>{ const id=normTid(r.trx); r.refund = !!id && REFUND_IDS.has(id) && !DONE[id]; r.qh = (id && !r.refund && QH_STAT.get(id)) || ''; });
}

// Confirm lewat tombol Confirm bawaan BO (dipakai baris yang nggak punya checkbox).
// BO buka modal "Payment Type": Manual (data-value="0") atau Payment Gateway (data-value=nama PG).
// Script SELALU pilih Payment Gateway. Kalau PG nggak ada di modal, modal ditutup & WD dibiarkan pending (nggak pernah Manual).
// v2.12.1: kalau barisnya DOUBLE CONFIRM, nggak diklik sama sekali.
async function confirmLewatTombol(key){
  const el=ROWEL.get(key);
  const btn=el && el.confirmBtn;
  if(!btn || !btn.isConnected) return {ok:false, hilang:true, pesan:'baris udah nggak ada di tabel (udah diproses / tabel ke-refresh)'};
  if(el.tr && isDouble(el.tr)) return {ok:false, pesan:'baris DOUBLE CONFIRM — nggak di-confirm'};
  // v2.22.1: BO ug-admin6 -> tombol Confirm WD udah bawa PG sendiri (data-payment negatif, mis. -61 = PG id 61).
  //   Kalau gitu BO LANGSUNG kirim ke PG tanpa modal Payment Type (cuma popup "Are you sure"), lalu baris jadi oren.
  //   data-payment 0 / kosong = jalur Manual -> nggak diklik (anti manual).
  const pay=Number(btn.dataset.payment);
  // (BO lain yang tombolnya nggak punya data-payment tetap pakai jalur modal Payment Type yang lama)
  if(btn.hasAttribute('data-payment') && !(pay<0)) return {ok:false, pesan:'tombol Confirm nggak bawa Payment Gateway — dibiarkan pending (anti manual)'};
  const tr=el.tr;
  const toastLama=new Set([...document.querySelectorAll('.jq-toast-single')]);
  const asliConfirm=PW.confirm;
  PW.confirm=()=>true;
  try{
    if(PW.jQuery) PW.jQuery(btn).trigger('click'); else btn.click();
    // tunggu respon BO: modal Payment Type, toast hasil, atau baris berubah (oren / hilang dari tabel)
    const h=await amWait(()=>{
      const m=[...document.querySelectorAll('.modal')].find(m=>!m.closest('#wdm-root') && vis(m) && m.querySelector('.choice'));
      if(m) return {modal:m};
      const t=[...document.querySelectorAll('.jq-toast-single')].find(x=>!toastLama.has(x) && vis(x));
      if(t) return {toast:(t.textContent||'').replace(/[×\s]+/g,' ').trim()};
      if(tr && !tr.isConnected) return {berubah:'baris ke-refresh'};
      if(tr && (/table-orange/.test(tr.className) || /in progress pending/i.test(tr.innerText))) return {berubah:'baris jadi oren (lagi diproses PG)'};
      return null;
    }, 10000);
    if(!h) return {ok:null, pesan:'BO nggak ngasih respon — cek manual di BO (nggak dicoba ulang biar nggak dobel)'};
    if(h.toast){
      const gagal=/fail|error|gagal|not allowed|invalid|insufficient|tidak/i.test(h.toast) && !/success|berhasil|sukses/i.test(h.toast);
      return {ok:!gagal, pesan:(pay<0?'via PG '+Math.abs(pay)+' · ':'')+'BO: '+h.toast.slice(0,120)};
    }
    if(h.berubah) return {ok:true, pesan:(pay<0?'via PG '+Math.abs(pay)+' · ':'')+h.berubah};
    const modal=h.modal;
    const pg=[...modal.querySelectorAll('.choice')].find(a=>a.dataset.value && a.dataset.value!=='0' && !/manual/i.test(a.textContent));
    if(!pg){
      try{ PW.jQuery && PW.jQuery(modal).modal('hide'); }catch(e){}
      return {ok:false, pesan:'nggak ada pilihan Payment Gateway di modal — dibiarkan pending (anti manual)'};
    }
    const namaPG=pg.textContent.replace(/\s+/g,' ').trim();
    const toastLama2=new Set([...document.querySelectorAll('.jq-toast-single')]);
    if(PW.jQuery) PW.jQuery(pg).trigger('click'); else pg.click();
    // tunggu respon BO habis pilih PG (popup OK SweetAlert diklik kalau muncul)
    const h2=await amWait(()=>{
      const ok=[...document.querySelectorAll('.swal2-confirm, .swal-button--confirm, .sweet-alert button.confirm')].find(b=>vis(b) && !b.closest('#wdm-root'));
      if(ok){ ok.click(); return null; }
      const t=[...document.querySelectorAll('.jq-toast-single')].find(x=>!toastLama2.has(x) && vis(x));
      if(t) return {toast:(t.textContent||'').replace(/[×\s]+/g,' ').trim()};
      if(tr && !tr.isConnected) return {berubah:'baris ke-refresh'};
      if(tr && (/table-orange/.test(tr.className) || /in progress pending/i.test(tr.innerText))) return {berubah:'baris jadi oren'};
      return null;
    }, 10000);
    try{ if(vis(modal)) PW.jQuery && PW.jQuery(modal).modal('hide'); }catch(e){}
    if(!h2) return {ok:null, pesan:'via '+namaPG+' · BO nggak ngasih respon — cek manual di BO (nggak dicoba ulang)'};
    if(h2.toast){
      const gagal=/fail|error|gagal|not allowed|invalid|insufficient|tidak/i.test(h2.toast) && !/success|berhasil|sukses|confirmed/i.test(h2.toast);
      return {ok:!gagal, pesan:'via '+namaPG+' · BO: '+h2.toast.slice(0,120)};
    }
    return {ok:true, pesan:'via '+namaPG+' · '+h2.berubah};
  } finally {
    setTimeout(()=>{ PW.confirm=asliConfirm; }, 300);
  }
}

// v2.27.0: confirm satu WD LANGSUNG lewat request (sama persis dengan pilih "Payment Gateway (qrishoki)" di modal BO:
// GET <link Confirm>?payment=<id PG>). Nggak klik tombol / buka modal -> jalan di belakang, bisa barengan, aman walau tabel di-refresh.
// null = tombol ini nggak bawa data PG (BO lain) -> pakai cara klik lama.
// v2.29.0: nilai PG beda per BO -> UG: data-payment="-61" (kirim payment=61) · GIGA: data-payment="qrishoki" (kirim payment=qrishoki)
function nilaiPG(raw){
  raw=String(raw==null?'':raw).trim();
  if(/^-?\d+$/.test(raw)){ const n=Math.abs(Number(raw)); return n ? String(n) : ''; }
  if(!raw || /^(0|manual|coin2pay)$/i.test(raw)) return '';
  return raw;
}
async function confirmSatuReq(c){
  if(c.cPay==null) return null;
  const pg=nilaiPG(c.cPay);
  if(!pg) return {ok:false, pesan:'tombol Confirm nggak bawa Payment Gateway — dibiarkan pending (anti manual)'};
  if(!c.cHref) return {ok:false, hilang:true, pesan:'link Confirm nggak ada'};
  const vr=(document.querySelector('input[name="view_redirect"]')||{}).value||'';
  const url=absUrl(c.cHref)+(c.cHref.includes('?')?'&':'?')+'payment='+encodeURIComponent(pg)+(vr?'&view_redirect='+encodeURIComponent(vr):'');
  const res=await fetch(url, {credentials:'include', headers:{'X-Requested-With':'XMLHttpRequest','Accept':'application/json, text/javascript, */*'}});
  if(res.redirected && /login|signin/i.test(res.url)) return {ok:false, pesan:'sesi BO habis'};
  const t=await res.text();
  let d=null; try{ d=JSON.parse(t); }catch(e){}
  if(!d) return {ok:res.ok?null:false, pesan:res.ok?'respon confirm bukan JSON — cek di BO (nggak dicoba ulang)':'HTTP '+res.status};
  const ok = d.s==='success' || d.status==='success' || d.success===true;
  const m = d.m || d.message || '';
  return {ok, pesan:'via PG '+pg+(m?' · BO: '+String(m).slice(0,120):'')};
}
// jalanin fn ke tiap item, maks n barengan
async function paralel(list, n, fn){
  let i=0;
  const kerja=async()=>{ while(i<list.length){ const x=list[i++]; await fn(x); } };
  await Promise.all(Array.from({length:Math.min(n, list.length)}, kerja));
}
const PARALEL_CONFIRM = 4, PARALEL_REJECT = 3;
let lagiKlik = false;
// v2.42.0: manual (Confirm / Reject Terpilih, Confirm >= 2jt) boleh jalan BARENGAN sama siklus auto.
// Pengaman dobel: tiap WD dikunci (KLAIM) selama diproses, dan WD yang udah sukses (SELESAI, 3 menit) nggak diproses lagi dari jalur mana pun.
const KLAIM = new Set(), SELESAI = new Map();
// v3.3.5: WD yang lagi dikerjain langsung kelihatan di baris + tombolnya dikunci. UI_PROSES = key -> aksi manual yang barusan diklik.
const UI_PROSES = new Map();
let uiSegarT = null;
const uiSegar = () => { if(!uiSegarT) uiSegarT = setTimeout(() => { uiSegarT = null; renderPending(); }, 0); };
// '' = bebas. Barusan di-confirm -> dua tombol dikunci 15 detik, nunggu tabel BO ke-refresh (refund / double confirm tetap bisa di-reject).
function uiSibuk(r){
  const a = UI_PROSES.get(r.key);
  if(a) return a === 'reject' ? 'Mengirim reject…' : 'Mengirim confirm…';
  if(KLAIM.has(r.key)) return 'Lagi dikirim ke BO…';
  if(!r.refund && !r.dbl && r.bo !== 'kuning' && Date.now() - (SELESAI.get('confirm:' + r.key) || 0) < 15e3) return 'Confirm terkirim';
  return '';
}
let manualJalan = false;
const udahSelesai = k => { const t = SELESAI.get(k); if(t && Date.now() - t < 3*60e3) return true; if(t) SELESAI.delete(k); return false; };
// v2.64.4: SELESAI dipisah per aksi ('confirm:<key>' / 'reject:<key>'). Sebelumnya WD yang barusan di-confirm lalu balik
// jadi REFUND (Need Double Confirm) ketahan 3 menit "barusan udah diproses" & nggak bisa di-reject.
//   confirm: diblok kalau barusan di-confirm ATAU di-reject · reject: cuma diblok kalau barusan di-reject
const tandaSelesai = (aksi, k) => SELESAI.set(aksi + ':' + k, Date.now());
function klaim(r, lbl, aksi){
  aksi = aksi === 'reject' ? 'reject' : 'confirm';
  // v2.42.2: lagi jeda settlement -> confirm / reject auto yang udah kerencana di siklus ini langsung berhenti (manual & refund tetap jalan)
  if(cfg.sbJeda && r.plan && r.plan.src!=='manual' && r.plan.src!=='refund'){ log('info', `Ditahan: ${lbl}`, 'auto dijeda buat settlement'); return false; }
  if(KLAIM.has(r.key)){ log('info', `Dilewati: ${lbl}`, 'lagi diproses jalur lain (auto / manual)'); return false; }
  if(udahSelesai('reject:' + r.key) || (aksi === 'confirm' && udahSelesai('confirm:' + r.key))){ log('info', `Dilewati: ${lbl}`, 'barusan udah di-' + (udahSelesai('reject:' + r.key) ? 'reject' : 'confirm')); return false; }
  KLAIM.add(r.key); uiSegar(); return true;
}
const lepas = r => { KLAIM.delete(r.key); uiSegar(); };

// Penanda "udah diproses" dipisah per aksi ('confirm:<key>' / 'reject:<key>'),
// jadi WD yang barusan di-confirm tetap bisa langsung di-reject kalau balik sebagai refund.
const SUDAH = new Map();
function sudahDiproses(id){
  const t=SUDAH.get(id);
  if(t && Date.now()-t<SUDAH_TTL_MS) return true;
  if(t) SUDAH.delete(id);
  return false;
}

// ===== REQUEST KE BO =====
function urlMultiConfirm(){
  const src=[...document.scripts].filter(s=>!s.src).map(s=>s.textContent).join('\n');
  const m=src.match(/https?:\/\/[^'"\s]+\/multi_confirm/);
  return m ? m[0] : location.origin + location.pathname.replace(/\/+$/,'') + '/multi_confirm';
}
function pgWithdrawAktif(){
  return ('enablePGAwithdraw' in PW) ? !!PW.enablePGAwithdraw : true;
}
// Confirm banyak lewat checkbox. SELALU kirim payment = PG dari data-pgw (semua baris di 1 request harus PG yang sama).
// Kalau PG nggak jelas, request nggak dikirim sama sekali (anti manual).
// v2.12.1: kalau ada baris DOUBLE CONFIRM, request nggak dikirim.
async function confirmBanyak(rows){
  if(rows.some(r=>r.dbl)) throw new Error('ada baris DOUBLE CONFIRM — nggak dikirim');
  const pay=rows[0] && rows[0].pgw;
  if(!pay || pay==='0' || rows.some(r=>r.pgw!==pay || r.type!=='2'))
    throw new Error('PG nggak jelas — nggak dikirim (anti manual)');
  if(!pgWithdrawAktif()) throw new Error('PG withdraw lagi nonaktif di BO — nggak dikirim (anti manual)');
  const body=new URLSearchParams();
  body.append('_token', csrf());
  rows.forEach(r=>body.append('multi[]', r.id));
  body.append('payment', pay);
  const res=await fetch(urlMultiConfirm(),{
    method:'POST', credentials:'include',
    headers:{'Content-Type':'application/x-www-form-urlencoded; charset=UTF-8','X-Requested-With':'XMLHttpRequest'},
    body: body.toString()
  });
  if(res.redirected && /login|signin/i.test(res.url)) throw new Error('sesi BO habis');
  const d=await res.json().catch(()=>null);
  if(!d) throw new Error('respon confirm bukan JSON (HTTP '+res.status+')');
  return { ok: d.s==='success' || d.status==='success' || d.success===true, pesan: d.m || d.message || '' };
}

const RE_FIELD=/remark|reason|alasan|note|keterangan|ket/i;
async function ambilForm(rejectUrl){
  const url=absUrl(rejectUrl);
  const r=await fetch(url,{credentials:'include', headers:{'X-Requested-With':'XMLHttpRequest'}});
  if(r.redirected && /login|signin/i.test(r.url)) throw new Error('sesi BO habis');
  if(!r.ok) throw new Error('form reject HTTP '+r.status);
  const doc=new DOMParser().parseFromString(await r.text(),'text/html');
  if(doc.querySelector('input[type=password]')) throw new Error('sesi BO habis');
  const form=doc.querySelector('form[action*="/reject"]') || doc.querySelector('#reject_form') || doc.querySelector('form');
  if(!form) throw new Error('form reject nggak ketemu');
  const sel=form.querySelector('select[name="remark"]') || [...form.querySelectorAll('select[name]')].find(s=>RE_FIELD.test(s.name));
  const isian=sel?null:(form.querySelector('textarea[name="remark"], input[name="remark"]')
    || [...form.querySelectorAll('textarea[name], input[type=text][name]')].find(x=>RE_FIELD.test(x.name)));
  const opsi=sel?[...sel.options].map(o=>({value:(o.value||'').trim(), text:(o.textContent||'').replace(/\s+/g,' ').trim()})).filter(o=>o.value):[];
  const tombol=form.querySelector('button[type=submit][name], input[type=submit][name]');
  return {
    action: absUrl(form.getAttribute('action')||url),
    token: (form.querySelector('input[name="_token"]')||{}).value || csrf(),
    hidden: [...form.querySelectorAll('input[type=hidden][name]')].map(i=>[i.name,i.value]),
    field: sel?sel.name:(isian?isian.name:'remark'),
    bebas: !sel, opsi,
    submit: tombol?[tombol.name, tombol.value||'REJECT']:['rejectDeposit','REJECT']
  };
}
async function rejectSatu(rejectUrl, alasan){
  const f=await ambilForm(rejectUrl);
  if(!f.bebas && f.opsi.length) simpanOpsiBO(f.opsi.map(o=>o.value));
  let remark;
  if(f.bebas) remark=alasan;
  else {
    const o=f.opsi.find(x=>x.value===alasan) || f.opsi.find(x=>normTeks(x.value)===normTeks(alasan) || normTeks(x.text)===normTeks(alasan));
    if(!o) return {ok:false, pesan:`alasan "${alasan}" nggak ada di form BO — pilih alasan lain`};
    remark=o.value;
  }
  const body=new URLSearchParams();
  f.hidden.forEach(([k,v])=>body.set(k,v));
  if(f.token) body.set('_token', f.token);
  body.set(f.field, remark);
  body.set(f.submit[0], f.submit[1]);
  const res=await fetch(f.action,{
    method:'POST', credentials:'include',
    headers:{'Content-Type':'application/x-www-form-urlencoded','X-Requested-With':'XMLHttpRequest'},
    body: body.toString()
  });
  if(res.redirected && /login|signin/i.test(res.url)) return {ok:false, pesan:'sesi BO habis'};
  if(!(res.headers.get('content-type')||'').includes('json')) return {ok:false, pesan:'respon bukan JSON (HTTP '+res.status+')'};
  const out=await res.json().catch(()=>({}));
  return { ok: res.ok && (out.s==='success'||out.status==='success'||out.success===true), pesan: out.m||out.message||'' };
}
// Ambil daftar alasan dari form reject BO, supaya dropdown cuma berisi alasan yang valid
function simpanOpsiBO(list){
  const baru=[...new Set(list.filter(Boolean))];
  if(!baru.length) return false;
  OPSI_T=Date.now();
  try{ localStorage.setItem(KEY_OPSI, JSON.stringify({t:OPSI_T, list:baru})); }catch(e){}
  if(baru.join('|')===OPSI_BO.join('|')){ if(typeof renderOpsiInfo==='function') renderOpsiInfo(); return false; }
  OPSI_BO.length=0; OPSI_BO.push(...baru);
  ['remark','doubleRemark','refundRemark','manualRemark','qhGagalRemark'].forEach(k=>{
    const m=OPSI_BO.find(x=>normTeks(x)===normTeks(cfg[k]));
    if(m) cfg[k]=m;
    else {
      const ganti=OPSI_BO.find(x=>normTeks(x)===normTeks(DEF[k])) || OPSI_BO[0];
      if(k!=='doubleRemark') log('info',`Alasan "${cfg[k]}" nggak ada di form BO`,`diganti ke "${ganti}"`);
      cfg[k]=ganti;
    }
  });
  saveCfg();
  if(typeof isiRemark==='function' && $('#w-remark')) isiRemark();
  return true;
}
let opsiJalan=false;
// force=true: abaikan cache (tombol "Muat ulang dari BO"). Return pesan status.
async function muatOpsiBO(force){
  if(opsiJalan) return 'masih memuat…';
  if(!force && OPSI_BO.length && Date.now()-OPSI_T<OPSI_TTL_MS) return '';
  const r=ROWS.find(x=>x.rejectUrl);
  if(!r) return 'belum ada WD pending — form reject BO belum bisa dibuka';
  opsiJalan=true;
  try{
    const f=await ambilForm(r.rejectUrl);
    if(f.bebas || !f.opsi.length) return 'form reject BO nggak punya pilihan alasan (isian bebas)';
    const lama=OPSI_BO.length, berubah=simpanOpsiBO(f.opsi.map(o=>o.value));
    if(berubah || force) log('info',`Alasan reject dimuat dari ${location.host} (${OPSI_BO.length})`, berubah&&lama?'daftar di BO berubah':'');
    return `${OPSI_BO.length} alasan dimuat dari ${location.host}`;
  }catch(e){
    console.warn('[WDM] gagal muat alasan BO', e);
    return 'gagal muat: '+e.message;
  }finally{
    opsiJalan=false;
    if(typeof renderOpsiInfo==='function') renderOpsiInfo();
  }
}
function klikSearch(){
  const b=document.querySelector('#searchtransaction button[type="submit"]') || document.querySelector('button[type="submit"].btn-primary');
  if(b) b.click();
}
// v2.25.0: perubahan DOM ini dari tabel BO (bukan dashboard WD Manager)?
function mutasiTabelBO(ms){
  return ms.some(m=>{
    const el = m.target && (m.target.nodeType===1 ? m.target : m.target.parentElement);
    if(!el || el.closest('#wdm-root, #wdm-toast, #wdm-fab')) return false;
    return !!(el.closest('table') || el.id==='load_tweets' || (el.querySelector && el.querySelector('table')));
  });
}
// Klik Search lalu tunggu tabel BO BENERAN selesai ke-refresh (bukan jeda tetap 2 detik)
function refreshTabelBO(maks=4000){
  return new Promise(res=>{
    let ada=false, sepi=null;
    const selesai=()=>{ obs.disconnect(); clearTimeout(sepi); clearTimeout(batas); res(ada); };
    const obs=new MutationObserver(ms=>{ if(mutasiTabelBO(ms)){ ada=true; clearTimeout(sepi); sepi=setTimeout(selesai, 250); } });
    const batas=setTimeout(selesai, maks);
    obs.observe(document.body, {childList:true, subtree:true});
    klikSearch();
  });
}

// ===== WIN/LOSE + CEK SPORT MEMBER =====
// Tanggal pakai WIB (UTC+7): range = kemarin WIB - hari ini WIB, ganti hari tepat jam 00:00 WIB. type 0 = All Games.
// - Semua member WD pending dicek: kalau ada SPORT, detail tiketnya dibaca (sama kayak klik Turn Over di baris sport game)
//   lalu dibikinin format "Hi team di bantu cek risky level" di tabel bawah WD Pending.
// - Win/lose per betting type cuma ditampilkan di baris biru (WD >= 2 juta).
const WL = new Map();          // playerId -> {st, tipe, total, to, adaSport, sport, t}
const WL_TTL_MS = 60 * 1000;   // cache 1 menit per member
const playerIdDari = key => {
  const m = ANCHORS.get(key);
  const h = (m && (m.href || (m.el && m.el.getAttribute('href')))) || '';
  const x = h.match(/member_details\/([A-Za-z0-9]+)/);
  return x ? x[1] : '';
};
// Tanggal versi WIB (UTC+7), nggak ikut jam komputer / GMT-4 BO
function tglWIB(mundurHari = 0){
  const d = new Date(Date.now() + 7 * 3600e3 - mundurHari * 864e5);
  return d.getUTCFullYear() + '-' + pad(d.getUTCMonth() + 1) + '-' + pad(d.getUTCDate());
}
function rangeWL(){ return tglWIB(1) + ' - ' + tglWIB(0); }   // contoh: 2026-11-07 - 2026-11-08
function fmtWL(n){
  if(n == null) return '-';
  const v = Math.round(n);
  return (v > 0 ? '+' : v < 0 ? '-' : '') + (formatRibuan(Math.abs(v)) || '0');
}
const HDR_POST = {'Content-Type':'application/x-www-form-urlencoded; charset=UTF-8','X-Requested-With':'XMLHttpRequest'};
function cekRes(res){
  if(res.redirected && /login|signin/i.test(res.url)) throw new Error('sesi BO habis');
  if(!res.ok) throw new Error('HTTP ' + res.status);
}
const selTeks = cells => [...cells].map(x => x.textContent.trim().replace(/\s+/g,' '));
const teksRisk = (id, jenis) => 'Hi team di bantu cek risky level : \nID : ' + id + '\n' + (jenis && jenis.length ? jenis : ['SPORT']).join('\n');

// v2.19.0: tiap BO beda alamat Game Statement. Dicoba berurutan, yang jalan diingat per domain.
//   giga6 / portal-backoffice : /getGameStatement_new_v2/<id>
//   ug-admin6                 : /getStatement/<id>
const WL_PATHS = ['/getGameStatement_new_v2/', '/getStatement/'];
const KEY_WLPATH = 'wdm_wl_path_' + location.host;
async function postStatement(pid){
  const body = new URLSearchParams({_token: csrf(), daterange: rangeWL(), type: '0', player_id: pid}).toString();
  let simpan = ''; try{ simpan = localStorage.getItem(KEY_WLPATH) || ''; }catch(e){}
  const urut = simpan && WL_PATHS.includes(simpan) ? [simpan, ...WL_PATHS.filter(x => x !== simpan)] : WL_PATHS;
  let err404 = null;
  for(const path of urut){
    const res = await fetch(path + encodeURIComponent(pid), {method:'POST', credentials:'include', headers:HDR_POST, body});
    if(res.status === 404 || res.status === 405){ err404 = res.status; continue; }
    cekRes(res);
    if(path !== simpan){ try{ localStorage.setItem(KEY_WLPATH, path); }catch(e){} }
    return res.text();
  }
  throw new Error('Game Statement nggak ketemu di BO ini (HTTP ' + err404 + ')');
}

async function ambilWL(pid){
  const doc = new DOMParser().parseFromString(await postStatement(pid), 'text/html');
  const tipe = {}, toTipe = {}, harian = [];
  let total = null, to = null, sportUrl = '', sumTo = 0;
  doc.querySelectorAll('tr').forEach(tr => {
    // baris TOTAL: di sebagian BO pakai <th>, bukan <td>
    const semua = selTeks(tr.querySelectorAll('th,td')).filter(x => x !== '');
    if(semua.length && /^total$/i.test(semua[0]) && semua.length >= 2){
      total = angka(semua[semua.length - 1]);
      if(semua.length >= 4) to = angka(semua[semua.length - 3]);
      return;
    }
    const tds = tr.querySelectorAll('td'), c = selTeks(tds);
    if(!c.length) return;
    // kolom: # | Date | Betting Type | Turn Over | Win/Lose | Total Win/Lose
    if(c.length < 6) return;
    const v = angka(c[4]); if(v == null) return;
    const nama = c[2].replace(/\s*games?$/i,'').toUpperCase() || '?';
    tipe[nama] = (tipe[nama] || 0) + v;
    toTipe[nama] = (toTipe[nama] || 0) + (angka(c[3]) || 0);
    sumTo += angka(c[3]) || 0;
    // link Turn Over: window.open(`...player_report_new_v2...`, ...) — pakai backtick
    const a = tds[3] && tds[3].querySelector('a[onclick]');
    const m = a && a.getAttribute('onclick').match(/window\.open\(\s*(['"`])(.+?)\1/);
    harian.push({tgl:c[1], tipe:nama, to:angka(c[3]) || 0, wl:v, url: m ? m[2] : ''});
    if(m && /sport/i.test(c[2]) && !sportUrl) sportUrl = m[2];
  });
  const adaSport = Object.keys(tipe).some(k => /SPORT/.test(k));
  let sport = null;
  if(adaSport){
    if(sportUrl){
      try{ sport = await ambilSport(sportUrl); }catch(e){ sport = {err: e.message, jenis: [], agent: '', list: [], status: {}}; }
    } else sport = {err: 'link turnover sport nggak ketemu', jenis: [], agent: '', list: [], status: {}};
  }
  // kalau baris TOTAL nggak kebaca, hitung sendiri dari per betting type
  if(total == null) total = Object.values(tipe).reduce((a, b) => a + b, 0);
  if(to == null) to = sumTo;
  return {tipe, toTipe, harian, total, to, adaSport, sport};
}

// ===== RINCIAN PER PROVIDER (v3.3.2, dipindah dari WD Checker: repo admin/net.js) =====
// Cuma WD >= 2 juta. Tiap baris Game Statement -> halaman Turn Over-nya dibuka di belakang, dropdown provider dibaca,
// lalu turnover & win/lose diminta per provider dan dicocokin sama totalnya. Cuma baca data, nggak ngubah apa-apa di BO.
// Hasil disimpan per (member, tanggal, jenis, turnover, win/lose): selama angkanya sama nggak diminta ulang.
const PROV = new Map(), PROV_MAKS = 8, PROV_LINK_MAKS = 8, PROV_CTX = new Map();
const provKey = (pid, h) => [pid, h.tgl, h.tipe, h.to, h.wl].join('|');
async function provKonteks(link){
  const u = new URL(link, location.origin + '/');
  if(u.origin !== location.origin) throw new Error('link Turn Over bukan ke BO ini');
  if(PROV_CTX.has(u.href)) return PROV_CTX.get(u.href);
  const r = await fetch(u.href, {credentials:'include'}); cekRes(r);
  const doc = new DOMParser().parseFromString(await r.text(), 'text/html');
  const sc = [...doc.scripts].filter(x => !x.src).map(x => x.textContent).join('\n');
  const v = n => { const m = sc.match(new RegExp('\\b' + n + '\\s*=\\s*["\'`]([^"\'`]*)["\'`]')); return m ? m[1] : (u.searchParams.get(n) || u.searchParams.get(n.replace(/^_/, '')) || ''); };
  const sel = doc.querySelector('select[name="game_selection"]') || doc.querySelector('select[name="provider_option"]') || doc.querySelector('select[name="provider"]');
  const c = {u, v, baru: /new_v2/i.test(u.pathname) || /_player_agent_id/.test(sc), sel: sel ? sel.name : '',
    opts: sel ? [...sel.options].map(o => ({v:o.value, t:o.textContent.trim().replace(/\s+/g, ' ').toUpperCase()})).filter(o => o.v && o.t && !/^all\b/i.test(o.t)) : []};
  if(PROV_CTX.size > 200) PROV_CTX.clear();
  PROV_CTX.set(u.href, c);
  return c;
}
// ringkasan Turn Over 1 provider (prov kosong = semua provider) -> {wl, to}
async function provMinta(c, prov){
  const P = n => c.u.searchParams.get(n) || '';
  const body = new URLSearchParams({_token: csrf(), date: P('date'), date_end: P('date_end'), game: P('game'), value: '', currency: P('currency'), turnover: c.v('turnover') || '0',
    request_time: c.v('request_time'), provider: prov, rows: '', search_option: 'ticket_id', win_lose_status: '0', page: '1', sort_by: ''});
  const r = await fetch(c.u.pathname, {method:'POST', credentials:'include', headers:HDR_POST, body:body.toString()}); cekRes(r);
  const doc = new DOMParser().parseFromString(await r.text(), 'text/html');
  let H = null, V = null;
  for(const tr of doc.querySelectorAll('tr')){
    const x = selTeks(tr.querySelectorAll(':scope > th, :scope > td')); if(!x.length) continue;
    if(/game provider/i.test(x[0])){ H = x.map(t => t.toLowerCase()); continue; }
    if(H && x[0] !== '#'){ V = x; break; }
  }
  if(!H || !V) return null;
  const i = H.findIndex(t => /^total winlose/.test(t)), wl = angka(V[i >= 0 ? i : V.length - 1]), to = angka(V[H.findIndex(t => /total turnover/.test(t))]);
  return wl == null ? null : {wl, to: to || 0};
}
async function provBaris(h){
  const c = await provKonteks(h.url), names = c.opts.map(o => o.t);
  // BO yang formatnya beda (GIGA) cuma ngasih nama provider, sama kayak di WD Checker
  if(c.baru || c.sel !== 'game_selection' || !names.length || names.length > PROV_MAKS) return {names, rinci:null};
  if(names.length === 1) return {names, rinci:[{nama:names[0], wl:h.wl, to:h.to || 0}]};
  let hasil = {names, rinci:null};
  for(let coba = 0; coba < 2; coba++){
    const x = await Promise.all([provMinta(c, ''), ...c.opts.map(o => provMinta(c, o.v))]);
    if(x.some(y => !y)) return {names, rinci:null};
    const rinci = x.slice(1).map((y, i) => ({nama:names[i], wl:y.wl, to:y.to}));
    const sWL = rinci.reduce((t, y) => t + y.wl, 0), sTO = rinci.reduce((t, y) => t + y.to, 0);
    const pas = Math.abs(sWL - x[0].wl) <= 1 && Math.abs(sTO - x[0].to) <= 1, dekat = Math.abs(sTO - x[0].to) <= Math.max(1, Math.abs(x[0].to) * 0.05);
    hasil = {names, rinci: pas || dekat ? rinci : null, kira: !pas};   // kira = member masih main, angkanya jalan terus
    if(pas) break;
  }
  return hasil;
}
let provJalan = false;
async function cekProvider(){
  if(appStop || provJalan) return;
  provJalan = true;
  try{
    const pids = [...new Set(ROWS.filter(r => (r.nominal || 0) >= BATAS_BIRU).map(r => playerIdDari(r.key)).filter(Boolean))];
    for(const pid of pids){
      const d = WL.get(pid); if(!d || d.st !== 'ok') continue;
      const antre = (d.harian || []).filter(h => h.url).slice(0, PROV_LINK_MAKS).filter(h => { const p = PROV.get(provKey(pid, h)); return !p || (p.err && Date.now() - p.t > WL_TTL_MS); });
      for(const h of antre){
        if(appStop) return;
        let x; try{ x = await provBaris(h); }catch(e){ x = {err: e.message || 'error'}; }
        if(PROV.size > 600) PROV.clear();
        PROV.set(provKey(pid, h), Object.assign(x, {t: Date.now()}));
        uiRender();
        if(x.err && /sesi BO habis/.test(x.err)) return;
      }
    }
  } finally { provJalan = false; }
}
// Gabungan semua tanggal untuk 1 jenis taruhan -> {rinci:[{nama,wl,to}], kira} / {names} / {muat} / {}
function provJenis(pid, d, jenis){
  const L = (d.harian || []).filter(h => h.tipe === jenis), per = new Map(), names = new Set();
  let lengkap = L.length > 0, kira = false, muat = false;
  L.forEach(h => {
    const p = PROV.get(provKey(pid, h));
    if(!p){ lengkap = false; if(h.url && (d.harian || []).filter(y => y.url).indexOf(h) < PROV_LINK_MAKS) muat = true; return; }
    (p.names || []).forEach(n => names.add(n));
    if(!p.rinci){ lengkap = false; return; }
    if(p.kira) kira = true;
    p.rinci.forEach(y => { const o = per.get(y.nama) || {wl:0, to:0}; o.wl += y.wl; o.to += y.to; per.set(y.nama, o); });
  });
  return {muat, kira, names: [...names], rinci: lengkap && per.size ? [...per].map(([nama, o]) => ({nama, ...o})).sort((a, b) => b.to - a.to) : null};
}

// Baca detail tiket sport (isi popup Turn Over). Halamannya ngambil data lewat POST ke URL yang sama.
async function ambilSport(link){
  const u = new URL(link, location.href);
  const r1 = await fetch(u.href, {credentials:'include'});
  cekRes(r1);
  const page = new DOMParser().parseFromString(await r1.text(), 'text/html');
  const s = [...page.scripts].filter(x => !x.src).map(x => x.textContent).join('\n');
  const v = n => {
    const m = s.match(new RegExp('\\b' + n + '\\s*=\\s*["\'`]([^"\'`]*)["\'`]'));
    return m ? m[1] : (u.searchParams.get(n) || u.searchParams.get(n.replace(/^_/,'')) || '');
  };
  // v2.43.0: BO UG (/player_report/<id>) beda format sama GIGA (player_report_new_v2):
  //   variabel: var date = `...`, date_end, game, currency, turnover, request_time; form: game_selection, rows, search_option, win_lose_status, sort_by
  //   ID agent member (mis. D88ABAAMJF6) ada di judul popup (h5.card-title), bukan di _player_agent_id
  const ug = !/\b_filter_date_start\s*=/.test(s) && /\bvar\s+date\s*=/.test(s);
  const vUG = n => { const m = s.match(new RegExp('\\bvar\\s+' + n + '\\s*=\\s*["\'`]?([^"\'`;\\n]*)["\'`]?')); return m ? m[1].trim() : ''; };
  const pilihan = n => { const e = page.querySelector('select[name="' + n + '"]'); if(!e) return ''; const o = e.querySelector('option[selected]') || e.querySelector('option'); return o ? (o.getAttribute('value') || '') : ''; };
  const agentUG = () => { const h = [...page.querySelectorAll('h5.card-title, .card-title, h4, h5')].map(e => e.textContent.trim()).find(t => /^[A-Za-z0-9]{6,20}$/.test(t) && /[A-Za-z]/.test(t) && /\d/.test(t)); return h || ''; };
  const body = ug ? new URLSearchParams({
    _token: csrf(), date: vUG('date'), date_end: vUG('date_end'), game: vUG('game'), value: '',
    currency: vUG('currency'), turnover: vUG('turnover'), request_time: vUG('request_time'),
    provider: pilihan('game_selection'), rows: pilihan('rows'), search_option: pilihan('search_option'),
    win_lose_status: pilihan('win_lose_status'), page: ((page.querySelector('input[name="page_number"]') || {}).value) || '1', sort_by: pilihan('sort_by')
  }) : new URLSearchParams({
    _token: csrf(),
    filter_date_start: v('_filter_date_start'), filter_date_end: v('_filter_date_end'),
    player_agent_id: v('_player_agent_id'), category: v('_category'), provider: v('_provider'),
    ticket_value: '', currency: v('_currency'), turnover: v('_turnover'),
    player_game_id: v('_player_game_id'), market: v('_market'), _connection: v('_connection'),
    _page: '1', rows: '', search_option: 'ticket_id', win_lose_status: '0', sort_by: '',
    provider_option: '', order_by: 'created_at', order_dir: 'desc', server_search: ''
  });
  const r2 = await fetch(u.pathname, {method:'POST', credentials:'include', headers:HDR_POST, body:body.toString()});
  cekRes(r2);
  const doc = new DOMParser().parseFromString(await r2.text(), 'text/html');
  let hSum = null, hTik = null, sum = null;
  const list = [];
  doc.querySelectorAll('tr').forEach(tr => {
    const c = selTeks(tr.querySelectorAll('th,td'));
    if(!c.length) return;
    if(/game provider/i.test(c[0])) { hSum = c.map(x => x.toLowerCase()); return; }
    if(c[0] === '#' && /information/i.test(c[1] || '')) { hTik = c.map(x => x.toLowerCase()); return; }
    if(hSum && !sum && c[0] !== '#' && !/^\d+$/.test(c[0])) { sum = c; return; }   // baris ringkasan (UG: bisa muncul setelah header tiket)
    if(hTik && /^\d+$/.test(c[0])){
      const i = (re, def) => { const k = hTik.findIndex(t => re.test(t)); return k >= 0 ? k : def; };
      const info = c[i(/information/,1)] || '';
      list.push({
        jenis: info.replace(/\s*Ticket\s*:.*$/i,'').trim(),          // contoh: SPORT - SBO-SPORTS
        tiket: (info.match(/ticket\s*:\s*(\S+)/i) || [])[1] || '-',
        jam: (info.match(/\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}/) || [''])[0],
        stake: angka(c[i(/^stake/,3)]),
        status: (c[i(/^status/,6)] || '-').toUpperCase(),
        menang: angka(String(c[i(/member win/,7)] || '').split(' ')[0])
      });
    }
  });
  const iS = (re, def) => { if(!hSum) return def; const k = hSum.findIndex(t => re.test(t)); return k >= 0 ? k : def; };
  const status = {};
  list.forEach(x => { status[x.status] = (status[x.status] || 0) + 1; });
  return {
    agent: (ug ? agentUG() : v('_player_agent_id')) || v('_player_agent_id'),
    jenis: [...new Set(list.map(x => x.jenis).filter(Boolean))],
    tiket: sum ? angka(sum[iS(/total wager/,1)]) : list.length,
    to: sum ? angka(sum[iS(/total turnover/,2)]) : null,
    wl: sum ? angka(sum[iS(/^total winlose/, sum.length - 1)]) : null,
    status, list
  };
}

let wlJalan = false;
async function cekWL(){
  if(appStop) return;
  if(wlJalan) return;
  wlJalan = true;
  let berubah = false;
  try{
    // baris biru duluan, terus sisanya (buat cek sport semua member WD pending)
    const urut = ROWS.slice().sort((a,b) => (warnaBaris(b)==='rw-blue') - (warnaBaris(a)==='rw-blue'));
    const dicek = new Set();
    for(const r of urut){
      const pid = playerIdDari(r.key); if(!pid || dicek.has(pid)) continue;
      dicek.add(pid);
      const d = WL.get(pid);
      if(d && Date.now() - d.t < WL_TTL_MS) continue;
      if(!d) { WL.set(pid, {st:'load', t:0}); berubah = true; }
      try{
        const h = await ambilWL(pid);
        if(h.adaSport && !(d && d.adaSport)) log('info', `Sport: ${r.user} (${(h.sport && h.sport.agent) || pid})`, ((h.sport && h.sport.jenis) || []).join(', ') || 'SPORT');
        WL.set(pid, Object.assign({st:'ok', t:Date.now()}, h));
      }catch(e){
        WL.set(pid, {st:'err', pesan:e.message, t:Date.now()});
        if(/sesi BO habis/.test(e.message)) break;
      }
      berubah = true;
      await sleep(300);
    }
  } finally {
    wlJalan = false;
    if(berubah) renderPending();
    if(UI_BARU) cekProvider().catch(e => console.error('[WD Manager] provider', e));
  }
}

function htmlSport(sp){
  if(!sp) return '';
  if(sp.err) return `<div class="wl" style="color:#f87171" title="${esc(sp.err)}">↳ detail sport gagal dimuat</div>`;
  const st = Object.entries(sp.status).map(([k, n]) => n + ' ' + k).join(' · ') || '-';
  const tip = sp.list.map(x => `#${x.tiket}  ${x.jam}  stake ${formatRibuan(Math.round(x.stake || 0))}  ${x.status}  ${fmtWL(x.menang)}`).join('\n')
    + (sp.tiket && sp.list.length < sp.tiket ? `\n… cuma halaman 1 (${sp.list.length} dari ${sp.tiket} tiket)` : '');
  return `<div class="wl" title="${esc(tip)}" style="cursor:help">↳ ${sp.tiket ?? sp.list.length} tiket · ${esc(st)}</div>`;
}
function htmlWL(r){
  if(warnaBaris(r) !== 'rw-blue') return '';
  const d = WL.get(playerIdDari(r.key));
  if(!d || d.st === 'load') return '<div class="wl">cek win/lose…</div>';
  if(d.st === 'err') return `<div class="wl" style="color:#f87171" title="${esc(d.pesan)}">win/lose gagal dimuat</div>`;
  const w = n => `<b style="color:${n < 0 ? '#f87171' : '#4ade80'}">${fmtWL(n)}</b>`;
  const per = Object.entries(d.tipe || {}).map(([k, v]) =>
    `<div class="wl">${esc(k)} ${w(v)}</div>` + (/SPORT/.test(k) ? htmlSport(d.sport) : '')
  ).join('');
  return `<div title="Game Statement ${esc(rangeWL())} (WIB)">${per || '<div class="wl">belum ada taruhan</div>'}</div>`
       + `<div class="wl">TOTAL ${w(d.total)}</div>`
       + `<div class="wl" style="color:#a9a5d1">TO ${formatRibuan(Math.round(d.to)) || '0'}</div>`;
}

// Daftar member WD pending yang main sport -> format "Hi team di bantu cek risky level"
let RISK_LIST = [];
function daftarRisk(){
  const seen = new Set(), out = [];
  ROWS.forEach(r => {
    const pid = playerIdDari(r.key); if(!pid || seen.has(pid)) return;
    const d = WL.get(pid); if(!d || d.st !== 'ok' || !d.adaSport) return;
    seen.add(pid);
    const sp = d.sport || {};
    const id = sp.agent || pid;
    out.push({user: r.user, id, err: sp.err || '', teks: teksRisk(id, sp.jenis)});
  });
  return out;
}
function renderRisk(){
  if(appStop) return;
  const body = $('#w-risk-body'); if(!body) return;
  RISK_LIST = daftarRisk();
  const belum = [...new Set(ROWS.map(r => playerIdDari(r.key)).filter(Boolean))].filter(p => { const d = WL.get(p); return !d || d.st === 'load'; }).length;
  $('#w-risk-n').textContent = '(' + RISK_LIST.length + ')';
  $('#w-risk-info').textContent = belum ? `masih ngecek ${belum} member…` : 'Game Statement ' + rangeWL() + ' (WIB)';
  $('#w-risk-all').style.display = RISK_LIST.length > 1 ? '' : 'none';
  body.innerHTML = RISK_LIST.length ? RISK_LIST.map((x, i) => `<tr>
      <td style="vertical-align:top"><b>${esc(x.user)}</b><div class="hint" style="margin:2px 0 0">${esc(x.id)}</div></td>
      <td><pre class="risk">${esc(x.teks)}</pre>${x.err ? `<div class="hint" style="color:#f87171">jenis sport nggak kebaca: ${esc(x.err)}</div>` : ''}</td>
      <td style="vertical-align:top"><button class="btn sm ghost" data-copy="${i}">⧉ Copy</button></td></tr>`).join('')
    : `<tr><td colspan="3" class="empty">${belum ? 'Lagi ngecek Game Statement member…' : 'Nggak ada member WD pending yang main sport'}</td></tr>`;
}

// ===== CEK WB100% INVALID (v2.92.0) =====
// Dari script "CEK PROMO WB100% INVALID". Tiap member WD pending dicek:
//   member ambil WELCOME BONUS 100% + daftar pakai E-wallet / SEABANK / JENIUS / BTPN / JAGO / ALLO (bank pertama di Bank Listing)
//   + klaim WB mulai WB_MULAI -> cek sesi WB:
//     belumMain (saldo masih utuh / WB belum di-confirm) -> CANCEL PROMO WB100%   (nggak di-confirm)
//     wd / kebawa / aktif                                 -> INVALID WB100%       (nggak di-confirm, format CUT SALDO)
//     hangus / dicut / aman                               -> lolos, diproses kayak biasa
// Selama belum selesai dicek, WD ditahan dulu (nggak di-auto confirm).
const WB_BANK_TERLARANG = /SEA\s*BANK|JENIUS|BTPN|JAGO|ALLO\s*BANK|\bALLO\b/i;
const WB_RE = /^WELCOME\s*BONUS\s*100\s*%$/i;              // "WELCOME BONUS 100% SETIAP HARI" = promo biasa
const WB_IN_TEXT = /WELCOME\s*BONUS\s*100\s*%(?!\s*SETIAP)/i;
const WB_MULAI = '2026-12-05';                              // aturan berlaku untuk klaim WB mulai tanggal ini
const WB_SISA_HANGUS = 1000;                                // saldo sebelum redepo < ini = WB hangus (kalah) -> WD boleh
const WB_TTL_AMAN = 10 * 60 * 1000, WB_TTL_LANGGAR = 2 * 60 * 1000, WB_JEDA_GAGAL = 30 * 1000;
const WB_PARALEL = 4;
const WBC = new Map();   // pid -> {st:'load'|'ok'|'err', t, state, cut?, pesan?}

const wbTxt = el => (el ? el.textContent.replace(/\s+/g, ' ').trim() : '');
const wbNum = s => parseFloat(String(s || '').replace(/,/g, '')) || 0;
const wbYmd = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
const wbBesok = () => wbYmd(new Date(Date.now() + 864e5));
const wbDoc = html => new DOMParser().parseFromString(/<table/i.test(html) ? html : '<table>' + html + '</table>', 'text/html');
const wbBatal = t => /reject|cancel|fail/i.test(t.status);
const wbDetik = d => Date.parse(String(d).replace(' ', 'T')) / 1000;
async function wbPost(path, params){
  const body = new URLSearchParams({_token: csrf() || ((document.querySelector('input[name="_token"]') || {}).value || '')});
  params.forEach(([k, v]) => body.append(k, v));
  const ctl = new AbortController(), to = setTimeout(() => ctl.abort(), 25000);
  try{
    const res = await fetch(path, {method:'POST', credentials:'include', headers:HDR_POST, body, signal:ctl.signal});
    cekRes(res);
    return res.text();
  } finally { clearTimeout(to); }
}
function wbParsePromo(html){
  const out = [];
  wbDoc(html).querySelectorAll('tr').forEach(tr => {
    const td = tr.querySelectorAll('td'); if(td.length < 6) return;
    const name = wbTxt(td[2]); if(name) out.push({date: wbTxt(td[1]), name, status: wbTxt(td[4])});
  });
  return out.sort((a, b) => (a.date < b.date ? 1 : -1));
}
function wbParseBank(html){
  const accs = [];
  wbDoc(html).querySelectorAll('table').forEach(tb => {
    const head = wbTxt(tb.querySelector('thead th:nth-child(2)')) || wbTxt(tb.querySelector('th:nth-child(2)'));
    const type = /^bank/i.test(head) ? 'bank' : /ewallet|e-wallet/i.test(head) ? 'ewallet' : null;
    if(!type) return;
    tb.querySelectorAll('tbody tr').forEach(tr => {
      const c = tr.children; if(c.length < 6) return;
      const name = wbTxt(c[1].children[0] || c[1]);
      if(name) accs.push({type, name, created: wbTxt(c[4])});
    });
  });
  return accs.sort((a, b) => (a.created < b.created ? -1 : 1));   // paling awal = bank daftar
}
function wbParseTx(html){
  const out = [];
  wbDoc(html).querySelectorAll('tr').forEach(tr => {
    const c = tr.querySelectorAll('td'); if(c.length < 9) return;
    const date = wbTxt(c[1]); if(!/^\d{4}-\d{2}-\d{2}/.test(date)) return;
    out.push({date, tid: wbTxt(c[2]), type: wbTxt(c[3]), bank: wbTxt(c[4]), status: wbTxt(c[5]), remark: wbTxt(c[6]), debit: wbNum(wbTxt(c[7])), credit: wbNum(wbTxt(c[8]))});
  });
  return out.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
}
function wbParseStatement(html){
  const out = [];
  wbDoc(html).querySelectorAll('tr').forEach(tr => {
    const c = tr.querySelectorAll('td'); if(c.length < 8) return;
    out.push({source: wbTxt(c[2]), ticket: wbTxt(c[3]), before: wbNum(wbTxt(c[5])), after: wbNum(wbTxt(c[6]))});
  });
  return out;
}
function wbInfo(tx){
  const wbTx = tx.filter(t => /promotion/i.test(t.type) && WB_IN_TEXT.test(t.bank) && !wbBatal(t)).pop();
  if(!wbTx) return null;
  const T = wbTx.date, dekat = t => Math.abs(wbDetik(t.date) - wbDetik(T)) <= 120;
  const modal = tx.filter(t => /^deposit/i.test(t.type) && !wbBatal(t) && dekat(t)).reduce((a, t) => a + t.credit, 0);
  return {T, bonus: wbTx.credit, modal};
}
async function wbSaldo(code, user){
  const ah = await wbPost('/account_listing', [['user_name', user], ['rows', '10']]);
  let saldo = null;
  wbDoc(ah).querySelectorAll('table').forEach(tb => {
    if(saldo !== null) return;
    const ths = [...tb.querySelectorAll('thead th')].map(t => wbTxt(t));
    const iBal = ths.findIndex(t => /^balance$/i.test(t)), iId = ths.findIndex(t => /^agent\s*id$/i.test(t));
    if(iBal < 0 || iId < 0) return;
    tb.querySelectorAll('tbody tr').forEach(tr => { const c = tr.children; if(saldo === null && c[iId] && wbTxt(c[iId]) === code) saldo = wbNum(wbTxt(c[iBal])); });
  });
  if(saldo === null) throw new Error('saldo tidak ketemu');
  return saldo;
}
const wbTxHist = (code, dari) => wbPost('/getTransactionHistory/' + code, [['daterange', dari + ' - ' + wbBesok()], ['player_id', code]]).then(wbParseTx);
async function wbSesi(code, user, dari){
  const tx = await wbTxHist(code, dari);
  const w = wbInfo(tx);
  if(!w) return {state:'belumMain'};   // WB masih pending (deposit belum di-confirm)
  const after = tx.filter(t => t.date > w.T && !wbBatal(t) && !(/^deposit/i.test(t.type) && Math.abs(wbDetik(t.date) - wbDetik(w.T)) <= 120));
  if(after.some(t => /adjust/i.test(t.type) && /WB|WELCOME|PROMO|INVALID/i.test(t.remark))) return {state:'dicut'};
  const first = after.find(t => /^deposit/i.test(t.type) || /withdraw/i.test(t.type));
  if(!first){
    try{ const s = await wbSaldo(code, user); if(Math.abs(s - (w.modal + w.bonus)) < 1) return {state:'belumMain'}; }catch(e){}
    return {state:'aktif'};
  }
  if(/withdraw/i.test(first.type)) return {state:'wd'};
  const stl = wbParseStatement(await wbPost('/statement-log', [['date', dari], ['date_end', wbBesok()], ['row', '100'], ['agent_id', code], ['ticket_id[]', first.tid], ['page', '1']]));
  const dep = stl.find(x => x.ticket === first.tid && /deposit/i.test(x.source));
  if(!dep) return {state:'unknown'};
  return dep.before < WB_SISA_HANGUS ? {state:'hangus', sisa: dep.before} : {state:'kebawa', sisa: dep.before};
}
// Potongan: saldo sekarang + WD yang masih pending − modal (deposit waktu klaim WB)
async function wbHitungCut(code, user, dari){
  const [saldo, tx] = await Promise.all([wbSaldo(code, user), wbTxHist(code, dari)]);
  const pending = tx.filter(t => /withdraw/i.test(t.type) && !/confirm|success|approve|reject|cancel|fail/i.test(t.status)).reduce((a, t) => a + t.debit, 0);
  const w = wbInfo(tx), modal = w ? w.modal : 0, bonus = w ? w.bonus : 0;
  return {saldo, pending, modal, bonus, cut: saldo + pending - modal};
}
async function wbCekMember(code, user){
  const promos = wbParsePromo(await wbPost('/member_details/promotion', [['player_id', code]]));
  const wb = promos.find(p => WB_RE.test(p.name));
  if(!wb) return {state:'aman'};
  if(wb.date && wb.date.slice(0, 10) < WB_MULAI) return {state:'aman', why:'klaim WB sebelum aturan'};
  const accs = wbParseBank(await wbPost('/member_details/bank_listing', [['player_id', code]]));
  if(!accs.length) return {state:'unknown', why:'bank daftar nggak kebaca'};
  const bank = accs[0];
  if(!(bank.type === 'ewallet' || WB_BANK_TERLARANG.test(bank.name))) return {state:'aman'};
  const dari = (wb.date || wbYmd(new Date(Date.now() - 864e5))).slice(0, 10);
  const s = await wbSesi(code, user, dari);
  const hasil = Object.assign({bank: bank.name, wbDate: wb.date || ''}, s);
  if(['wd','kebawa','aktif'].includes(s.state)){
    try{ hasil.cut = await wbHitungCut(code, user, dari); }catch(e){ hasil.cutErr = e.message; }
  }
  return hasil;
}
const wbLanggar = st => st === 'wd' || st === 'kebawa' || st === 'aktif';
const WB_KET = {wd:'WD duluan setelah klaim WB', kebawa:'redepo, saldo WB kebawa', aktif:'WB masih jalan / udah main'};
const fmtRpWB = n => (n < 0 ? '-' : '') + (formatRibuan(Math.round(Math.abs(n))) || '0');
// Format CUT SALDO (sama dengan note script CEK PROMO WB100%)
function wbNote(user, d){
  if(!d || !d.cut) return '';
  return 'CUT SALDO\n\n' + user + '\n' + fmtRpWB(Math.max(0, d.cut.cut)) + '\nPELANGGARAN WB100%';
}
function wbRincian(d){
  if(!d || !d.cut) return d && d.cutErr ? 'saldo gagal dicek: ' + d.cutErr : '';
  const c = d.cut;
  return 'saldo ' + fmtRpWB(c.saldo) + (c.pending ? ' + WD pending ' + fmtRpWB(c.pending) : '') + ' − modal ' + fmtRpWB(c.modal) + ' = ' + fmtRpWB(c.cut) + ' (bonus WB ' + fmtRpWB(c.bonus) + ')';
}
// Status WB baris WD: null = cek WB OFF / nggak ada player id
function wbStatus(r){
  if(!cfg.cekWB) return null;
  const pid = playerIdDari(r.key); if(!pid) return null;
  return WBC.get(pid) || {st:'load'};
}
let wbJalan = false;
// v3.3.6: cek WB kelar -> WD yang lolos langsung diproses (dulu nganggur nunggu Search berikutnya, ± 5 detik). Aturannya tetap di rencana().
function wbLanjut(){
  if(appStop || !scriptActive) return;
  if(lagiRefresh && !isRunning){ setTimeout(wbLanjut, 150); return; }   // tabel lagi di-refresh manual -> tunggu sebentar
  prosesRT();
}
async function cekWB(){
  if(appStop || wbJalan || !cfg.cekWB) return;
  wbJalan = true;
  let berubah = false;
  try{
    const antri = [], dilihat = new Set();
    // WD yang paling mungkin di-auto confirm dulu
    ROWS.forEach(r => {
      const pid = playerIdDari(r.key); if(!pid || dilihat.has(pid)) return;
      dilihat.add(pid);
      const d = WBC.get(pid), umur = d ? Date.now() - d.t : Infinity;
      const ttl = !d ? 0 : d.st === 'err' ? WB_JEDA_GAGAL : d.st === 'ok' && wbLanggar(d.state) ? WB_TTL_LANGGAR : WB_TTL_AMAN;
      if(d && d.st !== 'load' && umur < ttl) return;
      if(!d){ WBC.set(pid, {st:'load', t:0}); berubah = true; }
      antri.push({pid, user: r.user});
    });
    if(berubah) renderPending();
    let habis = false;
    const kerja = async () => {
      while(antri.length && !appStop && !habis){
        const {pid, user} = antri.shift();
        const lama = WBC.get(pid);
        try{
          const h = await wbCekMember(pid, user);
          if(wbLanggar(h.state) && !(lama && lama.st === 'ok' && wbLanggar(lama.state)))
            log('err', `INVALID WB100%: ${user} — WD ditahan`, (WB_KET[h.state] || h.state) + (h.cut ? ' · cut ' + fmtRpWB(Math.max(0, h.cut.cut)) : ''));
          else if(h.state === 'belumMain' && !(lama && lama.state === 'belumMain'))
            log('info', `CANCEL PROMO WB100%: ${user} — WD ditahan`, 'saldo WB belum dimainkan');
          WBC.set(pid, Object.assign({st:'ok', t:Date.now()}, h));
        }catch(e){
          WBC.set(pid, {st:'err', pesan: e.name === 'AbortError' ? 'BO lambat (timeout)' : e.message, t:Date.now()});
          if(/sesi BO habis/.test(e.message)) habis = true;
        }
        berubah = true;
        renderPending();
      }
    };
    await Promise.all(Array.from({length: WB_PARALEL}, kerja));
  } finally {
    wbJalan = false;
    if(berubah){ renderPending(); renderWB(); wbLanjut(); }
  }
}
function badgeWB(r){
  const d = wbStatus(r); if(!d) return '';
  if(d.st === 'load') return '<span class="bd pm">cek WB…</span> ';
  if(d.st === 'err') return `<span class="bd pm" style="color:#f87171" title="${esc(d.pesan || '')}">cek WB gagal</span> `;
  if(wbLanggar(d.state)) return `<span class="bd wbx" title="${esc((WB_KET[d.state] || '') + ' · daftar pakai ' + (d.bank || '-') + '\n' + wbRincian(d))}">INVALID WB100%</span> `;
  if(d.state === 'belumMain') return `<span class="bd wbc" title="Daftar pakai ${esc(d.bank || '-')} · saldo WB belum dimainkan">CANCEL PROMO WB100%</span> `;
  if(d.state === 'unknown') return `<span class="bd pm" style="color:#fbbf24" title="${esc(d.why || '')}">cek WB manual</span> `;
  return '';
}
// Alasan WD ditahan karena WB (null = lolos)
function wbTahan(r){
  const d = wbStatus(r); if(!d) return null;
  if(d.st === 'load') return 'lagi cek WB100%…';
  if(d.st === 'err') return 'cek WB100% gagal (' + (d.pesan || 'error') + ')';
  if(wbLanggar(d.state)) return 'INVALID WB100% — CUT SALDO';
  if(d.state === 'belumMain') return 'CANCEL PROMO WB100%';
  if(d.state === 'unknown') return 'cek WB100% manual';
  return null;
}
let WB_LIST = [];
function renderWB(){
  if(appStop) return;
  const body = $('#w-wb-body'); if(!body) return;
  const seen = new Set();
  WB_LIST = [];
  ROWS.forEach(r => {
    const pid = playerIdDari(r.key); if(!pid || seen.has(pid)) return;
    const d = WBC.get(pid); if(!d || d.st !== 'ok' || !(wbLanggar(d.state) || d.state === 'belumMain')) return;
    seen.add(pid);
    const cancel = d.state === 'belumMain';
    WB_LIST.push({user: r.user, pid, d, cancel, nominal: r.nominal,
      teks: cancel ? 'CANCEL PROMO\n\n' + r.user + '\nWELCOME BONUS 100%' : (wbNote(r.user, d) || '')});
  });
  const belum = cfg.cekWB ? [...new Set(ROWS.map(r => playerIdDari(r.key)).filter(Boolean))].filter(p => { const d = WBC.get(p); return !d || d.st === 'load'; }).length : 0;
  $('#w-wb-n').textContent = '(' + WB_LIST.length + ')';
  $('#w-wb-info').textContent = !cfg.cekWB ? 'Cek WB100% OFF — semua WD diproses tanpa cek WB' : belum ? `masih ngecek ${belum} member…` : 'Aturan: klaim WB100% mulai ' + WB_MULAI + ', daftar pakai E-wallet / SEABANK / JENIUS / BTPN / JAGO / ALLO';
  $('#w-wb-all').style.display = WB_LIST.filter(x => x.teks).length > 1 ? '' : 'none';
  body.innerHTML = WB_LIST.length ? WB_LIST.map((x, i) => `<tr>
      <td style="vertical-align:top"><b>${esc(x.user)}</b><div class="hint" style="margin:2px 0 0">${esc(x.pid)} · ${esc(x.d.bank || '-')}</div><div style="margin-top:3px">${x.cancel ? '<span class="bd wbc">CANCEL PROMO</span>' : '<span class="bd wbx">INVALID WB100%</span>'}</div></td>
      <td>${x.teks ? `<pre class="risk">${esc(x.teks)}</pre>` : ''}<div class="hint" style="margin:2px 0 0">${x.cancel ? 'WB belum dimainkan · WD Rp ' + formatRibuan(x.nominal || 0) : esc((WB_KET[x.d.state] || '') + ' · ' + wbRincian(x.d)) + ' · WD Rp ' + formatRibuan(x.nominal || 0)}</div></td>
      <td style="vertical-align:top">${x.teks ? `<button class="btn sm ghost" data-wbcp="${i}">⧉ Copy</button>` : ''}<button class="btn sm ghost" data-wbre="${i}" style="margin-top:4px" title="Cek ulang WB member ini">↻ Cek</button></td></tr>`).join('')
    : `<tr><td colspan="3" class="empty">${!cfg.cekWB ? 'Cek WB100% OFF' : belum ? 'Lagi ngecek WB100% member…' : 'Nggak ada WD pending yang kena INVALID WB100%'}</td></tr>`;
}

// ===== STYLE =====
const css = document.createElement('style');
css.textContent = `
#wdm-root{position:fixed;inset:0;z-index:2147483000;display:grid;grid-template-columns:230px 1fr;background:#0b0a1a;color:#e9e7ff;font:13px/1.4 "Segoe UI",system-ui,sans-serif;text-align:left}
#wdm-root *{box-sizing:border-box;font-family:inherit}
#wdm-root.hide{display:none}
#wdm-root .side{background:#100e24;border-right:1px solid #24204a;padding:16px 12px;display:flex;flex-direction:column;gap:4px;overflow:auto}
#wdm-root .brand{display:flex;align-items:center;gap:10px;margin:0 4px 16px}
#wdm-root .logo{width:38px;height:38px;border-radius:10px;background:linear-gradient(135deg,#a78bfa,#6d28d9);display:grid;place-items:center;font-size:20px}
#wdm-root .brand b{font-size:15px;display:block}#wdm-root .brand small{color:#a9a5d1}
#wdm-root .ver{font-size:10px;background:#2a2457;color:#c4b5fd;border-radius:6px;padding:1px 6px;margin-left:4px}
#wdm-root .nav{display:flex;align-items:center;gap:12px;padding:10px 12px;border-radius:10px;cursor:pointer;color:#cfcbef;font-size:14px;user-select:none}
#wdm-root .nav:hover{background:#1a1738}
#wdm-root .nav.act{background:linear-gradient(90deg,#7c3aed,#6d28d9);color:#fff;box-shadow:0 0 18px rgba(124,58,237,.35)}
#wdm-root .nav i{font-style:normal;width:20px;text-align:center}
#wdm-root .cnt{margin-left:auto;background:#ef4444;color:#fff;border-radius:999px;font-size:11px;padding:1px 8px;font-weight:700}
#wdm-root .foot{margin-top:auto;border:1px solid #2a2650;border-radius:12px;padding:12px;font-size:12px;color:#bcb8e0;line-height:1.7}
#wdm-root .foot b{color:#4ade80}#wdm-root .foot b.off{color:#f87171}
#wdm-root .main{overflow:auto;padding:16px 20px 24px}
#wdm-root .top{display:flex;align-items:center;gap:10px;margin-bottom:14px;flex-wrap:wrap}
#wdm-root .top h1{margin:0;font-size:22px;color:#fff}#wdm-root .top p{margin:2px 0 0;color:#a9a5d1}
#wdm-root .grow{flex:1}
#wdm-root .pill{border-radius:999px;padding:6px 14px;border:1px solid #2a2650;background:#14122c;color:#e9e7ff;font-weight:600;display:flex;align-items:center;gap:8px;font-size:13px}
#wdm-root button.pill{cursor:pointer}
#wdm-root .pill.run{border-color:#16a34a;color:#4ade80;background:#0f2a1a}
#wdm-root .pill.upd-new{border-color:#f59e0b;color:#fbbf24;background:#2a1f0a;animation:wdmp 1.2s infinite}
#wdm-root .pill.stop{border-color:#7f1d1d;color:#fca5a5;background:#2a0f14}
#wdm-root .dot{width:9px;height:9px;border-radius:50%;background:currentColor;display:inline-block}
#wdm-root .pill.run .dot{animation:wdmp 1.2s infinite}
@keyframes wdmp{50%{opacity:.3}}
#wdm-root .ib{width:34px;height:34px;border-radius:10px;border:1px solid #2a2650;background:#14122c;color:#e9e7ff;cursor:pointer;font-size:16px;line-height:1}
#wdm-root .ib:hover{background:#1f1b40}
#wdm-root .cards{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:12px;margin-bottom:12px}
#wdm-root .card{border-radius:14px;padding:14px;border:1.5px solid;display:flex;gap:12px;align-items:center;min-height:88px}
#wdm-root .card .ic{font-size:22px;width:44px;height:44px;border-radius:50%;display:grid;place-items:center;border:2px solid currentColor;flex-shrink:0}
#wdm-root .card .tx{flex:1;min-width:0}
#wdm-root .card .t{font-weight:700;color:#fff}#wdm-root .card .v{font-size:24px;font-weight:800;line-height:1.15}#wdm-root .card .s{font-size:12px;color:#ddd}
#wdm-root .c-g{border-color:#22c55e;background:linear-gradient(135deg,#0f2a1a,#0b160f);color:#4ade80}
#wdm-root .c-r{border-color:#ef4444;background:linear-gradient(135deg,#2a0f14,#160a0c);color:#f87171}
#wdm-root .c-a{border-color:#f59e0b;background:linear-gradient(135deg,#2a1f0a,#16110a);color:#fbbf24}
#wdm-root .c-b{border-color:#22d3ee;background:linear-gradient(135deg,#0a2230,#0a131c);color:#67e8f9}
#wdm-root .sw{position:relative;width:46px;height:26px;flex-shrink:0;cursor:pointer;align-self:flex-start}
#wdm-root .sw input{opacity:0;width:0;height:0;position:absolute}
#wdm-root .sw span{position:absolute;inset:0;border-radius:999px;background:#3a3660;transition:.2s}
#wdm-root .sw span:before{content:"";position:absolute;width:20px;height:20px;left:3px;top:3px;border-radius:50%;background:#fff;transition:.2s}
#wdm-root .sw input:checked+span{background:#22c55e}
#wdm-root .sw input:checked+span:before{transform:translateX(20px)}
#wdm-root .tabs{display:flex;gap:6px;background:#100e24;border:1px solid #24204a;border-radius:12px;padding:6px;margin-bottom:12px;flex-wrap:wrap}
#wdm-root .tab{padding:8px 16px;border-radius:9px;cursor:pointer;color:#cfcbef;border:1px solid #2a2650;background:#14122c}
#wdm-root .tab.act{background:#7c3aed;border-color:#7c3aed;color:#fff}
#wdm-root .grid2{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:12px;margin-bottom:12px}
#wdm-root .pnl{border-radius:14px;border:1.5px solid #2a2650;background:#121029;padding:14px}
#wdm-root .pnl.g{border-color:#22c55e;box-shadow:0 0 16px rgba(34,197,94,.15)}
#wdm-root .pnl.r{border-color:#ef4444;box-shadow:0 0 16px rgba(239,68,68,.15)}
#wdm-root .pnl.a{border-color:#f59e0b;box-shadow:0 0 16px rgba(245,158,11,.15)}
#wdm-root .grid3{grid-template-columns:minmax(0,1fr) minmax(0,1fr) minmax(0,.7fr)}
#wdm-root .gw .gwb{margin-left:auto;padding:1px 7px;border-radius:6px;border:1px solid #f59e0b;background:transparent;color:#fbbf24;font-size:11px;cursor:pointer;line-height:18px}
#wdm-root .gw .gwb:hover{background:#f59e0b;color:#16110a}
#wdm-root .gwbox.bi .gw input{accent-color:#f59e0b}
#wdm-root .ph{display:flex;align-items:center;gap:10px;margin-bottom:10px;padding-bottom:10px;border-bottom:1px solid #24204a;flex-wrap:wrap}
#wdm-root .ph h3{margin:0;font-size:16px;color:#fff}#wdm-root .ph small{color:#a9a5d1}
#wdm-root .tag{margin-left:auto;font-size:11px;border-radius:8px;padding:4px 8px;border:1px solid;white-space:nowrap}
#wdm-root .tag.g{color:#4ade80;border-color:#22c55e}#wdm-root .tag.r{color:#f87171;border-color:#ef4444}#wdm-root .tag.a{color:#fbbf24;border-color:#f59e0b}
#wdm-root .cols{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:14px}
#wdm-root .lbl{font-weight:600;margin-bottom:6px;color:#fff}
#wdm-root .hint{font-size:11px;color:#9a96c0;margin-top:6px}
#wdm-root .gwbox{max-height:162px;overflow-y:auto;padding-right:4px}
#wdm-root .gwbox::-webkit-scrollbar{width:6px}#wdm-root .gwbox::-webkit-scrollbar-thumb{background:#3a3660;border-radius:6px}
#wdm-root #w-wm-gw .gw{margin:0;gap:6px;font-size:12px}
#wdm-root .wm-tb td.n{text-align:right}
#wdm-root .wm-tb tr.mati td{opacity:.5}
#wdm-root .wm-tb tr.merah td{background:rgba(248,113,113,.10)}
#wdm-root .wm-tb tr.pil td{background:rgba(99,102,241,.14)}
#wdm-root .wm-sheet{overflow:auto;max-height:60vh;background:#fff;border:1px solid #c0c0c0;border-radius:4px}
#wdm-root .wm-sheet table{border-collapse:collapse;width:max-content;min-width:100%;font:12px Arial,Helvetica,sans-serif;color:#202124;background:#fff}
#wdm-root .wm-sheet th,#wdm-root .wm-sheet td{border:1px solid #e2e3e3;padding:2px 6px;height:21px;white-space:nowrap;text-align:left;background:#fff;color:#202124;font-weight:400}
#wdm-root .wm-sheet thead th{position:sticky;background:#f8f9fa;color:#5f6368;z-index:1}
#wdm-root .wm-sheet thead tr.hr th{top:0;text-align:center;font-size:11px;height:19px}
#wdm-root .wm-sheet thead tr.hj th{top:20px;font-weight:700;color:#202124;background:#e8f0fe}
#wdm-root .wm-sheet .rn{background:#f8f9fa;color:#5f6368;text-align:center;width:30px;min-width:30px}
#wdm-root .wm-sheet td.n{text-align:right}
#wdm-root .wm-sheet .lh{background:#f1f8e9}
#wdm-root .wm-sheet thead .lh{background:#dcedc8;color:#33691e}
#wdm-root .wm-sheet .ket{background:#fafafa;font-size:11px}
#wdm-root .wm-sheet tr.mati td:not(.rn):not(.ket){color:#9aa0a6;background:#fbfbfb}
#wdm-root .wm-sheet tr.pil td{background:#e8f0fe}
#wdm-root .wm-sheet tr.merah td:not(.rn){background:#fce8e6}
#wdm-root .wm-sheet table{min-width:0}
#wdm-root .wm-sheet td.kosong{text-align:center;color:#80868b;padding:14px}
#wdm-root .wm-sheet .wcp{border:1px solid #dadce0;background:#fff;border-radius:4px;cursor:pointer;padding:0 5px;color:#1a73e8}
#wdm-root .gw{display:flex;align-items:center;gap:10px;height:28px;margin-bottom:4px;padding:0 10px;border:1px solid #2a2650;border-radius:7px;background:#0f0d22;cursor:pointer;user-select:none}
#wdm-root .gw input{accent-color:#8b5cf6;width:15px;height:15px;cursor:pointer}
#wdm-root .gwbox.rj .gw input{accent-color:#ef4444}
#wdm-root .empty{color:#7d79a8;font-style:italic;padding:8px;text-align:center}
#wdm-root .inp{display:flex;border:1px solid #4c3fa0;border-radius:8px;overflow:hidden;margin-bottom:10px;background:#0f0d22}
#wdm-root .inp span{padding:7px 10px;background:#1c1840;color:#c4b5fd}
#wdm-root .inp input{flex:1;min-width:0;border:0;background:transparent;color:#fff;padding:7px 10px;font-size:14px;outline:none}
#wdm-root select,#wdm-root input.txt{width:100%;background:#0f0d22;color:#fff;border:1px solid #4c3fa0;border-radius:8px;padding:7px 8px;font-size:12px;outline:none}
#wdm-root .info{display:flex;gap:8px;border:1px solid #2a2650;border-radius:8px;padding:8px;margin-top:8px;font-size:12px;color:#cfcbef}
#wdm-root .btn{width:100%;margin-top:10px;padding:9px;border-radius:9px;border:0;background:linear-gradient(90deg,#7c3aed,#6d28d9);color:#fff;font-weight:700;cursor:pointer;font-size:13px}
#wdm-root .btn:hover{filter:brightness(1.1)}
#wdm-root .btn:disabled{opacity:.4;cursor:not-allowed;filter:none}
#wdm-root .btn.sm{width:auto;margin:0;padding:7px 14px}
#wdm-root .btn.ghost{background:#14122c;border:1px solid #2a2650;color:#e9e7ff;font-weight:600}
#wdm-root .btn.green{background:linear-gradient(90deg,#16a34a,#15803d)}
#wdm-root .btn.red{background:linear-gradient(90deg,#dc2626,#b91c1c)}
#wdm-root .ok-msg{color:#4ade80;font-size:12px;text-align:center;margin-top:6px;visibility:hidden}
#wdm-root table{width:100%;border-collapse:collapse}
#wdm-root th{text-align:left;font-weight:600;color:#fff;padding:7px 6px;border-bottom:1px solid #2a2650;white-space:nowrap}
#wdm-root td{padding:7px 6px;border-bottom:1px solid #1d1a3a;vertical-align:middle;color:#e9e7ff}
#wdm-root #w-pend-body tr{cursor:pointer}
#wdm-root tr.rw-blue td{background:rgba(59,130,246,.20)}
#wdm-root tr.rw-blue td:first-child{box-shadow:inset 4px 0 #3b82f6}
#wdm-root tr.rw-red td{background:rgba(239,68,68,.24)}
#wdm-root tr.rw-red td:first-child{box-shadow:inset 4px 0 #ef4444}
#wdm-root tr.rw-gray td{background:rgba(148,163,184,.14)}
#wdm-root tr.rw-gray td:first-child{box-shadow:inset 4px 0 #94a3b8}
#wdm-root tr.rw-yellow td{background:rgba(245,158,11,.13)}
#wdm-root tr.rw-yellow td:first-child{box-shadow:inset 4px 0 #f59e0b}
#wdm-root tr.sel td{background-image:linear-gradient(rgba(167,139,250,.22),rgba(167,139,250,.22))}
#wdm-root tr:hover td{filter:brightness(1.15)}
#wdm-root td.nom{text-align:right;font-weight:700;font-size:14px;color:#fff;white-space:nowrap;font-variant-numeric:tabular-nums}
#wdm-root tr.rw-blue td.nom{color:#93c5fd}#wdm-root tr.rw-red td.nom{color:#fecaca}#wdm-root tr.rw-yellow td.nom{color:#fde68a}
#wdm-root td.nom .wl{font-size:11px;font-weight:600;color:#cfcbef;margin-top:2px}
#wdm-root i.bosw{display:inline-block;width:10px;height:10px;border-radius:3px;margin-right:5px;vertical-align:middle}
#wdm-root input.pick{width:16px;height:16px;accent-color:#8b5cf6;cursor:pointer;vertical-align:middle}
#wdm-root .selbar{display:flex;align-items:center;gap:8px;flex-wrap:wrap;border:1px solid #2a2650;border-radius:10px;padding:10px;margin-bottom:10px;background:#0f0d22}
#wdm-root .selbar select{width:auto;max-width:340px;flex:1;min-width:180px}
#wdm-root .legend{display:flex;gap:14px;flex-wrap:wrap;font-size:12px;color:#cfcbef;margin-bottom:10px}
#wdm-root .legend span{display:flex;align-items:center;gap:6px}
#wdm-root .legend i{width:14px;height:14px;border-radius:4px;display:inline-block}
#wdm-root a.ulink{color:#a78bfa;text-decoration:none;font-weight:600;cursor:pointer}
#wdm-root a.ulink:hover{text-decoration:underline;color:#c4b5fd}
#wdm-root .bd{display:inline-block;font-size:11px;border-radius:6px;padding:2px 7px;font-weight:600;white-space:nowrap}
#wdm-root .bd.pend{background:#3a2a06;color:#fbbf24;border:1px solid #a16207}
#wdm-root .bd.dbl{background:#3b0d12;color:#fca5a5;border:1px solid #ef4444}
#wdm-root .bd.pc{color:#4ade80;border:1px solid #166534}
#wdm-root .bd.pr{color:#f87171;border:1px solid #991b1b}
#wdm-root .bd.pm{color:#a9a5d1;border:1px solid #3a3660}
#wdm-root .bd.wbx{background:#7f1d1d;color:#fecaca;border:1px solid #ef4444;font-weight:800}
#wdm-root .bd.wbc{background:#7c2d12;color:#fed7aa;border:1px solid #fb923c;font-weight:800}
#wdm-root .bd.qh{background:#2a1f0a;color:#fde047;border:1px solid #ca8a04;font-weight:800;letter-spacing:.3px}
#wdm-root .bd.sp{background:#0a2230;color:#67e8f9;border:1px solid #0891b2}
#wdm-root .bd.nm{background:#3a0a2a;color:#f9a8d4;border:1px solid #db2777;font-weight:800}
#wdm-root pre.risk{margin:0;white-space:pre-wrap;word-break:break-word;font:12px/1.5 Consolas,"Courier New",monospace;color:#fff;background:#0f0d22;border:1px solid #2a2650;border-radius:8px;padding:8px 10px}
#wdm-root .pg{display:flex;align-items:center;gap:6px;margin-top:10px;flex-wrap:wrap}
#wdm-root .pg button{min-width:30px;height:30px;border-radius:7px;border:1px solid #2a2650;background:#14122c;color:#e9e7ff;cursor:pointer}
#wdm-root .pg button.act{background:#7c3aed;border-color:#7c3aed}
#wdm-root .pg select{width:auto}
#wdm-root .lg{display:flex;gap:10px;padding:7px 4px;border-bottom:1px solid #1d1a3a;align-items:flex-start}
#wdm-root .lg .tm{color:#a9a5d1;width:62px;flex-shrink:0}
#wdm-root .lg .ico{width:20px;text-align:center;flex-shrink:0;font-weight:800}
#wdm-root .lg .ok{color:#4ade80}#wdm-root .lg .rej{color:#f87171}#wdm-root .lg .err{color:#f87171}#wdm-root .lg .scan{color:#67e8f9}#wdm-root .lg .info{color:#a78bfa}
#wdm-root .lg .sub{color:#a9a5d1;font-size:12px}
#wdm-root .logbox{max-height:340px;overflow:auto}
#wdm-root .view{display:none}#wdm-root .view.act{display:block}
#wdm-root .rlist div{padding:8px 10px;border:1px solid #2a2650;border-radius:8px;margin-bottom:6px;cursor:pointer}
#wdm-root .rlist div:hover{background:#1a1738}
#wdm-root .rlist div.act{border-color:#ef4444;background:#2a0f14}
#wdm-root .row{display:flex;align-items:center;gap:10px;margin-bottom:10px}
#wdm-root .row label{width:220px;color:#cfcbef}
#wdm-root .busy{opacity:.6;pointer-events:none}
/* ===== ACCOUNT MANAGEMENT ===== */
#wdm-root .pnl.am{border-color:#6d28d9;box-shadow:0 0 22px rgba(124,58,237,.25)}
#wdm-root .am-search{display:flex;gap:10px;margin-bottom:8px}
#wdm-root .am-lab{width:150px;flex-shrink:0;display:flex;align-items:center;justify-content:center;border-radius:10px;font-weight:700;font-size:14px;color:#fff;background:linear-gradient(90deg,#7c3aed,#6d28d9);box-shadow:0 0 14px rgba(124,58,237,.3)}
#wdm-root .am-search .box{flex:1;display:flex;align-items:center;gap:8px;border:1px solid #6d5bd0;border-radius:10px;background:#0f0d22;padding:0 12px}
#wdm-root .am-search input{flex:1;min-width:0;border:0;background:transparent;color:#fff;font-size:14px;padding:11px 0;outline:none}
#wdm-root .am-search .btn{width:auto;margin:0;padding:0 28px;font-size:14px}
#wdm-root .am-st{min-height:18px;font-size:12px;color:#a5d6a7;margin-bottom:6px}
#wdm-root .am-empty{text-align:center;padding:28px 10px;color:#a9a5d1}
#wdm-root .am-empty .big{font-size:46px;margin-bottom:6px}
#wdm-root .am-empty b{display:block;color:#fff;font-size:17px;margin-bottom:4px}
#wdm-root .am-box{border:1px solid #3b2f86;border-radius:12px;overflow:hidden;margin-top:12px}
#wdm-root .am-box th{background:#1a1640;padding:10px}
#wdm-root .am-box td{padding:9px 10px}
#wdm-root .am-cap{display:flex;align-items:center;gap:8px;margin-top:14px;font-weight:600;color:#fff}
#wdm-root #am-users tr{cursor:pointer}
#wdm-root #am-users tr.on td{background:rgba(124,58,237,.22)}
#wdm-root .cp{border:0;background:none;color:#a78bfa;cursor:pointer;font-size:14px;padding:0 4px}
#wdm-root .cp:hover{color:#c4b5fd}
#wdm-root .am-head{display:flex;align-items:center;gap:12px;flex-wrap:wrap;border:1px solid #2a2650;border-radius:12px;padding:12px;background:#0f0d22}
#wdm-root .am-head .nm{font-size:17px;font-weight:800;color:#fff;display:flex;align-items:center;flex-wrap:wrap;gap:4px}
#wdm-root .am-bal{display:inline-flex;align-items:center;gap:6px;margin-left:8px;padding:3px 12px;border-radius:999px;border:1px solid #a16207;background:#2a1f0a;color:#fbbf24;font-size:13px;font-weight:600;cursor:pointer;white-space:nowrap}
#wdm-root .am-bal:hover{filter:brightness(1.15)}
#wdm-root .am-bal b{color:#fff;font-size:15px;font-variant-numeric:tabular-nums}
#wdm-root .am-bal small{color:#cfcbef;font-weight:500;font-size:11px}
#wdm-root .am-bal.pos{border-color:#16a34a;background:#0f2a1a;color:#4ade80}
#wdm-root .am-bal.err{border-color:#991b1b;background:#2a0f14;color:#f87171}
#wdm-root .am-akun{display:inline-flex;align-items:center;gap:4px;margin-left:6px;cursor:pointer}
#wdm-root .am-akun .bd{font-size:12px;padding:3px 9px}
#wdm-root .bd.on{color:#4ade80;border:1px solid #166534}
#wdm-root .bd.off{color:#f87171;border:1px solid #991b1b}
#wdm-root .bd.lock{background:#3b0d12;color:#fca5a5;border:1px solid #ef4444}
#wdm-root .am-act{display:flex;gap:4px;flex-wrap:wrap}
#wdm-root .am-act button{padding:4px 9px;border-radius:6px;border:1px solid #2a2650;background:#14122c;color:#e9e7ff;cursor:pointer;font-size:11px;font-weight:600;white-space:nowrap}
#wdm-root .am-act button:hover{background:#1f1b40}
#wdm-root .am-form{border:1px solid #2a2650;border-radius:12px;padding:12px;margin-top:12px;background:#0f0d22}
#wdm-root .am-modes{display:flex;gap:6px;margin-bottom:10px}
#wdm-root .am-modes button{flex:1;padding:8px;border:1px solid #2a2650;border-radius:8px;background:#14122c;color:#cfcbef;cursor:pointer;font-weight:700}
#wdm-root .am-modes button.act{background:#7c3aed;border-color:#7c3aed;color:#fff}
#wdm-root .am-sec{display:none;gap:8px;align-items:flex-end;flex-wrap:wrap}
#wdm-root .am-sec.act{display:flex}
#wdm-root .am-f{display:flex;flex-direction:column;flex:1 1 150px;min-width:0}
#wdm-root .am-f.wide{flex:2 1 260px}
#wdm-root .am-f label{font-size:11px;color:#9a96c0;margin-bottom:3px}
#wdm-root .am-f select,#wdm-root .am-f input{height:36px;width:100%;background:#0b0a1a;color:#fff;border:1px solid #4c3fa0;border-radius:8px;padding:0 8px;font-size:13px;outline:none}
#wdm-root .am-up{text-transform:uppercase}
#wdm-root .am-prov{flex:1 1 100%}
#wdm-root .am-pgrp{margin-bottom:8px}
#wdm-root .am-pgrp-h{font-size:11px;color:#9a96c0;margin-bottom:4px;font-weight:700}
#wdm-root .am-chips{display:flex;flex-wrap:wrap;gap:6px}
#wdm-root .am-chips button{height:32px;padding:0 14px;border:1px solid #4c3fa0;border-radius:8px;background:#0b0a1a;color:#cfcbef;cursor:pointer;font-size:12px;font-weight:700}
#wdm-root .am-chips button:hover{background:#1f1b40}
#wdm-root .am-chips button.act{background:#7c3aed;border-color:#7c3aed;color:#fff;box-shadow:0 0 10px rgba(124,58,237,.45)}
#wdm-root .cs-bar{display:flex;gap:6px;flex-wrap:wrap;margin-top:10px}
#wdm-root .cs-bar button{flex:1 1 0;min-width:120px;padding:9px 8px;border:0;border-radius:8px;color:#fff;font-weight:700;cursor:pointer;white-space:nowrap;font-size:12px}
#wdm-root .cs-bar button:hover{filter:brightness(1.1)}
#wdm-root .cs-bar button.dim{opacity:.45}
#wdm-root .cs-sub{display:flex;gap:8px;align-items:center;margin-top:8px;border:1px solid #2a2650;border-radius:10px;padding:10px;background:#0f0d22}
#wdm-root .cs-sub > input{flex:1;height:36px;background:#0b0a1a;color:#fff;border:1px solid #4c3fa0;border-radius:8px;padding:0 10px;font-size:13px;outline:none}
#wdm-root .am-act button.del{border-color:#991b1b;color:#fca5a5}
#wdm-root .am-go{height:36px}
/* ===== ADJUST DEPOSIT ===== */
#wdm-root .adj-sec{display:none}#wdm-root .adj-sec.act{display:block}
#wdm-root textarea.adj-ta{width:100%;min-height:110px;background:#0b0a1a;color:#fff;border:1px solid #4c3fa0;border-radius:8px;padding:8px 10px;font:12px/1.5 Consolas,"Courier New",monospace;outline:none;resize:vertical}
#wdm-root .adj-row{display:flex;gap:8px;align-items:flex-end;flex-wrap:wrap;margin-top:8px}
#wdm-root .adj-row .am-f input{height:36px;width:100%;background:#0b0a1a;color:#fff;border:1px solid #4c3fa0;border-radius:8px;padding:0 8px;font-size:13px;outline:none}
#wdm-root td.ref{font:11px Consolas,"Courier New",monospace;color:#cfcbef;word-break:break-all}
#wdm-root input.adj-in{width:100%;min-width:110px;height:30px;background:#0b0a1a;color:#fff;border:1px solid #3a3660;border-radius:6px;padding:0 7px;font-size:12px;outline:none}
#wdm-root input.adj-in:focus{border-color:#8b5cf6}
#wdm-root input.adj-in.num{text-align:right;font-weight:700;min-width:90px}
#wdm-root input.adj-in.ref{font:11px Consolas,"Courier New",monospace;min-width:250px}
#wdm-root input.adj-in.kosong{border-color:#ef4444;background:#2a0f14}
#wdm-root input.adj-in.opsi{border-style:dashed}
#wdm-root input.adj-in:disabled{opacity:.7;border-color:transparent;background:transparent}
#wdm-root .bd.ok2{color:#4ade80;border:1px solid #166534}
#wdm-root .bd.warn{color:#fbbf24;border:1px solid #a16207}
#wdm-root .bd.run{color:#67e8f9;border:1px solid #0891b2}
#wdm-root td.rek{white-space:nowrap;font-variant-numeric:tabular-nums}
#wdm-root td.rek b{color:#fff;letter-spacing:.3px}
#wdm-root td.saldo{font-variant-numeric:tabular-nums;font-weight:700;color:#fbbf24;white-space:nowrap}
/* ===== SETTLEMENT ===== */
#wdm-root .st-grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px;margin-top:6px}
#wdm-root .st-c{border:1px solid #2a2650;border-radius:12px;background:#0f0d22;padding:12px}
#wdm-root .st-c.tot{border-color:#a16207;background:#1f1708}
#wdm-root .st-c h4{margin:0 0 2px;font-size:14px;color:#fff}
#wdm-root .st-c small{color:#9a96c0;font-size:11px}
#wdm-root .st-c .ln{display:flex;justify-content:space-between;gap:8px;margin-top:8px;font-size:12px;color:#a9a5d1}
#wdm-root .st-c .ln b{color:#fff;font-size:15px;font-variant-numeric:tabular-nums}
#wdm-root .st-c.tot .ln b{color:#fbbf24}
#wdm-root .st-c .ln.kc b{font-size:12px;color:#cfcbef;font-weight:600}
#wdm-root .sb-wrap{display:grid;grid-template-columns:1.4fr 1fr 1fr 1fr 1fr;gap:10px}
#wdm-root .st-c .ln .sb-cp{width:26px;height:26px;font-size:13px;flex:none}
@media (max-width:1200px){#wdm-root .sb-wrap{grid-template-columns:repeat(2,minmax(0,1fr))}}
#wdm-root .sl-tb td,#wdm-root .sl-tb th{padding:7px 10px;font-size:12px;border-bottom:1px solid #221e45;text-align:left}
#wdm-root .sl-tb td.n{text-align:right;font-variant-numeric:tabular-nums;color:#fff;font-weight:700;white-space:nowrap}
#wdm-root .sl-tb td.m{font-family:Consolas,monospace;color:#cfcbef;white-space:nowrap}
#wdm-root .sl-tb .k{font-size:11px;font-weight:700;white-space:nowrap}
#wdm-root .sl-ok{margin-top:12px;padding:14px;border:1px solid #166534;border-radius:12px;background:#052e16;color:#4ade80;font-weight:700}
#wdm-root .st-bar{display:flex;align-items:center;gap:10px;margin-top:12px;flex-wrap:wrap}
@media (max-width:1200px){#wdm-root .st-grid{grid-template-columns:repeat(2,minmax(0,1fr))}}
#wdm-fab{position:fixed;left:16px;bottom:16px;z-index:2147483000;display:none;align-items:center;gap:8px;padding:10px 16px;border-radius:999px;border:1px solid #6d28d9;background:#1a1640;color:#fff;font:600 13px "Segoe UI",sans-serif;cursor:pointer;box-shadow:0 4px 16px rgba(0,0,0,.4)}
#wdm-fab .dot{width:9px;height:9px;border-radius:50%;background:#888;display:inline-block}
#wdm-fab .dot.on{background:#22c55e}
#wdm-toast{position:fixed;right:20px;bottom:20px;z-index:2147483001;background:#1a1640;color:#fff;border:1px solid #6d28d9;border-radius:10px;padding:10px 14px;font:13px "Segoe UI",sans-serif;display:none}
@media (max-width:1200px){#wdm-root .cards{grid-template-columns:repeat(2,minmax(0,1fr))}#wdm-root .grid2{grid-template-columns:minmax(0,1fr)}}
@media (min-width:1201px) and (max-width:1500px){#wdm-root .grid2.grid3{grid-template-columns:minmax(0,1fr) minmax(0,1fr)}#wdm-root .grid3 .pnl.a{grid-column:1 / -1}}
@media (max-width:760px){#wdm-root{grid-template-columns:1fr}#wdm-root .side{display:none}#wdm-root .cols{grid-template-columns:1fr}#wdm-root .am-lab{width:110px}}
`;
if(UI_BARU) css.textContent = uiCss(css.textContent);
document.head.appendChild(css);

// ===== HTML =====
const root=document.createElement('div');
root.id='wdm-root';
root.innerHTML=`
<aside class="side">
  <div class="brand"><div class="logo">◈</div><div><b>WD Auto Manager <span class="ver">v${VERSI}</span></b><small>Backoffice Automation</small></div></div>
  <div class="nav act" data-v="dashboard"><i>⌂</i>Dashboard</div>
  <div class="nav" data-v="pending"><i>▤</i>WD Pending<span class="cnt" id="w-nav-cnt">0</span></div>
  <div class="nav" data-v="wdmanual"><i>✋</i>WD Manual<span class="cnt" id="w-nav-wm">0</span></div>
  <div class="nav" data-v="account"><i>👥</i>Account Management</div>
  <div class="nav" data-v="adjust"><i>💸</i>Adjust Dep / WD</div>
  <div class="nav" data-v="settle"><i>🧾</i>Settlement Qrishoki</div>
  <div class="nav" data-v="selisih"><i>⚖</i>Selisih</div>
  <div class="nav" data-v="log"><i>◷</i>Riwayat / Log</div>
  <div class="nav" data-v="settings"><i>⚙</i>Pengaturan</div>
  <div class="nav" data-v="reasons"><i>☰</i>Alasan Reject</div>
  <div class="nav" data-v="stats"><i>▥</i>Statistik</div>
  <div class="nav" data-v="help"><i>?</i>Bantuan</div>
  <div class="foot"><b id="w-f-st">● Script Berhenti</b><br>Scan tiap: <span id="w-f-int"></span> detik<br>Terakhir: <span id="w-f-last">-</span></div>
</aside>
<main class="main">
  <div class="top">
    <div class="grow"><h1>Dashboard WD Management</h1><p>Auto Confirm / Reject Withdraw (Bank &amp; E-Wallet)</p></div>
    <button class="pill stop" id="w-run" title="Klik untuk Start / Stop"><span class="dot"></span><span id="w-run-t">Stopped</span></button>
    <span class="pill">Berikutnya: <span id="w-next">-</span></span>
    <button class="pill" id="w-reinst" style="display:none;border-color:#ef4444;color:#fecaca;background:#3b0d12" title="Script di Tampermonkey masih versi lama: tab qrishoki & izin baru belum aktif. Klik → Install / Reinstall di Tampermonkey → refresh.">⚠ Install ulang di Tampermonkey</button>
    <button class="pill" id="w-upd" title="Cek versi terbaru di GitHub">⬆ <span id="w-upd-t">Update</span></button>
    <button class="ib" id="w-min" title="Kecilkan (script tetap jalan)">—</button>
    <button class="ib" id="w-close" title="Tutup dashboard (script tetap jalan)">✕</button>
  </div>

  <div class="tabs">
    <div class="tab act" data-go="dashboard">⚙ Pengaturan Auto</div>
    <div class="tab" data-go="pending">▤ WD Pending</div>
    <div class="tab" data-go="wdmanual">✋ WD Manual</div>
    <div class="tab" data-go="account">👥 Account</div>
    <div class="tab" data-go="adjust">💸 Adjust</div>
    <div class="tab" data-go="settle">🧾 Settlement</div>
    <div class="tab" data-go="selisih">⚖ Selisih</div>
    <div class="tab" data-go="log">◷ Log</div>
    <div class="tab" data-go="reasons">☰ Alasan Reject</div>
    <div class="tab" data-go="settings">⋯ Lainnya</div>
  </div>

  <section class="view act" data-view="dashboard">
    <div class="cards">
      <div class="card c-g"><div class="ic">✓</div><div class="tx"><div class="t">Auto Confirm</div><div class="v" id="w-c-on">ON</div><div class="s">Otomatis approve WD sesuai filter</div></div><label class="sw"><input type="checkbox" id="w-tg-c"><span></span></label></div>
      <div class="card c-r"><div class="ic">✕</div><div class="tx"><div class="t">Auto Reject</div><div class="v" id="w-r-on">ON</div><div class="s">Otomatis reject WD gateway yang diblokir</div></div><label class="sw"><input type="checkbox" id="w-tg-r"><span></span></label></div>
      <div class="card c-a" id="w-card-pend-box" style="cursor:pointer" title="Buka WD Pending"><div class="ic">◷</div><div class="tx"><div class="t">WD Pending</div><div class="v" id="w-card-pend">0</div><div class="s" id="w-card-dbl">Transaksi menunggu diproses</div></div><button class="ib" id="w-ref2" title="Refresh">⟳</button></div>
      <div class="card c-b"><div class="ic">⛁</div><div class="tx"><div class="t">Total Hari Ini</div><div class="v" id="w-tot">0</div><div class="s"><span style="color:#4ade80">✓ <b id="w-tot-c">0</b> Confirm</span> &nbsp; <span style="color:#f87171">✕ <b id="w-tot-r">0</b> Reject</span></div></div></div>
    </div>

    <div class="grid2 grid3">
      <div class="pnl g">
        <div class="ph"><div><h3>Approval Gateway Configuration</h3><small>Konfigurasi otomatis konfirmasi (Auto Confirm) transaksi WD</small></div><span class="tag g">✓ Automatic Approval Criteria</span></div>
        <div class="cols">
          <div><div class="lbl">Pilih Gateway (Auto Confirm)</div><div class="gwbox" id="w-gw-c"></div><div class="hint">Hilangkan centang = gateway pindah ke Blokir (Auto Reject). Tombol <b style="color:#fbbf24">⏸</b> = pindah ke Biarin. <span id="w-gw-src"></span></div></div>
          <div>
            <div class="lbl">Batas Nominal Otomatis</div>
            <div class="hint" style="margin:0 0 4px">Minimum Threshold</div>
            <div class="inp"><span>Rp</span><input id="w-min-in" inputmode="numeric"></div>
            <div class="hint" style="margin:0 0 4px">Maximum Threshold</div>
            <div class="inp"><span>Rp</span><input id="w-max-in" inputmode="numeric"></div>
            <div class="hint" style="margin:8px 0 4px">Mode Confirm</div>
            <select id="w-cmode"><option value="centang">☑ Centang (sekaligus, 1 request)</option><option value="satu">☝ Satu per satu (tombol Confirm → Payment Gateway)</option></select>
            <div class="hint">Di luar batas = dibiarkan pending (manual). WD <b style="color:#fca5a5">DOUBLE CONFIRM</b> nggak pernah di-confirm.</div>
            <div style="display:flex;align-items:center;gap:10px;margin-top:10px"><label class="sw" style="align-self:center"><input type="checkbox" id="w-newm"><span></span></label><div class="lbl" style="margin:0">Proses <span style="color:#f472b6">NEW MEMBER</span> <span id="w-newm-st" style="font-weight:800"></span></div></div>
            <div class="hint">WD pertama member (badge <b>First Time</b> di BO). <b>ON</b> = diproses kayak biasa. <b>OFF</b> = nggak di-auto confirm / auto reject, dibiarkan pending (manual). Refund tetap di-reject.</div>
            <div style="display:flex;align-items:center;gap:10px;margin-top:10px"><label class="sw" style="align-self:center"><input type="checkbox" id="w-wbon"><span></span></label><div class="lbl" style="margin:0">Cek <span style="color:#f87171">INVALID WB100%</span> <span id="w-wbon-st" style="font-weight:800"></span></div></div>
            <div class="hint">Member ambil WELCOME BONUS 100% + daftar pakai E-wallet / SEABANK / JENIUS / BTPN / JAGO / ALLO. <b>INVALID</b> (WD duluan / saldo WB kebawa / masih main) &amp; <b>CANCEL PROMO</b> (WB belum dimainkan) = nggak di-confirm, format CUT SALDO di panel 🎁 WD Pending. Yang lolos diproses kayak biasa.</div>
          </div>
        </div>
        <button class="btn" id="w-save-c">💾 Simpan Konfigurasi Auto Confirm</button>
        <div class="ok-msg" id="w-msg-c">Tersimpan!</div>
      </div>
      <div class="pnl r">
        <div class="ph"><div><h3>Exception &amp; Rejection Handling</h3><small>Gateway maintenance / offline otomatis di-reject</small></div><span class="tag r">✕ Automatic Exclusion Criteria</span></div>
        <div class="cols">
          <div><div class="lbl">Blokir Gateway (Maintenance / Offline)</div><div class="gwbox rj" id="w-gw-r"></div><div class="hint">Hilangkan centang = gateway normal lagi, balik ke Auto Confirm. Tombol <b style="color:#fbbf24">⏸</b> = pindah ke Biarin.</div></div>
          <div>
            <div class="lbl">Alasan Reject Default</div>
            <select id="w-remark"></select>
            <div class="info">ⓘ <span>Dipakai untuk WD dari gateway yang diblokir. WD <b style="color:#fca5a5">DOUBLE CONFIRM</b> nggak ikut.</span></div>
          </div>
        </div>
        <div style="border-top:1px solid #24204a;margin-top:12px;padding-top:12px">
          <div class="lbl" style="margin:0">🛡 WD <span style="color:#fca5a5">DOUBLE CONFIRM</span> = wajib cek Refund</div>
          <div class="hint">Semua baris <b>Need Double Confirm</b> dicek ke Refund Bridge dulu, <b>walaupun gateway-nya lagi diblokir (bank gangguan)</b>.<br>
          • Ada di daftar refund → di-reject pakai <b>Alasan Reject Refund</b> (kalau Auto reject refund ON).<br>
          • Bukan refund / bridge OFF / bridge error → <b>dibiarkan pending (manual)</b>, nggak di-reject &amp; nggak di-confirm.</div>
        </div>
        <div style="border-top:1px solid #24204a;margin-top:12px;padding-top:12px">
          <div style="display:flex;align-items:center;gap:10px"><label class="sw" style="align-self:center"><input type="checkbox" id="w-qg-on"><span></span></label><div class="lbl" style="margin:0">🚫 Auto reject <span style="color:#fca5a5">GAGAL PG</span> (nggak masuk qrishoki)</div></div>
          <div class="hint">WD yang <b>udah dikirim ke Payment Gateway</b> dari dashboard ini, tapi barisnya balik <b>abu-abu / putih</b> (nggak oren, nggak ada tanda In Progress) dan TID-nya <b>nggak ada sama sekali di qrishoki</b> (nggak Pending / Processing / Success / Failed / apa pun) → langsung di-reject pakai alasan di bawah. Tiap reject dicek ulang ke qrishoki dulu. Termasuk <b>DOUBLE CONFIRM</b> abu-abu yang status BO-nya <b>processing to qrishoki</b> tapi nggak ada di qrishoki. Ikut saklar <b>Auto Reject</b> di atas.</div>
          <div class="lbl" style="margin-top:8px">Alasan Reject GAGAL PG</div><select id="w-qg-rm"></select>
        </div>
        <button class="btn" id="w-save-r">💾 Simpan Konfigurasi Auto Reject</button>
        <div class="ok-msg" id="w-msg-r">Tersimpan!</div>
      </div>
      <div class="pnl a">
        <div class="ph"><div><h3>⏸ Biarin (Pending)</h3><small>Nggak di-confirm, nggak di-reject</small></div><span class="tag a">⏸ Dibiarkan Pending</span></div>
        <div class="lbl">Gateway Dibiarin</div>
        <div class="gwbox bi" id="w-gw-b"></div>
        <div class="hint">WD dari gateway ini <b>dibiarkan pending di form</b> (manual), nggak di-auto confirm &amp; nggak di-auto reject. Hilangkan centang = balik ke Auto Confirm.</div>
        <div class="info">ⓘ <span>WD <b>REFUND</b> tetap di-reject (kalau Auto reject refund ON). Tombol Confirm ≥ 2 juta juga ngelewatin gateway ini.</span></div>
      </div>
    </div>

    <div class="pnl r" id="w-refund-pnl" style="margin-bottom:12px">
      <div class="ph"><div><h3>↩ Refund</h3><small id="w-rf-info">-</small></div><span class="grow"></span>
        <button class="btn sm red" id="w-rf-now">Reject <span id="w-rf-n">0</span> refund sekarang</button></div>
      <div class="cols">
        <div>
          <div style="display:flex;align-items:center;gap:10px;margin-bottom:8px"><label class="sw" style="align-self:center"><input type="checkbox" id="w-rf-on"><span></span></label><div class="lbl" style="margin:0">Cek refund</div></div>
          <div style="margin-bottom:8px"><div class="hint" style="margin:0 0 4px">Sumber refund</div><select id="w-rf-src"><option value="chrome">Qrishoki langsung (tab qrishoki nggak perlu dibuka)</option><option value="tab">Tab qrishoki kebuka (data dioper instan)</option><option value="bridge">Bridge lokal (127.0.0.1:8765)</option></select></div>
          <div style="margin-bottom:8px"><div class="hint" style="margin:0 0 4px">Login qrishoki <b>(khusus web ini)</b> <span id="w-qs-st"></span></div>
            <select id="w-qs-pakai" style="margin-bottom:6px"><option value="biasa">Chrome ini (login qrishoki biasa)</option><option value="lain">Profile lain (sesi tempel)</option></select>
            <div id="w-qs-box">
            <div class="inp" style="margin-bottom:6px"><input type="password" id="w-qs-in" placeholder="Tempel Cookie qrishoki di sini" autocomplete="off" spellcheck="false"></div>
            <div style="display:flex;gap:6px"><button class="btn sm" id="w-qs-save" type="button">Simpan &amp; tes</button><button class="btn sm ghost" id="w-qs-del" type="button">Hapus sesi</button></div>
            <div class="hint">Buat qrishoki yang login di <b>profile Chrome lain</b>. Di profile itu: buka qrishoki → F12 → <b>Network</b> → klik request <b>/api/employee/...</b> → Request Headers → copy isi <b>Cookie</b>. Login qrishoki di profile ini nggak kesentuh. <b>Jangan Logout</b> di profile asal (tempelan ikut mati). Jangan kasih isi cookie ke siapa pun.</div></div></div>
          <div style="display:flex;align-items:center;gap:10px"><label class="sw" style="align-self:center"><input type="checkbox" id="w-rf-auto"><span></span></label><div class="lbl" style="margin:0">Auto reject refund</div></div>
          <div class="hint">WD yang ID-nya ada di daftar refund langsung di-reject (termasuk DOUBLE CONFIRM &amp; yang barusan di-confirm lalu balik jadi Need Double Confirm, walau gateway diblokir). Tiap reject dicek ulang ke bridge dulu. Kalau bridge error, auto confirm ditahan &amp; double confirm dibiarkan pending.</div>
        </div>
        <div><div class="lbl">Alasan Reject Refund</div><select id="w-rfremark"></select>
          <div style="display:flex;align-items:center;gap:10px;margin-top:12px"><label class="sw" style="align-self:center"><input type="checkbox" id="w-sus-auto"><span></span></label><div class="lbl" style="margin:0">🔒 Auto suspend</div></div>
          <div class="hint">Qrishoki masih <b>Pending / Processing</b> tapi di BO udah <b style="color:#fca5a5">Rejected</b> → akun member langsung dikunci (Status Off + Suspended). Qrishoki &amp; BO dicek ulang dulu sebelum ngunci.</div></div>
      </div>
    </div>

    <div class="pnl">
      <div class="ph"><h3>⚡ Activity Log <span style="color:#4ade80">(Live)</span></h3><span class="grow"></span><button class="btn sm ghost" id="w-clr">🗑 Bersihkan Log</button></div>
      <div class="logbox" id="w-log"></div>
    </div>
  </section>

  <section class="view" data-view="pending">
    <div class="pnl" id="w-pend-pnl">
      <div class="ph"><h3>◷ WD Pending <span style="color:#f87171" id="w-pend-n">(0)</span> <span style="color:#fff">· Total Rp <span id="w-pend-tot">0</span></span></h3><span class="grow"></span><button class="ib" id="w-ref" title="Refresh tabel">⟳</button><button class="btn sm" id="w-proc" title="Jalankan aturan auto sekali sekarang">▶ Proses Auto Sekarang</button></div>
      <div class="legend" id="w-legend"></div>
      <div class="selbar">
        <b>Terpilih: <span id="w-sel-n">0</span></b><span style="color:#a9a5d1">· Rp <span id="w-sel-tot">0</span></span>
        <button class="btn sm ghost" id="w-sel-clr">Batal pilih</button>
        <span class="grow"></span>
        <button class="btn sm" id="w-big-c" style="background:linear-gradient(90deg,#2563eb,#1d4ed8)" title="Centang & confirm semua WD ≥ Rp 2.000.000 yang bisa di-confirm">✓ Confirm ≥ 2jt (<span id="w-big-n">0</span>)</button>
        <button class="btn sm green" id="w-sel-c">✓ Confirm Terpilih</button>
        <select id="w-mremark" title="Alasan untuk Reject Terpilih"></select>
        <button class="btn sm red" id="w-sel-r">✕ Reject Terpilih</button>
      </div>
      <div style="overflow-x:auto"><table><thead><tr><th style="width:30px"><input type="checkbox" class="pick" id="w-sel-all" title="Pilih semua di halaman ini"></th><th>Waktu</th><th>Username</th><th>Metode</th><th>No. Rekening</th><th style="text-align:right">Nominal</th><th>Status</th><th>Aksi Auto</th></tr></thead><tbody id="w-pend-body"></tbody></table></div>
      <div class="pg"><span>Tampilkan</span><select id="w-per"><option>10</option><option>25</option><option>50</option></select><span class="grow"></span><span id="w-pg"></span></div>
      <div class="hint">Klik baris / kotak centang untuk memilih. WD <b style="color:#fca5a5">REFUND</b> dan <b style="color:#fca5a5">DOUBLE CONFIRM</b> nggak bisa di-confirm. Double confirm cuma di-auto reject kalau ada di daftar <b style="color:#fca5a5">REFUND</b>. Baris <b style="color:#60a5fa">biru</b> nampilin win/lose per betting type member (Game Statement WIB, kemarin–hari ini). Badge <b style="color:#67e8f9">SPORT</b> = member ada taruhan sport.</div>
    </div>

    <div class="pnl" style="margin-top:12px">
      <div class="ph"><div><h3>🎁 INVALID WB100% — CUT SALDO <span style="color:#f87171" id="w-wb-n">(0)</span></h3><small id="w-wb-info">-</small></div><span class="grow"></span><button class="btn sm ghost" id="w-wb-all">⧉ Copy semua</button></div>
      <div style="overflow-x:auto"><table><thead><tr><th style="width:200px">ID</th><th>Format</th><th style="width:90px"></th></tr></thead><tbody id="w-wb-body"></tbody></table></div>
    </div>

    <div class="pnl" style="margin-top:12px">
      <div class="ph"><div><h3>⚽ Cek Risky Level (Sport) <span style="color:#67e8f9" id="w-risk-n">(0)</span></h3><small id="w-risk-info">-</small></div><span class="grow"></span><button class="btn sm ghost" id="w-risk-all">⧉ Copy semua</button></div>
      <div style="overflow-x:auto"><table><thead><tr><th style="width:170px">ID</th><th>Format</th><th style="width:90px"></th></tr></thead><tbody id="w-risk-body"></tbody></table></div>
    </div>

    <div class="pnl" style="margin-top:12px">
      <div class="ph"><div><h3>📋 Copy CEK WD (≥ Rp 2.000.000) <span style="color:#67e8f9" id="w-cwd-n">(0)</span></h3><small id="w-cwd-info">-</small></div><span class="grow"></span><button class="btn sm ghost" id="w-cwd-all">⧉ COPY all</button></div>
      <div style="overflow-x:auto"><table><thead><tr><th style="width:170px">ID</th><th>Format</th><th style="width:90px"></th></tr></thead><tbody id="w-cwd-body"></tbody></table></div>
    </div>
  </section>

  <section class="view" data-view="wdmanual">
    <div class="pnl">
      <div class="ph"><div><h3>✋ WD Manual <span style="color:#67e8f9" id="w-wm-n">(0)</span></h3><small id="w-wm-info">-</small></div><span class="grow"></span>
        <select id="w-wm-f" style="height:30px;background:#0b0a1a;color:#fff;border:1px solid #6d5bd0;border-radius:6px;padding:0 6px;font:12px system-ui">
          <option value="manual">Bank MANUAL aja</option><option value="semua">Semua WD pending</option></select>
        <label style="display:flex;align-items:center;gap:4px;font-size:12px;color:#a9a5d1"><input type="checkbox" id="w-wm-head"> + judul kolom</label>
        <button class="btn sm ghost" id="w-wm-sel">⧉ Copy terpilih</button><button class="btn sm ghost" id="w-wm-all">⧉ Copy semua</button></div>
      <div style="margin:0 0 8px;padding:8px;border:1px solid #2d2a55;border-radius:8px">
        <div style="font:700 12px system-ui;color:#e9e7ff;margin:0 0 6px">🏦 Bank / e-wallet yang di-MANUAL-in <small style="font-weight:400;color:#9a96c0">(centang = manual · <b style="color:#fbbf24">⚡ PG</b> = lagi Auto Confirm Payment Gateway, tetap diproses PG, nggak dimanualin)</small></div>
        <div id="w-wm-gw" style="display:flex;flex-wrap:wrap;gap:6px"></div>
      </div>
      <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin:0 0 8px;padding:8px;border:1px solid #2d2a55;border-radius:8px">
        <label style="display:flex;align-items:center;gap:6px;font:700 12px system-ui;color:#e9e7ff;cursor:pointer"><input type="checkbox" id="w-wm-auto"> 🔗 Auto kirim ke sheet</label>
        <input class="txt" id="w-wm-link" placeholder="Link Google Sheet (https://docs.google.com/spreadsheets/d/…/edit#gid=…)" style="flex:1;min-width:260px;height:30px">
        <button class="btn sm ghost" type="button" id="w-wm-lsave">💾 Simpan link</button>
        <button class="btn sm ghost" type="button" id="w-wm-now">⬆ Kirim / baca sekarang</button>
        <label style="display:flex;align-items:center;gap:6px;font:700 12px system-ui;color:#fde68a;cursor:pointer" title="WD yang udah ketempel di sheet & barisnya NGGAK merah -> di-confirm di BO pakai Payment Type MANUAL (di belakang layar). Yang merah dibiarin."><input type="checkbox" id="w-wm-cm"> ✅ Auto confirm MANUAL</label>
        <div style="flex-basis:100%;font-size:12px;color:#a9a5d1" id="w-wm-sst">-</div>
      </div>
      <div id="w-pd-banner" style="display:none;margin:0 0 8px;padding:12px;border-radius:8px;background:#78350f;border:1px solid #fbbf24;color:#fde68a;font:800 15px system-ui;text-align:center">⏸ LAGI DIPINDAH MOHON TUNGGU</div>
      <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin:0 0 8px;padding:8px;border:1px solid #2d2a55;border-radius:8px">
        <b style="font:700 12px system-ui;color:#e9e7ff">📦 Pindah ke buku coin (E-wallet)</b>
        <label style="display:flex;align-items:center;gap:4px;font-size:12px;color:#a9a5d1">Batas baris <input id="w-pd-batas" type="number" min="20" step="10" style="width:70px;height:28px;background:#0b0a1a;color:#fff;border:1px solid #6d5bd0;border-radius:6px;padding:0 6px"></label>
        <label style="display:flex;align-items:center;gap:6px;font:700 12px system-ui;color:#e9e7ff;cursor:pointer"><input type="checkbox" id="w-pd-auto"> Auto pindah</label>
        <div style="flex-basis:100%;display:flex;gap:6px;align-items:center;flex-wrap:wrap;font-size:12px;color:#a9a5d1">
          Sumber (sheet bot): <select id="w-pd-src" style="height:28px;min-width:160px;background:#0b0a1a;color:#fff;border:1px solid #6d5bd0;border-radius:6px"></select>
          → Tujuan: <input class="txt" id="w-pd-link" placeholder="Link buku coin (https://docs.google.com/spreadsheets/d/…)" style="flex:1;min-width:240px;height:28px">
          <select id="w-pd-tab" style="height:28px;min-width:160px;background:#0b0a1a;color:#fff;border:1px solid #6d5bd0;border-radius:6px"></select>
          <button class="btn sm ghost" type="button" id="w-pd-muat" title="Muat daftar sheet sumber & tujuan">🔄 Muat sheet</button>
          <a id="w-pd-buka" href="#" target="_blank" rel="noopener" style="color:#93c5fd;display:none">🔗 buka tujuan</a>
        </div>
        <button class="btn sm ghost" type="button" id="w-pd-now">📦 Pindah sekarang</button>
        <button class="btn sm ghost" type="button" id="w-pd-go" style="display:none">▶ Lanjut auto</button>
        <div style="flex-basis:100%;font-size:12px;color:#a9a5d1" id="w-pd-st">-</div>
        <div style="flex-basis:100%" id="w-pd-cek"></div>
      </div>
      <div style="display:flex;gap:8px;align-items:center;margin:0 0 6px"><span class="hint" style="margin:0" id="w-wm-sum">-</span><span class="grow" style="flex:1"></span>
        <button class="btn sm" id="w-wm-big" style="background:linear-gradient(90deg,#2563eb,#1d4ed8)" title="Tempel + proses semua WD ≥ Rp 2.000.000 yang lagi ditahan">✓ Confirm ≥ 2jt (<span id="w-wm-big-n">0</span>)</button></div>
      <div style="overflow-x:auto"><table class="wm-tb"><thead id="w-wm-thead"></thead><tbody id="w-wm-body"></tbody></table></div>
      <div class="hint">Ke sheet ditulis baris BO lengkap di <b>K–U</b> (No. s/d Debit, sama kayak ⧉ Copy). Di sini cuma ditampilin <b>ID (B)</b> · <b>NOMINAL (G)</b> · <b>STATUS (J)</b> yang dibaca dari baris yang sama di sheet (belum ada → pakai data BO). Baris yang di sheet berwarna <b style="color:#f87171">🔴 MERAH</b> ditandai &amp; dibiarin. Copy = dipisah TAB, langsung kebagi kolom waktu ditempel.<br>
        <b>🔗 Auto kirim ke sheet</b> (per web, tanpa Apps Script): kalau ON, WD bank MANUAL yang nggak lagi diproses PG otomatis ditulis ke tab dari link (ikut <b>#gid</b>, nggak ada = tab pertama), mulai <b>kolom K</b> di bawah baris terakhir yang ada isinya di kolom K. TID yang udah ada di kolom M nggak dikirim ulang (aman beberapa PC). Nulisnya lewat Google Sheets API pakai <b>🤖 Akun robot</b> (Selisih → 📒 Buku vs BO); sheet di-<b>Bagikan</b> ke email robot sebagai <b>Editor</b>.<br>
        <b style="color:#fde68a">✅ Auto confirm MANUAL</b> (per web): WD yang udah ketempel di sheet, warnanya langsung dicek habis ditempel &amp; barisnya <b>nggak merah</b> → kolom <b>J</b> diisi <b>BOT</b> → di-confirm di BO di belakang layar pakai Payment Type <b>Manual</b>. Baris <b style="color:#f87171">merah</b> dibiarin (nggak diisi BOT, nggak di-approve, ditandai MERAH). WD <b style="color:#60a5fa">≥ Rp 2.000.000</b> nggak ditempel dulu: baru ditempel &amp; diproses setelah kamu klik <b>✓ Proses</b> / <b>✓ Confirm ≥ 2jt</b>. WD tetap tampil di sini sampai J = <b style="color:#4ade80">SUCCESS</b>. Kalau habis confirm barisnya malah jadi oren (diproses PG), saklar langsung dimatiin.<br>
        <b style="color:#fca5a5">Pengaman:</b> WD yang udah masuk sheet manual <b>nggak pernah di-confirm lewat PG</b> (auto, Confirm ≥ 2jt, maupun Confirm Terpilih). WD DOUBLE CONFIRM / REFUND / INVALID WB100% / oren di BO nggak masuk manual.</div>
    </div>
  </section>

  <section class="view" data-view="account">
    <div class="pnl am">
      <div class="am-search">
        <div class="am-lab">👤 Username</div>
        <div class="box"><span>🔍</span><input id="am-q-user" placeholder="Cari username..." autocomplete="off"></div>
        <button class="btn" type="button" data-go="user">🔍 Search</button>
      </div>
      <div class="am-search">
        <div class="am-lab">🏦 Bank</div>
        <div class="box"><span>🔍</span><input id="am-q-bank" placeholder="Cari nomor / nama rekening..." autocomplete="off"></div>
        <button class="btn" type="button" data-go="bank">🔍 Search</button>
      </div>
      <div class="am-st" id="am-st"></div>
      <div id="ck-p" style="margin:12px 0">
        <h2 style="margin:0 0 10px">Cek rekening</h2>
        <div class="am-search ck">
          <div class="box"><input id="ck-in" placeholder="Nomor + bank, bebas urutan. Contoh: 1313111130 BCA atau DANA 081528472407" autocomplete="off" aria-label="Nomor dan bank"></div>
          <button class="btn" type="button" id="ck-go">Cek</button>
        </div>
        <div id="ck-h" aria-live="polite"></div>
      </div>

      <div class="am-empty" id="am-empty">
        <div class="big">👤🔍</div>
        <b>Cari username untuk menampilkan data</b>
        Cari lewat <b style="display:inline;font-size:inherit">Username</b> atau <b style="display:inline;font-size:inherit">Bank</b> (nomor / nama rekening). Bisa juga klik member di tabel bawah.
      </div>

      <div id="am-detail" style="display:none">
        <div class="am-head">
          <div>
            <div class="nm"><span id="am-d-user">-</span> <button class="cp" id="am-d-ucp" title="Copy username">⧉</button><span class="am-bal" id="am-d-bal" title="Saldo member (klik untuk refresh)">💰 Saldo …</span><span class="am-akun" id="am-d-akun" title="Status & Suspend dari Account Listing (klik untuk refresh)"></span></div>
            <div class="hint" style="margin:2px 0 0">Member ID <a class="ulink" id="am-d-mid" href="#" target="_blank" rel="noopener" title="Buka Member details (tab baru)">-</a> <button class="cp" id="am-d-mcp" title="Copy Member ID">⧉</button> · ID BO <b id="am-d-id" style="color:#e9e7ff">-</b> <button class="cp" id="am-d-cp" title="Copy ID BO">⧉</button> · Account Name: <b id="am-d-acc" style="color:#e9e7ff">-</b></div>
          </div>
          <span class="grow"></span>
          <button class="btn sm ghost" id="am-open" type="button">↗ Member details</button>
          <button class="btn sm ghost" id="am-reload" type="button">⟳ Muat ulang</button>
        </div>

        <div class="cs-bar" id="cs-bar">
          <button type="button" data-cs="pass" style="background:#28a745">🔐 Reset Password</button>
          <button type="button" data-cs="unsus" style="background:#ff9800">🔓 Buka Kunci</button>
          <button type="button" data-cs="sus" style="background:#e53935">🔒 Kunci</button>
          <button type="button" data-cs="pin" style="background:#2196f3">📌 Reset PIN</button>
          <button type="button" data-cs="nama" style="background:#9c27b0">📝 Ganti Nama</button>
          <button type="button" data-cs="set" style="background:#607d8b">⚙️ Pengaturan</button>
        </div>
        <div class="cs-sub" id="cs-nama-box" style="display:none">
          <input id="cs-nama" class="am-up" placeholder="Ketik nama baru lalu ENTER..." autocomplete="off">
          <button type="button" class="btn sm" id="cs-nama-go">Simpan</button>
          <button type="button" class="btn sm ghost" id="cs-nama-x">Batal</button>
        </div>
        <div class="cs-sub" id="cs-set-box" style="display:none;flex-wrap:wrap">
          <div class="am-f"><label>Password reset</label><input id="cs-pass" autocomplete="new-password"></div>
          <div class="am-f"><label>Alasan Kunci (Suspend ON)</label><input id="cs-snote"></div>
          <div class="am-f"><label>Alasan Buka Kunci (Suspend OFF)</label><input id="cs-unote"></div>
          <button type="button" class="btn sm" id="cs-set-go" style="align-self:flex-end;height:36px">💾 Simpan</button>
          <button type="button" class="btn sm ghost" id="cs-set-x" style="align-self:flex-end;height:36px">Tutup</button>
        </div>

        <div class="am-cap"><span>💳 Rekening terdaftar</span><span class="hint" style="margin:0" id="am-acc-info"></span><span class="grow"></span><button class="btn sm green" id="am-quick-add" type="button" style="display:none">➕ Tambah rekening</button></div>
        <div class="am-box" style="margin-top:8px">
          <table><thead><tr><th style="width:40px">#</th><th style="width:90px">Jenis</th><th id="am-acc-h">Bank / E-Wallet</th><th>Nomor</th><th>Nama</th><th>Status</th><th style="width:300px">Aksi</th></tr></thead><tbody id="am-acc-body"></tbody></table>
        </div>

        <!-- v3.3.8: form Tambah / Ganti / Perbaiki disembunyiin, elemennya masih dipakai kode lain -->
        <div class="am-form" style="display:none">
          <div class="am-modes" id="am-modes">
            <button type="button" data-mode="add" class="act">➕ Tambah</button>
            <button type="button" data-mode="swap">🔁 Ganti</button>
            <button type="button" data-mode="fix">🛠 Perbaiki</button>
          </div>
          <div class="am-sec act" data-s="add">
            <div class="am-f am-prov"><label>Pilih Bank / E-Wallet <b id="am-add-pick" style="color:#c4b5fd"></b></label><div id="am-add-chips"></div></div>
            <div class="am-f"><label>Nomor rekening</label><input id="am-add-no" inputmode="numeric" autocomplete="off"></div>
            <div class="am-f"><label>Nama rekening</label><input id="am-add-name" class="am-up" autocomplete="off"></div>
            <button type="button" class="btn sm green am-go" id="am-add-go">➕ Tambah</button>
          </div>
          <div class="am-sec" data-s="swap">
            <div class="am-f wide"><label>Rekening lama (akan di-Inactive)</label><select id="am-swap-old"></select></div>
            <div class="am-f am-prov"><label>Bank / E-Wallet baru <b id="am-swap-pick" style="color:#c4b5fd"></b></label><div id="am-swap-chips"></div></div>
            <div class="am-f"><label>Nomor rekening baru</label><input id="am-swap-no" inputmode="numeric" autocomplete="off"></div>
            <div class="am-f"><label>Nama rekening</label><input id="am-swap-name" class="am-up" autocomplete="off"></div>
            <button type="button" class="btn sm green am-go" id="am-swap-go">🔁 Ganti</button>
          </div>
          <div class="am-sec" data-s="fix">
            <div class="am-f wide"><label>Rekening yang diperbaiki</label><select id="am-fix-old"></select></div>
            <div class="am-f"><label>Nomor rekening yang benar</label><input id="am-fix-no" inputmode="numeric" autocomplete="off"></div>
            <button type="button" class="btn sm green am-go" id="am-fix-go">🛠 Perbaiki</button>
          </div>
          <div class="hint">Klik tombol Bank / E-Wallet, isi nomor, lalu tekan Enter atau tombol hijau. Nomor yang sudah dipakai member lain otomatis ditolak.</div>
        </div>
      </div>

      <div class="am-cap"><span id="am-list-t">Member WD pending</span><span class="grow"></span><button class="btn sm ghost" id="am-list-reset" type="button" style="display:none">✕ Tutup hasil cari</button></div>
      <div class="am-box" style="margin-top:8px">
        <table><thead><tr><th style="width:50px">#</th><th>Username</th><th>Member ID</th><th>Saldo</th><th>Status / Suspend</th><th style="width:90px"></th></tr></thead><tbody id="am-users"></tbody></table>
      </div>
    </div>
  </section>

  <section class="view" data-view="adjust">
    <div class="pnl am">
      <div class="ph"><div><h3>💸 Adjust Deposit / Withdrawal</h3><small>Isi form <b>Admin Deposit</b> / <b>Admin Withdrawal</b> BO otomatis, lalu transaksinya langsung di-<b>Confirm</b> di Instant Transaction</small></div><span class="grow"></span><span class="am-st" id="adj-st" style="margin:0"></span></div>
      <div class="am-modes" id="adj-modes">
        <button type="button" data-mode="biasa" class="act">📋 Deposit Biasa (paste &amp; filter)</button>
        <button type="button" data-mode="manual">✍️ Manual Adjustment (Deposit)</button>
        <button type="button" data-mode="wd">💳 Adjust Withdrawal</button>
      </div>

      <div class="adj-sec act" data-s="biasa">
        <div class="am-f"><label>Paste baris transaksi (boleh banyak baris sekaligus)</label>
          <textarea id="adj-paste" class="adj-ta" spellcheck="false" placeholder="2026-10-10 22:31:13	2026-10-10 22:31:48		2026-10-11 08:00:00	2026-10-11 08:00:49	keleng1	1t2xudx67557		01a12670-8b99-0356-4f87-c3e5557356dd		Failed	49,000	515	48,485	The promotion max limit has reached	qris	Agent"></textarea></div>
        <div class="adj-row">
          <div class="am-f"><label>Bank (wajib)</label><input id="adj-bank" class="am-up" autocomplete="off"></div>
          <div class="am-f wide"><label>Reason (opsional)</label><input id="adj-reason" autocomplete="off" placeholder="kosongin aja kalau nggak perlu"></div>
          <button type="button" class="btn sm am-go" id="adj-filter">🔍 Filter</button>
          <button type="button" class="btn sm ghost am-go" id="adj-clear">✕ Bersihkan</button>
        </div>
        <div class="am-box">
          <table><thead><tr><th style="width:30px"><input type="checkbox" class="pick" id="adj-all" title="Pilih semua"></th><th style="width:30px">#</th><th>Username (dipakai)</th><th>Kode</th><th style="text-align:right">Deposit Amount</th><th>Reference No</th><th>Status / Remark</th><th>Hasil</th></tr></thead><tbody id="adj-body"></tbody></table>
        </div>
        <button type="button" class="btn green" id="adj-go">✅ Submit &amp; Confirm <span id="adj-n">0</span> transaksi · Rp <span id="adj-tot">0</span></button>
        <div class="hint"><b>Auto detect</b>: Username, Deposit Amount &amp; Reference No dikenali otomatis — urutan bebas, boleh pakai label (user: / ref: / amount:), boleh 1 transaksi dipecah per baris (pisahkan transaksi pakai baris kosong kalau perlu). Yang belum kebaca bisa diketik langsung di tabel (kotak merah = wajib, putus-putus = opsional). <b>Username</b> → dicari di Admin Deposit · <b>Sender Fund Account</b> = rekening pertama member · <b>Bank</b> = isian di atas · <b>Promotion</b> = No Promotion · <b>Deposit Amount</b> = angka pertama setelah status (mis. 49,000) · <b>Reference No</b> = kode transaksi (xxxxxxxx-xxxx-...). Setelah submit, transaksinya dicari di Instant Transaction lalu di-<b>Confirm</b>. Reference yang udah pernah di-submit otomatis ditolak biar nggak dobel.</div>
      </div>

      <div class="adj-sec" data-s="manual">
        <div class="adj-row">
          <div class="am-f"><label>Username / ID</label><input id="adj-m-id" autocomplete="off"></div>
          <div class="am-f"><label>Jumlah Adjustment</label><input id="adj-m-amt" inputmode="numeric" autocomplete="off"></div>
          <div class="am-f wide"><label>Reason (opsional)</label><input id="adj-m-reason" autocomplete="off"></div>
          <button type="button" class="btn sm green am-go" id="adj-m-go">✅ Submit &amp; Confirm</button>
        </div>
        <div class="hint">Admin Deposit: centang <b>Adjustment</b> dulu → isi Jumlah Adjustment + Reason → Submit → Confirm di Instant Transaction.</div>
      </div>

      <div class="adj-sec" data-s="wd">
        <div class="adj-row">
          <div class="am-f"><label>Username / ID</label><input id="adj-w-id" autocomplete="off"></div>
          <div class="am-f"><label>Wallet Type</label><select id="adj-w-wallet"><option value="0">Game</option><option value="1">Commission</option></select></div>
          <div class="am-f"><label>Withdraw Amount</label><input id="adj-w-amt" inputmode="numeric" autocomplete="off"></div>
          <div class="am-f wide"><label>Reason (opsional)</label><input id="adj-w-reason" autocomplete="off"></div>
          <button type="button" class="btn sm red am-go" id="adj-w-go">✅ Submit &amp; Confirm</button>
        </div>
        <div class="hint">Admin Withdrawal: pilih Wallet Type → centang <b>Adjustment</b> → isi Withdraw Amount + Reason → Submit → Confirm di Instant Transaction. Saldo member dicek dulu, kalau kurang nggak dikirim.</div>
      </div>

      <div class="am-cap"><span>🕘 Riwayat Manual Adjustment &amp; Withdrawal (sesi ini)</span></div>
      <div class="am-box" style="margin-top:8px"><table><thead><tr><th>Waktu</th><th>Jenis</th><th>Member</th><th style="text-align:right">Jumlah</th><th>Hasil</th></tr></thead><tbody id="adj-m-body"></tbody></table></div>
    </div>
  </section>

  <section class="view" data-view="settle">
    <div class="pnl am" style="margin-bottom:12px;padding:10px 14px">
      <div style="display:flex;flex-wrap:wrap;gap:8px;align-items:center">
        <b style="color:#fff">🔑 Login qrishoki Settlement</b><small style="color:#9a96c0">(khusus web ini)</small>
        <select id="sb-qs-pakai" style="width:auto;min-width:230px"><option value="ikut">Ikut pilihan panel Refund</option><option value="biasa">Chrome ini (login qrishoki biasa)</option><option value="lain">Profile lain (sesi tempel)</option></select>
        <span id="sb-qs-st" style="font-size:12px"></span>
      </div>
      <div id="sb-qs-box" style="display:none;margin-top:8px">
        <div style="display:flex;gap:6px;align-items:center"><div class="inp" style="flex:1;margin:0"><input type="password" id="sb-qs-in" placeholder="Tempel Cookie qrishoki dari profile lain (sama kayak di panel Refund)" autocomplete="off" spellcheck="false"></div>
          <button class="btn sm" id="sb-qs-save" type="button">Simpan &amp; tes</button></div>
      </div>
    </div>
    <div class="pnl am" style="margin-bottom:12px">
      <div class="ph"><div><h3>⚡ Settlement berjalan</h3><small>Active balance qrishoki + WD <b>Pending</b> + WD <b>Success</b> (Amount, udah termasuk Downline Fee) · WD hari ini 00:00 WIB – sekarang · live (±2 detik) selama menu ini kebuka</small></div><span class="grow"></span>
        <button class="btn sm ghost" type="button" id="sb-ref">⟳ Update</button>
        <button class="btn sm ghost" type="button" id="sb-copy2" style="display:none">⧉ Salin lagi</button>
        <button class="btn sm" type="button" id="sb-copy" disabled>⧉ Salin WEB + nominal</button>
      </div>
      <div class="sb-wrap">
        <div class="st-c tot"><h4>Settlement berjalan</h4><small id="sb-web-l">WEB: <b id="sb-web" title="Klik buat ganti" style="color:#fff;cursor:pointer;border-bottom:1px dashed #a16207">-</b></small>
          <div class="ln"><span></span><b id="sb-total" style="font-size:24px">-</b></div></div>
        <div class="st-c"><h4>Active balance</h4><small>credit agent qrishoki</small><div class="ln"><button class="ib sb-cp" type="button" data-cp="bal" title="Copy">⧉</button><b id="sb-bal">-</b></div></div>
        <div class="st-c"><h4>WD Pending <span style="color:#9a96c0;font-weight:400;font-size:11px">(tanpa fee)</span></h4><small id="sb-pend-s">-</small><div class="ln"><button class="ib sb-cp" type="button" data-cp="pend" title="Copy">⧉</button><b id="sb-pend">-</b></div></div>
        <div class="st-c"><h4>WD Success <span style="color:#9a96c0;font-weight:400;font-size:11px">(tanpa fee)</span></h4><small id="sb-suc-s">-</small><div class="ln"><button class="ib sb-cp" type="button" data-cp="suc" title="Copy">⧉</button><b id="sb-suc">-</b></div></div>
        <div class="st-c"><h4>Total fee</h4><small id="sb-fee-s">fee WD Pending + WD Success</small><div class="ln"><button class="ib sb-cp" type="button" data-cp="fee" title="Copy">⧉</button><b id="sb-fee">-</b></div></div>
      </div>
      <div class="am-st" id="sb-st" style="margin:8px 0 0"></div>
      <div id="sb-pause" style="display:none;margin-top:8px;padding:10px 12px;border:1px solid #ef4444;border-radius:10px;background:#2a0f14;color:#fecaca;font-weight:600"></div>
    </div>
    <div class="pnl am" style="margin-bottom:12px">
      <div class="ph"><div><h3>📒 Balance Mutation Report</h3><small>Qrishoki · Type <b>Settlement</b> · hari ini 00:00 – 23:59 WIB · update tiap ±10 detik selama menu ini kebuka</small></div><span class="grow"></span>
        <button class="btn sm ghost" type="button" id="bm-ref">⟳ Update</button>
      </div>
      <div class="sb-wrap" style="grid-template-columns:1.4fr 1fr 1fr">
        <div class="st-c tot"><h4>Balance Mutation</h4><small>WEB: <b id="bm-web" style="color:#fff">-</b></small><div class="ln"><span></span><b id="bm-n" style="font-size:18px">-</b></div></div>
        <div class="st-c"><h4>Gross Amount</h4><small>Type Settlement</small><div class="ln"><button class="ib sb-cp" type="button" data-bm="g" title="Copy">⧉</button><b id="bm-g">-</b></div></div>
        <div class="st-c"><h4>Nett Amount</h4><small>Type Settlement</small><div class="ln"><button class="ib sb-cp" type="button" data-bm="n" title="Copy">⧉</button><b id="bm-nt">-</b></div></div>
      </div>
      <div class="am-st" id="bm-st" style="margin:8px 0 0"></div>
    </div>
    <div class="pnl am">
      <div class="ph"><div><h3>🧾 Settlement Qrishoki</h3><small>Deposit <b>Success</b> dari Deposit Report qrishoki, dihitung per sesi dari <b>Paid Date</b> (jam member selesai bayar, WIB) · S1 00:00–05:59 · S2 06:00–17:59 · S3 18:00–23:59</small></div><span class="grow"></span>
        <button class="btn sm ghost" type="button" id="st-prev" title="Hari sebelumnya">‹</button>
        <input class="txt" type="date" id="st-tgl" style="width:150px">
        <button class="btn sm ghost" type="button" id="st-next" title="Hari berikutnya">›</button>
        <button class="btn sm ghost" type="button" id="st-today">Hari ini</button>
        <button class="btn sm ghost" type="button" id="st-yday">Kemarin</button>
        <button class="btn sm" type="button" id="st-go">Hitung</button>
      </div>
      <div class="am-st" id="st-st"></div>
      <div class="st-grid" id="st-grid"></div>
      <div class="st-bar">
        <span class="hint" style="margin:0">Satu klik nyalin 8 angka sekaligus (Kotor S1, Bersih S1, Kotor S2, Bersih S2, Kotor S3, Bersih S3, Total kotor, Total bersih). Taruh kursor di kolom Kotor S1 di sheet lalu paste.</span>
        <span class="grow"></span>
        <button class="btn sm" type="button" id="st-copy" disabled>⧉ Salin 8 kolom</button>
      </div>
    </div>
  </section>

  <section class="view" data-view="selisih">
    <div class="am-modes" id="sl-modes"><button type="button" data-sl="dep" class="act">💰 Selisih Deposit</button><button type="button" data-sl="wd">💳 Selisih Withdraw</button><button type="button" data-sl="cl">🪙 Coin Log</button><button type="button" data-sl="bv">📒 Buku vs BO</button><button type="button" data-sl="tx">⬇ Transaction</button></div>
    <div class="pnl am" id="sl-p-dep">
      <div class="ph"><div><h3>⚖️ Selisih Deposit</h3><small>Qrishoki Deposit Report <b>Success</b> (Transaction Date bulan ini · <b>Paid Date</b> = tanggal dipilih) vs BO <b>Transaction New Record</b> (Credit · Confirm · Show Promotion OFF · semua Bank + E-Wallet + QRISHOKI · Bank Details <b>Admin Deposit Transfer - QRISHOKI / QRISHOKI</b>) · dicocokin per TID / Ref No, sisanya ID + nominal</small></div><span class="grow"></span>
        <button class="btn sm ghost" type="button" id="sl-prev" title="Hari sebelumnya">‹</button>
        <input class="txt" type="date" id="sl-tgl" style="width:150px">
        <button class="btn sm ghost" type="button" id="sl-next" title="Hari berikutnya">›</button>
        <button class="btn sm ghost" type="button" id="sl-today">Hari ini</button>
        <button class="btn sm ghost" type="button" id="sl-yday">Kemarin</button>
        <button class="btn sm" type="button" id="sl-go">⚖ Cek Selisih</button>
      </div>
      <div class="am-st" id="sl-st"></div>
      <div class="st-grid" id="sl-grid"></div>
      <div id="sl-fee"></div>
      <div id="sl-hasil"></div>
    </div>
    <div class="pnl am" id="sl-p-wd" style="display:none">
      <div class="ph"><div><h3>💳 Selisih Withdraw</h3><small>Qrishoki Withdraw Report <b>Success</b> (Transaction Date = tanggal dipilih, nominal = <b>Total Amount</b>) vs BO <b>Transaction New Record</b> (Debit · Confirm · Fund Method ALL · cuma yang jamnya ada tanda <b>-:</b> / diproses Payment Gateway, <b>+ yang di-approve akun @qrishoki</b>) · dicocokin per TID</small></div><span class="grow"></span>
        <button class="btn sm ghost" type="button" id="slw-prev" title="Hari sebelumnya">‹</button>
        <input class="txt" type="date" id="slw-tgl" style="width:150px">
        <button class="btn sm ghost" type="button" id="slw-next" title="Hari berikutnya">›</button>
        <button class="btn sm ghost" type="button" id="slw-today">Hari ini</button>
        <button class="btn sm ghost" type="button" id="slw-yday">Kemarin</button>
        <button class="btn sm" type="button" id="slw-go">⚖ Cek Selisih</button>
      </div>
      <div class="am-st" id="slw-st"></div>
      <div class="st-grid" id="slw-grid"></div>
      <div id="slw-hasil"></div>
    </div>
    <div class="pnl am" id="sl-p-cl" style="display:none">
      <div class="ph"><div><h3>🪙 Coin Log</h3><small>BO <b>Credit Logs</b> (/agent_credit_logs) · 1 hari = <b>tanggal dipilih 01:00:00 – besoknya 00:59:59</b> (jam BO) · data cuma ditarik di belakang, nggak ditampilin · download Excel + saldo akhir (00:59:59) bisa di-copy</small></div><span class="grow"></span>
        <button class="btn sm ghost" type="button" id="cl-prev" title="Hari sebelumnya">‹</button>
        <input class="txt" type="date" id="cl-tgl" style="width:150px">
        <button class="btn sm ghost" type="button" id="cl-next" title="Hari berikutnya">›</button>
        <button class="btn sm ghost" type="button" id="cl-yday">Kemarin</button>
        <button class="btn sm" type="button" id="cl-go">🪙 Tarik Coin Log</button>
      </div>
      <div class="am-st" id="cl-st"></div>
      <div id="cl-hasil"></div>
    </div>
    <div class="pnl am" id="sl-p-tx" style="display:none">
      <div class="ph"><div><h3>⬇ Transaction (Excel)</h3><small>BO <b>Transaction New Record</b> ditarik per jam (00:00:00 – 23:59:59 WIB tanggal dipilih) · semua kolom tabel BO · langsung jadi file Excel</small></div><span class="grow"></span></div>
      <div class="st-bar" style="flex-wrap:wrap;gap:6px">
        <input class="txt" type="date" id="tx-dari" style="width:150px" title="Dari tanggal"><span>s/d</span><input class="txt" type="date" id="tx-sampai" style="width:150px" title="Sampai tanggal">
        <select class="txt" id="tx-rt" title="Record Type"></select>
        <select class="txt" id="tx-status" title="Status"></select>
        <select class="txt" id="tx-fm" title="Fund Method" style="max-width:220px"></select>
        <button class="btn sm" type="button" id="tx-go">⬇ Tarik &amp; Download Excel</button>
      </div>
      <div class="am-st" id="tx-st"></div>
      <div id="tx-hasil"></div>
    </div>
    <div class="pnl am" id="sl-p-bk" style="display:none">
      <div class="ph"><div><h3>📒 Cek Buku</h3><small><b>🪙 Cek utama: COIN buku</b> (rumus A3 s/d tanggal dipilih) vs <b>saldo akhir Coin Log</b> (01:00:00 – besoknya 00:59:59) · Semua tab buku (kolom sesuai <b>rumus coin</b> COIN HISTORY!A3) vs BO <b>Transaction Summary</b> (Confirm): deposit per bank / e-wallet / PG · withdraw (+ Adj) · promotion · rebate · <b>Credit Log ber-ID</b> vs UP / CUT CREDIT · baris tanpa User ID nggak dihitung · bank manual yang nggak pas dicek per <b>ID + nominal</b></small></div><span class="grow"></span>
        <button class="btn sm ghost" type="button" id="bk-prev" title="Hari sebelumnya">‹</button>
        <input class="txt" type="date" id="bk-tgl" style="width:150px">
        <button class="btn sm ghost" type="button" id="bk-next" title="Hari berikutnya">›</button>
        <button class="btn sm ghost" type="button" id="bk-today">Hari ini</button>
        <button class="btn sm ghost" type="button" id="bk-yday">Kemarin</button>
        <button class="btn sm" type="button" id="bk-go">📒 Cek Buku</button>
      </div>
      <div style="display:flex;gap:8px;align-items:center;margin:0 0 8px"><input class="txt" id="bk-link" placeholder="Link Google Sheet buku web ini (https://docs.google.com/spreadsheets/d/…)" style="flex:1"><button class="btn sm ghost" type="button" id="bk-save">💾 Simpan link</button><button class="btn sm ghost" type="button" id="bk-file-btn" title="Pakai file buku .xlsx (File → Download → Microsoft Excel) — nggak perlu login Google">📂 Buka file buku</button><input type="file" id="bk-file" accept=".xlsx" style="display:none"><button class="btn sm ghost" type="button" id="bk-sa-btn" title="Akun robot Google (service account) buat profile Chrome yang nggak login Google">🔑 Akun robot</button></div>
      <div id="bk-file-info" class="hint" style="display:none;margin:0 0 8px"></div>
      <div id="bk-sa" style="display:none;margin:0 0 8px;padding:10px;border:1px solid #2a2550;border-radius:10px">
        <div class="hint" style="margin:0 0 6px">Paste <b>isi file kunci .json</b> service account. Disimpan di browser PC ini aja (semua web). Buku harus di-<b>Bagikan</b> ke email robot sebagai <b>Viewer</b>. Kosongin + Simpan = balik pakai login Google Chrome.</div>
        <textarea class="txt" id="bk-sa-json" rows="3" style="width:100%;font-family:Consolas,monospace;font-size:11px" placeholder='{"type": "service_account", "client_email": "…", "private_key": "-----BEGIN PRIVATE KEY-----…"}'></textarea>
        <div style="display:flex;gap:8px;align-items:center;margin-top:6px"><button class="btn sm" type="button" id="bk-sa-save">💾 Simpan kunci</button><button class="btn sm ghost" type="button" id="bk-sa-tes">🧪 Tes akses buku</button><span class="hint" id="bk-sa-info" style="margin:0"></span></div>
      </div>
      <div class="hint" style="margin:0 0 8px">Link disimpan per web. Dibaca pakai akun Google yang login di Chrome ini (harus punya akses ke sheet-nya). Ganti periode buku (01–15 / 16–akhir) = paste link baru lalu Simpan.</div>
      <div class="am-st" id="bk-st"></div>
      <div class="st-grid" id="bk-grid"></div>
      <div id="bk-hasil"></div>
    </div>
    <div class="pnl am" id="sl-p-bv" style="display:none"></div>
  </section>

  <section class="view" data-view="log">
    <div class="pnl"><div class="ph"><h3>Riwayat / Log</h3><span class="grow"></span><button class="btn sm ghost" id="w-clr2">🗑 Bersihkan Log</button></div><div id="w-log-full"></div></div>
  </section>

  <section class="view" data-view="settings">
    <div class="pnl">
      <div class="ph"><h3>Pengaturan</h3></div>
      <div class="row"><label>Interval scan (detik, 5–300)</label><input class="txt" style="width:120px" id="w-int" type="number" min="5" max="300"></div>
      <div class="row"><label>Warna baris pending di tabel BO</label><input class="txt" style="width:220px" id="w-warna"><button class="btn sm ghost" id="w-warna-def">Default</button></div>
      <div class="row"><label>Auto confirm baris double confirm</label><input type="checkbox" id="w-cdbl" disabled style="width:16px;height:16px;accent-color:#8b5cf6"><span class="hint" style="margin:0">Dikunci OFF: baris double confirm nggak pernah di-confirm (auto maupun manual). Cuma di-auto reject kalau REFUND.</span></div>
      <button class="btn sm" id="w-save-s">💾 Simpan</button> <span class="ok-msg" id="w-msg-s">Tersimpan!</span>
    </div>
  </section>

  <section class="view" data-view="reasons">
    <div class="pnl"><div class="ph"><div><h3>Alasan Reject</h3><small>Diambil langsung dari form reject BO · klik untuk jadikan alasan default</small><div class="hint" id="w-opsi-info" style="margin:2px 0 0"></div></div><span class="grow"></span><button class="btn sm ghost" id="w-opsi-reload" type="button">⟳ Muat ulang dari BO</button></div><div class="rlist" id="w-rlist"></div></div>
  </section>

  <section class="view" data-view="stats">
    <div class="pnl"><div class="ph"><h3>Statistik (31 hari terakhir)</h3></div>
      <table><thead><tr><th>Tanggal</th><th>Confirm</th><th>Reject</th><th>Total</th></tr></thead><tbody id="w-stat"></tbody></table></div>
  </section>

  <section class="view" data-view="help">
    <div class="pnl"><div class="ph"><h3>Bantuan</h3></div>
      <div style="line-height:1.8;color:#cfcbef">
      • Klik <b>Stopped / Running</b> di kanan atas untuk Start / Stop. Tabel BO di-<b>Search tiap 5 detik</b> (bisa diganti di Pengaturan), dan <b>proses jalan real-time</b>: tiap tabel BO berubah (habis Search / habis confirm / BO refresh sendiri) langsung dibaca & diproses.<br>
      • <b>Mode Confirm</b> (panel Auto Confirm): <b>Centang</b> = banyak WD dikirim sekaligus lewat checkbox · <b>Satu per satu</b> = klik tombol Confirm BO lalu pilih Payment Gateway (qrishoki), nggak pernah Manual.<br>
      • Tombol <b>⬆ Update</b>: cek versi terbaru di GitHub (otomatis dicek tiap halaman dibuka, tombolnya kedip kuning kalau ada versi baru). Klik → versi baru langsung kepasang <b>tanpa refresh</b> (nunggu proses yang lagi jalan selesai dulu; kalau tadi Running, otomatis Start lagi).<br>
      • Gateway cuma ada di salah satu kotak: <b>Auto Confirm</b> atau <b>Blokir (Auto Reject)</b>. Hilangkan centang untuk memindahkan.<br>
      • Auto Confirm cuma memproses WD yang nominalnya di antara Min &amp; Max. Sisanya dibiarkan pending.<br>
      • <b style="color:#4ade80">Anti Manual</b>: semua confirm SELALU lewat Payment Gateway (mis. qrishoki). Kalau PG-nya nggak kebaca, WD dibiarkan pending — nggak pernah dikirim sebagai Manual.<br>
      • WD <b style="color:#f87171">DOUBLE CONFIRM</b> nggak pernah di-confirm (auto maupun Confirm Terpilih).<br>
      • <b style="color:#f472b6">NEW MEMBER</b> (badge <b>First Time</b> di BO = WD pertama member): saklar <b>Proses NEW MEMBER</b> di panel Auto Confirm. OFF = nggak di-auto confirm / auto reject &amp; nggak ikut tombol Confirm ≥ 2jt, dibiarkan pending. Refund tetap di-reject. Confirm Terpilih (centang manual) tetap bisa.<br>
      • WD <b style="color:#f87171">DOUBLE CONFIRM</b> <b>wajib dicek ke Refund Bridge</b>, walaupun gateway-nya lagi diblokir (bank gangguan): kalau <b>refund</b> → di-reject pakai Alasan Reject Refund (Auto reject refund harus ON); kalau <b>bukan refund</b> / bridge OFF / bridge error → dibiarkan pending (manual).<br>
      • Gateway yang diblokir di-reject semua (berapapun nominalnya) dengan alasan default, <b>kecuali</b> yang DOUBLE CONFIRM.<br>
      • Tombol <b style="color:#60a5fa">✓ Confirm ≥ 2jt</b>: sekali klik nyentang semua WD Rp 2.000.000 ke atas yang bisa di-confirm (bukan refund / double confirm / oren di BO / gateway diblokir), lalu minta konfirmasi sebelum dikirim lewat Payment Gateway.<br>
      • Menu <b>WD Pending</b>: centang WD lalu klik <b style="color:#4ade80">Confirm Terpilih</b> / <b style="color:#f87171">Reject Terpilih</b>. Kolom <b>No. Rekening</b> = rekening tujuan WD (klik ⧉ buat copy). Warna baris: <b style="color:#60a5fa">biru</b> = Rp 2.000.000 ke atas, <b style="color:#f87171">merah</b> = refund, <b style="color:#cbd5e1">abu</b> = bisa diproses (abu di BO), <b style="color:#fbbf24">kuning</b> = lagi diproses Payment Gateway (oren di BO, nggak disentuh kecuali refund). Transaksi Deposit di tabel nggak ikut ditampilkan.<br>
      • Baris <b style="color:#60a5fa">biru</b> otomatis nampilin win/lose per betting type + <b>TOTAL</b> + <b>TO</b> member dari Game Statement (tanggal WIB: kemarin – hari ini, ganti jam 00:00 WIB), di-cache 1 menit per member. Arahkan kursor ke "↳ x tiket" untuk detail tiket sport.<br>
      • <b>Cek Risky Level (Sport)</b> di bawah WD Pending: semua member WD pending dicek, yang ada taruhan sport otomatis dibikinin format "Hi team di bantu cek risky level" (ID agent + jenis sport). Klik <b>Copy</b> buat salin.<br>
      • <b>Account Management</b>: cari lewat baris <b>Username</b> atau baris <b>Bank</b> (nomor / nama rekening), atau klik member WD pending di tabel bawah. <b style="color:#fbbf24">💰 Saldo</b>, <b>Status</b> (On / Off) dan <b>Suspend</b> (No / Suspended) member muncul di samping username (diambil dari Account Listing, klik badge-nya untuk refresh). Bisa <b>Tambah</b>, <b>Ganti</b> (tambah yang baru lalu yang lama di-Inactive), <b>Perbaiki</b> nomor, Aktif / Nonaktif, dan <b>🗑 Delete</b> rekening. Bank / E-Wallet dipilih lewat tombol (yang QRIS nggak ditampilkan). Sebelum Tambah / Ganti, nomor dicek dulu: kalau <b style="color:#f87171">sudah terdaftar pada ID lain</b>, proses dibatalkan dan member itu ditampilkan. Setelah Tambah, data dibaca ulang — kalau rekening baru nggak masuk, statusnya Gagal dan rekening lama nggak dinonaktifkan. Nomor yang sama di provider beda (mis. DANA &amp; LINKAJA) tetap boleh di member yang sama. Tambah / Ganti / Perbaiki / Delete sekarang nunggu respon BO (bukan jeda tetap) dan tabel rekening di-refresh lewat ajax tanpa reload halaman. Tombol ⧉ di sebelah username / ID buat copy. <b>Member ID</b> (Agent ID dari Account Listing) bisa diklik untuk buka <b>Member details</b> di tab baru.<br>
      • <b>💸 Adjust Deposit</b> → <b>Deposit Biasa</b>: paste baris transaksi (boleh banyak), klik <b>Filter</b>, cek tabelnya, lalu <b>Submit &amp; Confirm</b>. Username (kolom setelah tanggal) yang dimasukin ke Admin Deposit. Sender Fund Account = rekening pertama member, Bank = QRISHOKI (bisa diganti), Promotion dilewati, nominal &amp; Reference No dari baris yang di-paste. Setelah submit, transaksinya dicari di tabel Instant Transaction lalu otomatis di-<b>Confirm</b>. Reference yang udah pernah di-submit ditolak. <b>Manual Adjustment</b>: centang Adjustment dulu, baru isi jumlah + reason, submit, confirm. <b>Adjust Withdrawal</b>: Admin Withdrawal → Wallet Type → centang Adjustment → Withdraw Amount + Reason → submit → confirm.<br>
      • Tombol <b>CS Tools</b> (Reset Password, Buka Kunci, Kunci, Reset PIN, Ganti Nama, Pengaturan) ada di bawah nama member. Semua jalan di belakang layar dan dicatat di Log. Account Listing-nya udah disiapin duluan pas member dipilih, jadi tombolnya langsung jalan.<br>
      • <b>🔒 Kunci</b> = Status <b>Off</b> + Suspend <b>Suspended</b>. <b>🔓 Buka Kunci</b> = Status <b>On</b> + Suspend <b>No</b>. Sebelum jalan, Status &amp; Suspend member dicek dulu ke Account Listing (kalau udah sesuai, nggak diproses lagi). Sesudah simpan, dicek ulang — kalau Suspend di BO belum berubah, ditandai Gagal di Log.<br>
      • Klik <b>username</b> di WD Pending untuk buka member details di tab baru.<br>
      • Tombol <b>—</b> / <b>✕</b> cuma menyembunyikan dashboard; script tetap jalan. Buka lagi lewat tombol kiri bawah. Tiap halaman dibuka / di-refresh, dashboard mulai ketutup (cuma tombol kiri bawah) — klik tombolnya buat buka.<br>
      • <b>Refund &amp; status qrishoki</b>: sumber bisa dipilih — <b>Qrishoki langsung</b> (tab BO ngambil data qrishoki sendiri pakai login qrishoki di Chrome ini, tab qrishoki nggak perlu dibuka), <b>Tab qrishoki kebuka</b> (buka linkpembayaran.online di Chrome ini &amp; biarin kebuka, datanya dioper ke tab BO instan), atau <b>Bridge lokal</b>. Dua mode qrishoki: 100 WD terbaru dicek <b>tiap 1 detik</b> (Pending / Refund baru langsung kebaca) + cek lengkap kemarin–hari ini tiap 30 detik.<br>
      • <b>Tab qrishoki</b> (linkpembayaran.online): tiap baris Withdraw Report dapet badge status BO (<b>✓ REJECTED DI BO</b> / <b>✓ CONFIRMED DI BO</b> / <b>⏳ … DI BO</b>). Baris merah kedip = qrishoki masih Pending tapi BO udah Rejected. Tab BO harus kebuka.<br>
      • <b>🔒 Auto suspend</b> (panel Refund): qrishoki masih Pending / Processing tapi di BO udah Rejected → dicek ulang dua-duanya. Lalu dicek di halaman <b>Transaction</b> (kemarin–hari ini): kalau udah <b>ditarik</b> (Adjustment Debit Confirmed, Notes ada <b>PENDING</b>, nominal sama) → <b>nggak di-suspend</b>. Kalau belum ditarik / nominal nggak pas → akun dikunci (Status Off + Suspended) &amp; dicek ulang. Kalau gagal, Log nulis "kunci manual!".<br>
      • <b>Confirm &amp; reject jalan di belakang layar</b> lewat request langsung ke BO (sama dengan pilih Payment Gateway di modal), beberapa barengan, jadi tabel tetap di-Search walau lagi proses. Baris refund ditandai merah, nggak pernah di-confirm, dan langsung di-reject kalau Auto reject refund ON — termasuk WD DOUBLE CONFIRM dan yang barusan di-confirm lalu balik jadi Need Double Confirm.<br>
      • Daftar alasan reject diambil langsung dari form reject BO <b>situs yang lagi dipakai</b> (disimpan per domain, dicek ulang tiap 10 menit, atau klik <b>Muat ulang dari BO</b> di menu Alasan Reject). Alasan bertanda ⚠ nggak ada di BO dan nggak bakal dipakai.<br>
      • Urutan aturan: Double confirm (cek refund) → Refund → Gateway diblokir → Auto confirm.<br>
      • Kalau sesi BO habis, script otomatis berhenti. Login ulang lalu Start lagi.
      </div></div>
  </section>
</main>`;
// v2.54.0: halaman baru dibuka / refresh -> dashboard ketutup, cuma tombol "WD Manager · Running/Stopped" di kiri bawah.
// Klik tombolnya baru dashboard kebuka. Update tanpa refresh (⬆ Update) -> ikut keadaan sebelumnya (tadi kebuka tetap kebuka).
const awalTerbuka = !!env.terbuka; env.terbuka = false;
if(!awalTerbuka) root.classList.add('hide');
// v3.3.9: plugin tooltip bawaan BO ikut nangkep title= di dashboard. Baris digambar ulang waktu tooltip-nya lagi tampil -> tulisannya
//   ketinggalan & numpuk di halaman BO. Event hover / fokus dari dalam dashboard nggak diterusin ke plugin BO (tooltip biasa Chrome tetap muncul).
['mouseover','mouseout','mouseenter','mouseleave','focusin','focusout'].forEach(t=>root.addEventListener(t, e=>e.stopPropagation(), true));
document.body.appendChild(root);

const fab=document.createElement('div');
fab.id='wdm-fab'; fab.innerHTML='<span class="dot" id="wdm-fab-dot"></span><span id="wdm-fab-t">WD Manager</span>';
if(!awalTerbuka) fab.style.display='flex';
document.body.appendChild(fab);
const toastEl=document.createElement('div'); toastEl.id='wdm-toast'; document.body.appendChild(toastEl);
let toastT=null;
function toast(t){ toastEl.textContent=t; toastEl.style.display='block'; clearTimeout(toastT); toastT=setTimeout(()=>toastEl.style.display='none',2500); }

// ===== RENDER =====
let ROWS=[], page=1;
const PILIH=new Set();   // key baris yang dicentang
let PAGE_KEYS=[];

function renderGw(){
  const box=mode=>{
    const list=ALL_OPTS.filter(o=>cfg.mode[o.k]===mode);
    return list.length ? list.map(o=>`<label class="gw"><input type="checkbox" data-gw="${esc(o.k)}" data-from="${mode}" checked>${esc(o.k)}${mode!=='biarin'?`<button type="button" class="gwb" data-biarin="${esc(o.k)}" title="Biarin: nggak di-confirm, nggak di-reject (pending)">⏸</button>`:''}</label>`).join('')
      : `<div class="empty">${mode==='confirm'?'Nggak ada gateway Auto Confirm':mode==='reject'?'Tidak ada gateway diblokir':'Tidak ada gateway dibiarin'}</div>`;
  };
  $('#w-gw-c').innerHTML=box('confirm');
  $('#w-gw-r').innerHTML=box('reject');
  $('#w-gw-b').innerHTML=box('biarin');
  const src=$('#w-gw-src');
  if(src) src.textContent = GW_SRC==='BO' ? `Daftar bank / e-wallet dari BO web ini (${ALL_OPTS.length}).`
    : GW_SRC==='simpanan' ? `Daftar bank / e-wallet dari simpanan BO web ini (${ALL_OPTS.length}).`
    : '⚠ Filter Bank BO nggak kebaca — pakai daftar cadangan.';
  uiAman(uiBank);
}
function onGwChange(e){
  const t=e.target; if(!t.dataset.gw || t.checked) return;
  const k=t.dataset.gw, ke=t.dataset.from==='confirm'?'reject':'confirm';
  cfg.mode[k]=ke; saveCfg(); renderGw(); renderPending();
  log('info', ke==='reject' ? `Gateway ${k} diblokir → Auto Reject (double confirm tetap cek refund)` : `Gateway ${k} normal → Auto Confirm`);
}
// v2.76.0: tombol ⏸ di tiap gateway -> pindah ke Biarin (pending, nggak di-confirm / di-reject)
function onGwBiarin(e){
  const b=e.target.closest('.gwb'); if(!b) return;
  e.preventDefault(); e.stopPropagation();
  const k=b.dataset.biarin; if(!k) return;
  cfg.mode[k]='biarin'; saveCfg(); renderGw(); renderPending();
  log('info', `Gateway ${k} di-BIARIN → dibiarkan pending (nggak di-confirm / di-reject, refund tetap di-reject)`);
}
['#w-gw-c','#w-gw-r','#w-gw-b'].forEach(id=>{ $(id).addEventListener('change', onGwChange); $(id).addEventListener('click', onGwBiarin); });

function isiSelect(sel, pilih){
  sel.innerHTML='';
  const list=daftarAlasan().slice();
  if(!list.length){
    const o=document.createElement('option');
    o.value=pilih||''; o.textContent='⏳ Alasan belum dimuat dari BO'; o.selected=true;
    sel.appendChild(o); return;
  }
  if(pilih && !list.includes(pilih)) list.unshift(pilih);
  list.forEach(r=>{
    const o=document.createElement('option');
    const ok=alasanValid(r);
    o.value=r; o.textContent=(ok?'':'⚠ ')+(r.length>60?r.slice(0,57)+'...':r); o.title=ok?r:r+' (nggak ada di form BO)';
    if(r===pilih) o.selected=true;
    sel.appendChild(o);
  });
}
function isiRemark(){
  isiSelect($('#w-remark'), cfg.remark);
  isiSelect($('#w-rfremark'), cfg.refundRemark);
  isiSelect($('#w-mremark'), cfg.manualRemark);
  if($('#w-qg-rm')) isiSelect($('#w-qg-rm'), cfg.qhGagalRemark);
  $('#w-rlist').innerHTML=OPSI_BO.length
    ? OPSI_BO.map(r=>`<div data-r="${esc(r)}" class="${r===cfg.remark?'act':''}">${esc(r)}</div>`).join('')
    : '<div class="empty" style="cursor:default;border:0">Belum ada alasan dari BO. Tunggu ada WD pending, lalu klik "Muat ulang dari BO".</div>';
  renderOpsiInfo();
}
function renderOpsiInfo(){
  const el=$('#w-opsi-info'); if(!el) return;
  el.textContent = OPSI_BO.length
    ? `${OPSI_BO.length} alasan dari ${location.host} · dimuat ${OPSI_T?tglKey(new Date(OPSI_T)).split('-').reverse().join('/')+' '+jam(new Date(OPSI_T)):'-'}`
    : `Belum dimuat dari ${location.host}`;
}
$('#w-remark').addEventListener('change', e=>{ cfg.remark=e.target.value; saveCfg(); isiRemark(); renderPending(); });
$('#w-rfremark').addEventListener('change', e=>{ cfg.refundRemark=e.target.value; saveCfg(); renderPending(); });
$('#w-mremark').addEventListener('change', e=>{ cfg.manualRemark=e.target.value; saveCfg(); });
$('#w-qg-rm').addEventListener('change', e=>{ cfg.qhGagalRemark=e.target.value; saveCfg(); renderPending(); log('info','Alasan reject GAGAL PG: '+cfg.qhGagalRemark); });
$('#w-qg-on').checked=!!cfg.qhGagalOn;
$('#w-qg-on').addEventListener('change', e=>{
  if(e.target.checked && !PW.confirm('Nyalain Auto reject GAGAL PG?\n\nWD yang udah dikirim ke Payment Gateway tapi balik abu-abu / putih dan nggak ada di qrishoki bakal langsung di-reject pakai alasan:\n'+cfg.qhGagalRemark)){ e.target.checked=false; return; }
  cfg.qhGagalOn=e.target.checked; saveCfg(); renderPending(); log('info','Auto reject GAGAL PG '+(cfg.qhGagalOn?'ON':'OFF'));
});
$('#w-rf-on').addEventListener('change', async e=>{ cfg.refundOn=e.target.checked; saveCfg(); log('info','Cek refund '+(cfg.refundOn?'ON':'OFF — double confirm nggak bisa dicek, dibiarkan pending')); await bridgeSync(); tandaiRefund(); renderPending(); renderRefund(); });
$('#w-rf-src').addEventListener('change', async e=>{ cfg.refundSrc=e.target.value; MQ.tFast=0; MQ.tFull=0; feedSig=''; bridgeErr=''; saveCfg(); log('info','Sumber refund: '+({bridge:'Bridge lokal', tab:'Tab qrishoki kebuka', chrome:'Qrishoki langsung'})[cfg.refundSrc]); await bridgeSync(); tandaiRefund(); renderPending(); renderRefund(); });
function tampilSesiQH(teks, warna){
  const el = $('#w-qs-st'); if(!el) return;
  const lain = qhPakaiLain();
  if($('#w-qs-pakai')) $('#w-qs-pakai').value = lain ? 'lain' : 'biasa';
  if($('#w-qs-box')) $('#w-qs-box').style.display = lain ? '' : 'none';
  if($('#w-qs-del')) $('#w-qs-del').style.display = qhSesiAda() ? '' : 'none';
  el.textContent = teks != null ? teks : (!lain ? '· pakai login Chrome ini' : qhSesiAda() ? '· sesi profile lain aktif' : '· sesi belum ditempel');
  el.style.color = warna || (!lain ? '#94a3b8' : qhSesiAda() ? '#4ade80' : '#fbbf24');
}
async function qhGantiSumber(){
  MQ.tFast = 0; MQ.tFull = 0; bridgeErr = '';
  if(qhSbPakai() === 'ikut') sbQsReset();   // v2.65.0: Settlement "ikut panel Refund" -> ikut pindah
  await bridgeSync(); tandaiRefund(); renderPending(); renderRefund();
}
$('#w-qs-pakai').addEventListener('change', async e=>{
  qhPakaiSimpan(e.target.value); tampilSesiQH();
  log('info', 'Login qrishoki ' + location.host + ': ' + (e.target.value === 'lain' ? 'Profile lain (sesi tempel)' + (qhSesiAda() ? '' : ' — sesi belum ditempel') : 'Chrome ini (biasa)'));
  await qhGantiSumber();
});
tampilSesiQH();
$('#w-qs-save').addEventListener('click', async ()=>{
  const sesi = rapikanSesi($('#w-qs-in').value);
  if(!sesi){ tampilSesiQH('· isi cookie kosong / format salah', '#f87171'); return; }
  const b = $('#w-qs-save'); b.disabled = true; tampilSesiQH('· ngetes...', '#fbbf24');
  try{
    const nama = await tesSesiQH(sesi);
    qhSesiSimpan(sesi); qhPakaiSimpan('lain'); $('#w-qs-in').value = '';
    tampilSesiQH('· sesi profile lain aktif (' + nama + ')');
    log('info', 'Sesi qrishoki tempel aktif buat ' + location.host, String(nama));
    if(cfg.refundSrc !== 'chrome'){ cfg.refundSrc = 'chrome'; saveCfg(); $('#w-rf-src').value = 'chrome'; log('info', 'Sumber refund: Qrishoki langsung (pakai sesi tempel)'); }
    feedSig = ''; await qhGantiSumber();
  }catch(e){ tampilSesiQH('· gagal: ' + e.message, '#f87171'); }
  finally{ b.disabled = false; }
});
$('#w-qs-del').addEventListener('click', async ()=>{
  qhSesiSimpan(''); qhPakaiSimpan('biasa');
  $('#w-qs-in').value = ''; tampilSesiQH(); log('info', 'Sesi qrishoki tempel ' + location.host + ' dihapus — balik pakai login qrishoki di Chrome ini');
  await qhGantiSumber();
});
$('#w-sus-auto').addEventListener('change', e=>{ cfg.autoSuspend=e.target.checked; saveCfg(); log('info','Auto suspend (qrishoki pending + BO rejected) '+(cfg.autoSuspend?'ON':'OFF')); });
$('#w-rf-auto').addEventListener('change', e=>{ cfg.refundAuto=e.target.checked; saveCfg(); renderPending(); renderRefund(); log('info','Auto reject refund '+(cfg.refundAuto?'ON':'OFF')); });
function renderRefund(){
  if(appStop) return;
  if(!$('#w-rf-on')) return;
  $('#w-rf-on').checked=cfg.refundOn; $('#w-rf-auto').checked=cfg.refundAuto; $('#w-sus-auto').checked=cfg.autoSuspend; $('#w-rf-src').value=cfg.refundSrc;
  const n=ROWS.filter(r=>r.refund).length, nDblRf=ROWS.filter(r=>r.refund && r.dbl).length;
  $('#w-rf-n').textContent=n;
  $('#w-rf-now').style.display = n ? '' : 'none';
  const umurQH = cfg.refundSrc==='tab' && !tabCadangan ? ((bacaFeed()||{}).t ? Date.now()-bacaFeed().t : null) : MQ.umur();
  const src = cfg.refundSrc==='bridge' ? 'bridge' : (cfg.refundSrc==='tab' ? (tabCadangan ? 'qrishoki langsung (tab qrishoki mati, cadangan otomatis)' : 'tab qrishoki') : qhSesi() ? 'qrishoki · sesi tempel' : 'qrishoki')+' (kemarin–hari ini WIB'+(umurQH!=null && umurQH<6e4 ? ' · update '+Math.round(umurQH/1000)+' dtk lalu' : '')+')';
  $('#w-rf-info').innerHTML = !cfg.refundOn ? 'Cek refund dimatikan — double confirm nggak bisa dicek refund'
    : bridgeErr ? `<span style="color:#f87171">${esc(namaSrc())} error: ${esc(bridgeErr)} — ${esc(saranSrc())}</span>`
    : `${REFUND_IDS.size} ID refund di ${src} · <b style="color:#fca5a5">${n}</b> cocok di tabel BO`+(nDblRf?` (${nDblRf} double confirm)`:'');
}
$('#w-rlist').addEventListener('click', e=>{
  const d=e.target.closest('[data-r]'); if(!d) return;
  cfg.remark=d.dataset.r; saveCfg(); isiRemark(); toast('Alasan default diganti');
});
$('#w-opsi-reload').addEventListener('click', async e=>{
  const b=e.currentTarget; b.classList.add('busy');
  try{
    if(!ROWS.some(x=>x.rejectUrl) && !isRunning){ ROWS=scan(); }
    toast(await muatOpsiBO(true) || 'Alasan reject udah terbaru');
  } finally { b.classList.remove('busy'); }
});

function renderToggle(){
  $('#w-tg-c').checked=cfg.autoConfirm; $('#w-tg-r').checked=cfg.autoReject; $('#w-cmode').value=cfg.confirmMode;
  $('#w-c-on').textContent=cfg.autoConfirm?'ON':'OFF';
  $('#w-r-on').textContent=cfg.autoReject?'ON':'OFF';
}
$('#w-cmode').addEventListener('change', e=>{ cfg.confirmMode=e.target.value; saveCfg(); renderPending(); log('info','Mode confirm: '+(cfg.confirmMode==='satu'?'Satu per satu (tombol Confirm → Payment Gateway)':'Centang (sekaligus)')); });
$('#w-tg-c').addEventListener('change', e=>{ cfg.autoConfirm=e.target.checked; saveCfg(); renderToggle(); renderPending(); log('info','Auto Confirm '+(cfg.autoConfirm?'ON':'OFF')); });
$('#w-tg-r').addEventListener('change', e=>{ cfg.autoReject=e.target.checked; saveCfg(); renderToggle(); renderPending(); log('info','Auto Reject '+(cfg.autoReject?'ON':'OFF')); });

function planBadge(p){
  if(p.a==='confirm') return '<span class="bd pc">→ Confirm</span>';
  if(p.a==='reject') return `<span class="bd pr" title="${esc(p.alasan||'')}">→ Reject${p.src==='refund'?' (refund)':''}</span>`;
  return `<span class="bd pm" title="${esc(p.why)}">Manual · ${esc(p.why)}</span>`;
}
function jamSaja(w){ const m=String(w).match(/\d{1,2}:\d{2}(:\d{2})?/); return m?m[0]:w; }
// Warna baris (v2.20.0): refund = merah, >= 2 juta = biru, oren di BO (lagi diproses PG) = kuning, abu di BO (bisa diproses) = abu
function warnaBaris(r){
  if(r.refund) return 'rw-red';
  if(r.nominal!=null && r.nominal>=BATAS_BIRU) return 'rw-blue';
  if(r.bo==='kuning') return 'rw-yellow';
  return 'rw-gray';
}
function badgeSport(r){
  const d=WL.get(playerIdDari(r.key));
  return d && d.st==='ok' && d.adaSport ? '<span class="bd sp">SPORT</span> ' : '';
}

// v2.91.0 COPY CEK WD: WD pending >= 2 juta. Nama web sama kayak Settlement berjalan (WEB: …, bisa diganti manual di situ).
//   satu : "CEK WD - MEGA338\nryanh1212 - 3.500.000"
//   semua: "CEK WD (2 WD) MEGA338\nKomang86 - 30.000.000\nZLEE2026 - 40.000.000"
const cwdList = () => ROWS.filter(r => (r.nominal || 0) >= BATAS_BIRU);
const cwdWeb = () => { try{ return sbWeb().nama || ''; }catch(e){ return ''; } };
const cwdBaris = r => (r.user || '-') + ' - ' + (formatRibuan(r.nominal) || '0');
const cwdSatu = r => 'CEK WD - ' + cwdWeb() + '\n' + cwdBaris(r);
const cwdSemua = L => 'CEK WD (' + L.length + ' WD) ' + cwdWeb() + '\n' + L.map(cwdBaris).join('\n');
function renderCopyWd(){
  const L = cwdList(), web = cwdWeb();
  $('#w-cwd-n').textContent = '(' + L.length + ')';
  $('#w-cwd-info').innerHTML = 'WEB: <b style="color:#fff">' + esc(web || '⚠ belum kebaca — isi di Settlement berjalan (klik WEB)') + '</b>';
  $('#w-cwd-all').disabled = !L.length;
  $('#w-cwd-body').innerHTML = L.length ? L.map(r => `<tr><td><b>${esc(r.user || '-')}</b></td><td><pre style="margin:0;white-space:pre-wrap;font:12px ui-monospace,monospace">${esc(cwdSatu(r))}</pre></td><td><button class="btn sm ghost" data-cwd="${esc(r.key)}">⧉ Copy</button></td></tr>`).join('')
    : '<tr><td colspan="3" class="empty">Nggak ada WD pending ≥ Rp 2.000.000</td></tr>';
}
// v2.93.0 WD MANUAL: salin / kirim data WD pending ke sheet buat ditransfer manual.
// v2.94.0: pilih bank MANUAL per web. Bank yang lagi Auto Confirm PG (cfg.mode = confirm + Auto Confirm ON) tetap lewat PG.
//   v2.95.0: yang DITULIS cuma K–U (baris BO, No. s/d Debit). ID (B), NOMINAL (G), STATUS (J) = kolom sheet sendiri, cuma DIBACA & ditampilin.
//   Langkah berikutnya (nanti): STATUS SUCCESS -> auto confirm Manual, invalid -> reject.
const WM_PILIH = new Set();
const WM_HURUF = ['K','L','M','N','O','P','Q','R','S','T','U'];
const WM_LIHAT = [['B','ID'],['G','NOMINAL'],['J','STATUS']];   // dibaca dari sheet (baris yang sama), cuma ditampilin
const WM_JUDUL_BO = ['No.','Transaction Date','Transaction ID','Account Name','Username','Ref No','Fund Method','Bank Details','Status','Receipt','Debit'];
const WMS_KEY = 'wdm_wm_sheet';
const wmsAll = () => { try{ return GM_getValue(WMS_KEY, {}) || {}; }catch(e){ return {}; } };
const wmsCfg = () => Object.assign({link:'', on:false, manual:[], filter:'manual'}, wmsAll()[location.host] || {});
const wmsSet = o => { const a = wmsAll(); a[location.host] = Object.assign(wmsCfg(), o); try{ GM_setValue(WMS_KEY, a); }catch(e){} };
const wmRek = r => {   // Account Name BO = "NAMA / BANK"
  const t = String(r.rekNama || ''), i = t.lastIndexOf('/');
  return i < 0 ? {nama: t.trim(), bank: String(r.metodeTxt || '').trim()} : {nama: t.slice(0, i).trim(), bank: t.slice(i + 1).trim() || String(r.metodeTxt || '').trim()};
};
const wmPG = k => !!(k && cfg.autoConfirm && cfg.mode[k] === 'confirm');   // bank ini lagi auto confirm lewat PG
const wmBlok = r => {
  if(r.dbl) return 'DOUBLE CONFIRM';
  if(r.refund || REFUND_IDS.has(normTid(r.trx))) return 'REFUND';
  try{ const t = wbTahan(r); if(t) return t; }catch(e){}
  return '';
};
const wmPlan = r => { try{ return rencana(r); }catch(e){ return {a:'manual', why:'-'}; } };
// alasan WD ini NGGAK dimanualin ('' = masuk manual)
const wmKenapa = r => {
  if(diSheetManual(r)) return '';
  const b = wmBlok(r); if(b) return '⛔ ' + b;
  if(!r.gw) return 'bank nggak dikenal';
  if(!wmsCfg().manual.includes(r.gw)) return 'bank bukan MANUAL';
  if(wmPG(r.gw)) return '⚡ diproses PG (Auto Confirm)';
  if(r.bo === 'kuning') return '⚡ lagi diproses PG (oren di BO)';
  const p = wmPlan(r); if(p.a !== 'manual') return 'auto ' + p.a;
  return '';
};
const wmManual = r => !wmKenapa(r);
const wmList = () => (($('#w-wm-f') || {}).value || 'manual') === 'semua' ? ROWS.slice() : ROWS.filter(r => wmManual(r) || diSheetManual(r));
const wmBersih = v => String(v == null ? '' : v).replace(/\s+/g, ' ').trim();
const wmTabel = () => { const t = cariTabel(); if(!t) return null; const k = kolom(t); return (k && k.debit >= 0) ? {t, k} : null; };
const wmSel = (r, T) => {   // 11 sel: K–U baris BO (No. s/d Debit)
  const e = ROWEL.get(r.key); let bo;
  if(T && e && e.tr && e.tr.isConnected) bo = [...e.tr.children].slice(0, T.k.debit + 1).map(td => wmBersih(td.innerText));
  else bo = [ROWS.indexOf(r) + 1 || '', r.waktu, r.trx, r.rekNama ? r.rekNama + ' ' + (r.rek || '') : r.rek, (r.first ? 'First Time ' : '') + (r.user || ''), '', r.metodeTxt,
    wmRek(r).nama + ' ' + (r.rek || ''), r.statusTxt, '', r.nominal == null ? '' : Number(r.nominal).toLocaleString('en-US', {minimumFractionDigits: 2})].map(wmBersih);
  while(bo.length < 11) bo.push(''); bo.length = 11;
  return bo;
};
const wmTeks = L => { const T = wmTabel(); return (($('#w-wm-head') || {}).checked ? WM_JUDUL_BO.join('\t') + '\n' : '') + L.map(r => wmSel(r, T).join('\t')).join('\n'); };

// ---- kirim ke Google Sheet (Sheets API + akun robot, scope tulis). TANPA Apps Script.
const wmsParse = l => { const m = String(l || '').match(/\/spreadsheets\/d\/([a-zA-Z0-9_-]{20,})/), g = String(l || '').match(/[#&?]gid=(\d+)/); return m ? {sid:m[1], gid: g ? g[1] : null} : null; };
let wmsTok = null, wmsJalan = false, wmsT = 0, wmsMsg = '', wmsTab = null;
// v2.94.1: kunci robot dari panel mana aja: 📒 Cek Buku ('wdm_buku_sa') atau 📒 Buku vs BO ('clvb_buku_sa')
const wmsSa = () => { for(const k of ['wdm_buku_sa', 'clvb_buku_sa']){ try{ const j = GM_getValue(k, null); if(j && j.client_email && j.private_key) return j; }catch(e){} } return null; };
const WM_STAT = new Map();   // TID -> {row, id (B), nominal (G), status (J)} dari sheet
async function wmsAkses(sa){
  if(wmsTok && wmsTok.email === sa.client_email && wmsTok.exp > Date.now() + 60e3) return wmsTok.t;
  const pem = sa.private_key.replace(/-----[^-]+-----/g, '').replace(/\s+/g, '');
  const der = Uint8Array.from(atob(pem), c => c.charCodeAt(0));
  const key = await crypto.subtle.importKey('pkcs8', der.buffer, {name:'RSASSA-PKCS1-v1_5', hash:'SHA-256'}, false, ['sign']);
  const now = Math.floor(Date.now() / 1000), aud = sa.token_uri || 'https://oauth2.googleapis.com/token';
  const isi = bkB64u(JSON.stringify({alg:'RS256', typ:'JWT'})) + '.' + bkB64u(JSON.stringify({iss:sa.client_email, scope:'https://www.googleapis.com/auth/spreadsheets', aud, iat:now, exp:now + 3600}));
  const jwt = isi + '.' + bkB64u(await crypto.subtle.sign('RSASSA-PKCS1-v1_5', key, new TextEncoder().encode(isi)));
  const j = await bkGm({method:'POST', url:aud, headers:{'Content-Type':'application/x-www-form-urlencoded'},
    data:new URLSearchParams({grant_type:'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion:jwt}).toString()});
  if(!j || !j.access_token) throw new Error('akun robot ditolak Google (kunci salah / dihapus?)');
  wmsTok = {t:j.access_token, exp:Date.now() + (j.expires_in || 3600) * 1000, email:sa.client_email};
  return wmsTok.t;
}
function wmsInfo(){
  const el = $('#w-wm-sst'); if(!el) return;
  const c = wmsCfg(), sa = wmsSa();
  el.innerHTML = (c.on ? '<b style="color:#4ade80">ON</b>' : '<b style="color:#9a96c0">OFF</b>') + ' · '
    + (sa ? 'robot: <b style="color:#fff">' + esc(sa.client_email) + '</b> (share sheet ke email ini sebagai Editor)' : '<b style="color:#f87171">⚠ belum ada 🔑 Akun robot</b> — isi dulu di Selisih → 📒 Buku vs BO → 🤖 Akun robot')
    + (wmsTab ? ' · tab <b style="color:#fff">' + esc(wmsTab.title) + '</b>' : '') + (wmsMsg ? '<br>' + wmsMsg : '');
}
// v2.99.0 JALUR CEPAT: ada WD baru -> langsung (nggak nunggu jadwal): baca K:M aja (baris terakhir + TID yang udah ada) -> tempel
//   -> cek warna baris baru -> BOT + confirm MANUAL langsung nyusul. Nggak ada WD baru -> baca A:U (status B/G/J + warna) tiap 5 dtk.
//   Kena limit Google (429 / quota) -> jeda 30 dtk.
let wmsLagi = false, wmsTunda = 0;
async function wmsKirim(paksa){
  const c = wmsCfg();
  if(appStop || !(c.on || paksa)) return;
  const L = WM_PD.st ? [] : ROWS.filter(r => wmManual(r) && r.trx && !diSheetManual(r) && wmBoleh(r));   // v3.0.0: lagi pindah -> nggak nempel WD baru
  if(wmsJalan){ if(L.length || paksa) wmsLagi = true; return; }
  if(!paksa && Date.now() < wmsTunda) return;
  const cepat = L.length > 0;
  if(!paksa && !cepat && Date.now() - wmsT < 5000) return;
  wmsJalan = true; if(!cepat) wmsT = Date.now();
  try{
    const sa = wmsSa(); if(!sa) throw new Error('belum ada 🤖 Akun robot (Selisih → 📒 Buku vs BO)');
    const x = wmsParse(c.link); if(!x) throw new Error('link Google Sheet belum diisi / salah');
    const H = {Authorization:'Bearer ' + await wmsAkses(sa), 'Content-Type':'application/json'}, api = 'https://sheets.googleapis.com/v4/spreadsheets/' + x.sid;
    if(!wmsTab || wmsTab.sid !== x.sid || wmsTab.gid !== x.gid){
      let meta;
      try{ meta = await bkGm({method:'GET', url:api + '?fields=' + encodeURIComponent('sheets.properties(sheetId,title)'), headers:H}); }
      catch(e){ throw new Error(/permission|404|not found/i.test(e.message) ? 'sheet belum di-share ke ' + sa.client_email + ' sebagai Editor' : e.message); }
      const sh = (meta.sheets || []).map(s => s.properties), t = x.gid != null ? sh.find(p => String(p.sheetId) === x.gid) : sh[0];
      if(!t) throw new Error('tab dari #gid link nggak ketemu di sheet');
      wmsTab = {sid:x.sid, gid:x.gid, title:t.title};
    }
    const q = "'" + wmsTab.title.replace(/'/g, "''") + "'";
    if(cepat){
      // --- jalur cepat: K:M aja ---
      const ada = await bkGm({method:'GET', headers:H, url:api + '/values/' + encodeURIComponent(q + '!K:M')});
      let akhir = 0;
      (ada.values || []).forEach((rw, i) => {
        if(wmBersih(rw[0])) akhir = i + 1;
        const id = normTid(rw[2]); if(!id || /^TRANSACTION$/i.test(id)) return;
        if(!WM_STAT.has(id)) WM_STAT.set(id, {row: i + 1, id: '', nominal: '', status: ''});
        if(!WM_SHEET.has(id)) WM_SHEET.set(id, Date.now());
      });
      wmsAkhir = akhir;
      const T = wmTabel(), batas = wmPdBatas();
      let baru = L.filter(r => !WM_SHEET.has(normTid(r.trx)));
      if(akhir + baru.length > batas) baru = baru.slice(0, Math.max(0, batas - akhir));   // sampai batas baris aja
      if(akhir >= batas) wmPdMulai('baris ' + akhir + ' ≥ batas ' + batas);
      if(baru.length){
        const awal = akhir + 1;
        await bkGm({method:'PUT', headers:H, url:api + '/values/' + encodeURIComponent(q + '!K' + awal) + '?valueInputOption=USER_ENTERED', data:JSON.stringify({values: baru.map(r => wmSel(r, T))})});
        const now = Date.now();
        baru.forEach((r, i) => { const id = normTid(r.trx); WM_SHEET.set(id, now); WM_STAT.set(id, {row: awal + i, id: '', nominal: '', status: '', tTulis: now});
          WM_LIST.set(id, {user: r.user, nominal: r.nominal, t: now}); });
        wmListSimpan(); wmSheetSimpan();
        try{ await wmsWarna(api, H, q, new Set(baru.map(r => normTid(r.trx)))); }catch(e){}
        { let ubah = false; baru.forEach(r => { const id = normTid(r.trx), st = WM_STAT.get(id), w = WM_LIST.get(id); if(w && st && st.merah){ w.merah = true; ubah = true; } }); if(ubah) wmListSimpan(); }
        wmsMsg = '<span style="color:#4ade80">✓ ' + stJamWIB(Date.now()) + ' WIB · ' + baru.length + ' WD ditulis ke K' + awal + ':U' + (awal + baru.length - 1) + '</span>';
        log('ok', 'WD Manual → sheet: ' + baru.length + ' WD', baru.map(r => r.user + ' ' + formatRibuan(r.nominal || 0)).join(', '));
        wmsAkhir = awal + baru.length - 1; if(wmsAkhir >= batas) wmPdMulai('baris ' + wmsAkhir + ' ≥ batas ' + batas);
      } else wmSheetSimpan();
    } else {
      // --- baca lengkap: status B / G / J + warna + bersihin yang udah SUCCESS ---
      const ada = await bkGm({method:'GET', headers:H, url:api + '/values/' + encodeURIComponent(q + '!A:U')});
      const adaId = new Set(); let akhirK = 0;
      (ada.values || []).forEach((rw, i) => {
        if(wmBersih(rw[10])) akhirK = i + 1;
        const id = normTid(rw[12]); if(!id || /^TRANSACTION$/i.test(id)) return;   // kolom M = Transaction ID
        adaId.add(id);
        WM_STAT.set(id, Object.assign(WM_STAT.get(id) || {}, {row: i + 1, id: wmBersih(rw[1]), nominal: wmBersih(rw[6]), status: wmBersih(rw[9])}));
        if(!WM_SHEET.has(id)) WM_SHEET.set(id, Date.now());
      });
      [...WM_STAT.keys()].forEach(k => { if(!adaId.has(k)) WM_STAT.delete(k); });   // baris udah dihapus dari sheet
      { let ubah = false; WM_LIST.forEach((v, k) => { const st = WM_STAT.get(k); if(wmSukses(st) || Date.now() - (v.t || 0) > 3 * 864e5){ WM_LIST.delete(k); WM_IZIN.delete(k); ubah = true; } });
        if(ubah){ wmListSimpan(); wmIzinSimpan(); } }
      wmSheetSimpan();
      try{ await wmsWarna(api, H, q); }catch(e){}
      { let ubah = false; WM_STAT.forEach((st, k) => { const w = WM_LIST.get(k); if(w && st.merah != null && !!w.merah !== !!st.merah){ w.merah = !!st.merah; ubah = true; } }); if(ubah) wmListSimpan(); }
      wmsAkhir = akhirK; if(akhirK >= wmPdBatas()) wmPdMulai('baris ' + akhirK + ' ≥ batas ' + wmPdBatas());
      wmsMsg = '✓ ' + stJamWIB(Date.now()) + ' WIB · dibaca ' + WM_STAT.size + ' WD dari sheet · baris terakhir ' + akhirK + ' / batas ' + wmPdBatas();
    }
  }catch(e){
    if(/quota|rate limit|429|too many/i.test(e.message || '')) wmsTunda = Date.now() + 30000;
    wmsMsg = '<span style="color:#f87171">⚠ ' + esc(e.message || 'gagal') + (Date.now() < wmsTunda ? ' · kena limit Google, jeda 30 dtk' : '') + '</span>';
  }finally{
    wmsJalan = false; wmsInfo(); try{ renderWdManual(true); }catch(e){}
    if(wmsCfg().cm) wmCm();
    if(wmsLagi){ wmsLagi = false; setTimeout(() => wmsKirim(), 0); }
  }
}
// detak 1 dtk: baca status tiap 5 dtk walau tabel BO lagi diem (wmsKirim yang ngatur jedanya)
setInterval(() => { try{ if(wmsCfg().on) wmsKirim(); }catch(e){} }, 1000);
// ===== v3.0.0 📦 PINDAH KE BUKU COIN (E-wallet) =====
// Sumber: tab COPY E-WALLET di sheet bot (A8 ke bawah: A TIME, B USERID, H NAME, I RECEIPT, J–P BCA WD 01–07).
//   Tujuan ditulis di COPY E-WALLET sendiri: AC1 = link buku coin, AC3 = nama tab (mis. KPS WD BOT BCA).
// Di buku coin, mulai baris pertama sesudah USER ID (E) terakhir: E USER ID · C TIME (jam aja) · G–M BCA WD 01–07 (disamain per judul)
//   · AD BANK NAME · AE RECEIPT. Baris yang USER ID + jamnya udah ada di buku coin dilewati (anti dobel).
// Syarat: semua ROBOT COMMAND (J) AUTOWD baris 11+ udah SUCCESS. FAILED -> tunggu 5 menit, lewat itu peringatan.
// Habis pindah: saldo AUTOWD (A1:B9, label BCA WD xx) dicocokin sama buku coin baris 4 (judul baris 1). Beda -> cek lagi 5 menit -> peringatan.
// Ngosongin AUTOWD belum (nanti). Selama pindah / habis pindah, WD baru nggak ditempel sampai klik ▶ Lanjut auto.
const WM_PD = {st:'', msg:'', jalan:false, tFail:0, tBeda:0, cek:null};   // st: '' | tunggu | salin | cek | selesai | beda | error
let wmsAkhir = 0;
const WM_PD_SRC = 'COPY E-WALLET', WM_PD_AUTO = 'AUTOWD';
const wmPdBatas = () => { const n = parseInt(wmsCfg().batas, 10); return n >= 20 ? n : 400; };
function wmPdMulai(alasan){
  if(WM_PD.st || !wmsCfg().pindah) return;
  WM_PD.st = 'tunggu'; WM_PD.tFail = 0; WM_PD.tBeda = 0; WM_PD.cek = null; WM_PD.msg = 'Mulai pindah: ' + alasan;
  log('info', '📦 Pindah ke buku coin dimulai', alasan + ' — WD baru stop ditempel'); wmPdRender(); setTimeout(() => wmPindah(), 0);
}
async function wmsCtx(){
  const sa = wmsSa(); if(!sa) throw new Error('belum ada 🤖 Akun robot');
  const x = wmsParse(wmsCfg().link); if(!x) throw new Error('link sheet bot belum diisi');
  const H = {Authorization:'Bearer ' + await wmsAkses(sa), 'Content-Type':'application/json'};
  return {sa, H, sid:x.sid, api:'https://sheets.googleapis.com/v4/spreadsheets/' + x.sid};
}
const wmQ = t => "'" + String(t).replace(/'/g, "''") + "'";
const colL = i => { let s = '', n = i + 1; while(n){ s = String.fromCharCode(65 + (n - 1) % 26) + s; n = Math.floor((n - 1) / 26); } return s; };
// default tujuan = link buku di 📒 Buku vs BO web ini
const wmPdLinkDef = () => { for(const k of ['clvb_buku_link', 'wdm_buku_link']){ try{ const m = GM_getValue(k, {}) || {}; if(m[location.host]) return m[location.host]; }catch(e){} } return ''; };
const WM_PD_TABS = {src: [], dst: [], dstId: ''};
async function wmPdMuat(){
  const st = $('#w-pd-st'); if(st) st.textContent = '🔄 muat daftar sheet…';
  try{
    const c = await wmsCtx(), H = c.H, f = '?fields=' + encodeURIComponent('sheets.properties(sheetId,title)');
    const m1 = await bkGm({method:'GET', headers:H, url:c.api + f});
    WM_PD_TABS.src = (m1.sheets || []).map(x => x.properties.title);
    const x2 = wmsParse(wmsCfg().pdLink || wmPdLinkDef());
    if(x2){
      try{ const m2 = await bkGm({method:'GET', headers:H, url:'https://sheets.googleapis.com/v4/spreadsheets/' + x2.sid + f}); WM_PD_TABS.dst = (m2.sheets || []).map(x => ({t:x.properties.title, gid:x.properties.sheetId})); WM_PD_TABS.dstId = x2.sid; }
      catch(e){ WM_PD_TABS.dst = []; throw new Error(/permission|404|not found/i.test(e.message) ? 'buku tujuan belum di-share ke ' + c.sa.client_email + ' (Editor)' : e.message); }
    }
    WM_PD.msg = WM_PD.st ? WM_PD.msg : '✓ daftar sheet dimuat (' + WM_PD_TABS.src.length + ' sumber · ' + WM_PD_TABS.dst.length + ' tujuan)';
  }catch(e){ WM_PD.msg = WM_PD.st ? WM_PD.msg : '<b style="color:#f87171">⚠ ' + esc(e.message || 'gagal') + '</b>'; }
  wmPdIsi(); wmPdRender();
}
function wmPdIsi(){
  const cf = wmsCfg(), s1 = $('#w-pd-src'), s2 = $('#w-pd-tab'), bk = $('#w-pd-buka'); if(!s1) return;
  const srcL = WM_PD_TABS.src.length ? WM_PD_TABS.src : [cf.pdSrc || WM_PD_SRC];
  s1.innerHTML = srcL.map(t => `<option ${t === (cf.pdSrc || WM_PD_SRC) ? 'selected' : ''}>${esc(t)}</option>`).join('');
  const dstL = WM_PD_TABS.dst.length ? WM_PD_TABS.dst : (cf.pdTab ? [{t:cf.pdTab}] : []);
  s2.innerHTML = '<option value="">— pilih sheet tujuan —</option>' + dstL.map(o => `<option ${o.t === cf.pdTab ? 'selected' : ''}>${esc(o.t)}</option>`).join('');
  const x2 = wmsParse(cf.pdLink || wmPdLinkDef()), d = dstL.find(o => o.t === cf.pdTab);
  if(x2){ bk.href = 'https://docs.google.com/spreadsheets/d/' + x2.sid + '/edit' + (d && d.gid != null ? '#gid=' + d.gid : ''); bk.style.display = ''; bk.textContent = '🔗 buka tujuan' + (cf.pdTab ? ' (' + cf.pdTab + ')' : ''); }
  else bk.style.display = 'none';
}
const wmJam = v => (String(v || '').match(/\d{1,2}:\d{2}:\d{2}/) || [''])[0].replace(/^0(\d:)/, '$1');
const wmNum = v => { if(v === '' || v == null) return 0; const n = typeof v === 'number' ? v : parseFloat(String(v).replace(/[^\d.-]/g, '')); return isNaN(n) ? 0 : n; };
const wmLbl = v => String(v || '').replace(/\s+/g, ' ').trim().toUpperCase();
async function wmPindah(){
  if(WM_PD.jalan || !WM_PD.st || ['selesai', 'error'].includes(WM_PD.st)) return;
  if(WM_PD.st === 'beda' && Date.now() - WM_PD.tBeda < 5 * 60e3) return;
  WM_PD.jalan = true;
  try{
    const c = await wmsCtx(), H = c.H;
    // 1) semua ROBOT COMMAND (J) AUTOWD harus SUCCESS
    if(WM_PD.st === 'tunggu'){
      const j = await bkGm({method:'GET', headers:H, url:c.api + '/values/' + encodeURIComponent(wmQ(WM_PD_AUTO) + '!B11:J')});
      const rw = (j.values || []).filter(r => wmBersih(r[0]));
      const gagal = rw.filter(r => /FAIL/i.test(r[8] || '')), belum = rw.filter(r => !/^SUCC?ESS?$/i.test(wmBersih(r[8])));
      if(gagal.length){
        if(!WM_PD.tFail) WM_PD.tFail = Date.now();
        const sisa = Math.ceil((5 * 60e3 - (Date.now() - WM_PD.tFail)) / 60e3);
        WM_PD.msg = sisa > 0 ? '⚠ ada ' + gagal.length + ' FAILED (' + gagal.slice(0, 5).map(r => r[0]).join(', ') + ') — nunggu ' + sisa + ' menit lagi'
          : '<b style="color:#f87171">⚠ ' + gagal.length + ' WD FAILED udah lewat 5 menit: ' + gagal.slice(0, 8).map(r => esc(r[0])).join(', ') + ' — beresin dulu di sheet</b>';
        return;
      }
      WM_PD.tFail = 0;
      if(belum.length){ WM_PD.msg = '⏳ nunggu ' + belum.length + ' WD jadi SUCCESS (' + belum.slice(0, 5).map(r => r[0]).join(', ') + ')'; return; }
      WM_PD.st = 'salin';
    }
    // 2) salin sheet sumber -> sheet tujuan (kolom dicari dari judul)
    if(WM_PD.st === 'salin'){
      WM_PD.msg = '📋 nyalin ke buku tujuan…'; wmPdRender();
      const cf = wmsCfg(), src = cf.pdSrc || WM_PD_SRC, x2 = wmsParse(cf.pdLink || wmPdLinkDef()), tab2 = cf.pdTab;
      if(!x2) throw new Error('link buku tujuan belum diisi');
      if(!tab2) throw new Error('sheet tujuan belum dipilih (klik 🔄 Muat sheet)');
      const g = opt => bkGm({method:'GET', headers:H, url:c.api + '/values/' + encodeURIComponent(wmQ(src) + '!A1:AZ') + '?valueRenderOption=' + opt});
      const [fm, un, fx] = await Promise.all([g('FORMATTED_VALUE'), g('UNFORMATTED_VALUE'), g('FORMULA')]);
      const tbl = fm.values || [], nomT = un.values || [], fxT = fx.values || [];
      // baris judul sumber: ada TIME + USERID
      const h = tbl.findIndex(r => Array.from(r || [], wmLbl).some(v => v.replace(/\s/g, '') === 'USERID') && Array.from(r || [], wmLbl).includes('TIME'));
      if(h < 0) throw new Error('judul TIME / USERID nggak ketemu di sheet ' + src);
      const hd = Array.from(tbl[h], wmLbl), ci = f => hd.findIndex(f);
      const cT = ci(v => v === 'TIME'), cU = ci(v => v.replace(/\s/g, '') === 'USERID'), cN = ci(v => v === 'NAME' || v === 'BANK NAME'), cR = ci(v => v === 'RECEIPT');
      const cB = hd.map((v, i) => /^BCA WD \d+$/.test(v) ? i : -1).filter(i => i >= 0);
      if(!cB.length) throw new Error('kolom BCA WD xx nggak ketemu di sheet ' + src);
      // tujuan: judul (USER ID, TIME, BANK NAME, RECEIPT) + label BCA WD di 6 baris pertama
      const api2 = 'https://sheets.googleapis.com/v4/spreadsheets/' + x2.sid, q2 = wmQ(tab2);
      let d0;
      try{ d0 = await bkGm({method:'GET', headers:H, url:api2 + '/values/' + encodeURIComponent(q2 + '!A1:AZ6')}); }
      catch(e){ throw new Error(/permission|404|not found/i.test(e.message) ? 'buku tujuan belum di-share ke ' + c.sa.client_email + ' sebagai Editor' : e.message); }
      const top = (d0.values || []).map(r => Array.from(r || [], wmLbl));
      const cari = f => { for(let r = 0; r < top.length; r++){ const i = top[r].findIndex(f); if(i >= 0) return {r, i}; } return null; };
      const dU = cari(v => v.replace(/\s/g, '') === 'USERID'), dT = cari(v => v === 'TIME'), dN = cari(v => v === 'BANK NAME' || v === 'NAME'), dR = cari(v => v === 'RECEIPT');
      if(!dU || !dT) throw new Error('judul USER ID / TIME nggak ketemu di 6 baris pertama ' + tab2);
      const petaB = cB.map(i => { const k = cari(v => v === hd[i]); return k ? k.i : -1; });
      if(petaB.some(i => i < 0)) throw new Error('judul ' + cB.filter((i, k) => petaB[k] < 0).map(i => hd[i]).join(', ') + ' nggak ada di ' + tab2);
      const mulai = Math.max(dU.r, dT.r) + 2;   // baris data pertama (1-based)
      const L1 = colL(Math.min(dT.i, dU.i)), L2 = colL(Math.max(dT.i, dU.i));
      const lamaR = await bkGm({method:'GET', headers:H, url:api2 + '/values/' + encodeURIComponent(q2 + '!' + L1 + mulai + ':' + L2)});
      const lama = lamaR.values || [], off = Math.min(dT.i, dU.i), sudah = new Set();
      let akhirE = mulai - 1;
      lama.forEach((r, i) => { const u = wmBersih(r[dU.i - off]); if(u){ akhirE = mulai + i; sudah.add(u.toLowerCase() + '|' + wmJam(r[dT.i - off])); } });
      const baris = [];
      tbl.slice(h + 1).forEach((r, k) => {
        const i = h + 1 + k, u = wmBersih(r[cU]); if(!u) return;
        const n = cB.map(c0 => wmNum((nomT[i] || [])[c0])); if(!n.some(v => v)) return;
        const jam = wmJam(r[cT]); if(sudah.has(u.toLowerCase() + '|' + jam)) return;
        baris.push({u, jam, n, nama: cN >= 0 ? wmBersih(r[cN]) : '', rec: cR >= 0 ? ((fxT[i] || [])[cR] || wmBersih(r[cR])) : ''});
      });
      WM_PD.dst = {api2, q2, tab2};
      if(!baris.length){ WM_PD.msg = '✓ nggak ada baris baru buat dipindah (semua udah ada di ' + esc(tab2) + ')'; WM_PD.st = 'cek'; }
      else {
        const a = akhirE + 1, z = a + baris.length - 1, kol = (i, f) => ({range: q2 + '!' + colL(i) + a + ':' + colL(i) + z, values: baris.map(b => [f(b)])});
        const data = [kol(dT.i, b => b.jam), kol(dU.i, b => b.u)];
        baris.forEach((b, j) => petaB.forEach((ci2, k) => { if(b.n[k]) data.push({range: q2 + '!' + colL(ci2) + (a + j), values: [[b.n[k]]]}); }));   // cuma sel yang ada nominalnya
        if(dN && cN >= 0) data.push(kol(dN.i, b => b.nama));
        if(dR && cR >= 0) data.push(kol(dR.i, b => b.rec));
        await bkGm({method:'POST', headers:H, url:api2 + '/values:batchUpdate', data:JSON.stringify({valueInputOption:'USER_ENTERED', data})});
        WM_PD.msg = '✓ ' + baris.length + ' WD dipindah: ' + esc(src) + ' → ' + esc(tab2) + ' baris ' + a + '–' + z;
        log('ok', '📦 Pindah: ' + baris.length + ' WD', src + ' → ' + tab2 + ' baris ' + a + '–' + z);
        WM_PD.st = 'cek';
      }
      await sleep(3000);
    }
    // 3) cek saldo AUTOWD B1:B9 vs buku coin baris 4
    if(WM_PD.st === 'cek' || WM_PD.st === 'beda'){
      const d = WM_PD.dst; if(!d) throw new Error('tujuan belum kebaca');
      const [s1, s2] = await Promise.all([
        bkGm({method:'GET', headers:H, url:c.api + '/values/' + encodeURIComponent(wmQ(WM_PD_AUTO) + '!A1:B9') + '?valueRenderOption=UNFORMATTED_VALUE'}),
        bkGm({method:'GET', headers:H, url:d.api2 + '/values/' + encodeURIComponent(d.q2 + '!A1:M4') + '?valueRenderOption=UNFORMATTED_VALUE'})]);
      const bot = new Map((s1.values || []).filter(r => /BCA WD/i.test(r[0] || '')).map(r => [wmLbl(r[0]), r[1]]));
      const r1 = ((s2.values || [])[0] || []), r4 = ((s2.values || [])[3] || []);
      const cek = [];
      r1.forEach((l, i) => { const k = wmLbl(l); if(i < 6 || !/BCA WD/.test(k) || !bot.has(k)) return;
        const b = bot.get(k), v = r4[i], ok = typeof b === 'number' && typeof v === 'number' ? Math.abs(Math.round(b) - Math.round(v)) < 1 : false;
        cek.push({k, bot: b, buku: v, ok}); });
      WM_PD.cek = cek;
      const beda = cek.filter(x => !x.ok);
      if(!cek.length) WM_PD.msg += ' · ⚠ saldo nggak bisa dicocokin (judul BCA WD nggak ketemu)';
      if(beda.length){
        if(WM_PD.st !== 'beda'){ WM_PD.st = 'beda'; WM_PD.tBeda = Date.now(); WM_PD.msg += ' · ⚠ saldo ' + beda.length + ' rekening belum pas — dicek lagi 5 menit'; }
        else { WM_PD.st = 'error'; WM_PD.msg = '<b style="color:#f87171">⚠ saldo masih beda sesudah 5 menit: ' + beda.map(x => x.k).join(', ') + ' — cek manual</b>'; log('err', '📦 Saldo AUTOWD ≠ buku coin', beda.map(x => x.k + ' ' + formatRibuan(Math.round(x.bot || 0)) + ' vs ' + formatRibuan(Math.round(x.buku || 0))).join(' · ')); }
      } else if(cek.length){ WM_PD.st = 'selesai'; WM_PD.msg += ' · ✅ saldo AUTOWD = buku coin (' + cek.length + ' rekening)'; log('ok', '📦 Saldo AUTOWD = buku coin', cek.length + ' rekening pas'); }
      else WM_PD.st = 'error';
    }
  }catch(e){
    if(/quota|rate limit|429|too many/i.test(e.message || '')){ WM_PD.msg = '⚠ kena limit Google, dicoba lagi'; }
    else { WM_PD.st = 'error'; WM_PD.msg = '<b style="color:#f87171">⚠ ' + esc(e.message || 'gagal') + '</b>'; log('err', '📦 Pindah ke buku coin gagal', e.message || ''); }
  }finally{ WM_PD.jalan = false; wmPdRender(); }
}
setInterval(() => { try{ if(WM_PD.st && !WM_PD.jalan) wmPindah(); }catch(e){} }, 5000);
const wmFmtSaldo = v => typeof v === 'number' ? (v < 0 ? '-' : '') + formatRibuan(Math.round(Math.abs(v))) : esc(v == null ? '-' : v);
function wmPdRender(){
  const bn = $('#w-pd-banner'); if(!bn) return;
  const aktif = ['tunggu', 'salin', 'cek', 'beda'].includes(WM_PD.st);
  bn.style.display = WM_PD.st ? '' : 'none';
  bn.style.background = aktif ? '#78350f' : WM_PD.st === 'selesai' ? '#14532d' : '#7f1d1d';
  bn.textContent = aktif ? '⏸ LAGI DIPINDAH MOHON TUNGGU' : WM_PD.st === 'selesai' ? '✅ UDAH DIPINDAH — WD baru masih ditahan, klik ▶ Lanjut auto' : '⚠ PINDAH BERHENTI — cek keterangan di bawah';
  $('#w-pd-st').innerHTML = (WM_PD.msg || (WM_PD.st ? '' : 'Baris terakhir AUTOWD: ' + (wmsAkhir || '-') + ' / batas ' + wmPdBatas())) ;
  $('#w-pd-go').style.display = WM_PD.st && !aktif ? '' : WM_PD.st === 'tunggu' ? '' : 'none';
  $('#w-pd-now').disabled = aktif;
  $('#w-pd-cek').innerHTML = WM_PD.cek && WM_PD.cek.length ? '<table style="max-width:560px"><thead><tr><th>Rekening</th><th style="text-align:right">Saldo AUTOWD</th><th style="text-align:right">Buku coin</th><th></th></tr></thead><tbody>'
    + WM_PD.cek.map(x => `<tr><td>${esc(x.k)}</td><td style="text-align:right">${wmFmtSaldo(x.bot)}</td><td style="text-align:right">${wmFmtSaldo(x.buku)}</td><td>${x.ok ? '<b style="color:#4ade80">✓ pas</b>' : '<b style="color:#f87171">✗ beda</b>'}</td></tr>`).join('') + '</tbody></table>' : '';
}
// merah = latar sel (atau teks) dominan merah di salah satu sel A–U baris itu
const wmMerah = c => { if(!c) return false; const r = c.red || 0, g = c.green || 0, b = c.blue || 0; return r >= 0.6 && r - Math.max(g, b) >= 0.15 && Math.abs(g - b) <= 0.2; };
async function wmsWarna(api, H, q, cuma){
  const pend = cuma || new Set(ROWS.map(r => normTid(r.trx)));
  const rows = [...WM_STAT.entries()].filter(([id, st]) => pend.has(id) && st.row > 0).map(([id, st]) => [id, st]);
  if(!rows.length) return;
  const url = api + '?' + rows.map(([, st]) => 'ranges=' + encodeURIComponent(q + '!A' + st.row + ':U' + st.row)).join('&')
    + '&fields=' + encodeURIComponent('sheets.data(startRow,rowData.values(effectiveFormat(backgroundColor,textFormat.foregroundColor)))');
  const d = await bkGm({method:'GET', headers:H, url});
  const data = (((d.sheets || [])[0] || {}).data) || [];
  const perRow = new Map();
  data.forEach(x => { const rw = ((x.rowData || [])[0] || {}).values || [];
    perRow.set((x.startRow || 0) + 1, rw.some(v => v && v.effectiveFormat && (wmMerah(v.effectiveFormat.backgroundColor) || wmMerah((v.effectiveFormat.textFormat || {}).foregroundColor)))); });
  const now = Date.now();
  rows.forEach(([, st]) => { if(perRow.has(st.row)){ st.merah = perRow.get(st.row); st.tCek = now; } });
}
// ===== v2.97.0 AUTO CONFIRM MANUAL (di belakang layar) =====
// Syarat: saklar ON, WD udah ketempel di sheet & barisnya kebaca, warna baris udah dicek >= 3 dtk sesudah ditempel & NGGAK merah,
//   bukan DOUBLE CONFIRM / REFUND / INVALID WB100%, nggak oren di BO.
// Cara: GET <link Confirm BO>?payment=0 = sama dengan pilih "Manual" (data-value="0") di modal Payment Type
//   (jalur PG yang udah jalan: payment=<PG>). Pengaman: habis confirm baris jadi oren (= diproses PG) -> saklar dimatiin.
const WM_CM_GAGAL = new Map();   // TID -> waktu gagal (nggak dicoba ulang 10 menit)
// v2.98.0: WD manual yang udah ketempel disimpan (per web, 3 hari) biar tetap tampil walau udah keluar dari tabel BO, sampai J = SUCCESS
const WM_LIST_KEY = 'wdm_wm_list_' + location.host, WM_IZIN_KEY = 'wdm_wm_izin_' + location.host;
const WM_LIST = new Map(), WM_IZIN = new Map();   // TID -> {user, nominal, t, done, merah} · TID -> waktu diizinin (>= 2jt)
try{ const o = GM_getValue(WM_LIST_KEY, {}) || {}; Object.keys(o).forEach(k => { if(Date.now() - (o[k].t || 0) < 3 * 864e5) WM_LIST.set(k, o[k]); }); }catch(e){}
try{ const o = GM_getValue(WM_IZIN_KEY, {}) || {}; Object.keys(o).forEach(k => { if(Date.now() - o[k] < 864e5) WM_IZIN.set(k, o[k]); }); }catch(e){}
const wmListSimpan = () => { const o = {}; WM_LIST.forEach((v, k) => { o[k] = v; }); try{ GM_setValue(WM_LIST_KEY, o); }catch(e){} };
const wmIzinSimpan = () => { const o = {}; WM_IZIN.forEach((v, k) => { o[k] = v; }); try{ GM_setValue(WM_IZIN_KEY, o); }catch(e){} };
const wmBesar = r => (r.nominal || 0) >= BATAS_BIRU;
const wmBoleh = r => !wmBesar(r) || WM_IZIN.has(normTid(r.trx));   // >= 2jt cuma kalau udah diklik
const wmSukses = st => !!(st && /^SUCC?ESS?$/i.test(String(st.status || '').trim()));
// tulis "BOT" di kolom J baris itu (dicek dulu kolom M baris itu masih TID yang sama)
async function wmsTulisJ(row, tid, yakin){
  const sa = wmsSa(), x = wmsParse(wmsCfg().link);
  if(!sa || !x || !wmsTab) throw new Error('sheet / akun robot belum siap');
  const H = {Authorization:'Bearer ' + await wmsAkses(sa), 'Content-Type':'application/json'}, api = 'https://sheets.googleapis.com/v4/spreadsheets/' + x.sid;
  const q = "'" + wmsTab.title.replace(/'/g, "''") + "'";
  // baru ditempel barusan -> nggak perlu dicek ulang. Selain itu baca J:M baris itu: M harus TID ini, J harus kosong
  //   (J udah BOT / SUCCESS -> nggak ditulis ulang, lanjut confirm · J isi lain -> dibiarin)
  const m = yakin ? {values:[['', '', '', tid]]} : await bkGm({method:'GET', headers:H, url:api + '/values/' + encodeURIComponent(q + '!J' + row + ':M' + row)});
  const rw = (m.values || [])[0] || [];
  if(normTid(rw[3]) !== tid) throw new Error('baris ' + row + ' di sheet udah bukan WD ini (geser / dihapus?)');
  const j = wmBersih(rw[0]);
  if(/^(BOT|SUCC?ESS?)$/i.test(j)) return 'ada';
  if(j) throw new Error('J baris ' + row + ' udah diisi "' + j + '" — dibiarin');
  await bkGm({method:'PUT', headers:H, url:api + '/values/' + encodeURIComponent(q + '!J' + row) + '?valueInputOption=USER_ENTERED', data:JSON.stringify({values:[['BOT']]})});
}
let wmCmJalan = false;
const wmSiapCm = r => {
  const id = normTid(r.trx), st = WM_STAT.get(id);
  if(!st || st.done || !diSheetManual(r)) return '';
  { const w = WM_LIST.get(id); if(w && w.done) return ''; }   // udah di-confirm (kesimpen walau halaman di-refresh)
  if(st.merah) return 'merah';
  if(!(st.tCek >= (st.tTulis || 0))) return 'nunggu cek warna';
  if(wmBlok(r)) return 'blok';
  if(r.bo === 'kuning') return 'oren';
  if(!wmBoleh(r)) return 'tahan 2jt';
  if(!r.cHref) return 'nggak ada link Confirm';
  const g = WM_CM_GAGAL.get(id); if(g && Date.now() - g < 10 * 60e3) return 'gagal';
  return 'siap';
};
async function confirmManualReq(r){
  const el = ROWEL.get(r.key);
  if(el && el.tr && isDouble(el.tr)) return {ok:false, pesan:'DOUBLE CONFIRM — nggak di-confirm'};
  const vr = (document.querySelector('input[name="view_redirect"]') || {}).value || '';
  const url = absUrl(r.cHref) + (r.cHref.includes('?') ? '&' : '?') + 'payment=0' + (vr ? '&view_redirect=' + encodeURIComponent(vr) : '');
  const res = await fetch(url, {credentials:'include', headers:{'X-Requested-With':'XMLHttpRequest', 'Accept':'application/json, text/javascript, */*'}});
  if(res.redirected && /login|signin/i.test(res.url)) return {ok:false, pesan:'sesi BO habis'};
  const t = await res.text();
  let d = null; try{ d = JSON.parse(t); }catch(e){}
  if(!d) return {ok: res.ok ? null : false, pesan: res.ok ? 'respon confirm bukan JSON — cek di BO (nggak dicoba ulang)' : 'HTTP ' + res.status};
  const ok = d.s === 'success' || d.status === 'success' || d.success === true;
  const m = d.m || d.message || '';
  return {ok, pesan:'via MANUAL' + (m ? ' · BO: ' + String(m).slice(0, 120) : '')};
}
let wmCmLagi = false;
async function wmCm(){
  if(appStop || !wmsCfg().cm) return;
  if(wmCmJalan){ wmCmLagi = true; return; }
  wmCmJalan = true;
  const kelar = [];
  try{
    const list = ROWS.filter(r => wmSiapCm(r) === 'siap');
    await paralel(list, 3, async r => {
      if(!wmsCfg().cm || appStop) return;
      const id = normTid(r.trx), st = WM_STAT.get(id), lbl = `${r.user} – Rp ${formatRibuan(r.nominal || 0)}`;
      if(!st || !klaim(r, lbl, 'confirm')) return;
      let h;
      try{
        if(!st.bot){
          try{ await wmsTulisJ(st.row, id, Date.now() - (st.tTulis || 0) < 120000); st.bot = Date.now(); st.status = st.status || 'BOT'; }
          catch(e){ h = {ok:false, pesan:'J nggak bisa diisi BOT (' + (e.message || 'error') + ') — nggak di-confirm'}; }
        }
        if(!h) h = await confirmManualReq(r);
      }
      catch(e){ h = {ok:null, pesan:e.message || 'error'}; }
      finally{ lepas(r); }
      if(h.ok){ st.done = Date.now(); tandaSelesai('confirm', r.key); kelar.push(r);
        const w = WM_LIST.get(id) || {user:r.user, nominal:r.nominal, t:Date.now()}; w.done = st.done; WM_LIST.set(id, w); wmListSimpan();
        log('ok', `BOT + Confirm MANUAL: ${lbl}`, 'J baris ' + st.row + ' = BOT · ' + h.pesan); }
      else { WM_CM_GAGAL.set(id, Date.now()); if(h.ok === null) st.done = Date.now(); log(h.ok === null ? 'info' : 'err', `Confirm MANUAL ${h.ok === null ? 'belum pasti' : 'nggak jalan'}: ${lbl}`, h.pesan); }
    });
  }finally{ wmCmJalan = false; try{ renderWdManual(true); }catch(e){} if(wmCmLagi){ wmCmLagi = false; setTimeout(() => wmCm(), 0); } }
  // pengaman: WD yang barusan di-confirm MANUAL kok jadi oren (diproses PG) -> matiin saklar
  if(kelar.length) setTimeout(() => {
    const oren = kelar.filter(r => { const e = ROWEL.get(r.key); return e && e.tr && e.tr.isConnected && (/table-orange/.test(e.tr.className) || /in progress pending/i.test(e.tr.innerText)); });
    if(oren.length){ wmsSet({cm:false}); const cb = $('#w-wm-cm'); if(cb) cb.checked = false;
      log('err', 'Auto confirm MANUAL DIMATIIN', 'WD habis di-confirm MANUAL malah jadi oren (diproses PG): ' + oren.map(r => r.user).join(', ') + ' — cek di BO'); toast('⚠ Auto confirm MANUAL dimatiin — cek Log'); }
  }, 4000);
}
function renderWmGw(){
  const el = $('#w-wm-gw'); if(!el) return;
  const pilih = new Set(wmsCfg().manual);
  el.innerHTML = ALL_OPTS.length ? ALL_OPTS.map(o => { const pg = wmPG(o.k), on = pilih.has(o.k);
    return `<label class="gw" style="${on ? (pg ? 'border-color:#fbbf24' : 'border-color:#4ade80;background:rgba(74,222,128,.12)') : ''}" title="${pg ? 'Lagi Auto Confirm lewat Payment Gateway — tetap diproses PG, nggak dimanualin' : on ? 'MANUAL' : 'Klik buat jadi MANUAL'}"><input type="checkbox" data-wmgw="${esc(o.k)}" ${on ? 'checked' : ''}>${esc(o.k)}${pg ? ' <b style="color:#fbbf24;font-size:10px">⚡ PG</b>' : ''}</label>`; }).join('')
    : '<div class="empty">Daftar bank / e-wallet belum kebaca dari BO</div>';
}
const wmStatBadge = st => !st ? '<span style="color:#80868b">⏳ menunggu</span>' : /^SUCC?ESS?$/i.test(st) ? '<b style="color:#137333">SUCCESS</b>' : '<b style="color:#b06000">' + esc(st) + '</b>';
function wmBadgeJ(st, merah){
  const v = st ? String(st.status || '').trim() : '';
  return (merah ? '<b style="color:#f87171">🔴 MERAH</b> ' : '')
    + (!v ? '<span style="color:#7d79a8">-</span>' : /^SUCC?ESS?$/i.test(v) ? '<b style="color:#4ade80">SUCCESS</b>' : /^BOT$/i.test(v) ? '<b style="color:#60a5fa">BOT</b>' : '<b style="color:#fbbf24">' + esc(v) + '</b>');
}
function renderWdManual(dariSheet){
  const web = cwdWeb(), keys = new Set(ROWS.map(r => r.key)), cm = wmsCfg().cm;
  [...WM_PILIH].forEach(k => { if(!keys.has(k)) WM_PILIH.delete(k); });
  // 1) WD pending di BO (filter) · 2) WD manual yang udah keluar dari BO tapi J belum SUCCESS
  const L = wmList().filter(r => !wmSukses(WM_STAT.get(normTid(r.trx))));
  const diBO = new Set(ROWS.map(r => normTid(r.trx)));
  const sisa = [...WM_LIST.entries()].filter(([k]) => !diBO.has(k) && !wmSukses(WM_STAT.get(k)));
  const bisa = L.filter(r => wmManual(r) || diSheetManual(r));
  const besar = ROWS.filter(r => wmManual(r) && wmBesar(r) && !WM_IZIN.has(normTid(r.trx)) && !diSheetManual(r));
  $('#w-wm-n').textContent = '(' + (L.length + sisa.length) + ')';
  const nav = $('#w-nav-wm'); if(nav) nav.textContent = ROWS.filter(r => wmManual(r) || diSheetManual(r)).length + sisa.length;
  $('#w-wm-info').innerHTML = 'WEB: <b style="color:#fff">' + esc(web || '⚠ belum kebaca — isi di Settlement berjalan (klik WEB)') + '</b> · terpilih <b style="color:#fff">' + WM_PILIH.size + '</b>';
  $('#w-wm-all').disabled = !bisa.length; $('#w-wm-sel').disabled = !WM_PILIH.size;
  $('#w-wm-big-n').textContent = besar.length; $('#w-wm-big').disabled = !besar.length;
  $('#w-wm-sum').innerHTML = 'Pending BO: <b style="color:#fff">' + L.length + '</b> · nunggu SUCCESS (udah keluar dari BO): <b style="color:#fff">' + sisa.length + '</b>' + (besar.length ? ' · <b style="color:#60a5fa">≥ 2jt ditahan: ' + besar.length + '</b>' : '');
  renderWmGw(); wmsInfo();
  $('#w-wm-thead').innerHTML = '<tr><th style="width:28px"><input type="checkbox" id="w-wm-cball" ' + (bisa.length && bisa.every(r => WM_PILIH.has(r.key)) ? 'checked' : '') + (bisa.length ? '' : ' disabled') + '></th>'
    + '<th>ID</th><th style="text-align:right">NOMINAL</th><th>STATUS (J)</th><th>Keterangan</th><th style="width:110px"></th></tr>';
  const baris = L.map(r => {
    const id = normTid(r.trx), st = WM_STAT.get(id), diS = diSheetManual(r), ken = wmKenapa(r), ok = !ken || diS, w = WM_LIST.get(id);
    const merah = !!((st && st.merah) || (w && w.merah)), cmS = cm && diS ? wmSiapCm(r) : '';
    const tahan = !diS && wmManual(r) && wmBesar(r) && !WM_IZIN.has(id);
    const ket = merah ? '<span style="color:#f87171">🔴 MERAH di sheet' + (st ? ' baris ' + st.row : '') + ' — dibiarin, nggak di-approve</span>'
      : st && st.done ? '<span style="color:#4ade80">✅ BOT + confirm MANUAL · nunggu SUCCESS' + (st.row ? ' · baris ' + st.row : '') + '</span>'
      : tahan ? '<span style="color:#60a5fa">⏸ ≥ 2jt — ditahan, klik ✓ Proses</span>'
      : cmS === 'gagal' ? '<span style="color:#f87171">⚠ confirm MANUAL gagal — cek Log, dicoba lagi 10 menit</span>'
      : cmS === 'siap' || cmS === 'nunggu cek warna' ? '<span style="color:#fbbf24">⏳ ' + (cmS === 'siap' ? 'antri BOT + confirm MANUAL' : 'nunggu cek warna sheet') + (st ? ' · baris ' + st.row : '') + '</span>'
      : diS ? '<span style="color:#a9a5d1">✓ di sheet' + (st ? ' baris ' + st.row : '') + (cm ? '' : ' · auto confirm MANUAL OFF') + '</span>'
      : ken ? '<span style="color:#7d79a8">' + esc(ken) + '</span>' : '<span style="color:#a78bfa">→ masuk manual</span>';
    const aksi = (tahan ? `<button class="btn sm" data-wmok="${esc(r.key)}" style="padding:0 8px">✓ Proses</button> ` : '') + (ok ? `<button class="btn sm ghost" data-wm="${esc(r.key)}" title="Copy baris BO ini (format sheet)" style="padding:0 8px">⧉</button>` : '');
    return `<tr class="${ok ? '' : 'mati'}${WM_PILIH.has(r.key) ? ' pil' : ''}${merah ? ' merah' : ''}"><td><input type="checkbox" data-wmc="${esc(r.key)}" ${ok ? (WM_PILIH.has(r.key) ? 'checked' : '') : 'disabled'}></td>`
      + `<td><b>${esc((st && st.id) || r.user || '-')}</b>${wmBesar(r) ? ' <span class="bd" style="background:rgba(96,165,250,.18);color:#93c5fd">≥2jt</span>' : ''}</td><td class="n"><b>${esc(formatRibuan(r.nominal || 0))}</b></td><td>${diS ? wmBadgeJ(st, false) : ''}</td><td><small>${ket}</small></td><td style="white-space:nowrap">${aksi}</td></tr>`;
  });
  const baris2 = sisa.map(([k, w]) => { const st = WM_STAT.get(k);
    const ket = w.merah ? '<span style="color:#f87171">🔴 MERAH — dibiarin, nggak di-approve</span>' : w.done ? '<span style="color:#4ade80">✅ udah confirm MANUAL · nunggu SUCCESS di sheet</span>' : '<span style="color:#a9a5d1">udah nggak pending di BO · nunggu SUCCESS di sheet</span>';
    return `<tr class="${w.merah ? 'merah' : ''}"><td></td><td><b>${esc((st && st.id) || w.user || '-')}</b></td><td class="n"><b>${esc(formatRibuan(w.nominal || 0))}</b></td><td>${wmBadgeJ(st, false)}</td><td><small>${ket}${st ? ' · baris ' + st.row : ''}</small></td><td></td></tr>`; });
  const semua = baris.concat(baris2);
  $('#w-wm-body').innerHTML = semua.length ? semua.join('') : '<tr><td colspan="6" class="empty">Nggak ada WD ' + ((($('#w-wm-f') || {}).value || 'manual') === 'manual' ? 'bank MANUAL ' : '') + 'pending</td></tr>';
  if(!dariSheet && wmsCfg().on) setTimeout(() => wmsKirim(), 0);   // fungsi akun robot (bkSaBaca dll) didefinisikan lebih bawah
}
function renderPending(){
  if(appStop) return;
  try{ renderCopyWd(); }catch(e){}
  try{ renderWdManual(); }catch(e){}
  const per=cfg.perPage, pages=Math.max(1,Math.ceil(ROWS.length/per));
  if(page>pages) page=pages;
  const slice=ROWS.slice((page-1)*per, page*per);
  PAGE_KEYS=slice.map(r=>r.key);
  const nDbl=ROWS.filter(r=>r.dbl).length, nDblRf=ROWS.filter(r=>r.dbl && r.refund).length;
  $('#w-pend-n').textContent='('+ROWS.length+')';
  $('#w-nav-cnt').textContent=ROWS.length;
  $('#w-card-dbl').innerHTML = nDbl ? `<span style="color:#fca5a5">${nDbl} double confirm · ${nDblRf} refund</span>` : 'Transaksi menunggu diproses';

  const grup=w=>{ const l=ROWS.filter(r=>warnaBaris(r)===w); return {n:l.length, t:l.reduce((s,r)=>s+(r.nominal||0),0)}; };
  const B=grup('rw-blue'), M=grup('rw-red'), K=grup('rw-yellow'), A=grup('rw-gray');
  const rp=v=>'Rp '+(formatRibuan(v)||'0');
  const totAll=B.t+M.t+K.t+A.t;
  $('#w-pend-tot').textContent=formatRibuan(totAll)||'0';
  $('#w-card-pend').innerHTML=`${ROWS.length} <span style="font-size:13px;font-weight:600;color:#fde68a">${rp(totAll)}</span>`;
  $('#w-legend').innerHTML=
    `<span><i style="background:#3b82f6"></i>≥ ${rp(BATAS_BIRU)}: <b>${B.n}</b> · ${rp(B.t)}</span>`+
    `<span><i style="background:#ef4444"></i>Refund: <b>${M.n}</b> · ${rp(M.t)}</span>`+
    `<span><i style="background:#94a3b8"></i>Bisa diproses (abu di BO): <b>${A.n}</b> · ${rp(A.t)}</span>`+
    `<span><i style="background:#f59e0b"></i>Lagi diproses PG (oren di BO): <b>${K.n}</b> · ${rp(K.t)}</span>`+
    (cfg.refundOn && cfg.refundSrc!=='bridge' ? `<span title="${esc(qhStatErr||'Status qrishoki: Pending / Waiting / Scheduled / Draft / Pre-Processing / Processing')}"><b class="bd qh">QH</b> Pending di qrishoki: <b>${ROWS.filter(r=>r.qh).length}</b>${qhStatErr?' <span style="color:#f87171">(gagal cek)</span>':''}</span>` : '');

  $('#w-pend-body').innerHTML = slice.length ? slice.map(r=>{
    if(UI_BARU) return uiBaris(r);
    const dipilih=PILIH.has(r.key);
    const u = ANCHORS.has(r.key) ? `<a class="ulink" data-key="${esc(r.key)}" title="Buka member details (tab baru)">${esc(r.user||'-')}</a>` : esc(r.user||'-');
    return `<tr class="${warnaBaris(r)}${dipilih?' sel':''}" data-key="${esc(r.key)}">
      <td><input type="checkbox" class="pick" data-key="${esc(r.key)}" ${dipilih?'checked':''}></td>
      <td>${esc(jamSaja(r.waktu))}</td><td>${u}</td>
      <td title="${esc(r.metodeTxt)}">${esc(r.gw || r.metodeTxt.slice(0,20) || '-')}</td>
      <td class="rek">${r.rek?`<b>${esc(r.rek)}</b> <button class="cp" data-cp="${esc(r.rek)}" title="Copy nomor rekening">⧉</button>`:'<span style="color:#7d79a8">-</span>'}${r.rekNama?`<div class="hint" style="margin:1px 0 0">${esc(r.rekNama)}</div>`:''}</td>
      <td class="nom">Rp ${r.nominal==null?'-':formatRibuan(r.nominal)}${htmlWL(r)}</td>
      <td>${r.bo?`<i class="bosw" title="Warna di BO: ${r.bo}" style="background:${r.bo==='kuning'?'rgb(252,172,68)':'rgb(214,216,219)'}"></i>`:''}${r.refund?'<span class="bd dbl" style="background:#c62828;color:#fff">REFUND</span> ':''}${r.dbl?'<span class="bd dbl">DOUBLE CONFIRM</span> ':''}${r.first?'<span class="bd nm" title="WD pertama member (First Time di BO)">NEW MEMBER</span> ':''}${badgeWB(r)}${badgeSport(r)}${r.qh?`<span class="bd qh" title="Status di qrishoki · BO: ${esc(r.statusTxt)}">${esc(r.qh.toUpperCase())}</span>`:`<span class="bd pend" title="${esc(r.statusTxt)}">${esc((r.statusTxt||'Pending').slice(0,24))}</span>`}</td>
      <td>${planBadge(rencana(r))}</td></tr>`;
  }).join('') : `<tr><td colspan="${UI_BARU?7:8}" class="empty">Nggak ada WD pending</td></tr>`;

  const s=Math.max(1,Math.min(page-2,pages-4)), e=Math.min(pages,s+4);
  let h=`<button data-p="${page-1}" ${page<=1?'disabled':''}>‹</button>`;
  for(let i=s;i<=e;i++) h+=`<button data-p="${i}" class="${i===page?'act':''}">${i}</button>`;
  h+=`<button data-p="${page+1}" ${page>=pages?'disabled':''}>›</button>`;
  $('#w-pg').innerHTML=h;
  renderPilih();
  renderRisk();
  renderWB();
  if(typeof amRenderUsers==='function') amRenderUsers();
  uiRender();
}
// v2.24.0: tombol Confirm >= 2 juta (manual, sekali klik). Yang dilewati: refund, double confirm,
// oren di BO (udah diproses PG), gateway yang lagi diblokir, dan baris tanpa jalur confirm PG.
function kandidatBesar(){
  return ROWS.filter(r=>r.nominal!=null && r.nominal>=BATAS_BIRU && !r.refund && !r.dbl && !(r.first && !cfg.newMember) && !wbTahan(r) && r.bo!=='kuning'
    && !(r.gw && (cfg.mode[r.gw]==='reject' || cfg.mode[r.gw]==='biarin')) && viaConfirm(r));
}
function renderPilih(){
  if($('#w-big-n')){ const n=kandidatBesar().length; $('#w-big-n').textContent=n; $('#w-big-c').disabled=!n; }
  const dipilih=ROWS.filter(r=>PILIH.has(r.key));
  $('#w-sel-n').textContent=dipilih.length;
  $('#w-sel-tot').textContent=formatRibuan(dipilih.reduce((s,r)=>s+(r.nominal||0),0))||'0';
  $('#w-sel-c').disabled=!dipilih.length;
  $('#w-sel-r').disabled=!dipilih.length;
  const all=$('#w-sel-all'), n=PAGE_KEYS.filter(k=>PILIH.has(k)).length;
  all.checked = PAGE_KEYS.length>0 && n===PAGE_KEYS.length;
  all.indeterminate = n>0 && n<PAGE_KEYS.length;
}
function rapikanPilih(){
  const ada=new Set(ROWS.map(r=>r.key));
  [...PILIH].forEach(k=>{ if(!ada.has(k)) PILIH.delete(k); });
}
$('#w-pg').addEventListener('click', e=>{ const b=e.target.closest('button[data-p]'); if(!b||b.disabled) return; page=+b.dataset.p; renderPending(); });
$('#w-per').addEventListener('change', e=>{ cfg.perPage=+e.target.value; saveCfg(); page=1; renderPending(); });
$('#w-sel-all').addEventListener('change', e=>{
  PAGE_KEYS.forEach(k=>e.target.checked?PILIH.add(k):PILIH.delete(k));
  renderPending();
});
$('#w-sel-clr').addEventListener('click', ()=>{ PILIH.clear(); renderPending(); });

// Copy format risky level
$('#w-cwd-all').addEventListener('click', () => { const L = cwdList(); if(!L.length) return; salin(cwdSemua(L)); toast('CEK WD (' + L.length + ' WD) disalin'); });
$('#w-wm-f').addEventListener('change', () => { WM_PILIH.clear(); wmsSet({filter: $('#w-wm-f').value}); renderWdManual(); });
{ const c = wmsCfg(); $('#w-wm-link').value = c.link || ''; $('#w-wm-auto').checked = !!c.on; $('#w-wm-f').value = c.filter === 'semua' ? 'semua' : 'manual'; setTimeout(wmsInfo, 0); }
$('#w-wm-gw').addEventListener('change', e => { const c = e.target.closest('[data-wmgw]'); if(!c) return; const k = c.dataset.wmgw, m = new Set(wmsCfg().manual);
  if(c.checked) m.add(k); else m.delete(k); wmsSet({manual: [...m]}); renderWdManual();
  if(c.checked && wmPG(k)) toast(k + ' lagi Auto Confirm PG — tetap diproses PG, nggak dimanualin'); });
$('#w-wm-thead').addEventListener('change', e => { if(e.target.id !== 'w-wm-cball') return; const L = wmList().filter(r => wmManual(r) || diSheetManual(r)); if(e.target.checked) L.forEach(r => WM_PILIH.add(r.key)); else WM_PILIH.clear(); renderWdManual(); });
$('#w-wm-body').addEventListener('change', e => { const c = e.target.closest('[data-wmc]'); if(!c) return; if(c.checked) WM_PILIH.add(c.dataset.wmc); else WM_PILIH.delete(c.dataset.wmc); renderWdManual(); });
$('#w-wm-body').addEventListener('click', e => { const b = e.target.closest('[data-wm]'); if(!b) return; const r = ROWS.find(x => x.key === b.dataset.wm); if(!r) return; salin(wmTeks([r])); toast('WD ' + (r.user || '') + ' disalin (format sheet)'); });
$('#w-wm-sel').addEventListener('click', () => { const L = ROWS.filter(r => WM_PILIH.has(r.key) && (wmManual(r) || diSheetManual(r))); if(!L.length) return; salin(wmTeks(L)); toast(L.length + ' WD terpilih disalin (format sheet)'); });
$('#w-wm-all').addEventListener('click', () => { const L = wmList().filter(r => wmManual(r) || diSheetManual(r)); if(!L.length) return; salin(wmTeks(L)); toast(L.length + ' WD disalin (format sheet)'); });
$('#w-wm-lsave').addEventListener('click', () => { const l = $('#w-wm-link').value.trim(); if(l && !wmsParse(l)){ toast('Link Google Sheet nggak valid'); return; } wmsSet({link:l}); wmsTab = null; wmsMsg = ''; wmsInfo(); toast(l ? 'Link sheet disimpan (web ini)' : 'Link sheet dihapus'); });
$('#w-wm-auto').addEventListener('change', e => { if(e.target.checked && !wmsParse(wmsCfg().link)){ e.target.checked = false; toast('Isi & simpan link Google Sheet dulu'); return; } wmsSet({on: e.target.checked}); wmsMsg = ''; wmsInfo(); if(e.target.checked) wmsKirim(true); });
$('#w-wm-now').addEventListener('click', () => wmsKirim(true));
const wmIzinkan = L => { L.forEach(r => WM_IZIN.set(normTid(r.trx), Date.now())); wmIzinSimpan();
  log('info', 'WD ≥ 2jt diproses manual (' + L.length + ')', L.map(r => r.user + ' ' + formatRibuan(r.nominal || 0)).join(', ')); renderWdManual(); wmsKirim(true); };
$('#w-wm-body').addEventListener('click', e => { const b = e.target.closest('[data-wmok]'); if(!b) return; const r = ROWS.find(x => x.key === b.dataset.wmok); if(!r) return;
  if(!confirm('Proses WD ' + r.user + ' Rp ' + formatRibuan(r.nominal || 0) + '?\nDitempel ke sheet, terus kalau nggak merah: J = BOT + confirm MANUAL.')) return; wmIzinkan([r]); });
$('#w-wm-big').addEventListener('click', () => { const L = ROWS.filter(r => wmManual(r) && wmBesar(r) && !WM_IZIN.has(normTid(r.trx)) && !diSheetManual(r)); if(!L.length) return;
  if(!confirm('Proses ' + L.length + ' WD ≥ 2jt?\n' + L.map(r => r.user + ' Rp ' + formatRibuan(r.nominal || 0)).join('\n') + '\n\nDitempel ke sheet, terus kalau nggak merah: J = BOT + confirm MANUAL.')) return; wmIzinkan(L); });
$('#w-wm-cm').checked = !!wmsCfg().cm;
$('#w-pd-link').value = wmsCfg().pdLink || wmPdLinkDef(); setTimeout(() => { wmPdIsi(); if(wmsCfg().link) wmPdMuat(); }, 0);
$('#w-pd-src').addEventListener('change', e => { wmsSet({pdSrc: e.target.value}); toast('Sumber: ' + e.target.value); });
$('#w-pd-tab').addEventListener('change', e => { wmsSet({pdTab: e.target.value}); wmPdIsi(); toast(e.target.value ? 'Tujuan: ' + e.target.value : 'Tujuan dikosongin'); });
$('#w-pd-link').addEventListener('change', e => { const l = e.target.value.trim(); if(l && !wmsParse(l)){ toast('Link buku tujuan nggak valid'); return; } wmsSet({pdLink: l, pdTab: ''}); WM_PD_TABS.dst = []; wmPdMuat(); });
$('#w-pd-muat').addEventListener('click', () => wmPdMuat());
$('#w-pd-batas').value = wmPdBatas(); $('#w-pd-auto').checked = !!wmsCfg().pindah; setTimeout(wmPdRender, 0);
$('#w-pd-batas').addEventListener('change', e => { const n = parseInt(e.target.value, 10); if(!(n >= 20)){ e.target.value = wmPdBatas(); toast('Batas minimal 20 baris'); return; } wmsSet({batas:n}); toast('Batas baris: ' + n); wmPdRender(); });
$('#w-pd-auto').addEventListener('change', e => { wmsSet({pindah: e.target.checked}); log('info', '📦 Auto pindah ke buku coin ' + (e.target.checked ? 'ON (batas ' + wmPdBatas() + ' baris)' : 'OFF')); });
$('#w-pd-now').addEventListener('click', () => {
  if(!wmsCfg().pdTab){ toast('Pilih sheet tujuan dulu (🔄 Muat sheet)'); return; }
  if(!confirm('Pindah sekarang?\n\nWD baru STOP ditempel, nunggu semua J di AUTOWD SUCCESS, lalu sheet ' + (wmsCfg().pdSrc || WM_PD_SRC) + ' disalin ke ' + wmsCfg().pdTab + ' + saldo dicocokin.')) return;
  WM_PD.st = 'tunggu'; WM_PD.tFail = 0; WM_PD.tBeda = 0; WM_PD.cek = null; WM_PD.msg = 'Pindah manual dimulai';
  log('info', '📦 Pindah ke buku coin (manual)', 'WD baru stop ditempel'); wmPdRender(); wmPindah(); });
$('#w-pd-go').addEventListener('click', () => { if(WM_PD.jalan) return; WM_PD.st = ''; WM_PD.msg = ''; WM_PD.cek = null; log('info', '▶ Lanjut auto WD Manual', 'nempel WD baru jalan lagi'); wmPdRender(); renderWdManual(); });
$('#w-wm-cm').addEventListener('change', e => {
  if(e.target.checked && !confirm('Nyalain AUTO CONFIRM MANUAL di web ini?\n\nWD yang udah ketempel di sheet & barisnya NGGAK merah bakal di-confirm di BO pakai Payment Type MANUAL. Pastikan WD-nya memang ditransfer manual.')){ e.target.checked = false; return; }
  wmsSet({cm: e.target.checked}); log('info', 'Auto confirm MANUAL ' + (e.target.checked ? 'ON' : 'OFF')); renderWdManual(); if(e.target.checked) wmsKirim(true); });
$('#w-cwd-body').addEventListener('click', e => { const b = e.target.closest('[data-cwd]'); if(!b) return; const r = ROWS.find(x => x.key === b.dataset.cwd); if(!r) return; salin(cwdSatu(r)); toast('CEK WD ' + (r.user || '') + ' disalin'); });
$('#w-risk-body').addEventListener('click', async e=>{
  const b=e.target.closest('button[data-copy]'); if(!b) return;
  const x=RISK_LIST[+b.dataset.copy]; if(!x) return;
  await salin(x.teks);
  b.textContent='✓ Tercopy'; setTimeout(()=>{ b.textContent='⧉ Copy'; },1500);
});
$('#w-wb-body').addEventListener('click', async e=>{
  const re=e.target.closest('button[data-wbre]');
  if(re){ const x=WB_LIST[+re.dataset.wbre]; if(!x) return; WBC.delete(x.pid); renderPending(); cekWB(); toast('Cek ulang WB '+x.user); return; }
  const b=e.target.closest('button[data-wbcp]'); if(!b) return;
  const x=WB_LIST[+b.dataset.wbcp]; if(!x || !x.teks) return;
  await salin(x.teks);
  b.textContent='✓ Tercopy'; setTimeout(()=>{ b.textContent='⧉ Copy'; },1500);
});
$('#w-wb-all').addEventListener('click', async ()=>{
  const L=WB_LIST.filter(x=>x.teks); if(!L.length) return;
  await salin(L.map(x=>x.teks).join('\n\n'));
  toast(L.length+' format WB100% tercopy');
});
$('#w-risk-all').addEventListener('click', async ()=>{
  if(!RISK_LIST.length) return;
  await salin(RISK_LIST.map(x=>x.teks).join('\n\n'));
  toast(RISK_LIST.length+' format tercopy');
});

// klik username -> member details di tab baru; klik baris -> centang / batal centang
$('#w-pend-body').addEventListener('click', async e=>{
  const ak=e.target.closest('[data-aksi1]');
  if(ak){ if(!ak.disabled) uiAksiBaris(ak.dataset.aksi1, ak.dataset.key); return; }
  const ss=e.target.closest('[data-sts]'); if(ss){ uiSalinStatus(ss.dataset.sts, ss.dataset.key); return; }
  const cp=e.target.closest('[data-cp]');
  if(cp){ e.stopPropagation(); await salin(cp.dataset.cp); toast((UI_BARU?'Disalin: ':'Nomor rekening tercopy: ')+cp.dataset.cp); return; }
  const a=e.target.closest('a.ulink');
  if(a){
    e.preventDefault();
    const m=ANCHORS.get(a.dataset.key);
    if(m && m.href){ window.open(m.href,'_blank'); return; }
    if(m && m.el && m.el.isConnected){ m.el.setAttribute('target','_blank'); m.el.click(); return; }
    toast('Link member nggak ketemu, klik Refresh dulu');
    return;
  }
  if(e.target.closest('input.pick')) return; // ditangani event change
  const tr=e.target.closest('tr[data-key]'); if(!tr) return;
  const k=tr.dataset.key;
  PILIH.has(k)?PILIH.delete(k):PILIH.add(k);
  renderPending();
});
$('#w-pend-body').addEventListener('change', e=>{
  const c=e.target.closest('input.pick'); if(!c) return;
  c.checked?PILIH.add(c.dataset.key):PILIH.delete(c.dataset.key);
  renderPending();
});

const LOG_IC={ok:'✓',rej:'✕',err:'!',scan:'⟳',info:'ⓘ'};
function htmlLog(list){
  return list.length ? list.map(l=>`<div class="lg"><span class="tm">${jam(new Date(l.t))}</span><span class="ico ${l.tipe}">${LOG_IC[l.tipe]||'•'}</span><div><span class="${l.tipe==='err'?'err':''}">${esc(l.teks)}</span>${l.sub?`<div class="sub">${esc(l.sub)}</div>`:''}</div></div>`).join('')
    : '<div class="empty">Log kosong</div>';
}
function renderLog(){
  if(appStop) return;
  if(!$('#w-log')) return;
  $('#w-log').innerHTML=htmlLog(LOGS.slice(0,30));
  if(UI_BARU && uiSiap) uiAman(uiRiwayat); else $('#w-log-full').innerHTML=htmlLog(LOGS);
}
function clearLog(){ LOGS=[]; try{ localStorage.setItem(KEY_LOG,'[]'); }catch(e){} renderLog(); }
$('#w-clr').addEventListener('click', clearLog);
$('#w-clr2').addEventListener('click', clearLog);

function renderStat(){
  if(appStop) return;
  if(!$('#w-tot')) return;
  const t=STAT[tglKey()]||{c:0,r:0};
  $('#w-tot').textContent=t.c+t.r; $('#w-tot-c').textContent=t.c; $('#w-tot-r').textContent=t.r;
  const keys=Object.keys(STAT).sort().reverse();
  $('#w-stat').innerHTML = keys.length ? keys.map(k=>`<tr><td>${k}</td><td style="color:#4ade80">${STAT[k].c}</td><td style="color:#f87171">${STAT[k].r}</td><td>${STAT[k].c+STAT[k].r}</td></tr>`).join('')
    : '<tr><td colspan="4" class="empty">Belum ada data</td></tr>';
  uiAman(uiStatistik);
}

// ===== SETTLEMENT QRISHOKI (v2.38.0, patokan paid date sejak v2.38.2) =====
// Deposit Success dari /api/employee/reports/deposits. Sesi dihitung dari PAID DATE (jam member selesai bayar, WIB),
// sama kayak angka di Deposit Report qrishoki. API cuma bisa filter jam transaksi, jadi ditarik per jam transaksi
// (mulai 2 jam sebelum tanggalnya, jeda bayar paling lama ~25 menit) lalu dikelompokkan per jam paid date.
// Jam transaksi yang udah lewat > 90 menit disimpan (GM 'wdm_settle_c2'), jadi buka ulang langsung muncul.
// v2.60.0: ditarik langsung per JAM PAID DATE (filter[paid_date], transaction_date 7 hari ke belakang) -> nggak ada lagi tarik
// ulang jam transaksi 12 jam ke belakang (yang bikin lambat). Jam paid yang udah lewat > ST_FINAL_MENIT = final (disimpan).
const ST_API = QH_HOST + '/api/employee/reports/deposits', ST_KEY = 'wdm_settle_c4', ST_FINAL_MENIT = 20, ST_PAR = 12;
try{ GM_setValue('wdm_settle_c2', null); GM_setValue('wdm_settle_c3', null); GM_setValue('wdm_settle_c4', null); }catch(e){}   // v2.65.0: c4 bareng semua web -> dibuang   // v2.55.1: simpanan lama (final 90 menit) dibuang, bikin kartu kurang dari Excel
const ST_SESI = [['S1',0,6,'00:00 – 05:59'],['S2',6,18,'06:00 – 17:59'],['S3',18,24,'18:00 – 23:59']];
let stHasil = null, stJalan = false, stRun = 0;
try{ GM_setValue('wdm_settle_cache', null); }catch(e){}   // simpanan versi lama (patokan jam transaksi) dibuang
const stHariWIB = mundur => new Date(Date.now() + 7*3600e3 - mundur*864e5).toISOString().slice(0,10);
const stGeser = (tgl, n) => { const [y,m,d] = tgl.split('-').map(Number); return new Date(Date.UTC(y,m-1,d+n)).toISOString().slice(0,10); };
const stAwalJam = (tgl, h) => { const [y,m,d] = tgl.split('-').map(Number); return Date.UTC(y,m-1,d,h) - 7*3600e3; };
const stJamWIB = t => new Date(t + 7*3600e3).toISOString().slice(11,16);
// v2.65.0: simpanan per web BO (dulu 1 buat semua web -> 2 BO beda akun qrishoki bisa ketuker angkanya)
const stKeyWeb = () => ST_KEY + '@' + location.host;
function stCacheBaca(){ let c = {}; try{ c = GM_getValue(stKeyWeb(), {}) || {}; }catch(e){} return c; }
function stCacheSimpan(baru){
  const c = Object.assign(stCacheBaca(), baru), batas = stGeser(stHariWIB(0), -40);
  Object.keys(c).forEach(k => { if(k.slice(0,10) < batas) delete c[k]; });
  try{ GM_setValue(stKeyWeb(), c); }catch(e){}
}
// daftar JAM PAID yang ditarik buat tanggal tgl: [tgl, jam] 00–23 (Sesi 1 00–05 · Sesi 2 06–17 · Sesi 3 18–23, tanggal yang sama)
function stJamTrx(tgl, now){
  const out = [];
  for(let h = 0; h < 24; h++) if(stAwalJam(tgl, h) <= now) out.push([tgl, h]);
  return out;
}
const stKunci = (t, h) => t + '|' + String(h).padStart(2,'0');
// v2.55.1: kartu & Excel pakai tarikan + aturan yang SAMA (stTarikDetJam). Jam transaksi baru dianggap final
// v2.60.0: sekarang per jam PAID, final ST_FINAL_MENIT menit setelah jam paid-nya lewat.
const stJamFinal = (t, h, waktu) => stAwalJam(t, h) + 3600e3 + ST_FINAL_MENIT*60e3 < waktu;
// baris detail -> {'YYYY-MM-DD|HH' (jam paid): [kotor, bersih, n]}
function stAgregat(rows){
  const out = {};
  rows.forEach(r => { const k = r.pd.slice(0,10) + '|' + r.pd.slice(11,13), v = out[k] || (out[k] = [0,0,0]); v[0] += r.k; v[1] += r.b; v[2]++; });
  return out;
}
async function stTarikJam(tgl, h){ const rows = []; await stTarikDetJam(tgl, h, rows, new Set()); return stAgregat(rows); }
function stRingkas(tgl, potong, now){
  const jam = Array.from({length:24}, () => [0,0,0]);
  Object.values(potong).forEach(m => Object.entries(m).forEach(([k,v]) => {
    if(k.slice(0,10) !== tgl) return; const h = +k.slice(11,13); jam[h][0] += v[0]; jam[h][1] += v[1]; jam[h][2] += v[2];
  }));
  // v2.62.0: 3 sesi tanggal yang sama (Sesi 1 00:00–05:59 · Sesi 2 06:00–17:59 · Sesi 3 18:00–23:59)
  const r = {tgl, sesi:{}, tot:{k:0,b:0,n:0}, lengkap: stAwalJam(tgl, 24) <= now};
  ST_SESI.forEach(([s,a,z]) => {
    const x = {k:0,b:0,n:0};
    for(let h=a; h<z; h++){ x.k += jam[h][0]; x.b += jam[h][1]; x.n += jam[h][2]; }
    const mulai = stAwalJam(tgl, a), habis = stAwalJam(tgl, z);
    x.ket = now < mulai ? 'belum mulai' : now < habis ? 'berjalan s/d ' + stJamWIB(now) : '';
    r.sesi[s] = x; r.tot.k += x.k; r.tot.b += x.b; r.tot.n += x.n;
  });
  return r;
}
const stRp = v => formatRibuan(Math.round(v)) || '0';
function stRender(){
  const g = $('#st-grid'); if(!g) return;
  const r = stHasil;
  const kartu = (judul, sub, x, tot, dl) => `<div class="st-c${tot?' tot':''}"><h4>${judul}</h4><small>${sub}</small>
    <div class="ln"><span>Kotor</span><b>${x?stRp(x.k):'-'}</b></div>
    <div class="ln"><span>Bersih</span><b>${x?stRp(x.b):'-'}</b></div>
    <div class="ln kc"><span>Fee</span><b>${x?stRp(x.k-x.b):'-'}</b></div>
    <div class="ln kc"><span>Transaksi</span><b>${x?formatRibuan(x.n)||'0':'-'}</b></div>
    ${x && x.n ? `<button class="btn sm ghost" type="button" data-stdl="${dl}" style="width:100%;margin-top:10px" title="Download semua transaksi ${dl==='all'?'3 sesi (1 sheet per sesi)':'sesi ini'} ke Excel">⬇ Excel ${dl==='all'?'semua sesi':'sesi ' + dl.slice(1)}</button>` : ''}</div>`;
  const kk = r ? stGeser(r.tgl, -1).slice(5).split('-').reverse().join('/') : 'kemarin', kn = r ? r.tgl.slice(5).split('-').reverse().join('/') : '';
  g.innerHTML = ST_SESI.map(([s,,,jam]) => kartu('Sesi '+s.slice(1), kn + ' ' + jam + (r && r.sesi[s].ket ? ' · ' + r.sesi[s].ket : ''), r && r.sesi[s], false, s)).join('')
    + kartu('Total', r ? r.tgl + (r.lengkap ? '' : ' · hari ini (berjalan)') : '', r && r.tot, true, 'all');
  $('#st-copy').disabled = !r || !!r.jalan;
  uiAman(uiSesi);
}
// tarik semua jam transaksi yang belum ada di simpanan. diam = jalan di belakang (nggak nyentuh tampilan)
// v2.38.3: SEMUA jam yang pernah ditarik disimpan. Buka menu = angka simpanan langsung tampil (detik pertama),
// lalu cuma jam yang belum final (< 90 menit lalu) yang ditarik ulang di belakang.
const stIsi = e => e && e.d ? e.d : e;                                  // format lama: langsung map
const stFinal = (e, t, h) => !!e && !!e.d && !!e.t && stJamFinal(t, h, e.t);
async function stHitung(opsi){
  const diam = !!(opsi && opsi.diam), tgl = (opsi && opsi.tgl) || $('#st-tgl').value;
  if(!/^\d{4}-\d{2}-\d{2}$/.test(tgl)) return;
  const id = diam ? 0 : ++stRun;
  const aktif = () => !appStop && (diam || id === stRun);
  if(!diam) stJalan = true;
  const t0 = Date.now(), now = Date.now(), cache = stCacheBaca(), potong = {}, tarik = [], simpan = {};
  let tLama = 0, adaSimpanan = 0;
  stJamTrx(tgl, now).forEach(([t,h]) => {
    const k = stKunci(t,h), e = cache[k];
    if(e){ potong[k] = stIsi(e); adaSimpanan++; if(e.t) tLama = tLama ? Math.min(tLama, e.t) : e.t; }
    if(!stFinal(e, t, h)) tarik.push([t,h]);
  });
  let selesai = 0, gagal = '';
  const st = $('#st-st');
  const tampil = () => {
    if(diam || !aktif()) return;
    stHasil = stRingkas(tgl, potong, now); stHasil.jalan = selesai < tarik.length && adaSimpanan < tarik.length; stRender();
    if(selesai < tarik.length){
      st.style.color = '';
      st.textContent = adaSimpanan
        ? '↻ Angka dari simpanan' + (tLama ? ' (data ' + stJamWIB(tLama) + ' WIB)' : '') + ' · memperbarui ' + (tarik.length - selesai) + ' jam terakhir…'
        : 'Narik data ' + tgl + ' pertama kali… ' + selesai + '/' + tarik.length + ' jam (berikutnya langsung muncul)';
    }
  };
  tampil();
  await paralel(tarik, ST_PAR, async ([t,h]) => {
    if(!aktif() || gagal) return;
    try{
      const x = await stTarikJam(t, h);
      if(!aktif()) return;
      const k = stKunci(t,h); potong[k] = x;
      simpan[k] = {d:x, t:Date.now()};
    }catch(e){ gagal = e.message || 'error'; }
    selesai++; tampil();
  });
  if(Object.keys(simpan).length) stCacheSimpan(simpan);
  if(diam || !aktif()) return;
  stJalan = false;
  if(gagal){ st.style.color = '#f87171'; st.textContent = '⚠ Gagal update: ' + gagal + ' (' + qhSbSaran() + ', lalu Hitung lagi)' + (stHasil && stHasil.tot.n ? ' · angka di bawah dari simpanan, mungkin belum terbaru' : ''); return; }
  selesai = tarik.length; tampil();
  const r = stHasil; st.style.color = '';
  st.textContent = '✓ ' + tgl + ' · ' + sbFmt(r.tot.n) + ' transaksi · update ' + stJamWIB(Date.now()) + ' WIB' + (tarik.length ? ' (' + tarik.length + ' jam ditarik, ' + ((Date.now()-t0)/1000).toFixed(1) + ' dtk)' : ' (semua dari simpanan)')
    + (r.lengkap ? '' : ' · hari ini: update otomatis tiap 1 menit');
}
// v2.55.0: Download Excel per sesi — narik ulang detail transaksi (jam transaksi sama kayak hitungan kartu), dikelompokkan per Paid Date
let stDetJalan = false;
async function stTarikDetJam(tgl, h, out, seen){
  const a = stAwalJam(tgl, h), paid = new Date(a).toISOString() + ',' + new Date(a + 3600e3 - 1).toISOString();
  const trx = new Date(a - 7*864e5).toISOString() + ',' + new Date(a + 3600e3 - 1).toISOString();   // transaksi dibuat s/d 7 hari sebelum bayar
  for(let page = 1; page <= 30; page++){
    const q = new URLSearchParams({page:String(page), limit:'1000', 'filter[status]':'Success', 'filter[paid_date]':paid, 'filter[transaction_date]':trx});
    const j = await gmJsonSB(ST_API + '?' + q.toString(), 40000);
    if(!j || !Array.isArray(j.data)) throw new Error('format Deposit Report qrishoki berubah');
    j.data.forEach(x => {
      if(!/^success$/i.test(String(x.status||''))) return;
      const id = x.transaction_id || x.whitelabel_transaction_id; if(id){ if(seen.has(id)) return; seen.add(id); }
      const pd = String(x.paid_date || x.finished_at || x.transaction_date || '');
      if(!/^\d{4}-\d{2}-\d{2} \d{2}/.test(pd)) return;
      out.push({pd, td:String(x.transaction_date||''), ref:String(x.transaction_id||''), tid:String(x.whitelabel_transaction_id||''), user:String(x.member_id||''),
        k:Number(x.amount)||0, b:Number(x.total_downline_amount)||0, rrn:String(x.rrn||''), pm:String(x.payment_method||''), stl:String(x.settlement_at||x.settled_at||'')});
    });
    if(!(j.links && j.links.next) || j.data.length < 1000) return;
  }
  throw new Error('jam '+h+':00 kebanyakan transaksi (>30 halaman)');
}
async function stUnduh(pilih){
  const tgl = $('#st-tgl').value; if(!/^\d{4}-\d{2}-\d{2}$/.test(tgl) || stDetJalan) return;
  stDetJalan = true;
  const st = $('#st-st');
  let lama = st.textContent;
  const now = Date.now(), jamList = stJamTrx(tgl, now), rows = [], simpan = {};
  let n = 0, gagal = '';
  st.style.color = ''; st.textContent = `⏳ Narik detail transaksi ${tgl} buat Excel… 0/${jamList.length} jam`;
  try{
    await paralel(jamList, ST_PAR, async ([t,h]) => {
      if(appStop || gagal) return;
      try{
        const r1 = []; await stTarikDetJam(t, h, r1, new Set());
        rows.push(...r1); simpan[stKunci(t,h)] = {d:stAgregat(r1), t:Date.now()};
      }catch(e){ gagal = e.message || 'error'; }
      n++; if(!gagal) st.textContent = `⏳ Narik detail transaksi ${tgl} buat Excel… ${n}/${jamList.length} jam (${formatRibuan(rows.length)||0} trx)`;
    });
    if(appStop) return;
    if(gagal){ st.style.color = '#f87171'; st.textContent = '⚠ Gagal download: ' + gagal + ' (login qrishoki di Chrome ini)'; return; }
    // v2.55.1: hasil tarikan Excel langsung jadi angka kartu -> kartu & Excel pasti sama
    stCacheSimpan(simpan);
    if(!stJalan && $('#st-tgl').value === tgl){
      const potong = {}; Object.entries(simpan).forEach(([k,e]) => potong[k] = e.d);
      stHasil = stRingkas(tgl, potong, now); stRender();
      lama = '✓ ' + tgl + ' · ' + sbFmt(stHasil.tot.n) + ' transaksi · update ' + stJamWIB(Date.now()) + ' WIB (dari tarikan Excel)';
    }
    const hari = rows.filter(r => r.pd.slice(0,10) === tgl).sort((a,b) => a.pd < b.pd ? -1 : a.pd > b.pd ? 1 : 0);
    const sesiDari = r => { const h = +r.pd.slice(11,13); return h < 6 ? 'S1' : h < 18 ? 'S2' : 'S3'; };
    const kolom = ['#', 'Paid Date', 'Transaction Date', 'Sesi', 'Member ID', 'Whitelabel TID (TID BO)', 'Transaction ID qrishoki', 'Kotor (Amount)', 'Fee', 'Bersih (Total Downline)', 'RRN', 'Payment Method', 'Settlement'];
    const sheet = (nama, list) => {
      const baris = list.map((r, i) => [i + 1, r.pd, r.td, 'Sesi ' + sesiDari(r).slice(1), r.user, r.tid, r.ref, r.k, Math.round((r.k - r.b) * 100) / 100, r.b, r.rrn, r.pm, r.stl]);
      baris.push(['', '', '', '', '', '', 'Total:', list.reduce((a,r)=>a+r.k,0), Math.round(list.reduce((a,r)=>a+r.k-r.b,0)*100)/100, list.reduce((a,r)=>a+r.b,0), '', '', '']);
      return { nama, kolom, lebar:[7, 20, 20, 8, 18, 24, 40, 16, 12, 18, 16, 14, 20], uang:[7, 8, 9], baris };
    };
    const sesiList = pilih === 'all' ? ST_SESI.map(x => x[0]) : [pilih];
    const sheets = sesiList.map(s => { const z = ST_SESI.find(x => x[0] === s); return sheet('Sesi ' + s.slice(1) + ' (' + z[3].replace(/:/g,'.').replace(/\s/g,'') + ')', hari.filter(r => sesiDari(r) === s)); });
    xlsxUnduh(xlsxBuat(sheets), 'settlement-qrishoki_' + tgl + '_' + (pilih === 'all' ? 'semua-sesi' : 'sesi' + pilih.slice(1)) + '.xlsx');
    const jml = sheets.reduce((a, sh) => a + sh.baris.length - 1, 0);
    st.textContent = lama; toast(`⬇ Excel ${pilih === 'all' ? 'semua sesi' : 'sesi ' + pilih.slice(1)} · ${formatRibuan(jml)||0} transaksi`);
  } finally { stDetJalan = false; }
}
$('#st-grid').addEventListener('click', e => { const b = e.target.closest('[data-stdl]'); if(b) stUnduh(b.dataset.stdl); });
function stSetTgl(t){ $('#st-tgl').value = t; }
$('#st-tgl').value = stHariWIB(1);
$('#st-prev').addEventListener('click', () => { stSetTgl(stGeser($('#st-tgl').value || stHariWIB(1), -1)); stHitung(); });
$('#st-next').addEventListener('click', () => { const t = stGeser($('#st-tgl').value || stHariWIB(1), 1); if(t > stHariWIB(0)) return; stSetTgl(t); stHitung(); });
$('#st-today').addEventListener('click', () => { stSetTgl(stHariWIB(0)); stHitung(); });
$('#st-yday').addEventListener('click', () => { stSetTgl(stHariWIB(1)); stHitung(); });
$('#st-tgl').addEventListener('change', () => { if($('#st-tgl').value > stHariWIB(0)) $('#st-tgl').value = stHariWIB(0); stHitung(); });
$('#st-go').addEventListener('click', () => stHitung());
$('#st-copy').addEventListener('click', () => {
  const r = stHasil; if(!r) return;
  const v = [];
  [r.sesi.S1, r.sesi.S2, r.sesi.S3, r.tot].forEach(x => v.push(Math.round(x.k), Math.round(x.b)));
  salin(v.join('\t')); toast('8 kolom settlement ' + r.tgl + ' disalin' + (r.lengkap ? '' : ' (hari ini, belum lengkap)'));
});
// v2.38.2: begitu halaman BO kebuka, data kemarin & hari ini disiapin di belakang -> buka menu Settlement langsung muncul.
// Tiap 1 menit: kalau menu Settlement lagi kebuka & tanggalnya hari ini -> update di layar; kalau nggak -> cuma isi simpanan (tiap 10 menit).
const stMenuBuka = () => !root.classList.contains('hide') && !!root.querySelector('.view.act[data-view="settle"]');
setTimeout(async () => {
  if(appStop) return;
  try{ await stHitung({diam:true, tgl:stHariWIB(1)}); await stHitung({diam:true, tgl:stHariWIB(0)}); }catch(e){}
  if(!appStop && !stHasil && !stJalan) stHitung();
}, 3000);
const stLoop = setInterval(() => {
  if(appStop || stJalan || sbSibuk) return;   // v2.42.3: lagi Salin settlement -> deposit nggak narik dulu (biar request Salin nggak antre)
  if(stMenuBuka() && $('#st-tgl').value === stHariWIB(0)) stHitung();
  else stHitung({diam:true, tgl:stHariWIB(0)}).catch(()=>{});   // jam terakhir hari ini selalu segar di simpanan
}, 60000);
stRender();

// ===== SETTLEMENT BERJALAN (v2.40.0, di BO) =====
// = Active balance (credit agent qrishoki) + WD belum selesai + WD Success, hari ini 00:00 WIB s/d sekarang.
// WD dijumlah per baris pakai Amount (udah termasuk Downline Fee) — endpoint /total qrishoki nggak ngitung fee.
let sbData = null, sbJalan = false, sbT = 0, sbErr = '';
const sbFmt = (v, sep) => Math.round(Number(v)||0).toString().replace(/\B(?=(\d{3})+(?!\d))/g, sep || ',');   // v2.42.1: pakai koma (sama kayak yang disalin)
function sbWeb(){
  let manual = ''; try{ manual = GM_getValue('wdm_sb_web', '') || ''; }catch(e){}
  return manual ? {nama:manual, manual:true} : {nama:namaWebBO(), manual:false};
}
// v2.41.0 hampir real-time: data WD disimpan per transaksi (SBM). Tiap ±2 dtk: saldo + 100 WD terbaru hari ini (cepat),
// tiap 30 dtk: tarik penuh Success + status belum selesai (biar yang ketinggalan ikut kebenerin).
const SB_FAST_MS = 2000, SB_FULL_MS = 30000;
let sbAkun = '';
let SBM = new Map(), sbHari = '', sbTFull = 0, sbBal = NaN, sbTBal = 0;
const sbId = r => String((r.transaction_id && (r.transaction_id.name || r.transaction_id)) || r.whitelabel_transaction_id || '');
const sbAmt = r => { const fe = Number(r.fee_amount)||0, a = Number(r.amount); return [isFinite(a) && a ? a : (Number(r.total_downline_amount)||0) + fe, fe]; };
const sbLacak = st => /^success$/i.test(st) || QH_STAT_LIST.some(x => x.toLowerCase() === String(st).toLowerCase());
function sbMasuk(m, r){
  const id = sbId(r); if(!id) return;
  const st = String(r.status||'');
  if(!sbLacak(st)){ m.delete(id); return; }
  const [a, fe] = sbAmt(r); m.set(id, [st, a, fe]);
}
// v2.42.3: request settlement dikasih batas waktu pendek + coba ulang 1x (kadang request qrishoki nyangkut puluhan detik)
async function sbGet(url, tmo){
  try{ return await gmJsonSB(url, tmo); }
  catch(e){ if(/timeout|nggak bisa dihubungi/.test(e.message)) return gmJsonSB(url, tmo); throw e; }
}
async function sbList(q, maks){
  const out = [], lim = q.limit || 1000;
  for(let page = 1; page <= maks; page++){
    const x = await sbGet(QH_API + '?' + new URLSearchParams(Object.assign({page:String(page), limit:String(lim)}, q.f)), lim <= 100 ? 6000 : 15000);
    if(!x || !Array.isArray(x.data)) throw new Error('format WD report qrishoki berubah');
    out.push(...x.data);
    if(!(x.links && x.links.next) || x.data.length < lim) break;
  }
  return out;
}
const sbRange = () => qhIsoWIB(0, true) + ',' + new Date().toISOString();
async function sbSaldo(){
  const me = await sbGet(QH_HOST + '/api/employee/auth/me', 6000);
  const bal = me && me.data && me.data.agent ? Number(me.data.agent.credit) : NaN;
  if(!isFinite(bal)) throw new Error('active balance qrishoki nggak kebaca');
  sbBal = bal; sbTBal = Date.now(); sbAkun = qhAkun(me).nama;
}
async function sbFull(){
  const range = sbRange(), hari = stHariWIB(0);
  const hasil = await Promise.all([sbSaldo(), ...['Success', ...QH_STAT_LIST].map(st => sbList({f:{'filter[status]':st, 'filter[transaction_date]':range}}, 20))]);
  const m = new Map(); hasil.slice(1).flat().forEach(r => sbMasuk(m, r));
  SBM = m; sbHari = hari; sbTFull = Date.now();
}
async function sbFast(){
  if(sbHari !== stHariWIB(0)) return sbFull();   // ganti hari -> mulai dari nol
  const [, rows] = await Promise.all([sbSaldo(), sbList({limit:100, f:{'filter[transaction_date]':sbRange()}}, 1)]);
  rows.forEach(r => sbMasuk(SBM, r));
}
function sbHitung(){
  const suc = [0,0,0], pend = [0,0,0], rinci = {};
  SBM.forEach(([st, a, fe]) => {
    const t = /^success$/i.test(st) ? suc : pend; t[0] += a; t[1]++; t[2] += fe;
    if(t === pend) rinci[st] = (rinci[st]||0) + 1;
  });
  return {bal:sbBal, pend, suc, t:sbTBal || Date.now(), rinci:Object.entries(rinci)};
}
async function sbAmbil(penuh){
  if(sbJalan || appStop) return; sbJalan = true; $('#sb-st').style.color = ''; if(!sbData) $('#sb-st').textContent = 'Ngambil data qrishoki…';
  try{
    if(penuh || !sbTFull || Date.now() - sbTFull > SB_FULL_MS) await sbFull(); else await sbFast();
    sbData = sbHitung(); sbErr = '';
  }catch(e){ sbErr = e.message || 'error'; }
  finally{ sbJalan = false; sbT = Date.now(); if(!appStop) sbRender(); }
}
function sbRender(){
  const d = sbData, w = sbWeb();
  if(!$('#sb-web-l').querySelector('input')) $('#sb-web').textContent = (w.nama || '⚠ belum kebaca, klik buat isi') + (w.manual ? ' (manual)' : '');
  sbRenderTombol();
  if(d){
    $('#sb-total').textContent = 'Rp ' + sbFmt(d.bal + d.pend[0] + d.suc[0]);
    $('#sb-bal').textContent = 'Rp ' + sbFmt(d.bal);
    // v2.45.0: kartu WD Pending / Success tampil TANPA fee (fee ditulis di keterangan), total settlement tetap termasuk fee
    $('#sb-pend').textContent = 'Rp ' + sbFmt(d.pend[0] - d.pend[2]); $('#sb-pend-s').textContent = d.pend[1] + ' trx · fee ' + sbFmt(d.pend[2]) + (d.rinci.length ? ' · ' + d.rinci.map(x => x[0] + ' ' + x[1]).join(', ') : '');
    $('#sb-suc').textContent = 'Rp ' + sbFmt(d.suc[0] - d.suc[2]); $('#sb-suc-s').textContent = d.suc[1] + ' trx · fee ' + sbFmt(d.suc[2]);
    $('#sb-fee').textContent = 'Rp ' + sbFmt(d.pend[2] + d.suc[2]); $('#sb-fee-s').textContent = 'Pending ' + sbFmt(d.pend[2]) + ' + Success ' + sbFmt(d.suc[2]);
  }
  const st = $('#sb-st');
  if(sbErr){ st.style.color = '#f87171'; st.textContent = '⚠ ' + sbErr + ' (' + qhSbSaran() + ')' + (d ? ' · angka terakhir ' + stJamWIB(d.t) + ' WIB' : ''); }
  else if(d){
    const umur = Math.round((Date.now() - d.t)/1000);
    st.style.color = umur > 15 ? '#fbbf24' : '';
    st.textContent = (umur > 15 ? '⚠ qrishoki lambat, data ' + umur + ' dtk lalu' : '● live') + (sbAkun ? ' · akun qrishoki: ' + sbAkun + ' (' + (qhSbEfektif() === 'lain' ? 'profile lain' : 'Chrome ini') + ')' : '') + ' · update ' + new Date(d.t + 7*3600e3).toISOString().slice(11,19) + ' WIB · tiap ±2 dtk (cek penuh tiap 30 dtk)';
  }
}
$('#sb-ref').addEventListener('click', () => sbAmbil());
// v2.45.0: copy angka per kartu (format koma, tanpa "Rp")
const SB_CP = {bal:['Active balance', d => d.bal], pend:['WD Pending (tanpa fee)', d => d.pend[0] - d.pend[2]], suc:['WD Success (tanpa fee)', d => d.suc[0] - d.suc[2]], fee:['Total fee', d => d.pend[2] + d.suc[2]]};
root.querySelector('[data-view="settle"] .sb-wrap').addEventListener('click', e => {
  const b = e.target.closest('.sb-cp'); if(!b) return;
  const x = SB_CP[b.dataset.cp]; if(!x) return;
  if(!sbData) return toast('Data settlement belum ada');
  const t = sbFmt(x[1](sbData)); salin(t); toast(x[0] + ' disalin: ' + t);
});
// v2.40.1: Salin = Auto Confirm & Auto Reject DIMATIIN dulu (saldo qrishoki nggak jalan), nunggu proses yang lagi jalan selesai,
// ambil angka terbaru, baru disalin. Tombol jadi "Selesai" -> klik = Auto Confirm / Auto Reject balik ke keadaan sebelumnya.
// Status jeda disimpan di cfg.sbJeda (tetap kejeda walau halaman di-refresh).
let sbTeks = '', sbSibuk = false;
const sbJeda = () => cfg.sbJeda && typeof cfg.sbJeda === 'object' ? cfg.sbJeda : null;
function sbRenderTombol(){
  const j = sbJeda(), b = $('#sb-copy'), b2 = $('#sb-copy2'), box = $('#sb-pause');
  if(sbSibuk) return;
  if(j){
    b.disabled = false; b.className = 'btn sm green'; b.textContent = '✓ Selesai (nyalain lagi auto)';
    b2.style.display = sbTeks ? '' : 'none';
    box.style.display = ''; box.innerHTML = '⏸ Auto Confirm &amp; Auto Reject <b>dimatiin</b> sejak ' + stJamWIB(j.t) + ' WIB buat settlement' + (sbTeks ? ' · disalin: <b style="color:#fff">' + esc(sbTeks.replace('\n', ' · ')) + '</b>' : '') + '. Klik <b>Selesai</b> buat nyalain lagi.';
  } else {
    b.disabled = !sbData; b.className = 'btn sm'; b.textContent = '⧉ Salin WEB + nominal';
    b2.style.display = 'none'; box.style.display = 'none';
  }
}
$('#sb-copy').addEventListener('click', async () => {
  if(sbSibuk) return;
  const b = $('#sb-copy');
  if(sbJeda()){
    const j = sbJeda();
    cfg.autoConfirm = !!j.c; cfg.autoReject = !!j.r; delete cfg.sbJeda; saveCfg(); renderToggle(); renderPending();
    log('info', 'Settlement selesai: Auto Confirm ' + (cfg.autoConfirm?'ON':'OFF') + ', Auto Reject ' + (cfg.autoReject?'ON':'OFF') + ' (balik kayak sebelum jeda)');
    toast('Auto Confirm / Auto Reject nyala lagi'); sbTeks = ''; sbRenderTombol(); return;
  }
  sbSibuk = true; b.disabled = true;
  cfg.sbJeda = {c:!!cfg.autoConfirm, r:!!cfg.autoReject, t:Date.now()};
  cfg.autoConfirm = false; cfg.autoReject = false; saveCfg(); renderToggle(); renderPending();
  log('info', 'Settlement: Auto Confirm & Auto Reject dimatiin sementara (saldo dikunci buat salin nominal)');
  try{
    const t0 = Date.now();
    // v2.42.2: nggak nunggu satu siklus auto penuh lagi. Cukup nunggu request confirm / reject yang LAGI DIKIRIM (biasanya < 1 dtk);
    // yang belum dikirim langsung ditahan (lihat klaim()).
    b.textContent = '⏳ Nunggu WD yang lagi dikirim…';
    for(let i = 0; i < 60 && KLAIM.size && !appStop; i++) await new Promise(r => setTimeout(r, 150));
    b.textContent = '⏳ Ambil angka terbaru…';
    while(sbJalan && !appStop) await new Promise(r => setTimeout(r, 100));
    // data per WD udah segar (live tiap ±2 dtk) -> cukup saldo + 100 WD terbaru. Tarik penuh cuma kalau datanya belum ada / basi.
    sbT = 0; await sbAmbil(!sbTFull || Date.now() - sbTFull > 60000);
    if(sbErr || !sbData) throw new Error(sbErr || 'data belum ada');
    sbTeks = (sbWeb().nama || 'WEB') + '\n' + sbFmt(sbData.bal + sbData.pend[0] + sbData.suc[0], ',');
    await salin(sbTeks); toast('Disalin (' + ((Date.now() - t0)/1000).toFixed(1) + ' dtk): ' + sbTeks.replace('\n', ' · '));
  }catch(e){ toast('Gagal ambil angka: ' + (e.message||e) + ' · auto tetap dimatiin, klik Selesai buat nyalain lagi'); }
  finally{ sbSibuk = false; sbRenderTombol(); }
});
sbRenderTombol();
// v2.65.0: pilihan login qrishoki khusus Settlement
function sbQsTampil(teks, warna){
  const p = qhSbPakai(), ef = qhSbEfektif(), ada = qhSesiAda(), el = $('#sb-qs-st');
  $('#sb-qs-pakai').value = p;
  $('#sb-qs-box').style.display = p === 'lain' || (ef === 'lain' && !ada) ? '' : 'none';   // pilih Profile lain = bisa tempel / ganti sesi
  el.textContent = teks != null ? teks : (p === 'ikut' ? '→ sekarang: ' : '') + (ef === 'lain' ? (ada ? 'sesi profile lain' : '⚠ sesi profile lain belum ditempel') : 'login Chrome ini');
  el.style.color = warna || (ef === 'lain' && !ada ? '#fbbf24' : ef === 'lain' ? '#4ade80' : '#94a3b8');
}
function sbQsReset(){
  SBM = new Map(); sbAkun = ''; sbHari = ''; sbTFull = 0; sbBal = NaN; sbTBal = 0; sbData = null; sbErr = ''; bmData = null; bmErr = '';
  try{ GM_setValue(stKeyWeb(), {}); }catch(e){}   // akun qrishoki bisa beda -> simpanan settlement per sesi web ini dibuang
  stHasil = null; sbQsTampil();
  if(stMenuBuka()){ sbAmbil(true); bmAmbil(); Promise.resolve().then(() => stHitung({})).catch(() => {}); }
}
$('#sb-qs-pakai').addEventListener('change', e => {
  const v = e.target.value, lama = qhSbEfektif();
  qhSbSimpan(v);
  log('info', 'Login qrishoki Settlement ' + location.host + ': ' + ({ikut:'ikut panel Refund', biasa:'Chrome ini', lain:'Profile lain (sesi tempel)'})[v] + (qhSbEfektif() === 'lain' && !qhSesiAda() ? ' — sesi belum ditempel' : ''));
  if(qhSbEfektif() !== lama) sbQsReset(); else sbQsTampil();
});
$('#sb-qs-save').addEventListener('click', async () => {
  const sesi = rapikanSesi($('#sb-qs-in').value);
  if(!sesi){ sbQsTampil('· isi cookie kosong / format salah', '#f87171'); return; }
  const b = $('#sb-qs-save'); b.disabled = true; sbQsTampil('· ngetes...', '#fbbf24');
  try{
    const nama = await tesSesiQH(sesi);
    qhSesiSimpan(sesi); $('#sb-qs-in').value = '';
    if(qhSbPakai() === 'ikut') qhSbSimpan('lain');   // nempel dari sini = Settlement pakai profile lain, Refund nggak diubah
    log('info', 'Sesi qrishoki tempel (Settlement) aktif buat ' + location.host, String(nama));
    tampilSesiQH(); sbQsReset(); sbQsTampil('· sesi profile lain aktif (' + nama + ')', '#4ade80');
  }catch(e){ sbQsTampil('· gagal: ' + e.message, '#f87171'); }
  finally{ b.disabled = false; }
});
sbQsTampil();
if(sbJeda()) setTimeout(() => { if(!appStop) toast('⏸ Auto Confirm / Reject masih dimatiin buat settlement — menu Settlement → Selesai'); }, 1500);
$('#sb-copy2').addEventListener('click', () => { if(sbTeks){ salin(sbTeks); toast('Disalin lagi: ' + sbTeks.replace('\n', ' · ')); } });
$('#sb-web-l').addEventListener('click', e => {
  if(!e.target.closest('#sb-web')) return;
  const w = sbWeb(), b = $('#sb-web');
  const i = document.createElement('input'); i.className = 'txt'; i.style.cssText = 'width:150px;display:inline-block;text-transform:uppercase;padding:3px 6px';
  i.value = w.manual ? w.nama : ''; i.placeholder = w.nama || 'nama web';
  b.replaceWith(i); i.focus();
  const selesai = simpan => { if(simpan){ try{ GM_setValue('wdm_sb_web', i.value.trim().toUpperCase()); }catch(x){} } i.replaceWith(b); sbRender(); };
  i.addEventListener('keydown', k => { if(k.key === 'Enter') selesai(true); else if(k.key === 'Escape') selesai(false); });
  i.addEventListener('blur', () => { if(i.isConnected) selesai(false); });
  i.title = 'Enter = simpan · kosong = otomatis dari banner BO';
});
// ===== BALANCE MUTATION REPORT (v2.46.0) =====
// Qrishoki /api/employee/reports/agent-credit-histories/total, filter type=Settlement, hari ini WIB. Gross = amount, Nett = total_amount.
const BM_API = QH_HOST + '/api/employee/reports/agent-credit-histories';
let bmData = null, bmJalan = false, bmT = 0, bmErr = '';
async function bmAmbil(){
  if(bmJalan || appStop) return; bmJalan = true;
  if(!bmData) $('#bm-st').textContent = 'Ngambil Balance Mutation qrishoki…';
  try{
    const tgl = stHariWIB(0), a = stAwalJam(tgl, 0);
    const f = {'filter[type]':'Settlement', 'filter[transaction_date]': new Date(a).toISOString() + ',' + new Date(a + 864e5 - 1).toISOString()};
    const [tot, list] = await Promise.all([
      sbGet(BM_API + '/total?' + new URLSearchParams(f), 8000),
      sbGet(BM_API + '?' + new URLSearchParams(Object.assign({page:'1', limit:'1'}, f)), 8000)
    ]);
    const x = tot && Array.isArray(tot.data) ? (tot.data[0] || {amount:0, total_amount:0}) : null;
    if(!x) throw new Error('format Balance Mutation qrishoki berubah');
    bmData = {g:Number(x.amount)||0, n:Number(x.total_amount)||0, trx:list && list.meta ? +list.meta.total || 0 : null, tgl, t:Date.now()}; bmErr = '';
  }catch(e){ bmErr = e.message || 'error'; }
  finally{ bmJalan = false; bmT = Date.now(); if(!appStop) bmRender(); }
}
function bmRender(){
  const d = bmData;
  $('#bm-web').textContent = sbWeb().nama || '⚠ belum kebaca (isi di Settlement berjalan)';
  if(d){
    $('#bm-g').textContent = 'Rp ' + sbFmt(d.g); $('#bm-nt').textContent = 'Rp ' + sbFmt(d.n);
    $('#bm-n').textContent = d.trx == null ? '-' : d.trx + ' trx';
  }
  const st = $('#bm-st');
  if(bmErr){ st.style.color = '#f87171'; st.textContent = '⚠ ' + bmErr + ' (' + qhSbSaran() + ')' + (d ? ' · angka terakhir ' + stJamWIB(d.t) + ' WIB' : ''); }
  else if(d){ st.style.color = ''; st.textContent = '● ' + d.tgl + ' · update ' + new Date(d.t + 7*3600e3).toISOString().slice(11,19) + ' WIB'; }
}
$('#bm-ref').addEventListener('click', () => bmAmbil());
root.querySelector('[data-view="settle"]').addEventListener('click', e => {
  const b = e.target.closest('[data-bm]'); if(!b) return;
  if(!bmData) return toast('Data Balance Mutation belum ada');
  const t = sbFmt(b.dataset.bm === 'g' ? bmData.g : bmData.n);
  salin(t); toast((b.dataset.bm === 'g' ? 'Gross' : 'Nett') + ' Amount disalin: ' + t);
});
let sbRT = 0;
const sbLoop = setInterval(() => {
  if(appStop || sbSibuk || !stMenuBuka()) return;
  if(Date.now() - sbT > SB_FAST_MS - 500) sbAmbil();
  if(Date.now() - bmT > 10000) bmAmbil();
  if(sbJalan && sbData && Date.now() - sbRT > 1000){ sbRT = Date.now(); sbRender(); }   // request nyangkut -> umur data tetap kelihatan
}, 500);

// ===== NAVIGASI =====
function bukaView(v){
  if(UI_BARU) v = uiView(v);
  root.querySelectorAll('.view').forEach(s=>s.classList.toggle('act', s.dataset.view===v));
  root.querySelectorAll('.nav').forEach(n=>n.classList.toggle('act', n.dataset.v===v));
  root.querySelectorAll('.tab').forEach(t=>t.classList.toggle('act', t.dataset.go===v));
  if(v==='adjust'){ setTimeout(()=>{ const q=$('#adj-paste'); if(q && !ADJ_ROWS.length) q.focus(); }, 50); }
  if(v==='account'){ amFormListing().catch(()=>{}); setTimeout(()=>{ const q=$('#am-q-user'); if(q && !am.id) q.focus(); }, 50); amIsiAgent(); }
  if(v==='wdmanual'){ try{ renderWdManual(); }catch(e){} }
  if(v==='settle'){ sbRender(); if(Date.now() - sbT > 1500) sbAmbil(); }
  if(v==='settle' && !stHasil && !stJalan) stHitung();
  if(v==='settle' && stHasil && stHasil.tgl === stHariWIB(0) && !stJalan) stHitung();   // hari ini: update tiap menu dibuka
  if(v==='selisih'){ const t=$('#sl-tgl'); if(t && !t.value) t.value=stHariWIB(1); }
}
root.querySelectorAll('.nav').forEach(n=>n.addEventListener('click',()=>bukaView(n.dataset.v)));
root.querySelectorAll('.tab').forEach(t=>t.addEventListener('click',()=>bukaView(t.dataset.go)));
$('#w-card-pend-box').addEventListener('click', e=>{ if(e.target.closest('button')) return; bukaView('pending'); });

function sembunyi(){ root.classList.add('hide'); fab.style.display='flex'; }
$('#w-min').addEventListener('click', sembunyi);
$('#w-close').addEventListener('click', sembunyi);
fab.addEventListener('click', ()=>{ root.classList.remove('hide'); fab.style.display='none'; });

// ===== INPUT NOMINAL & SIMPAN =====
['#w-min-in','#w-max-in'].forEach(id=>{
  const el=$(id);
  el.addEventListener('input', function(){
    const pos=this.selectionStart, before=this.value.length;
    this.value=formatRibuan(this.value);
    const d=this.value.length-before; this.setSelectionRange(pos+d,pos+d);
  });
});
function flash(id){ const m=$(id); m.style.visibility='visible'; setTimeout(()=>m.style.visibility='hidden',1500); }
function isiNewMember(){
  const c=$('#w-newm'), st=$('#w-newm-st'); if(!c) return;
  c.checked=!!cfg.newMember;
  if(st){ st.textContent=cfg.newMember?'ON':'OFF — dibiarkan pending'; st.style.color=cfg.newMember?'#4ade80':'#f87171'; }
}
$('#w-newm').addEventListener('change', e=>{
  cfg.newMember=e.target.checked; saveCfg(); isiNewMember(); renderPending();
  log('info','Proses NEW MEMBER '+(cfg.newMember?'ON — WD First Time diproses kayak biasa':'OFF — WD First Time dibiarkan pending (manual)'));
});
isiNewMember();
function isiCekWB(){
  const c=$('#w-wbon'), st=$('#w-wbon-st'); if(!c) return;
  c.checked=!!cfg.cekWB;
  if(st){ st.textContent=cfg.cekWB?'ON':'OFF — WD nggak dicek WB'; st.style.color=cfg.cekWB?'#4ade80':'#f87171'; }
}
$('#w-wbon').addEventListener('change', e=>{
  cfg.cekWB=e.target.checked; saveCfg(); isiCekWB(); renderPending();
  if(cfg.cekWB) cekWB();
  log('info','Cek INVALID WB100% '+(cfg.cekWB?'ON — WD ditahan sampai lolos cek WB':'OFF — WD diproses tanpa cek WB'));
});
isiCekWB();
$('#w-save-c').addEventListener('click', ()=>{
  const mn=unformat($('#w-min-in').value), mx=unformat($('#w-max-in').value);
  if(mx && mn>mx){ toast('Min nggak boleh lebih besar dari Max'); return; }
  cfg.min=mn; cfg.max=mx; saveCfg(); renderPending(); flash('#w-msg-c');
  log('info',`Batas nominal: Rp ${formatRibuan(mn)} – Rp ${formatRibuan(mx)}`);
});
$('#w-save-r').addEventListener('click', ()=>{ cfg.remark=$('#w-remark').value; saveCfg(); isiRemark(); flash('#w-msg-r'); });
$('#w-warna-def').addEventListener('click', ()=>{ $('#w-warna').value=WARNA_DEFAULT; });
$('#w-save-s').addEventListener('click', ()=>{
  cfg.interval=Math.max(5,Math.min(300,parseInt($('#w-int').value)||10));
  cfg.warna=$('#w-warna').value.trim()||WARNA_DEFAULT;
  cfg.autoDouble=false;   // dikunci OFF
  saveCfg(); isiSettings(); renderPending(); flash('#w-msg-s');
  if(scriptActive) jadwal();
});
function isiSettings(){
  $('#w-min-in').value=formatRibuan(cfg.min); $('#w-max-in').value=formatRibuan(cfg.max);
  $('#w-int').value=cfg.interval; $('#w-warna').value=cfg.warna; $('#w-cdbl').checked=false;
  $('#w-per').value=String(cfg.perPage); $('#w-f-int').textContent=cfg.interval;
}

// ==========================================================
// 👥 ACCOUNT MANAGEMENT (Bank Helper)
// - Cari username / rekening lewat /account_listing.
// - Saldo, Status (On/Off) & Suspend (No/Suspended) member diambil dari Account Listing.
//   Kolom Status & Suspend di BO isinya <span id="status_<id>_display">On</span> + <select> tersembunyi,
//   jadi yang dibaca span _display-nya (bukan teks seluruh sel).
// - Data rekening dibaca & diubah lewat halaman /member_details/<id> (iframe tersembunyi),
//   jadi semua jalan dari dashboard tanpa pindah halaman.
// ==========================================================
const AM_LABEL = {5:'Bank', 7:'E-Wallet', 6:'Pulsa'};
const AM_METHODS = [5, 7, 6];
const AM_PKEY = 'wdm_am_providers';
const AM_LIST_PATH = '/account_listing';
const am = { frame:null, id:null, user:'', providers:[], loaded:false, running:false, loading:false, mode:'add', hasil:null, q:'', cs:null, csBusy:false, pick:{add:null, swap:null}, saldo:null };
const SALDO = new Map();   // id member -> {bal, ref, sts, sus, t} (cache dari hasil Account Listing)

// Status: On / Off  ·  Suspend: No / Suspended
const amOn  = s => /^(on|active|aktif|1)$/i.test(String(s||'').trim());
const amSus = s => /^(suspended|suspend|yes|1)$/i.test(String(s||'').trim());
function htmlAkun(x){
  if(!x || (!x.sts && !x.sus)) return '';
  const on=amOn(x.sts), sus=amSus(x.sus);
  return `<span class="bd ${on?'on':'off'}" title="Status">${on?'●':'○'} Status ${esc(x.sts||'-')}</span> `
       + `<span class="bd ${sus?'lock':'on'}" title="Suspend">${sus?'🔒':'🔓'} ${sus?'Suspended':'Suspend '+esc(x.sus||'No')}</span>`;
}

async function amWait(fn, timeout=10000){
  const t=Date.now();
  while(Date.now()-t<timeout){
    let v=null; try{ v=fn(); }catch(e){ v=null; }
    if(v) return v;
    await sleep(100);
  }
  return null;
}
function amIframe(src){
  const f=document.createElement('iframe');
  f.setAttribute('aria-hidden','true'); f.tabIndex=-1;
  f.style.cssText='position:fixed;left:-20000px;top:0;width:1280px;height:900px;border:0;opacity:0;pointer-events:none;';
  f.src=src; document.body.appendChild(f);
  return f;
}
function amStatus(t, err){ const e=$('#am-st'); if(!e) return; e.textContent=t||''; e.style.color=err?'#f87171':'#a5d6a7'; }
const amFW = () => am.frame && am.frame.contentWindow;
const amFD = () => { try{ return am.frame && am.frame.contentDocument; }catch(e){ return null; } };
const amJQ = (...a) => amFW().jQuery(...a);
function amSetVal(el, v){
  const E=amFW().Event;
  el.value=v;
  el.dispatchEvent(new E('input',{bubbles:true}));
  el.dispatchEvent(new E('change',{bubbles:true}));
}
const amAktif = s => /active/i.test(s||'') && !/inactive/i.test(s||'');
const amCleanNo = v => String(v||'').replace(/[\s-]/g,'');
// provider dianggap sama kalau teksnya sama, atau sama-sama kebaca gateway yang sama
const amSamaProv = (a, b) => {
  if(normTeks(a) === normTeks(b)) return true;
  const ga = matchGw(a), gb = matchGw(b);
  return !!ga && ga === gb;
};
// Format saldo seperti di BO (1,234.00)
const fmtSaldo = s => {
  const v = angka(s);
  return v == null ? (String(s||'').trim() || '-') : v.toLocaleString('en-US', {minimumFractionDigits:2, maximumFractionDigits:2});
};

// ---------- CARI USERNAME / REKENING ----------
// Baca hasil Account Listing: id, username, + Balance / Referral Balance / Status / Suspend dari kolom tabel
function amParseLinks(d){
  const out=[], seen=new Set(), hdrCache=new Map();
  const hdr=tbl=>{
    if(!tbl) return [];
    if(!hdrCache.has(tbl)) hdrCache.set(tbl, [...tbl.querySelectorAll('thead th')].map(th=>th.textContent.trim().toLowerCase().replace(/\s+/g,' ')));
    return hdrCache.get(tbl);
  };
  d.querySelectorAll('a[href*="member_details/"], [onclick*="member_details/"]').forEach(el=>{
    const s=(el.getAttribute('href')||'')+' '+(el.getAttribute('onclick')||'');
    const m=s.match(/member_details\/([^'"?#\/\s)]+)/); if(!m) return;
    const id=decodeURIComponent(m[1]);
    const u=(el.innerText||el.textContent||'').trim();
    if(!u || seen.has(id)) return;
    seen.add(id);
    const tr=el.closest('tr'), h=hdr(tr && tr.closest('table'));
    const bersih=t=>String(t||'').trim().replace(/\s+/g,' ');
    // Pakai span "<kolom>_<id>_display" kalau ada (sel Status / Suspend juga berisi <select> tersembunyi)
    const disp=key=>{
      const e=tr && (tr.querySelector(`[id="${key}_${id}_display"]`) || tr.querySelector(`[id^="${key}_"][id$="_display"]`));
      return e ? bersih(e.textContent) : null;
    };
    const cel=(re, key)=>{
      if(key){ const v=disp(key); if(v!=null) return v; }
      const i=h.findIndex(t=>re.test(t));
      const td=(i>=0 && tr) ? tr.children[i] : null;
      if(!td) return '';
      const sp=td.querySelector('[id$="_display"]');
      if(sp) return bersih(sp.textContent);
      // fallback: buang isi <select>/<input> tersembunyi
      const c=td.cloneNode(true); c.querySelectorAll('select,option,input,script').forEach(x=>x.remove());
      return bersih(c.textContent);
    };
    const x={id, username:u, agent:cel(/^(agent|member|player) id$/), bal:cel(/^balance$/), ref:cel(/^referral balance$/), sts:cel(/^status$/,'status'), sus:cel(/^suspend$/,'suspend'), nama:cel(/^account name$/,'firstname')};
    if(x.bal || x.sts || x.sus || x.agent) SALDO.set(id, {agent:x.agent, bal:x.bal, ref:x.ref, sts:x.sts, sus:x.sus, nama:x.nama, t:Date.now()});
    out.push(x);
  });
  return out;
}
function amPendingMembers(){
  const seen=new Set(), out=[];
  ROWS.forEach(r=>{ const id=playerIdDari(r.key); if(!id || seen.has(id)) return; seen.add(id); out.push({id, username:r.user}); });
  return out;
}
// Form Account Listing (POST /account_listing)
let amFormCache=null;
async function amFormListing(){
  if(amFormCache) return amFormCache;
  const r=await fetch(AM_LIST_PATH,{credentials:'include'});
  if(r.redirected && /login|signin/i.test(r.url)) throw new Error('sesi BO habis');
  if(!r.ok) throw new Error('Account Listing HTTP '+r.status);
  const doc=new DOMParser().parseFromString(await r.text(),'text/html');
  const f=doc.getElementById('member_search_form') || doc.querySelector('form[action*="account_listing"]');
  if(!f) throw new Error('form Account Listing nggak ketemu (sesi BO habis?)');
  const pairs=[];
  [...f.elements].forEach(el=>{
    if(!el.name || el.disabled) return;
    const t=(el.type||'').toLowerCase();
    if(t==='submit' || t==='button' || t==='file') return;
    if((t==='checkbox' || t==='radio') && !el.checked) return;
    if(el.tagName==='SELECT'){
      const sel=[...el.options].filter(o=>o.selected);
      if(el.multiple){ sel.forEach(o=>pairs.push([el.name,o.value])); return; }
      pairs.push([el.name, (sel[0]||el.options[0]||{}).value||'']); return;
    }
    pairs.push([el.name, el.value||'']);
  });
  amFormCache={action:absUrl(f.getAttribute('action')||AM_LIST_PATH), pairs};
  return amFormCache;
}
// Cari lewat Account Listing. mode: 'user' (username) / 'bank' (nomor / nama rekening)
async function amListing(mode, q){
  const bank=mode==='bank';
  let hasil=null;
  for(let coba=0; coba<2 && !hasil; coba++){
    const f=await amFormListing();
    const body=new URLSearchParams();
    f.pairs.forEach(([k,v])=>{
      if(k==='_token') v=csrf()||v;
      else if(k==='form_select') v=bank?'user_account_number':'user_name';
      else if(k==='user_name') v=bank?'':q;
      else if(k==='all') v='0';
      else if(k==='rows') v='100';
      else if(k==='user_account_number') v=bank?q:'';
      else if(k==='user_mobile' || k==='user_email') v='';
      body.append(k,v);
    });
    const fld=bank?'user_account_number':'user_name';
    if(!f.pairs.some(([k])=>k===fld)) body.append(fld,q);
    const r=await fetch(f.action,{method:'POST', credentials:'include', headers:{'Content-Type':'application/x-www-form-urlencoded'}, body:body.toString()});
    if(r.redirected && /login|signin/i.test(r.url)) throw new Error('sesi BO habis');
    if(r.status===419){ amFormCache=null; continue; }   // token kadaluarsa -> ambil form baru
    if(!r.ok) throw new Error('HTTP '+r.status);
    const doc=new DOMParser().parseFromString(await r.text(),'text/html');
    if(doc.querySelector('input[type=password]')) throw new Error('sesi BO habis');
    hasil=amParseLinks(doc);
  }
  if(!hasil) throw new Error('search gagal, coba lagi');
  return hasil;
}

// ---------- SALDO + STATUS + SUSPEND MEMBER ----------
let amSaldoReq=0;
function amRenderCsBar(){
  const s=am.saldo, ok=s && s.st==='ok' && s.sus;
  const bSus=root.querySelector('#cs-bar [data-cs="sus"]'), bUn=root.querySelector('#cs-bar [data-cs="unsus"]');
  if(!bSus || !bUn) return;
  const kunci = ok && amSus(s.sus);
  bSus.classList.toggle('dim', !!kunci);
  bUn.classList.toggle('dim', !!(ok && !kunci && amOn(s.sts)));
  bSus.title = ok ? `Sekarang: Status ${s.sts||'-'} · Suspend ${s.sus||'-'}` : 'Kunci akun (Status Off + Suspended)';
  bUn.title  = ok ? `Sekarang: Status ${s.sts||'-'} · Suspend ${s.sus||'-'}` : 'Buka kunci akun (Status On + Suspend No)';
}
// Member ID (Agent ID dari Account Listing) di header, klik = buka Member details
function amAgent(id){ const s=SALDO.get(id); return (s && s.agent) || ''; }
function amRenderMid(){
  const a=$('#am-d-mid'); if(!a) return;
  const s=am.saldo, ag=(s && s.agent) || amAgent(am.id);
  a.textContent = ag || (s && s.st==='load' ? '…' : (s && s.st==='err' ? '?' : '-'));
  a.href = am.id ? location.origin+'/member_details/'+encodeURIComponent(am.id) : '#';
}
function amRenderSaldo(){
  amRenderMid();
  const el=$('#am-d-bal'), ak=$('#am-d-akun'); if(!el) return;
  const s=am.saldo;
  if(!s || s.st==='load'){ el.className='am-bal'; el.innerHTML='💰 Saldo …'; el.title='Memuat saldo dari Account Listing'; if(ak) ak.innerHTML='<span class="bd pm">Status …</span>'; amRenderCsBar(); return; }
  if(s.st==='err'){ el.className='am-bal err'; el.innerHTML='💰 Saldo ?'; el.title='Gagal ambil saldo: '+s.pesan+' (klik untuk coba lagi)'; if(ak) ak.innerHTML='<span class="bd off">Status ?</span>'; amRenderCsBar(); return; }
  const v=angka(s.bal);
  el.className='am-bal'+(v>0?' pos':'');
  el.innerHTML=`💰 Saldo <b>${esc(fmtSaldo(s.bal))}</b>`+(angka(s.ref)?` <small>· Ref ${esc(fmtSaldo(s.ref))}</small>`:'');
  el.title='Balance dari Account Listing · diambil '+jam(new Date(s.t))+' · klik untuk refresh';
  if(ak) ak.innerHTML = htmlAkun(s) || '<span class="bd pm">Status / Suspend nggak kebaca</span>';
  amRenderCsBar();
}
// Simpan hasil Account Listing ke header member yang lagi dibuka
function amSetAkun(id, x){
  if(id!==am.id) return;
  if(x) $('#am-d-acc').textContent=amAccName() || '-';
  am.saldo = x ? {st:'ok', agent:x.agent, bal:x.bal, ref:x.ref, sts:x.sts, sus:x.sus, t:Date.now()}
               : {st:'err', pesan:'member nggak ketemu di Account Listing'};
  amRenderSaldo();
  amRenderUsers();
}
async function amMuatSaldo(id, user){
  const my=++amSaldoReq;
  am.saldo={st:'load'}; amRenderSaldo();
  try{
    const hasil=await amListing('user', user);
    if(my!==amSaldoReq || id!==am.id) return;   // member udah ganti, abaikan hasil lama
    const x=hasil.find(h=>h.id===id);
    if(x && !x.bal && !x.sts && !x.sus){ am.saldo={st:'err', pesan:'kolom Balance / Status nggak kebaca'}; amRenderSaldo(); return; }
    amSetAkun(id, x || null);
  }catch(e){
    if(my!==amSaldoReq) return;
    am.saldo={st:'err', pesan:e.message};
    amRenderSaldo();
  }
}

async function amCari(mode, q){
  q=String(q||'').trim();
  // BO cuma ketemu kalau nomor rekening polos: "1234 5678 90" / "123-456.789" -> "123456789"
  if(mode==='bank' && /^[\d\s.\-]+$/.test(q)) q=q.replace(/\D/g,'');
  if(!q){ am.hasil=null; amRenderUsers(); return; }
  if(am.running || am.loading){ amStatus('Masih memproses, tunggu sebentar...'); return; }
  const btn=root.querySelector(`.am-search button[data-go="${mode}"]`);
  if(btn) btn.classList.add('busy');
  amStatus('Mencari "'+q+'"...');
  try{
    const hasil=await amListing(mode, q);
    const ql=q.toLowerCase();
    // mode Bank: hasil BO dipakai apa adanya (yang dicari nomor / nama rekening, bukan username)
    const cocok = mode==='bank' ? hasil
      : hasil.filter(x=>x.username.toLowerCase().includes(ql)).sort((a,b)=>(b.username.toLowerCase()===ql)-(a.username.toLowerCase()===ql));
    am.hasil=cocok; am.q=(mode==='bank'?'rek ':'')+q;
    amRenderUsers();
    if(!cocok.length){ amStatus((mode==='bank'?'Rekening':'Username')+' "'+q+'" nggak ketemu', true); return; }
    const pas=cocok.filter(x=>x.username.toLowerCase()===ql);
    if(pas.length===1 || cocok.length===1){ const x=pas[0]||cocok[0]; amStatus(''); amLoad(x.id, x.username, false); }
    else amStatus(cocok.length+' member cocok — klik salah satu');
  }catch(e){
    amStatus('Gagal cari: '+e.message, true);
  }finally{
    if(btn) btn.classList.remove('busy');
  }
}
function amRenderUsers(){
  const body=$('#am-users'); if(!body) return;
  const list=am.hasil || amPendingMembers();
  $('#am-list-t').textContent = am.hasil ? `Hasil cari "${am.q}" (${list.length})` : `Member WD pending (${list.length})`;
  $('#am-list-reset').style.display = am.hasil ? '' : 'none';
  body.innerHTML = list.length ? list.map((x,i)=>{
    const sd=SALDO.get(x.id);
    return `<tr data-id="${esc(x.id)}" data-user="${esc(x.username)}" class="${x.id===am.id?'on':''}">
      <td>${i+1}</td>
      <td><b>${esc(x.username)}</b> <button class="cp" data-cp="${esc(x.username)}" title="Copy username">⧉</button></td>
      <td>${(()=>{ const ag=(sd && sd.agent) || x.agent || '';
        return `<a class="ulink" data-open="1" href="${esc(location.origin+'/member_details/'+encodeURIComponent(x.id))}" target="_blank" rel="noopener" title="Buka Member details (tab baru) · ID BO ${esc(x.id)}"${ag?'':' style="opacity:.6"'}>${esc(ag || x.id)}</a> <button class="cp" data-cp="${esc(ag || x.id)}" title="Copy Member ID">⧉</button>`; })()}</td>
      <td class="saldo">${sd && sd.bal ? esc(fmtSaldo(sd.bal)) : '<span style="color:#7d79a8">-</span>'}</td>
      <td>${(sd && htmlAkun(sd)) || '<span style="color:#7d79a8">-</span>'}</td>
      <td><button class="btn sm ghost" type="button">Pilih</button></td></tr>`;
  }).join('')
    : `<tr><td colspan="6" class="empty">${am.hasil?'Nggak ada hasil':'Nggak ada member WD pending'}</td></tr>`;
}

// Member ID (Agent ID) member WD pending diambil di belakang, satu-satu, cuma yang belum ada di cache
let amAgentJalan=false;
const AM_AGENT_GAGAL=new Set();
async function amIsiAgent(){
  if(amAgentJalan) return;
  amAgentJalan=true;
  try{
    for(const x of amPendingMembers()){
      if(amAgent(x.id) || AM_AGENT_GAGAL.has(x.id) || !x.username) continue;
      try{
        const h=await amListing('user', x.username);
        if(!h.some(y=>y.id===x.id && y.agent)) AM_AGENT_GAGAL.add(x.id);
      }catch(e){ AM_AGENT_GAGAL.add(x.id); if(/sesi BO habis/.test(e.message)) break; }
      amRenderUsers();
      await sleep(150);
    }
  } finally { amAgentJalan=false; }
}

// ---------- IFRAME MEMBER_DETAILS ----------
function amOpenFrame(id){
  if(am.frame) am.frame.remove();
  am.frame=amIframe(location.origin+'/member_details/'+encodeURIComponent(id));
  am.id=id; am.loaded=false;
}
function amFrameReady(timeout=20000){
  return amWait(()=>{
    const d=amFD(), w=amFW();
    if(!(d && d.readyState==='complete' && d.body && w && w.jQuery && /member_details/.test(w.location.pathname))) return null;
    w.confirm=()=>true;   // dialog konfirmasi di halaman tersembunyi otomatis OK
    if(!w.__wdmAlert){ w.__wdmAlert=true; w.alert=m=>{ am.alertMsg=String(m==null?'':m); }; }   // alert BO (mis. habis Delete) dicatat, nggak ngeblok
    return d;
  }, timeout);
}
// Tab Bank Listing dimuat lewat ajax, openModal baru ada setelah tab itu terbuka
// v2.92.3: di sebagian web (mis. GIGA) tombol add_bank_listing nggak ada (permission / beda BO),
//   jadi tab dianggap kebuka kalau tabel rekening sudah ada. Tombol Add cuma wajib buat Tambah / Ganti.
const amCanAdd = () => { const d=amFD(); return !!(d && d.querySelector('[onclick*="add_bank_listing"]') && typeof amFW().openModal==='function'); };
const amBankTabLoaded = () => {
  const d=amFD(); if(!d) return false;
  if(amCanAdd()) return true;
  const p=d.getElementById('member_banklisting');
  return !!(p && (p.querySelector('[id^="acc_no_"]') || p.querySelector('table tbody tr')));
};
async function amBankTab(){
  if(!(await amFrameReady())) return false;
  if(amBankTabLoaded()) return true;
  const tab=amFD().querySelector('a[href="#member_banklisting"]');
  if(tab) tab.click();
  return !!(await amWait(amBankTabLoaded, 15000));
}
// v3.3.7: GIGA nggak punya kolom account_name di Member details -> namanya dari kolom Account Name di Account Listing
const amAccName = () => { const d=amFD(); const el=d && d.getElementById('account_name'); return ((el ? el.value : (SALDO.get(am.id)||{}).nama)||'').trim().toUpperCase(); };
// Nama udah kebaca -> nggak usah nunggu. Belum -> tunggu isi Member details (maks 3 detik; dulu selalu 8 detik di GIGA)
const amTungguNama = () => amAccName() ? Promise.resolve(true) : amWait(()=>{ const d=amFD(); return d.getElementById('account_name') || d.getElementById('member_status'); }, 3000);
function amRows(d=amFD()){
  if(!d) return [];
  return [...d.querySelectorAll('[id^="acc_no_"]')]
    .filter(e=>!e.id.startsWith('acc_no_edit_'))
    .map(e=>{
      const id=e.id.slice('acc_no_'.length);
      const g=p=>(d.getElementById(p+id)?.innerText||'').trim();
      return { id, provider:g('acc_code_'), name:g('acc_name_'), no:g('acc_no_'), status:g('acc_status_'), method:d.getElementById('method_'+id)?.value||'' };
    });
}
async function amOpenAddModal(method){
  amJQ('#addBankDetails select[name=bank_name]').empty();
  amFW().openModal('/add_bank_listing', am.id, method);
  return amWait(()=>{
    const m=amFD().getElementById('addBankDetails');
    const s=m && m.querySelector('select[name=bank_name]');
    return s && s.options.length && m.classList.contains('show') ? m : null;
  });
}
async function amCloseAddModal(){
  amJQ('#addBankDetails').modal('hide');
  await sleep(500);
  amJQ('.modal-backdrop').remove();
  amJQ('body').removeClass('modal-open').css('padding-right','');
}
// Daftar Bank / E-wallet / Pulsa dibaca dari form bawaan BO (di-cache per sesi tab)
async function amHarvest(force){
  if(!force){
    try{ const c=JSON.parse(sessionStorage.getItem(AM_PKEY)); if(c && c.length) return c; }catch(e){}
  }
  const out=[];
  for(const m of AM_METHODS){
    const modal=await amOpenAddModal(m);
    if(modal) [...modal.querySelector('select[name=bank_name]').options].forEach(o=>{ if(o.value) out.push({method:m, value:o.value, text:o.text}); });
    await amCloseAddModal();
  }
  if(out.length) sessionStorage.setItem(AM_PKEY, JSON.stringify(out));
  return out;
}

// ---------- AKSI ----------
const amVisible = el => {
  if(!el || !el.getClientRects().length) return false;
  const cs=amFW().getComputedStyle(el);
  return cs.display!=='none' && cs.visibility!=='hidden' && cs.opacity!=='0';
};
function amFindSwal(){
  const d=amFD(); if(!d) return null;
  return [...d.querySelectorAll('.swal-overlay--show-modal .swal-modal, .sweet-alert, .swal2-popup')].find(amVisible) || null;
}
async function amCloseSwal(){
  const b=amFindSwal(); if(!b) return;
  const btn=b.querySelector('.swal-button, button.confirm, .swal2-confirm, button');
  if(btn) btn.click();
  else if(amFW().swal && amFW().swal.close) amFW().swal.close();
  await amWait(()=>!amFindSwal(), 3000);
}
async function amStepAdd(s){
  const modal=await amOpenAddModal(s.method);
  if(!modal) throw new Error('Form tambah tidak terbuka');
  amJQ(modal).find('select[name=bank_name]').val(s.provider).trigger('change');
  amSetVal(modal.querySelector('input[name=acc_no]'), s.no);
  amSetVal(modal.querySelector('input[name=acc_name]'), String(s.name).toUpperCase());
  await sleep(300);
  modal.querySelector('#validateButton2').click();
  // tunggu respon BO: popup, pesan error di form, atau modal ketutup
  const h=await amWait(()=>{
    const sw=amFindSwal();
    if(sw) return {swal:true, teks:(sw.textContent||'').replace(/\s+/g,' ').trim()};
    const err=[...modal.querySelectorAll('.text-danger,.invalid-feedback,.alert-danger,label.error,.error')]
      .find(e=>amVisible(e) && e.textContent.trim().length>3);
    if(err) return {teks:err.textContent.replace(/\s+/g,' ').trim()};
    if(!modal.classList.contains('show')) return {teks:''};
    return null;
  }, 10000);
  if(h && h.swal) await amCloseSwal();
  if(h && h.teks && !/success|berhasil|completed/i.test(h.teks) && /exist|already|registered|terdaftar|sudah|used|duplicate|fail|gagal|error|invalid/i.test(h.teks)){
    await amCloseAddModal();
    throw new Error('BO: '+h.teks.slice(0,150));
  }
}
async function amStepDelete(s){
  const d=amFD();
  const btn=d.querySelector(`[onclick^="deleteBank('${s.id}'"]`);
  if(!btn) throw new Error('Tombol Delete rekening tidak ditemukan');
  amFW().confirm=()=>true;
  am.alertMsg='';
  btn.click();
  const hilang=()=>!d.querySelector(`[onclick^="deleteBank('${s.id}'"]`) || !amFD().querySelector(`[onclick^="deleteBank('${s.id}'"]`);
  await amWait(()=>{
    const sw=amFindSwal();
    if(sw){ const b=sw.querySelector('.swal2-confirm, .swal-button--confirm, button.confirm'); if(b) b.click(); }
    return hilang() || am.alertMsg;
  }, 8000);
  if(am.alertMsg && !/success|berhasil|deleted|completed/i.test(am.alertMsg) && AM_RE_GAGAL.test(am.alertMsg)) throw new Error('BO: '+am.alertMsg.slice(0,150));
}
async function amStepEdit(s){
  const d=amFD();
  const editBtn=d.querySelector(`[onclick^="showEdit('${s.id}'"]`);
  if(!editBtn) throw new Error('Rekening tidak ditemukan');
  editBtn.click();
  await sleep(300);
  if(s.no!=null) amSetVal(d.getElementById('bank_no_'+s.id), s.no);
  if(s.status!=null) amJQ('#bank_status_'+s.id).val(String(s.status)).trigger('change');
  await sleep(300);
  const sub=d.querySelector(`[onclick^="submitEdit('${s.id}'"]`);
  if(!sub) throw new Error('Tombol simpan rekening tidak ditemukan');
  am.alertMsg='';
  sub.click();
  const teks=p=>(amFD().getElementById(p+s.id)?.innerText||'').trim();
  const beres=()=>{
    if(s.no!=null && amCleanNo(teks('acc_no_'))!==String(s.no)) return false;
    if(s.status!=null && amAktif(teks('acc_status_'))!==(String(s.status)==='1')) return false;
    return true;
  };
  await amTungguHasil(beres, 8000);
}
// Ganti Account Name di Details member dulu (Save Changes)
async function amStepRename(s){
  const d=amFD();
  await amWait(()=>d.getElementById('editUser') && d.getElementById('account_name'), 10000);
  const form=d.getElementById('editUser'), acc=d.getElementById('account_name');
  if(!form || !acc) throw new Error('Form Account Name tidak ditemukan');
  const name=String(s.name).trim().toUpperCase();
  if(acc.value.trim().toUpperCase()===name) return;
  await amCloseSwal();
  amSetVal(acc, name);
  const btn=form.querySelector('[name=changename]') || form.querySelector('[type=submit]');
  if(form.requestSubmit) form.requestSubmit(btn || undefined);
  else if(btn) btn.click();
  else amJQ(form).trigger('submit');
  const b=await amWait(amFindSwal, 15000);
  if(!b) throw new Error('Simpan Account Name tidak ada respon');
  const ok=/success|completed/i.test(b.textContent||'');
  await amCloseSwal();
  if(!ok) throw new Error('Simpan Account Name gagal');
}

// v2.15.0: refresh tabel rekening pakai fungsi BO getBankListing (ajax), tanpa reload halaman Member details
async function amRefreshBank(){
  const W=amFW(), d=amFD();
  const cont=d && d.getElementById('member_details_banklisting');
  if(!cont || typeof W.getBankListing!=='function') return false;
  d.getElementById('wdm-mark')?.remove();
  const mark=d.createElement('i'); mark.id='wdm-mark'; mark.style.display='none'; cont.appendChild(mark);
  try{ W.getBankListing(am.id); }catch(e){ return false; }
  return !!(await amWait(()=>!d.getElementById('wdm-mark') && amBankTabLoaded(), 8000));
}
// Tunggu respon BO habis simpan: popup SweetAlert, toast, atau kondisi cek() udah terpenuhi
const AM_RE_GAGAL=/exist|already|registered|terdaftar|sudah|used|duplicate|fail|gagal|error|invalid|tidak/i;
async function amTungguHasil(cek, ms=8000){
  const h=await amWait(()=>{
    const sw=amFindSwal();
    if(sw) return {swal:true, teks:(sw.textContent||'').replace(/\s+/g,' ').trim()};
    const t=[...amFD().querySelectorAll('.jq-toast-single, .toast')].find(amVisible);
    if(t) return {teks:(t.textContent||'').replace(/\s+/g,' ').trim()};
    if(am.alertMsg) return {teks:am.alertMsg};
    if(cek && cek()) return {teks:'', ok:true};
    return null;
  }, ms);
  if(h && h.swal) await amCloseSwal();
  if(h && h.teks && !/success|berhasil|completed|updated|deleted/i.test(h.teks) && AM_RE_GAGAL.test(h.teks)) throw new Error('BO: '+h.teks.slice(0,150));
  return h;
}
// Muat ulang cepat (ajax), kalau gagal baru reload halaman penuh
async function amMuatCepat(){
  if(am.frame && (await amFrameReady(3000)) && amBankTabLoaded() && (await amRefreshBank())){ am.loaded=true; amRefresh(); return true; }
  return amMuatUlang();
}

async function amMuatUlang(){
  amOpenFrame(am.id);
  if(await amBankTab()){ await amTungguNama(); am.loaded=true; amRefresh(); return true; }
  return false;
}
async function amRun(steps, ringkas){
  am.running=true;
  $('#am-detail').classList.add('busy');
  const user=am.user;
  try{
    for(const s of steps){
      amStatus(s.label+'...');
      if(s.type==='rename'){
        if(!(await amFrameReady())) throw new Error('Halaman member tidak siap');
        await amStepRename(s);
        await sleep(300);
        continue;
      }
      if(!(await amBankTab())) throw new Error('Tab Bank Listing gagal dimuat');
      if(s.type==='add' && !amCanAdd()) throw new Error('Tombol Add Bank nggak ada di BO ini (cek permission akun BO)');
      if(s.type==='add'){
        const sebelum=new Set(amRows().map(r=>r.id));
        await amStepAdd(s);
        const m=amFD().getElementById('addBankDetails');
        if(m && m.classList.contains('show')) await amCloseAddModal();
        // refresh tabel rekening (ajax) & pastikan rekening baru beneran masuk ke member ini
        amStatus('Cek '+s.text+' '+s.no+' sudah masuk...');
        const masuk=()=>amRows().some(r=>!sebelum.has(r.id) && amCleanNo(r.no)===s.no);
        let ok=false;
        for(let i=0;i<4 && !ok;i++){
          if(await amRefreshBank()) ok=!!(await amWait(masuk, i?1200:600));
          else {   // fungsi BO nggak ada -> cara lama (reload halaman)
            amOpenFrame(am.id);
            if(!(await amBankTab())) throw new Error('Tab Bank Listing gagal dimuat');
            ok=!!(await amWait(masuk, 5000));
            break;
          }
        }
        if(!ok) throw new Error(`${s.text} ${s.no} nggak masuk ke member ini — kemungkinan sudah terdaftar pada ID lain`);
        continue;
      }
      if(s.type==='delete') await amStepDelete(s);
      else await amStepEdit(s);
      await sleep(200);
    }
    log('ok', `Account: ${ringkas}`, user);
    amStatus('Memuat ulang data...');
    await amMuatCepat();
    amStatus('Selesai ✓ ('+user+')');
    toast('Selesai: '+ringkas);
  }catch(e){
    log('err', `Account gagal: ${ringkas}`, user+' · '+e.message);
    amStatus('Gagal: '+e.message, true);
    // muat ulang biar tabel rekening sesuai kondisi BO
    try{ await amMuatUlang(); }catch(_){}
  }finally{
    am.running=false;
    $('#am-detail').classList.remove('busy');
  }
}

// ---------- TAMPILAN ----------
// Tombol pilih provider, dipisah Bank / E-Wallet (yang ada tulisan QRIS di-skip)
function amChips(form){
  const box=$('#am-'+form+'-chips'); if(!box) return;
  const p=am.pick[form];
  const grup=[[5,'🏦 Bank'],[7,'👛 E-Wallet'],[6,'📱 Pulsa']];
  box.innerHTML = grup.map(([m,lbl])=>{
    const list=am.providers.filter(x=>x.method==m && !/qris/i.test(x.text));
    if(!list.length) return '';
    return `<div class="am-pgrp"><div class="am-pgrp-h">${lbl}</div><div class="am-chips">${
      list.map(x=>`<button type="button" data-m="${m}" data-v="${esc(x.value)}" class="${p && p.method==m && p.value===x.value?'act':''}">${esc(x.text)}</button>`).join('')
    }</div></div>`;
  }).join('') || '<div class="hint" style="margin:0">Daftar bank belum dimuat</div>';
  $('#am-'+form+'-pick').textContent = p ? '· '+p.text : '';
}
function amRowOptions(sel, onlyActive, pilih){
  const lama=pilih || sel.value;
  sel.innerHTML='';
  amRows().filter(r=>!onlyActive || amAktif(r.status)).forEach(r=>{
    const o=new Option(`${r.provider} – ${r.no} (${r.name}) [${r.status}]`, r.id);
    if(r.id===lama) o.selected=true;
    sel.appendChild(o);
  });
  if(!sel.options.length) sel.appendChild(new Option('— tidak ada rekening —',''));
}
function amIsiNama(){
  const first=amRows().find(r=>r.name);
  const def=(amAccName() || (first?first.name:'')).toUpperCase();
  ['#am-add-name','#am-swap-name'].forEach(id=>{ const el=$(id); if(!el.value.trim()) el.value=def; });
}
// Rekening masuk jenis apa: pakai method dari BO, kalau kosong tebak dari nama provider
function amMethodRow(r){
  const m=+r.method;
  if(AM_METHODS.includes(m)) return m;
  return EWALLETS.some(o=>o.a.some(a=>norm(r.provider).includes(' '+a+' '))) ? 7 : 5;
}
function amRenderAcc(rows=amRows(), awal=false){
  const nAktif=rows.filter(r=>amAktif(r.status)).length;
  $('#am-acc-info').textContent = rows.length ? `${rows.length} rekening terdaftar · ${nAktif} aktif` : '';
  // urut: aktif dulu, lalu per jenis (Bank, E-Wallet, Pulsa)
  const urut=rows.slice().sort((a,b)=>(amAktif(b.status)-amAktif(a.status)) || (AM_METHODS.indexOf(amMethodRow(a))-AM_METHODS.indexOf(amMethodRow(b))));
  $('#am-acc-body').innerHTML = urut.length ? urut.map((r,i)=>{
    const on=amAktif(r.status), m=amMethodRow(r);
    return `<tr style="${on?'':'opacity:.55'}">
      <td>${i+1}</td>
      <td><span class="bd ${m===7?'sp':'pm'}">${m===7?'👛':m===6?'📱':'🏦'} ${esc(AM_LABEL[m])}</span></td>
      <td><b>${esc(r.provider)}</b></td>
      <td><span style="font-variant-numeric:tabular-nums;font-weight:700;color:#fff">${esc(r.no)}</span> <button class="cp" data-cp="${esc(r.no)}" title="Copy nomor">⧉</button></td>
      <td>${esc(r.name)}</td>
      <td><span class="bd ${on?'on':'off'}">${esc(r.status||'-')}</span></td>
      <td><div class="am-act"${awal?' style="opacity:.45;pointer-events:none" title="Lagi nyiapin tombol…"':''}>
        <button type="button" data-act="cek" data-id="${esc(r.id)}" title="Cek nama rekening ini">🔎 Cek</button>
        <button type="button" data-act="${on?'off':'on'}" data-id="${esc(r.id)}">${on?'⛔ Nonaktifkan':'✅ Aktifkan'}</button>
        <button type="button" class="del" data-act="del" data-id="${esc(r.id)}">🗑 Delete</button>
      </div></td></tr>`;
  }).join('') : `<tr><td colspan="7" class="empty">Belum ada rekening terdaftar</td></tr>`;
}
function amRefresh(){
  amChips('add'); amChips('swap');
  amRowOptions($('#am-swap-old'), true);
  amRowOptions($('#am-fix-old'), false);
  amIsiNama();
  $('#am-d-acc').textContent=amAccName() || '-';
  amRenderAcc();
}
function amSetMode(mode){
  am.mode=mode;
  $('#am-modes').querySelectorAll('button').forEach(b=>b.classList.toggle('act', b.dataset.mode===mode));
  root.querySelectorAll('.am-sec').forEach(s=>s.classList.toggle('act', s.dataset.s===mode));
}
function amFocusNo(){
  const sec=root.querySelector('.am-sec.act');
  const inp=sec && sec.querySelector('input[id$="-no"]');
  if(inp) inp.focus();
}

// v3.3.7: tabel rekening diambil langsung (± 0,4 detik), tombolnya nyala begitu halaman member di belakang siap
async function amBankCepat(id){
  try{
    const doc=new DOMParser().parseFromString(await wbPost('/member_details/bank_listing', [['player_id', id]]),'text/html');
    if(id!==am.id || am.loaded) return;
    const rows=amRows(doc); if(rows.length) amRenderAcc(rows, true);
  }catch(e){}
}
async function amLoad(id, user, force){
  if(am.running || am.loading){ amStatus('Masih memproses, tunggu sebentar...'); return false; }
  am.loading=true;
  try{
    if(force || !am.frame || id!==am.id){
      ['#am-add-no','#am-add-name','#am-swap-no','#am-swap-name','#am-fix-no'].forEach(s=>$(s).value='');
      amOpenFrame(id);
    }
    am.user=user;
    $('#am-empty').style.display='none';
    $('#am-detail').style.display='';
    $('#am-d-user').textContent=user;
    $('#am-d-id').textContent=id;
    $('#am-d-acc').textContent=(SALDO.get(id)||{}).nama || '-';
    $('#am-acc-body').innerHTML='<tr><td colspan="7" class="empty">Memuat data rekening…</td></tr>';
    amRenderUsers();
    am.loaded=false;
    amBankCepat(id);
    // hasil search barusan (< 10 detik) dipakai langsung, nggak minta data yang sama dua kali
    { const x=SALDO.get(id); if(!force && x && x.bal && Date.now()-x.t<10e3){ ++amSaldoReq; amSetAkun(id, x); } else amMuatSaldo(id, user); }
    amStatus('Memuat data '+user+'...');
    if(!(await amBankTab())){
      const d=amFD();
      const why = !d || !/member_details/.test((amFW()||{}).location?.pathname||'') || (d && d.querySelector('input[type=password]'))
        ? 'Halaman member gagal dimuat (sesi BO habis?)'
        : 'Tab Bank Listing nggak kebaca (tabel rekening nggak muncul)';
      amStatus(why, true); return false;
    }
    await amTungguNama();
    am.loaded=true;
    amRefresh();
    amStatus('Siap · '+user);
    return true;
  }catch(e){
    amStatus('Gagal memuat: '+e.message, true);
    return false;
  }finally{
    am.loading=false;
    csWarm();   // Account Listing buat CS Tools disiapin sesudah data member tampil, biar nggak rebutan
  }
}
function amReady(){
  if(am.running){ amStatus('Masih memproses, tunggu sebentar...'); return false; }
  if(am.loading){ amStatus('Masih memuat data...'); return false; }
  if(!am.id || !am.loaded){ amStatus('Pilih member dulu', true); return false; }
  return true;
}
const amRenameStep = name => name && name!==amAccName() ? [{type:'rename', label:'Mengganti Account Name', name}] : [];

// Cek nomor udah dipakai member lain. Return true kalau aman.
async function amCekLain(no){
  am.running=true; $('#am-detail').classList.add('busy');
  amStatus('Cek nomor '+no+' di ID lain...');
  try{
    const lain=(await amListing('bank', no)).filter(x=>x.id!==am.id);
    if(lain.length){
      const daftar=lain.map(x=>x.username+' ('+x.id+')').join(', ');
      amStatus(`⚠ Nomor ${no} sudah terdaftar pada ID lain: ${daftar}`, true);
      log('err', `Account: nomor ${no} sudah terdaftar pada ID lain`, am.user+' · '+daftar);
      am.hasil=lain; am.q='rek '+no; amRenderUsers();   // tampilkan member lain itu di tabel bawah
      return false;
    }
    return true;
  }catch(e){
    amStatus('Gagal cek ID lain: '+e.message, true);
    return false;
  }finally{
    am.running=false; $('#am-detail').classList.remove('busy');
  }
}
// nomor sama + provider sama + aktif di member ini = dobel (nomor sama beda provider tetap boleh)
const amDobel = (no, p) => amRows().some(r=>amCleanNo(r.no)===no && amAktif(r.status) && amSamaProv(r.provider, p.text));

// ---------- EVENT ----------
root.querySelectorAll('.am-search button[data-go]').forEach(b=>b.addEventListener('click', ()=>amCari(b.dataset.go, $('#am-q-'+b.dataset.go).value)));
['user','bank'].forEach(m=>$('#am-q-'+m).addEventListener('keydown', e=>{
  if(e.key==='Enter' && !e.isComposing){ e.preventDefault(); amCari(m, e.target.value); }
}));
$('#am-list-reset').addEventListener('click', ()=>{ am.hasil=null; amRenderUsers(); });
$('#am-reload').addEventListener('click', ()=>{ if(am.id) amLoad(am.id, am.user, true); });
$('#am-open').addEventListener('click', ()=>{ if(am.id) window.open(location.origin+'/member_details/'+encodeURIComponent(am.id), '_blank'); });
$('#am-d-cp').addEventListener('click', async ()=>{ if(am.id){ await salin(am.id); toast('ID BO tercopy'); } });
$('#am-d-mcp').addEventListener('click', async ()=>{ const ag=(am.saldo && am.saldo.agent) || amAgent(am.id); if(ag){ await salin(ag); toast('Member ID tercopy: '+ag); } else toast('Member ID belum kebaca'); });
$('#am-d-mid').addEventListener('click', e=>{ if(!am.id){ e.preventDefault(); return; } });
$('#am-d-ucp').addEventListener('click', async ()=>{ if(am.user){ await salin(am.user); toast('Username tercopy: '+am.user); } });
const amRefreshAkun = ()=>{
  if(!am.id) return;
  if(am.saldo && am.saldo.st==='load') return;
  amMuatSaldo(am.id, am.user);
};
$('#am-d-bal').addEventListener('click', amRefreshAkun);
$('#am-d-akun').addEventListener('click', amRefreshAkun);

$('#am-users').addEventListener('click', async e=>{
  if(e.target.closest('a[data-open]')) return;   // link Member ID -> buka tab baru, baris nggak ikut kepilih
  const cp=e.target.closest('[data-cp]');
  if(cp){ e.stopPropagation(); await salin(cp.dataset.cp); toast('Tercopy: '+cp.dataset.cp); return; }
  const tr=e.target.closest('tr[data-id]'); if(!tr) return;
  amLoad(tr.dataset.id, tr.dataset.user, false);
});

// pilih Bank / E-Wallet lewat tombol
['add','swap'].forEach(f=>$('#am-'+f+'-chips').addEventListener('click', e=>{
  const b=e.target.closest('button[data-v]'); if(!b) return;
  const p=am.providers.find(x=>x.method==b.dataset.m && x.value===b.dataset.v); if(!p) return;
  am.pick[f]=p; amChips(f);
  $('#am-'+f+'-no').focus();
}));

$('#am-modes').addEventListener('click', e=>{
  const b=e.target.closest('button[data-mode]'); if(!b) return;
  amSetMode(b.dataset.mode);
  if(am.loaded) amRefresh();
  amFocusNo();
});
$('#am-quick-add').addEventListener('click', ()=>{ amSetMode('add'); if(am.loaded) amRefresh(); $('#am-add-no').focus(); });

// v3.3.8: CEK REKENING — langsung ke API cekrekmega, hasil tampil di sini. Format bebas: "nomor bank" / "bank nomor".
const CK_API='https://cekrekmega.netlify.app/api/validate';
const CK_BANK=`002=BRI|008=MANDIRI,MDR|009=BNI|011=DANAMON|013=PERMATA|014=BCA|016=MAYBANK|019=PANIN|022=CIMB,CIMB NIAGA|023=UOB|028=OCBC,OCBC NISP|031=CITIBANK|037=ARTHA GRAHA|046=DBS|050=STANDARD CHARTERED|054=CAPITAL|076=BUMI ARTA|087=HSBC|095=J TRUST,JTRUST|097=MAYAPADA|110=BJB|111=DKI,BANK JAKARTA|112=BPD DIY|113=JATENG|114=JATIM|1144=JATIM SYARIAH|115=JAMBI|116=ACEH|117=SUMUT|118=NAGARI|119=RIAU KEPRI|120=SUMSEL BABEL|121=LAMPUNG|122=KALSEL|123=KALBAR|124=KALTIMTARA|125=KALTENG|126=SULSELBAR|127=SULUTGO|128=NTB,NTB SYARIAH|129=BPD BALI|130=NTT|131=MALUKU|132=PAPUA|133=BENGKULU|134=SULTENG|135=SULTRA|137=BANTEN|147=MUAMALAT|151=MESTIKA|152=SHINHAN|153=SINARMAS|157=MASPION|161=GANESHA|164=ICBC|167=QNB|200=BTN|212=WOORI,WOORI SAUDARA|213=BTPN,JENIUS,SMBC|405=VICTORIA SYARIAH|425=BJB SYARIAH|426=MEGA|441=BUKOPIN|451=BSI,SYARIAH INDONESIA|459=KROM|484=KEB HANA,HANA|485=MNC|490=NEO,BNC,NEO COMMERCE|494=BANK RAYA,RAYA|501=BLU,BCA DIGITAL,DIGITAL BCA|503=NOBU,NATIONALNOBU|506=MEGA SYARIAH|513=INA PERDANA|517=PANIN DUBAI|523=SAHABAT SAMPOERNA,SAMPOERNA|526=OKE|531=AMAR|535=SEABANK,SEA BANK|536=BCA SYARIAH|542=JAGO|547=BTPN SYARIAH|553=MAYORA|555=INDEX SELINDO|562=SUPERBANK,SUPER BANK|564=MANDIRI TASPEN|566=VICTORIA|567=ALLO|947=ALADIN|949=CTBC`;
const CK_EW='DANA=DANA|GOPAY=GOPAY,GO PAY,GPAY|GOPAYDRIVER=GOPAY DRIVER,GOPAYDRIVER|OVO=OVO|SHOPEEPAY=SHOPEEPAY,SHOPEE PAY,SPAY|LINKAJA=LINKAJA,LINK AJA|MAXIM=MAXIM';
const CK_PROV=[['bank',CK_BANK],['ewallet',CK_EW]].flatMap(([type,t])=>t.split('|').flatMap(x=>{ const [code,al]=x.split('='), L=al.split(','); return L.map(a=>({type, code, nama:L[0], a})); })).sort((x,y)=>y.a.length-x.a.length);   // nama terpanjang dicocokin duluan
// "DANA 0815-2847-2407" / "0815 2847 2407 dana" -> {type, code, nama, no}
function ckBaca(teks){
  const up=String(teks||'').toUpperCase();
  const p=CK_PROV.find(x=>new RegExp('(^|[^A-Z])'+x.a.replace(/ /g,'\\s*')+'([^A-Z]|$)').test(up));
  let no=(up.match(/\+?\d[\d\s.,\-_\/]*\d/g)||[]).map(x=>x.replace(/\D/g,'')).sort((a,b)=>b.length-a.length)[0]||'';
  if(p && p.type==='ewallet') no=no.replace(/^62/,'0').replace(/^8/,'08');
  if(!no && !p) return {err:'Isi nomor + bank, contoh: 1313111130 BCA'};
  if(!p) return {err:'Nama bank / e-wallet belum kebaca, contoh: '+no+' BCA'};
  if(no.length<5) return {err:'Nomor rekening belum kebaca'};
  if(p.type==='ewallet' && !/^08\d{7,13}$/.test(no)) return {err:'Nomor '+p.nama+' harus nomor HP 08…'};
  return {type:p.type, code:p.code, nama:p.nama, no};
}
function ckMinta(x){
  return new Promise((res, rej)=>GM_xmlhttpRequest({
    method:'POST', url:CK_API, anonymous:true, timeout:45000,
    headers:{'Content-Type':'application/json','Accept':'application/json'},
    data:JSON.stringify({type:x.type, code:x.code, accountNumber:x.no, refresh:'0', pname:x.nama}),
    onload:r=>{ let j=null; try{ j=JSON.parse(r.responseText); }catch(e){} j ? res(j) : rej(new Error('API cek rekening error (HTTP '+r.status+')')); },
    onerror:()=>rej(new Error('API nggak bisa dihubungi. Loader versi baru (1.4.0) udah di-install di Tampermonkey?')),
    ontimeout:()=>rej(new Error('API nggak jawab, coba lagi'))
  }));
}
const CK_SIMPAN=new Map();   // hasil 1 menit terakhir
let ckKe=0;
function ckTampil(h){ $('#ck-h').innerHTML='<div style="margin-top:10px;padding:12px 14px;border:1px solid #2f5bb8;border-radius:10px;background:#050b1d">'+h+'</div>'; }
async function ckCek(){
  const x=ckBaca($('#ck-in').value), my=++ckKe;
  if(x.err){ ckTampil(`<span style="color:#fbbf24">${esc(x.err)}</span>`); return; }
  const info=`<div class="hint" style="margin:4px 0 0">${esc(x.nama)} · ${esc(x.no)}</div>`, k=x.code+'|'+x.no, s=CK_SIMPAN.get(k);
  let nama=s && Date.now()-s.t<60e3 ? s.nama : '';
  if(!nama){
    ckTampil('<b>Lagi dicek…</b>'+info);
    try{
      const j=await ckMinta(x);
      if(my!==ckKe) return;
      nama=String((j.success && j.data && j.data.account_name)||'').trim();
      if(!nama){ ckTampil(`<b style="color:#f87171">${esc(j.message||'Rekening nggak ketemu')}</b>`+info); return; }
      CK_SIMPAN.set(k, {nama, t:Date.now()});
    }catch(e){ if(my===ckKe) ckTampil(`<b style="color:#f87171">${esc(e.message)}</b>`+info); return; }
  }
  ckTampil(`<b style="font-size:20px;color:#34d399">${esc(nama)}</b> <button type="button" class="btn sm ghost" id="ck-cp" style="width:auto;display:inline-block;margin:0 0 0 8px">Salin nama</button>`+info);
  $('#ck-cp').addEventListener('click', async ()=>{ await salin(nama); toast('Nama disalin: '+nama); });
}
$('#ck-go').addEventListener('click', ckCek);
$('#ck-in').addEventListener('keydown', e=>{ if(e.key==='Enter' && !e.isComposing){ e.preventDefault(); ckCek(); } });
$('#ck-in').addEventListener('paste', ()=>setTimeout(()=>{ if(!ckBaca($('#ck-in').value).err) ckCek(); }, 0));   // tempel lengkap -> langsung dicek

// tombol per baris rekening
$('#am-acc-body').addEventListener('click', async e=>{
  const cp=e.target.closest('[data-cp]');
  if(cp){ await salin(cp.dataset.cp); toast('Nomor tercopy'); return; }
  const b=e.target.closest('button[data-act]'); if(!b || b.disabled) return;
  const r=amRows().find(x=>x.id===b.dataset.id); if(!r) return;
  const act=b.dataset.act;
  if(act==='cek'){ $('#ck-in').value=r.no+' '+r.provider; ckCek(); $('#ck-p').scrollIntoView({block:'nearest', behavior:'smooth'}); return; }
  if(act==='swap'){
    amSetMode('swap'); amRefresh(); amRowOptions($('#am-swap-old'), true, r.id);
    $('#am-swap-no').value=''; $('#am-swap-no').focus();
    return;
  }
  if(act==='fix'){
    amSetMode('fix'); amRefresh(); amRowOptions($('#am-fix-old'), false, r.id);
    $('#am-fix-no').value=r.no; $('#am-fix-no').focus(); $('#am-fix-no').select();
    return;
  }
  if(!amReady()) return;
  if(act==='del'){
    if(!PW.confirm(`HAPUS rekening ${r.provider} ${r.no} (${r.name}) milik ${am.user}?\n\nRekening dihapus permanen dari member, nggak bisa di-undo.`)) return;
    amRun([{type:'delete', label:'Menghapus rekening', id:r.id}], `Delete ${r.provider} ${r.no} (${r.name})`);
    return;
  }
  const on=act==='on';
  if(!PW.confirm(`${on?'Aktifkan':'Nonaktifkan'} rekening ${r.provider} ${r.no} (${r.name}) milik ${am.user}?`)) return;
  amRun([{type:'edit', label:(on?'Mengaktifkan':'Menonaktifkan')+' rekening', id:r.id, status:on?1:0}],
    `${on?'Aktifkan':'Nonaktifkan'} ${r.provider} ${r.no}`);
});

['#am-add-name','#am-swap-name'].forEach(id=>$(id).addEventListener('input', e=>{
  const el=e.target, pos=el.selectionStart;
  el.value=el.value.toUpperCase();
  try{ el.setSelectionRange(pos,pos); }catch(_){}
}));

// TAMBAH
$('#am-add-go').addEventListener('click', async ()=>{
  if(!amReady()) return;
  const p=am.pick.add;
  if(!p) return amStatus('Pilih Bank / E-Wallet dulu', true);
  const no=amCleanNo($('#am-add-no').value);
  const name=($('#am-add-name').value.trim() || amAccName()).toUpperCase();
  if(!no || !name) return amStatus('Nomor & nama wajib diisi', true);
  if(amDobel(no, p)) return amStatus(`${p.text} ${no} sudah terdaftar & aktif di member ini`, true);
  if(!(await amCekLain(no))) return;
  $('#am-add-no').value='';
  amRun([
    ...amRenameStep(name),
    {type:'add', label:'Menambah '+p.text, method:p.method, provider:p.value, text:p.text, no, name}
  ], `Tambah ${p.text} ${no} (${name})`);
});

// GANTI: tambah yang baru dulu, rekening lama baru dinonaktifkan kalau yang baru beneran masuk
$('#am-swap-go').addEventListener('click', async ()=>{
  if(!amReady()) return;
  const old=amRows().find(r=>r.id===$('#am-swap-old').value);
  if(!old) return amStatus('Pilih rekening lama', true);
  const p=am.pick.swap;
  if(!p) return amStatus('Pilih Bank / E-Wallet baru dulu', true);
  const no=amCleanNo($('#am-swap-no').value);
  if(!no) return amStatus('Nomor baru wajib diisi', true);
  const name=($('#am-swap-name').value.trim() || amAccName() || old.name).toUpperCase();
  if(amDobel(no, p)) return amStatus(`${p.text} ${no} sudah terdaftar & aktif di member ini`, true);
  if(!(await amCekLain(no))) return;
  $('#am-swap-no').value='';
  amRun([
    ...amRenameStep(name),
    {type:'add', label:'Menambah '+p.text+' baru', method:p.method, provider:p.value, text:p.text, no, name},
    {type:'edit', label:'Menonaktifkan rekening lama', id:old.id, status:0}
  ], `Ganti ${old.provider} ${old.no} → ${p.text} ${no} (${name})`);
});

// PERBAIKI
$('#am-fix-go').addEventListener('click', ()=>{
  if(!amReady()) return;
  const old=amRows().find(r=>r.id===$('#am-fix-old').value);
  if(!old) return amStatus('Pilih rekening', true);
  const no=amCleanNo($('#am-fix-no').value);
  if(!no) return amStatus('Nomor baru wajib diisi', true);
  if(no===amCleanNo(old.no)) return amStatus('Nomornya masih sama', true);
  $('#am-fix-no').value='';
  amRun([{type:'edit', label:'Memperbaiki nomor', id:old.id, no}], `Perbaiki ${old.provider} ${old.no} → ${no}`);
});

// Tekan Enter = jalan
const AM_ENTER = {
  'am-add-no':'#am-add-go','am-add-name':'#am-add-go',
  'am-swap-old':'#am-swap-go','am-swap-no':'#am-swap-go','am-swap-name':'#am-swap-go',
  'am-fix-old':'#am-fix-go','am-fix-no':'#am-fix-go'
};
$('#am-detail').addEventListener('keydown', e=>{
  if(e.key!=='Enter' || e.isComposing || e.repeat) return;
  const t=AM_ENTER[e.target.id]; if(!t) return;
  e.preventDefault(); e.stopPropagation();
  $(t).click();
});

// ==========================================================
// ⚡ CS TOOLS (dari script CS Tools lama)
// Account Listing dibuka di iframe tersembunyi, member dicari pakai username,
// lalu tombol bawaan BO (Edit / Password / Reset PIN) diklik di baris member itu.
// Pengaturan pakai key yang sama dengan script lama (csToolsSettingsV1), jadi kebawa.
// Kunci / Buka Kunci: Status & Suspend dicek dulu (Account Listing), lalu dicek ulang setelah disimpan.
// ==========================================================
const CS_KEY='csToolsSettingsV1';
function csCfg(){
  let s={}; try{ s=JSON.parse(localStorage.getItem(CS_KEY)||'{}')||{}; }catch(e){ s={}; }
  return { password:s.password||'Aass@1122', suspendNote:s.suspendNote||s.note||'done', unsuspendNote:s.unsuspendNote||s.note||'done' };
}
const CS_LABEL={pass:'Reset Password', unsus:'Buka Kunci', sus:'Kunci', pin:'Reset PIN', nama:'Ganti Nama'};
// Nilai <select> di form Edit Account Listing
const CS_VAL = { statusOn:'1', statusOff:'0', susNo:'0', susYes:'1' };

// Buka Account Listing di iframe tersembunyi dan cari member-nya
async function csBukaFrame(id, user, slot){
  const fr=amIframe(location.origin+AM_LIST_PATH);
  slot.frame=fr;
  const D=()=>{ try{ return fr.contentDocument; }catch(e){ return null; } };
  const W=()=>fr.contentWindow;
  const siap=()=>{ const d=D(); return d && d.readyState==='complete' && d.getElementById('member_search_form') && W().jQuery ? d : null; };
  let d=await amWait(siap, 20000);
  if(!d) throw new Error('Account Listing gagal dimuat (sesi BO habis?)');
  W().confirm=()=>true;
  const pilihan=d.querySelector('select[name="form_select"]');
  if(pilihan){ W().jQuery(pilihan).val('user_name').trigger('change'); }
  const inp=d.querySelector('input[name="user_name"]');
  if(!inp) throw new Error('kolom Username di Account Listing nggak ketemu');
  inp.value=user;
  inp.dispatchEvent(new (W().Event)('input',{bubbles:true}));
  inp.dispatchEvent(new (W().Event)('change',{bubbles:true}));
  const btn=d.getElementById('agent_search');
  if(btn) btn.click(); else d.getElementById('member_search_form').submit();
  // tunggu hasil: baris member dengan ID yang sama
  const link=await amWait(()=>{
    const dd=siap(); if(!dd) return null;
    return [...dd.querySelectorAll('a[href*="member_details/"]')].find(a=>(a.getAttribute('href')||'').includes('member_details/'+id)) || null;
  }, 20000);
  if(!link) throw new Error('member '+user+' nggak ketemu di Account Listing');
  d=D(); W().confirm=()=>true;
  const tr=link.closest('tr');
  const q=s=>(tr && tr.querySelector(s)) || d.querySelector(s);
  return {d, W:W(), q, tr, id};
}
// v2.14.0: Account Listing buat CS Tools disiapin duluan (pas member dipilih & habis tiap aksi),
// jadi pas tombol diklik iframe-nya biasanya udah siap -> nggak nunggu loading halaman lagi.
const CS_PREP_TTL_MS = 5 * 60 * 1000;
let csPrep=null;   // {id, user, t, used, frame, p}
function csBuang(){ if(csPrep && csPrep.frame) csPrep.frame.remove(); csPrep=null; }
function csWarm(){
  if(!am.id || !am.user) return;
  if(csPrep && csPrep.id===am.id && !csPrep.used && Date.now()-csPrep.t<CS_PREP_TTL_MS) return;
  csBuang();
  const slot={id:am.id, user:am.user, t:Date.now(), used:false, frame:null};
  slot.p=csBukaFrame(slot.id, slot.user, slot);
  slot.p.catch(()=>{ if(slot.frame) slot.frame.remove(); if(csPrep===slot) csPrep=null; });
  csPrep=slot;
}
async function csSiapkan(){
  const slot=csPrep;
  if(slot && slot.id===am.id && !slot.used && Date.now()-slot.t<CS_PREP_TTL_MS){
    slot.used=true;
    try{
      const F=await slot.p;
      if(slot.frame && slot.frame.isConnected && F.tr && F.tr.isConnected) return F;
    }catch(e){}
  }
  // belum ada yang siap -> buka baru
  csBuang();
  const baru={id:am.id, user:am.user, t:Date.now(), used:true, frame:null};
  csPrep=baru;
  return csBukaFrame(baru.id, baru.user, baru);
}
function csSet(F, el, v){
  el.value=v;
  el.dispatchEvent(new F.W.Event('input',{bubbles:true}));
  el.dispatchEvent(new F.W.Event('change',{bubbles:true}));
}
// Pilih value di <select> (lewat jQuery BO kalau ada, biar event-nya kepanggil)
function csPilih(F, sel, v){
  sel.value=v;
  if(F.W.jQuery) F.W.jQuery(sel).val(v).trigger('change');
  else sel.dispatchEvent(new F.W.Event('change',{bubbles:true}));
  return sel.value===v;
}
// Teks Status / Suspend yang lagi tampil di baris member (span _display)
function csDisp(F, key){
  const e=(F.tr && (F.tr.querySelector(`[id="${key}_${F.id}_display"]`) || F.tr.querySelector(`[id^="${key}_"][id$="_display"]`)))
    || F.d.getElementById(`${key}_${F.id}_display`);
  return e ? e.textContent.trim().replace(/\s+/g,' ') : '';
}
async function csTunggu(fn, ms=12000){ const v=await amWait(fn, ms); if(!v) throw new Error('timeout'); return v; }
const csVis = (F, el) => !!el && el.getClientRects().length>0 && F.W.getComputedStyle(el).display!=='none';
function csSwalTeks(F){
  const p=[...F.d.querySelectorAll('.swal2-popup, .swal-modal, .sweet-alert')].find(x=>csVis(F,x));
  return p ? (p.textContent||'').replace(/\s+/g,' ').trim().slice(0,120) : '';
}
// Ambil Status & Suspend terbaru member dari Account Listing (lewat request, tanpa iframe)
async function csCekAkun(id, user){
  const x=(await amListing('user', user)).find(h=>h.id===id) || null;
  amSetAkun(id, x);
  return x;
}

const CS_AKSI = {
  async pass(F){
    const c=csCfg();
    const edit=await csTunggu(()=>F.q('a[onclick*="account_password_edit"]'));
    edit.click();
    const inp=await csTunggu(()=>F.d.querySelector('input[id^="chg_password_"]'));
    csSet(F, inp, c.password);
    const sub=await csTunggu(()=>F.d.querySelector('button.pass.btn-success'), 5000);
    sub.click();
    return 'password → '+c.password;
  },
  async pin(F){
    const edit=await csTunggu(()=>F.q('a[onclick*="account_password_edit"]'));
    edit.click();
    const btn=await csTunggu(()=>F.d.querySelector('a[onclick*="reset_pin"]'));
    btn.click();
    await sleep(700);
    btn.click();
    const close=await csTunggu(()=>F.d.querySelector('button.close[data-dismiss="modal"]'), 5000);
    await sleep(500);
    close.click();
    return '';
  },
  async sus(F){ return csSuspend(F, true); },
  async unsus(F){ return csSuspend(F, false); },
  async nama(F, nama){
    const edit=await csTunggu(()=>F.q('a[onclick*="edit_button"]'));
    edit.click();
    const inp=await csTunggu(()=>F.q('input[id^="firstname_"]'));
    csSet(F, inp, nama);
    const sub=await csTunggu(()=>F.q('a[onclick*="submit_button"]'), 5000);
    sub.click();
    return 'nama → '+nama;
  }
};
// kunci=true  -> Status Off (0) + Suspend Suspended (1)
// kunci=false -> Status On (1)  + Suspend No (0)
async function csSuspend(F, kunci, noteX){
  const c=csCfg();
  const awal=`Status ${csDisp(F,'status')||'-'} / Suspend ${csDisp(F,'suspend')||'-'}`;
  const edit=await csTunggu(()=>F.q('a[onclick*="edit_button"]'));
  edit.click();
  const st=await csTunggu(()=>F.q(`select[id="status_${F.id}"]`) || F.q('select[id^="status_"]'));
  const sp=await csTunggu(()=>F.q(`select[id="suspend_${F.id}"]`) || F.q('select[id^="suspend_"]'));
  const vSt = kunci ? CS_VAL.statusOff : CS_VAL.statusOn;
  const vSp = kunci ? CS_VAL.susYes    : CS_VAL.susNo;
  if(!csPilih(F, st, vSt)) throw new Error('opsi Status "'+vSt+'" nggak ada di form BO');
  if(!csPilih(F, sp, vSp)) throw new Error('opsi Suspend "'+vSp+'" nggak ada di form BO');
  const teksOpt = sel => (sel.options[sel.selectedIndex]||{}).text || sel.value;
  const tujuan=`Status ${teksOpt(st).trim()} / Suspend ${teksOpt(sp).trim()}`;
  const save=await csTunggu(()=>F.q('a[onclick*="submit_button"]'), 5000);
  save.click();
  const reason=await csTunggu(()=>F.d.querySelector('#reason'), 9000);
  const note=String(noteX || (kunci?c.suspendNote:c.unsuspendNote)).trim() || 'done';
  csSet(F, reason, note);
  const ok=await csTunggu(()=>F.d.querySelector('.swal2-confirm'), 5000);
  ok.click();
  // tunggu tampilan baris di BO ikut berubah (kalau BO update tanpa reload)
  await amWait(()=>amSus(csDisp(F,'suspend'))===kunci, 6000);
  return `${awal} → ${tujuan} · alasan: ${note}`;
}

async function csJalan(aksi, arg){
  if(!am.id || !am.user){ amStatus('Pilih member dulu', true); return; }
  if(am.csBusy || am.running){ amStatus('Masih memproses, tunggu sebentar...'); return; }
  const user=am.user, id=am.id, lbl=CS_LABEL[aksi];
  const kunci = aksi==='sus', cekSus = aksi==='sus' || aksi==='unsus';
  am.csBusy=true; $('#cs-bar').classList.add('busy');
  // iframe Account Listing disiapin barengan sama cek status (nggak antri)
  const fP=csSiapkan(); fP.catch(()=>{});
  try{
    // 1) cek Status & Suspend sekarang
    if(cekSus){
      amStatus('Cek Status & Suspend '+user+'...');
      const x=await csCekAkun(id, user);
      if(!x) throw new Error('member nggak ketemu di Account Listing');
      if(!x.sus) throw new Error('kolom Suspend nggak kebaca di Account Listing');
      const udah = kunci ? amSus(x.sus) && !amOn(x.sts) : !amSus(x.sus) && amOn(x.sts);
      if(udah){
        amStatus(`${user} udah ${kunci?'terkunci':'terbuka'} (Status ${x.sts||'-'} · Suspend ${x.sus||'-'}) — nggak diproses`);
        toast(`${user} udah ${kunci?'terkunci':'terbuka'}`);
        return;
      }
    }
    // 2) jalankan aksi di Account Listing
    amStatus(lbl+' '+user+'...');
    const F=await fP;
    let info=await CS_AKSI[aksi](F, arg);
    // tunggu popup respon BO (maks 2,5 detik), nggak jeda tetap
    await amWait(()=>csSwalTeks(F)||null, cekSus?1200:2500);
    await sleep(300);
    const sw=csSwalTeks(F);
    if(sw && /fail|gagal|error|invalid/i.test(sw)) throw new Error(sw);
    // 3) verifikasi ulang ke Account Listing
    if(cekSus){
      amStatus('Verifikasi Status & Suspend '+user+'...');
      let x=null;
      for(let i=0;i<4;i++){
        x=await csCekAkun(id, user);
        if(x && amSus(x.sus)===kunci) break;
        await sleep(800);
      }
      if(!x) throw new Error('member nggak ketemu waktu verifikasi');
      if(amSus(x.sus)!==kunci) throw new Error(`BO masih Status ${x.sts||'-'} / Suspend ${x.sus||'-'} — belum ${kunci?'terkunci':'terbuka'}`);
      info += ` · sekarang Status ${x.sts||'-'} / Suspend ${x.sus||'-'}`;
    }
    log('ok', `CS: ${lbl}`, user+(info?' · '+info:'')+(sw?' · BO: '+sw:''));
    amStatus(lbl+' selesai ✓ ('+user+')'+(aksi==='pass'?' · username tercopy':''));
    toast(lbl+' selesai: '+user);
  }catch(e){
    log('err', `CS gagal: ${lbl}`, user+' · '+e.message);
    amStatus(lbl+' gagal: '+e.message, true);
  }finally{
    if(csPrep && csPrep.used) csBuang();
    am.csBusy=false; $('#cs-bar').classList.remove('busy');
    setTimeout(csWarm, 400);   // siapin lagi buat aksi berikutnya
  }
}

function csIsiSet(){ const c=csCfg(); $('#cs-pass').value=c.password; $('#cs-snote').value=c.suspendNote; $('#cs-unote').value=c.unsuspendNote; }
$('#cs-bar').addEventListener('click', e=>{
  const b=e.target.closest('button[data-cs]'); if(!b) return;
  const a=b.dataset.cs;
  if(a==='set'){ csIsiSet(); $('#cs-set-box').style.display=$('#cs-set-box').style.display==='none'?'flex':'none'; $('#cs-nama-box').style.display='none'; return; }
  if(a==='nama'){ $('#cs-nama-box').style.display='flex'; $('#cs-set-box').style.display='none'; $('#cs-nama').value=''; $('#cs-nama').focus(); return; }
  if(!am.id){ amStatus('Pilih member dulu', true); return; }
  const c=csCfg(), s=am.saldo;
  const skrg = s && s.st==='ok' && (s.sts || s.sus) ? `\nSekarang: Status ${s.sts||'-'} · Suspend ${s.sus||'-'}` : '';
  const tanya={
    pass:`Reset password ${am.user} jadi "${c.password}"?`,
    pin:`Reset PIN ${am.user}?`,
    sus:`KUNCI akun ${am.user}?${skrg}\nJadi: Status Off · Suspend Suspended\nAlasan: ${c.suspendNote}`,
    unsus:`Buka kunci akun ${am.user}?${skrg}\nJadi: Status On · Suspend No\nAlasan: ${c.unsuspendNote}`
  }[a];
  if(a==='pass') salin(am.user);   // copy username langsung (masih dalam klik, biar clipboard diizinkan)
  if(!PW.confirm(tanya)) return;
  csJalan(a);
});
// Ganti Nama lewat Member Details (Account Name → Save Changes), sama kayak waktu Tambah / Ganti rekening
function csNamaGo(){
  const n=$('#cs-nama').value.trim().toUpperCase();
  if(!n){ amStatus('Nama tidak boleh kosong', true); return; }
  if(!amReady()) return;
  if(n===amAccName()){ amStatus('Account Name sudah "'+n+'"', true); return; }
  if(!PW.confirm(`Ganti Account Name ${am.user}\ndari "${amAccName()||'-'}" jadi "${n}"?`)) return;
  $('#cs-nama-box').style.display='none';
  amRun([{type:'rename', label:'Mengganti Account Name', name:n}], `Ganti Nama ${amAccName()||'-'} → ${n}`);
}
$('#cs-nama-go').addEventListener('click', csNamaGo);
$('#cs-nama').addEventListener('keydown', e=>{ if(e.key==='Enter' && !e.isComposing){ e.preventDefault(); csNamaGo(); } });
$('#cs-nama').addEventListener('input', e=>{ const el=e.target, pos=el.selectionStart; el.value=el.value.toUpperCase(); try{ el.setSelectionRange(pos,pos); }catch(_){} });
$('#cs-nama-x').addEventListener('click', ()=>{ $('#cs-nama-box').style.display='none'; });
$('#cs-set-x').addEventListener('click', ()=>{ $('#cs-set-box').style.display='none'; });
$('#cs-set-go').addEventListener('click', ()=>{
  const password=$('#cs-pass').value, suspendNote=$('#cs-snote').value.trim(), unsuspendNote=$('#cs-unote').value.trim();
  if(!password){ toast('Password reset tidak boleh kosong'); return; }
  if(!suspendNote || !unsuspendNote){ toast('Alasan Kunci & Buka Kunci tidak boleh kosong'); return; }
  try{ localStorage.setItem(CS_KEY, JSON.stringify({password, suspendNote, unsuspendNote})); }catch(e){}
  toast('Pengaturan CS tersimpan'); $('#cs-set-box').style.display='none';
});

// ==========================================================
// 🔎 STATUS BO PER TRANSAKSI + 🔒 AUTO SUSPEND (v2.28.0)
// - Status BO dibaca dari /withdrawalform/<ID> ("Status Rejected / Confirm / Need Double Confirm", + username member).
// - Dioper ke tab qrishoki (badge "✓ REJECTED DI BO" di Withdraw Report) lewat GM_setValue.
// - AUTO SUSPEND: qrishoki masih Pending / Processing dkk TAPI di BO udah Rejected -> member bisa dapet uang + saldo balik.
//   Sebelum ngunci: qrishoki & BO dicek ulang detik itu juga. Kunci = Status Off + Suspended (sama dengan tombol 🔒 Kunci),
//   lalu dicek ulang ke Account Listing. Tiap transaksi cuma diproses sekali (maks 3x coba kalau gagal).
// ==========================================================
const BO_FINAL=/^(rejected|confirm|approved|success|completed|cancel)/i;
const BOST=new Map();   // id transaksi (huruf besar) -> {st, user, t}
// v2.29.0: ID GIGA campur huruf besar-kecil (2OTE06b0f...), URL-nya case-sensitive -> simpan ID aslinya
const ID_ASLI=new Map();
const catatAsli = raw => { const a=String(raw||'').trim().split('-',1)[0].trim().split(/\s+/)[0]; if(a && a.length>=8) ID_ASLI.set(a.toUpperCase(), a); };
function idAsli(id){
  const k=normTid(id);
  if(ID_ASLI.has(k)) return ID_ASLI.get(k);
  const wl=MQ.wl.get(k); if(wl){ catatAsli(wl); if(ID_ASLI.has(k)) return ID_ASLI.get(k); }
  return /[a-z]/.test(String(id)) ? String(id) : k;
}
// alamat detail WD: UG /withdrawalform/<id> · GIGA /transactions/withdrawalform/<id> -> diambil dari link di tabel BO
function pathDetailWD(){
  const a=document.querySelector('a[href*="withdrawalform/"]:not(#wdm-root a)');
  const m=a && (a.getAttribute('href')||'').replace(/^https?:\/\/[^\/]+/,'').match(/^(.*\/withdrawalform\/)/);
  if(m) return m[1];
  return /^\/transactions\//.test(location.pathname) ? '/transactions/withdrawalform/' : '/withdrawalform/';
}
async function boStatus(idRaw, segar){
  catatAsli(idRaw);
  const id=normTid(idRaw);
  const c=BOST.get(id);
  if(!segar && c && (BO_FINAL.test(c.st) || Date.now()-c.t<(c.bulk?20000:15000))) return c;
  const r=await fetch(pathDetailWD()+encodeURIComponent(idAsli(id)), {credentials:'include', headers:{'X-Requested-With':'XMLHttpRequest'}});
  if(r.redirected && /login|signin/i.test(r.url)) throw new Error('sesi BO habis');
  if(!r.ok) throw new Error('HTTP '+r.status);
  const d=new DOMParser().parseFromString(await r.text(),'text/html');
  if(d.querySelector('input[type=password]')) throw new Error('sesi BO habis');
  const txt=((d.body&&d.body.textContent)||'').replace(/\s+/g,' ');
  const user=((txt.match(/Transaction Detail\s*-\s*(\S+)/)||[])[1]||'').trim();
  const st=((txt.match(/Transaction Date \S+ \S+ Status (.+?) (?:Member Bank Details|Bank Group|Others|Reason)/)
    || txt.match(/Status\s*:?\s*(Need Double Confirm|In Progress|In Progess|Rejected|Confirmed|Confirm|Approved|Pending|Completed|Success|Cancel\w*)/)
    || [])[1]||'').trim();
  if(!st){
    // v2.34.0: WD yang udah selesai -> halaman detail (GIGA) nggak kebuka. Ambil dari halaman Transaction (cari Transaction ID).
    const asli=idAsli(id);
    const row=(await cariTransaksi('transaction_id', asli)).find(x=>normTid(x.trx)===id);
    if(!row) throw new Error('status BO nggak kebaca');
    const x2={st:row.status, user:row.user, amt:row.debit||row.credit||0, t:Date.now()};
    BOST.set(id, x2);
    return x2;
  }
  const amt=angka(((txt.match(/Amount\s*:?\s*([\d,]+(?:\.\d+)?)/)||[])[1])||'');
  const x={st, user, amt, t:Date.now()};
  BOST.set(id, x);
  if(BOST.size>1500){ [...BOST.keys()].slice(0,500).forEach(k=>BOST.delete(k)); }
  return x;
}
// v2.39.1: nama web dari banner kiri atas BO (mis. MEGA338) -> dipakai panel Settlement berjalan di tab qrishoki
var namaWebC;
function namaWebBO(){
  if(namaWebC && Date.now() - namaWebC.t < 30000) return namaWebC.v;
  const ambil = el => { if(!el) return ''; const im = el.matches && el.matches('img') ? el : el.querySelector && el.querySelector('img');
    return [(el.innerText || el.textContent || ''), im && (im.alt || im.title), el.title, el.getAttribute && el.getAttribute('aria-label')].filter(Boolean).join(' '); };
  const token = t => { const m = String(t||'').toUpperCase().match(/\b[A-Z][A-Z0-9]*\d[A-Z0-9]*\b|\b[A-Z]{4,}\d*\b/g) || []; return m.find(x => /[A-Z]/.test(x) && /\d/.test(x)) || ''; };
  let v = '';
  // v2.41.1: banner UG itu gambar (alt "homepage"). Nama web ada di setting halaman: "webTitle":"MEGA338" / "PageTitle":"MEGA338"
  for(const sc of document.scripts){
    if(sc.src) continue;
    const m = sc.textContent.match(/"webTitle"\s*:\s*"([^"]{2,40})"/) || sc.textContent.match(/"PageTitle"\s*:\s*"([^"]{2,40})"/);
    if(m){ v = m[1].trim().toUpperCase(); break; }
  }
  // v2.41.2: BO GIGA nggak punya webTitle -> nama web ada di nama file banner: ...__MEGAHOKI__3100x800.png
  if(!v){
    const im = document.querySelector('a.navbar-brand img, .navbar-brand img, .logo img');
    const f = im ? decodeURIComponent(String(im.getAttribute('src')||'').split(/[?#]/)[0].split('/').pop()) : '';
    const m = f.match(/__([A-Za-z][A-Za-z0-9 ._-]{1,38}?)__\d+x\d+/) || f.match(/__([A-Za-z][A-Za-z0-9]{2,38})__/);
    if(m) v = m[1].replace(/[\s._-]+/g, '').toUpperCase();
  }
  const sel = ['.navbar-brand','.logo','.brand','.site-name','.main-header .logo','.sidebar-header','.navbar-header','header a[href="/"]','a[href="/"]'];
  if(!v) for(const q of sel){ const el = [...document.querySelectorAll(q)].find(e => !e.closest('#wdm-root') && e.getBoundingClientRect().top < 120 && e.getBoundingClientRect().left < 400); v = token(ambil(el)); if(v) break; }
  if(!v){ for(const [x,y] of [[60,25],[120,25],[200,25],[60,45],[120,45]]){ let el = document.elementFromPoint(x,y); for(let i=0; el && i<4 && !v; i++, el = el.parentElement){ if(el.closest && el.closest('#wdm-root')) break; v = token(ambil(el)); } if(v) break; } }
  if(!v) v = token(document.title);
  namaWebC = {v, t:Date.now()};
  return v;
}
function terbitBoStat(){
  const map={};
  [...BOST.entries()].sort((a,b)=>b[1].t-a[1].t).slice(0,600).forEach(([id,x])=>{ map[id]=x; });
  // + semua ID yang lagi tampil di report qrishoki (biar langsung keluar walau nggak masuk 600 terbaru)
  try{ const req=GM_getValue(K_BOREQ, null); if(req && req.map) Object.keys(req.map).forEach(id=>{ const k=normTid(id), x=BOST.get(k); if(x) map[k]=x; }); }catch(e){}
  // v2.87.0: tanda DONE ADJUST (WD REFUND) ditempel ke status (BOST bisa ketimpa tarikan borongan)
  Object.entries(bacaAdjDone()).forEach(([k,a])=>{ if(!ADJ_DONE.has(k)) ADJ_DONE.set(k,a); });
  ADJ_DONE.forEach((a,k)=>{ const x=map[k]||BOST.get(k); if(x) map[k]=Object.assign({}, x, {adj:a, t:Math.max(x.t||0, a.t||0)}); });
  const now=Date.now(), mode=cfg.refundOn?cfg.refundSrc:'off';
  try{ GM_setValue(K_BOSTAT+'@'+location.host, {t:now, origin:location.origin, mode, map}); }catch(e){}
  try{ GM_setValue(K_BOSTAT, {t:now, origin:location.origin, mode:'tab', map}); }catch(e){}   // format lama (tab qrishoki versi lama): selalu 'tab' biar feed nggak putus-nyambung
  try{ const reg=GM_getValue(K_BOHOSTS, {})||{}; reg[location.host]={t:now, mode, jenis:/^\/transactions\//.test(location.pathname)?'GIGA':'UG', nama:namaWebBO() || (reg[location.host] && reg[location.host].nama) || ''}; Object.keys(reg).forEach(h=>{ if(now-(reg[h].t||0)>864e5) delete reg[h]; }); GM_setValue(K_BOHOSTS, reg); }catch(e){}
}
// ID ini punya BO ini? UG = angka doang, GIGA = huruf+angka (06b0f…)
const BO_GIGA = /^\/transactions\//.test(location.pathname);
const idMilikSini = id => BO_GIGA ? /[A-Za-z]/.test(String(id)) : /^\d+$/.test(String(id).trim());
// layani permintaan tab qrishoki: ID yang lagi tampil di report & belum ketahuan status BO-nya
// ID yang gagal dibaca di BO ini (kemungkinan punya BO lain) -> nggak dicoba lagi 10 menit
const BUKAN=new Map();
const bukanSini = id => { const t=BUKAN.get(normTid(id)); if(t && Date.now()-t<10*60e3) return true; if(t) BUKAN.delete(normTid(id)); return false; };
let boReqJalan=false;
const boLoop=setInterval(async ()=>{
  if(appStop || boReqJalan) return;
  boReqJalan=true;
  try{
    let req=null; try{ req=GM_getValue(K_BOREQ, null); }catch(e){}
    const now=Date.now();
    const daftar = req && req.map ? Object.keys(req.map).filter(id=>now-req.map[id]<20000) : (req && Array.isArray(req.ids) && now-req.t<15000 ? req.ids : []);
    const ids=daftar.filter(id=>idMilikSini(id) && !bukanSini(id))
      .filter(id=>{ const c=BOST.get(normTid(id)); return !c || (!BO_FINAL.test(c.st) && now-c.t>15000); }).slice(0,8);
    if(ids.length) await paralel(ids, 2, async id=>{ try{ await boStatus(id); }catch(e){ if(!/sesi BO habis/.test(e.message)) BUKAN.set(normTid(id), Date.now()); } });
    terbitBoStat();
  } finally { boReqJalan=false; }
}, 2000);

// v2.35.0 / v2.36.0: status BO SEMUA transaksi Debit (WD + adjustment) ditarik borongan, UG & GIGA
//   GIGA : Transaction New Record V2  -> POST /transactions/transaction_new_record_ajaxV2 (page + per_page di form)
//   UG   : Transaction New Record 1   -> POST /transaction_record_ajax_new?page=N        (paginate=500)
//   lengkap (semua halaman @500) waktu tab dibuka & tiap 10 menit · 500 terbaru tiap 15 detik -> disimpan di BOST
const BULK_PAGE = BO_GIGA ? {form:'/transactions/transaction_new_recordV2', ajax:'/transactions/transaction_new_record_ajaxV2'} : {form:'/transaction_record_new', ajax:'/transaction_record_ajax_new'};
const BULK_PER = 500, BULK_MAKS_HAL = 20, BULK_CEPAT_MS = 15000, BULK_LENGKAP_MS = 10*60e3;
let bulkForm=null, bulkJalan=false, bulkCepatT=0, bulkLengkapT=0, bulkInfo='';
async function formBulk(){
  if(bulkForm) return bulkForm;
  const r=await fetch(BULK_PAGE.form, {credentials:'include'});
  if(!r.ok) throw new Error('Transaction New Record HTTP '+r.status);
  const f=new DOMParser().parseFromString(await r.text(),'text/html').getElementById('searchForm');
  if(!f) throw new Error('form Transaction New Record nggak ketemu');
  const pairs=[];
  [...f.elements].forEach(el=>{
    if(!el.name || el.disabled) return;
    const t=(el.type||'').toLowerCase();
    if(t==='submit' || t==='button' || t==='file') return;
    if((t==='checkbox' || t==='radio') && !el.checked) return;
    if(el.tagName==='SELECT'){ const sel=[...el.options].filter(o=>o.selected); if(el.multiple) sel.forEach(o=>pairs.push([el.name,o.value])); else pairs.push([el.name,(sel[0]||el.options[0]||{}).value||'']); return; }
    pairs.push([el.name, el.value||'']);
  });
  bulkForm={action:((f.getAttribute('action')||'').replace(/^https?:\/\/[^\/]+/,'') || BULK_PAGE.ajax), pairs};
  return bulkForm;
}
async function bulkHalaman(page){
  const F=await formBulk();
  const geser=n=>new Date(new Date(tglWIB(0)+'T00:00:00Z').getTime()+n*864e5).toISOString().slice(0,10);
  const body=new URLSearchParams();
  const pageDiForm=F.pairs.some(([k])=>k==='page');
  F.pairs.forEach(([k,v])=>{
    if(k==='_token') v=csrf()||v;
    else if(k==='daterange') v=geser(-1)+' 00:00:00 - '+geser(1)+' 23:59:59';
    else if(k==='recordType') v='2';           // Debit (UG & GIGA: 1 = Credit, 2 = Debit)
    else if(k==='page') v=String(page);
    else if(k==='per_page' || k==='paginate') v=String(BULK_PER);
    body.append(k,v);
  });
  if(!F.pairs.some(([k])=>k==='_token')) body.append('_token', csrf());
  const url=pageDiForm ? F.action : F.action+(F.action.includes('?')?'&':'?')+'page='+page;   // UG: ?page=N
  const r=await fetch(url, {method:'POST', credentials:'include', headers:HDR_POST, body:body.toString()});
  cekRes(r);
  const d=new DOMParser().parseFromString(await r.text(),'text/html');
  const t=[...d.querySelectorAll('table')].sort((a,b)=>b.querySelectorAll('tr').length-a.querySelectorAll('tr').length)[0];
  if(!t) return 0;
  const ths=[...t.querySelectorAll('thead th')].map(th=>th.textContent.trim().toLowerCase());
  const ix=(re,def)=>{ const i=ths.findIndex(x=>re.test(x)); return i>=0?i:def; };
  const K={trx:ix(/transaction id/,2), user:ix(/^username/,4), status:ix(/^status/,9), debit:ix(/^debit/,11)};
  const c=(tr,i)=>tr.children[i]?tr.children[i].textContent.trim().replace(/\s+/g,' '):'';
  const rows=[...t.querySelectorAll('tbody tr')].filter(tr=>tr.children.length>5);
  const now=Date.now();
  rows.forEach(tr=>{
    const asli=c(tr,K.trx).split(' ')[0]; if(!asli || asli.length<8) return;
    catatAsli(asli);
    const id=normTid(asli), st=c(tr,K.status);
    if(!st) return;
    BOST.set(id, {st, user:c(tr,K.user), amt:angka(c(tr,K.debit))||0, t:now, bulk:true});
  });
  return rows.length;
}
async function bulkBO(lengkap){
  if(bulkJalan || appStop) return;
  bulkJalan=true;
  try{
    let total=0;
    for(let p=1; p<=(lengkap?BULK_MAKS_HAL:1); p++){
      const n=await bulkHalaman(p);
      total+=n;
      if(n<BULK_PER) break;
      await sleep(300);
    }
    if(lengkap) bulkLengkapT=Date.now(); bulkCepatT=Date.now();
    bulkInfo=`${total} transaksi ${lengkap?'(lengkap)':'(terbaru)'} · ${jam(new Date())}`;
    if(BOST.size>12000){ [...BOST.entries()].sort((a,b)=>a[1].t-b[1].t).slice(0,BOST.size-10000).forEach(([k])=>BOST.delete(k)); }
    terbitBoStat();
  }catch(e){ bulkInfo='gagal: '+e.message; console.warn('[WDM] bulk status BO gagal', e); }
  finally{ bulkJalan=false; }
}
const bulkLoop=setInterval(()=>{
  if(appStop) return;
  if(Date.now()-bulkLengkapT>BULK_LENGKAP_MS) bulkBO(true);
  else if(Date.now()-bulkCepatT>BULK_CEPAT_MS) bulkBO(false);
}, 3000);

// v2.87.0 CEK DONE ADJUST: WD yang di qrishoki REFUND tapi di BO udah Confirmed -> saldo member dibalikin pakai
// Adjustment KREDIT (Confirmed). Dicari di Transaction New Record per username (2 hari lalu s/d besok):
// notes ada TID-nya, atau notes ada "REFUND" + nominal sama -> DONE ADJUST (dikirim ke tab qrishoki).
const ADJ_DONE=new Map(), ADJ_CEK=new Map(), ADJ_PAKAI=new Set();
async function cekAdjRefund(user, amt, tid){
  const low=s=>String(s||'').toLowerCase();
  const list=(await cariTransaksi('user_name', user))
    .filter(x=>low(x.user)===low(user) && /adjust/i.test(x.fund) && /^confirm/i.test(x.status) && x.credit>0 && !ADJ_PAKAI.has(x.trx));
  return (tid && list.find(x=>low(x.notes).includes(low(tid))))
    || list.find(x=>/refund/i.test(x.notes) && Math.round(x.credit)===Math.round(amt||0))
    || null;
}
let adjRfJalan=false;
const adjLoop=setInterval(async ()=>{
  if(appStop || adjRfJalan) return;
  adjRfJalan=true;
  try{
    let req=null; try{ req=GM_getValue(K_BOADJ, null); }catch(e){}
    const now=Date.now();
    const ids=(req && req.map ? Object.keys(req.map).filter(id=>now-req.map[id]<20000) : []).filter(id=>idMilikSini(id));
    const shared=bacaAdjDone(); Object.entries(shared).forEach(([k,a])=>{ if(!ADJ_DONE.has(k)){ ADJ_DONE.set(k,a); if(a.trx) ADJ_PAKAI.add(a.trx); } });
    const todo=ids.map(id=>normTid(id)).filter(k=>{
      const x=BOST.get(k);
      return !ADJ_DONE.has(k) && x && x.user && /^(confirm|approved|success|completed)/i.test(x.st) && now-(ADJ_CEK.get(k)||0)>45000;
    }).slice(0,4);
    let ubah=false;
    for(const k of todo){
      if(appStop) break;
      const x=BOST.get(k); ADJ_CEK.set(k, Date.now());
      try{
        const a=await cekAdjRefund(x.user, x.amt, idAsli(k));
        if(a){
          ADJ_PAKAI.add(a.trx); const v={trx:a.trx, jam:a.jam, notes:a.notes, t:Date.now()}; ADJ_DONE.set(k, v); ubah=true;
          try{ const o=bacaAdjDone(); o[k]=v; const lama=Date.now()-3*864e5; Object.keys(o).forEach(z=>{ if((o[z].t||0)<lama) delete o[z]; }); GM_setValue(K_ADJDONE, o); }catch(e){}
        }
      }catch(e){ if(/sesi BO habis/.test(e.message)) break; }
    }
    if(ADJ_CEK.size>3000) [...ADJ_CEK.keys()].slice(0,1000).forEach(k=>ADJ_CEK.delete(k));
    if(ubah) terbitBoStat();
  } finally { adjRfJalan=false; }
}, 3000);

const K_SUSDONE='wdm_sus_done';
const susBaca=()=>{ try{ return JSON.parse(localStorage.getItem(K_SUSDONE)||'{}')||{}; }catch(e){ return {}; } };
const susTulis=o=>{ const batas=Date.now()-14*864e5; for(const k in o) if(!o[k] || o[k].t<batas) delete o[k]; try{ localStorage.setItem(K_SUSDONE, JSON.stringify(o)); }catch(e){} };
// status qrishoki transaksi ini DETIK INI (bukan dari cache)
async function qhStatusSegar(id){
  let wl=MQ.wl.get(id);
  if(!wl){
    // v2.30.0: ID whitelabel belum kebaca (mis. data dari tab qrishoki versi lama) -> tarik ulang daftar lengkap qrishoki sekarang
    MQ.tFull=0; await MQ.full();
    wl=MQ.wl.get(id);
    if(!wl){ const st=MQ.stat().get(id); if(st) return st; throw new Error('transaksi nggak ketemu di daftar Pending qrishoki'); }
  }
  const q=new URLSearchParams({page:'1', limit:'5', 'filter[whitelabel_transaction_id]':wl, 'filter[transaction_date]':qhIsoWIB(2,true)+','+qhIsoWIB(0,false)});
  const j=await gmJson(QH_API+'?'+q.toString());
  const x=(Array.isArray(j&&j.data)?j.data:[]).find(y=>qhTid(y.whitelabel_transaction_id)===id);
  if(!x) throw new Error('transaksi nggak ketemu di qrishoki');
  return String(x.status||'');
}
const qhBelumSelesai = st => QH_STAT_LIST.some(x=>x.toLowerCase()===String(st).toLowerCase());

// v2.30.0 CEK TARIK (UG): WD di-reject waktu qrishoki masih Pending -> CS biasanya "narik" saldonya lagi pakai
// Adjustment (Debit, Confirmed) dengan Notes ada tulisan PENDING (mis. "QRISHOKI WD PENDING").
// Dicek di halaman Transaction (POST /transaction_ajax), username member, kemarin 00:00 s/d hari ini 23:59 (jam BO).
// GIGA belum (halaman Transaction-nya beda) -> return null = nggak bisa dicek.
const TARIK_DIPAKAI = new Set();   // ID transaksi adjustment yang udah dipakai buat 1 WD (biar nggak dipakai dobel)
// v2.34.0: pencarian halaman Transaction, UG & GIGA
//   UG   : form /transaction                         -> POST /transaction_ajax                         (form_option + user_name / transaction_id)
//   GIGA : form /transactions/transaction_new_record -> POST /transactions/transaction_new_record_ajax  (search_criteria + search_field)
const TRX_PAGE = BO_GIGA ? {form:'/transactions/transaction_new_record', ajax:'/transactions/transaction_new_record_ajax'} : {form:'/transaction', ajax:'/transaction_ajax'};
let trxFormCache=null;
async function formTransaksi(){
  if(trxFormCache) return trxFormCache;
  const r=await fetch(TRX_PAGE.form, {credentials:'include'});
  if(r.redirected && /login|signin/i.test(r.url)) throw new Error('sesi BO habis');
  if(!r.ok) throw new Error('halaman Transaction HTTP '+r.status);
  const d=new DOMParser().parseFromString(await r.text(),'text/html');
  const f=d.getElementById('searchForm');
  if(!f) throw new Error('form Transaction nggak ketemu');
  const pairs=[];
  [...f.elements].forEach(el=>{
    if(!el.name || el.disabled) return;
    const t=(el.type||'').toLowerCase();
    if(t==='submit' || t==='button' || t==='file') return;
    if((t==='checkbox' || t==='radio') && !el.checked) return;
    if(el.tagName==='SELECT'){ const sel=[...el.options].filter(o=>o.selected); if(el.multiple) sel.forEach(o=>pairs.push([el.name,o.value])); else pairs.push([el.name,(sel[0]||el.options[0]||{}).value||'']); return; }
    pairs.push([el.name, el.value||'']);
  });
  trxFormCache=pairs;
  return pairs;
}
// cari transaksi: jenis 'user_name' / 'transaction_id'. Rentang: 2 hari lalu 00:00 s/d besok 23:59 (aman buat beda jam BO).
async function cariTransaksi(jenis, nilai){
  const pairs=await formTransaksi();
  const dr=(pairs.find(([k])=>k==='daterange')||[])[1]||'';
  const hari=(dr.match(/\d{4}-\d{2}-\d{2}/)||[tglWIB(0)])[0];
  const geser=n=>new Date(new Date(hari+'T00:00:00Z').getTime()+n*864e5).toISOString().slice(0,10);
  const body=new URLSearchParams();
  body.append('promo_data',''); body.append('show_subsidi','true');
  const ada=k=>pairs.some(([x])=>x===k);
  pairs.forEach(([k,v])=>{
    if(k==='_token') v=csrf()||v;
    else if(k==='daterange') v=geser(-2)+' 00:00:00 - '+geser(1)+' 23:59:59';
    else if(k==='form_option' || k==='search_criteria') v=jenis;
    else if(k==='search_field') v=nilai;
    else if(k===jenis) v=nilai;
    body.append(k,v);
  });
  if(!ada('search_field') && !ada(jenis)) body.append(jenis, nilai);
  const r=await fetch(TRX_PAGE.ajax, {method:'POST', credentials:'include', headers:HDR_POST, body:body.toString()});
  cekRes(r);
  const d=new DOMParser().parseFromString(await r.text(),'text/html');
  const t=[...d.querySelectorAll('table')].sort((a,b)=>b.querySelectorAll('tr').length-a.querySelectorAll('tr').length)[0];
  if(!t) return [];
  const ths=[...t.querySelectorAll('thead th')].map(th=>th.textContent.trim().toLowerCase());
  const ix=(re,def)=>{ const i=ths.findIndex(x=>re.test(x)); return i>=0?i:def; };
  const K={trx:ix(/transaction id/,2), user:ix(/^username/,4), fund:ix(/fund method/,7), status:ix(/^status/,9), debit:ix(/^debit/,11), credit:ix(/^credit/,12), oleh:ix(/rejected by|confirmed.*by/,13), jam:ix(/rejected time|confirmed.*time/,14), notes:ix(/^notes?/,15)};
  const c=(tr,i)=>tr.children[i]?tr.children[i].textContent.trim().replace(/\s+/g,' '):'';
  return [...t.querySelectorAll('tbody tr')].filter(tr=>tr.children.length>5).map(tr=>({
    trx:c(tr,K.trx).split(' ')[0], user:c(tr,K.user), fund:c(tr,K.fund), status:c(tr,K.status), debit:angka(c(tr,K.debit)), credit:angka(c(tr,K.credit)),
    oleh:c(tr,K.oleh), jam:c(tr,K.jam), notes:c(tr,K.notes)
  }));
}
async function cekTarik(user, amt){
  const list=(await cariTransaksi('user_name', user))
    .filter(x=>x.user.toLowerCase()===user.toLowerCase() && /adjust/i.test(x.fund) && /^confirm/i.test(x.status) && /pending/i.test(x.notes) && x.debit>0);
  const cocok=list.find(x=>Math.round(x.debit)===Math.round(amt||0) && !TARIK_DIPAKAI.has(x.trx)) || null;
  return {list, cocok};
}
async function autoSuspend(id, b){
  let stQH='';
  try{ stQH=await qhStatusSegar(id); }catch(e){
    const k='tunda:'+id;
    if(!SUDAH.has(k) || Date.now()-SUDAH.get(k)>5*60e3){ SUDAH.set(k, Date.now()); log('err',`Auto suspend ditunda: ${b.user||id}`, 'qrishoki nggak bisa dicek ulang: '+e.message+' (dicoba lagi tiap 10 dtk)'); }
    return;
  }
  if(!qhBelumSelesai(stQH)) return;                                  // qrishoki udah Refund / Success / Failed -> bukan kasus ini
  let b2; try{ b2=await boStatus(id, true); }catch(e){ return; }
  if(!/^rejected/i.test(b2.st)) return;
  const user=b2.user || b.user;
  const dn=susBaca(), lama=dn[id]||{n:0};
  if(lama.ok || lama.n>=3) return;
  // v2.30.0: udah "ditarik" pakai Adjustment (notes PENDING, nominal pas)? -> nggak usah suspend
  const amt=b2.amt || b.amt || 0;
  let catatanTarik='';
  if(user){
    let tk=null;
    try{ tk=await cekTarik(user, amt); }catch(e){ catatanTarik='cek tarik gagal: '+e.message; }
    if(tk && tk.cocok){
      TARIK_DIPAKAI.add(tk.cocok.trx);
      const d2=susBaca(); d2[id]={t:Date.now(), user, n:lama.n, ok:true, tarik:tk.cocok.trx}; susTulis(d2);
      log('info',`✓ ${user}: WD ${id} Rp ${formatRibuan(amt)} udah DITARIK — nggak di-suspend`, `Adjustment Rp ${formatRibuan(tk.cocok.debit)} · ${tk.cocok.notes} · ${tk.cocok.oleh} ${tk.cocok.jam}`);
      return;
    }
    if(tk && tk.list.length) catatanTarik=`ada tarik tapi nominal NGGAK PAS: WD Rp ${formatRibuan(amt)}, ditarik `+tk.list.map(x=>'Rp '+formatRibuan(x.debit)).join(' + ');
    else if(tk) catatanTarik='belum ada tarik (Adjustment notes PENDING) kemarin–hari ini';
    else if(tk===null && !catatanTarik) catatanTarik='cek tarik belum support BO ini';
  }
  dn[id]={t:Date.now(), user, n:lama.n+1}; susTulis(dn);                // tandai dulu biar nggak dobel
  if(!user){ log('err','Auto suspend gagal: username nggak kebaca', 'TRX '+id+' — kunci manual!'); return; }
  log('err',`⚠ ${user}: WD ${id} Rp ${formatRibuan(amt)} REJECTED di BO tapi qrishoki masih ${stQH}`, (catatanTarik?catatanTarik+' · ':'')+'auto suspend jalan…');
  toast('⚠ '+user+': rejected di BO, qrishoki masih '+stQH+' — auto suspend…');
  await amWait(()=>(!am.csBusy && !am.running) || null, 60000);
  am.csBusy=true;
  const slot={frame:null};
  try{
    const m=(await amListing('user', user)).find(x=>x.username.toLowerCase()===user.toLowerCase());
    if(!m) throw new Error('member nggak ketemu di Account Listing');
    if(amSus(m.sus) && !amOn(m.sts)){
      log('info',`Auto suspend: ${user} udah terkunci`, `WD ${id} · Status ${m.sts||'-'} / Suspend ${m.sus||'-'}`);
      const d2=susBaca(); d2[id]=Object.assign(d2[id]||{}, {ok:true}); susTulis(d2); return;
    }
    const F=await csBukaFrame(m.id, user, slot);
    const info=await csSuspend(F, true, `AUTO: WD ${id} rejected di BO, qrishoki masih ${stQH}`);
    let x=null;
    for(let i=0;i<5;i++){ x=(await amListing('user', user)).find(h=>h.id===m.id); if(x && amSus(x.sus)) break; await sleep(800); }
    if(!x || !amSus(x.sus)) throw new Error(`BO masih Status ${x?x.sts:'-'} / Suspend ${x?x.sus:'-'}`);
    const d2=susBaca(); d2[id]=Object.assign(d2[id]||{}, {ok:true}); susTulis(d2);
    if(am.id===m.id) amSetAkun(m.id, x);
    log('rej',`🔒 AUTO SUSPEND: ${user}`, `WD ${id} rejected di BO, qrishoki masih ${stQH}${catatanTarik?' · '+catatanTarik:''} · ${info}`);
    toast('🔒 Auto suspend: '+user);
  }catch(e){
    log('err',`Auto suspend GAGAL: ${user}`, e.message+' — kunci manual!');
    toast('⚠ Auto suspend gagal: '+user+' — kunci manual!');
  }finally{
    if(slot.frame) slot.frame.remove();
    am.csBusy=false;
  }
}
let susJalan=false;
const susLoop=setInterval(async ()=>{
  if(appStop || susJalan || !cfg.refundOn || !cfg.autoSuspend || cfg.refundSrc==='bridge') return;
  susJalan=true;
  try{
    const dn=susBaca();
    const kandidat=[...QH_STAT.entries()].filter(([id,st])=>qhBelumSelesai(st) && !(dn[id] && (dn[id].ok || dn[id].n>=3))).map(([id])=>id).slice(0,10);
    for(const id of kandidat){
      if(appStop) break;
      let b; try{ b=await boStatus(id); }catch(e){ if(/sesi BO habis/.test(e.message)) break; continue; }
      if(/^rejected/i.test(b.st)) await autoSuspend(id, b);
    }
  } finally { susJalan=false; }
}, 10000);

// ==========================================================
// ⚖️ SELISIH DEPOSIT (v2.47.0)
// Qrishoki : /api/employee/reports/deposits · Success · transaction_date = awal bulan s/d tanggal · paid_date = tanggal dipilih (WIB)
// BO (UG)  : Transaction New Record (/transaction_ajax) · Credit · Confirm · Show Promotion OFF · ALL Bank + ALL E-Wallet + QRISHOKI + semua bank/e-wallet
// Biar cepat & nggak ngelag: dua-duanya ditarik per jam (24 potong) barengan, HTML BO dibaca pakai regex (nggak di-parse jadi DOM),
// yang ditampilin cuma jumlah + total + baris yang selisih. Rentang full tanggal itu aja (00:00:00 – 23:59:59 WIB), 24 potong per jam.
// Cocok: TID (whitelabel_transaction_id qrishoki = Transaction ID BO) -> Ref No (transaction_id qrishoki) -> ID member + nominal.
const SL_BANK = 'admin deposit transfer - qrishoki / qrishoki';   // cuma Bank Details ini yang diambil dari BO
const SL_PAR_QH = 8, SL_PAR_BO = 8;
const SL_UUID = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i;
let slRun = 0, slHasil = null, slForm = null;
const slWIB = t => new Date(t + 7*3600e3).toISOString().slice(0,19).replace('T',' ');
// potongan waktu [mulai, akhir) + dalam (= masuk tanggal dipilih)
function slPotong(tgl){
  const a = stAwalJam(tgl, 0), out = [];
  for(let h=0; h<24; h++) out.push({a:a+h*3600e3, z:a+(h+1)*3600e3, d:true});   // full 00:00:00 – 23:59:59 tanggal itu aja
  return out.filter(p => p.a <= Date.now());
}
async function slTarikQH(p, trxRange, out){
  for(let page=1; page<=30; page++){
    const q = new URLSearchParams({page:String(page), limit:'1000', 'filter[status]':'Success', 'filter[transaction_date]':trxRange,
      'filter[paid_date]': new Date(p.a).toISOString() + ',' + new Date(p.z-1).toISOString()});
    const j = await gmJson(ST_API + '?' + q.toString(), 40000);
    if(!j || !Array.isArray(j.data)) throw new Error('format Deposit Report qrishoki berubah');
    for(const x of j.data){
      if(!/^success$/i.test(String(x.status||''))) continue;
      const g = Number(x.amount)||0, fee = Number(x.fee_amount)||0, td = Number(x.total_downline_amount);
      out.push({user:String(x.member_id||'').trim(), amt:Math.round(g), ref:String(x.transaction_id||'').trim().toLowerCase(),
        tid:qhTid(x.whitelabel_transaction_id), asli:slTidQH(x.whitelabel_transaction_id), d:p.d, g, fee, net: isFinite(td) && x.total_downline_amount != null ? td : g - fee});
    }
    if(!(j.links && j.links.next) || j.data.length < 1000) return;
  }
  throw new Error('qrishoki: 1 jam lebih dari 30.000 transaksi');
}
// v2.52.0: parser baris Transaction New Record buat UG & GIGA
//   UG  : TID angka (…/depositform/119481899), member_details/123, Credit ada data-sort
//   GIGA: TID huruf+angka (…/t_depositform/…), member_details/JGGIGAC…, amount_font tanpa data-sort, Bank Details kepecah di <div>
const slTidAsli = seg => ((seg.match(/form\/[^"']*["'][^>]*>\s*([A-Za-z0-9]{5,})\s*<\/a>/) || seg.match(/>\s*(\d{5,})\s*<\/a>/) || [])[1] || '');
const slTidDari = seg => normTid(slTidAsli(seg));
const slTidQH = v => String(v||'').trim().split('-',1)[0].trim().split(/\s+/)[0];      // TID asli (huruf besar/kecil dijaga: pencarian TID di BO GIGA peka huruf)
const slUserDari = seg => { const m = seg.match(/member_details\/[^"'>]*["'][^>]*>([\s\S]*?)<\/a>/); return m ? m[1].replace(/<[^>]+>/g,' ').trim().split(/\s+/).pop() : ''; };
const slAmtDari = seg => [...seg.matchAll(/class="amount_font[^"]*"[^>]*>([^<]*)</g)].map(x => Math.round(parseFloat(x[1].replace(/,/g,'').trim())||0));   // [Debit, Credit]
const slBankDari = seg => { const m = seg.match(/Admin Deposit Transfer\s*-\s*(?:<[^>]+>\s*)*([^<]+?)\s*</i); return m ? ('admin deposit transfer - ' + m[1]).replace(/\s+/g,' ').trim().toLowerCase() : ''; };
const slFundDari = seg => { const m = seg.match(/<td align="center">\s*([^<]+?)\s*<\/td>/); if(m) return m[1].trim();
  const c = seg.split(/<td\b/).slice(1); return c[7] ? c[7].slice(c[7].indexOf('>')+1, c[7].indexOf('</td>')).replace(/<[^>]+>/g,' ').replace(/\s+/g,' ').trim() : ''; };
// isi kolom cari: UG form_option + <kolom>, GIGA search_criteria + search_field
const slCari = (k, v, jenis, nilai) => (k==='form_option' || k==='search_criteria') ? jenis : (k===jenis || k==='search_field') ? nilai : v;
async function slFormBO(){
  if(slForm) return slForm;
  const r = await fetch(TRX_PAGE.form, {credentials:'include'});
  cekRes(r);
  const f = new DOMParser().parseFromString(await r.text(), 'text/html').getElementById('searchForm');
  if(!f) throw new Error('form Transaction New Record nggak ketemu');
  const opsi = n => [...((f.querySelector(`[name="${n}"]`)||{}).options||[])];
  const fm = opsi('fund_methods[]').filter(o => /^all (bank|e-?wallet)$/i.test(o.text.trim()) || /^(bank|ewallet)\d+$/.test(o.value) || /^(bank|e-wallet) \//i.test(o.value) || (/^pg_/.test(o.value) && /qrishoki/i.test(o.text))).map(o => o.value);
  const debit = opsi('recordType').find(o => /debit/i.test(o.text)), fmAll = opsi('fund_methods[]').find(o => /^all$/i.test(o.text.trim()) || o.value === 'all');
  const credit = opsi('recordType').find(o => /credit/i.test(o.text)), confirm = opsi('status').find(o => /^confirm/i.test(o.text.trim()));
  if(!fm.length) throw new Error('pilihan Bank / E-Wallet di BO nggak kebaca');
  if(!credit || !confirm) throw new Error('filter Credit / Confirm di BO nggak kebaca');
  const pairs = [];
  [...f.elements].forEach(el => {
    if(!el.name || el.disabled || el.multiple) return;
    const t = (el.type||'').toLowerCase();
    if(/^(submit|button|file|checkbox|radio)$/.test(t)) return;          // Show Promotion & Show Subsidi = OFF
    pairs.push([el.name, el.tagName==='SELECT' ? (([...el.options].find(o=>o.selected)||el.options[0]||{}).value||'') : (el.value||'')]);
  });
  slForm = {pairs, fm, credit:credit.value, confirm:confirm.value, debit:debit ? debit.value : '', fmAll:fmAll ? fmAll.value : 'all'};
  return slForm;
}
// baca HTML hasil BO tanpa DOMParser (sehari bisa 60 MB)
function slBacaBO(s, d, out){
  const i = s.indexOf('<tbody'); if(i < 0) return;
  let z = s.indexOf('<tfoot', i); if(z < 0) z = s.lastIndexOf('</tbody>'); // footer "Total" jangan ikut kebaca
  s = s.slice(i, z > i ? z : s.length);
  const re = /<tr[^>]*>\s*<td[^>]*>\s*\d+\s*<\/td>/g, pos = [];
  let m; while((m = re.exec(s))) pos.push(m.index);
  for(let k=0; k<pos.length; k++){
    const seg = s.slice(pos[k], k+1 < pos.length ? pos[k+1] : s.length);
    const asli = slTidAsli(seg), tid = normTid(asli); if(!tid) continue;
    if(slBankDari(seg) !== SL_BANK) continue;                                       // kolom Bank Details
    const a = slAmtDari(seg);
    out.push({user: slUserDari(seg), amt: a.length > 1 ? a[1] : (a[0]||0), ref:((seg.match(SL_UUID)||[])[0]||'').toLowerCase(), tid, asli, d});
  }
}
async function slTarikBO(p, out){
  const F = await slFormBO(), body = new URLSearchParams();
  F.pairs.forEach(([k,v]) => {
    if(k==='_token') v = csrf() || v;
    else if(k==='daterange') v = slWIB(p.a) + ' - ' + slWIB(p.z - 1000);
    else if(k==='recordType') v = F.credit;
    else if(k==='status') v = F.confirm;
    else if(k==='form_option') v = 'Search';
    body.append(k, v);
  });
  F.fm.forEach(v => body.append('fund_methods[]', v));
  body.append('promo_data', '');
  let r, e0;
  for(let n=0; n<2; n++){
    try{ r = await fetch(TRX_PAGE.ajax, {method:'POST', credentials:'include', headers:HDR_POST, body:body.toString()}); cekRes(r); break; }
    catch(e){ e0 = e; r = null; if(/sesi BO habis/.test(e.message)) break; await sleep(800); }
  }
  if(!r) throw e0;
  slBacaBO(await r.text(), p.d, out);
}
function slCocok(qh, bo){
  const byTid = new Map(), byRef = new Map(), byUA = new Map(), pakai = new Set();
  bo.forEach(b => {
    if(b.tid && !byTid.has(b.tid)) byTid.set(b.tid, b);
    if(b.ref && !byRef.has(b.ref)) byRef.set(b.ref, b);
    const k = b.user.toLowerCase() + '|' + b.amt; (byUA.get(k) || byUA.set(k, []).get(k)).push(b);
  });
  const beda = [], qhSaja = [], sisa = [];
  qh.forEach(q => {
    let b = (q.tid && byTid.get(q.tid)) || (q.ref && byRef.get(q.ref));
    if(b && pakai.has(b)) b = null;
    if(!b){ sisa.push(q); return; }
    pakai.add(b);
    if(b.amt !== q.amt && (q.d || b.d)) beda.push({q, b});
  });
  sisa.forEach(q => {
    const b = (byUA.get(q.user.toLowerCase() + '|' + q.amt) || []).find(x => !pakai.has(x));
    if(b){ pakai.add(b); return; }
    if(q.d) qhSaja.push(q);
  });
  return {qhSaja, boSaja: bo.filter(b => b.d && !pakai.has(b)), beda};
}
// v2.48.0: Copy ke sheet per fee (Downline Fee Amount qrishoki). Kolom: DATE · FROM · NOMINAL · TO · CS · NOTE
const SL_BLN = ['Jan','Feb','Mar','Apr','Mei','Jun','Jul','Agu','Sep','Okt','Nov','Des'];
const slTglID = t => { const [y,m,d] = t.split('-').map(Number); return d + '-' + SL_BLN[m-1] + '-' + y; };            // 2-Des-2026
const slID2 = v => Number(v).toLocaleString('id-ID', {minimumFractionDigits:2, maximumFractionDigits:2});            // 15.854.848,00
const slRumus = v => String(Math.round(v*1e4)/1e4).replace('.', ',');                                                 // 15854847,996
function slFee(list){
  const m = new Map();
  list.forEach(x => {
    if(!x.g) return;
    const pct = Math.round(x.fee / x.g * 1e4) / 100;                       // 0.95 · 1 · 1.2
    const k = pct.toFixed(2), v = m.get(k) || m.set(k, {pct, n:0, g:0, net:0, fee:0}).get(k);
    v.n++; v.g += x.g; v.net += x.net; v.fee += x.fee;
  });
  // v2.48.1: persen yang cuma beda 0,01% (efek pembulatan, mis. 0,94 / 0,96 di sebelah 0,95) digabung ke grup terdekat yang trx-nya paling banyak
  const grup = [...m.values()].sort((a,b) => b.n - a.n), out = [];
  grup.forEach(v => {
    const induk = out.find(o => Math.abs(o.pct - v.pct) <= 0.0100001);
    if(!induk){ out.push(v); return; }
    induk.n += v.n; induk.g += v.g; induk.net += v.net; induk.fee += v.fee;
  });
  // v2.48.2: fee per trx di API udah dibulatkan (237,5 -> 238). Patokan sheet: FEE = Total trx × persen, UNSETTLED = Total trx − FEE (ada desimalnya)
  out.forEach(o => { o.fee = o.g * o.pct / 100; o.net = o.g - o.fee; });
  return out.sort((a,b) => a.pct - b.pct);
}
// v2.48.3: 1 baris aja. NOMINAL = total semua trx, NOTE dipisah per fee (garis putus-putus)
const SL_GARIS = '-----------------------------------------------------------------------';
function slBarisSheet(tgl, fees){
  const tot = fees.reduce((a,f) => a + f.g, 0);
  const note = fees.map(f => slTglID(tgl) + '\nUNSETTLED : ' + slID2(f.net) + '\nFEE (' + slID2(f.pct) + '%) : ' + slID2(f.fee)).join('\n' + SL_GARIS + '\n');
  return [slTglID(stGeser(tgl, 1)), 'QRIS HOKI', formatRibuan(Math.round(tot)) || '0', '', '', '"' + note + '"'].join('\t');
}
function slRenderFee(){
  const box = $('#sl-fee'); if(!box) return;
  const r = slHasil;
  if(!r || !r.fee || !r.fee.length){ box.innerHTML = ''; return; }
  box.innerHTML = `<div class="st-bar"><span class="hint" style="margin:0"><b>📋 Copy ke sheet</b> · 1 baris: DATE · FROM · NOMINAL (total semua trx Rp ${formatRibuan(Math.round(r.fee.reduce((a,f)=>a+f.g,0)))||0}) · TO · CS · NOTE (dipisah per fee) · taruh kursor di kolom DATE lalu paste</span><span class="grow"></span><button class="btn sm" type="button" id="sl-sheet">⧉ Salin baris sheet</button></div>
    <div class="st-grid" style="grid-template-columns:repeat(${Math.min(r.fee.length, 4)},minmax(0,1fr))">` + r.fee.map(f => `<div class="st-c tot"><h4>TOTAL TRX FEE ${slID2(f.pct).replace(/,00$/,'')}%</h4><small>${slTglID(r.tgl)} · ${formatRibuan(f.n)||0} transaksi</small>
      <div class="ln"><span>Total trx</span><b>${slID2(f.g)}</b></div>
      <div class="ln kc"><span>Unsettled</span><b>${slID2(f.net)}</b></div>
      <div class="ln kc"><span>Fee (${slID2(f.pct)}%)</span><b>${slID2(f.fee)}</b></div></div>`).join('') + '</div>';
}
const slEsc = s => String(s==null?'':s).replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
function slRender(){
  const r = slHasil, g = $('#sl-grid'), h = $('#sl-hasil'); if(!g || !h) return;
  const kartu = (judul, sub, n, tot) => `<div class="st-c"><h4>${judul}</h4><small>${sub}</small>
    <div class="ln"><span>Transaksi</span><b>${n==null?'-':formatRibuan(n)||'0'}</b></div>
    <div class="ln"><span>Total</span><b>${tot==null?'-':stRp(tot)}</b></div></div>`;
  if(!r){ g.innerHTML = ''; h.innerHTML = ''; return; }
  const nS = r.qhSaja.length + r.boSaja.length + r.beda.length;
  g.innerHTML = kartu('Qrishoki', 'Deposit Report · Success · paid ' + r.tgl, r.qhN, r.qhT)
    + kartu('BO', 'Credit · Confirm · Admin Deposit Transfer - QRISHOKI / QRISHOKI', r.boN, r.boT)
    + `<div class="st-c tot"><h4>Selisih</h4><small>Qrishoki − BO</small>
      <div class="ln"><span>Transaksi</span><b>${formatRibuan(nS)||'0'}</b></div>
      <div class="ln"><span>Total</span><b>${r.qhT-r.boT<0?'-':''}${stRp(Math.abs(r.qhT-r.boT))}</b></div></div>`
    + `<div class="st-c"><h4>Rincian</h4><small>baris yang beda</small>
      <div class="ln kc"><span>Qrishoki ada, BO nggak</span><b>${r.qhSaja.length}</b></div>
      <div class="ln kc"><span>BO ada, qrishoki nggak</span><b>${r.boSaja.length}</b></div>
      <div class="ln kc"><span>Nominal beda</span><b>${r.beda.length}</b></div></div>`;
  if(!nS){ h.innerHTML = r.jalan ? '' : `<div class="sl-ok">✓ Nggak ada selisih — ${formatRibuan(r.qhN)} transaksi qrishoki cocok semua sama BO.</div>`; return; }
  const baris = [];
  r.qhSaja.forEach(q => baris.push(['<span class="k" style="color:#f87171">Qrishoki ada · BO nggak</span>', q.user, q.amt, q.asli || q.tid, q.ref]));
  r.boSaja.forEach(b => baris.push(['<span class="k" style="color:#fbbf24">BO ada · qrishoki nggak</span>', b.user, b.amt, b.asli || b.tid, b.ref]));
  r.beda.forEach(({q,b}) => baris.push([`<span class="k" style="color:#60a5fa">Nominal beda · BO ${stRp(b.amt)}</span>`, q.user, q.amt, b.asli || q.asli || q.tid, q.ref || b.ref]));
  h.innerHTML = `<div class="st-bar"><span class="hint" style="margin:0">${nS} transaksi selisih. Salin = ID · Nominal · TID (tab, langsung paste ke sheet).</span><span class="grow"></span><button class="btn sm" type="button" id="sl-copy">⧉ Salin selisih</button></div>
    <div class="am-box"><table class="sl-tb"><thead><tr><th>#</th><th>Keterangan</th><th>ID Member</th><th style="text-align:right">Nominal</th><th>TID</th><th>Ref No</th></tr></thead><tbody>`
    + baris.map((x,i) => `<tr><td>${i+1}</td><td>${x[0]}</td><td class="m">${slEsc(x[1])}</td><td class="n">${stRp(x[2])}</td><td class="m">${slEsc(x[3]||'-')}</td><td class="m" style="font-size:11px;color:#9a96c0">${slEsc(x[4]||'-')}</td></tr>`).join('')
    + '</tbody></table></div>';
  r.salin = baris.map(x => [x[1], x[2], x[3]||''].join('\t')).join('\n');
}
// v2.78.0: QRISHOKI di Cek Buku nggak pas -> langsung cocokin qrishoki Success vs BO per TID (sama kayak Selisih Deposit)
// v2.83.4: tepi = true -> cuma jam dekat tengah malam (D 00–01 & 21–23, plus D−1 22–23 & D+1 00–01 sebagai pembanding) biar cepat
async function bkQhPerId(tgl, tepi){
  const awalBulan = tgl.slice(0,8) + '01';
  const trxRange = new Date(stAwalJam(stGeser(awalBulan, -1), 0)).toISOString() + ',' + new Date(stAwalJam(tepi ? stGeser(tgl, 1) : tgl, 24) - 1).toISOString();
  const qh = [], bo = [];
  const pot = !tepi ? slPotong(tgl) : [...slPotong(tgl).filter((p, h) => [0, 1, 21, 22, 23].includes(h)),
    ...slPotong(stGeser(tgl, -1)).filter((p, h) => h >= 22).map(p => Object.assign({}, p, {d:false})),
    ...slPotong(stGeser(tgl, 1)).filter((p, h) => h <= 1).map(p => Object.assign({}, p, {d:false}))];
  await slFormBO();
  await Promise.all([paralel(pot, SL_PAR_QH, p => slTarikQH(p, trxRange, qh)), paralel(pot, SL_PAR_BO, p => slTarikBO(p, bo))]);
  const unik = l => { const s = new Set(); return l.filter(x => { const k = x.tid || x.ref; if(!k) return true; if(s.has(k)) return false; s.add(k); return true; }); };
  return slCocok(unik(qh), unik(bo));
}
async function slHitung(){
  const tgl = $('#sl-tgl').value, st = $('#sl-st');
  if(!/^\d{4}-\d{2}-\d{2}$/.test(tgl)) return;
  const id = ++slRun, aktif = () => !appStop && id === slRun, t0 = Date.now();
  const awalBulan = tgl.slice(0,8) + '01';
  const trxRange = new Date(stAwalJam(stGeser(awalBulan, -1), 0)).toISOString() + ',' + new Date(stAwalJam(tgl, 24) - 1).toISOString();
  const pot = slPotong(tgl), qh = [], bo = [];
  let nQ = 0, nB = 0, gagal = '';
  slHasil = null; slRender(); slRenderFee();
  $('#sl-go').disabled = true;
  st.style.color = '';
  const prog = () => { if(aktif()) st.textContent = `⏳ ${tgl} · qrishoki ${nQ}/${pot.length} jam (${formatRibuan(qh.length)||0} trx) · BO ${nB}/${pot.length} jam (${formatRibuan(bo.length)||0} trx)…`; };
  prog();
  try{ await slFormBO(); }catch(e){ gagal = 'BO: ' + e.message; }
  if(!gagal) await Promise.all([
    paralel(pot, SL_PAR_QH, async p => { if(!aktif() || gagal) return; try{ await slTarikQH(p, trxRange, qh); }catch(e){ gagal = gagal || 'qrishoki: ' + e.message; } nQ++; prog(); }),
    paralel(pot, SL_PAR_BO, async p => { if(!aktif() || gagal) return; try{ await slTarikBO(p, bo); }catch(e){ gagal = gagal || 'BO: ' + e.message; } nB++; prog(); })
  ]);
  if(!aktif()) return;
  $('#sl-go').disabled = false;
  if(gagal){ st.style.color = '#f87171'; st.textContent = '⚠ Gagal: ' + gagal + (/qrishoki/.test(gagal) ? ' (login qrishoki di Chrome ini)' : '') + ' — klik Cek Selisih lagi'; return; }
  // dobel (potongan nempel) dibuang
  const unik = l => { const s = new Set(); return l.filter(x => { const k = x.tid || x.ref || (x.user + '|' + x.amt + '|' + Math.random()); if(s.has(k)) return false; s.add(k); return true; }); };
  const Q = unik(qh), B = unik(bo);
  const c = slCocok(Q, B), qd = Q.filter(x => x.d), bd = B.filter(x => x.d);
  slHasil = Object.assign({tgl, qhN:qd.length, qhT:qd.reduce((a,x)=>a+x.amt,0), boN:bd.length, boT:bd.reduce((a,x)=>a+x.amt,0), fee:slFee(qd)}, c);
  slRender(); slRenderFee();
  st.textContent = `✓ ${tgl} · selesai ${((Date.now()-t0)/1000).toFixed(1)} dtk · ${slWIB(Date.now()).slice(11,16)} WIB` + (stAwalJam(tgl, 24) > Date.now() ? ' · hari ini (masih berjalan)' : '');
}
$('#sl-tgl').value = stHariWIB(1);
const slSet = t => { if(t > stHariWIB(0)) t = stHariWIB(0); $('#sl-tgl').value = t; slHitung(); };
$('#sl-prev').addEventListener('click', () => slSet(stGeser($('#sl-tgl').value || stHariWIB(1), -1)));
$('#sl-next').addEventListener('click', () => slSet(stGeser($('#sl-tgl').value || stHariWIB(1), 1)));
$('#sl-today').addEventListener('click', () => slSet(stHariWIB(0)));
$('#sl-yday').addEventListener('click', () => slSet(stHariWIB(1)));
$('#sl-tgl').addEventListener('change', () => slSet($('#sl-tgl').value));
$('#sl-go').addEventListener('click', () => slHitung());
$('#sl-fee').addEventListener('click', e => {
  if(!e.target.closest('#sl-sheet') || !slHasil || !slHasil.fee || !slHasil.fee.length) return;
  salin(slBarisSheet(slHasil.tgl, slHasil.fee)); toast('Baris sheet ' + slTglID(slHasil.tgl) + ' disalin (' + slHasil.fee.length + ' fee)');
});
$('#sl-hasil').addEventListener('click', e => {
  if(!e.target.closest('#sl-copy') || !slHasil || !slHasil.salin) return;
  salin(slHasil.salin); toast((slHasil.salin.split('\n').length) + ' baris selisih disalin');
});

// ==========================================================
// 💳 SELISIH WITHDRAW (v2.49.0)
// Qrishoki : /api/employee/reports/withdraws · Success · transaction_date = tanggal dipilih · nominal = Total Amount (total_downline_amount)
// BO (UG)  : Transaction New Record · Debit · Confirm · Fund Method ALL · cuma baris yang kolom jamnya "YYYY-MM-DD HH:MM:SS -: YYYY-MM-DD HH:MM:SS"
//            (diproses Payment Gateway; Adjustment / Quick Withdraw nggak ada tanda ini) · nominal = Debit
//            + v3.1.1: baris yang Comfirmed by = xxx@qrishoki (diproses QRISHOKI, tanpa -:)
// Cocok per TID (Whitelabel Transaction ID qrishoki, bagian sebelum "-" = Transaction ID BO). Sama kayak deposit: per jam, paralel, regex.
let slwRun = 0, slwHasil = null;
const SLW_JAM2 = /\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}\s*<br\s*\/?>\s*-:\s*\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}/;
// v3.1.1: WD yang di-approve akun qrishoki (kolom "Comfirmed/Rejected by" = xxx@qrishoki, mis. mega777@qrishoki) nggak ada tanda -:,
//         tapi diproses QRISHOKI juga -> ikut dihitung di sisi BO.
const SLW_BY_QH = /<td[^>]*>\s*[^<>\s]+@qrishoki\s*<\/td>/i;
const slwPG = seg => SLW_JAM2.test(seg) || SLW_BY_QH.test(seg);
async function slwTarikQH(p, out){
  for(let page=1; page<=30; page++){
    const q = new URLSearchParams({page:String(page), limit:'1000', 'filter[status]':'Success', 'filter[transaction_date]': new Date(p.a).toISOString() + ',' + new Date(p.z-1).toISOString()});
    const j = await gmJson(QH_API + '?' + q.toString(), 40000);
    if(!j || !Array.isArray(j.data)) throw new Error('format Withdraw Report qrishoki berubah');
    for(const x of j.data){
      if(!/^success$/i.test(String(x.status||''))) continue;
      // v2.54.1: WD yang dibikin manual di Backoffice qrishoki (tarik saldo admin ke rekening, tanpa Whitelabel Transaction ID) bukan WD member -> skip
      if(!String(x.whitelabel_transaction_id||'').trim() || /backoffice/i.test(String(x.integration_type||''))) continue;
      const td = Number(x.total_downline_amount);
      out.push({user:String(x.account_name||'').trim(), amt: Math.round(isFinite(td) && x.total_downline_amount != null ? td : (Number(x.amount)||0) - (Number(x.fee_amount)||0)), tid:qhTid(x.whitelabel_transaction_id), asli:slTidQH(x.whitelabel_transaction_id)});
    }
    if(!(j.links && j.links.next) || j.data.length < 1000) return;
  }
  throw new Error('qrishoki: 1 jam lebih dari 30.000 WD');
}
function slwBacaBO(s, out){
  const i = s.indexOf('<tbody'); if(i < 0) return;
  let z = s.indexOf('<tfoot', i); if(z < 0) z = s.lastIndexOf('</tbody>');
  s = s.slice(i, z > i ? z : s.length);
  const re = /<tr[^>]*>\s*<td[^>]*>\s*\d+\s*<\/td>/g, pos = [];
  let m; while((m = re.exec(s))) pos.push(m.index);
  for(let k=0; k<pos.length; k++){
    const seg = s.slice(pos[k], k+1 < pos.length ? pos[k+1] : s.length);
    if(!slwPG(seg)) continue;                                                           // cuma yang ada "-:" di jam / di-approve @qrishoki
    const asli = slTidAsli(seg), tid = normTid(asli); if(!tid) continue;
    out.push({user: slUserDari(seg), amt: slAmtDari(seg)[0] || 0, tid, asli});                // kolom Debit
  }
}
async function slwTarikBO(p, out){
  const F = await slFormBO(), body = new URLSearchParams();
  if(!F.debit) throw new Error('filter Debit di BO nggak kebaca');
  F.pairs.forEach(([k,v]) => {
    if(k==='_token') v = csrf() || v;
    else if(k==='daterange') v = slWIB(p.a) + ' - ' + slWIB(p.z - 1000);
    else if(k==='recordType') v = F.debit;
    else if(k==='status') v = F.confirm;
    else if(k==='form_option') v = 'Search';
    body.append(k, v);
  });
  body.append('fund_methods[]', F.fmAll);
  body.append('promo_data', '');
  let r, e0;
  for(let n=0; n<2; n++){
    try{ r = await fetch(TRX_PAGE.ajax, {method:'POST', credentials:'include', headers:HDR_POST, body:body.toString()}); cekRes(r); break; }
    catch(e){ e0 = e; r = null; if(/sesi BO habis/.test(e.message)) break; await sleep(800); }
  }
  if(!r) throw e0;
  slwBacaBO(await r.text(), out);
}
// ID member buat WD yang cuma ada di qrishoki: cari TID-nya di BO (Transaction ID, tanggal -1 s/d +1, semua status)
async function slwCariID(q, tgl){
  const F = await slFormBO(), body = new URLSearchParams();
  F.pairs.forEach(([k,v]) => {
    if(k==='_token') v = csrf() || v;
    else if(k==='daterange') v = stGeser(tgl, -1) + ' 00:00:00 - ' + stGeser(tgl, 1) + ' 23:59:59';
    else v = slCari(k, v, 'transaction_id', q.asli || q.tid);
    body.append(k, v);
  });
  body.append('promo_data', '');
  const r = await fetch(TRX_PAGE.ajax, {method:'POST', credentials:'include', headers:HDR_POST, body:body.toString()});
  cekRes(r);
  const t = await r.text(), i = t.indexOf('<tbody'); if(i < 0) return;
  const seg = t.slice(i);
  const u = slUserDari(seg);
  if(u) q.id = u;
  if(!u && !/member_details/.test(seg)){ q.boSt = 'nggak ada di BO'; return; }
  const st = seg.replace(/<!--[\s\S]*?-->/g,'').match(/>\s*(Confirmed|Rejected|Cancelled|In Progress|Pending|Processing)\s*</i);
  const fm = slFundDari(seg);
  q.boSt = [st && st[1], fm, slwPG(seg) ? '' : 'tanpa -: / bukan @qrishoki'].filter(Boolean).join(' · ') || 'ada di BO';
}
// v2.50.0: selisih yang udah DITARIK nggak ditampilin. Per username dicari di BO (status ALL, semua jenis, tanggal -1 s/d +1):
// ada Adjustment · Debit · Confirmed · nominal sama -> dianggap beres (v2.51.1: notes nggak dicek lagi).
async function slwTrxUser(user, tgl){
  const F = await slFormBO(), body = new URLSearchParams();
  F.pairs.forEach(([k,v]) => {
    if(k==='_token') v = csrf() || v;
    else if(k==='daterange') v = stGeser(tgl, -1) + ' 00:00:00 - ' + stGeser(tgl, 1) + ' 23:59:59';
    else v = slCari(k, v, 'user_name', user);
    body.append(k, v);                                                      // recordType & status tetap ALL (default form)
  });
  body.append('fund_methods[]', F.fmAll);
  body.append('promo_data', '');
  const r = await fetch(TRX_PAGE.ajax, {method:'POST', credentials:'include', headers:HDR_POST, body:body.toString()});
  cekRes(r);
  let t = await r.text(); const i = t.indexOf('<tbody'); if(i < 0) return [];
  let z = t.indexOf('<tfoot', i); if(z < 0) z = t.lastIndexOf('</tbody>');
  t = t.slice(i, z > i ? z : t.length).replace(/<!--[\s\S]*?-->/g, '');
  const re = /<tr[^>]*>\s*<td[^>]*>\s*\d+\s*<\/td>/g, pos = []; let m; while((m = re.exec(t))) pos.push(m.index);
  const txt = h => h.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
  return pos.map((p, k) => {
    const seg = t.slice(p, k+1 < pos.length ? pos[k+1] : t.length);
    const tr = seg.lastIndexOf('</tr>'), last = seg.lastIndexOf('<td', tr > 0 ? tr : seg.length);
    return {
      tid: slTidDari(seg),
      user: slUserDari(seg),
      fund: slFundDari(seg),
      status: ((seg.match(/>\s*(Confirmed|Rejected|Cancelled|In Progress|Pending|Processing)\s*</i)||[])[1] || ''),
      debit: slAmtDari(seg)[0] || 0,
      credit: slAmtDari(seg)[1] || 0,
      jam: ((seg.match(/\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}/g) || []).pop() || ''),
      notes: last >= 0 ? txt(seg.slice(last, tr > 0 ? tr : seg.length)) : ''
    };
  });
}
async function slwCekTarik(c, tgl, st){
  c.qhSaja.forEach(x => { x.sisi = 'qh'; }); c.boSaja.forEach(x => { x.sisi = 'bo'; });
  const daftar = [...c.qhSaja.map(x => ({x, user:x.id||''})), ...c.boSaja.map(x => ({x, user:x.user||''}))].filter(d => d.user);
  const users = [...new Set(daftar.map(d => d.user.toLowerCase()))];
  if(!users.length) return [];
  const rows = new Map(); let n = 0;
  await paralel(users.slice(0, 150), 4, async u => {
    try{ rows.set(u, (await slwTrxUser(u, tgl)).filter(r => r.user.toLowerCase() === u)); }catch(e){}
    n++; if(st) st.textContent = `⏳ ${tgl} · cek tarik (Adjustment) ${n}/${users.length} username…`;
  });
  const dipakai = new Set(), beres = [];
  daftar.forEach(d => {
    const adj = (rows.get(d.user.toLowerCase()) || []).find(r => !dipakai.has(r.tid) && /adjust/i.test(r.fund) && /^confirm/i.test(r.status) && r.debit === d.x.amt);
    if(!adj) return;
    dipakai.add(adj.tid); d.x.tarik = adj; beres.push(d.x);
  });
  c.qhSaja = c.qhSaja.filter(x => !x.tarik);
  c.boSaja = c.boSaja.filter(x => !x.tarik);
  return beres;
}
function slwCocok(qh, bo){
  const byTid = new Map(); bo.forEach(b => { if(b.tid && !byTid.has(b.tid)) byTid.set(b.tid, b); });
  const pakai = new Set(), qhSaja = [], beda = [];
  qh.forEach(q => {
    const b = q.tid && byTid.get(q.tid);
    if(!b || pakai.has(b)){ qhSaja.push(q); return; }
    pakai.add(b);
    if(b.amt !== q.amt) beda.push({q, b});
  });
  return {qhSaja, boSaja: bo.filter(b => !pakai.has(b)), beda};
}
function slwRender(){
  const r = slwHasil, g = $('#slw-grid'), h = $('#slw-hasil'); if(!g || !h) return;
  if(!r){ g.innerHTML = ''; h.innerHTML = ''; return; }
  const kartu = (judul, sub, n, tot) => `<div class="st-c"><h4>${judul}</h4><small>${sub}</small>
    <div class="ln"><span>Transaksi</span><b>${formatRibuan(n)||'0'}</b></div>
    <div class="ln"><span>Total</span><b>${stRp(tot)}</b></div></div>`;
  const nS = r.qhSaja.length + r.boSaja.length + r.beda.length;
  // v2.54.2: Total selisih = mentah (Qrishoki − BO) dikurangi yang udah ditarik lewat Adjustment; ID yang ditarik ditampilin di kartu
  const beres = r.beres || [], tarikQ = beres.filter(x => x.sisi !== 'bo').reduce((a,x) => a + x.amt, 0), tarikB = beres.filter(x => x.sisi === 'bo').reduce((a,x) => a + x.amt, 0);
  const mentah = r.qhT - r.boT, bersih = mentah - tarikQ + tarikB;
  const lnTarik = beres.length ? `<div class="ln kc"><span>Selisih mentah</span><b style="font-size:13px">${mentah<0?'-':''}${stRp(Math.abs(mentah))}</b></div>
      <div class="ln kc"><span>Udah ditarik (Adjustment)</span><b style="font-size:13px">${stRp(tarikQ + tarikB)}</b></div>
      <div style="margin-top:6px;font-size:12px;color:#fbbf24;line-height:1.6">` + beres.map(x => `ID <b>${slEsc(x.id || x.user)}</b> · Rp ${stRp(x.amt)} <button class="btn sm ghost" type="button" data-slwcp="${slEsc(x.id || x.user)}" title="Copy ID" style="padding:0 6px">⧉</button>`).join('<br>') + '</div>' : '';
  g.innerHTML = kartu('Qrishoki', 'Withdraw Report · Success · Total Amount · ' + r.tgl, r.qhN, r.qhT).replace(/<\/div>$/, `
    <div class="ln kc"><span>Fee (Rp ${formatRibuan(SLW_FEE)} × ${formatRibuan(r.qhN)||0})</span><b>${stRp(SLW_FEE * r.qhN)}</b></div>
    <div style="display:flex;gap:6px;margin-top:10px"><input class="txt" id="slw-cs" placeholder="CS" title="Nama CS (kolom CS)" style="width:90px;padding:4px 8px" value="${slEsc(slwCS())}"><button class="btn sm" type="button" id="slw-sheet" style="flex:1">⧉ Copy ke sheet</button></div></div>`)
    + kartu('BO', 'Debit · Confirm · ada tanda -: (Payment Gateway) + approve @qrishoki', r.boN, r.boT)
    + `<div class="st-c tot"><h4>Selisih</h4><small>Qrishoki − BO${beres.length ? ' − udah ditarik' : ''}</small>
      <div class="ln"><span>Transaksi</span><b>${formatRibuan(nS)||'0'}</b></div>
      <div class="ln"><span>Total</span><b>${bersih<0?'-':''}${stRp(Math.abs(bersih))}</b></div>${lnTarik}</div>`
    + `<div class="st-c"><h4>Rincian</h4><small>baris yang beda</small>
      <div class="ln kc"><span>Qrishoki ada, BO nggak</span><b>${r.qhSaja.length}</b></div>
      <div class="ln kc"><span>BO ada, qrishoki nggak</span><b>${r.boSaja.length}</b></div>
      <div class="ln kc"><span>Nominal beda</span><b>${r.beda.length}</b></div></div>`;
  const infoBeres = r.beres && r.beres.length ? `<div class="hint" style="margin:10px 0 0">🔕 ${r.beres.length} selisih nggak ditampilin karena udah <b>ditarik</b> (Adjustment Debit Confirmed, nominal sama): `
    + r.beres.map(x => `<span title="${slEsc(x.tarik.notes)} · TID tarik ${slEsc(x.tarik.tid)}">ID <b>${slEsc(x.id || x.user)}</b> Rp ${stRp(x.amt)} · TID WD ${slEsc(x.asli || x.tid || '-')} · ditarik TID ${slEsc(x.tarik.tid || '-')} (${slEsc(x.tarik.notes)})</span>`).join(' · ') + '</div>' : '';
  if(!nS){ h.innerHTML = `<div class="sl-ok">✓ Nggak ada selisih — ${formatRibuan(r.qhN)} WD qrishoki cocok semua sama BO${r.beres && r.beres.length ? ' (sisanya udah ditarik)' : ''}.</div>` + infoBeres; return; }
  const baris = [];
  // [keterangan, ID member, nominal, TID, nama rekening]
  r.qhSaja.forEach(q => baris.push([`<span class="k" style="color:#f87171">Qrishoki ada · BO nggak</span>${q.boSt ? `<br><small style="color:#9a96c0">BO: ${slEsc(q.boSt)}</small>` : ''}`, q.id || '', q.amt, q.asli || q.tid, q.user]));
  r.boSaja.forEach(b => baris.push(['<span class="k" style="color:#fbbf24">BO ada · qrishoki nggak</span>', b.user, b.amt, b.asli || b.tid, '']));
  r.beda.forEach(({q,b}) => baris.push([`<span class="k" style="color:#60a5fa">Nominal beda · BO ${stRp(b.amt)}</span>`, b.user, q.amt, b.asli || q.asli || q.tid, q.user]));
  h.innerHTML = `<div class="st-bar"><span class="hint" style="margin:0">${nS} WD selisih · dicocokin <b>TID qrishoki ↔ TID BO</b>. Salin = TID · Nominal · ID (tab, langsung paste ke sheet).</span><span class="grow"></span><button class="btn sm" type="button" id="slw-copy">⧉ Salin selisih</button></div>
    <div class="am-box"><table class="sl-tb"><thead><tr><th>#</th><th>Keterangan</th><th>TID</th><th style="text-align:right">Nominal</th><th>ID Member</th><th>Nama rekening</th></tr></thead><tbody>`
    + baris.map((x,i) => `<tr><td>${i+1}</td><td>${x[0]}</td><td class="m">${slEsc(x[3]||'-')}</td><td class="n">${stRp(x[2])}</td><td class="m">${slEsc(x[1]||'-')}</td><td class="m" style="font-size:11px;color:#9a96c0">${slEsc(x[4]||'-')}</td></tr>`).join('')
    + '</tbody></table></div>' + infoBeres;
  r.salin = baris.map(x => [x[3]||'', x[2], x[1]||''].join('\t')).join('\n');
}
// v2.51.0: Copy ke sheet (2 baris): Total Amount WD qrishoki + FEE (Rp 1.200 × jumlah WD). Kolom DATE · FROM · NOMINAL · TO · CS · NOTE
const SLW_FEE = 1200, SLW_BLN_EN = ['JAN','FEB','MAR','APR','MAY','JUN','JUL','AUG','SEP','OCT','NOV','DEC'];
const slwCS = () => { try{ return localStorage.getItem('wdm_slw_cs') || 'PENDI'; }catch(e){ return 'PENDI'; } };
function slwBarisSheet(r, cs){
  const [, m, d] = r.tgl.split('-').map(Number), tglKirim = slTglID(stGeser(r.tgl, 1));
  const note = 'COCOKIN SALDO WD TANGGAL ' + d + ' ' + SLW_BLN_EN[m-1];
  return [
    [tglKirim, 'FEE', formatRibuan(Math.round(r.qhT)) || '0', 'WD QRISHOKI', cs, note].join('\t'),
    [tglKirim, 'FEE', formatRibuan(SLW_FEE * r.qhN) || '0', 'FEE', cs, note].join('\t')
  ].join('\n');
}
$('#slw-grid').addEventListener('click', e => {
  const cpb = e.target.closest('[data-slwcp]'); if(cpb){ salin(cpb.dataset.slwcp); toast('ID ' + cpb.dataset.slwcp + ' disalin'); return; }
  if(!e.target.closest('#slw-sheet') || !slwHasil) return;
  const cs = ($('#slw-cs') && $('#slw-cs').value.trim().toUpperCase()) || slwCS();
  try{ localStorage.setItem('wdm_slw_cs', cs); }catch(x){}
  salin(slwBarisSheet(slwHasil, cs)); toast('2 baris WD qrishoki ' + slTglID(slwHasil.tgl) + ' disalin');
});
// v2.80.4: WD QRISHOKI di Cek Buku nggak pas -> qrishoki Withdraw Report Success vs BO per TID (cara menu Selisih Withdraw),
// termasuk cari ID member + cek udah ditarik (Adjustment debit nominal sama, tgl −1 s/d +1)
async function bkWdQhPerId(tgl){
  const pot = slPotong(tgl), qh = [], bo = [];
  await slFormBO();
  await Promise.all([paralel(pot, SL_PAR_QH, p => slwTarikQH(p, qh)), bkWdBOc(tgl).then(L => L.filter(x => x.jam2).forEach(x => bo.push({user:x.user, amt:x.amt, tid:normTid(x.tid), asli:x.tid})))]);
  const unik = l => { const s = new Set(); return l.filter(x => { if(!x.tid) return true; if(s.has(x.tid)) return false; s.add(x.tid); return true; }); };
  const c = slwCocok(unik(qh), unik(bo));
  await paralel(c.qhSaja.slice(0, 200), 4, async q => { try{ await slwCariID(q, tgl); }catch(e){} });
  c.beres = await slwCekTarik(c, tgl, null);
  return c;
}
async function slwHitung(){
  const tgl = $('#slw-tgl').value, st = $('#slw-st');
  if(!/^\d{4}-\d{2}-\d{2}$/.test(tgl)) return;
  const id = ++slwRun, aktif = () => !appStop && id === slwRun, t0 = Date.now();
  const pot = slPotong(tgl), qh = [], bo = [];
  let nQ = 0, nB = 0, gagal = '';
  slwHasil = null; slwRender();
  $('#slw-go').disabled = true; st.style.color = '';
  const prog = () => { if(aktif()) st.textContent = `⏳ ${tgl} · qrishoki ${nQ}/${pot.length} jam (${formatRibuan(qh.length)||0} WD) · BO ${nB}/${pot.length} jam (${formatRibuan(bo.length)||0} WD)…`; };
  prog();
  try{ await slFormBO(); }catch(e){ gagal = 'BO: ' + e.message; }
  if(!gagal) await Promise.all([
    paralel(pot, SL_PAR_QH, async p => { if(!aktif() || gagal) return; try{ await slwTarikQH(p, qh); }catch(e){ gagal = gagal || 'qrishoki: ' + e.message; } nQ++; prog(); }),
    paralel(pot, SL_PAR_BO, async p => { if(!aktif() || gagal) return; try{ await slwTarikBO(p, bo); }catch(e){ gagal = gagal || 'BO: ' + e.message; } nB++; prog(); })
  ]);
  if(!aktif()) return;
  $('#slw-go').disabled = false;
  if(gagal){ st.style.color = '#f87171'; st.textContent = '⚠ Gagal: ' + gagal + (/qrishoki/.test(gagal) ? ' (login qrishoki di Chrome ini)' : '') + ' — klik Cek Selisih lagi'; return; }
  const unik = l => { const s = new Set(); return l.filter(x => { if(!x.tid) return true; if(s.has(x.tid)) return false; s.add(x.tid); return true; }); };
  const Q = unik(qh), B = unik(bo);
  const c = slwCocok(Q, B);
  if(c.qhSaja.length){
    st.textContent = `⏳ ${tgl} · cari ID member ${c.qhSaja.length} WD yang cuma ada di qrishoki…`;
    await paralel(c.qhSaja.slice(0, 200), 4, async q => { try{ await slwCariID(q, tgl); }catch(e){} });
    if(!aktif()) return;
  }
  const beres = await slwCekTarik(c, tgl, st);
  if(!aktif()) return;
  c.beres = beres;
  slwHasil = Object.assign({tgl, qhN:Q.length, qhT:Q.reduce((a,x)=>a+x.amt,0), boN:B.length, boT:B.reduce((a,x)=>a+x.amt,0)}, c);
  slwRender();
  st.textContent = `✓ ${tgl} · selesai ${((Date.now()-t0)/1000).toFixed(1)} dtk · ${slWIB(Date.now()).slice(11,16)} WIB` + (stAwalJam(tgl, 24) > Date.now() ? ' · hari ini (masih berjalan)' : '');
}
$('#slw-tgl').value = stHariWIB(1);
const slwSet = t => { if(t > stHariWIB(0)) t = stHariWIB(0); $('#slw-tgl').value = t; slwHitung(); };
$('#slw-prev').addEventListener('click', () => slwSet(stGeser($('#slw-tgl').value || stHariWIB(1), -1)));
$('#slw-next').addEventListener('click', () => slwSet(stGeser($('#slw-tgl').value || stHariWIB(1), 1)));
$('#slw-today').addEventListener('click', () => slwSet(stHariWIB(0)));
$('#slw-yday').addEventListener('click', () => slwSet(stHariWIB(1)));
$('#slw-tgl').addEventListener('change', () => slwSet($('#slw-tgl').value));
$('#slw-go').addEventListener('click', () => slwHitung());
$('#slw-hasil').addEventListener('click', e => {
  if(!e.target.closest('#slw-copy') || !slwHasil || !slwHasil.salin) return;
  salin(slwHasil.salin); toast((slwHasil.salin.split('\n').length) + ' baris selisih WD disalin');
});
$('#sl-modes').addEventListener('click', e => {
  const b = e.target.closest('[data-sl]'); if(!b) return;
  $('#sl-modes').querySelectorAll('button').forEach(x => x.classList.toggle('act', x === b));
  $('#sl-p-dep').style.display = b.dataset.sl === 'dep' ? '' : 'none';
  $('#sl-p-wd').style.display = b.dataset.sl === 'wd' ? '' : 'none';
  $('#sl-p-cl').style.display = b.dataset.sl === 'cl' ? '' : 'none';
  $('#sl-p-bk').style.display = b.dataset.sl === 'bk' ? '' : 'none';
  $('#sl-p-tx').style.display = b.dataset.sl === 'tx' ? '' : 'none';
  $('#sl-p-bv').style.display = b.dataset.sl === 'bv' ? '' : 'none';
  if(b.dataset.sl === 'tx') txIsiFilter();
});
// ==========================================================
// ⬇ TRANSACTION -> EXCEL (v2.79.0)
// BO Transaction New Record (filter Record Type / Status / Fund Method) per jam per tanggal, semua kolom tabel -> .xlsx
// ==========================================================
let txOpsi = null, txRun = 0;
async function txIsiFilter(){
  if(txOpsi) return;
  const st = $('#tx-st');
  if(!$('#tx-dari').value){ $('#tx-dari').value = stHariWIB(1); $('#tx-sampai').value = stHariWIB(1); }
  try{
    const r = await fetch(TRX_PAGE.form, {credentials:'include'}); cekRes(r);
    const f = new DOMParser().parseFromString(await r.text(), 'text/html').getElementById('searchForm');
    if(!f) throw new Error('form Transaction New Record nggak ketemu');
    const opsi = n => [...((f.querySelector(`[name="${n}"]`) || {}).options || [])].map(o => [o.value, o.text.trim()]);
    txOpsi = {rt:opsi('recordType'), st:opsi('status'), fm:opsi('fund_methods[]')};
    const isi = (sel, L, pilih) => { sel.innerHTML = L.map(([v, t]) => `<option value="${slEsc(v)}">${slEsc(t)}</option>`).join(''); const k = L.find(([v, t]) => pilih.test(t)); if(k) sel.value = k[0]; };
    isi($('#tx-rt'), txOpsi.rt, /^all$/i); isi($('#tx-status'), txOpsi.st, /^confirm/i); isi($('#tx-fm'), txOpsi.fm, /^all$/i);
  }catch(e){ st.style.color = '#f87171'; st.textContent = '⚠ Filter BO nggak kebaca: ' + e.message; }
}
async function txTarikJam(p, F, pil){
  const body = new URLSearchParams();
  F.pairs.forEach(([k, v]) => {
    if(k === '_token') v = csrf() || v;
    else if(k === 'daterange') v = slWIB(p.a) + ' - ' + slWIB(p.z - 1000);
    else if(k === 'recordType') v = pil.rt;
    else if(k === 'status') v = pil.st;
    else if(k === 'form_option') v = 'Search';
    body.append(k, v);
  });
  body.append('fund_methods[]', pil.fm); body.append('promo_data', '');
  let r, e0;
  for(let n = 0; n < 3; n++){
    try{ r = await fetch(TRX_PAGE.ajax, {method:'POST', credentials:'include', headers:HDR_POST, body:body.toString()}); cekRes(r); break; }
    catch(e){ e0 = e; r = null; if(/sesi BO habis/.test(e.message)) break; await sleep(1000); }
  }
  if(!r) throw e0;
  const d = new DOMParser().parseFromString(await r.text(), 'text/html');
  const t = [...d.querySelectorAll('table')].sort((a, b) => b.querySelectorAll('tr').length - a.querySelectorAll('tr').length)[0];
  if(!t) return {kolom:null, baris:[]};
  const bersih = el => (el ? el.textContent : '').replace(/\s+/g, ' ').trim();
  const kolom = [...t.querySelectorAll('thead th')].map(bersih);
  const baris = [...t.querySelectorAll('tbody tr')].filter(tr => tr.children.length > 5 && /^\d+$/.test(bersih(tr.children[0]))).map(tr => [...tr.children].map(bersih));
  return {kolom, baris};
}
async function txJalan(){
  const dari = $('#tx-dari').value, sampai = $('#tx-sampai').value || dari, st = $('#tx-st'), h = $('#tx-hasil');
  if(!/^\d{4}-\d{2}-\d{2}$/.test(dari) || sampai < dari){ st.textContent = '⚠ Isi tanggal dulu'; return; }
  const id = ++txRun, aktif = () => !appStop && id === txRun, t0 = Date.now();
  const pil = {rt:$('#tx-rt').value, st:$('#tx-status').value, fm:$('#tx-fm').value};
  const lbl = sel => (sel.options[sel.selectedIndex] || {}).text || '';
  const tgls = []; for(let d = dari; d <= sampai && tgls.length < 31; d = stGeser(d, 1)) tgls.push(d);
  const pot = tgls.flatMap(slPotong);
  st.style.color = ''; h.innerHTML = ''; $('#tx-go').disabled = true;
  let kolom = null, semua = [], n = 0, gagal = '';
  try{
    const F = await slFormBO();
    await paralel(pot, 4, async p => {
      if(!aktif() || gagal) return;
      try{ const x = await txTarikJam(p, F, pil); if(x.kolom && x.kolom.length && !kolom) kolom = x.kolom; semua.push(...x.baris); }
      catch(e){ gagal = gagal || e.message; }
      n++; if(aktif()) st.textContent = `⏳ ${dari}${sampai !== dari ? ' s/d ' + sampai : ''} · ${n}/${pot.length} jam · ${formatRibuan(semua.length) || 0} trx…`;
    });
  }catch(e){ gagal = e.message; }
  if(!aktif()) return;
  $('#tx-go').disabled = false;
  if(gagal){ st.style.color = '#f87171'; st.textContent = '⚠ Gagal: ' + gagal + ' — klik lagi'; return; }
  if(!semua.length){ st.textContent = `✓ Nggak ada transaksi (${lbl($('#tx-rt'))} · ${lbl($('#tx-status'))} · ${lbl($('#tx-fm'))})`; return; }
  kolom = kolom || semua[0].map((_, i) => 'Kolom ' + (i + 1));
  const iT = kolom.findIndex(k => /transaction id/i.test(k)), iD = kolom.findIndex(k => /transaction date/i.test(k));
  // dobel (potongan jam nempel) dibuang, urut waktu
  const lihat = new Set();
  semua = semua.filter(b => { const k = iT >= 0 ? b[iT] : b.join('|'); if(lihat.has(k)) return false; lihat.add(k); return true; });
  const jamDari = v => (String(v).match(/\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}/) || [''])[0];
  if(iD >= 0) semua.sort((a, b) => jamDari(a[iD]).localeCompare(jamDari(b[iD])));
  const uang = kolom.map((k, i) => /^(debit|credit|amount|nominal|bonus|fee)/i.test(k) ? i : -1).filter(i => i >= 0);
  const baris = semua.map((b, j) => b.map((v, i) => i === 0 ? j + 1 : uang.includes(i) && /^-?[\d,]+(\.\d+)?$/.test(v) ? parseFloat(v.replace(/,/g, '')) : v));
  const tot = uang.map(i => baris.reduce((t, b) => t + (typeof b[i] === 'number' ? b[i] : 0), 0));
  if(uang.length){ const T = kolom.map(() => ''); T[Math.max(0, uang[0] - 1)] = 'Total:'; uang.forEach((i, k) => T[i] = Math.round(tot[k] * 100) / 100); baris.push(T); }
  const nama = `Transaction ${dari}${sampai !== dari ? ' sd ' + sampai : ''} ${lbl($('#tx-rt'))} ${lbl($('#tx-status'))} ${lbl($('#tx-fm'))}`.replace(/[\\\/:*?"<>|]+/g, ' ').replace(/\s+/g, ' ').trim();
  const blob = xlsxBuat([{nama:'Transaction', kolom, lebar:kolom.map(k => /date|time/i.test(k) ? 20 : /details|name|remark/i.test(k) ? 28 : 16), uang, baris}]);
  xlsxUnduh(blob, nama + '.xlsx');
  h.innerHTML = `<div class="sl-ok">✓ ${formatRibuan(semua.length)} transaksi · ${uang.map((i, k) => slEsc(kolom[i]) + ' ' + stRp(Math.round(tot[k]))).join(' · ')} <button class="btn sm" type="button" id="tx-ulang" style="margin-left:8px">⬇ Download lagi</button></div>`;
  $('#tx-ulang').onclick = () => xlsxUnduh(blob, nama + '.xlsx');
  st.textContent = `✓ selesai ${((Date.now() - t0) / 1000).toFixed(1)} dtk`;
}
$('#tx-go').addEventListener('click', () => txJalan());

// ==========================================================
// 🪙 COIN LOG (v2.53.0)
// POST /agent_credit_logs (date, date_end -> HTML, tabel #credit-logs, urut paling baru di atas).
// Ditarik tanggal D s/d D+1 lalu disaring jam BO D 01:00:00 – D+1 00:59:59.
// Data nggak dirender (bisa 15–20 rb baris) -> cuma ringkasan + Download Excel + Salin saldo akhir.
// Saldo akhir = Balance baris paling baru <= D+1 00:59:59 (detik sama -> baris paling atas di BO).
// ==========================================================
let clHasil = null, clRun = 0;
const clAwal = t => t + ' 01:00:00', clAkhir = t => stGeser(t, 1) + ' 00:59:59';
// v2.77.1: BO UG (ug-admin3) nolak POST /agent_credit_logs (500 Method Not Allowed) -> halamannya sendiri POST ke
// /agent_credit_logs/<ID agent>. ID dibaca dari halaman GET /agent_credit_logs (sekali, diingat). BO lain tetap /agent_credit_logs.
let clUrlCache = null;
// v2.78.3: BO UG (/agent_credit_logs/<ID>) 1 tanggal = D 12:00:00 – D+1 11:59:59 -> buat D 01:00:00 – D+1 00:59:59 tarik D−1 s/d D.
// (sebelumnya date D s/d D+1 -> mulai D 12:00, jam 01:00–11:59 hilang). BO lain tetap D s/d D+1.
async function clRange(tgl){
  return /\/agent_credit_logs\/\d+$/.test(await clUrl()) ? { date: stGeser(tgl, -1), date_end: tgl } : { date: tgl, date_end: stGeser(tgl, 1) };
}
async function clUrl(){
  if(clUrlCache) return clUrlCache;
  let u = location.origin + '/agent_credit_logs';
  try{
    const g = await fetch(u, {credentials:'same-origin'});
    if(g.ok){ const m = (await g.text()).match(/agent_credit_logs\/(\d+)/); if(m) u += '/' + m[1]; }
  }catch(e){}
  return (clUrlCache = u);
}
const clRp = v => { const neg = v < 0; v = Math.abs(Math.round(v * 100)); const r = Math.floor(v / 100), k = v % 100;
  return (neg ? '-' : '') + (formatRibuan(r) || '0') + (k ? ',' + String(k).padStart(2, '0') : ''); };   // 405.106.367,31
async function clTarik(tgl){
  const tok = csrf() || ((document.querySelector('input[name="_token"]') || {}).value) || '';
  const r = await fetch(await clUrl(), { method:'POST', credentials:'same-origin',
    headers:{ 'Content-Type':'application/x-www-form-urlencoded; charset=UTF-8', 'X-Requested-With':'XMLHttpRequest' },
    body: new URLSearchParams(Object.assign({ _token: tok }, await clRange(tgl))).toString() });
  if(!r.ok) throw new Error('BO HTTP ' + r.status);
  const doc = new DOMParser().parseFromString(await r.text(), 'text/html');
  const tb = doc.querySelector('#credit-logs') || doc.querySelector('table');
  if(!tb) throw new Error('tabel Credit Logs nggak ketemu (sesi BO habis?)');
  const a = clAwal(tgl), z = clAkhir(tgl), rows = [];
  for(const tr of tb.querySelectorAll('tbody tr')){
    const c = tr.cells; if(c.length < 8) continue;
    const t = c[1].textContent.trim();
    if(!/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(t) || t < a || t > z) continue;
    rows.push({ t, tid: c[2].textContent.trim(), tipe: c[3].textContent.trim(),
      deb: angka(c[4].textContent) || 0, kre: angka(c[5].textContent) || 0, bal: angka(c[6].textContent) || 0, by: c[7].textContent.trim() });
  }
  return rows;   // urutan BO: paling baru di atas
}
function clRender(){
  const h = $('#cl-hasil'); if(!h) return;
  const r = clHasil; if(!r){ h.innerHTML = ''; return; }
  if(!r.rows.length){ h.innerHTML = `<div class="sl-ok">Nggak ada data Coin Log di ${slEsc(r.a)} – ${slEsc(r.z)}.</div>`; return; }
  const akhir = r.rows[0], awal = r.rows[r.rows.length - 1];
  const saldoAwal = awal.bal + awal.deb - awal.kre;
  const deb = r.rows.reduce((s, x) => s + x.deb, 0), kre = r.rows.reduce((s, x) => s + x.kre, 0);
  h.innerHTML = `<div class="st-grid">
    <div class="st-c"><h4>Periode</h4><small>${slEsc(r.a)} → ${slEsc(r.z)}</small>
      <div class="ln"><span>Baris</span><b>${formatRibuan(r.rows.length)}</b></div>
      <div class="ln"><span>Saldo awal</span><b>${clRp(saldoAwal)}</b></div></div>
    <div class="st-c"><h4>Debit</h4><small>kredit agent keluar</small><div class="ln"><span>Total</span><b>${clRp(deb)}</b></div></div>
    <div class="st-c"><h4>Credit</h4><small>kredit agent masuk</small><div class="ln"><span>Total</span><b>${clRp(kre)}</b></div></div>
    <div class="st-c tot"><h4>Saldo akhir</h4><small>baris terakhir ${slEsc(akhir.t)}</small>
      <div class="ln"><span>Balance</span><b>${clRp(akhir.bal)}</b></div></div>
  </div>
  <div class="st-bar"><span class="hint" style="margin:0">${r.jalan ? '⚠ Periode belum selesai (masih berjalan) · ' : ''}Saldo akhir = Balance transaksi paling akhir sebelum / pas ${slEsc(r.z)}</span><span class="grow"></span>
    <button class="btn sm" type="button" id="cl-copy">⧉ Salin saldo akhir</button>
    <button class="btn sm" type="button" id="cl-xlsx">⬇ Download Excel</button></div>`;
}
async function clHitung(){
  const tgl = $('#cl-tgl').value, st = $('#cl-st');
  if(!/^\d{4}-\d{2}-\d{2}$/.test(tgl)) return;
  const id = ++clRun, aktif = () => !appStop && id === clRun, t0 = Date.now();
  clHasil = null; clRender();
  $('#cl-go').disabled = true; st.style.color = '';
  st.textContent = `⏳ Tarik Coin Log ${clAwal(tgl)} – ${clAkhir(tgl)}…`;
  try{
    const rows = await clTarik(tgl);
    if(!aktif()) return;
    clHasil = { tgl, a: clAwal(tgl), z: clAkhir(tgl), rows, jalan: clAkhir(tgl) > slWIB(Date.now()) };
    clRender();
    st.textContent = `✓ ${tgl} · ${formatRibuan(rows.length) || 0} baris · ${((Date.now()-t0)/1000).toFixed(1)} dtk`;
  }catch(e){
    if(!aktif()) return;
    st.style.color = '#f87171'; st.textContent = '⚠ Gagal: ' + e.message + ' — klik Tarik Coin Log lagi';
  }finally{ if(id === clRun) $('#cl-go').disabled = false; }
}
// ---- XLSX mini (zip STORE + CRC32, tanpa library) ----
const clCRC = (() => { const t = new Uint32Array(256); for(let n = 0; n < 256; n++){ let c = n; for(let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; }
  return b => { let c = 0xFFFFFFFF; for(let i = 0; i < b.length; i++) c = t[(c ^ b[i]) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; }; })();
function clZip(files){
  const enc = new TextEncoder(), parts = [], cent = []; let off = 0;
  for(const [nama, isi] of files){
    const nm = enc.encode(nama), d = enc.encode(isi), crc = clCRC(d);
    const lh = new DataView(new ArrayBuffer(30));
    lh.setUint32(0, 0x04034b50, true); lh.setUint16(4, 20, true); lh.setUint16(8, 0, true);
    lh.setUint32(14, crc, true); lh.setUint32(18, d.length, true); lh.setUint32(22, d.length, true); lh.setUint16(26, nm.length, true);
    parts.push(lh.buffer, nm, d);
    const ch = new DataView(new ArrayBuffer(46));
    ch.setUint32(0, 0x02014b50, true); ch.setUint16(4, 20, true); ch.setUint16(6, 20, true);
    ch.setUint32(16, crc, true); ch.setUint32(20, d.length, true); ch.setUint32(24, d.length, true); ch.setUint16(28, nm.length, true); ch.setUint32(42, off, true);
    cent.push(ch.buffer, nm);
    off += 30 + nm.length + d.length;
  }
  const cLen = cent.reduce((s, x) => s + x.byteLength, 0), e = new DataView(new ArrayBuffer(22));
  e.setUint32(0, 0x06054b50, true); e.setUint16(8, files.length, true); e.setUint16(10, files.length, true); e.setUint32(12, cLen, true); e.setUint32(16, off, true);
  return new Blob([...parts, ...cent, e.buffer], { type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
}
// v2.55.0: pembuat .xlsx umum (bisa banyak sheet). sheets = [{nama, kolom:[judul], lebar:[..], baris:[[..]], uang:[index kolom angka uang]}]
function xlsxBuat(sheets){
  const x = s => String(s).replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
  const kol = i => (i >= 26 ? String.fromCharCode(64 + Math.floor(i / 26)) : '') + String.fromCharCode(65 + i % 26);
  const sel = (v, i, n, st) => v === '' || v == null ? '' : (typeof v === 'number'
    ? `<c r="${kol(i)}${n}"${st ? ' s="' + st + '"' : ''}><v>${v}</v></c>`
    : `<c r="${kol(i)}${n}" t="inlineStr"${st ? ' s="' + st + '"' : ''}><is><t>${x(v)}</t></is></c>`);
  const sheetXml = sh => {
    const uang = new Set(sh.uang || []), semua = [sh.kolom, ...sh.baris];
    const xml = semua.map((b, j) => `<row r="${j + 1}">` + b.map((v, i) => sel(v, i, j + 1, j === 0 ? 1 : (uang.has(i) && typeof v === 'number' ? 2 : 0))).join('') + '</row>').join('');
    const cols = (sh.lebar || []).map((w, i) => `<col min="${i+1}" max="${i+1}" width="${w}" customWidth="1"/>`).join('');
    return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>${cols ? '<cols>' + cols + '</cols>' : ''}<sheetData>${xml}</sheetData></worksheet>`;
  };
  const styles = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><numFmts count="1"><numFmt numFmtId="164" formatCode="#,##0.00"/></numFmts><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="3"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/><xf numFmtId="164" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/></cellXfs></styleSheet>`;
  const ns = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
  return clZip([
    ['[Content_Types].xml', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>'
      + sheets.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i+1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('')
      + '<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>'],
    ['_rels/.rels', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="' + ns + '/officeDocument" Target="xl/workbook.xml"/></Relationships>'],
    ['xl/workbook.xml', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="' + ns + '"><sheets>'
      + sheets.map((sh, i) => `<sheet name="${x(String(sh.nama).replace(/[\\\/?*\[\]:]/g, ' ').slice(0, 31))}" sheetId="${i+1}" r:id="rId${i+1}"/>`).join('') + '</sheets></workbook>'],
    ['xl/_rels/workbook.xml.rels', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'
      + sheets.map((_, i) => `<Relationship Id="rId${i+1}" Type="${ns}/worksheet" Target="worksheets/sheet${i+1}.xml"/>`).join('')
      + `<Relationship Id="rId${sheets.length+1}" Type="${ns}/styles" Target="styles.xml"/></Relationships>`],
    ['xl/styles.xml', styles],
    ...sheets.map((sh, i) => [`xl/worksheets/sheet${i+1}.xml`, sheetXml(sh)])
  ]);
}
function xlsxUnduh(blob, nama){
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = nama;
  document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 30000);
}
function clXlsx(r){
  const baris = r.rows.slice().reverse().map((o, i) => [i + 1, o.t, o.tid, o.tipe, o.deb || '', o.kre || '', o.bal, o.by]);   // v2.53.1: urut waktu pertama (01:00:00) -> terakhir (00:59:59)
  baris.push(['', '', '', 'Total:', r.rows.reduce((s, o) => s + o.deb, 0), r.rows.reduce((s, o) => s + o.kre, 0), '', '']);
  return xlsxBuat([{ nama:'Coin Log', kolom:['#', 'Date & Time', 'Transaction Id', 'Transaction Type', 'Debit', 'Credit', 'Balance', 'Credited By'],
    lebar:[7, 20, 22, 28, 18, 18, 18, 22], uang:[4, 5, 6], baris }]);
}
$('#cl-tgl').value = stHariWIB(1);
const clSet = t => { if(t > stHariWIB(0)) t = stHariWIB(0); $('#cl-tgl').value = t; clHitung(); };
$('#cl-prev').addEventListener('click', () => clSet(stGeser($('#cl-tgl').value || stHariWIB(1), -1)));
$('#cl-next').addEventListener('click', () => clSet(stGeser($('#cl-tgl').value || stHariWIB(1), 1)));
$('#cl-yday').addEventListener('click', () => clSet(stHariWIB(1)));
$('#cl-tgl').addEventListener('change', () => clSet($('#cl-tgl').value));
$('#cl-go').addEventListener('click', () => clHitung());
$('#cl-hasil').addEventListener('click', e => {
  if(!clHasil || !clHasil.rows.length) return;
  if(e.target.closest('#cl-copy')){ const v = clRp(clHasil.rows[0].bal); salin(v); toast('Saldo akhir ' + clHasil.z + ' disalin: ' + v); }
  if(e.target.closest('#cl-xlsx')) xlsxUnduh(clXlsx(clHasil), 'coin-log_' + location.host.split('.')[0] + '_' + clHasil.tgl + '.xlsx');
});

// ==========================================================
// 📒 CEK BUKU (v2.57.0)
// Buku = Google Sheet per web (link disimpan per domain). 1x download .xlsx utuh (semua tab, ±2 dtk, pakai login Google di
// Chrome ini) lalu dibaca sendiri -> cepat & nggak kena limit Google (429). BO Transaction Summary + Credit Logs ditarik barengan.
// Kolom yang dihitung = PERSIS rumus coin buku (COIN HISTORY!A3 = E1 + A1 − SUM(kolom bank/e-wallet/PG semua tab)).
//   Deposit  : angka + per kolom (BCA, MANDIRI, QRIS HOKI, NETZPAY, ABCFASTPAY, OVO, DANA, …) vs BO Total Deposit fund method itu
//              (baris tanpa USER ID nggak dihitung, cuma info). Bank manual yang nggak pas -> dicek ID + nominal (Transaction New Record).
//   Withdraw : angka − semua kolom vs BO Total Withdraw + Total Adj Withdraw
//   Promotion: baris ALL PROMOTION + ALL BONUS (mis. BONUS NETZPAY) (kolom UP / CUT CREDIT) vs BO Total Promotion − Total Cancel Promotion
//   Rebate   : baris REBATE (kolom UP / CUT CREDIT) vs BO Total Commission Rebate
//   Coin     : BO Credit Logs yang ada ID selain DEPOSIT / QRISHOKI WD / PROMOTION / CASHREBATE (REACH TO, ADJUSTMENT, WITHDRAW
//              manual, …) vs isian UP / CUT CREDIT buku (selain promo / rebate). Yang nggak ketemu = calon selisih coin.
// ==========================================================
const BK_KEY = 'wdm_buku_link';
const BK_BLN = {jan:1,feb:2,mar:3,apr:4,mei:5,may:5,jun:6,jul:7,agu:8,agt:8,aug:8,sep:9,okt:10,oct:10,nov:11,des:12,dec:12};
const BK_ALIAS = {'QRIS HOKI':'QRISHOKI','QHOKI':'QRISHOKI','QRIS ANDA':'QRISANDA','ANDAPAY':'QRISANDA','ABCFASTPAY':'ABCFASTPY','ABC':'ABCFASTPY','OASIS':'OASISPAY','QRIS MVP':'NETZPAY','TSEL':'TELKOMSEL','CIMB':'CIMB NIAGA'};
// v2.57.1: credit log yang udah ketutup buku / Transaction Summary:
//   DEPOSIT & QRISHOKI WD = kolom bank / PG · PROMOTION & REACH TO = BONUS (ALL PROMOTION) · CASHREBATE = REBATE
//   ADJUSTMENT DEPOSIT / WITHDRAW manual = Manual Adjustment (Adj Deposit / Adj Withdraw)
// Yang tipenya DI LUAR daftar ini (dan ada ID) = calon selisih coin.
const BK_CL_BIASA = /^(deposit|admin deposit|turnover reached|qrishoki withdraw confirmed|promotion|reach to|cashrebate|refcomm|adjustment deposit|adjustment withdraw(al)?|withdraw)$/i;
// v2.64.5: Credit Log adjustment manual (Adj Deposit / Adj Withdraw / WITHDRAW manual) dipasangin ke UP / CUT CREDIT buku
// (ID + nominal, lalu nominal aja). Yang nggak ada pasangannya -> muncul di tabel selisih (sebelumnya Adj Withdraw yang nggak
// dicatat di buku nggak pernah ketulis, cuma kelihatan di total).
const BK_CL_ADJ = /^(adjustment deposit|adjustment withdraw(al)?|withdraw)$/i;
// v2.71.0 (konsep web MEGA GROUP SELISIH v1.3.3): adjNR = Transaction New Record "ALL Adjustment" (ada username).
// Manual Adjustment debit (tarik dari member) nggak pernah muncul di Credit Log -> UP / CUT buku dicocokkan ke sini dulu: UP (+) = debit, CUT (−) = credit.
function bkPasangAdj(upcut, cl, adjNR){
  const sisa = upcut.slice(), boSaja = [], low = v => String(v == null ? '' : v).trim().toLowerCase(), tidNR = new Set();
  let cocok = 0;
  const nrPakai = new Set();
  for(const a of (adjNR || [])){
    const amt = a.debit || a.credit, arah = a.debit ? 1 : -1;
    const i = sisa.findIndex(y => Math.abs(y.amt) === amt && Math.sign(y.amt) === arah && low(y.user) && low(y.user) === low(a.user));
    if(i >= 0){ sisa.splice(i, 1); cocok++; nrPakai.add(a); if(a.tid) tidNR.add(a.tid); }
  }
  // v2.72.2: 1 baris buku = gabungan beberapa Manual Adjustment 1 user (mis. hamilili tarik 121.500 − kembalikan 2.500 = UP 119.000)
  for(const y of sisa.slice()){
    if(!low(y.user)) continue;
    const L = (adjNR || []).filter(a => low(a.user) === low(y.user) && !(a.tid && tidNR.has(a.tid))).map(a => ({a, nilai:(a.debit || 0) - (a.credit || 0)}));
    if(L.length < 2) continue;
    const pas = bkSubset(L, y.amt);
    if(!pas || !pas.length) continue;
    sisa.splice(sisa.indexOf(y), 1); cocok++; pas.forEach(k => { nrPakai.add(k.a); if(k.a.tid) tidNR.add(k.a.tid); });
  }
  const userTid = {}; (adjNR || []).forEach(a => { if(a.tid) userTid[a.tid] = a.user; });
  for(const x of cl.filter(y => BK_CL_ADJ.test(y.tipe) && !tidNR.has(y.tid))){
    if(!x.user && userTid[x.tid]) x.user = userTid[x.tid];   // Credit Log nggak ada username -> ambil dari Transaction New Record
    // UP (+) = saldo agent tambah = Credit Log Credit · CUT (−) = saldo agent kurang = Credit Log Debit
    const arahOk = y => !x.arah || Math.sign(y.amt) === (/^credit$/i.test(x.arah) ? 1 : -1);
    let i = sisa.findIndex(y => Math.abs(y.amt) === x.amt && arahOk(y) && low(y.user) && (low(y.user) === low(x.tid) || low(y.user) === low(x.user)));
    if(i < 0 && !/^withdraw$/i.test(x.tipe)) i = sisa.findIndex(y => Math.abs(y.amt) === x.amt && arahOk(y));
    if(i >= 0){ sisa.splice(i, 1); cocok++; tidNR.add(x.tid); } else if(!/^withdraw$/i.test(x.tipe)) boSaja.push(x);   // WD biasa dicek di kartu Withdraw
  }
  // v2.78.0: tiap Manual Adjustment BO (Transaction New Record) yang nggak ada pasangannya di buku -> ditulis per ID,
  // plus dicek: ada di Coin Log (Credit Log) nggak, ada UP / CUT buku user itu (nominal lain) nggak.
  const tidBoSaja = new Set(boSaja.map(x => x.tid));
  const nrSaja = (adjNR || []).filter(a => !nrPakai.has(a) && !(a.tid && (tidNR.has(a.tid) || tidBoSaja.has(a.tid)))).map(a => {
    const log = a.tid ? cl.find(y => y.tid === a.tid) : null, bk = sisa.filter(y => low(y.user) && low(y.user) === low(a.user));
    return {user:a.user, tid:a.tid, amt:a.debit || a.credit, arah:a.debit ? 'Debit (tarik dari member)' : 'Credit (tambah ke member)', conf:a.conf || '', notes:a.notes || '',
      log: log ? 'Coin Log ✓ (' + log.tipe + ' · ' + log.t + ')' : 'Coin Log ✗',
      buku: bk.length ? 'buku ada UP / CUT ' + a.user + ': ' + bk.map(y => (y.amt < 0 ? '−' : '+') + formatRibuan(Math.abs(y.amt)) + ' (' + y.tab + ' baris ' + y.row + ')').join(', ') + ' — nominal beda' : 'UP / CUT buku ✗'};
  });
  return {bukuSaja:sisa, boSaja, nrSaja, cocok};
}
let bkHasil = null, bkRun = 0, bkFile = null;   // bkFile = {nama, wb, t} dari 📂 Buka file buku
const BK_TOL = 5;   // toleransi pembulatan coin (rebate BO pakai sen, buku dibulatkan)
const bkLinkBaca = () => { try{ return (GM_getValue(BK_KEY, {}) || {})[location.host] || ''; }catch(e){ return ''; } };
const bkLinkSimpan = v => { try{ const m = GM_getValue(BK_KEY, {}) || {}; if(v) m[location.host] = v; else delete m[location.host]; GM_setValue(BK_KEY, m); }catch(e){} };
const bkSheetId = link => (String(link).match(/\/spreadsheets\/d\/([A-Za-z0-9_-]{20,})/) || [])[1] || '';
function bkUnduh(url){
  return new Promise((res, rej) => {
    if(typeof GM_xmlhttpRequest !== 'function') return rej(new Error('GM_xmlhttpRequest nggak ada — install ulang script'));
    GM_xmlhttpRequest({ method:'GET', url, timeout:60000, anonymous:false, responseType:'arraybuffer',
      onload: r => {
        if(/accounts\.google\.com|ServiceLogin/i.test(r.finalUrl || '')) return rej(new Error('belum login Google di Chrome ini'));
        if(r.status === 429) return rej(new Error('Google lagi nolak (terlalu banyak permintaan) — tunggu 1 menit lalu coba lagi'));
        if(r.status === 401 || r.status === 403 || r.status === 404) return rej(new Error('akun Google di Chrome ini nggak punya akses ke buku (HTTP ' + r.status + ')'));
        if(r.status < 200 || r.status >= 300) return rej(new Error('Google Sheet HTTP ' + r.status));
        res(r.response);
      },
      onerror: () => rej(new Error('Google Sheet nggak bisa dihubungi — install ulang script (izin docs.google.com) / izinkan di pop-up Tampermonkey')),
      ontimeout: () => rej(new Error('Google Sheet timeout')) });
  });
}
// ---- baca .xlsx (zip) tanpa library: DecompressionStream('deflate-raw') ----
async function bkUnzip(buf, mau){
  const u8 = new Uint8Array(buf), dv = new DataView(buf), out = {}, dec = new TextDecoder();
  let e = u8.length - 22; while(e >= 0 && dv.getUint32(e, true) !== 0x06054b50) e--;
  if(e < 0) throw new Error('buku nggak kebaca (bukan xlsx — akun Google nggak punya akses?)');
  let p = dv.getUint32(e + 16, true); const n = dv.getUint16(e + 10, true);
  for(let i = 0; i < n; i++){
    const met = dv.getUint16(p + 10, true), cs = dv.getUint32(p + 20, true), nl = dv.getUint16(p + 28, true), xl = dv.getUint16(p + 30, true), cl = dv.getUint16(p + 32, true), lo = dv.getUint32(p + 42, true);
    const nama = dec.decode(u8.subarray(p + 46, p + 46 + nl)); p += 46 + nl + xl + cl;
    if(!mau(nama)) continue;
    const a = lo + 30 + dv.getUint16(lo + 26, true) + dv.getUint16(lo + 28, true), data = u8.subarray(a, a + cs);
    out[nama] = met === 0 ? dec.decode(data) : await new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).text();
  }
  return out;
}
const bkXml = s => String(s).replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&quot;/g,'"').replace(/&apos;/g,"'").replace(/&#(\d+);/g,(m,c)=>String.fromCharCode(+c)).replace(/&amp;/g,'&');
const bkKol = ref => { let n = 0; for(const ch of String(ref).replace(/[\d$]+/g,'')) n = n * 26 + ch.charCodeAt(0) - 64; return n - 1; };
// semua tab: {tabs:{NAMA: rows[][]}, rumus:{NAMA:{A3:'…'}}} · angka tetap angka (tanggal = serial Excel)
async function bkWorkbook(buf){
  const f = await bkUnzip(buf, nm => /^xl\/(workbook\.xml|_rels\/workbook\.xml\.rels|sharedStrings\.xml|worksheets\/[^/]+\.xml|worksheets\/_rels\/[^/]+\.rels|comments[^/]*\.xml)$/.test(nm));
  const ss = [...(f['xl/sharedStrings.xml'] || '').matchAll(/<si>([\s\S]*?)<\/si>/g)].map(m => bkXml([...m[1].matchAll(/<t[^>]*>([\s\S]*?)<\/t>/g)].map(x => x[1]).join('')));
  const rel = {};
  for(const m of (f['xl/_rels/workbook.xml.rels'] || '').matchAll(/<Relationship\b[^>]*>/g)){
    const id = (m[0].match(/Id="([^"]+)"/)||[])[1], tg = (m[0].match(/Target="([^"]+)"/)||[])[1];
    if(id && tg) rel[id] = 'xl/' + tg.replace(/^\/?xl\//,'').replace(/^\//,'');
  }
  const tabs = {}, rumus = {}, note = {};
  for(const m of (f['xl/workbook.xml'] || '').matchAll(/<sheet\b[^>]*>/g)){
    const nama = bkXml((m[0].match(/name="([^"]*)"/)||[])[1]||'').trim().toUpperCase(), path = rel[(m[0].match(/r:id="([^"]+)"/)||[])[1]], xml = f[path];
    if(!xml || /^(LOGIN|AKUN|NOMOR)/.test(nama)) continue;                       // tab login / akun nggak dibaca
    // v2.63.1: note / comment sel (mis. catatan top up di COIN HISTORY!E1)
    const srel = f[String(path).replace(/([^/]+)$/, '_rels/$1.rels')] || '';
    for(const cm of srel.matchAll(/Target="([^"]*comments[^"]*)"/g)){
      const cx = f['xl/' + cm[1].replace(/^(\.\.\/|\/?xl\/)/, '')] || '';
      for(const c of cx.matchAll(/<comment\b[^>]*ref="([A-Z]+\d+)"[^>]*>([\s\S]*?)<\/comment>/g))
        (note[nama] || (note[nama] = {}))[c[1]] = bkXml([...c[2].matchAll(/<t[^>]*>([\s\S]*?)<\/t>/g)].map(x => x[1]).join(''));
    }
    const rows = [], fr = {};
    for(const rm of xml.matchAll(/<row\b[^>]*?r="(\d+)"[^>]*?(?:\/>|>([\s\S]*?)<\/row>)/g)){
      const r = []; rows[+rm[1]-1] = r; if(!rm[2]) continue;
      for(const cm of rm[2].matchAll(/<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)){
        const at = cm[1], ref = (at.match(/r="([A-Z]+\d+)"/)||[])[1]; if(!ref || !cm[2]) continue;
        const t = (at.match(/t="([^"]+)"/)||[])[1] || 'n', v = (cm[2].match(/<v>([\s\S]*?)<\/v>/)||[])[1], fx = (cm[2].match(/<f[^>]*>([\s\S]*?)<\/f>/)||[])[1];
        if(fx && +rm[1] <= 5) fr[ref] = bkXml(fx);
        let val = '';
        if(t === 's') val = ss[+v] || '';
        else if(t === 'inlineStr') val = bkXml([...cm[2].matchAll(/<t[^>]*>([\s\S]*?)<\/t>/g)].map(x => x[1]).join(''));
        else if(t === 'str' || t === 'e') val = bkXml(v || '');
        else if(t === 'b') val = v === '1' ? 'TRUE' : 'FALSE';
        else val = v == null ? '' : +v;
        r[bkKol(ref)] = val;
      }
    }
    for(let i = 0; i < rows.length; i++){ rows[i] = rows[i] || []; for(let k = 0; k < rows[i].length; k++) if(rows[i][k] === undefined) rows[i][k] = ''; }
    tabs[nama] = rows; rumus[nama] = fr;
  }
  return {tabs, rumus, note};
}
// ===
// ---- v2.58.0 AKUN ROBOT (Service Account Google) — buat profile Chrome yang nggak login Google ----
// Kunci .json disimpan di browser PC ini (GM, bukan per web). Buku di-share ke email robot (Viewer).
// Baca lewat Sheets API (readonly), semua tab kecuali yang di-lock (LOGIN / AKUN / NOMOR nggak pernah dibaca).
const BK_SA_KEY = 'wdm_buku_sa';
let bkSaToken = null;
const bkSaBaca = () => { try{ const j = GM_getValue(BK_SA_KEY, null); return j && j.client_email && j.private_key ? j : null; }catch(e){ return null; } };
const bkB64u = b => btoa(typeof b === 'string' ? unescape(encodeURIComponent(b)) : String.fromCharCode(...new Uint8Array(b))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
function bkGm(opt){
  return new Promise((res, rej) => GM_xmlhttpRequest(Object.assign({timeout:40000, anonymous:true,
    onload: r => { let j = null; try{ j = JSON.parse(r.responseText); }catch(e){}
      if(r.status < 200 || r.status >= 300) return rej(new Error((j && j.error && (j.error.message || j.error_description || j.error)) || ('HTTP ' + r.status)));
      res(j); },
    onerror: () => rej(new Error('Google API nggak bisa dihubungi — install ulang script (izin googleapis.com) / izinkan di pop-up Tampermonkey')),
    ontimeout: () => rej(new Error('Google API timeout'))}, opt)));
}
async function bkSaAkses(sa){
  if(bkSaToken && bkSaToken.email === sa.client_email && bkSaToken.exp > Date.now() + 60e3) return bkSaToken.t;
  const pem = sa.private_key.replace(/-----[^-]+-----/g, '').replace(/\s+/g, '');
  const der = Uint8Array.from(atob(pem), c => c.charCodeAt(0));
  const key = await crypto.subtle.importKey('pkcs8', der.buffer, {name:'RSASSA-PKCS1-v1_5', hash:'SHA-256'}, false, ['sign']);
  const now = Math.floor(Date.now() / 1000), aud = sa.token_uri || 'https://oauth2.googleapis.com/token';
  const isi = bkB64u(JSON.stringify({alg:'RS256', typ:'JWT'})) + '.' + bkB64u(JSON.stringify({iss:sa.client_email, scope:'https://www.googleapis.com/auth/spreadsheets.readonly', aud, iat:now, exp:now + 3600}));
  const jwt = isi + '.' + bkB64u(await crypto.subtle.sign('RSASSA-PKCS1-v1_5', key, new TextEncoder().encode(isi)));
  const j = await bkGm({method:'POST', url:aud, headers:{'Content-Type':'application/x-www-form-urlencoded'},
    data:new URLSearchParams({grant_type:'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion:jwt}).toString()});
  if(!j || !j.access_token) throw new Error('akun robot ditolak Google (kunci salah / dihapus?)');
  bkSaToken = {t:j.access_token, exp:Date.now() + (j.expires_in || 3600) * 1000, email:sa.client_email};
  return bkSaToken.t;
}
// hasil sama kayak bkWorkbook: {tabs:{NAMA: rows[][]}, rumus:{'COIN HISTORY':{A1, A3}}}
async function bkWorkbookSA(sid, sa){
  const tok = await bkSaAkses(sa), H = {Authorization:'Bearer ' + tok}, api = 'https://sheets.googleapis.com/v4/spreadsheets/' + sid;
  const q = n => "'" + n.replace(/'/g, "''") + "'";
  let meta;
  try{ meta = await bkGm({method:'GET', url:api + '?fields=' + encodeURIComponent('sheets(properties.title,protectedRanges.range)'), headers:H}); }
  catch(e){ throw new Error(/not have permission|permission|404|not found/i.test(e.message) ? 'buku belum di-share ke ' + sa.client_email + ' (Bagikan → Viewer)' : e.message); }
  const judul = (meta.sheets || []).map(x => x.properties.title), cari = n => judul.find(t => t.trim().toUpperCase() === n);
  const coin = cari('COIN HISTORY'); if(!coin) throw new Error('tab COIN HISTORY nggak ada di buku');
  const fx = await bkGm({method:'GET', url:api + '/values/' + encodeURIComponent(q(coin) + '!A1:A3') + '?valueRenderOption=FORMULA', headers:H});
  const kolA = (fx.values || []).map(r => String(r[0] || '').replace(/^=/, ''));
  const rumus = {'COIN HISTORY':{A1:kolA[0] || '', A3:kolA[2] || ''}}, note = {'COIN HISTORY':{}};
  try{   // v2.63.1: note sel baris 1 COIN HISTORY (catatan top up di E1)
    const nt = await bkGm({method:'GET', headers:H, url:api + '?ranges=' + encodeURIComponent(q(coin) + '!A1:Z1') + '&fields=' + encodeURIComponent('sheets.data.rowData.values.note')});
    (((((nt.sheets || [])[0] || {}).data || [])[0] || {}).rowData || []).forEach((rw, i) => (rw.values || []).forEach((v, c) => {
      if(v && v.note){ let col = '', n = c + 1; while(n){ col = String.fromCharCode(65 + (n - 1) % 26) + col; n = Math.floor((n - 1) / 26); } note['COIN HISTORY'][col + (i + 1)] = v.note; }
    }));
  }catch(e){}
  // v2.66.0: SEMUA tab, kecuali yang di-lock satu sheet penuh (COIN HISTORY tetap dibaca) & LOGIN / AKUN / NOMOR
  const lock = (meta.sheets || []).filter(x => (x.protectedRanges || []).some(p => p.range && ['startRowIndex','endRowIndex','startColumnIndex','endColumnIndex'].every(k => p.range[k] == null)))
    .map(x => x.properties.title.trim().toUpperCase()).filter(n => n !== 'COIN HISTORY');
  const tab = judul.filter(t => { const n = t.trim().toUpperCase(); return n === 'COIN HISTORY' || (!lock.includes(n) && !/^(LOGIN|AKUN|NOMOR)/.test(n)); });
  const v = await bkGm({method:'GET', headers:H, url:api + '/values:batchGet?valueRenderOption=UNFORMATTED_VALUE&dateTimeRenderOption=SERIAL_NUMBER&' + tab.map(n => 'ranges=' + encodeURIComponent(q(n))).join('&')});
  const tabs = {};
  (v.valueRanges || []).forEach((x, i) => { tabs[tab[i].trim().toUpperCase()] = (x.values || []).map(r => r.map(c => c == null ? '' : c)); });
  return {tabs, rumus, note, lock};
}
// rumus "G5:Q1052,WITHDRAW!G5:T1052,'SL WD BOT BCA'!G5:V1052" -> [{tab, c1, c2, r1, r2}]
function bkRange(fx, tabSendiri){
  const out = [];
  for(const m of String(fx||'').matchAll(/(?:(?:'([^']+)'|([A-Za-z][\w ]*?))!)?\$?([A-Z]+)\$?(\d+):\$?([A-Z]+)\$?(\d+)/g)){
    const pre = m[0].includes('!') ? (m[1] || m[2] || '').trim().toUpperCase() : tabSendiri;
    out.push({tab:pre, c1:bkKol(m[3]), c2:bkKol(m[5]), r1:+m[4]-1, r2:+m[6]-1});
  }
  return out;
}
// tanggal buku: serial Excel / "2-Des-2026" / "02/12/2026" / "2026-12-02" -> "2026-12-02"
function bkTgl(s){
  if(typeof s === 'number') return s > 30000 && s < 80000 ? new Date(Date.UTC(1899,11,30) + Math.floor(s) * 864e5).toISOString().slice(0,10) : '';
  s = String(s||'').trim(); let m;
  if((m = s.match(/^(\d{1,2})[-\s\/]([A-Za-z]{3,})[-\s\/](\d{4})$/))){ const b = BK_BLN[m[2].slice(0,3).toLowerCase()]; return b ? m[3] + '-' + String(b).padStart(2,'0') + '-' + m[1].padStart(2,'0') : ''; }
  if((m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/))) return m[3] + '-' + m[2].padStart(2,'0') + '-' + m[1].padStart(2,'0');
  if((m = s.match(/^(\d{4})-(\d{2})-(\d{2})/))) return m[0];
  return '';
}
function bkAngka(s){
  if(typeof s === 'number') return isFinite(s) ? s : 0;
  s = String(s||'').trim(); if(!s) return 0;
  const neg = /^\(.*\)$/.test(s) || /^-/.test(s);
  s = s.replace(/[^\d,.]/g, '');
  if(/,\d{1,2}$/.test(s)) s = s.replace(/\./g, '').replace(',', '.'); else s = s.replace(/[.,]/g, '');
  const n = parseFloat(s) || 0; return neg ? -n : n;
}
const bkUp = s => String(s == null ? '' : s).trim().toUpperCase().replace(/\s+/g, ' ');
// nama kolom buku / fund method BO -> kunci (BCA, QRISHOKI, NETZPAY, OVO, …)
function bkKunci(s){
  let k = bkUp(s).replace(/[^A-Z0-9 \-]/g, '').replace(/^(BANK|E-?WALLET|PULSA|BCA BOT WD|BOT WD)\s+/, '').replace(/\s+\d+$/, '').trim();
  return BK_ALIAS[k] || k;
}
// v2.77.0: BO UG -> "Payment Gateway / NETZPAY", "Promo / …" (GIGA: "Bank / BCA", "E-wallet / DANA")
const bkKunciBO = label => { const p = label.split(' / ').map(x => x.trim()); return bkKunci(/^(bank|e-?wallet|pulsa|crypto.*|payment gateway|promo)$/i.test(p[0]) ? (p[1] || p[0]) : p[0]); };
// v2.77.0: label Transaction Summary -> option fund method Transaction New Record.
//   GIGA: value = label ("Bank / BCA") · UG: value kode (bank1268 / ewallet286 / pg_50), teksnya "BCA" / "OVO E-Wallet" / "ALL NETZPAY"
function bkOpsiFm(opts, label){
  const sama = opts.find(x => bkUp(x.value) === bkUp(label)); if(sama) return sama;
  const k = bkKunciBO(label), pg = /^payment gateway\s*\//i.test(label);
  const kOpt = o => bkKunci(bkUp(o.text).replace(/^ALL\s+/, '').replace(/\s+(E-?WALLET|PULSA)$/, ''));
  const cocok = opts.filter(o => !/^all$/i.test(o.value) && !/^\d+$/.test(o.value) && kOpt(o) === k);
  return cocok.find(o => pg === /^pg_/i.test(o.value)) || cocok[0];
}
const bkSama = (a, b) => { a = a.replace(/[\s-]/g,''); b = b.replace(/[\s-]/g,''); return a === b || (a.length >= 3 && b.startsWith(a)) || (b.length >= 3 && a.startsWith(b)); };
// v2.66.0: tab transaksi = COIN HISTORY + tab yang baris 4-nya ada DATE & USER ID, nggak di-lock, bukan LOGIN / AKUN / NOMOR
function bkTabTrx(wb){
  const kunci = wb.lock || [];
  return Object.keys(wb.tabs).filter(n => n === 'COIN HISTORY' || (!kunci.includes(n) && !/^(LOGIN|AKUN|NOMOR)/.test(n) &&
    (h => h.includes('DATE') && h.includes('USER ID'))((wb.tabs[n][3] || []).map(bkUp))));
}
// kolom bank terakhir tab yang nggak ada di rumus A3: dari G ke kanan sampai sebelum judul teks (NAME / BANK NAME / …) di baris 4
function bkKolAkhir(rows){
  const h = (rows || [])[3] || []; let c = 6;
  while(c + 1 < h.length && !(typeof h[c + 1] === 'string' && h[c + 1].trim() && isNaN(+h[c + 1].replace(/[.,]/g, '')))) c++;
  return c;
}
// baca buku tanggal tgl -> {kol:{KUNCI:{dep, wd, buku:[], luar:[], akun, tab}}, upcut:[], promo, rebate, info}
function bkBaca(wb, tgl){
  const T = wb.tabs, coin = T['COIN HISTORY'];
  if(!coin) throw new Error('tab COIN HISTORY nggak ada di buku');
  const rA3 = (wb.rumus['COIN HISTORY'] || {}).A3 || '', rA1 = (wb.rumus['COIN HISTORY'] || {}).A1 || '';
  // v2.66.0: baca SEMUA tab transaksi (kecuali yang di-lock / LOGIN / AKUN / NOMOR) & SEMUA baris.
  // Rumus A3 cuma dipakai buat kolom bank; batas baris rumus (mis. 1334) diabaikan (KPS WD BOT BCA sehari bisa 5 rb+ baris).
  const semua = bkTabTrx(wb);
  const rg = bkRange((rA3.split('-').slice(1).join('-')) || '', 'COIN HISTORY').filter(x => x.c1 > 0 && semua.includes(x.tab)).map(x => Object.assign(x, {r2:1e9}));
  semua.filter(n => !rg.some(x => x.tab === n)).forEach(n => rg.push({tab:n, c1:6, c2:bkKolAkhir(T[n]), r1:4, r2:1e9}));
  const rgA = semua.map(n => ({tab:n, c1:0, c2:0, r1:(rg.find(x => x.tab === n) || {r1:4}).r1, r2:1e9}));
  const kol = {}, upcut = [], info = {rumusA3:rA3, tab:[...new Set(rg.map(x => x.tab))]}, tot = {A:0, bank:0}, cum = {hari:{}}, batas = stGeser(tgl, -16);
  // v2.57.4: coin per tanggal buku (16 hari ke belakang s/d kemarin) -> kumulatif, adjustment / refund yang nyebrang hari jadi impas
  // v2.63.0: cum.semua = SEMUA tanggal di buku (tanpa batas) -> coin buku per tanggal (rumus A3 dipotong s/d tanggal itu)
  cum.semua = {}; const sesudah = [];   // v2.78.6: baris tanggal > tgl (ikut di A3 buku, nggak dihitung coin s/d tgl)
  const kumul = (dt, k, v) => {
    if(!dt) return; const s = cum.semua[dt] || (cum.semua[dt] = {A:0, bank:0}); s[k] += v;
    if(dt < batas || dt > stHariWIB(0)) return; const h = cum.hari[dt] || (cum.hari[dt] = {A:0, bank:0}); h[k] += v;
  };
  let promo = null, rebate = null, reff = null;
  for(const g of rg){
    const rows = T[g.tab]; if(!rows) continue;
    const hi = Math.max(0, g.r1 - 1), H = (rows[hi] || []).map(bkUp);
    const ci = n => H.findIndex(c => c === n);
    const cD = ci('DATE') >= 0 ? ci('DATE') : 1, cU = ci('USER ID') >= 0 ? ci('USER ID') : 4, cT = ci('TIME'), cC = ci('CS');
    const cNama = H.findIndex((c, i) => i > g.c2 && /^(NAME|PHONE NUMBER|BANK NAME|TRANSACTION ID)$/.test(c));
    // label kolom: baris judul bank (2 baris di atas judul) — sel gabungan diisi dari kiri; "RATE" pakai baris akun
    const r2 = rows[hi - 2] || [], r3 = rows[hi - 1] || [];
    let lbl = '';
    const label = [];
    for(let c = g.c1; c <= g.c2; c++){
      const a = bkUp(r2[c]); if(a) lbl = a;
      let L = lbl; if(!L || /^RATE$/.test(L)) L = bkUp(r3[c]) || L;
      label[c] = {kunci:bkKunci(L), akun:String(r3[c]||'').trim()};
    }
    for(let i = g.r1; i <= Math.min(g.r2, rows.length - 1); i++){
      const r = rows[i]; if(!r) continue;
      const dt = bkTgl(r[cD]); if(!dt) continue;
      if(dt !== tgl){ for(let c = g.c1; c <= g.c2; c++){ const v = Math.round(bkAngka(r[c])); if(v){ kumul(dt, 'bank', v); if(dt > tgl) sesudah.push({tab:g.tab, row:i+1, dt, user:String(r[cU] == null ? '' : r[cU]).trim(), coin:-v}); } } continue; }
      const user = String(r[cU] == null ? '' : r[cU]).trim();
      const nama = cNama >= 0 ? String(r[cNama]||'').trim() : String(r.filter(v => String(v).trim()).slice(-1)[0] || '').trim();
      const jam = cT >= 0 ? (typeof r[cT] === 'number' ? new Date(Math.round((r[cT] % 1) * 864e5)).toISOString().slice(11,19) : String(r[cT]||'').trim()) : '';
      const base = {tab:g.tab, row:i+1, user, jam, cs:cC >= 0 ? String(r[cC]||'').trim() : '', nama, kiri:Math.round(bkAngka(r[0]))};   // kiri = UP / CUT di baris yang sama
      // v3.2.1: kiri kanan impas (UP / CUT kiri = total kolom bank kanan, mis. kiri +10.000 & kanan +10.000) = coin 0
      //   -> kanan plus nggak dihitung deposit bank (walau ada USER ID), cuma info. WD (kanan minus) tetap lewat cek kiri kanan WD.
      const kanan = rg.filter(x => x.tab === g.tab).reduce((t, x) => { for(let c = x.c1; c <= x.c2; c++) t += Math.round(bkAngka(r[c])); return t; }, 0);
      const impas = !!base.kiri && base.kiri === kanan;
      for(let c = g.c1; c <= g.c2; c++){
        const v = Math.round(bkAngka(r[c])); if(!v) continue;
        tot.bank += v; kumul(tgl, 'bank', v);   // (kolom A tanggal ini dicatat di loop UP / CUT)
        const L = label[c], x = kol[L.kunci] || (kol[L.kunci] = {kunci:L.kunci, dep:0, wd:0, buku:[], wdRows:[], luar:[], akun:new Set(), tab:new Set()});
        x.tab.add(g.tab); if(L.akun) x.akun.add(L.akun);
        const it = Object.assign({amt:Math.abs(v), akun:L.akun}, base);
        if(v < 0){ x.wd += -v; x.wdRows.push(it); continue; }
        if(impas){ it.impas = true; x.luar.push(it); continue; }
        if(user){ x.dep += v; x.buku.push(it); } else x.luar.push(it);
      }
    }
  }
  // kolom UP / CUT CREDIT (A) semua tab transaksi
  for(const g of rgA){
    const rows = T[g.tab]; if(!rows) continue;
    const H = (rows[Math.max(0, g.r1 - 1)] || []).map(bkUp), cD = H.indexOf('DATE') >= 0 ? H.indexOf('DATE') : 1, cU = H.indexOf('USER ID') >= 0 ? H.indexOf('USER ID') : 4;
    for(let i = g.r1; i <= Math.min(g.r2, rows.length - 1); i++){
      const r = rows[i]; if(!r) continue;
      const dt = bkTgl(r[cD]), v = Math.round(bkAngka(r[0])); if(!dt || !v) continue;
      kumul(dt, 'A', v); if(dt > tgl) sesudah.push({tab:g.tab, row:i+1, dt, user:String(r[cU] == null ? '' : r[cU]).trim(), coin:v, A:true});
      if(dt !== tgl) continue;
      tot.A += v;
      // UP / CUT yang langsung dipotong kolom bank di baris yang sama (mis. ESPAY DEBIT 10.000) = efek coin 0 -> bukan credit log
      const kolBank = rg.filter(x => x.tab === g.tab).reduce((s, x) => { for(let c = x.c1; c <= x.c2; c++) s += Math.round(bkAngka(r[c])); return s; }, 0);
      if(v === kolBank) continue;
      const teks = r.map(bkUp).join(' | '), user = String(r[cU]||'').trim();
      const it = {tab:g.tab, row:i+1, amt:v, user, teks:r.filter(x => String(x).trim()).slice(1).map(x => String(x)).filter(x => !/^\d+(\.\d+)?$/.test(x)).join(' · ').slice(0, 120)};
      // v2.71.0 (web v1.3.1): BONUS REFFERAL = Reff Comm BO; BONUS yang di-UP (+, ditarik balik: rek nggak valid / pelanggaran) = Adjustment (masuk UP / CUT)
      const tambah = (o, y) => ({amt:(o ? o.amt : 0) + v, rows:[...(o ? o.rows : []), y]});
      if(/REBATE/.test(teks)) rebate = tambah(rebate, it);
      else if(/REF+E?RR?AL|REFF\b|REFCOMM/.test(teks)) reff = tambah(reff, it);
      else if(/PROMOTION|PROMO\b/.test(teks) || (/BONUS/.test(teks) && v < 0)) promo = tambah(promo, it);
      else upcut.push(it);
    }
  }
  Object.values(kol).forEach(x => { x.akun = [...x.akun].join(' / '); x.tab = [...x.tab].join(', '); });
  return {kol, upcut, promo, rebate, reff, info, tot, cum, sesudah, coin:bkCoinBuku(coin, rA3, cum.semua, tgl, (wb.note || {})['COIN HISTORY'] || {})};
}
// v2.63.0 COIN BUKU per tanggal = rumus COIN HISTORY!A3 (E1 + A1 − SUM(kolom bank)) tapi cuma baris s/d tanggal itu.
// Sel di depan tanda '-' pertama selain A1 (biasanya E1 = coin awal periode) = coin awal. Nggak kebaca -> pakai E1.
// v2.63.1: note di sel coin awal (E1) = catatan TOP UP yang udah dijumlahin ke E1, mis. "01/12 - 200JT / JUL".
// Coin awal per tanggal = E1 − top up yang tanggalnya SESUDAH tanggal itu (top up tanggal itu ikut, Coin Log juga naik di tanggal itu).
function bkTopUp(teks, tgl){
  const out = [], th = +tgl.slice(0, 4), bl = +tgl.slice(5, 7);
  // v2.78.4: "04/12 - (-500JT)/ANT" dulu kebaca 04/1 Rp 2 -> bulan nggak boleh kepotong, top up minus dalam kurung dibaca minus
  for(const m0 of String(teks || '').matchAll(/(\d{1,2})\s*[\/.]\s*(\d{1,2})(?!\d)(?:[\/.](\d{2,4}))?\s*[-–:=]?\s*\(?\s*([-−])?\s*(?:rp\.?\s*)?(\d[\d.,]*)\s*(jt|juta|m|miliar|rb|ribu|k)?\b\)?([^\n]*)/gi)){
    const neg = m0[4] ? -1 : 1, m = [m0[0], m0[1], m0[2], m0[3], m0[5], m0[6], m0[7]];
    const b = +m[2]; if(b < 1 || b > 12 || +m[1] < 1 || +m[1] > 31) continue;
    let y = m[3] ? +m[3] : th; if(y < 100) y += 2000; if(!m[3] && b - bl > 6) y--; if(!m[3] && bl - b > 6) y++;
    const u = (m[5] || '').toLowerCase(), x = u ? parseFloat(m[4].replace(',', '.')) : bkAngka(m[4]);
    const amt = Math.round(x * (/^(jt|juta)$/.test(u) ? 1e6 : /^(m|miliar)$/.test(u) ? 1e9 : /^(rb|ribu|k)$/.test(u) ? 1e3 : 1));
    if(amt) out.push({tgl:y + '-' + String(b).padStart(2, '0') + '-' + String(+m[1]).padStart(2, '0'), amt:neg * amt, ket:m[6].replace(/^[\s\/·-]+/, '').trim()});
  }
  return out;
}
function bkCoinBuku(coin, rA3, semua, tgl, note){
  const pre = String(rA3 || '').replace(/^=/, '').split('-')[0], sel = ref => { const m = ref.match(/^([A-Z]+)(\d+)$/); return m ? bkAngka((coin[+m[2]-1] || [])[bkKol(m[1])]) : 0; };
  const refs = [...pre.replace(/\$/g, '').matchAll(/(^|[^A-Z0-9:!'])([A-Z]{1,3}\d+)(?![\d:(])/g)].map(m => m[2]).filter(x => x !== 'A1');
  const awalList = refs.length ? refs : ['E1'], awalRef = awalList.join(' + '), awal = awalList.reduce((s, x) => s + sel(x), 0);
  const topup = awalList.flatMap(x => bkTopUp((note || {})[x], tgl)), awalDi = z => awal - topup.reduce((s, t) => t.tgl > z ? s + t.amt : s, 0);
  const tglList = Object.keys(semua).filter(d => semua[d].A || semua[d].bank).sort();
  const sd = z => tglList.reduce((s, d) => d <= z ? s + semua[d].A - semua[d].bank : s, 0);
  const h = semua[tgl] || {A:0, bank:0};
  const a3 = String((coin[2] || [])[0] ?? '').trim() === '' ? null : bkAngka((coin[2] || [])[0]), a3Hitung = awal + sd('9999-12-31');
  // v2.88.3: buku pakai baris "Gross Coin" (A tanpa tanggal = −saldo Coin Log) -> A3 sheet = coin buku − Coin Log.
  // Coin buku SEMUA baris = A3 − Gross (angka sheet, persis rumus A3), terus baris sesudah tgl dibuang pakai hitungan per tanggal script.
  // Beda hitungan script vs sheet (baris tanpa tanggal, UP / CUT tab lain, dll) = koreksi, dipasang ke coin s/d tgl.
  const gross = coin.reduce((t, r, i) => i >= 4 && r && !bkTgl(r[1]) && /gross/i.test(r.map(x => String(x == null ? '' : x)).join(' ')) ? t + bkAngka(r[0]) : t, 0);
  const kor = gross && a3 != null ? Math.round(a3 - gross - a3Hitung) : 0;
  return {awal, awalRef, topup, awalTgl:awalDi(tgl), topupHari:topup.reduce((s, t) => t.tgl === tgl ? s + t.amt : s, 0),
    akhir:awalDi(tgl) + sd(tgl) + kor, kmrn:awalDi(stGeser(tgl, -1)) + sd(stGeser(tgl, -1)) + kor, gerak:h.A - h.bank,
    a3, a3Hitung, gross, kor, mulai:tglList[0] || '', sampai:tglList[tglList.length - 1] || ''};
}
// BO Transaction Summary (Confirm) -> {fm:[{label,kunci,n,dep,wd}], tot:{dep,wd,adjDep,adjWd,promo,cancel,rebate}}
// v2.77.0: BO UG -> /transaction_summary (POST /transaction_summary_ajax), kolom & baris Total (di <tfoot>) sama kayak GIGA
const BK_SUM = BO_GIGA ? {form:'/transactions/transaction', ajax:'/transactions/transaction_ajax'} : {form:'/transaction_summary', ajax:'/transaction_summary_ajax'};
async function bkSummary(tgl, dari){
  const r0 = await fetch(BK_SUM.form, {credentials:'include'}); cekRes(r0);
  const d0 = new DOMParser().parseFromString(await r0.text(), 'text/html');
  const f = [...d0.forms].find(x => /transaction(_summary)?_ajax/.test(x.getAttribute('action')||'')) || d0.getElementById('searchForm');
  if(!f) throw new Error('form Transaction Summary nggak ketemu');
  const body = new URLSearchParams();
  [...f.elements].forEach(el => {
    if(!el.name || el.disabled) return;
    const t = (el.type||'').toLowerCase(); if(/^(submit|button|file)$/.test(t)) return;
    if((t === 'checkbox' || t === 'radio') && !el.checked) return;
    let v = el.tagName === 'SELECT' ? (([...el.options].find(o => o.selected) || el.options[0] || {}).value || '') : (el.value || '');
    if(el.name === '_token') v = csrf() || v;
    else if(el.name === 'daterange') v = (dari || tgl) + ' 00:00:00 - ' + tgl + ' 23:59:59';
    else if(el.name === 'status'){ const o = [...el.options].find(o => /^confirm/i.test(o.text.trim())); if(o) v = o.value; }
    if(!body.has(el.name)) body.append(el.name, v);   // form punya _token dobel
  });
  const r = await fetch(BK_SUM.ajax, {method:'POST', credentials:'include', headers:HDR_POST, body:body.toString()}); cekRes(r);
  const d = new DOMParser().parseFromString(await r.text(), 'text/html');
  const tb = [...d.querySelectorAll('table')].find(t => /fund method/i.test(t.textContent) && /total deposit/i.test(t.textContent));
  if(!tb) throw new Error('tabel Transaction Summary nggak ketemu (sesi BO habis?)');
  const th = [...tb.querySelectorAll('thead th')].map(x => x.textContent.trim().replace(/\s+/g,' ').toLowerCase());
  const k = re => th.findIndex(x => re.test(x));
  const K = {fm:k(/^fund method/), n:k(/^total transactions?/), dep:k(/^total deposit/), wd:k(/^total withdraw/), adjDep:k(/^total adj deposit/), adjWd:k(/^total adj withdraw/),
    cancel:k(/^total cancel promotion/), promo:k(/^total promotion/), rebate:k(/^total commi?ss?ion rebate/), winlose:k(/^total winlose rebate/), reff:k(/^total reff comm/), bonus:k(/^total bonus credit/)};
  if(K.fm < 0 || K.dep < 0 || K.wd < 0) throw new Error('kolom Transaction Summary berubah');
  const out = {fm:[], tot:null};
  tb.querySelectorAll('tr').forEach(tr => {
    const c = [...tr.children].map(x => x.textContent.trim().replace(/\s+/g,' '));
    if(c.length <= K.dep) return;
    const num = i => i >= 0 ? (angka(c[i]) || 0) : 0, label = c[K.fm];
    const x = {label, n:num(K.n), dep:num(K.dep), wd:num(K.wd), adjDep:num(K.adjDep), adjWd:num(K.adjWd), promo:num(K.promo), cancel:num(K.cancel), rebate:num(K.rebate), winlose:num(K.winlose), reff:num(K.reff), bonus:num(K.bonus)};
    if(/^total$/i.test(label)) out.tot = x;
    else if(label){ x.kunci = bkKunciBO(label.replace(/^\(QRISHOKI\)\s*/i, '')); x.qhWd = /^\(QRISHOKI\)/i.test(label); out.fm.push(x); }
  });
  if(!out.tot) throw new Error('baris Total di Transaction Summary nggak ketemu');
  return out;
}
// BO Credit Logs 1 hari buku (tanggal 01:00:00 – besoknya 00:59:59, sama kayak Coin Log), cuma yang ada ID
async function bkCreditLog(tgl){
  const tok = csrf() || ((document.querySelector('input[name="_token"]') || {}).value) || '';
  const r = await fetch(await clUrl(), { method:'POST', credentials:'same-origin', headers:HDR_POST,
    body: new URLSearchParams(Object.assign({ _token: tok }, await clRange(tgl))).toString() });
  if(!r.ok) throw new Error('Credit Logs HTTP ' + r.status);
  const s = await r.text(), out = [], a = clAwal(tgl), z = clAkhir(tgl);
  // v2.63.0: saldo Coin Log (sama kayak menu Coin Log): akhir = Balance baris paling baru <= D+1 00:59:59 (BO urut paling baru di atas),
  // awal = baris paling lama di periode (Balance + Debit − Credit). Semua baris dihitung, ada ID atau nggak.
  let saldo = null, lalu = null;
  // dibaca pakai regex (sehari bisa 20 rb baris) — cuma baris yang tipenya bukan transaksi biasa
  for(const m of s.matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/g)){
    const c = [...m[1].matchAll(/<td[^>]*>([\s\S]*?)<\/td>/g)].map(x => x[1].replace(/<[^>]+>/g,' ').replace(/&nbsp;/g,' ').replace(/\s+/g,' ').trim());
    if(c.length < 8 || !/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(c[1]) || c[1] < a || c[1] > z) continue;
    const deb = angka(c[4]) || 0, kre = angka(c[5]) || 0, bal = angka(c[6]) || 0;
    if(!saldo) saldo = {akhir:bal, tAkhir:c[1], deb:0, kre:0, n:0, lompat:[], tanpaId:[]};
    // v2.75.4: saldo loncat tanpa baris (top up) & baris tanpa TID
    if(lalu){ const j = lalu.bal - (bal - lalu.deb + lalu.kre); if(Math.abs(j) > 0.5) saldo.lompat.push({t:lalu.t, amt:j}); }
    lalu = {bal, deb, kre, t:c[1]};
    saldo.awal = bal + deb - kre; saldo.tAwal = c[1]; saldo.deb += deb; saldo.kre += kre; saldo.n++;
    if(!c[2]){ if(deb || kre) saldo.tanpaId.push({t:c[1], tipe:c[3], deb, kre, by:c[7]}); continue; }
    out.push({t:c[1], tid:c[2], tipe:c[3], amt:Math.round(deb || kre), arah:deb ? 'Debit' : 'Credit', by:c[7], biasa:BK_CL_BIASA.test(c[3])});
  }
  return {rows:out, saldo, a, z, jalan:z > slWIB(Date.now())};
}
// Transaction New Record · Confirm · tgl · pilihFm(options) -> option fund method · reRecord = recordType -> dokumen hasil
async function bkNR(tgl, pilihFm, reRecord, namaFm){
  const r0 = await fetch(TRX_PAGE.form, {credentials:'include'}); cekRes(r0);
  const f = new DOMParser().parseFromString(await r0.text(), 'text/html').getElementById('searchForm');
  if(!f) throw new Error('form Transaction New Record nggak ketemu');
  const sel = n => f.querySelector(`[name="${n}"]`);
  const opt = (n, re) => ([...((sel(n)||{}).options||[])].find(o => re.test(o.text.trim())) || {}).value;
  const fm = pilihFm([...((sel('fund_methods[]')||{}).options||[])]);
  if(!fm) throw new Error('fund method ' + namaFm + ' nggak ada di Transaction New Record');
  const body = new URLSearchParams();
  [...f.elements].forEach(el => {
    if(!el.name || el.disabled || el.multiple) return;
    const t = (el.type||'').toLowerCase(); if(/^(submit|button|file|checkbox|radio)$/.test(t)) return;
    let v = el.tagName === 'SELECT' ? (([...el.options].find(o => o.selected) || el.options[0] || {}).value || '') : (el.value || '');
    if(el.name === '_token') v = csrf() || v;
    else if(el.name === 'daterange') v = tgl + ' 00:00:00 - ' + tgl + ' 23:59:59';
    else if(el.name === 'recordType') v = opt('recordType', reRecord) || v;
    else if(el.name === 'status') v = opt('status', /^confirm/i) || v;
    else if(el.name === 'form_option') v = 'Search';
    body.append(el.name, v);
  });
  body.append('fund_methods[]', fm.value); body.append('promo_data', '');
  const r = await fetch(TRX_PAGE.ajax, {method:'POST', credentials:'include', headers:HDR_POST, body:body.toString()}); cekRes(r);
  return new DOMParser().parseFromString(await r.text(), 'text/html');
}
// detail BO: Transaction New Record · Credit · Confirm · fund method <label>
async function bkDetailBO(tgl, label){
  const d = await bkNR(tgl, o => bkOpsiFm(o, label), /credit/i, label);
  const t = [...d.querySelectorAll('table')].sort((a,b) => b.querySelectorAll('tr').length - a.querySelectorAll('tr').length)[0];
  if(!t) return [];
  const th = [...t.querySelectorAll('thead th')].map(x => x.textContent.trim().toLowerCase());
  const k = (re, def) => { const i = th.findIndex(x => re.test(x)); return i >= 0 ? i : def; };
  const K = {tid:k(/transaction id/,2), user:k(/^username/,4), bank:k(/bank details/,8), credit:k(/^credit/,12), jam:k(/co[mn]firmed.*time|rejected time/,14), trx:k(/transaction date/,1)};
  const wkt = v => (String(v).match(/\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}/) || [''])[0];
  const c = (tr, i) => tr.children[i] ? tr.children[i].textContent.trim().replace(/\s+/g,' ') : '';
  return [...t.querySelectorAll('tbody tr')].filter(tr => tr.children.length > 8).map(tr => ({
    // v2.66.0: BO nempel label "New" (member baru) di kolom Username -> ambil kata pertama aja
    tid:c(tr, K.tid).split(' ')[0], user:c(tr, K.user).split(' ').filter(w => !/^new$/i.test(w))[0] || '', amt:Math.round(angka(c(tr, K.credit)) || 0), akun:c(tr, K.bank), jam:c(tr, K.jam),
    trxT:wkt(c(tr, K.trx)), conf:wkt(c(tr, K.jam))
  })).filter(x => x.user && x.amt > 0);
}
// v2.66.0: Transaction New Record apa adanya (semua fund method) -> [{tid, user, fm, debit, credit, conf, notes}]
function bkParseNR(d){
  const t = [...d.querySelectorAll('table')].sort((a,b) => b.querySelectorAll('tr').length - a.querySelectorAll('tr').length)[0];
  if(!t) return [];
  const th = [...t.querySelectorAll('thead th')].map(x => x.textContent.trim().toLowerCase());
  const k = (re, def) => { const i = th.findIndex(x => re.test(x)); return i >= 0 ? i : def; };
  const K = {tid:k(/transaction id/,2), user:k(/^username/,4), fm:k(/fund method/,7), deb:k(/^debit/,11), kre:k(/^credit/,12), jam:k(/co[mn]firmed.*time|rejected time/,14), note:k(/^notes?/,15)};
  const c = (tr, i) => tr.children[i] ? tr.children[i].textContent.trim().replace(/\s+/g,' ') : '';
  return [...t.querySelectorAll('tbody tr')].filter(tr => tr.children.length > 8).map(tr => ({
    tid:c(tr, K.tid).split(' ')[0], user:c(tr, K.user).split(' ')[0], fm:c(tr, K.fm), debit:Math.round(angka(c(tr, K.deb)) || 0), credit:Math.round(angka(c(tr, K.kre)) || 0),
    conf:(c(tr, K.jam).match(/\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}/) || [''])[0], notes:c(tr, K.note)
  })).filter(x => x.user);
}
// v2.66.0 WD YANG DI-CONFIRM LALU DI-ADJUST BALIK = BUKAN SELISIH.
// Manual Adjustment kredit (WD GAGAL / BEDA NAMA / INVALID / BELUM PREMIUM … KEMBALIKAN SALDO MEMBER) dipasangin ke WD Confirm
// lewat username + nominal (tgl D, lalu D-1). WD-nya ada di Total Withdraw BO tapi duitnya nggak keluar -> dikurangin dari BO.
// Refund + tarik manual (Adjustment debit) nominal sama = saling nutup.
// v2.79.3: Adjustment debit "tarik saldo" setelah WD salah di-reject / WD pending diproses di luar BO (QRISHOKI WD PENDING,
// TARIK SALDO REJECT WD SUKSES) atau tarik + refund (WD REFUND) = balikin saldo, nggak diinput di buku -> bukan selisih.
const BK_ADJ_TARIK = /wd pending|reject wd|tarik saldo|wd sukses|salah approve|salah acc|wd refund|refund wd/i;
function bkWdAdjust(adj, wdD, wdD0){
  const kol = l => (l || []).filter(y => !/adjust/i.test(y.fm) && (y.debit || y.credit)).map(y => Object.assign({amt:y.debit || y.credit}, y));
  const kolam = [kol(wdD), kol(wdD0)], pairs = [], sisa = [];
  for(const a of (adj || []).filter(y => /adjust/i.test(y.fm) && y.credit > 0)){
    let p = null;
    for(const [i, L] of kolam.entries()){
      const j = L.findIndex(y => y.user.toLowerCase() === a.user.toLowerCase() && y.amt === a.credit && (!a.conf || !y.conf || y.conf <= a.conf));
      if(j >= 0){ p = Object.assign({hariIni:i === 0}, L.splice(j, 1)[0]); break; }
    }
    if(p) pairs.push({user:a.user, amt:a.credit, tid:a.tid, notes:a.notes, conf:a.conf, wdTid:p.tid, wdFm:p.fm, wdConf:p.conf, hariIni:p.hariIni});
    else sisa.push(a);
  }
  const tarik = (adj || []).filter(y => /adjust/i.test(y.fm) && y.debit > 0);
  for(const a of sisa.slice()){
    const j = tarik.findIndex(y => y.user.toLowerCase() === a.user.toLowerCase() && y.debit === a.credit);
    if(j < 0) continue;
    const t = tarik.splice(j, 1)[0]; sisa.splice(sisa.indexOf(a), 1);
    pairs.push({user:a.user, amt:a.credit, tid:a.tid, tid2:t.tid, notes:a.notes + ' + ' + t.notes, conf:a.conf, hariIni:false, netral:true});
  }
  return {pairs, sisa};
}
async function bkWdAdjustBO(tgl){
  const wdList = t => bkWdBOc(t).then(L => L.map(x => ({tid:x.tid, user:x.user, fm:x.fm, debit:x.amt, credit:0, conf:x.conf, notes:''})));   // v2.81.0: pakai data WD per jam (sekali tarik)
  const [adj, wdD] = await Promise.all([bkNR(tgl, o => o.find(x => /^all adjustment$/i.test(x.text.trim())), /^all$/i, 'ALL Adjustment').then(bkParseNR), wdList(tgl)]);
  let h = bkWdAdjust(adj, wdD, null);
  if(h.sisa.some(a => !/bronze|bonus|promo/i.test(a.notes))) h = bkWdAdjust(adj, wdD, await wdList(stGeser(tgl, -1)));   // WD-nya kemarin
  h.adj = (adj || []).filter(y => /adjust/i.test(y.fm) && (y.debit || y.credit));   // v2.71.0: buat cocokin UP / CUT buku
  return h;
}
// pasang ke kartu Withdraw. Refund yang udah dicatat di UP / CUT CREDIT buku (WD-nya tetap ada di buku) nggak dikurangin.
// v2.70.1: Adj Withdraw bisa dicatat di kolom WD buku ATAU di UP / CUT CREDIT. Pilih yang selisihnya lebih kecil.
function bkWdSel(w){
  if(w.pgQh){ w.sel = w.buku - w.bo; w.pas = w.sel === 0; w.tanpaAdj = false; return; }
  const bo = w.bo - (w.wdAdj ? w.wdAdj.amt : 0), s1 = w.buku - bo - w.adj, s2 = w.buku - bo;
  w.tanpaAdj = w.adj > 0 && Math.abs(s2) < Math.abs(s1);
  w.sel = w.tanpaAdj ? s2 : s1; w.pas = w.sel === 0;
}
function bkWdPakaiAdjust(r, wa){
  const w = r.wd; if(!w) return;
  // v2.80.1: WD pending yang diproses manual lewat qrishoki = Adjustment debit "QRISHOKI WD PENDING". Kalau nggak di-refund,
  // duitnya keluar lewat qrishoki (masuk AUTOWD buku) -> ditambahin ke BO WD QRISHOKI, per ID.
  if(w.pgQh && !w.qhPend){
    const low = v => String(v == null ? '' : v).trim().toLowerCase(), A = wa.adj || [];
    const refund = A.filter(a => a.credit > 0 && /refund/i.test(a.notes || ''));
    w.qhPend = A.filter(a => a.debit > 0 && /qrishoki wd pending/i.test(a.notes || '')).filter(a => {
      const j = refund.findIndex(b => low(b.user) === low(a.user) && b.credit === a.debit); if(j < 0) return true; refund.splice(j, 1); return false; });
    w.qhPendAmt = w.qhPend.reduce((t, a) => t + a.debit, 0);
    w.bo += w.qhPendAmt;
  }
  const upcut = ((r.coinH || {}).upcut || []).slice(), low = v => String(v == null ? '' : v).trim().toLowerCase();
  for(const p of wa.pairs){
    const i = upcut.findIndex(y => Math.abs(y.amt) === p.amt && low(y.user) === low(p.user));
    p.diBuku = i >= 0; if(i >= 0) upcut.splice(i, 1);
  }
  const pakai = wa.pairs.filter(x => !x.diBuku);
  wa.pakai = pakai; wa.tid = new Set(pakai.flatMap(x => x.tid2 ? [x.tid, x.tid2] : [x.tid]));
  wa.amt = pakai.filter(x => x.hariIni && !x.netral).reduce((s, x) => s + x.amt, 0); wa.n = pakai.filter(x => x.hariIni && !x.netral).length;
  w.wdAdj = wa; bkWdSel(w);
}
// v2.70.0: WD NGGAK PAS -> cek per ID. BO Transaction New Record · Debit · Confirm · Fund Method ALL (per jam, semua baris
// termasuk Adjustment / Quick Withdraw) vs baris minus kolom bank buku, dicocokin ID + nominal. Sisa ID sama tapi nominal beda = 1 baris.
// v2.81.0: WD BO per jam per tanggal ditarik sekali per Cek Buku (dipakai WD per ID, WD adjust balik, WD QRISHOKI per TID)
let bkMemoWd = new Map();
const bkWdBOc = t => { if(!bkMemoWd.has(t)) bkMemoWd.set(t, bkWdBO(t).catch(e => { bkMemoWd.delete(t); throw e; })); return bkMemoWd.get(t); };
async function bkWdBO(tgl){
  const F = await slFormBO(), out = [];
  if(!F.debit) throw new Error('filter Debit di BO nggak kebaca');
  let gagal = '';
  await paralel(slPotong(tgl), SL_PAR_BO, async p => {
    if(gagal) return;
    const body = new URLSearchParams();
    F.pairs.forEach(([k,v]) => {
      if(k==='_token') v = csrf() || v;
      else if(k==='daterange') v = slWIB(p.a) + ' - ' + slWIB(p.z - 1000);
      else if(k==='recordType') v = F.debit;
      else if(k==='status') v = F.confirm;
      else if(k==='form_option') v = 'Search';
      body.append(k, v);
    });
    body.append('fund_methods[]', F.fmAll); body.append('promo_data', '');
    try{
      let r, e0;
      for(let n=0; n<2; n++){
        try{ r = await fetch(TRX_PAGE.ajax, {method:'POST', credentials:'include', headers:HDR_POST, body:body.toString()}); cekRes(r); break; }
        catch(e){ e0 = e; r = null; if(/sesi BO habis/.test(e.message)) break; await sleep(800); }
      }
      if(!r) throw e0;
      let s = await r.text(); const i = s.indexOf('<tbody'); if(i < 0) return;
      let z = s.indexOf('<tfoot', i); if(z < 0) z = s.lastIndexOf('</tbody>');
      s = s.slice(i, z > i ? z : s.length).replace(/<!--[\s\S]*?-->/g, '');
      const re = /<tr[^>]*>\s*<td[^>]*>\s*\d+\s*<\/td>/g, pos = []; let m; while((m = re.exec(s))) pos.push(m.index);
      for(let k=0; k<pos.length; k++){
        const seg = s.slice(pos[k], k+1 < pos.length ? pos[k+1] : s.length), amt = slAmtDari(seg)[0] || 0;
        const um = seg.match(/member_details\/[^"'>]*["'][^>]*>([\s\S]*?)<\/a>/), user = um ? (um[1].replace(/<[^>]+>/g,' ').trim().split(/\s+/).filter(w => !/^new$/i.test(w))[0] || '') : '';   // label "New" dibuang
        if(!user || !amt) continue;
        const jam = seg.match(/\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}/g) || [];
        const fm = slFundDari(seg);
        out.push({tid:slTidAsli(seg), user, amt, fm, trxT:jam[0] || '', conf:jam[jam.length - 1] || '', jam:jam[jam.length - 1] || '', jam2:SLW_JAM2.test(seg), pg:SLW_JAM2.test(seg) || /^\(QRISHOKI\)/i.test(fm)});
      }
    }catch(e){ gagal = gagal || e.message; }
  });
  if(gagal) throw new Error(gagal);
  const lihat = new Set();   // baris dobel di batas jam
  return out.filter(x => { const k = x.tid ? x.tid : x.user + '|' + x.amt + '|' + x.jam; if(lihat.has(k)) return false; lihat.add(k); return true; });
}
// v2.71.0 WD NYEBRANG TENGAH MALAM. BO (Transaction New Record & Summary) ngitung WD per tanggal CONFIRM, Coin Log per jam confirm
// (01:00:00 – besoknya 00:59:59). Buku nyatet per tanggal transaksi. Jadi:
//   keluar = WD tanggal D di buku, BO baru confirm D+1  -> Buku − BO plus. Kalau confirm > D+1 00:59:59, Coin Log-nya juga masuk D+1.
//   masuk  = BO confirm D tapi Transaction Date D−1      -> buku udah nyatet di D−1 (Buku − BO minus).
// listD = BO WD confirm D · listD1 = BO WD confirm D+1 (null kalau D = hari ini)
// v2.74.0 COIN LOG vs BO PER TID. Coin Log tgl D (01:00:00 – besoknya 00:59:59 jam Coin Log) = BO confirm tgl D (00:00 – 23:59 WIB).
// BO = Transaction New Record · semua jenis · Confirm · Fund Method ALL (per jam). Credit Log tipe PROMOTION / REACH TO / CASHREBATE / REFCOMM
// nggak ada di Transaction New Record -> nggak dicocokin (dicek lewat total di kartunya).
// v2.82.3: jam = daftar jam (0–23) yang ditarik; kosong = 24 jam
async function bkNRSemua(tgl, jam){
  const F = await slFormBO(), out = [];
  let gagal = '';
  // filter tanggal Transaction New Record = Transaction Date (sama kayak Transaction Summary & buku)
  const pot = slPotong(tgl).filter((p, h) => !jam || jam.includes(h));
  await paralel(pot, SL_PAR_BO, async p => {
    if(gagal) return;
    const body = new URLSearchParams();
    F.pairs.forEach(([k,v]) => {
      if(k==='_token') v = csrf() || v;
      else if(k==='daterange') v = slWIB(p.a) + ' - ' + slWIB(p.z - 1000);
      else if(k==='status') v = F.confirm;
      else if(k==='form_option') v = 'Search';
      body.append(k, v);
    });
    body.append('fund_methods[]', F.fmAll); body.append('promo_data', '');
    try{
      let r, e0;
      for(let n=0; n<2; n++){
        try{ r = await fetch(TRX_PAGE.ajax, {method:'POST', credentials:'include', headers:HDR_POST, body:body.toString()}); cekRes(r); break; }
        catch(e){ e0 = e; r = null; if(/sesi BO habis/.test(e.message)) break; await sleep(800); }
      }
      if(!r) throw e0;
      let s = await r.text(); const i = s.indexOf('<tbody'); if(i < 0) return;
      let z = s.indexOf('<tfoot', i); if(z < 0) z = s.lastIndexOf('</tbody>');
      s = s.slice(i, z > i ? z : s.length).replace(/<!--[\s\S]*?-->/g, '');
      const re = /<tr[^>]*>\s*<td[^>]*>\s*\d+\s*<\/td>/g, pos = []; let m; while((m = re.exec(s))) pos.push(m.index);
      for(let k=0; k<pos.length; k++){
        const seg = s.slice(pos[k], k+1 < pos.length ? pos[k+1] : s.length), a = slAmtDari(seg);
        const um = seg.match(/member_details\/[^"'>]*["'][^>]*>([\s\S]*?)<\/a>/), user = um ? (um[1].replace(/<[^>]+>/g,' ').trim().split(/\s+/).filter(w => !/^new$/i.test(w))[0] || '') : '';
        const jam = seg.match(/\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}/g) || [], tid = slTidAsli(seg);
        if(!tid || !(a[0] || a[1])) continue;
        out.push({tid, user, debit:a[0] || 0, credit:a[1] || 0, fm:slFundDari(seg), conf:jam[jam.length - 1] || '', trxT:jam[0] || ''});
      }
    }catch(e){ gagal = gagal || e.message; }
  });
  if(gagal) throw new Error(gagal);
  const lihat = new Set();
  return out.filter(x => { const k = x.tid.toLowerCase(); if(lihat.has(k)) return false; lihat.add(k); return true; });
}
function bkLogVsBO(cl, bo){
  const lewat = /^(promotion|reach to|turnover reached|cashrebate|refcomm)$/i,   // v2.79.1: TURNOVER REACHED = promo (reach to), dicek lewat total
  low = v => String(v || '').trim().toLowerCase();
  bo = bo.filter(x => !/rebate|commission|promo|bonus|reff?\b|refer|refcomm|reach/i.test(x.fm));   // ada di Credit Log sebagai CASHREBATE / PROMOTION / REFCOMM
  const C = cl.filter(x => x.tid && !lewat.test(x.tipe)), mB = new Map(bo.map(x => [normTid(x.tid), x])), mC = new Map();
  C.forEach(x => { const k = normTid(x.tid); (mC.get(k) || mC.set(k, []).get(k)).push(x); });
  const logLebih = [], boLebih = [], beda = [];
  for(const [k, L] of mC){
    const b = mB.get(k);
    if(!b){ logLebih.push(...L); continue; }
    const tot = L.reduce((t, x) => t + x.amt, 0), nb = b.debit || b.credit;
    if(Math.abs(tot - nb) > BK_TOL) beda.push({tid:L[0].tid, user:b.user, log:tot, bo:nb, tipe:L[0].tipe, t:L[0].t, fm:b.fm});
    if(L.length > 1) beda.push({tid:L[0].tid, user:b.user, log:tot, bo:nb, tipe:L.map(x => x.tipe).join(' + '), t:L[0].t, fm:b.fm, dobel:L.length});
  }
  for(const [k, b] of mB) if(!mC.has(k)) boLebih.push(b);
  const efek = x => /^debit$/i.test(x.arah) ? -x.amt : x.amt;   // efek ke saldo coin (Credit Log Credit = coin agent nambah)
  return {logLebih, boLebih, beda, nLog:C.length, nBO:bo.length,
    logAmt:logLebih.reduce((t, x) => t + efek(x), 0), boAmt:boLebih.reduce((t, x) => t + (x.debit || 0) - (x.credit || 0), 0)};
}
function bkWdCari(r, listD, listD1, wb, tgl, listD0){
  const low = bkIdK, D0 = stGeser(tgl, -1), D1 = stGeser(tgl, 1), clZ = clAkhir(tgl);
  const wa = r.wdAdj, buang = new Set(wa && wa.pakai ? wa.pakai.filter(x => x.hariIni && !x.netral).map(x => x.wdTid) : []);
  let B = listD.filter(x => !(x.tid && buang.has(x.tid)));          // WD yang di-adjust balik udah dikurangin dari BO
  const cut = ((r.coinH || {}).upcut || []).filter(y => y.amt < 0).slice();   // Adj Withdraw yang dicatat di UP / CUT CREDIT
  B = B.filter(x => { if(!/adjust/i.test(x.fm)) return true; const j = cut.findIndex(y => -y.amt === x.amt && low(y.user) === low(x.user)); if(j < 0) return true; cut.splice(j, 1); return false; });
  if(r.wd.tanpaAdj || r.wd.pgQh) B = B.filter(x => !/adjust/i.test(x.fm));   // v2.88.1: adjustment dicek di bagian Adjustment per ID
  // buku: kolom WD yang isinya 1 baris total (mis. AUTOWD "WD QH") = WD Payment Gateway
  const per = {}; r.wd.rows.forEach(y => { (per[y.kunci] || (per[y.kunci] = [])).push(y); });
  const lump = Object.keys(per).filter(k => per[k].length <= 5 && per[k].reduce((s, y) => s + y.amt, 0) / per[k].length > 20e6);
  const pgD = B.filter(x => x.pg), pgD1 = (listD1 || []).filter(x => x.pg);
  B = B.filter(x => !x.pg);
  const temuan = [], nyb = {keluar:0, masuk:0, keluarLog:0, masukLog:0, nKeluar:0, nMasuk:0};
  const alasanK = y => `Transaction Date ${bkTglJam(y.trxT)}, confirm BO ${bkTglJam(y.conf)} → buku catat tgl ${tgl.slice(8)}, BO hitung tgl ${y.conf.slice(8, 10)}` + (y.conf > clZ ? ' · Coin Log juga masuk tgl ' + y.conf.slice(8, 10) : ' · Coin Log tetap tgl ' + tgl.slice(8));
  const alasanM = y => `Transaction Date ${bkTglJam(y.trxT)}, confirm BO ${bkTglJam(y.conf)} → BO hitung tgl ${tgl.slice(8)}, buku catat tgl ${y.trxT.slice(8, 10)}`;
  // ---- PG: buku 1 baris total. Dua cara hitung, dipakai yang pas: (1) per tanggal confirm = BO apa adanya,
  //      (2) per tanggal transaksi = BO − WD PG kemarin yang di-confirm hari ini + WD PG hari ini yang di-confirm besok
  const pgM = pgD.filter(y => y.trxT && y.trxT.slice(0, 10) < tgl), pgK = pgD1.filter(y => y.trxT && y.trxT.slice(0, 10) === tgl);
  const pg = {kunci:lump, buku:lump.reduce((s, k) => s + per[k].reduce((a, y) => a + y.amt, 0), 0), bo:pgD.reduce((s, x) => s + x.amt, 0), boN:pgD.length,
    masuk:pgM.reduce((s, y) => s + y.amt, 0), nMasuk:pgM.length, keluar:pgK.reduce((s, y) => s + y.amt, 0), nKeluar:pgK.length, adaD1:!!listD1};
  pg.selisih = pg.buku - pg.bo; pg.nyb = pg.keluar - pg.masuk; pg.selTrx = pg.selisih - pg.nyb;
  pg.pakaiTrx = !!pg.selisih && !!pg.nyb && Math.abs(pg.selTrx) < Math.abs(pg.selisih);
  if(pg.pakaiTrx){
    pgM.forEach(y => temuan.push({bagian:'WD PG', arah:'bo', user:y.user, amt:y.amt, yakin:true, nyebrang:true, alasan:alasanM(y), detail:'TID ' + y.tid + ' · ' + y.fm}));
    pgK.forEach(y => { if(y.conf > clZ) nyb.keluarLog += y.amt; temuan.push({bagian:'WD PG', arah:'buku', user:y.user, amt:y.amt, yakin:true, nyebrang:true, alasan:alasanK(y), detail:'TID ' + y.tid + ' · ' + y.fm}); });
  }
  // ---- per ID (WD manual / BOT)
  const bukuRows = r.wd.rows.filter(y => y.user && !lump.includes(y.kunci));
  const boLain = B.reduce((t, x) => t + x.amt, 0), bukuLain = r.wd.rows.filter(y => !lump.includes(y.kunci)).reduce((t, y) => t + y.amt, 0);   // v2.88.1: WD manual / BOT (KPS dll) vs BO WD selain PG
  const cc = bkCocok(bukuRows, B);
  const wdBuku = {};
  const bukuTgl = t => { if(wdBuku[t]) return wdBuku[t]; try{ const K = bkBaca(wb, t); wdBuku[t] = Object.values(K.kol).flatMap(x => (x.wdRows || []).map(y => Object.assign({kunci:x.kunci}, y))); }catch(e){ wdBuku[t] = []; } return wdBuku[t]; };
  const d1 = (listD1 || []).filter(x => !x.pg).slice();
  const d0 = (listD0 || []).filter(x => !x.pg).slice();
  for(const y of cc.bukuSaja.slice()){
    // buku tgl D, BO confirm kemarin (mis. confirm 23:59, buku nyatet besoknya)
    const k = d0.findIndex(z => low(z.user) === low(y.user) && z.amt === y.amt);
    if(k >= 0){
      const z = d0.splice(k, 1)[0]; cc.bukuSaja.splice(cc.bukuSaja.indexOf(y), 1); nyb.keluar += y.amt; nyb.nKeluar++;
      temuan.push({bagian:'WD ' + y.kunci, arah:'buku', user:y.user, amt:y.amt, yakin:true, nyebrang:true, alasan:`confirm BO ${bkTglJam(z.conf)} → BO hitung tgl ${z.conf.slice(8, 10)}, buku catat tgl ${tgl.slice(8)}`, detail:`${y.tab} baris ${y.row}${y.jam ? ' · ' + y.jam : ''} · TID ${z.tid}`, akun:y.akun, nama:y.nama});
      continue;
    }
    const j = d1.findIndex(z => low(z.user) === low(y.user) && z.amt === y.amt);
    if(j >= 0){
      const z = d1.splice(j, 1)[0]; cc.bukuSaja.splice(cc.bukuSaja.indexOf(y), 1);
      nyb.keluar += y.amt; nyb.nKeluar++; if(z.conf > clZ) nyb.keluarLog += y.amt;
      temuan.push({bagian:'WD ' + y.kunci, arah:'buku', user:y.user, amt:y.amt, yakin:true, nyebrang:true, alasan:alasanK(z), detail:`${y.tab} baris ${y.row}${y.jam ? ' · ' + y.jam : ''} · TID ${z.tid}`, akun:y.akun, nama:y.nama});
    }
  }
  for(const y of cc.boSaja.slice()){
    // BO confirm tgl D, tapi buku nyatet kemarin (Transaction Date kemarin) atau besok (confirm jelang tengah malam)
    let z = null, tB = '';
    for(const t of (y.trxT && y.trxT.slice(0, 10) < tgl ? [D0, D1] : [D1, D0])){
      const L = bukuTgl(t), j = L.findIndex(q => low(q.user) === low(y.user) && q.amt === y.amt);
      if(j >= 0){ z = L.splice(j, 1)[0]; tB = t; break; }
    }
    if(!z) continue;
    cc.boSaja.splice(cc.boSaja.indexOf(y), 1); nyb.masuk += y.amt; nyb.nMasuk++;
    if(tB > tgl && y.conf <= clZ) nyb.masukLog += y.amt;   // Coin Log udah tgl D, buku baru besok
    temuan.push({bagian:'WD ' + z.kunci, arah:'bo', user:y.user, amt:y.amt, yakin:true, nyebrang:true,
      alasan:`Transaction Date ${bkTglJam(y.trxT)}, confirm BO ${bkTglJam(y.conf)} → BO hitung tgl ${tgl.slice(8)}, buku catat tgl ${tB.slice(8)} (${z.tab} baris ${z.row}${z.jam ? ' · ' + z.jam : ''})`, detail:'TID ' + y.tid + ' · ' + y.fm});
  }
  // ID beda: buku & BO nominal sama, jam beda ≤ 30 menit (yang paling dekat), ID-nya lain (salah ketik / pakai ID lain) -> 1 WD yang sama, saling nutup
  const dtk = v => { const m = String(v || '').match(/(\d{1,2}):(\d{2}):(\d{2})\s*$/); return m ? +m[1] * 3600 + +m[2] * 60 + +m[3] : null; };
  for(const b of cc.bukuSaja.slice()){
    const tb = dtk(b.jam); if(tb == null) continue;
    const jarak = y => { const d = Math.abs(dtk(y.conf) - tb); return Math.min(d, 86400 - d); };
    let j = -1;
    cc.boSaja.forEach((y, k) => { if(y.amt === b.amt && low(y.user) !== low(b.user) && dtk(y.conf) != null && jarak(y) <= 1800 && (j < 0 || jarak(y) < jarak(cc.boSaja[j]))) j = k; });
    if(j < 0) continue;
    const o = cc.boSaja.splice(j, 1)[0]; cc.bukuSaja.splice(cc.bukuSaja.indexOf(b), 1);
    temuan.push({bagian:'WD ' + b.kunci, arah:'id', user:b.user + ' → ' + o.user, amt:b.amt, yakin:false,
      alasan:`ID beda: buku "${b.user}" (${b.tab} baris ${b.row} · ${b.jam}), BO "${o.user}" (TID ${o.tid} · confirm ${bkTglJam(o.conf)}) — nominal & jam sama, saling nutup (selisih 0), cek ID di buku`, detail:`${b.tab} baris ${b.row}`, akun:b.akun, nama:b.nama});
  }
  // sisa: ID sama nominal beda / nggak ada pasangannya
  for(const b of cc.bukuSaja.slice()){
    const j = cc.boSaja.findIndex(y => low(y.user) === low(b.user)); if(j < 0) continue;
    const o = cc.boSaja.splice(j, 1)[0]; cc.bukuSaja.splice(cc.bukuSaja.indexOf(b), 1);
    temuan.push({bagian:'WD ' + b.kunci, arah:'beda', user:b.user, amt:b.amt - o.amt, yakin:true, alasan:`nominal beda: buku ${stRp(b.amt)} (${b.tab} baris ${b.row}), BO ${stRp(o.amt)} (TID ${o.tid})`, detail:`${b.tab} baris ${b.row}${b.jam ? ' · ' + b.jam : ''}`, akun:b.akun, nama:b.nama});
  }
  cc.bukuSaja.forEach(y => temuan.push({bagian:'WD ' + y.kunci, arah:'buku', user:y.user, amt:y.amt, yakin:false,
    alasan:'nggak ada di BO confirm tgl ' + tgl.slice(8) + (listD1 ? ' / ' + D1.slice(8) : '') + ' — cek ID / nominal / status', detail:`${y.tab} baris ${y.row}${y.jam ? ' · ' + y.jam : ''}${y.cs ? ' · ' + y.cs : ''}`, akun:y.akun, nama:y.nama}));
  cc.boSaja.forEach(y => temuan.push({bagian:'WD', arah:'bo', user:y.user, amt:y.amt, yakin:false,
    alasan:(y.trxT && y.trxT.slice(0, 10) < tgl ? 'Transaction Date ' + bkTglJam(y.trxT) + ', tapi nggak ada di buku tgl ' + D0.slice(8) + ' / ' + tgl.slice(8) : 'nggak ada di buku tgl ' + tgl.slice(8)) + ' — belum diinput?',
    detail:'TID ' + y.tid + ' · confirm ' + bkTglJam(y.conf) + ' · ' + y.fm}));
  // total nyebrang yang dipakai: manual / BOT (per ID, kebukti di buku) + PG (kalau cara hitung per tanggal transaksi yang pas)
  nyb.total = (nyb.keluar - nyb.masuk) + (pg.pakaiTrx ? pg.nyb : 0);
  return {temuan, pg, nyb, boLain, bukuLain, tanpaId:r.wd.rows.filter(y => !y.user), boN:B.length + pgD.length, sisa:r.wd.sel - nyb.total};
}
// v2.73.0 SALING NUTUP PER USER. Baris yang nggak ketemu pasangannya dicek total coin-nya per username, tanggal ini:
//   buku = WD (kolom bank, +) + UP / CUT CREDIT (UP + / CUT −) · BO = WD Confirm (+) + Manual Adjustment (debit + / credit −)
// Sama -> user itu PAS (mis. affansssjpp: WD 110 + kembalikan 110 ×2 + WD 220 = +110, buku WD 220 + mistake −110 = +110).
function bkNetUser(r, lD){
  const low = v => String(v == null ? '' : v).trim().toLowerCase(), net = {}, add = (u, k, v) => { u = low(u); if(!u) return; const x = net[u] || (net[u] = {buku:0, bo:0, user:u}); x[k] += v; };
  (r.wd.rows || []).forEach(y => add(y.user, 'buku', y.amt));
  ((r.coinH || {}).upcut || []).forEach(y => add(y.user, 'buku', y.amt));
  (lD || []).filter(y => !/adjust/i.test(y.fm)).forEach(y => add(y.user, 'bo', y.amt));
  ((r.wdAdj || {}).adj || []).forEach(y => add(y.user, 'bo', (y.debit || 0) - (y.credit || 0)));
  const ok = new Set(Object.values(net).filter(x => Math.abs(x.buku - x.bo) <= BK_TOL).map(x => x.user));
  return {ok, net};
}
const bkTglJam = v => v ? v.slice(8, 10) + '/' + v.slice(5, 7) + ' ' + v.slice(11) : '-';
// subset kandidat yang jumlahnya pas sama selisih (trx nyebrang biasanya sedikit)
// v2.86.5: rincian Coin Log kebanyakan baris (mis. pending tgl 1 sukses tgl 2 yang nggak ngaruh) -> cari kombinasi ID
// yang jumlahnya persis selisih (toleransi 500 = pembulatan sen). Sisanya dipisah: nggak ngaruh ke selisih hari ini.
// v2.86.6: ID QRISHOKI yang nyebrang (baris ber-ID di buku) -> ikut rincian Coin Log.
// Tanggal Coin Log = jam confirm BO, aturan Coin Log (00:00:00 – 00:59:59 masih masuk hari sebelumnya).
const bkTglLog = jam => { const d = String(jam).slice(0, 10); return String(jam).slice(11) <= '00:59:59' ? stGeser(d, -1) : d; };
function bkQhIdRinci(r){
  const out = [];
  (r.dep || []).forEach(x => (x.idQh || []).forEach(z => {
    if(!z.nyb || !z.jam) return;
    const dl = String(z.jam).slice(0, 10);   // QRISHOKI: masuk Coin Log tanggal confirm BO (data 3 Des: confirm 4 Des 00:00:01 = Coin Log tgl 4)
    if(!z.masuk){ if(dl === r.tgl) return;   // deposit buku tgl ini, Coin Log tgl lain -> coin buku turun duluan
      out.push({user:z.y.user, amt:-z.y.amt, tid:z.tid || '', note:'coin masuk tanggal ' + (+dl.slice(8)), ket:'QRISHOKI ' + z.ket}); }
    else { if(dl !== r.tgl) return;            // buku tgl lain, Coin Log tgl ini
      out.push({user:z.y.user, amt:z.y.amt, tid:z.tid || '', note:'coin masuk tanggal ' + (+r.tgl.slice(8)) + ' ) ( buku tanggal ' + (+z.y.d.slice(8)), ket:'QRISHOKI ' + z.ket}); }
  }));
  return out;
}
function bkRinciPas(items, target){
  const tot = items.reduce((t, x) => t + x.amt, 0);
  if(Math.abs(target - tot) <= 500) return {pakai:items, lain:[]};
  if(!items.length || items.length > 22) return null;
  let best = null;
  for(let m = 1; m < (1 << items.length); m++){
    let t = 0, n = 0; for(let i = 0; i < items.length; i++) if(m & (1 << i)){ t += items[i].amt; n++; }
    if(Math.abs(t - target) <= 500 && (!best || n < best.n)) best = {m, n};
  }
  if(!best) return null;
  return {pakai:items.filter((_, i) => best.m & (1 << i)), lain:items.filter((_, i) => !(best.m & (1 << i)))};
}
function bkSubset(items, target){
  if(!target) return [];
  if(!items.length || items.length > 20) return null;
  for(let m = 1; m < (1 << items.length); m++){
    let t = 0; for(let i = 0; i < items.length; i++) if(m & (1 << i)) t += items[i].nilai;
    if(t === target) return items.filter((_, i) => m & (1 << i));
  }
  return null;
}
// v2.71.0 (web v1.1.0) DEPOSIT NGGAK PAS -> cari ID + alasan, termasuk trx nyebrang tengah malam
function bkCariBuku(wb, tglList, user, amt){
  const out = [], u = String(user).trim().toLowerCase();
  for(const t of tglList){
    let B; try{ const C = wb._cache || (wb._cache = {}); B = C[t] || (C[t] = bkBaca(wb, t)); }catch(e){ continue; }
    for(const x of Object.values(B.kol)) for(const y of x.buku) if(y.amt === amt && String(y.user).trim().toLowerCase() === u) out.push({tgl:t, kunci:x.kunci, tab:y.tab, row:y.row});
  }
  return out;
}
const bkJarak = (a, b) => {
  a = a.toLowerCase(); b = b.toLowerCase(); if(Math.abs(a.length - b.length) > 2) return 9;
  const d = Array.from({length:a.length + 1}, (_, i) => [i]); for(let j = 1; j <= b.length; j++) d[0][j] = j;
  for(let i = 1; i <= a.length; i++) for(let j = 1; j <= b.length; j++) d[i][j] = Math.min(d[i-1][j] + 1, d[i][j-1] + 1, d[i-1][j-1] + (a[i-1] === b[j-1] ? 0 : 1));
  return d[a.length][b.length];
};
function bkCariSelisih(x, tgl, listD, listD1, wb, perId){
  const D0 = stGeser(tgl, -1), D1 = stGeser(tgl, 1), temuan = [], s = x.buku - x.bo;
  const masuk = listD.filter(y => y.trxT && y.trxT.slice(0, 10) < tgl);
  const keluar = (listD1 || []).filter(y => y.trxT && y.trxT.slice(0, 10) === tgl);
  const alasanMasuk = y => `Transaction Date ${bkTglJam(y.trxT)}, confirm BO ${bkTglJam(y.conf)} → BO hitung tgl ${tgl.slice(8)}, buku catat tgl ${y.trxT.slice(8, 10)}`;
  const alasanKeluar = y => `Transaction Date ${bkTglJam(y.trxT)}, confirm BO ${bkTglJam(y.conf)} → buku catat tgl ${tgl.slice(8)}, BO baru hitung tgl ${y.conf.slice(8, 10)}`;
  if(perId){
    const cc = bkCocok(x.bukuRows, listD);
    for(const y of cc.boSaja){
      const k = masuk.find(z => z.tid === y.tid);
      const bk = bkCariBuku(wb, [D0, tgl, D1], y.user, y.amt).filter(z => !(z.tgl === tgl && z.kunci === x.kunci));
      let alasan, yakin = true;
      if(k) alasan = alasanMasuk(k) + (bk.length ? ` (ada di buku tgl ${bk[0].tgl.slice(8)} ${bk[0].tab} baris ${bk[0].row})` : '');
      else if(bk.length) alasan = bk[0].tgl === tgl ? `di buku masuk kolom ${bk[0].kunci} (${bk[0].tab} baris ${bk[0].row}), bukan ${x.kunci}` : `di buku dicatat tgl ${bk[0].tgl.slice(8)} (${bk[0].kunci} · ${bk[0].tab} baris ${bk[0].row})`;
      else {
        const mirip = cc.bukuSaja.find(z => String(z.user).toLowerCase() === y.user.toLowerCase()) || cc.bukuSaja.find(z => z.amt === y.amt && bkJarak(String(z.user), y.user) <= 2);
        if(mirip && String(mirip.user).toLowerCase() === y.user.toLowerCase()) alasan = `nominal beda: buku ${stRp(mirip.amt)} (${mirip.tab} baris ${mirip.row}), BO ${stRp(y.amt)}`;
        else if(mirip){ alasan = `kemungkinan salah ketik ID: buku "${mirip.user}" (${mirip.tab} baris ${mirip.row}), BO "${y.user}"`; yakin = false; }
        else { alasan = 'nggak ada di buku tgl ' + D0.slice(8) + '–' + D1.slice(8) + ' — belum diinput?'; yakin = false; }
      }
      temuan.push({arah:'bo', user:y.user, amt:y.amt, tid:y.tid, akun:y.akun, alasan, yakin, detail:'TID ' + y.tid + ' · confirm ' + bkTglJam(y.conf)});
    }
    let lewat = 0;
    for(const y of cc.bukuSaja){
      const k = keluar.find(z => z.user.toLowerCase() === String(y.user).toLowerCase() && z.amt === y.amt);
      const mirip = cc.boSaja.find(z => z.user.toLowerCase() === String(y.user).toLowerCase()) || cc.boSaja.find(z => z.amt === y.amt && bkJarak(String(y.user), z.user) <= 2);
      let alasan, yakin = true;
      if(k) alasan = alasanKeluar(k);
      else if(mirip){ lewat += y.amt; continue; }
      else {
        const lain = listD.find(z => z.user.toLowerCase() === String(y.user).toLowerCase() && z.amt === y.amt);
        if(lain){ alasan = 'di BO trx ini fund method lain / udah kepasang dobel di buku — cek manual'; yakin = false; }
        else { alasan = 'nggak ada di BO tgl ' + tgl.slice(8) + (listD1 ? ' / ' + D1.slice(8) : '') + ' (Confirm) — cek ID / nominal / status di BO'; yakin = false; }
      }
      temuan.push({arah:'buku', user:y.user, amt:y.amt, tid:k ? k.tid : '', akun:y.akun, alasan, yakin, detail:`${y.tab} baris ${y.row}${y.jam ? ' · ' + y.jam : ''}${y.cs ? ' · ' + y.cs : ''}`, nama:y.nama});
    }
    const jelas = lewat + temuan.reduce((t, z) => t + (z.arah === 'buku' ? z.amt : -z.amt), 0);
    return {perId:true, temuan, selisih:s, sisa:s - jelas};
  }
  const kand = masuk.map(y => ({y, nilai:-y.amt, arah:'masuk'})).concat(keluar.map(y => ({y, nilai:y.amt, arah:'keluar'})));
  const pas = s ? bkSubset(kand, s) : [];
  for(const k of (pas || kand)) temuan.push({arah:k.arah === 'masuk' ? 'bo' : 'buku', user:k.y.user, amt:k.y.amt, tid:k.y.tid, akun:k.y.akun,
    alasan:(k.arah === 'masuk' ? alasanMasuk(k.y) : alasanKeluar(k.y)), yakin:!!pas, detail:'TID ' + k.y.tid});
  return {perId:false, temuan, selisih:s, sisa:s - (pas ? s : 0), ketemu:!!pas};
}
// v2.88.1: ID angka di buku kebaca "90,726" / "85,314,807,312" -> disamain ke BO "090726" (buang koma / titik / nol depan)
const bkIdK = v => { let x = String(v == null ? '' : v).trim().toLowerCase(); if(/^\d[\d.,\s]*$/.test(x)) x = x.replace(/[.,\s]/g, '').replace(/^0+/, ''); return x; };
function bkCocok(buku, bo){
  const m = new Map();
  bo.forEach(b => { const k = bkIdK(b.user) + '|' + b.amt; (m.get(k) || m.set(k, []).get(k)).push(b); });
  const bukuSaja = [];
  buku.forEach(x => { const l = m.get(bkIdK(x.user) + '|' + x.amt); if(l && l.length) l.shift(); else bukuSaja.push(x); });
  return {bukuSaja, boSaja:[...m.values()].flat()};
}
function bkRender(){
  const g = $('#bk-grid'), h = $('#bk-hasil'); if(!g || !h) return;
  const r = bkHasil; if(!r){ g.innerHTML = ''; h.innerHTML = ''; return; }
  const ok = x => x ? '<b style="color:#4ade80">✅ PAS</b>' : '<b style="color:#f87171">❌ NGGAK PAS</b>';
  const sgn = v => (v > 0 ? '+' : v < 0 ? '-' : '') + stRp(Math.abs(v));
  const kartu = (judul, sub, lines, pas, extra) => `<div class="st-c${pas ? '' : ' tot'}"><h4>${judul}</h4><small>${sub}</small>${lines.map(([a,b,kc]) => `<div class="ln${kc?' kc':''}"><span>${a}</span><b>${b}</b></div>`).join('')}<div class="ln"><span></span>${ok(pas)}</div>${extra||''}</div>`;
  let html = '';
  // v2.63.0: 🪙 COIN BUKU vs COIN LOG — kartu pertama (cek utama)
  const cb = r.cb, k = cb && cb.buku;
  if(k){
    const subCb = `COIN HISTORY!A3 (${slEsc(k.awalRef)} + UP / CUT − kolom bank) s/d ${slEsc(r.tgl)} vs Coin Log ${slEsc(clAwal(r.tgl).slice(5))} – ${slEsc(clAkhir(r.tgl).slice(5))}`;
    if(cb.nunggu) html += `<div class="st-c"><h4>🪙 COIN Buku vs Coin Log</h4><small>${subCb}</small><div class="ln"><span>Coin buku akhir</span><b>${clRp(k.akhir)}</b></div><div class="ln"><span>Coin Log</span><b>⏳ narik…</b></div></div>`;
    else if(cb.err || !cb.log) html += `<div class="st-c tot"><h4>🪙 COIN Buku vs Coin Log</h4><small>${subCb}</small><div class="ln"><span>Coin buku akhir</span><b>${clRp(k.akhir)}</b></div><div class="ln"><span>Coin Log</span><b style="color:#f87171">${cb.err ? '⚠ ' + slEsc(cb.err) : 'nggak ada transaksi di periode ini'}</b></div></div>`;
    else {
      const info = [];
      if(cb.jalan) info.push('⚠ Periode Coin Log belum selesai (s/d ' + slEsc(cb.z) + ') — angka masih berjalan.');
      if(k.mulai && r.tgl < k.mulai) info.push('⚠ Tanggal ini sebelum periode buku (mulai ' + slEsc(k.mulai) + ') — coin buku = coin awal ' + slEsc(k.awalRef) + '.');
      if(k.sampai && r.tgl > k.sampai) info.push('⚠ Buku belum ada baris tanggal ini (terakhir ' + slEsc(k.sampai) + ').');
      if(!cb.pas) info.push(Math.abs(cb.baru) <= BK_TOL
        ? `Selisih ${clRp(cb.selisih)} udah ada dari sebelum ${slEsc(r.tgl)} (bawaan hari sebelumnya) — gerak coin tanggal ini sendiri PAS. Cek tanggal sebelumnya.`
        : `Selisih baru muncul di ${slEsc(r.tgl)}: <b>${clRp(cb.baru)}</b> → cek UP / CUT CREDIT buku & Credit Log tipe nggak dikenal di bawah.`);
      if(k.topup.length) info.push('Top up di note ' + slEsc(k.awalRef) + ': ' + k.topup.map(t => slEsc(t.tgl.slice(5)) + ' ' + clRp(t.amt) + (t.ket ? ' (' + slEsc(t.ket) + ')' : '')).join(' · '));
      // v2.78.6: A3 buku ngitung SEMUA baris, tool cuma s/d tanggal ini -> tampilin baris tanggal sesudahnya yang ada nominalnya
      { const S = (r.sesudah || []).filter(x => x.coin), net = S.reduce((t, x) => t + x.coin, 0);
        if(S.length) info.push(`ℹ Baris buku tanggal <b>sesudah ${slEsc(r.tgl)}</b> (ikut dihitung A3 di sheet, nggak dihitung coin s/d ${slEsc(r.tgl)}): efek coin <b>${sgn(net)}</b> — `
          + S.slice(0, 15).map(x => slEsc(x.tab) + ' baris ' + x.row + ' ' + slEsc(x.dt.slice(5)) + (x.user ? ' ' + slEsc(x.user) : '') + ' ' + sgn(x.coin) + (x.A ? ' (UP/CUT)' : '')).join(' · ') + (S.length > 15 ? ' · …' : '')
          + ` → coin A3 sheet = coin s/d ${slEsc(r.tgl)} ${sgn(net)}.`); }
      if(k.gross) info.push(`ℹ Coin buku ikut A3 sheet: A3 ${clRp(k.a3)} − Gross Coin ${clRp(k.gross)} = coin buku semua baris ${clRp(k.a3 - k.gross)}` + (k.kor ? ` (hitungan script per baris beda ${sgn(-k.kor)}, dipakai angka sheet)` : '') + '.');
      else if(k.a3 != null && Math.abs(k.a3 - k.a3Hitung) > BK_TOL) info.push(`ℹ A3 buku ${clRp(k.a3)} ≠ hitungan script ${clRp(k.a3Hitung)} — rumus A3 di buku nggak nyakup semua baris / tab (script baca semua), atau ada baris tanpa tanggal.`);
      html += kartu('🪙 COIN Buku vs Coin Log', subCb,
        [['Coin buku akhir ' + slEsc(r.tgl.slice(5)), clRp(k.akhir)], ['Coin Log saldo akhir', `${clRp(cb.log.akhir)} <small style="color:#9a96c0">(${slEsc(cb.log.tAkhir.slice(5))})</small>`],
         ['Selisih (Buku − Coin Log)', sgn(Math.round(cb.selisih)), 1], ['Selisih awal hari (kemarin)', sgn(Math.round(cb.selisihAwal)), 1], ['Selisih baru tanggal ini', sgn(Math.round(cb.baru)), 1],
         ['Coin awal (' + slEsc(k.awalRef) + ' − top up sesudah ' + slEsc(r.tgl.slice(5)) + ')', clRp(k.awalTgl), 1]]
         .concat(k.topup.length ? [['Top up tanggal ini (note ' + slEsc(k.awalRef) + ')', sgn(k.topupHari), 1]] : [])
         .concat([['Gerak coin buku' + (k.topupHari ? ' + top up' : ''), sgn(Math.round(k.gerak + k.topupHari)), 1], ['Gerak Coin Log (saldo akhir − awal)', sgn(Math.round(cb.gerakLog)), 1]]),
        cb.pas, (info.length ? `<div class="hint" style="margin:6px 0 0">${info.join('<br>')}</div>` : '')
        + (!cb.pas && cb.rinci ? `<div class="hint" style="margin:8px 0 0;color:#e7e5ff"><b>🔎 Rincian selisih ${sgn(Math.round(cb.selisih))}:</b><br>`
          + (cb.rinci.length ? cb.rinci.slice(0, 30).map(x => `${x.amt > 0 ? '+' : '−'}${stRp(Math.abs(x.amt))} · <b>${slEsc(x.user || '-')}</b>${x.tid ? ' · TID ' + slEsc(x.tid) : ''}<br><small style="color:#9a96c0">${slEsc(x.ket)}</small>`).join('<br>') + (cb.rinci.length > 30 ? '<br>… ' + (cb.rinci.length - 30) + ' lagi' : '') : 'nggak ada transaksi nyebrang yang ketemu')
          + (cb.rinci.some(x => x.note) ? ` <button class="btn sm ghost" type="button" id="bk-note-copy" style="padding:0 8px;margin-top:4px">⧉ Salin note ID</button>` : '')
          + `<br>Total ${sgn(cb.rinciTot)} · <b style="color:${Math.abs(cb.selisih - cb.rinciTot) <= BK_TOL ? '#4ade80' : '#f87171'}">sisa ${sgn(Math.round(cb.selisih - cb.rinciTot))}${Math.abs(cb.selisih - cb.rinciTot) <= BK_TOL ? ' ✓ semua kejelasin (cuma beda tanggal, balik pas besok)' : ' belum kejelasin'}</b></div>` : ''));
    }
  }
  const iBank = html.length;   // v2.88.0: kartu per bank = Summary utama
  html += r.dep.map(x => kartu(slEsc(x.kunci), `Deposit · buku ${slEsc(x.tab || '-')}${x.akun ? ' (' + slEsc(x.akun) + ')' : ''} · BO ${slEsc(x.labels || '-')}`,
    [['BO Total Deposit', `${stRp(x.bo)} <small style="color:#9a96c0">(${formatRibuan(x.boN)||0})</small>`], ['Buku', `${stRp(x.buku)} <small style="color:#9a96c0">(${formatRibuan(x.bukuN)||0})</small>`], ['Selisih (Buku − BO)', sgn(x.buku - x.bo), 1]],
    x.pas, x.luar.length ? `<div class="hint" style="margin:6px 0 0">ℹ ${x.luar.length} baris tanpa User ID / kiri kanan impas (coin 0) nggak dihitung: Rp ${stRp(x.luar.reduce((s,y)=>s+y.amt,0))}</div>` : '')).join('');
  const wa = r.wd && r.wd.wdAdj, waAmt = wa ? wa.amt : 0;
  if(r.wd) html += kartu('Withdraw', 'buku: semua kolom angka minus · BO: Total Withdraw − WD yang di-adjust balik + Adj Withdraw',
    (r.wd.pgQh ? [['BO ' + r.wd.pgQh, stRp(r.wd.boPg != null ? r.wd.boPg : r.wd.bo)]].concat(r.wd.boLain ? [['+ BO WD manual / BOT (selain PG)', stRp(r.wd.boLain), 1], ['BO total', stRp(r.wd.bo)]] : []) : [['BO Total Withdraw', stRp(r.wd.bo)]]).concat(wa && !r.wd.pgQh ? [['− WD di-confirm lalu di-adjust balik (' + wa.n + ' trx)', stRp(waAmt), 1]] : [])
    .concat([[r.wd.tanpaAdj ? 'Adj Withdraw (di UP / CUT, nggak dihitung)' : '+ Adj Withdraw', stRp(r.wd.adj), 1], ['Buku', stRp(r.wd.buku)], ['Selisih (Buku − BO)', sgn(r.wd.sel), 1]]
    .concat(r.wd.cek && r.wd.cek.nyb.total ? [['🌙 Total nyebrang tengah malam', sgn(r.wd.cek.nyb.total), 1]] : [])
    .concat(r.wd.cek && r.wd.cek.nutupAmt ? [['🔁 Saling nutup per user (WD + adjustment)', sgn(r.wd.cek.nutupAmt), 1]] : [])
    .concat(r.wd.cek && (r.wd.cek.nyb.total || r.wd.cek.nutupAmt) ? [['Selisih setelah dihitung', sgn(Math.round(r.wd.cek.sisa)), 1]] : [])), r.wd.pas || r.wd.pasNyb,
    (r.wdAdjErr ? `<div class="hint" style="margin:6px 0 0;color:#f87171">WD yang di-adjust gagal dicek: ${slEsc(r.wdAdjErr)}</div>` : '')
    + (r.wd.pasNyb ? `<div class="hint" style="margin:6px 0 0;color:#4ade80">✓ PAS setelah dihitung WD nyebrang tengah malam / saling nutup per user.</div>` : '')
    + (wa && wa.pakai.length ? `<div class="hint" style="margin:6px 0 0">ℹ ${wa.pakai.length} WD di-confirm lalu di-adjust balik ke member (Rp ${stRp(wa.pakai.reduce((s, y) => s + y.amt, 0))}) nggak dihitung selisih: ` + wa.pakai.slice(0, 8).map(y => slEsc(y.user) + ' ' + stRp(y.amt) + (y.netral ? ' (dikembalikan + tarik manual)' : y.hariIni ? '' : ' (WD kemarin)')).join(' · ') + (wa.pakai.length > 8 ? ' · …' : '') + '</div>' : '')
    + (wa && wa.pairs.length > wa.pakai.length ? `<div class="hint" style="margin:4px 0 0">✓ ${wa.pairs.length - wa.pakai.length} refund WD udah dicatat di UP / CUT CREDIT buku — dihitung normal.</div>` : '')
    + (r.wd.per.length ? `<div class="hint" style="margin:6px 0 0">Buku: ${r.wd.per.map(y => slEsc(y.kunci) + ' ' + stRp(y.wd)).join(' · ')}</div>` : '')
    + (r.wd.tanpaAdj ? `<div class="hint" style="margin:4px 0 0">Adj Withdraw ${stRp(r.wd.adj)} nggak ada di kolom WD buku (biasanya tarik WD pending, dicatat di UP / CUT CREDIT) — dicek di kartu Coin.</div>` : ''));
  if(r.promo) html += kartu('Promotion', 'buku: ALL PROMOTION + ALL BONUS (UP / CUT CREDIT) · BO: Total Promotion − Cancel',
    [['BO Total Promotion', stRp(r.promo.bo)], ['− Cancel Promotion', stRp(r.promo.cancel), 1], ['Buku', r.promo.ada ? stRp(r.promo.buku) : '<span style="color:#f87171">nggak ada barisnya</span>'], ['Selisih (Buku − BO)', sgn(r.promo.buku - (r.promo.bo - r.promo.cancel)), 1]], r.promo.pas);
  if(r.rebate) html += kartu('Rebate', 'buku: baris REBATE (UP / CUT CREDIT) · BO: Total Commission Rebate',
    [['BO Commission Rebate', clRp(r.rebate.bo)], ['Buku', r.rebate.ada ? stRp(r.rebate.buku) : '<span style="color:#f87171">nggak ada barisnya</span>'], ['Selisih (Buku − BO)', sgn(Math.round(r.rebate.buku - r.rebate.bo)), 1]], r.rebate.pas);
  if(r.reff) html += kartu('Reff Comm', 'buku: baris BONUS REFFERAL (UP / CUT CREDIT) · BO: Total Reff Comm',
    [['BO Reff Comm', clRp(r.reff.bo)], ['Buku', r.reff.ada ? stRp(r.reff.buku) : '<span style="color:#f87171">nggak ada barisnya</span>'], ['Selisih (Buku − BO)', sgn(Math.round(r.reff.buku - r.reff.bo)), 1]], r.reff.pas);
  // v2.88.2: kartu ADJUSTMENT — BO Manual Adjustment (debit + / credit −) vs UP / CUT CREDIT buku, per ID
  { const Aj = r.wdAdj && r.coinH ? bkAdjHitung(r) : null, S = r.adjSum || {dep:0, wd:0};
    const adaAdj = (Aj && (Aj.L.length || Aj.tarikL.length)) || S.dep || S.wd || (r.coinH && r.coinH.upcut && r.coinH.upcut.length);
    if(adaAdj){
      const L = [];
      if(Aj){
        L.push(['BO Manual Adjustment (ber-ID, net)', sgn(Aj.tBo)], ['Buku UP / CUT CREDIT (ber-ID)', sgn(Aj.tBk)], ['Selisih (Buku − BO)', sgn(Aj.tBk - Aj.tBo), 1]);
        if(Aj.ada.length + Aj.nyb.length) L.push(['ID kejelasin (ada di bagian lain / beda tanggal)', (Aj.ada.length + Aj.nyb.length) + ' ID', 1]);
        if(Aj.tarikL.length) L.push(['Balikin saldo (nggak perlu diinput)', Aj.tarikL.length + ' trx', 1]);
        L.push(['ID selisih', Aj.beda.length ? '<span style="color:#f87171">' + Aj.beda.length + ' ID</span>' : '0', 1]);
      }
      L.push(['BO Summary Adj Deposit', stRp(S.dep), 1], ['BO Summary Adj Withdraw', stRp(S.wd), 1]);
      html += kartu('Adjustment', 'BO Manual Adjustment (debit + / credit −) vs UP / CUT CREDIT buku per ID · selain promo / rebate', L, Aj ? !Aj.beda.length : false,
        Aj ? (Aj.beda.length ? '<div class="hint" style="margin:6px 0 0">ID-nya di bagian 🧾 Adjustment per ID di bawah.</div>' : '') : r.wdAdjErr ? `<div class="hint" style="margin:6px 0 0;color:#f87171">⚠ ${slEsc(r.wdAdjErr)}</div>` : '<div class="hint" style="margin:6px 0 0">⏳ narik adjustment BO…</div>');
    }
  }
  const kartuBank = html.slice(iBank);
  if(r.coinH) html += kartu('Coin harian', 'rumus coin buku (UP / CUT − kolom bank) tanggal ini vs BO Transaction Summary',
    [['Buku (coin ±)', sgn(Math.round(r.coinH.buku))], ['BO (coin ±)', sgn(Math.round(r.coinH.bo))], ['Selisih (Buku − BO)', sgn(Math.round(r.coinH.selisih)), 1],
     ['UP / CUT lain buku', sgn(r.coinH.adjBuku), 1], ['Adj Deposit BO', sgn(Math.round(r.coinH.adjBO)), 1]].concat(r.coinH.lain ? [['Winlose / Reff / Bonus Credit BO', stRp(r.coinH.lain), 1]] : [])
     .concat(r.coinH.nyb ? [['− 🌙 WD nyebrang tengah malam', sgn(r.coinH.nyb), 1], ['Selisih setelah nyebrang', sgn(Math.round(r.coinH.sisaNyb)) + (Math.abs(r.coinH.sisaNyb) <= BK_TOL ? ' ✓' : ''), 1]] : [])
     .concat((r.coinH.cum || []).map(x => ['Kumulatif ' + x.awal.slice(5) + ' s/d ' + x.z.slice(5) + ' (Buku − BO)', sgn(Math.round(x.selisih)) + (Math.abs(x.selisih) <= BK_TOL ? ' ✓' : '')])), r.coinH.pas,
    r.coinH.nyb && Math.abs(r.coinH.sisaNyb) <= BK_TOL ? `<div class="hint" style="margin:6px 0 0;color:#4ade80">✓ PAS setelah dihitung WD nyebrang tengah malam (${sgn(r.coinH.nyb)}) — detail di kartu Withdraw / tabel 🌙.</div>`
    : r.coinH.cum && r.coinH.pas && !r.coinH.harian ? `<div class="hint" style="margin:6px 0 0">Harian beda ${sgn(Math.round(r.coinH.selisih))}, tapi kumulatif PAS → ada adjustment / refund yang dicatat beda tanggal di buku vs BO (mis. tarik tgl 1, refund tgl 2). Aman.</div>`
    : r.coinH.cumErr ? `<div class="hint" style="margin:6px 0 0;color:#f87171">Kumulatif gagal dicek: ${slEsc(r.coinH.cumErr)}</div>` : '');
  if(r.coin) html += kartu('Coin (Credit Log ber-ID)', 'BO Credit Logs ' + slEsc(clAwal(r.tgl).slice(5)) + ' – ' + slEsc(clAkhir(r.tgl).slice(5)) + ' · tipe di luar Deposit / WD / Promotion / Reach To / Rebate / Adjustment',
    [['Credit Log ber-ID', `${formatRibuan(r.coin.cl.length)||0} trx`], ['Tipe nggak dikenal', `${r.coin.aneh.length}`, 1]], !r.coin.aneh.length);
  else if(r.coinErr) html += `<div class="st-c tot"><h4>Coin (Credit Log)</h4><small style="color:#f87171">⚠ ${slEsc(r.coinErr)}</small></div>`;
  const detHtml = html;
  // ---- rincian ----
  const salah = r.dep.filter(x => !x.pas);
  const semuaPas = !salah.length && (!cb || cb.nunggu || !cb.log || cb.pas) && (!r.coinH || r.coinH.pas) && (!r.wd || r.wd.pas || r.wd.pasNyb) && (!r.promo || r.promo.pas) && (!r.rebate || r.rebate.pas) && (!r.reff || r.reff.pas) && (!r.coin || !r.coin.aneh.length);
  // v2.63.0: status COIN vs Coin Log ditaruh paling atas
  let out = '';
  if(cb && !cb.nunggu && cb.log) out += cb.pas
    ? `<div class="sl-ok">✅ COIN buku ${slEsc(r.tgl)} = Coin Log (${clRp(cb.log.akhir)})</div>`
    : `<div class="sl-ok" style="color:#f87171;border-color:#f87171">❌ COIN buku ${slEsc(r.tgl)} beda sama Coin Log: selisih ${sgn(Math.round(cb.selisih))}${Math.abs(cb.baru) > BK_TOL ? ' (baru di tanggal ini ' + sgn(Math.round(cb.baru)) + ')' : ' (bawaan hari sebelumnya)'}</div>`;
  if(semuaPas) out += `<div class="sl-ok">✓ Semua pas — buku ${slEsc(r.tgl)} sama dengan BO.</div>`;
  // v2.74.0: Coin Log vs BO per TID
  if(r.logBOErr) out += `<div class="hint" style="color:#f87171;margin:10px 0 0">⚠ Coin Log vs BO per TID gagal: ${slEsc(r.logBOErr)}</div>`;
  else if(r.logBO){
    const L = r.logBO, MX = 300;
    const ada = L.logLebih.length || L.boLebih.length || L.beda.length;
    out += `<div class="${ada ? 'hint' : 'sl-ok'}" style="margin:10px 0 0">🪙 Coin Log vs BO per TID (${slEsc(clAwal(r.tgl).slice(5))} – ${slEsc(clAkhir(r.tgl).slice(5))} vs BO Transaction Date ${slEsc(r.tgl)}): Coin Log ${formatRibuan(L.nLog)} trx · BO ${formatRibuan(L.nBO)} trx`
      + (ada ? ` · <b style="color:#fbbf24">Coin Log lebih ${L.logLebih.length} (${sgn(L.logAmt)})</b> · <b style="color:#f87171">BO lebih ${L.boLebih.length} (${sgn(L.boAmt)})</b>${L.beda.length ? ' · nominal beda ' + L.beda.length : ''}` : ' · ✓ semua TID cocok') + ' <small style="color:#9a96c0">(promo / reach to / rebate / reff dicek lewat total)</small></div>';
    if(ada){
      const rows = []
        .concat(L.logLebih.slice(0, MX).map(x => `<tr><td>Coin Log lebih</td><td class="m">${slEsc(x.tid)}</td><td>${slEsc(x.tipe)} · ${x.arah}</td><td class="n">${stRp(x.amt)}</td><td class="m" style="font-size:11px">${slEsc(x.t)} · oleh ${slEsc(x.by || '-')}</td></tr>`))
        .concat(L.boLebih.slice(0, MX).map(x => `<tr><td style="color:#f87171">BO lebih</td><td class="m">${slEsc(x.user || '-')}</td><td>${slEsc(x.fm)} · ${x.debit ? 'Debit' : 'Credit'}</td><td class="n">${stRp(x.debit || x.credit)}</td><td class="m" style="font-size:11px">TID ${slEsc(x.tid)} · confirm ${slEsc(x.conf)}</td></tr>`))
        .concat(L.beda.slice(0, MX).map(x => `<tr><td style="color:#f87171">${x.dobel ? 'Coin Log dobel ×' + x.dobel : 'Nominal beda'}</td><td class="m">${slEsc(x.user || x.tid)}</td><td>${slEsc(x.tipe)} · ${slEsc(x.fm)}</td><td class="n">${stRp(x.log)} vs ${stRp(x.bo)}</td><td class="m" style="font-size:11px">TID ${slEsc(x.tid)} · ${slEsc(x.t)}</td></tr>`));
      out += `<div class="st-bar"><span class="hint" style="margin:0">Coin Log lebih = TID (biasanya trx kemarin, confirm hari ini) · BO lebih = ID member (biasanya confirm-nya lewat jam Coin Log, masuk Coin Log besok).</span><span class="grow"></span><button class="btn sm" type="button" id="bk-copy-log">⧉ Salin</button></div><div class="am-box"><table class="sl-tb"><thead><tr><th>Jenis</th><th>TID / ID</th><th>Tipe</th><th style="text-align:right">Nominal</th><th>Detail</th></tr></thead><tbody>${rows.join('')}</tbody></table></div>`;
      if(Math.max(L.logLebih.length, L.boLebih.length) > MX) out += `<div class="hint" style="margin:4px 0 0;color:#fbbf24">⚠ Ditampilin max ${MX} per jenis.</div>`;
      r.salinLog = L.logLebih.map(x => ['Coin Log lebih', x.tid, stRp(x.amt), x.tipe + ' ' + x.arah, x.t].join('\t'))
        .concat(L.boLebih.map(x => ['BO lebih', x.user || '-', stRp(x.debit || x.credit), x.fm + ' ' + (x.debit ? 'Debit' : 'Credit'), 'TID ' + x.tid + ' ' + x.conf].join('\t')))
        .concat(L.beda.map(x => [x.dobel ? 'Coin Log dobel' : 'Nominal beda', x.user || x.tid, stRp(x.log) + ' vs ' + stRp(x.bo), x.tipe, 'TID ' + x.tid].join('\t'))).join('\n');
    }
  } else if(cb && cb.log && !cb.pas) out += `<div class="hint" style="margin:10px 0 0">⏳ Coin Log vs BO per TID — nunggu…</div>`;
  const baris = [];
  const kTemu = z => z.arah === 'id' ? '<span class="k" style="color:#fbbf24">🔁 ID beda (saling nutup)</span>' : z.arah === 'beda' ? '<span class="k" style="color:#f87171">Nominal beda</span>'
    : `<span class="k" style="color:${z.arah === 'bo' ? '#fbbf24' : '#f87171'}">${z.nyebrang ? '🌙 Nyebrang tengah malam' : z.arah === 'bo' ? 'Ada di BO · buku nggak' : 'Ada di buku · BO nggak'}${z.yakin ? '' : ' <small style="display:inline;color:#9a96c0">(kandidat)</small>'}</span>`;
  salah.forEach(x => {
    if(x.err){ out += `<div class="hint" style="color:#f87171;margin:10px 0 0">⚠ ${slEsc(x.kunci)}: cari ID gagal — ${slEsc(x.err)}</div>`; return; }
    if(x.cariJalan){ out += `<div class="hint" style="margin:10px 0 0">⏳ ${slEsc(x.kunci)}: nyari ID selisih…</div>`; return; }
    if(x.qhErr) out += `<div class="hint" style="color:#f87171;margin:10px 0 0">⚠ ${slEsc(x.kunci)}: cek per TID qrishoki gagal — ${slEsc(x.qhErr)}</div>`;
    if(x.qh){
      const q = x.qh, n = q.qhSaja.length + q.boSaja.length + q.beda.length;
      out += n ? `<div class="hint" style="margin:10px 0 0;color:#fbbf24">🔎 ${slEsc(x.kunci)} per TID: ${n} trx beda — ${[...q.qhSaja.map(z => z.user + ' ' + stRp(z.amt)), ...q.boSaja.map(z => z.user + ' ' + stRp(z.amt)), ...q.beda.map(z => z.b.user + ' ' + stRp(z.q.amt) + '≠' + stRp(z.b.amt))].map(slEsc).map(t => '<b>' + t + '</b>').join(' · ')}</div>`
        : `<div class="hint" style="margin:10px 0 0">🔎 ${slEsc(x.kunci)} per TID: qrishoki & BO cocok semua → selisih dari total yang diinput di buku.</div>`;
      q.qhSaja.forEach(z => baris.push([x.kunci, '<span class="k" style="color:#f87171">Qrishoki ada · BO nggak</span>', z.user, z.amt, 'TID ' + slEsc(z.asli || z.tid || '-'), '', z.ref || '', '']));
      q.boSaja.forEach(z => baris.push([x.kunci, '<span class="k" style="color:#fbbf24">BO ada · qrishoki nggak</span>', z.user, z.amt, 'TID ' + slEsc(z.asli || z.tid || '-'), '', z.ref || '', '']));
      q.beda.forEach(z => baris.push([x.kunci, '<span class="k" style="color:#f87171">Nominal beda</span>', z.b.user, z.b.amt, 'TID ' + slEsc(z.b.asli || z.b.tid) + ' · qrishoki ' + stRp(z.q.amt), '', z.b.ref || '', '']));
    }
    const c = x.cari;
    if(!c){ if(!x.bo) out += `<div class="hint" style="margin:10px 0 0">${slEsc(x.kunci)}: nggak ada di BO — selisih ${sgn(x.buku - x.bo)}, cek kolom buku.</div>`; return; }
    if(!c.perId){
      out += c.ketemu
        ? `<div class="sl-ok" style="color:#fbbf24;border-color:#fbbf24">🔎 ${slEsc(x.kunci)} selisih ${sgn(c.selisih)} ketemu: ${c.temuan.map(z => '<b>' + slEsc(z.user) + ' ' + stRp(z.amt) + '</b>').join(', ')} — trx nyebrang tengah malam (BO hitung per tanggal confirm).</div>`
        : `<div class="hint" style="margin:10px 0 0;color:#f87171">🔎 ${slEsc(x.kunci)} selisih ${sgn(c.selisih)}: ${c.temuan.length ? 'trx nyebrang tengah malam nggak ada yang jumlahnya pas — di tabel cuma kandidat.' : 'nggak ada trx nyebrang tengah malam.'} Buku nyatet total (bukan per ID) → kemungkinan salah input total di buku, cek manual.</div>`;
    } else {
      out += `<div class="hint" style="margin:10px 0 0">🔎 ${slEsc(x.kunci)} selisih ${sgn(c.selisih)}: ${c.temuan.length} baris beda${Math.round(c.sisa) ? ' · sisa belum kejelasin ' + sgn(c.sisa) : ' · semua kejelasin'}.</div>`;
      if(!c.temuan.length) out += `<div class="hint">${slEsc(x.kunci)}: semua ID + nominal cocok, tapi total beda — cek nominal salah kolom.</div>`;
    }
    c.temuan.forEach(z => baris.push([x.kunci, kTemu(z) + `<br><small style="color:#c9c6e6">${slEsc(z.alasan)}</small>`, z.user, z.amt, slEsc(z.detail || ''), z.akun || '', z.nama || '', z.alasan]));
  });
  // v2.71.0: rincian WD per ID + nyebrang tengah malam
  if(r.wd && !r.wd.pas){
    const w = r.wd, c = w.cek, MAX = 400, sgnN = (v, n) => sgn(v) + (n ? ' (' + formatRibuan(n) + ' trx)' : '');
    if(w.cekErr) out += `<div class="hint" style="color:#f87171;margin:10px 0 0">⚠ Withdraw: cek per ID gagal — ${slEsc(w.cekErr)}</div>`;
    else if(!c) out += `<div class="hint" style="margin:10px 0 0">⏳ Withdraw nggak pas — lagi dicek per ID…</div>`;
    else {
      const n = c.nyb, p = c.pg;
      out += `<div class="${Math.round(c.sisa) ? 'hint' : 'sl-ok'}" style="margin:10px 0 0">💸 Withdraw selisih ${sgn(w.sel)}${n.total ? ` − 🌙 nyebrang tengah malam ${sgn(n.total)}` : ''}${c.nutupAmt ? ` − 🔁 saling nutup per user ${sgn(c.nutupAmt)}` : ''}${n.total || c.nutupAmt ? ` = <b>${sgn(Math.round(c.sisa))}</b>` : ''}${Math.round(c.sisa) ? ' · sisa belum kejelasin' : ' ✅ PAS (cuma beda tanggal buku vs BO)'}</div>`;
      // total nyebrang tengah malam (semua, dipakai atau nggak)
      const tl = [];
      if(n.keluar || n.masuk) tl.push(`WD manual / BOT: ada di buku tgl ${slEsc(r.tgl.slice(8))}, BO hitung tanggal lain <b>${stRp(n.keluar)}</b> (${n.nKeluar} trx) · BO hitung tgl ${slEsc(r.tgl.slice(8))}, buku catat tanggal lain <b>${stRp(n.masuk)}</b> (${n.nMasuk} trx) → ${sgn(n.keluar - n.masuk)} ✓ dipakai`);
      if(p.nMasuk || p.nKeluar) tl.push(`WD PG (QRISHOKI): Transaction Date hari ini, confirm besok <b>${stRp(p.keluar)}</b> (${formatRibuan(p.nKeluar)} trx) · Transaction Date kemarin, confirm hari ini <b>${stRp(p.masuk)}</b> (${formatRibuan(p.nMasuk)} trx) → ${sgn(p.nyb)} `
        + (p.pakaiTrx ? '✓ dipakai (buku PG nyatet per tanggal transaksi)' : p.selisih ? '— nggak dipakai (buku PG nyatet per tanggal confirm, selisih jadi makin jauh)' : '— nggak dipakai (buku PG udah sama dengan BO per tanggal confirm)'));
      if(!c.pg.adaD1) tl.push('⚠ Besok belum ada data BO — WD yang di-confirm besok belum kehitung.');
      if(tl.length) out += `<div class="hint" style="margin:6px 0 0">🌙 <b>Total nyebrang tengah malam</b><br>${tl.join('<br>')}</div>`;
      const cLog = n.keluarLog - n.masukLog;
      if(n.keluarLog || n.masukLog) out += `<div class="hint" style="margin:4px 0 0">🪙 Efek WD nyebrang ke COIN buku vs Coin Log tgl ${slEsc(r.tgl.slice(8))}: <b>${sgn(cLog)}</b>${n.keluarLog ? ' (buku udah nyatet, Coin Log baru besok ' + stRp(n.keluarLog) + ')' : ''}${n.masukLog ? ' (Coin Log udah masuk, buku baru nyatet besok ' + stRp(n.masukLog) + ')' : ''} — balik pas di tanggal berikutnya.${r.cb && r.cb.log && !r.cb.pas ? ' Selisih COIN ' + sgn(Math.round(r.cb.selisih)) + ' − ' + sgn(cLog) + ' = sisa <b>' + sgn(Math.round(r.cb.selisih - cLog)) + '</b>' : ''}</div>`;
      if(p.boN || p.buku) out += `<div class="hint" style="margin:6px 0 0;${p.selisih && !(p.pakaiTrx && !p.selTrx) ? 'color:#f87171' : ''}">${!p.selisih ? '✓' : p.pakaiTrx && !p.selTrx ? '🌙' : '❌'} WD Payment Gateway (QRISHOKI): buku ${slEsc(p.kunci.join(' + ') || '-')} Rp ${stRp(p.buku)} vs BO confirm hari ini ${formatRibuan(p.boN)} trx Rp ${stRp(p.bo)} · selisih ${sgn(p.selisih)}${p.pakaiTrx ? ` · per tanggal transaksi (BO ${stRp(p.bo - p.masuk + p.keluar)}) selisih ${sgn(p.selTrx)}` : ''}${p.selisih && !(p.pakaiTrx && !p.selTrx) ? ' — buku nyatet total, cek manual' : ''}</div>`;
      const T = c.temuan;
      T.slice(0, MAX).forEach(z => baris.push([z.bagian, kTemu(z) + `<br><small style="color:#c9c6e6">${slEsc(z.alasan)}</small>`, z.user, Math.abs(z.amt), slEsc(z.detail || ''), z.akun || '', z.nama || '', z.alasan]));
      if(T.length > MAX) out += `<div class="hint" style="margin:6px 0 0;color:#fbbf24">⚠ Withdraw: ${T.length} baris beda, ditampilin ${MAX} — kemungkinan tanggal / tab buku nggak sesuai.</div>`;
      const nT = c.tanpaId.reduce((t, y) => t + y.amt, 0);
      if(c.tanpaId.length) out += `<div class="hint" style="margin:6px 0 0">ℹ Withdraw: ${c.tanpaId.length} baris minus di buku tanpa User ID (Rp ${stRp(nT)}) — ikut total tapi nggak bisa dicocokin: ` + c.tanpaId.slice(0, 10).map(y => `${slEsc(y.tab)} baris ${y.row} Rp ${stRp(y.amt)}`).join(' · ') + (c.tanpaId.length > 10 ? ' · …' : '') + '</div>';
    }
  }
  if(r.coinH && (!r.coinH.pas || (cb && cb.log && !cb.pas))){
    const pas = r.coin ? bkPasangAdj(r.coinH.upcut, r.wdAdj ? r.coin.cl.filter(y => !r.wdAdj.tid.has(y.tid)) : r.coin.cl, r.wdAdj ? (r.wdAdj.adj || []).filter(y => !r.wdAdj.tid.has(y.tid)) : null) : null;
    const nOk = u => !!(r.netUser && r.netUser.ok.has(String(u == null ? '' : u).trim().toLowerCase()));
    const lewatU = new Set();
    // v2.78.2: baris UP / CUT buku & Credit Log adjustment per entri nggak ditampilin lagi -> lihat Adjustment per USER ID
    const nutupU = [...new Set([...lewatU, ...((r.wd.cek && r.wd.cek.nutup) || []).map(z => z.user)])];
    if(nutupU.length) out += `<div class="hint" style="margin:10px 0 0">🔁 PAS per user (total WD + Manual Adjustment + UP / CUT buku sama dengan BO) — nggak masuk tabel: ${nutupU.map(u => { const x = r.netUser.net[String(u).toLowerCase()]; return '<b>' + slEsc(u) + '</b>' + (x ? ' ' + sgn(x.buku) : ''); }).join(' · ')}</div>`;
    if(pas && pas.cocok) out += `<div class="hint" style="margin:10px 0 0">✓ ${pas.cocok} UP / CUT CREDIT buku cocok sama Manual Adjustment (Transaction New Record) / Credit Log (ID / nominal) — nggak masuk tabel.</div>`;
  }
  // v2.78.0 (konsep BOOK SELISIH): Manual Adjustment per USER ID — total BO (debit + / credit −) vs total UP / CUT CREDIT buku
  if(r.wdAdj && r.coinH){
    const {beda, nyb, tarikL, tBo, tBk, ada} = bkAdjHitung(r);
    if(tarikL.length) out += `<div class="hint" style="margin:6px 0 0">↩ ${tarikL.length} Adjustment balikin saldo (tarik setelah WD reject / WD pending / refund) — nggak perlu diinput, nggak dihitung: ${tarikL.slice(0, 12).map(a => '<b>' + slEsc(a.user) + '</b> ' + (a.debit ? '+' + stRp(a.debit) : '−' + stRp(a.credit)) + ' <small style="color:#9a96c0">' + slEsc(String(a.notes || '').slice(0, 40)) + '</small>').join(' · ')}${tarikL.length > 12 ? ' · …' : ''}</div>`;
    const cl = (r.coin && r.coin.cl) || [], diLog = t => { const y = t && cl.find(z => z.tid === t); return y ? 'Coin Log ✓' : 'Coin Log ✗'; };
    r.adjRingkas = {beda, nyb, tarikL, tBo, tBk, ada};
    out += `<div class="${beda.length ? 'hint' : 'sl-ok'}" style="margin:10px 0 0${beda.length ? ';color:#fbbf24' : ''}">⚖ <b>Adjustment per USER ID</b> · BO ${sgn(tBo)} · BUKU ${sgn(tBk)} · selisih ${sgn(tBo - tBk)} — ${beda.length ? beda.length + ' ID beda: ' + beda.map(x => '<b>' + slEsc(x.user) + ' ' + sgn(x.bo - x.buku) + '</b>').join(' · ') : 'semua ID PAS ✅'}</div>`
      + (nyb.length ? `<div class="hint" style="margin:4px 0 0">🌙 Adjustment nyebrang tanggal (BO tgl ini, buku catat tgl lain) — nggak dihitung: ${nyb.map(slEsc).join(' · ')}</div>` : '');
    beda.forEach(x => {
      const tid = (x.tBo.join(' ').match(/TID (\S+)/g) || []).map(t => t.slice(4));
      baris.push(['ADJ', `<span class="k" style="color:${x.buku ? '#f87171' : '#fbbf24'}">${!x.buku ? 'Adjustment BO · buku nggak' : !x.bo ? 'UP / CUT buku · BO nggak' : 'Total per ID beda'}</span><br><small style="color:#9a96c0">BO ${sgn(x.bo)} · BUKU ${sgn(x.buku)}${tid.length ? ' · ' + tid.map(diLog).join(', ') : ''}</small>`,
        x.user, Math.abs(x.bo - x.buku), 'BO: ' + slEsc(x.tBo.join(', ') || '-') + ' · BUKU: ' + slEsc(x.tBuku.join(', ') || '-'), '', '']);
    });
  }
  if(r.coin) r.coin.aneh.forEach(y => baris.push(['COIN', `<span class="k" style="color:#fbbf24">Credit Log tipe nggak dikenal</span><br><small style="color:#9a96c0">${slEsc(y.tipe)} · ${y.arah}</small>`, '', y.amt, 'ID ' + slEsc(y.tid) + ' · ' + slEsc(y.t), '', 'oleh ' + y.by]));
  if(baris.length){
    out += `<div class="st-bar"><span class="hint" style="margin:0">${baris.length} baris selisih. Salin = Bagian · ID · Nominal · Keterangan · Detail.</span><span class="grow"></span><button class="btn sm" type="button" id="bk-copy">⧉ Salin selisih</button></div>
    <div class="am-box"><table class="sl-tb"><thead><tr><th>#</th><th>Bagian</th><th>Keterangan</th><th>ID Member</th><th style="text-align:right">Nominal</th><th>Detail</th><th>Rekening</th><th>Nama / Info</th></tr></thead><tbody>`
    + baris.map((x,i) => `<tr><td>${i+1}</td><td>${slEsc(x[0])}</td><td>${x[1]}</td><td class="m">${slEsc(x[2]||'-')}</td><td class="n">${stRp(x[3])}</td><td class="m" style="font-size:11px">${x[4]}</td><td class="m" style="font-size:11px;color:#9a96c0">${slEsc(x[5]||'-')}</td><td style="font-size:11px;color:#9a96c0">${slEsc(x[6]||'-')}</td></tr>`).join('')
    + '</tbody></table></div>';
    r.salin = baris.map(x => [x[0], x[2] || '-', stRp(x[3]), x[7] || x[1].replace(/<br>/g,' · ').replace(/<[^>]+>/g,''), String(x[4]).replace(/<[^>]+>/g,'')].join('\t')).join('\n');
  } else r.salin = '';
  const luar = r.dep.flatMap(x => x.luar.map(y => Object.assign({k:x.kunci}, y)));
  if(luar.length) out += `<div class="hint" style="margin:12px 0 0">ℹ Baris buku tanpa User ID / kiri kanan impas (nggak dihitung deposit): ` + luar.map(y => `${slEsc(y.k)} · ${slEsc(y.tab)} baris ${y.row} · ${y.impas ? 'kiri kanan (coin 0) · ' + slEsc(y.user || '-') : slEsc(y.nama || '-')} · Rp ${stRp(y.amt)}`).join(' · ') + '</div>';
  if(r.coin && r.coin.cl.length) out += `<div class="hint" style="margin:8px 0 0">Credit Log ${slEsc(clAwal(r.tgl))} – ${slEsc(clAkhir(r.tgl))}: ` + Object.entries(r.coin.cl.reduce((m,y) => { const k = y.tipe; m[k] = m[k] || [0,0]; m[k][0] += y.amt; m[k][1]++; return m; }, {})).map(([k,v]) => `${slEsc(k)} ${formatRibuan(v[1])} trx Rp ${stRp(v[0])}`).join(' · ') + '</div>';
  if(r.coin && r.coin.buku.length) out += `<div class="hint" style="margin:4px 0 0">UP / CUT CREDIT buku ${slEsc(r.tgl)} (selain promo / rebate): ` + r.coin.buku.map(y => `${slEsc(y.tab)} baris ${y.row} · ${slEsc(y.teks || '-')} · ${y.amt < 0 ? '-' : ''}Rp ${stRp(Math.abs(y.amt))}`).join(' · ') + '</div>';
  // v2.80.0: tampilan ringkas (BO vs BUKU per ID · total coin · gabungan · TID vs BO), detail lama dilipat
  g.innerHTML = '';
  h.innerHTML = bkRingkas(r, kartuBank) + `<details id="bk-det" style="margin-top:14px"${bkDetBuka ? ' open' : ''}><summary style="cursor:pointer;color:#9a96c0">▸ Detail lengkap (coin harian, Credit Log, tabel lama)</summary><div class="st-grid" style="margin-top:10px">${detHtml}</div>${out}</details>`;
  const det = $('#bk-det'); if(det) det.addEventListener('toggle', () => { bkDetBuka = det.open; });
}
let bkDetBuka = false;
// v2.81.2: Adjustment per USER ID (dipakai render & pencarian ID). ada = ID yang ketemu di BO / buku bagian lain (ID + nominal) -> PAS
function bkAdjHitung(r){
  const sgn = v => (v > 0 ? '+' : v < 0 ? '-' : '') + stRp(Math.abs(v));
  const low = v => String(v == null ? '' : v).trim().toLowerCase(), m = {};
  const ambil = u => m[low(u)] || (m[low(u)] = {user:u, bo:0, buku:0, tBo:[], tBuku:[]});
  (r.wdAdj.adj || []).filter(a => a.user && !r.wdAdj.tid.has(a.tid) && (!/bronze|bonus|promo/i.test(a.notes || '') || (r.coinH.upcut || []).some(y => low(y.user) === low(a.user) && y.amt === (a.debit || 0) - (a.credit || 0))) && !BK_ADJ_TARIK.test(a.notes || '') && !(r.wdBalikTid && r.wdBalikTid.has(String(a.tid)))).forEach(a => { const x = ambil(a.user), v = (a.debit || 0) - (a.credit || 0); x.bo += v; x.tBo.push((v < 0 ? '−' : '+') + formatRibuan(Math.abs(v)) + (a.tid ? ' TID ' + a.tid : '')); });
  const adjBO = (r.wdAdj.adj || []).filter(a => a.user && !r.wdAdj.tid.has(a.tid)), adaAdj = y => adjBO.some(a => low(a.user) === low(y.user) && ((a.debit || 0) - (a.credit || 0)) === y.amt);
  (r.coinH.upcut || []).filter(y => y.user && !/pending/i.test(y.teks || '') && !(r.upcutGab && r.upcutGab.has(y)) && (!/bronze|bonus|promo/i.test(y.teks || '') || adaAdj(y))).forEach(y => { const x = ambil(y.user); x.buku += y.amt; x.tBuku.push((y.amt < 0 ? '−' : '+') + formatRibuan(Math.abs(y.amt)) + ' (' + y.tab + ' baris ' + y.row + ')'); });
  const L = Object.values(m), tBo = L.reduce((t, x) => t + x.bo, 0), tBk = L.reduce((t, x) => t + x.buku, 0);
  const tarikL = (r.wdAdj.adj || []).filter(a => a.user && !r.wdAdj.tid.has(a.tid) && (BK_ADJ_TARIK.test(a.notes || '') || (r.wdBalikTid && r.wdBalikTid.has(String(a.tid)))));
  let beda = L.filter(x => Math.abs(x.bo - x.buku) > BK_TOL);
  const nyb = [];
  beda = beda.filter(x => {
    const d = x.bo - x.buku, lain = (r.upcutLain || []).filter(y => low(y.user) === low(x.user) && !/bronze|bonus|promo/i.test(y.teks || ''));
    const k = lain.find(y => Math.abs(y.amt - d) <= BK_TOL) || (lain.length && Math.abs(lain.reduce((t, y) => t + y.amt, 0) - d) <= BK_TOL ? lain[0] : null);
    if(k){ nyb.push(x.user + ' ' + sgn(d) + ' (buku tgl ' + k.tglBuku.slice(8) + ')'); return false; }
    return true;
  });
  // ID + nominal ada di BO / buku bagian lain (QRISHOKI, WD, bank, …) -> PAS
  const ada = [];
  beda = beda.filter(x => { const k = (r.adjAda || {})[low(x.user)]; if(!k) return true; ada.push(x.user + ' ' + stRp(Math.abs(x.bo - x.buku)) + ' — ' + k); return false; });
  return {L, beda, nyb, tarikL, tBo, tBk, ada};
}
// v2.83.3: baris UP / CUT buku yang ditandai PENDING (pending tgl D, sukses D+1) -> coin baru masuk Coin Log D+1
// v2.83.5: QRISHOKI deposit per TID -> rincian coin. qrishoki sukses tgl D (buku ikut total) tapi BO confirm tgl lain = coin nggak di Coin Log D
function bkQhRinci(r){
  const out = [];
  r.dep.filter(x => x.qh).forEach(x => {
    x.qh.qhSaja.forEach(z => out.push({user:z.user, amt:-z.amt, tid:z.asli || z.tid || '', note:'qrishoki sukses tanggal ' + (+r.tgl.slice(8)) + ' ) ( BO confirm tanggal lain', ket:'QRISHOKI: buku ikut total tgl ini, BO / Coin Log beda tanggal'}));
    x.qh.boSaja.forEach(z => out.push({user:z.user, amt:z.amt, tid:z.asli || z.tid || '', note:'BO confirm tanggal ' + (+r.tgl.slice(8)) + ' ) ( qrishoki sukses tanggal lain', ket:'QRISHOKI: BO / Coin Log tgl ini, buku ikut total tgl lain'}));
  });
  return out;
}
function bkPendingRinci(r){
  const t1 = +stGeser(r.tgl, 1).slice(8);
  return ((r.coinH && r.coinH.upcut) || []).filter(y => /pending/i.test(y.teks || '')).map(y => ({user:y.user || '-', amt:y.amt, tid:'',
    note:'pending tanggal ' + (+r.tgl.slice(8)) + ' ) ( sukses tanggal ' + t1 + ' ) ( coin masuk tanggal ' + t1,
    ket:`buku ${y.tab} baris ${y.row} · ${String(y.teks || '').slice(0, 60)}`}));
}
// v2.88.0: tampilan Cek Buku simpel — 1) Summary kartu per bank (BO vs BUKU) · 2) Adjustment per ID (BO vs UP / CUT CREDIT)
//   · 3) Withdraw manual per ID · 4) Deposit yang selisih per ID (nyebrang tanggal tetap dicek) · 5) Coin buku vs Coin Log (cuma pas / nggak).
//   TID Coin Log vs BO nggak diadu lagi.
function bkRingkas(r, kartuBank){
  const sgn = v => (v > 0 ? '+' : v < 0 ? '-' : '') + stRp(Math.abs(Math.round(v)));
  const okB = (pas, teks) => `<b style="color:${pas ? '#4ade80' : '#f87171'}">${pas ? '✅' : '❌'} ${teks}</b>`;
  const tabel = (kol, rows) => `<div class="am-box" style="margin-top:6px"><table class="sl-tb"><thead><tr>${kol.map(k => `<th>${k}</th>`).join('')}</tr></thead><tbody>${rows.map(b => `<tr>${b.map(v => `<td${typeof v === 'number' ? ' class="n"' : ''}>${typeof v === 'number' ? sgn(v) : v}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
  const sek = (judul, isi) => `<div class="st-c" style="grid-column:1/-1;margin-bottom:10px"><h4>${judul}</h4>${isi}</div>`;
  const hint = t => `<div class="hint" style="margin-top:6px">${t}</div>`;
  const tidDari = z => (String(z.detail || '').match(/TID (\S+)/) || [])[1] || '';
  const ketTemu = z => (z.nyebrang ? '🌙 nyebrang tengah malam · ' : z.arah === 'bo' ? 'Ada di BO · buku nggak · ' : z.arah === 'buku' ? 'Ada di buku · BO nggak · ' : z.arah === 'beda' ? 'Nominal beda · ' : '') + (z.alasan || '');
  const perIdDep = x => (x.fmLabels || []).some(l => /^(bank|e-?wallet|pulsa) \//i.test(l) && !/qris/i.test(l)) && !(x.cari && x.cari.perId === false);
  const lowU = v => String(v || '').trim().toLowerCase();
  const KOL = ['Bagian', 'ID', 'Selisih coin (Buku − BO)', 'TID', 'Keterangan'];
  let html = '';
  // 1) SUMMARY: kartu per bank
  html += `<div class="st-c" style="grid-column:1/-1;margin-bottom:4px"><h4>📊 Summary · BO vs BUKU</h4><small>BO Transaction Summary (Confirm) vs buku per bank / e-wallet / PG · withdraw · promotion · rebate · reff</small></div>` + (kartuBank || '');
  // baris per ID (deposit bank manual · WD manual · adjustment) — ID yang total-nya 0 antar bagian = PAS
  const rows = [];
  const T = r.dep.filter(x => !x.pas && perIdDep(x) && x.cari).flatMap(x => x.cari.temuan.map(z => ({k:x.kunci, z})));
  const salahBank = [];
  T.filter(t => t.z.arah === 'buku').forEach(t => {
    const o = T.find(u => u !== t && !u.pakai && u.z.arah === 'bo' && u.k !== t.k && lowU(u.z.user) === lowU(t.z.user) && u.z.amt === t.z.amt);
    if(o){ t.pakai = o.pakai = true; salahBank.push(`${slEsc(t.z.user)} ${stRp(t.z.amt)} (BO ${slEsc(o.k)}, buku ${slEsc(t.k)})`); }
  });
  const push = (grp, b) => { b.grp = grp; rows.push(b); };
  T.filter(t => !t.pakai).forEach(({k, z}) => push('dep', [slEsc(k), slEsc(z.user || '-'), z.arah === 'bo' ? z.amt : -z.amt, slEsc(tidDari(z) || '-'), slEsc(ketTemu(z)), z.user || '']));
  r.dep.filter(x => !x.pas && perIdDep(x) && !x.cari && !x.cariJalan && !x.err).forEach(x => push('dep', [slEsc(x.kunci), '-', x.bo - x.buku, '-', 'total beda, ID belum ketemu', '']));
  ((r.wd && r.wd.cek && r.wd.cek.temuan) || []).filter(z => !z.bagian || !/PG/.test(z.bagian)).forEach(z => push('wd', [slEsc(z.bagian || 'WD'), slEsc(z.user || '-'), z.arah === 'buku' ? z.amt : z.arah === 'bo' ? -z.amt : z.amt, slEsc(tidDari(z) || '-'), slEsc(ketTemu(z)), z.user || '']));
  const A = r.adjRingkas;
  if(A) A.beda.forEach(x => push('adj', ['Adjustment', slEsc(x.user), x.buku - x.bo, slEsc(((x.tBo.join(' ').match(/TID (\S+)/g) || []).map(t => t.slice(4))).join(', ') || '-'), slEsc((!x.buku ? 'Adjustment BO · UP / CUT buku nggak' : !x.bo ? 'UP / CUT buku · Adjustment BO nggak' : 'total per ID beda') + ' · BO ' + sgn(x.bo) + ' · BUKU ' + sgn(x.buku)), x.user]));
  const netU = {}; rows.forEach(b => { if(b[5]) { const k = lowU(b[5]); netU[k] = (netU[k] || 0) + b[2]; } });
  const nutupID = Object.keys(netU).filter(k => Math.abs(netU[k]) <= BK_TOL);
  const nutupNama = [...new Set(rows.filter(b => b[5] && nutupID.includes(lowU(b[5]))).map(b => b[1] + ' (' + b[0] + ')'))];
  for(let i = rows.length - 1; i >= 0; i--) if(rows[i][5] && nutupID.includes(lowU(rows[i][5]))) rows.splice(i, 1);
  rows.forEach(b => b.length = 5);
  const grp = g => rows.filter(b => b.grp === g);
  // 2) ADJUSTMENT per ID
  { const R = grp('adj');
    let isi = !r.wdAdj && !r.wdAdjErr && r.coinH && r.coinH.upcut && r.coinH.upcut.length ? '<div class="hint">⏳ cek adjustment per ID…</div>'
      : R.length ? tabel(KOL, R) : okB(true, 'semua adjustment cocok per ID (BO = UP / CUT CREDIT buku)');
    if(A && A.tBo != null) isi += hint(`Total Adjustment BO ${sgn(A.tBo)} · total UP / CUT buku (ber-ID) ${sgn(A.tBk)}`);
    if(A && A.ada && A.ada.length) isi += hint(`✓ ID ada di BO / buku bagian lain (PAS): ${A.ada.map(slEsc).join(' · ')}`);
    if(A && A.nyb.length) isi += hint(`🌙 adjustment beda tanggal (PAS): ${A.nyb.map(slEsc).join(' · ')}`);
    if(A && A.tarikL.length) isi += hint(`↩ ${A.tarikL.length} adjustment balikin saldo (nggak perlu diinput): ${A.tarikL.slice(0, 10).map(a => slEsc(a.user) + ' ' + stRp(a.debit || a.credit)).join(' · ')}`);
    if(nutupNama.length) isi += hint(`✓ PAS per ID (saling nutup antar bagian): ${nutupNama.join(' · ')}`);
    if(r.wdAdjErr) isi += `<div class="hint" style="margin-top:6px;color:#f87171">⚠ adjustment BO gagal dicek: ${slEsc(r.wdAdjErr)}</div>`;
    html += sek('🧾 Adjustment per ID · BO vs UP / CUT CREDIT', isi); }
  // 3) WITHDRAW manual per ID (+ WD QRISHOKI per TID kalau total nggak pas)
  { const R = grp('wd').slice(), w = r.wd;
    let status = '';
    if(w){ const Q = w.qhId;
      const idSum = Q ? Q.qhSaja.reduce((t, x) => t + x.amt, 0) + (Q.beres || []).reduce((t, x) => t + (x.sisi === 'qh' ? x.amt : -x.amt), 0) - Q.boSaja.reduce((t, x) => t + x.amt, 0) + Q.beda.reduce((t, x) => t + x.q.amt - x.b.amt, 0) : 0;
      const pasRow = !!w.idRows && w.idRows.every(y => y.adaBO !== false);
      const pas = w.pas || w.pasNyb || (!!Q && Math.abs(w.buku - w.bo - idSum) <= BK_TOL) || pasRow;
      status = okB(pas, 'WITHDRAW' + (w.pgQh ? ' (QRISHOKI)' : '') + ': ' + (w.pas ? 'PAS' : pas ? 'PAS (kejelasin per ID / nyebrang)' : 'selisih ' + sgn(w.buku - w.bo)));
      if(w.idRows) w.idRows.forEach(y => R.push(['WITHDRAW', slEsc(y.user), y.amt, '-', slEsc(`buku WD per ID (${y.tab || y.kunci} baris ${y.row}) · ${y.kiriKanan ? '' : 'BO: '}${y.boKet || '⏳ dicek…'}`) + (y.adaBO === false ? ' ❌' : y.adaBO ? ' ✓' : '')]));
      if(Q){ (Q.beres || []).forEach(x => R.push(['WD QRISHOKI', slEsc(x.id || x.user || '-'), x.amt, slEsc(x.asli || x.tid || '-'), slEsc(x.sisi === 'qh' ? `WD sukses di qrishoki, di BO ${x.boSt || 'reject'} → saldo ditarik ${x.tarik.jam || ''} (Adjustment ${x.tarik.tid}${x.tarik.notes ? ' · ' + x.tarik.notes : ''})` : 'BO confirm, qrishoki nggak → ditarik')]));
        Q.qhSaja.forEach(x => R.push(['WD QRISHOKI', slEsc(x.id || '-'), x.amt, slEsc(x.asli || x.tid || '-'), slEsc('qrishoki sukses, BO ' + (x.boSt || 'nggak ada') + ' — belum ditarik')]));
        Q.boSaja.forEach(x => R.push(['WD QRISHOKI', slEsc(x.user || '-'), -x.amt, slEsc(x.asli || x.tid || '-'), 'BO confirm, qrishoki nggak sukses']));
        Q.beda.forEach(x => R.push(['WD QRISHOKI', slEsc(x.b.user || '-'), x.q.amt - x.b.amt, slEsc(x.b.asli || x.b.tid || '-'), 'nominal beda · qrishoki ' + stRp(x.q.amt) + ' · BO ' + stRp(x.b.amt)])); }
      (w.qhPend || []).forEach(a => R.push(['WD QRISHOKI', slEsc(a.user), a.debit, slEsc(a.tid || '-'), 'WD pending dibayar lewat qrishoki (Adjustment "QRISHOKI WD PENDING") — ikut BO WD QRISHOKI ✓']));
      if(!pas && !Q) ((w.cek && w.cek.temuan) || []).filter(z => z.bagian && /PG/.test(z.bagian)).forEach(z => R.push(['WD PG', slEsc(z.user || '-'), z.arah === 'bo' ? -z.amt : z.amt, slEsc(tidDari(z) || '-'), slEsc(ketTemu(z))]));
    }
    let isi = (status ? '<div>' + status + '</div>' : '') + (R.length ? tabel(KOL, R) : w && !w.cek && !w.cekErr && !(w.pas) ? '<div class="hint">⏳ cek WD manual per ID…</div>' : okB(true, 'semua WD manual cocok per ID'));
    if(w && w.cek && w.cek.nyb && w.cek.nyb.total) isi += hint(`🌙 WD nyebrang tengah malam: ${sgn(w.cek.nyb.total)} (BO / buku beda tanggal — PAS)`);
    if(w && w.wdAdj && w.wdAdj.pakai && w.wdAdj.pakai.length) isi += hint(`ℹ ${w.wdAdj.pakai.length} WD di-confirm lalu di-adjust balik (nggak dihitung selisih): ` + w.wdAdj.pakai.slice(0, 8).map(y => slEsc(y.user) + ' ' + stRp(y.amt)).join(' · '));
    if(w && w.cekErr) isi += `<div class="hint" style="margin-top:6px;color:#f87171">⚠ WD per ID gagal dicek: ${slEsc(w.cekErr)}</div>`;
    if(w && w.qhIdErr) isi += `<div class="hint" style="margin-top:6px;color:#f87171">⚠ WD QRISHOKI per TID gagal: ${slEsc(w.qhIdErr)}</div>`;
    html += sek('💳 Withdraw manual per ID', isi); }
  // 4) DEPOSIT yang selisih per ID (bank manual, QRISHOKI / PG per TID, nyebrang tanggal)
  { const R = grp('dep').slice(), stat = [];
    r.dep.filter(x => !x.pas).forEach(x => {
      if(perIdDep(x)){ stat.push(okB(false, slEsc(x.kunci) + ': selisih ' + sgn(x.buku - x.bo))); }
      else {
        const idSum = x.qh ? x.qh.qhSaja.reduce((t, z) => t + z.amt, 0) - x.qh.boSaja.reduce((t, z) => t + z.amt, 0) + x.qh.beda.reduce((t, z) => t + z.q.amt - z.b.amt, 0) : null;
        const pasId = (idSum != null && Math.abs(x.buku - x.bo - idSum) <= BK_TOL) || !!x.upcut;
        const idQhPas = x.idQh && x.idQh.length && Math.abs(x.buku - x.bo - x.idQhSum) <= BK_TOL, idQhNyb = idQhPas && x.idQh.every(z => z.nyb);
        stat.push(okB(pasId || idQhNyb, slEsc(x.kunci) + ': selisih ' + sgn(x.buku - x.bo) + (pasId ? ' · PAS (kejelasin per ID)' : idQhNyb ? ' · PAS (nyebrang tanggal)' : idQhPas ? ' · ID ketemu' : '')));
        if(x.upcut) x.upcut.forEach(y => R.push([slEsc(x.kunci), slEsc(y.user), -y.amt, '-', slEsc(`buku catat di UP / CUT (${y.tab} baris ${y.row}${y.teks ? ' · ' + String(y.teks).slice(0, 50) : ''}), BO di ${x.kunci} ✓`)]));
        if(x.qh){ x.qh.qhSaja.forEach(z => R.push([slEsc(x.kunci), slEsc(z.user), -z.amt, slEsc(z.asli || z.tid || '-'), 'Qrishoki ada (buku ikut total) · BO nggak tgl ini']));
          x.qh.boSaja.forEach(z => R.push([slEsc(x.kunci), slEsc(z.user), z.amt, slEsc(z.asli || z.tid || '-'), 'BO ada tgl ini · qrishoki nggak']));
          x.qh.beda.forEach(z => R.push([slEsc(x.kunci), slEsc(z.b.user), z.q.amt - z.b.amt, slEsc(z.b.asli || z.b.tid), 'nominal beda · qrishoki ' + stRp(z.q.amt) + ' · BO ' + stRp(z.b.amt)])); }
        if(x.cari) x.cari.temuan.forEach(z => R.push([slEsc(x.kunci), slEsc(z.user || '-'), z.arah === 'bo' ? z.amt : -z.amt, slEsc(tidDari(z) || '-'), slEsc(ketTemu(z))]));
        if(x.idQh) x.idQh.forEach(z => R.push([slEsc(x.kunci), slEsc(z.y.user), z.masuk ? -z.y.amt : z.y.amt, slEsc(z.tid || '-'), (z.nyb ? '🌙 ' : '❌ ') + slEsc(`buku ${z.y.tab} baris ${z.y.row}${z.y.jam ? ' · ' + z.y.jam : ''} · ${z.ket}`)]));
      }
      if(x.err) stat.push(`<small style="color:#f87171">⚠ ${slEsc(x.kunci)}: cari ID gagal — ${slEsc(x.err)}</small>`);
      if(x.qhErr) stat.push(`<small style="color:#f87171">⚠ ${slEsc(x.kunci)}: cek qrishoki per TID gagal — ${slEsc(x.qhErr)}</small>`);
    });
    const jalan = r.dep.some(x => x.cariJalan);
    let isi = !stat.length ? okB(true, 'semua deposit pas (bank manual · QRISHOKI · PG)')
      : stat.map(s => '<div>' + s + '</div>').join('') + (R.length ? tabel(KOL, R) : jalan ? '<div class="hint">⏳ nyari ID…</div>' : '');
    if(salahBank.length) isi += hint(`✓ Salah jenis bank aja (ID + nominal sama, PAS): ${salahBank.join(' · ')}`);
    isi += r.dep.filter(x => !x.pas && x.idQh && x.idQh.length && x.idQh.every(z => z.nyb) && Math.abs(x.buku - x.bo - x.idQhSum) <= BK_TOL).map(x =>
      `<div class="sl-ok" style="margin:8px 0 0">ℹ <b>Kenapa ${slEsc(x.kunci)} pas:</b> buku − BO = ${sgn(x.buku - x.bo)}, persis trx yang nyebrang tanggal: `
      + x.idQh.map(z => `<b>${slEsc(z.y.user)} ${z.masuk ? '−' : '+'}${stRp(z.y.amt)}</b>`).join(' · ') + ` = ${sgn(x.idQhSum)}. Cuma beda tanggal catat.</div>`).join('');
    html += sek('🔎 Deposit yang selisih per ID', isi); }
  // 5) COIN buku vs Coin Log — cuma pas / nggak
  { const cb = r.cb || {};
    let isi;
    if(cb.nunggu) isi = '<div class="hint">⏳ narik Coin Log…</div>';
    else if(cb.err) isi = `<small style="color:#f87171">⚠ ${slEsc(cb.err)}</small>`;
    else if(!cb.log) isi = '<div class="hint">Coin Log nggak ada transaksi di periode ini</div>';
    else isi = `<div class="ln"><span>Coin buku ${slEsc(r.tgl.slice(5))}</span><b>${clRp(cb.buku.akhir)}</b></div><div class="ln"><span>Coin Log saldo akhir (${slEsc(clAkhir(r.tgl).slice(5))})</span><b>${clRp(cb.log.akhir)}</b></div><div class="ln kc"><span>Selisih (Buku − Coin Log)</span><b>${sgn(cb.selisih)}</b></div>`
      + `<div style="margin-top:6px">${okB(cb.pas, cb.pas ? 'COIN PAS' : 'COIN NGGAK PAS')}</div>` + (cb.jalan ? hint('⚠ Periode Coin Log belum selesai — angka masih berjalan.') : '')
      + (() => { const k = cb.buku; if(!k || !k.gross) return '';
        const S = (r.sesudah || []).filter(x => x.coin), net = Math.round(S.reduce((t, x) => t + x.coin, 0)), tu = Math.round(k.awal - k.awalTgl), lain = Math.round(k.a3 - cb.selisih - net - tu);
        return hint(`📒 A3 sheet ${clRp(k.a3)} = selisih ${slEsc(r.tgl.slice(5))} ${sgn(cb.selisih)}` + (tu ? ` + top up sesudah ${slEsc(r.tgl.slice(5))} ${sgn(tu)}` : '') + (net ? ` + baris tanggal sesudah ${slEsc(r.tgl.slice(5))} ${sgn(net)}` : '') + (Math.abs(lain) > BK_TOL ? ` + beda Gross Coin vs Coin Log ${sgn(lain)}` : '')
          + (S.length ? '<br><small style="color:#9a96c0">Baris sesudah: ' + S.slice(0, 12).map(x => slEsc(x.tab) + ' baris ' + x.row + ' ' + slEsc(x.dt.slice(5)) + (x.user ? ' ' + slEsc(x.user) : '') + ' ' + sgn(x.coin)).join(' · ') + (S.length > 12 ? ' · … (' + S.length + ' baris)' : '') + '</small>' : '')); })();
    html += sek('🪙 Coin buku vs Coin Log', isi); }
  return `<div class="st-grid">${html}</div>`;
}
// v2.82.0: detail = false (default, cepat): total + Coin Log vs BO per TID aja. detail = true (tombol 🔎): semua cari ID.
async function bkHitung(detail){
  detail = true;   // v2.88.0: selalu lengkap (mode cepat dibuang)
  const tgl = $('#bk-tgl').value, st = $('#bk-st');
  if(!/^\d{4}-\d{2}-\d{2}$/.test(tgl)) return;
  const sid = bkSheetId(($('#bk-link').value || '').trim());
  if(!sid && !bkFile){ st.style.color = '#f87171'; st.textContent = '⚠ Paste link Google Sheet buku dulu (https://docs.google.com/spreadsheets/d/…), lalu Simpan'; return; }
  const id = ++bkRun, aktif = () => !appStop && id === bkRun, t0 = Date.now();
  bkHasil = null; bkRender(); $('#bk-go').disabled = true; st.style.color = '';
  try{
    st.textContent = '⏳ Download buku + BO Transaction Summary + Credit Log ' + tgl + ' (barengan)…';
    const pCl = bkCreditLog(tgl).catch(e => e);
    const JAM_TEPI = [21, 22, 23];
    const pNR0 = null;   // v2.88.0: Coin Log nggak diadu ke BO per TID   // v2.82.2: BO 24 jam ditarik dari awal (mode detail)
    const pTepi = null;
    const sa = bkSaBaca();   // ada kunci robot -> baca lewat Sheets API (nggak perlu login Google di profile ini)
    // v2.59.0: file .xlsx yang dibuka manual didahulukan (nggak perlu login Google / robot)
    const [wb, sum] = await Promise.all([bkFile ? Promise.resolve(bkFile.wb) : sa ? bkWorkbookSA(sid, sa) : bkUnduh('https://docs.google.com/spreadsheets/d/' + sid + '/export?format=xlsx').then(bkWorkbook), bkSummary(tgl)]);
    if(!aktif()) return;
    const B = bkBaca(wb, tgl), T = sum.tot;
    // v2.78.5: UP / CUT buku kemarin & besok -> adjustment BO tgl ini yang dicatat buku beda tanggal (nyebrang) nggak dihitung selisih
    const upcutLain = [stGeser(tgl, -1), stGeser(tgl, 1)].flatMap(d => { try{ return bkBaca(wb, d).upcut.map(y => Object.assign({tglBuku:d}, y)); }catch(e){ return []; } });
    const r = {tgl, dep:[], cb:{buku:B.coin, nunggu:true}, upcutLain, sesudah:B.sesudah};   // cb = 🪙 COIN BUKU vs COIN LOG (cek utama)
    // deposit per kunci
    const dipakai = new Set();
    for(const x of Object.values(B.kol)){
      const fm = sum.fm.filter(f => !f.qhWd && f.dep && bkSama(x.kunci, f.kunci));
      fm.forEach(f => dipakai.add(f.label));
      if(!x.dep && !x.luar.length && !fm.length) continue;
      if(!x.dep && !fm.length) { r.dep.push({kunci:x.kunci, tab:x.tab, akun:x.akun, labels:'', bo:0, boN:0, buku:0, bukuN:0, bukuRows:[], luar:x.luar, pas:true}); continue; }
      const bo = Math.round(fm.reduce((s,f) => s + f.dep, 0));
      r.dep.push({kunci:x.kunci, tab:x.tab, akun:x.akun, labels:fm.map(f => f.label).join(' + '), fmLabels:fm.map(f => f.label), bo, boN:fm.reduce((s,f) => s + f.n, 0), buku:x.dep, bukuN:x.buku.length, bukuRows:x.buku, luar:x.luar, pas:bo === x.dep});
    }
    sum.fm.filter(f => !f.qhWd && f.dep && !dipakai.has(f.label)).forEach(f => r.dep.push({kunci:f.kunci, tab:'(nggak ada kolom di buku)', akun:'', labels:f.label, fmLabels:[f.label], bo:Math.round(f.dep), boN:f.n, buku:0, bukuN:0, bukuRows:[], luar:[], pas:false}));
    // withdraw: semua angka minus vs Total Withdraw + Adj Withdraw
    const per = Object.values(B.kol).filter(x => x.wd).map(x => ({kunci:x.kunci, wd:x.wd})), wdB = per.reduce((s,x) => s + x.wd, 0);
    r.wd = {buku:wdB, bo:Math.round(T.wd), adj:Math.round(T.adjWd), per, rows:Object.values(B.kol).flatMap(x => x.wdRows.map(y => Object.assign({kunci:x.kunci}, y)))}; 
    // v2.78.2: WD dibandingin ke baris "Payment Gateway / QRISHOKI" Transaction Summary aja — WD manual / adjust balik masuk bagian Adjustment
    const fmQh = sum.fm.filter(f => f.wd && /payment gateway/i.test(f.label) && /qrishoki/i.test(f.label));
    if(fmQh.length){ r.wd.boTotal = r.wd.bo; r.wd.bo = r.wd.boPg = Math.round(fmQh.reduce((t, f) => t + f.wd, 0)); r.wd.adj = 0; r.wd.pgQh = fmQh.map(f => f.label).join(' + '); }
    bkWdSel(r.wd);   // Adj Withdraw (tarik) bisa dicatat di UP / CUT CREDIT, bukan di WITHDRAW -> dicek di Coin
    // promotion & rebate (kolom UP / CUT CREDIT)
    r.promo = {ada:!!B.promo, buku:B.promo ? Math.abs(B.promo.amt) : 0, bo:Math.round(T.promo), cancel:Math.round(T.cancel)}; r.promo.pas = r.promo.buku === r.promo.bo - r.promo.cancel;
    r.rebate = {ada:!!B.rebate, buku:B.rebate ? Math.abs(B.rebate.amt) : 0, bo:T.rebate}; r.rebate.pas = Math.abs(r.rebate.buku - r.rebate.bo) < 1;
    // v2.57.2 COIN HARIAN (rumus coin buku dipersempit ke 1 tanggal): buku = ΣUP/CUT − Σkolom bank/PG, BO = dari Transaction Summary
    //   BO coin keluar = Deposit + Adj Deposit + (Promotion − Cancel) + Commission Rebate + Winlose Rebate + Reff Comm + Bonus Credit, coin masuk = Withdraw + Adj Withdraw
    const bukuD = B.tot.A - B.tot.bank, boDari = X => -(X.dep + X.adjDep + X.promo - X.cancel + X.rebate + X.winlose + X.reff + X.bonus) + X.wd + X.adjWd;
    const boD = boDari(T);
    const adjBuku = B.upcut.reduce((s, x) => s + x.amt, 0);
    r.coinH = {buku:bukuD, bo:boD, selisih:bukuD - boD, adjBuku, adjBO:-(T.adjDep), lain:T.winlose + T.reff + T.bonus, upcut:B.upcut};
    r.coinH.harian = Math.abs(r.coinH.selisih) <= BK_TOL;
    r.coinH.pas = r.coinH.harian;
    // v2.57.4 kumulatif: harian beda -> cek awal periode s/d tanggal ini DAN s/d tanggal terakhir buku (maks kemarin).
    // Salah satu pas = ada adjustment / refund yang dicatat beda tanggal (mis. voni69 tarik tgl 1, refund tgl 2, buku nulis dua-duanya tgl 1).
    if(false && !r.coinH.harian){   // v2.81.0: kumulatif dimatiin (coin harian beda nggak apa-apa, biar cepat)
      const hari = Object.keys(B.cum.hari).filter(d => B.cum.hari[d].A || B.cum.hari[d].bank).sort(), awal = hari[0] || tgl;
      const akhir = hari.filter(d => d <= stHariWIB(1)).pop() || tgl;
      const jumlah = z => hari.filter(d => d >= awal && d <= z).reduce((s, d) => s + B.cum.hari[d].A - B.cum.hari[d].bank, 0);
      const rentang = [...new Set([awal < tgl ? tgl : null, akhir > tgl ? akhir : null].filter(Boolean))];
      if(rentang.length){
        st.textContent = '⏳ Coin harian beda — cek kumulatif ' + awal + ' s/d ' + rentang.join(' & ') + '…';
        try{
          // v2.79.2: BO nolak Transaction Summary rentang beberapa hari (HTTP 500) -> tarik per hari lalu dijumlah
          const hariS = {}, tglS = []; for(let d = awal; d <= rentang[rentang.length - 1]; d = stGeser(d, 1)) tglS.push(d);
          await paralel(tglS, 3, async d => { if(d === tgl){ hariS[d] = sum.tot; return; } let e0; for(let n = 0; n < 2; n++){ try{ hariS[d] = (await bkSummary(d)).tot; return; }catch(e){ e0 = e; await sleep(800); } } throw e0; });
          const jumlahTot = z => { const o = {}; tglS.filter(d => d <= z).forEach(d => { for(const [k, v] of Object.entries(hariS[d] || {})) if(typeof v === 'number') o[k] = (o[k] || 0) + v; }); return o; };
          const S = rentang.map(z => ({tot:jumlahTot(z)}));
          r.coinH.cum = rentang.map((z, i) => { const x = {awal, z, buku:jumlah(z), bo:boDari(S[i].tot)}; x.selisih = x.buku - x.bo; return x; });
          r.coinH.pas = r.coinH.cum.some(x => Math.abs(x.selisih) <= BK_TOL);
        }catch(e){ r.coinH.cumErr = e.message; }
      }
    }
    r.adjSum = {dep:Math.round(T.adjDep || 0), wd:Math.round(T.adjWd || 0)};   // v2.88.2: kartu Adjustment
    r.reff = {ada:!!B.reff, buku:B.reff ? Math.abs(B.reff.amt) : 0, bo:T.reff}; r.reff.pas = Math.abs(r.reff.buku - r.reff.bo) <= BK_TOL;
    if(!r.promo.bo && !r.promo.ada) r.promo = null;
    if(!r.rebate.bo && !r.rebate.ada) r.rebate = null;
    if(!r.reff.bo && !r.reff.ada) r.reff = null;
    // v2.83.0 GABUNGAN (QRISHOKI / PG / WD QRISHOKI) per ID dari buku:
    //   deposit: CUT di tab yang sama (mis. bagian ADJUSTMENT "TRX 30 / SUKSES 01") = deposit yang dicatat lewat UP / CUT
    //   WD: baris per ID di kolom WD (WD sukses ter-reject / mistake reject) = WD yang di BO bukan PG (reject / adjustment tarik)
    r.upcutGab = new Set();
    const tabDari = v => v instanceof Set ? [...v] : String(v || '').split(/\s*[,+]\s*/).filter(Boolean);
    r.dep.filter(x => !x.pas && !(x.fmLabels || []).some(l => /^(bank|e-?wallet|pulsa) \//i.test(l) && !/qris/i.test(l))).forEach(x => {
      const d = x.bo - x.buku, tabs = tabDari(x.tab); if(d <= 0) return;
      const L = (r.coinH.upcut || []).filter(y => y.amt < 0 && tabs.includes(y.tab) && !r.upcutGab.has(y));
      let pakai = L.reduce((t, y) => t - y.amt, 0) === d ? L : null;
      if(!pakai){ const S = bkSubset(L.map(y => ({y, nilai:-y.amt})), d); if(S) pakai = S.map(k => k.y); }
      if(pakai){ x.upcut = pakai; pakai.forEach(y => r.upcutGab.add(y)); }
    });
    if(r.wd && !r.wd.pas){
      const cand = (r.wd.rows || []).filter(y => y.user && y.amt < 20e6 && !/^(wd|transaksi)\b/i.test(y.user)), tot = cand.reduce((t, y) => t + y.amt, 0);
      if(cand.length && cand.length <= 25 && Math.abs(r.wd.buku - r.wd.bo - tot) <= BK_TOL) r.wd.idRows = cand;   // v2.88.1: ribuan baris (KPS) dicocokin massal di bkWdCari, bukan satu-satu
    }
    bkHasil = r; bkRender();
    // v2.86.3: QRISHOKI nggak pas -> baris QRISHOKI ber-ID di buku (mis. tab EWALLET "QH Anrikalah 80.000 · Paid date 3, Finish date BO 4")
    // ditabrak ke BO per ID (tgl −1 s/d +1). Di BO bukan tgl ini / nggak confirm / nggak ada = selisih, keluar ID-nya.
    { const low = v => String(v == null ? '' : v).trim().toLowerCase();
      const ber = L => (L || []).filter(y => y.user && y.amt < 50e6 && !/^(qris|qrishoki|qh|transaksi|total|deposit|depo)\b/i.test(String(y.user).trim()));
      for(const x of r.dep.filter(x => !x.pas && /QRISHOKI/i.test(x.kunci))){
        const cand = ber(x.bukuRows);
        // baris ber-ID di buku tanggal sebelah (tgl −1 / +1) yang di BO masuknya tgl ini (nyebrang masuk)
        const sebelah = [stGeser(tgl, -1), stGeser(tgl, 1)].filter(d => d <= stHariWIB(0)).flatMap(d => { try{ return ber(Object.values(bkBaca(wb, d).kol).filter(k => k.kunci === x.kunci).flatMap(k => k.buku)).map(y => Object.assign({d}, y)); }catch(e){ return []; } });
        if(cand.length + sebelah.length === 0 || cand.length + sebelah.length > 60) continue;
        st.textContent = '⏳ ' + x.kunci + ' nggak pas — tabrak ' + cand.length + ' baris ber-ID di buku ke BO…';
        x.idQh = [];
        await paralel(cand, 6, async y => {
          let L = []; try{ L = (await slwTrxUser(y.user, tgl)).filter(t => low(t.user) === low(y.user) && t.credit === y.amt); }catch(e){ x.idQh.push({y, ket:'cek BO gagal'}); return; }
          const k = L.find(t => /^confirm/i.test(t.status)) || L[0], tg = k && /^confirm/i.test(k.status) ? (k.jam || '').slice(0, 10) : '';
          if(tg === tgl) return;   // ada di BO tgl ini -> cocok
          x.idQh.push({y, tid:k ? k.tid : '', nyb:!!tg, jam:tg ? k.jam : '', ket:tg ? `BO ${k.fund} confirm ${k.jam} → BO tgl ${+tg.slice(8)}, buku tgl ${+tgl.slice(8)} · coin masuk tanggal ${+tg.slice(8)}`
            : k ? `BO: ${k.fund} · ${k.status} · ${k.jam} · TID ${k.tid} → nggak Confirm` : `nggak ada di BO tgl ${+stGeser(tgl, -1).slice(8)}–${+stGeser(tgl, 1).slice(8)}`});
        });
        await paralel(sebelah, 6, async y => {
          let L = []; try{ L = (await slwTrxUser(y.user, tgl)).filter(t => low(t.user) === low(y.user) && t.credit === y.amt && /^confirm/i.test(t.status)); }catch(e){ return; }
          const k = L.find(t => (t.jam || '').slice(0, 10) === tgl); if(!k) return;
          x.idQh.push({y, tid:k.tid, nyb:true, masuk:true, jam:k.jam, ket:`buku catat tgl ${+y.d.slice(8)} (${y.tab} baris ${y.row}), BO ${k.fund} confirm ${k.jam} → masuk BO tgl ${+tgl.slice(8)}`});
        });
        if(!aktif()) return;
        x.idQhSum = x.idQh.reduce((t, z) => t + (z.masuk ? -z.y.amt : z.y.amt), 0);
        bkRender();
      }
    }
    // ID WD per baris buku -> cek ada di BO (status / jenis apa aja, tgl −1 s/d +1) — "selagi ada ID"
    if(r.wd && r.wd.idRows){
      const low = v => String(v == null ? '' : v).trim().toLowerCase();
      // v2.83.1: diinput kiri kanan (CUT kiri = WD kanan) = mistake reject WD sukses, coin 0 -> PAS tanpa cek BO
      r.wd.idRows.filter(y => y.kiri === -y.amt).forEach(y => { y.boKet = 'mistake reject WD sukses · diinput kiri kanan (coin 0)'; y.adaBO = true; y.kiriKanan = true; });
      await paralel(r.wd.idRows.filter(y => !y.kiriKanan).slice(0, 25), 6, async y => {
        try{ const L = (await slwTrxUser(y.user, tgl)).filter(t => low(t.user) === low(y.user) && t.debit === y.amt);   // WD / adjustment debit aja
          const k = L.find(t => /adjust/i.test(t.fund) && /^confirm/i.test(t.status)) || L.find(t => /^reject/i.test(t.status)) || L[0];
          y.boKet = k ? (k.fund + ' · ' + k.status + (k.notes ? ' · ' + k.notes : '') + ' · TID ' + k.tid) : 'nggak ketemu di BO'; y.adaBO = !!k; }
        catch(e){ y.boKet = 'cek BO gagal'; }
      });
      if(!aktif()) return; bkRender();
    }
    // coin: credit log ber-ID vs UP / CUT CREDIT buku
    st.textContent = '⏳ Credit Log ' + tgl + '…';
    const cl = await pCl; if(!aktif()) return;
    r.cb.nunggu = false;
    if(cl instanceof Error){ r.coinErr = 'Credit Log gagal: ' + cl.message; r.cb.err = r.coinErr; }
    else {
      r.coin = {cl:cl.rows, aneh:cl.rows.filter(x => !x.biasa), buku:B.upcut};
      // v2.63.0 COIN BUKU vs COIN LOG: coin buku s/d tanggal ini vs saldo akhir Coin Log (D 01:00:00 – D+1 00:59:59)
      const cb = r.cb, k = cb.buku, s = cl.saldo;
      Object.assign(cb, {a:cl.a, z:cl.z, jalan:cl.jalan, log:s});
      if(s){
        cb.selisih = k.akhir - s.akhir;                       // Buku − Coin Log (akhir hari)
        cb.selisihAwal = k.kmrn - s.awal;                     // Buku kemarin − saldo awal Coin Log (akhir hari sebelumnya)
        cb.baru = cb.selisih - cb.selisihAwal;                // selisih yang muncul DI tanggal ini
        cb.gerakLog = s.akhir - s.awal;                      // termasuk top up (nggak ada barisnya di Credit Logs)
        cb.pas = Math.abs(cb.selisih) <= BK_TOL;
      }
    }
    bkRender();
    // v2.81.0: SEMUA cek per ID jalan barengan (sebelumnya satu-satu) + data WD BO per jam ditarik sekali, dipakai bareng
    const besok = stGeser(tgl, 1), adaBesok = besok <= stHariWIB(0);
    bkMemoWd = new Map();
    const perlu = {
      adj: detail && (T.adjDep > 0 || T.adjWd > 0 || r.coinH.upcut.length),
      wd: detail && r.wd && (!r.wd.pas || (r.wd.pgQh && sum.fm.some(f => f.wd && !/qrishoki/i.test(f.label) && !/adjust/i.test(f.label)))),
      wdQh: detail && r.wd && r.wd.pgQh && !r.wd.pas,
      log: false   // v2.88.0: Coin Log cuma cek pas / nggak
    };
    const depCari = r.dep.filter(x => !x.pas && (x.fmLabels || []).length && x.bo && (detail || (x.fmLabels || []).some(l => /^(bank|e-?wallet|pulsa) \//i.test(l) && !/qris/i.test(l)))),   // v2.82.4: mode cepat cuma bank / e-wallet manual (QRISHOKI / PG sehari penuh berat)
      depQh = detail ? r.dep.filter(x => !x.pas && /QRISHOKI/i.test(x.kunci) && !x.upcut) : [];   // v2.83.6: QRISHOKI per TID (qrishoki + BO 24 jam, ±1 menit) cuma di mode detail
    st.textContent = '⏳ Cari ID selisih (WD · deposit · QRISHOKI · Coin Log) barengan…';
    if(perlu.wd || perlu.wdQh || perlu.adj){ bkWdBOc(tgl); if(perlu.wd){ if(adaBesok) bkWdBOc(besok); bkWdBOc(stGeser(tgl, -1)); } }   // prefetch
    const pNR = perlu.log ? pNR0 : null;
    depCari.forEach(x => { x.cariJalan = true; });
    bkRender();
    const kerjaDep = Promise.all(depCari.map(async x => {
      const perId = (x.fmLabels || []).some(l => /^(bank|e-?wallet|pulsa) \//i.test(l) && !/qris/i.test(l));   // v2.80.1: buku kosong juga per ID
      try{
        const tarik = t => Promise.all(x.fmLabels.map(l => bkDetailBO(t, l))).then(a => a.flat());
        const [lD, lD1] = await Promise.all([tarik(tgl), adaBesok ? tarik(besok) : Promise.resolve(null)]);
        if(aktif()) x.cari = bkCariSelisih(x, tgl, lD, lD1, wb, perId);
      }catch(e){ x.err = e.message; }
      x.cariJalan = false; if(aktif()) bkRender();
    }));
    const kerjaQh = Promise.all(depQh.map(async x => {
      try{ x.qh = await bkQhPerId(tgl); }catch(e){ x.qhErr = e.message + (/qrishoki/i.test(e.message) ? '' : ' (login qrishoki di Chrome ini?)'); }
      if(aktif()) bkRender();
    }));
    const kerjaWdQh = perlu.wdQh ? bkWdQhPerId(tgl).then(c => { r.wd.qhIdTmp = c; }, e => { r.wd.qhIdErrTmp = e.message; }) : null;
    // v2.82.3: mode cepat: selisih Coin Log vs BO cuma dari trx dekat tengah malam -> cek tepi dulu, kalau udah ngejelasin semua nggak perlu tarik 24 jam
    if(perlu.log && pTepi){
      const tp = await pTepi; await kerjaQh; if(!aktif()) return;
      if(!(tp instanceof Error)){
        const [tD, tD0] = tp, items = [];
        tD.filter(x => x.trxT && x.conf && x.trxT.slice(0, 10) === tgl && x.conf.slice(0, 10) > tgl && !/rebate|commission|promo|bonus|reff?\b|refer|reach/i.test(x.fm)).forEach(x => items.push({user:x.user, amt:(x.debit || 0) - (x.credit || 0), tid:x.tid, note:'coin masuk tanggal ' + (+x.conf.slice(8, 10)), ket:x.fm + ' · Transaction Date ' + x.trxT + ' · confirm ' + x.conf + ' → BO & buku tgl ' + tgl.slice(8) + ', Coin Log tgl ' + x.conf.slice(8, 10)}));
        tD0.filter(x => x.trxT && x.conf && x.conf.slice(0, 10) === tgl && !/rebate|commission|promo|bonus|reff?\b|refer|reach/i.test(x.fm)).forEach(x => items.push({user:x.user, amt:-((x.debit || 0) - (x.credit || 0)), tid:x.tid, note:'coin masuk tanggal ' + (+tgl.slice(8)) + ' ) ( BO & buku tanggal ' + (+x.trxT.slice(8, 10)), ket:x.fm + ' · Transaction Date ' + x.trxT + ' · confirm ' + x.conf + ' → BO & buku tgl ' + x.trxT.slice(8, 10) + ', Coin Log tgl ' + tgl.slice(8)}));
        items.push(...bkPendingRinci(r), ...bkQhRinci(r));
        bkQhIdRinci(r).forEach(p => { if(!items.some(x => (p.tid && x.tid && String(x.tid) === String(p.tid)) || (x.user === p.user && Math.abs(x.amt) === Math.abs(p.amt)))) items.push(p); });
        const tot = items.reduce((t, x) => t + x.amt, 0);
        const pk = bkRinciPas(items, r.cb.selisih || 0);
        if(pk){ r.cb.rinci = pk.pakai; r.cb.rinciLain = pk.lain; r.cb.rinciTot = pk.pakai.reduce((t, x) => t + x.amt, 0); r.cb.cepat = true; perlu.log = false; bkRender(); }
      }
    }
    const pNRx = perlu.log ? (pNR || bkNRSemua(tgl).catch(e => e)) : null;
    // WD yang di-confirm lalu di-adjust balik ke member -> bukan selisih (v2.66.0)
    if(perlu.adj){
      try{ r.wdAdj = await bkWdAdjustBO(tgl); if(!aktif()) return; bkWdPakaiAdjust(r, r.wdAdj); }
      catch(e){ r.wdAdjErr = e.message; }
      bkRender();
    }
    // WD per ID, termasuk nyebrang tengah malam (BO confirm D+1 / Transaction Date D−1) — v2.71.0 / v2.80.2
    if(perlu.wd && r.wd){
      try{
        const [lD, lD1, lD0] = await Promise.all([bkWdBOc(tgl), adaBesok ? bkWdBOc(besok) : Promise.resolve(null), bkWdBOc(stGeser(tgl, -1)).catch(() => null)]);
        if(!aktif()) return; r.wd.cek = bkWdCari(r, lD, lD1, wb, tgl, lD0);
        // v2.88.1: buku ada kolom WD manual / BOT (mis. KPS) -> BO ikut WD selain PG QRISHOKI, biar KPS nggak kebaca selisih semua
        if(r.wd.pgQh && r.wd.cek.bukuLain > 0 && !r.wd.boLain){ r.wd.boLain = r.wd.cek.boLain; r.wd.bo += r.wd.boLain; bkWdSel(r.wd); r.wd.cek.sisa = r.wd.sel - r.wd.cek.nyb.total; }
        r.netUser = bkNetUser(r, lD);   // v2.73.0
        const low = v => String(v == null ? '' : v).trim().toLowerCase(), c = r.wd.cek;
        { const tidTarik = new Set(((r.wdAdj && r.wdAdj.adj) || []).filter(a => BK_ADJ_TARIK.test(a.notes || '')).map(a => String(a.tid)));
          const buang = c.temuan.filter(z => z.arah === 'bo' && /adjust/i.test(z.detail || '') && tidTarik.has(((String(z.detail).match(/TID (\S+)/) || [])[1] || '')));
          c.tarik = buang; c.temuan = c.temuan.filter(z => !buang.includes(z)); c.sisa += buang.reduce((t, z) => t + z.amt, 0); }
        // v2.81.1: WD yang di-confirm lalu di-adjust balik ke member (pasangan WD + Adjustment credit, mis. TERPROSES MANUAL) = netral, bukan selisih
        { const tidPair = (r.wdAdj && r.wdAdj.tid) || new Set(), kre = ((r.wdAdj && r.wdAdj.adj) || []).filter(a => a.credit > 0).slice();
          r.wdBalikTid = new Set();
          const balik = c.temuan.filter(z => { if(z.arah !== 'bo') return false; if(tidPair.has(((String(z.detail).match(/TID (\S+)/) || [])[1] || ''))) return true;
            const j = kre.findIndex(a => low(a.user) === low(z.user) && a.credit === z.amt); if(j < 0) return false; r.wdBalikTid.add(String(kre[j].tid)); kre.splice(j, 1); return true; });
          c.temuan = c.temuan.filter(z => !balik.includes(z)); c.sisa += balik.reduce((t, z) => t + z.amt, 0); }
        c.nutup = c.temuan.filter(z => !z.nyebrang && z.arah !== 'id' && r.netUser.ok.has(low(z.user)));
        c.temuan = c.temuan.filter(z => !c.nutup.includes(z));
        c.nutupAmt = c.nutup.reduce((t, z) => t + (z.arah === 'buku' ? z.amt : z.arah === 'bo' ? -z.amt : z.amt), 0);
        c.sisa -= c.nutupAmt; r.wd.pasNyb = !Math.round(c.sisa);
        const nT = r.wd.cek.nyb.total;   // v2.72.1
        if(nT && r.coinH){ r.coinH.nyb = nT; r.coinH.sisaNyb = r.coinH.selisih - nT; if(Math.abs(r.coinH.sisaNyb) <= BK_TOL) r.coinH.pas = true; }
      }catch(e){ r.wd.cekErr = e.message; }
      bkRender();
    }
    await Promise.all([kerjaDep, kerjaQh, kerjaWdQh]);
    if(!aktif()) return;
    // v2.81.2: adjustment per ID yang nggak ada pasangannya -> selama ID + nominal ada di BO (QRISHOKI / WD / bank, tgl −1 s/d +1) atau di buku bagian lain = PAS
    if(detail && r.wdAdj && r.coinH){
      const low = v => String(v == null ? '' : v).trim().toLowerCase(), beda = bkAdjHitung(r).beda;
      const bukuSemua = [...r.dep.flatMap(x => (x.bukuRows || []).map(y => Object.assign({k:x.kunci}, y))), ...((r.wd && r.wd.rows) || [])];
      r.adjAda = {};
      st.textContent = '⏳ Cek ' + beda.length + ' ID adjustment di BO / buku bagian lain…';
      await paralel(beda.slice(0, 40), 6, async x => {
        const nom = Math.abs(x.bo - x.buku);
        const bk = bukuSemua.find(y => low(y.user) === low(x.user) && Math.abs(y.amt) === nom);
        if(bk){ r.adjAda[low(x.user)] = 'ada di buku ' + (bk.k || bk.kunci || '') + ' (' + bk.tab + ' baris ' + bk.row + ')'; return; }
        try{
          const L = (await slwTrxUser(x.user, tgl)).filter(t => low(t.user) === low(x.user) && /^confirm/i.test(t.status) && !/adjust/i.test(t.fund) && (t.debit === nom || t.credit === nom));
          if(L.length) r.adjAda[low(x.user)] = 'ada di BO ' + L[0].fund + ' TID ' + L[0].tid + (L[0].jam ? ' · ' + L[0].jam : '');
        }catch(e){}
      });
      if(!aktif()) return;
    }
    if(r.wd && !r.wd.pas){ if(r.wd.qhIdTmp) r.wd.qhId = r.wd.qhIdTmp; if(r.wd.qhIdErrTmp) r.wd.qhIdErr = r.wd.qhIdErrTmp; }
    bkRender();
    // v2.74.0: COIN vs Coin Log nggak pas -> Coin Log vs BO per TID
    if(perlu.log && r.cb && r.cb.log && !r.cb.pas && r.coin){
      st.textContent = '⏳ COIN vs Coin Log nggak pas — cocokin Coin Log vs BO per TID (Transaction New Record ' + tgl + ', per jam)…';
      try{ const bo = await (pNRx || bkNRSemua(tgl)); if(bo instanceof Error) throw bo; if(!aktif()) return; r.logBO = bkLogVsBO(r.coin.cl, bo); }
      catch(e){ r.logBOErr = e.message; }
      // v2.75.0: rincian selisih COIN vs Coin Log per ID (saldo akhir hari = kumulatif)
      //   + : buku / BO udah nyatet tgl ini, Coin Log baru besok (confirm lewat jam Coin Log)
      //   − : Coin Log udah tgl ini, buku baru nyatet besok (WD nyebrang: confirm 23:59, buku catat besok)
      const rinci = [], tidPakai = new Set(), low = v => String(v || '').trim().toLowerCase();
      ((r.wd && r.wd.cek && r.wd.cek.temuan) || []).filter(z => z.nyebrang).forEach(z => {
        const m = String(z.alasan).match(/buku catat tgl (\d{2})/), tB = m ? m[1] : '', tid = (String(z.detail).match(/TID (\S+)/) || [])[1] || '';
        if(z.arah === 'bo' && tB > tgl.slice(8)){ rinci.push({user:z.user, amt:-z.amt, tid, ket:'WD confirm BO tgl ' + tgl.slice(8) + ' (Coin Log tgl ' + tgl.slice(8) + '), buku catat tgl ' + tB}); if(tid) tidPakai.add(low(tid)); }
        if(z.arah === 'buku' && /Coin Log juga masuk/.test(z.alasan)){ rinci.push({user:z.user, amt:z.amt, tid, ket:'WD di buku tgl ' + tgl.slice(8) + ', Coin Log baru besok'}); if(tid) tidPakai.add(low(tid)); }
      });
      const nybSum = rinci.reduce((t, x) => t + x.amt, 0);   // bagian buku vs BO yang udah kejelasin (WD nyebrang)
      if(r.logBO) r.logBO.boLebih.filter(x => !tidPakai.has(low(x.tid))).forEach(x => rinci.push({user:x.user, amt:(x.debit || 0) - (x.credit || 0), tid:x.tid,
        note:'coin masuk tanggal ' + (+(x.conf.slice(8, 10) || stGeser(tgl, 1).slice(8))),
        ket:x.fm + ' · confirm ' + bkTglJam(x.conf) + ' → buku & BO tgl ' + tgl.slice(8) + ', Coin Log baru tgl ' + (x.conf.slice(8, 10) || 'besok')}));
      // v2.75.3: jenis yang nggak dicocokin per TID (promo / rebate / reff) -> bandingin total Credit Log vs BO Summary
      //   coin keluar dari agent: buku ikut BO (−BO), Coin Log (−Log) -> efek ke Buku − Coin Log = Log − BO
      [['Promotion + Reach To', /^(promotion|reach to|turnover reached)$/i, T.promo - T.cancel], ['Commission Rebate', /^cashrebate$/i, T.rebate], ['Reff Comm', /^refcomm$/i, T.reff]].forEach(([nm, re, bo]) => {
        const L = r.coin.cl.filter(x => re.test(x.tipe)), log = L.reduce((t, x) => t + (/^debit$/i.test(x.arah) ? x.amt : -x.amt), 0), d = Math.round(log - bo);
        if(Math.abs(d) > 500) rinci.push({user:'(total ' + nm + ')', amt:d, tid:'', ket:`Credit Log ${nm} ${formatRibuan(L.length)} trx Rp ${stRp(log)} vs BO Summary Rp ${stRp(Math.round(bo))} — beda total (pembulatan sen / ada yang nggak masuk Coin Log / beda jam)`});
      });
      // v2.75.4: top up asli di Coin Log (saldo loncat tanpa baris) vs top up note E1 tgl ini · baris Credit Log tanpa TID
      const sl = r.cb.log || {}, kb = r.cb.buku || {};
      if(sl.lompat){
        // trx di detik yang sama sering urutannya kebalik di Coin Log -> saldo loncat +X lalu −X, saling nutup: dibuang
        const L = sl.lompat.slice();
        for(let i = 0; i < L.length - 1; i++) if(Math.abs(L[i].amt + L[i + 1].amt) < 1){ L.splice(i, 2); i = Math.max(-1, i - 2); }
        const ujung = L.filter(x => x.t === sl.tAkhir), naik = L.filter(x => x.t !== sl.tAkhir);
        const tTop = naik.reduce((t, x) => t + x.amt, 0), dT = Math.round((kb.topupHari || 0) - tTop);
        if(Math.abs(dT) > BK_TOL) rinci.push({user:'(top up)', amt:dT, tid:'', ket:`top up note ${kb.awalRef || 'E1'} tgl ini Rp ${stRp(kb.topupHari || 0)} vs top up masuk Coin Log Rp ${stRp(Math.round(tTop))}` + (naik.length ? ': ' + naik.slice(0, 8).map(x => x.t.slice(11) + ' ' + (x.amt < 0 ? '−' : '+') + stRp(Math.round(Math.abs(x.amt)))).join(' · ') : '')});
        ujung.forEach(x => rinci.push({user:'(urutan Coin Log)', amt:-Math.round(x.amt), tid:'', ket:`saldo akhir Coin Log diambil dari baris ${x.t.slice(11)}, tapi baris itu urutannya kebalik sama trx lain di detik yang sama → saldo akhir kebaca ${x.amt > 0 ? 'lebih' : 'kurang'} ${stRp(Math.round(Math.abs(x.amt)))}. Bukan selisih beneran.`}));
      }
      (sl.tanpaId || []).forEach(x => rinci.push({user:'(Coin Log tanpa TID)', amt:Math.round(x.deb - x.kre), tid:'', ket:`${x.tipe || '-'} · ${x.deb ? 'Debit ' + stRp(x.deb) : 'Credit ' + stRp(x.kre)} · ${x.t} · oleh ${x.by || '-'} — nggak ada di BO, cek ada di buku nggak`}));
      // selisih buku vs BO (Coin harian kumulatif s/d tgl ini) yang bukan WD nyebrang di atas
      // v2.80.4: WD sukses di qrishoki tapi di BO reject -> buku (AUTOWD) udah nyatet tgl ini, Coin Log baru pas saldo ditarik (Adjustment)
      if(r.wd && r.wd.qhId){
        const Q = r.wd.qhId;
        (Q.beres || []).filter(x => x.sisi === 'qh' && x.tarik && x.tarik.jam && x.tarik.jam.slice(0, 10) > tgl).forEach(x => rinci.push({user:x.id || '-', amt:x.amt, tid:x.asli || x.tid || '',
          note:'coin masuk tanggal ' + (+x.tarik.jam.slice(8, 10)) + ' ) ( WD sukses di-reject, tarik saldo tanggal ' + (+x.tarik.jam.slice(8, 10)),
          ket:`WD qrishoki sukses, di BO reject → buku catat tgl ${tgl.slice(8)}; saldo ditarik (Adjustment TID ${x.tarik.tid} · ${x.tarik.notes || ''}) ${x.tarik.jam}`}));
        Q.qhSaja.forEach(x => rinci.push({user:x.id || '-', amt:x.amt, tid:x.asli || x.tid || '', note:'WD sukses di qrishoki, di BO ' + (x.boSt || 'nggak confirm') + ' ) ( belum ditarik',
          ket:`WD qrishoki sukses, BO ${x.boSt || '-'} — saldo belum ditarik`}));
      }
      // v2.79.4: WD yang ada di BO (& Coin Log) tgl ini tapi nggak diinput di buku -> per ID, plus cek di-adjust balik besok
      let wdBoSum = 0;
      { const besok1 = stGeser(tgl, 1), Lbo = ((r.wd && r.wd.cek && r.wd.cek.temuan) || []).filter(z => z.arah === 'bo' && !z.nyebrang);
        let adjB = [];
        if(Lbo.length && besok1 <= stHariWIB(0)){ try{ adjB = (await bkNR(besok1, o => o.find(x => /^all adjustment$/i.test(x.text.trim())), /^all$/i, 'ALL Adjustment').then(bkParseNR)).filter(a => a.credit > 0); }catch(e){} }
        Lbo.forEach(z => {
          const tid = (String(z.detail).match(/TID (\S+)/) || [])[1] || '', fm = String(z.detail).split(' · ').pop();
          const j = adjB.findIndex(a => low(a.user) === low(z.user) && a.credit === z.amt), a = j >= 0 ? adjB.splice(j, 1)[0] : null;
          rinci.push({user:z.user, amt:-z.amt, tid, note:'coin masuk tanggal ' + (+tgl.slice(8)) + (a ? ' ) ( adjust tanggal ' + (+besok1.slice(8)) : '') + ' ) ( tidak di input di buku',
            ket:`WD ${fm} confirm tgl ${tgl.slice(8)} (BO & Coin Log tgl ${tgl.slice(8)}), nggak ada di buku` + (a ? ` · di-adjust balik tgl ${besok1.slice(8)} (TID ${a.tid}${a.notes ? ' · ' + a.notes : ''})` : '')});
          wdBoSum -= z.amt;
        }); }
      const cum = ((r.coinH || {}).cum || []).find(x => x.z === tgl), bvb = cum ? cum.selisih : r.coinH && !r.coinH.harian ? r.coinH.selisih : 0;
      const sisaBvb = Math.round(bvb - nybSum - wdBoSum);
      const sisaTanpa = Math.round((r.cb.selisih || 0) - rinci.reduce((t, x) => t + x.amt, 0));
      // v2.83.2: baris "(buku vs BO)" dibuang — ikut ngitung UP / CUT yang udah pas di Coin Log (mis. Roulette), bikin sisa ngaco. Sisa = selisih coin − ID yang ketemu.
      rinci.push(...[...bkPendingRinci(r), ...bkQhRinci(r)].filter(p => !rinci.some(x => x.user === p.user && x.amt === p.amt)));
      bkQhIdRinci(r).forEach(p => { if(!rinci.some(x => (p.tid && x.tid && String(x.tid) === String(p.tid)) || (x.user === p.user && Math.abs(x.amt) === Math.abs(p.amt)))) rinci.push(p); });
      { const pk = bkRinciPas(rinci, r.cb.selisih || 0);
        if(pk && pk.lain.length){ r.cb.rinci = pk.pakai; r.cb.rinciLain = pk.lain; } else r.cb.rinci = rinci;
        r.cb.rinciTot = r.cb.rinci.reduce((t, x) => t + x.amt, 0); }
      bkRender();
    }
    if(!aktif()) return;
    const nOk = r.dep.filter(x => x.pas).length, cek = [r.cb.log && ['COIN vs Coin Log', r.cb.pas], r.coinH && ['coin harian', r.coinH.pas], r.wd && ['WD', r.wd.pas || r.wd.pasNyb], r.promo && ['promo', r.promo.pas], r.rebate && ['rebate', r.rebate.pas], r.reff && ['reff', r.reff.pas], r.coin && ['coin', !r.coin.aneh.length]].filter(Boolean);
    r.detail = detail;
    st.textContent = (detail ? '✓ detail · ' : '✓ cepat · ') + tgl + ' · ' + cek.map(([a,b]) => a + (b ? ' ✓' : ' ✗')).join(' · ') + ' · deposit ' + nOk + '/' + r.dep.length + ' pas · ' + ((Date.now()-t0)/1000).toFixed(1) + ' dtk';
    // v2.86.7: mode cepat belum nutup selisih COIN vs Coin Log -> otomatis lanjut cari ID detail (nggak perlu klik)
    if(!detail && r.cb && r.cb.log && !r.cb.pas && !(r.cb.rinci && r.cb.rinci.length && Math.abs(r.cb.selisih - r.cb.rinciTot) <= 500)){
      st.textContent += ' · belum nutup → otomatis cari ID detail…';
      setTimeout(() => { if(id === bkRun && !appStop) bkHitung(true); }, 100);
    }
  }catch(e){
    if(!aktif()) return;
    st.style.color = '#f87171'; st.textContent = '⚠ Gagal: ' + e.message;
  }finally{ if(id === bkRun) $('#bk-go').disabled = false; }
}
$('#bk-link').value = bkLinkBaca();
const bkFileInfo = () => {
  const el = $('#bk-file-info');
  if(!bkFile){ el.style.display = 'none'; $('#bk-file-btn').textContent = '📂 Buka file buku'; return; }
  el.style.display = '';
  el.innerHTML = `📂 Pakai file <b>${slEsc(bkFile.nama)}</b> (dibuka ${slEsc(stJamWIB(bkFile.t))} WIB · ${Object.keys(bkFile.wb.tabs).length} tab) — link / akun robot nggak dipakai selama file ini kebuka. Data = isi file pas di-download. <button class="btn sm ghost" type="button" id="bk-file-x" style="padding:0 8px">✕ Tutup file</button>`;
  $('#bk-file-btn').textContent = '📂 Ganti file';
};
$('#bk-file-btn').addEventListener('click', () => { $('#bk-file').value = ''; $('#bk-file').click(); });
$('#bk-file').addEventListener('change', async e => {
  const f = e.target.files && e.target.files[0]; if(!f) return;
  const st = $('#bk-st'); st.style.color = ''; st.textContent = '⏳ Baca file ' + f.name + '…';
  try{
    const wb = await bkWorkbook(await f.arrayBuffer());
    if(!wb.tabs['COIN HISTORY']) throw new Error('tab COIN HISTORY nggak ada — bener file bukunya? (Download pakai Microsoft Excel .xlsx)');
    bkFile = {nama:f.name, wb, t:Date.now()}; bkFileInfo();
    st.textContent = '✓ File ' + f.name + ' kebaca — pilih tanggal lalu klik Cek Buku';
  }catch(err){ st.style.color = '#f87171'; st.textContent = '⚠ File nggak kebaca: ' + err.message; }
});
$('#bk-file-info').addEventListener('click', e => { if(e.target.closest('#bk-file-x')){ bkFile = null; bkFileInfo(); toast('File buku ditutup — balik pakai link'); } });
const bkSaInfo = () => { const sa = bkSaBaca(); $('#bk-sa-info').innerHTML = sa ? '🔑 Aktif: <b>' + slEsc(sa.client_email) + '</b> (share buku ke email ini)' : 'Belum ada kunci — pakai login Google di Chrome ini'; $('#bk-sa-btn').textContent = sa ? '🔑 Akun robot ✓' : '🔑 Akun robot'; };
bkSaInfo();
$('#bk-sa-btn').addEventListener('click', () => { const b = $('#bk-sa'); b.style.display = b.style.display === 'none' ? '' : 'none'; });
$('#bk-sa-save').addEventListener('click', () => {
  const t = ($('#bk-sa-json').value || '').trim();
  if(!t){ try{ GM_setValue(BK_SA_KEY, null); }catch(e){} bkSaToken = null; bkSaInfo(); toast('Kunci robot dihapus — pakai login Google Chrome'); return; }
  let j; try{ j = JSON.parse(t); }catch(e){ toast('Isi kunci bukan JSON yang bener'); return; }
  if(!j.client_email || !/BEGIN PRIVATE KEY/.test(j.private_key || '')){ toast('Ini bukan file kunci service account (.json)'); return; }
  try{ GM_setValue(BK_SA_KEY, {client_email:j.client_email, private_key:j.private_key, token_uri:j.token_uri || ''}); }catch(e){}
  bkSaToken = null; $('#bk-sa-json').value = ''; bkSaInfo(); toast('Kunci robot disimpan: ' + j.client_email);
});
$('#bk-sa-tes').addEventListener('click', async () => {
  const sa = bkSaBaca(), sid = bkSheetId(($('#bk-link').value || '').trim()), inf = $('#bk-sa-info');
  if(!sa){ toast('Simpan kunci robot dulu'); return; }
  if(!sid){ toast('Isi link buku dulu'); return; }
  inf.textContent = '⏳ Tes…';
  try{ const wb = await bkWorkbookSA(sid, sa); inf.innerHTML = '✅ Bisa baca buku: ' + Object.keys(wb.tabs).map(slEsc).join(', '); }
  catch(e){ inf.innerHTML = '<span style="color:#f87171">⚠ ' + slEsc(e.message) + '</span>'; }
});
$('#bk-tgl').value = stHariWIB(1);
$('#bk-save').addEventListener('click', () => {
  const v = ($('#bk-link').value || '').trim();
  if(v && !bkSheetId(v)){ toast('Link bukan Google Sheet'); return; }
  bkLinkSimpan(v); toast(v ? 'Link buku disimpan buat ' + location.host : 'Link buku dihapus');
});
const bkSet = t => { if(t > stHariWIB(0)) t = stHariWIB(0); $('#bk-tgl').value = t; bkHitung(); };
$('#bk-prev').addEventListener('click', () => bkSet(stGeser($('#bk-tgl').value || stHariWIB(1), -1)));
$('#bk-next').addEventListener('click', () => bkSet(stGeser($('#bk-tgl').value || stHariWIB(1), 1)));
$('#bk-yday').addEventListener('click', () => bkSet(stHariWIB(1)));
$('#bk-today').addEventListener('click', () => bkSet(stHariWIB(0)));
$('#bk-go').addEventListener('click', () => bkHitung());
$('#bk-hasil').addEventListener('click', e => { if(e.target.closest('#bk-detail')) bkHitung(true); });
// v2.79.4: salin note per ID rincian selisih COIN, mis. "ogiputra ( coin masuk tanggal 6 )"
$('#bk-hasil').addEventListener('click', e => {
  if(!e.target.closest('#bk-note-copy, #bk-note-copy2') || !bkHasil || !bkHasil.cb || !bkHasil.cb.rinci) return;
  const t = bkHasil.cb.rinci.filter(x => x.note).map(x => `${x.user} ( ${x.note} )\t${x.amt < 0 ? '-' : ''}${formatRibuan(Math.abs(x.amt))}\t${x.tid || ''}`).join('\n');
  salin(t); toast(t.split('\n').length + ' note ID disalin');
});
$('#bk-hasil').addEventListener('click', e => {
  if(e.target.closest('#bk-copy-log') && bkHasil && bkHasil.salinLog){ salin(bkHasil.salinLog); toast(bkHasil.salinLog.split('\n').length + ' baris Coin Log vs BO disalin'); return; }
  if(!e.target.closest('#bk-copy') || !bkHasil || !bkHasil.salin) return;
  salin(bkHasil.salin); toast(bkHasil.salin.split('\n').length + ' baris selisih buku disalin');
});

// ==========================================================
// 💸 ADJUST DEPOSIT / WITHDRAWAL (v2.17.0)
// Halaman /admin_deposit atau /admin_withdrawal dibuka di iframe tersembunyi:
//   1) cari member (Username dulu, kalau nggak ada User ID)
//   2) isi form:
//      - Deposit Biasa   : Deposit Method Bank · Sender Fund Account pertama · Bank QRISHOKI · No Promotion · nominal · reference
//      - Manual Adjust   : centang Adjustment dulu -> Jumlah Adjustment + Reason
//      - Adjust Withdraw : Wallet Type -> centang Adjustment dulu -> Withdraw Amount + Reason
//   3) Submit lewat tombol Submit BO (validasi BO tetap jalan)
//   4) CONFIRM: transaksi barunya dicari di tabel Instant Transaction (halaman ini) lalu di-Confirm
//      lewat link Confirm BO (sama kayak klik Confirm + OK). Transaksi yang minta pilih Payment Gateway nggak disentuh.
// Reference yang udah pernah di-submit disimpan di localStorage -> nggak bisa dobel.
// ==========================================================
const ADJ_KEY_DONE = 'wdm_adj_done', ADJ_KEY_CFG = 'wdm_adj_cfg';
const ADJ_JEDA_MS = 1200;
const ADJ_PAGE = {
  dep: { path:'/admin_deposit',    form:'save_admin_deposit',    box:'admin_deposit_form',    saldo:'credit_balance',      siap:'deposit_amount', nama:'Admin Deposit',    tipe:'1' },
  wd:  { path:'/admin_withdrawal', form:'save_admin_withdrawal', box:'admin_Withdrawal_form', saldo:'game_credit_balance', siap:'amount1',        nama:'Admin Withdrawal', tipe:'2' }
};
const JENIS_LBL = { biasa:'Adjust Deposit', manual:'Manual Adjustment', wd:'Adjust Withdrawal' };
const adj = { frames:{}, busy:false, mode:'biasa', swal:'', alert:'', confirmed:new Set() };
let ADJ_ROWS = [];        // hasil filter paste
const ADJ_MANUAL = [];    // riwayat manual adjustment / withdrawal (sesi ini)

function adjCfg(){
  let c={}; try{ c=JSON.parse(localStorage.getItem(ADJ_KEY_CFG)||'{}')||{}; }catch(e){ c={}; }
  return { bank: String(c.bank||'QRISHOKI').toUpperCase(), reason: String(c.reason||'') };
}
function adjSimpanCfg(){
  try{ localStorage.setItem(ADJ_KEY_CFG, JSON.stringify({ bank: $('#adj-bank').value.trim().toUpperCase() || 'QRISHOKI', reason: $('#adj-reason').value.trim() })); }catch(e){}
}
function adjDone(){
  let o={}; try{ o=JSON.parse(localStorage.getItem(ADJ_KEY_DONE)||'{}')||{}; }catch(e){ o={}; }
  const batas=Date.now()-60*864e5; for(const k in o) if(!o[k] || o[k].t<batas) delete o[k];
  return o;
}
function adjTandaiDone(ref, info){
  if(!ref) return;
  const o=adjDone(); o[ref.toLowerCase()]=Object.assign({t:Date.now()}, info||{});
  try{ localStorage.setItem(ADJ_KEY_DONE, JSON.stringify(o)); }catch(e){}
}
const adjSudah = ref => !!ref && !!adjDone()[ref.toLowerCase()];

// ---------- FILTER BARIS PASTE (auto detect, urutan bebas) ----------
// Tiap transaksi butuh: Username + Deposit Amount (wajib), Reference No (opsional tapi disarankan).
// Bisa format apa aja:
//   - baris lengkap dari BO (tanggal, username, kode, reference, status, nominal, fee, net, remark…)
//   - urutan acak: "01a12670-… keleng1 49.000" / "keleng1 Rp49rb"
//   - pakai label: "user: keleng1  ref: 01a1…  amount: 49000"
//   - 1 transaksi dipecah beberapa baris (username / nominal / reference di baris sendiri-sendiri)
// Yang kurang bisa diisi langsung di tabel.
const ADJ_RE_REF = /\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b/i;
const ADJ_RE_WAKTU = /^(\d{4}-\d{2}-\d{2}|\d{1,2}:\d{2}(:\d{2})?|\d{4}-\d{2}-\d{2} \d{1,2}:\d{2}(:\d{2})?|\d{1,2}\/\d{1,2}\/\d{2,4})$/;
const ADJ_STOP = new Set(('failed fail success successful sukses pending approved approve rejected reject in progress done gagal berhasil ' +
  'the promotion max limit has reached is was of to and a an for with not no yes by on at from ' +
  'qris qrishoki qrissuper agent bank dana ovo gopay linkaja shopeepay bca bri bni mandiri bsi cimb seabank jago neo ' +
  'deposit depo dp withdraw withdrawal wd rp idr username user userid member id ref reference refno trx kode code nominal amount jumlah ' +
  'manual adjustment adjust game wallet commission transfer ewallet e-wallet pulsa crypto status remark fee net total tid trxid txid transaction').split(/\s+/));
// 49,000 / 49.000 / 49000 / 49,000.00 / Rp49.000 / 49k / 49rb / 1,5jt -> angka
function adjAngka(s){
  s=String(s||'').trim().replace(/^(rp\.?|idr)\s*/i,'').replace(/[,.]-$/,'');
  let m=s.match(/^(\d+(?:[.,]\d+)?)\s*(k|rb|ribu|jt|juta)$/i);
  if(m){ const v=parseFloat(m[1].replace(',','.')); return Math.round(v*(/^(k|rb|ribu)$/i.test(m[2])?1e3:1e6)); }
  if(/^\d{1,3}(,\d{3})+(\.\d{1,2})?$/.test(s)) return Math.floor(+s.replace(/,/g,''));
  if(/^\d{1,3}(\.\d{3})+(,\d{1,2})?$/.test(s)) return Math.floor(+s.replace(/\./g,'').replace(',','.'));
  if(/^\d+([.,]\d{1,2})?$/.test(s)) return Math.floor(+s.replace(',','.'));
  return null;
}
// angka yang masuk akal sebagai nominal (bukan nomor HP / rekening / tahun)
const adjUang = t => { const v=adjAngka(t); if(v==null || v<1000) return null; const dig=String(t).replace(/\D/g,''); if(/^0\d{8,}$/.test(dig) || (!/[.,kKrRjJ]/.test(t) && dig.length>=10)) return null; return v; };
const adjPecah = t => { const a=t.split('\t').map(x=>x.trim()).filter(Boolean); return a.length>1 ? a : t.split(/\s+/).filter(Boolean); };
const adjCalonUser = t => /^[A-Za-z0-9_.@-]{3,30}$/.test(t) && /[A-Za-z]/.test(t) && !ADJ_RE_REF.test(t) && adjAngka(t)==null && !ADJ_STOP.has(t.toLowerCase()) && !/^(rp|idr)\d/i.test(t);

// Ambil field dari 1 baris. Return {id, alt, ref, amt, status, remark} (yang nggak ketemu = kosong)
function adjBacaBaris(l){
  const f={};
  // 1) pakai label
  const lab=(re)=>{ const m=l.match(re); return m ? m[m.length-1].trim() : ''; };
  const lUser=lab(/(?:^|[^A-Za-z])(?:username|user\s*name|user|member|userid|user\s*id|id)\s*[:=]\s*([A-Za-z0-9_.@-]+)/i);
  const lRef=lab(/\b(?:reference\s*no|reference|ref\s*no|refno|no\s*ref|ref|trx\s*id|transaction\s*id|trans\s*id|tid|trx|kode)\s*[:=]\s*([A-Za-z0-9_-]+)/i);
  const lAmt=lab(/\b(?:deposit\s*amount|amount|nominal|jumlah|deposit|depo|dp)\s*[:=]?\s*((?:rp\.?\s*)?[\d.,]+\s*(?:k|rb|ribu|jt|juta)?)(?![\d.,])/i);
  if(lUser && adjCalonUser(lUser)) f.id=lUser;
  if(lRef) f.ref=lRef;
  if(lAmt && adjUang(lAmt)) f.amt=adjUang(lAmt);
  // 2) reference format uuid
  const mRef=l.match(ADJ_RE_REF);
  if(!f.ref && mRef) f.ref=mRef[0];
  let tok=adjPecah(l);
  const tab=l.includes('\t');
  // 3) baris lengkap dari BO (ada tanggal + reference): pakai posisi kolom
  const nWaktu=tok.filter(t=>ADJ_RE_WAKTU.test(t) || /^\d{4}-\d{2}-\d{2} \d/.test(t)).length;
  if(mRef && nWaktu>=2){
    const kiri=adjPecah(l.slice(0, mRef.index)).filter(t=>!ADJ_RE_WAKTU.test(t) && !/^\d{4}-\d{2}-\d{2} \d/.test(t));
    const kanan=adjPecah(l.slice(mRef.index+mRef[0].length));
    if(!f.id){ const u=kiri.length>1 ? kiri[kiri.length-2] : kiri[0]; if(u && adjCalonUser(u)) f.id=u; }
    if(kiri.length>1) f.alt=kiri[kiri.length-1];
    const iAmt=kanan.findIndex(t=>adjAngka(t)!=null);
    if(!f.amt && iAmt>=0) f.amt=adjAngka(kanan[iAmt]);
    f.status=(kanan.slice(0, iAmt<0?kanan.length:iAmt).find(t=>/^[a-z]+$/i.test(t))||'');
    let j=iAmt; while(j>=0 && j<kanan.length && adjAngka(kanan[j])!=null) j++;
    f.remark=(j>=0 && j<kanan.length) ? (tab ? kanan[j] : kanan.slice(j).join(' ')) : '';
    return f;
  }
  // 4) urutan bebas: tebak dari bentuk tiap token
  // buang label ("TID :", "Nominal:" dll) biar labelnya nggak ketebak jadi username
  tok=adjPecah(l.replace(/(^|\s)[A-Za-z][A-Za-z ]{0,24}?\s*[:=]/g,' '));
  tok=tok.flatMap(t=>t.split(/[|;]+/)).map(t=>t.replace(/^[("'\[]+|[)"'\],:]+$/g,'')).filter(Boolean)
         .filter(t=>!ADJ_RE_WAKTU.test(t) && !ADJ_RE_REF.test(t));
  // gabung "Rp 49.000" / "49 rb"
  const gab=[];
  tok.forEach(t=>{
    const p=gab[gab.length-1];
    if(p && /^(rp\.?|idr)$/i.test(p) && /^\d/.test(t)) gab[gab.length-1]=p+t;
    else if(p && /^\d[\d.,]*$/.test(p) && /^(k|rb|ribu|jt|juta)$/i.test(t)) gab[gab.length-1]=p+t;
    else gab.push(t);
  });
  const st=gab.find(t=>/^(failed|fail|success|sukses|pending|gagal|approved|rejected)$/i.test(t));
  if(st) f.status=st;
  if(!f.amt){
    const uang=gab.map(t=>({t, v:adjUang(t), fmt:/[.,kKrRjJ]|^rp/i.test(t)})).filter(x=>x.v!=null);
    // prioritas: yang ada format uang (49.000 / Rp / rb), lalu yang paling besar
    uang.sort((a,b)=>(b.fmt-a.fmt) || (b.v-a.v));
    if(uang.length) f.amt=uang[0].v;
  }
  // baris yang isinya cuma kalimat (tanpa nominal / reference / label) -> bukan transaksi
  if(!f.amt && !f.ref && !lUser && gab.length>1) return {};
  if(!f.id){
    const calon=gab.filter(adjCalonUser).map((t,i)=>({t, s:(/\d/.test(t)&&/[a-z]/i.test(t)?3:0) + (t.length>=4?1:0) - i*0.01}));
    calon.sort((a,b)=>b.s-a.s);
    if(calon.length) f.id=calon[0].t;
  }
  return f;
}
function adjValidasi(r){
  r.err='';
  if(!r.id) r.err='Username belum ada';
  else if(!r.amt || r.amt<=0) r.err='Nominal belum ada';
  if(r.err){ r.state='err'; r.pilih=false; return r; }
  if(r.ref && adjSudah(r.ref)){ r.state='dobel'; r.pilih=false; return r; }
  if(r.state==='err' || r.state==='dobel' || !r.state) r.state='siap';
  return r;
}
function adjFilter(teks){
  const recs=[];
  let cur=null;
  const tutup=()=>{ if(cur && (cur.id||cur.amt||cur.ref)) recs.push(cur); cur=null; };
  String(teks||'').split(/\r?\n/).forEach(line=>{
    const l=line.trim();
    if(!l){ tutup(); return; }
    const f=adjBacaBaris(l);
    if(!(f.id||f.amt||f.ref)) return;   // baris sampah
    // field yang udah ada di transaksi sekarang -> berarti transaksi baru
    if(cur && ((f.id && cur.id) || (f.amt && cur.amt) || (f.ref && cur.ref))) tutup();
    if(!cur) cur={raw:'', id:'', alt:'', ref:'', amt:null, status:'', remark:'', jenis:'biasa'};
    cur.raw=(cur.raw?cur.raw+'\n':'')+l;
    ['id','alt','ref','amt','status','remark'].forEach(k=>{ if(f[k] && !cur[k]) cur[k]=f[k]; });
  });
  tutup();
  const seen=new Set();
  return recs.map(r=>{
    adjValidasi(r);
    if(!r.err && r.ref){
      if(seen.has(r.ref.toLowerCase())){ r.err='Reference dobel di paste-an ini'; r.state='err'; }
      seen.add(r.ref.toLowerCase());
    }
    r.pilih = !r.err && r.state==='siap' && !/^success/i.test(r.status||'');
    return r;
  });
}

// ---------- TAMPILAN ----------
function adjBadge(r){
  const p=esc(r.pesan||'');
  switch(r.state){
    case 'err':   return `<span class="bd off" title="${esc(r.raw)}">✕ ${esc(r.err)}</span>`;
    case 'dobel': return `<span class="bd warn" title="Reference ini udah pernah di-submit lewat menu Adjust">⚠ Udah pernah di-submit</span>`;
    case 'jalan': return `<span class="bd run">⟳ ${p||'Memproses…'}</span>`;
    case 'ok':    return `<span class="bd ok2">✓ Sukses &amp; Confirmed</span><div class="hint" style="margin:2px 0 0">${p}</div>`;
    case 'warn':  return `<span class="bd warn">⚠ Cek BO</span><div class="hint" style="margin:2px 0 0">${p}</div>`;
    case 'gagal': return `<span class="bd off">✕ Gagal</span><div class="hint" style="margin:2px 0 0;color:#f87171">${p}</div>`;
    default:      return '<span class="bd pm">Siap</span>';
  }
}
function adjRender(){
  const body=$('#adj-body'); if(!body) return;
  body.innerHTML = ADJ_ROWS.length ? ADJ_ROWS.map((r,i)=>{
    const bisa = !r.err && !adj.busy && r.state!=='ok';
    const ed = !adj.busy && r.state!=='ok' && r.state!=='jalan';
    return `<tr data-i="${i}">
      <td><input type="checkbox" class="pick" data-i="${i}" ${r.pilih?'checked':''} ${bisa?'':'disabled'}></td>
      <td>${i+1}</td>
      <td><input class="adj-in${r.id?'':' kosong'}" data-i="${i}" data-f="id" value="${esc(r.id||'')}" placeholder="username" ${ed?'':'disabled'}>${r.member && r.member!==r.id?`<div class="hint" style="margin:1px 0 0">BO: ${esc(r.member)}</div>`:''}</td>
      <td style="color:#9a96c0">${esc(r.alt||'-')}</td>
      <td class="nom"><input class="adj-in num${r.amt?'':' kosong'}" data-i="${i}" data-f="amt" value="${r.amt?formatRibuan(r.amt):''}" placeholder="nominal" inputmode="numeric" ${ed?'':'disabled'}></td>
      <td class="ref"><input class="adj-in ref${r.ref?'':' opsi'}" data-i="${i}" data-f="ref" value="${esc(r.ref||'')}" placeholder="(tanpa reference)" ${ed?'':'disabled'}></td>
      <td>${r.status?`<span class="bd ${/fail/i.test(r.status)?'off':'pm'}">${esc(r.status)}</span>`:''}${r.remark?`<div class="hint" style="margin:2px 0 0">${esc(r.remark)}</div>`:''}</td>
      <td>${adjBadge(r)}</td></tr>`;
  }).join('') : '<tr><td colspan="8" class="empty">Paste baris transaksi di atas lalu klik Filter</td></tr>';
  const pilih=ADJ_ROWS.filter(r=>r.pilih && !r.err);
  $('#adj-n').textContent=pilih.length;
  $('#adj-tot').textContent=formatRibuan(pilih.reduce((s,r)=>s+(r.amt||0),0))||'0';
  $('#adj-go').disabled = adj.busy || !pilih.length;
  const bisaAll=ADJ_ROWS.filter(r=>!r.err && r.state!=='ok');
  $('#adj-all').checked = bisaAll.length>0 && bisaAll.every(r=>r.pilih);
  $('#adj-all').indeterminate = bisaAll.some(r=>r.pilih) && !bisaAll.every(r=>r.pilih);
}
function adjRenderManual(){
  const b=$('#adj-m-body'); if(!b) return;
  b.innerHTML = ADJ_MANUAL.length ? ADJ_MANUAL.map(r=>`<tr><td>${jam(new Date(r.t))}</td>
      <td><span class="bd ${r.jenis==='wd'?'off':'pm'}">${r.jenis==='wd'?'💳 Withdraw':'✍️ Deposit'}</span></td>
      <td><b>${esc(r.member||r.id)}</b></td><td class="nom">Rp ${formatRibuan(r.amt)}</td><td>${adjBadge(r)}</td></tr>`).join('')
    : '<tr><td colspan="5" class="empty">Belum ada</td></tr>';
  ['#adj-m-go','#adj-w-go'].forEach(id=>{ $(id).disabled = adj.busy; });
}
function adjStatus(t, err){ const e=$('#adj-st'); if(!e) return; e.textContent=t||''; e.style.color=err?'#f87171':'#a5d6a7'; }
function adjSetBusy(b){
  adj.busy=b;
  ['#adj-go','#adj-m-go','#adj-w-go','#adj-filter','#adj-clear'].forEach(id=>{ const el=$(id); if(el) el.classList.toggle('busy', b); });
  adjRender(); adjRenderManual();
}

// ---------- IFRAME ADMIN DEPOSIT / WITHDRAWAL ----------
const adjFW = k => adj.frames[k] && adj.frames[k].contentWindow;
const adjFD = k => { try{ return adj.frames[k] && adj.frames[k].contentDocument; }catch(e){ return null; } };
function adjBuang(k){ if(adj.frames[k]){ adj.frames[k].remove(); adj.frames[k]=null; } }
async function adjSiap(k){
  const P=ADJ_PAGE[k];
  if(!adj.frames[k] || !adj.frames[k].isConnected) adj.frames[k]=amIframe(location.origin+P.path);
  const d=await amWait(()=>{
    const d=adjFD(k), w=adjFW(k);
    if(!(d && d.readyState==='complete' && w && w.jQuery && d.getElementById('agent_search') && d.getElementById(P.box))) return null;
    if(d.querySelector('input[type=password]')) return null;
    if(!w.__wdmAdj){
      w.__wdmAdj=true;
      w.confirm=()=>true;
      w.alert=m=>{ adj.alert=String(m==null?'':m); };
      // pesan BO (swal / toastMessage) dicatat, nggak ngeblok
      w.swal=(a,b)=>{ adj.swal=[a,b].filter(x=>typeof x==='string').join(': ') || 'swal'; return Promise.resolve(true); };
      if(typeof w.toastMessage==='function'){ const asli=w.toastMessage; w.toastMessage=function(h,m){ adj.swal=[h,m].filter(x=>typeof x==='string').join(': '); try{ return asli.apply(this, arguments); }catch(e){} }; }
    }
    return d;
  }, 20000);
  if(!d){
    const dd=adjFD(k);
    if(dd && dd.querySelector('input[type=password]')) throw new Error('sesi BO habis');
    throw new Error(`halaman ${P.nama} gagal dimuat`);
  }
  return d;
}
const adjVis = (k, el) => !!el && el.getClientRects().length>0 && adjFW(k).getComputedStyle(el).display!=='none';
function adjSet(k, el, v){
  const w=adjFW(k);
  el.value=v;
  if(w.jQuery) w.jQuery(el).trigger('input').trigger('keyup').trigger('change');
  else { el.dispatchEvent(new w.Event('input',{bubbles:true})); el.dispatchEvent(new w.Event('change',{bubbles:true})); }
}
function adjPilih(k, sel, v){
  const w=adjFW(k);
  if(w.jQuery) w.jQuery(sel).val(v).trigger('change'); else { sel.value=v; sel.dispatchEvent(new w.Event('change',{bubbles:true})); }
  return sel.value===v;
}
// Elemen di dalam form yang lagi aktif (BO punya id dobel di bagian adjust / non-adjust)
const adjAktif = (k, d, sel) => [...d.querySelectorAll(`#${ADJ_PAGE[k].form} ${sel}`)].find(e=>!e.disabled && adjVis(k, e)) || null;

// Cari member. key: 'user_name' (Username) / 'agent_id' (User ID)
async function adjCari(k, d, q, key){
  const P=ADJ_PAGE[k];
  const box=d.getElementById(P.box);
  box.innerHTML='';
  adj.swal='';
  const opt=d.getElementById('member_option');
  if(opt && !adjPilih(k, opt, key)) throw new Error('opsi cari "'+key+'" nggak ada di BO');
  const inp=d.querySelector('input#player_id[type=text]') || d.getElementById('player_id');
  inp.value=q;
  const btn=d.getElementById('agent_search');
  btn.disabled=false; btn.removeAttribute('disabled');
  btn.click();
  const h=await amWait(()=>{
    if(adj.swal) return {err:adj.swal};
    const u=box.querySelector('#user_name');
    if(u && d.getElementById(P.siap)) return {ok:true, member:(u.value||'').trim(), saldo:angka((d.getElementById(P.saldo)||{}).value)};
    const t=(box.textContent||'').replace(/\s+/g,' ').trim();
    if(t && /not exist|not found|tidak (ada|ditemukan)/i.test(t)) return {err:t.slice(0,80)};
    return null;
  }, 15000);
  if(!h) throw new Error('search member timeout');
  return h;
}
// Urutan cari: Username -> User ID -> (kalau ada) kode cadangan
async function adjCariMember(k, d, id, alt){
  const coba=[[id,'user_name'],[id,'agent_id']];
  if(alt && alt!==id) coba.push([alt,'user_name'],[alt,'agent_id']);
  for(const [q,key] of coba){
    const h=await adjCari(k, d, q, key);
    if(!h.err){ h.key=key; h.q=q; return h; }
  }
  throw new Error(`member "${id}" nggak ketemu di ${ADJ_PAGE[k].nama}`);
}

// Centang Adjustment DULU, tunggu kolom jumlah adjustment kebuka (kayak klik manual di BO)
async function adjCentang(k, d, idJumlah){
  const w=adjFW(k);
  const cb=d.querySelector(`#${ADJ_PAGE[k].form} #adjustment`) || d.getElementById('adjustment');
  if(!cb) throw new Error('centang Adjustment nggak ada di form BO');
  const terbuka=()=>{ const e=d.getElementById(idJumlah); return e && !e.disabled && adjVis(k, e) ? e : null; };
  if(!cb.checked) cb.click();
  let el=await amWait(terbuka, 2500);
  if(!el){
    // klik belum ke-handle -> paksa lewat handler jQuery BO
    if(!cb.checked) cb.checked=true;
    if(w.jQuery) w.jQuery(cb).triggerHandler('click');
    el=await amWait(terbuka, 2500);
  }
  if(!el){
    // terakhir: buka bagian adjust persis kayak handler BO
    const $j=w.jQuery;
    if($j){
      $j('.non-adjust').addClass('d-none'); $j('.adjust').removeClass('d-none');
      $j('.adjust input').attr('disabled', false);
      $j('.non-adjust select').attr('disabled', true); $j('.non-adjust input').attr('disabled', true);
    }
    el=await amWait(terbuka, 1500);
  }
  if(!el || !cb.checked) throw new Error('centang Adjustment nggak kebuka (kolom jumlah adjustment masih terkunci)');
  return el;
}
async function adjIsiJumlah(k, el, amt){
  adjSet(k, el, String(amt));
  await sleep(1200);   // BO validasi nominal / limit lewat ajax
  const nilai=parseInt(String(el.value).replace(/[^\d.]/g,''))||0;
  if(nilai!==amt) throw new Error(`jumlah ditolak BO (jadi "${el.value}")${adj.swal?' · '+adj.swal:''}${adj.alert?' · '+adj.alert:''}`);
}
function adjIsiReason(k, d, teks){
  const rs=adjAktif(k, d, '[name="reason"]');
  if(rs) adjSet(k, rs, teks||'');
}

// Deposit biasa
async function adjIsiBiasa(d, r, cfgA){
  const k='dep';
  const cb=d.getElementById('adjustment');
  if(cb && cb.checked){ cb.click(); await sleep(400); }
  const dm=d.getElementById('deposit_method');
  if(dm){
    const o=[...dm.options].find(x=>/^bank$/i.test(x.text.trim())) || [...dm.options].find(x=>/bank/i.test(x.text));
    if(!o) throw new Error('Deposit Method "Bank" nggak ada');
    adjPilih(k, dm, o.value);
    await sleep(700);
  }
  const snd=await amWait(()=>{
    const s=d.getElementById('sender_bank_id'); if(!s || s.disabled) return null;
    const o=[...s.options].find(x=>x.value && !/please select|pilih/i.test(x.text));
    return o ? {s, o} : null;
  }, 8000);
  if(!snd) throw new Error('member nggak punya Sender Fund Account');
  adjPilih(k, snd.s, snd.o.value);
  const reB=new RegExp('^\\s*'+cfgA.bank.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'\\b','i');
  const sels=[...d.querySelectorAll('#save_admin_deposit select[name="new_method_id"]')];
  const bankSel=sels.find(s=>!s.disabled && [...s.options].some(o=>reB.test(o.text)));
  if(!bankSel){
    const ada=sels.some(s=>[...s.options].some(o=>reB.test(o.text)));
    throw new Error(ada ? `Bank ${cfgA.bank} ada tapi bukan di Deposit Method Bank` : `Bank ${cfgA.bank} nggak ada di pilihan Bank BO`);
  }
  const bo=[...bankSel.options].find(o=>reB.test(o.text));
  adjPilih(k, bankSel, bo.value);
  await sleep(700);
  const pr=d.getElementById('promotion_id');
  if(pr){ const kosong=[...pr.options].find(o=>!o.value || /no promotion/i.test(o.text)); if(kosong) adjPilih(k, pr, kosong.value); }
  const amtEl=d.getElementById('deposit_amount');
  if(!amtEl || amtEl.disabled) throw new Error('kolom Deposit Amount nggak aktif');
  await adjIsiJumlah(k, amtEl, r.amt);
  const ref=d.getElementById('reference_no');
  if(ref && r.ref) adjSet(k, ref, r.ref);
  adjIsiReason(k, d, cfgA.reason);
  return `${snd.o.text.replace(/\s+/g,' ').trim().slice(0,30)} → ${bo.text.replace(/\s+/g,' ').trim().slice(0,30)}`;
}
// Manual adjustment deposit: centang Adjustment -> Jumlah Adjustment -> Reason
async function adjIsiManual(d, r){
  const el=await adjCentang('dep', d, 'deposit_amount1');
  await adjIsiJumlah('dep', el, r.amt);
  adjIsiReason('dep', d, r.reason);
  return 'Adjustment';
}
// Adjust withdrawal: Wallet Type -> centang Adjustment -> Withdraw Amount -> Reason
async function adjIsiWd(d, r){
  const k='wd';
  const wt=d.getElementById('wallet_type');
  if(wt && r.wallet!=null && wt.value!==String(r.wallet)){
    if(!adjPilih(k, wt, String(r.wallet))) throw new Error('Wallet Type nggak ada di BO');
    await sleep(500);
  }
  const el=await adjCentang(k, d, 'amount1');
  await adjIsiJumlah(k, el, r.amt);
  adjIsiReason(k, d, r.reason);
  return 'Adjustment · wallet '+(r.wallet==1?'Commission':'Game');
}

// Pesan hasil dari halaman respon BO
function adjBacaRespon(doc, url){
  if(/login|signin/i.test(url||'') || doc.querySelector('input[type=password]')) return {ok:false, pesan:'sesi BO habis'};
  const s=[...doc.scripts].filter(x=>!x.src).map(x=>x.textContent).join('\n');
  let m=s.match(/swal\(\s*(['"`])([^'"`]*)\1\s*,\s*(['"`])([^'"`]*)\3\s*,\s*(['"`])(success|error|warning|info)\5/i);
  if(m) return {ok:m[6].toLowerCase()==='success', pesan:(m[2]+' '+m[4]).trim()};
  m=s.match(/toastr\.(success|error|warning|info)\(\s*(['"`])([^'"`]*)\2/i);
  if(m) return {ok:m[1].toLowerCase()==='success', pesan:m[3]};
  const al=[...doc.querySelectorAll('.alert-success,.alert-danger,.alert-warning,.alert')]
    .map(e=>e.textContent.replace(/[×\s]+/g,' ').trim()).filter(x=>x && x.length<300)[0];
  if(al) return {ok: /success|berhasil|sukses/i.test(al) && !/fail|error|gagal|invalid/i.test(al) ? true : (/fail|error|gagal|invalid|exceed|limit|not|insufficient/i.test(al) ? false : null), pesan:al};
  return {ok:null, pesan:''};
}
// Submit lewat tombol Submit BO (handler + validasi BO tetap jalan), tunggu halaman hasil
async function adjSubmit(k, d){
  const P=ADJ_PAGE[k], w=adjFW(k);
  const f=d.getElementById(P.form);
  if(!f) throw new Error(`form ${P.nama} nggak ketemu`);
  const btn=f.querySelector('#submit, button[type=submit]');
  adj.swal=''; adj.alert='';
  w.__wdmLama=true;
  if(f.requestSubmit) f.requestSubmit(btn||undefined); else if(btn) btn.click(); else f.submit();
  const h=await amWait(()=>{
    const w2=adjFW(k); let d2=null; try{ d2=adj.frames[k].contentDocument; }catch(e){}
    if(w2 && !w2.__wdmLama && d2 && d2.readyState==='complete' && d2.body) return {nav:true, d:d2, url:String(w2.location.href)};
    if(w2 && w2.__wdmLama && (adj.swal || adj.alert)) return {msg:adj.swal||adj.alert};
    return null;
  }, 25000);
  if(!h) return {ok:null, pesan:'nggak ada respon dari BO', terkirim:true};
  if(h.msg){
    // validasi BO nolak (halaman nggak pindah). Tunggu sebentar kalau ternyata tetap ke-submit.
    const nav=await amWait(()=>{ const w2=adjFW(k); return w2 && !w2.__wdmLama ? true : null; }, 2500);
    if(!nav) return {ok:false, pesan:h.msg, terkirim:false};
    await amWait(()=>{ const dd=adjFD(k); return dd && dd.readyState==='complete' ? dd : null; }, 15000);
    return Object.assign(adjBacaRespon(adjFD(k), String(adjFW(k).location.href)), {terkirim:true});
  }
  return Object.assign(adjBacaRespon(h.d, h.url), {terkirim:true});
}

// ---------- CONFIRM DI INSTANT TRANSACTION ----------
function adjTrxRows(){
  const t=cariTabel(); if(!t) return [];
  const ths=[...t.querySelectorAll('thead th')].map(th=>th.innerText.trim().toLowerCase());
  const ix=(re,def)=>{ const i=ths.findIndex(x=>re.test(x)); return i>=0?i:def; };
  const K={date:ix(/transaction date/,1), trx:ix(/transaction id/,2), user:ix(/username/,4), ref:ix(/^ref/,5), method:ix(/fund method/,6), status:ix(/^status/,8), debit:ix(/^debit/,10), credit:ix(/^credit/,11)};
  let trs=null;
  try{ const jq=PW.jQuery; if(jq && jq.fn.dataTable && jq.fn.dataTable.isDataTable(t)) trs=[...jq(t).DataTable().rows().nodes()]; }catch(e){ trs=null; }
  if(!trs || !trs.length) trs=[...t.querySelectorAll('tbody tr')];
  return trs.map(tr=>{
    const a=tr.querySelector('a.confirm-link'); if(!a) return null;
    const c=i=>tr.children[i] ? tr.children[i].innerText.trim().replace(/\s+/g,' ') : '';
    const href=a.getAttribute('href')||'';
    const m=href.match(/\/confirm\/([^/?#]+)/);
    return { a, href, id:m?m[1]:c(K.trx), user:c(K.user), ref:c(K.ref), method:c(K.method), status:c(K.status),
             debit:angka(c(K.debit)), credit:angka(c(K.credit)), date:c(K.date), type:String(a.dataset.type||'') };
  }).filter(Boolean);
}
async function adjRefreshTabel(){ klikSearch(); await sleep(2500); }
// Cari transaksi baru hasil submit: member + nominal sama, belum ada sebelum submit, ref sama kalau ada
function adjCariTrx(r, k, sebelum){
  const user=String(r.member||r.id).toLowerCase(), tipe=ADJ_PAGE[k].tipe;
  const list=adjTrxRows().filter(x=>{
    if(x.user.toLowerCase()!==user) return false;
    if(x.type && x.type!==tipe) return false;
    const nom = k==='wd' ? (x.debit||x.credit) : (x.credit||x.debit);
    if(nom==null || Math.round(nom)!==r.amt) return false;
    if(adj.confirmed.has(x.id)) return false;
    return true;
  });
  if(r.ref){ const pas=list.find(x=>x.ref && x.ref.toLowerCase().includes(r.ref.toLowerCase())); if(pas) return pas; }
  const baru=list.filter(x=>!sebelum.has(x.id));
  if(!baru.length) return null;
  return baru.sort((a,b)=>String(b.date).localeCompare(String(a.date)))[0];
}
// Confirm = request yang sama dengan klik tombol Confirm BO + OK di popup "Are you sure…"
async function adjConfirmTrx(x){
  const pay=String(x.a.dataset.payment||'');
  if(pay && !/coin2pay/i.test(pay)) return {ok:false, pesan:'transaksi ini minta pilih Payment Gateway — confirm manual di tabel'};
  const vr=(document.querySelector('input[name="view_redirect"]')||{}).value||'';
  const href=absUrl(x.href);
  const url=href+(href.includes('?')?'&':'?')+'view_redirect='+encodeURIComponent(vr);
  const res=await fetch(url, {credentials:'include', headers:{'X-Requested-With':'XMLHttpRequest','Accept':'application/json, text/javascript, */*'}});
  if(res.redirected && /login|signin/i.test(res.url)) return {ok:false, pesan:'sesi BO habis'};
  const t=await res.text();
  let d=null; try{ d=JSON.parse(t); }catch(e){}
  if(!d) return {ok:res.ok?null:false, pesan:res.ok?'respon confirm bukan JSON':'HTTP '+res.status};
  const ok = d.s==='success' || d.status==='success' || d.success===true;
  return {ok, pesan:d.m||d.message||''};
}
async function adjKonfirmasi(r, k, sebelum, lbl){
  let x=null;
  for(let i=0;i<4 && !x;i++){
    lbl(`Cari transaksi di Instant Transaction${i?' ('+(i+1)+')':''}…`);
    await adjRefreshTabel();
    x=adjCariTrx(r, k, sebelum);
  }
  if(!x) return {ok:false, pesan:'transaksinya nggak ketemu di Instant Transaction — confirm manual'};
  lbl('Confirm '+x.id+'…');
  const h=await adjConfirmTrx(x);
  if(h.ok!==false) adj.confirmed.add(x.id);
  klikSearch();
  return Object.assign(h, {id:x.id});
}

// ---------- SATU TRANSAKSI: cari -> isi -> submit -> confirm ----------
async function adjSatu(r, cfgA){
  const jenis=r.jenis, k = jenis==='wd' ? 'wd' : 'dep';
  const rend=()=>jenis==='biasa'?adjRender():adjRenderManual();
  const lbl=s=>{ r.pesan=s; rend(); };
  if(jenis==='biasa' && adjSudah(r.ref)) throw new Error('Reference ini udah pernah di-submit');
  let d=await adjSiap(k);
  lbl('Cari member '+r.id+'…');
  const m=await adjCariMember(k, d, r.id, r.alt);
  r.member=m.member;
  if(jenis==='wd' && r.wallet!=1 && m.saldo!=null && m.saldo<r.amt) throw new Error(`saldo Game ${fmtSaldo(m.saldo)} kurang dari Rp ${formatRibuan(r.amt)}`);
  lbl('Isi form '+m.member+'…');
  const info = jenis==='biasa' ? await adjIsiBiasa(d, r, cfgA) : jenis==='manual' ? await adjIsiManual(d, r) : await adjIsiWd(d, r);
  // transaksi member ini yang udah ada sebelum submit (biar yang di-confirm pasti yang baru)
  await adjRefreshTabel();
  const sebelum=new Set(adjTrxRows().map(x=>x.id));
  lbl('Submit…');
  const h=await adjSubmit(k, d);
  if(h.ok===false && !h.terkirim) throw new Error('BO: '+(h.pesan||'gagal'));
  if(h.ok===false) throw new Error('BO: '+(h.pesan||'gagal'));
  if(jenis==='biasa') adjTandaiDone(r.ref, {id:r.id, amt:r.amt, member:m.member});
  // CONFIRM di Instant Transaction
  const c=await adjKonfirmasi(r, k, sebelum, lbl);
  if(c.ok===false) return {state:'warn', pesan:`submit OK${h.pesan?' ('+h.pesan+')':''} · ${c.pesan}`};
  // cek saldo sesudah confirm
  lbl('Cek saldo…');
  let saldo=null;
  try{ d=await adjSiap(k); const m2=await adjCari(k, d, m.q, m.key); saldo=m2.saldo; }catch(e){}
  const ket=(m.saldo!=null && saldo!=null) ? `saldo ${fmtSaldo(m.saldo)} → ${fmtSaldo(saldo)}` : '';
  return {state:c.ok?'ok':'warn', pesan:[`confirm ${c.id}${c.pesan?': '+c.pesan:''}`, ket, info].filter(Boolean).join(' · ')};
}

async function adjJalan(list){
  if(adj.busy){ toast('Adjust masih jalan, tunggu sebentar'); return; }
  if(typeof isRunning!=='undefined' && isRunning){ await amWait(()=>!isRunning || null, 15000); }
  const cfgA=adjCfg();
  adjSetBusy(true);
  let nOk=0, nGagal=0;
  try{
    for(let i=0;i<list.length;i++){
      const r=list[i];
      const rend=()=>r.jenis==='biasa'?adjRender():adjRenderManual();
      r.state='jalan'; r.pesan='';
      adjStatus(`Memproses ${i+1}/${list.length} · ${r.id} · Rp ${formatRibuan(r.amt)}`);
      rend();
      const nama=JENIS_LBL[r.jenis];
      const lbl=`${r.id} – Rp ${formatRibuan(r.amt)}${r.ref?' · '+r.ref:''}`;
      try{
        const h=await adjSatu(r, cfgA);
        r.state=h.state; r.pesan=h.pesan; r.pilih=false;
        if(h.state==='ok'){ nOk++; log('ok', `${nama}: ${lbl}`, (r.member||'')+' · '+h.pesan); }
        else log('info', `${nama} (cek BO): ${lbl}`, (r.member||'')+' · '+h.pesan);
      }catch(e){
        nGagal++;
        r.state='gagal'; r.pesan=e.message;
        log('err', `${nama} gagal: ${lbl}`, e.message);
        adjBuang('dep'); adjBuang('wd');   // halaman baru buat transaksi berikutnya
        if(/sesi BO habis/.test(e.message)){ adjStatus('Sesi BO habis — login ulang dulu', true); break; }
      }
      rend();
      if(i<list.length-1) await sleep(ADJ_JEDA_MS);
    }
    adjStatus(`Selesai · ${nOk} sukses${nGagal?' · '+nGagal+' gagal':''}`, nGagal>0);
    toast(`Adjust selesai: ${nOk} sukses${nGagal?', '+nGagal+' gagal':''}`);
  } finally {
    adjSetBusy(false);
    refreshData().catch(()=>{});
  }
}

// ---------- EVENT ----------
$('#adj-modes').addEventListener('click', e=>{
  const b=e.target.closest('button[data-mode]'); if(!b) return;
  adj.mode=b.dataset.mode;
  $('#adj-modes').querySelectorAll('button').forEach(x=>x.classList.toggle('act', x===b));
  root.querySelectorAll('.adj-sec').forEach(s=>s.classList.toggle('act', s.dataset.s===adj.mode));
  ({manual:$('#adj-m-id'), wd:$('#adj-w-id')}[adj.mode] || $('#adj-paste')).focus();
});
const adjDoFilter = ()=>{
  if(adj.busy) return;
  adjSimpanCfg();
  ADJ_ROWS=adjFilter($('#adj-paste').value);
  adjRender();
  const ok=ADJ_ROWS.filter(r=>!r.err).length, dob=ADJ_ROWS.filter(r=>r.state==='dobel').length;
  adjStatus(ADJ_ROWS.length ? `${ok} transaksi kebaca${dob?' · '+dob+' udah pernah di-submit':''}${ok<ADJ_ROWS.length?' · '+(ADJ_ROWS.length-ok)+' baris nggak valid':''}` : 'Nggak ada baris', !ok);
};
$('#adj-filter').addEventListener('click', adjDoFilter);
$('#adj-paste').addEventListener('paste', ()=>setTimeout(adjDoFilter, 50));
$('#adj-clear').addEventListener('click', ()=>{ if(adj.busy) return; $('#adj-paste').value=''; ADJ_ROWS=[]; adjRender(); adjStatus(''); $('#adj-paste').focus(); });
['#adj-bank','#adj-reason'].forEach(id=>$(id).addEventListener('change', adjSimpanCfg));
$('#adj-bank').addEventListener('input', e=>{ const el=e.target, pos=el.selectionStart; el.value=el.value.toUpperCase(); try{ el.setSelectionRange(pos,pos); }catch(_){} });
$('#adj-body').addEventListener('change', e=>{
  const c=e.target.closest('input.pick[data-i]'); if(!c) return;
  const r=ADJ_ROWS[+c.dataset.i]; if(r) r.pilih=c.checked;
  adjRender();
});
// edit langsung di tabel (username / nominal / reference)
$('#adj-body').addEventListener('change', e=>{
  const inp=e.target.closest('input.adj-in'); if(!inp) return;
  const r=ADJ_ROWS[+inp.dataset.i]; if(!r || adj.busy) return;
  const v=inp.value.trim();
  if(inp.dataset.f==='amt') r.amt=adjAngka(v.replace(/\s+/g,''));
  else if(inp.dataset.f==='ref') r.ref=v;
  else r.id=v;
  const lama=r.state;
  adjValidasi(r);
  if(!r.err && r.ref && ADJ_ROWS.some(x=>x!==r && x.ref && x.ref.toLowerCase()===r.ref.toLowerCase())){ r.err='Reference dobel di paste-an ini'; r.state='err'; }
  if(!r.err && (lama==='err' || inp.dataset.f!=='ref') && r.state==='siap') r.pilih=true;
  adjRender();
});
$('#adj-body').addEventListener('input', e=>{
  const inp=e.target.closest('input.adj-in.num'); if(!inp) return;
  const pos=inp.selectionStart, before=inp.value.length; inp.value=formatRibuan(inp.value); const d=inp.value.length-before; try{ inp.setSelectionRange(pos+d,pos+d); }catch(_){}
});
$('#adj-all').addEventListener('change', e=>{
  ADJ_ROWS.forEach(r=>{ if(!r.err && r.state!=='ok') r.pilih=e.target.checked; });
  adjRender();
});
$('#adj-go').addEventListener('click', ()=>{
  if(adj.busy) return;
  adjSimpanCfg();
  const list=ADJ_ROWS.filter(r=>r.pilih && !r.err);
  if(!list.length){ adjStatus('Centang dulu transaksi yang mau di-submit', true); return; }
  const dob=list.filter(r=>adjSudah(r.ref));
  if(dob.length){ adjStatus(`${dob.length} reference udah pernah di-submit — hilangkan centangnya`, true); dob.forEach(r=>{ r.state='dobel'; r.pilih=false; }); adjRender(); return; }
  const c=adjCfg();
  const tot=list.reduce((s,r)=>s+r.amt,0);
  const tanpaRef=list.filter(r=>!r.ref).length;
  const rinci=list.slice(0,10).map(r=>`• ${r.id} – Rp ${formatRibuan(r.amt)}`).join('\n')+(list.length>10?`\n… +${list.length-10} lagi`:'');
  if(!PW.confirm(`Submit & CONFIRM ${list.length} Admin Deposit (total Rp ${formatRibuan(tot)})?\nBank: ${c.bank} · Promotion: tidak ada${c.reason?'\nReason: '+c.reason:''}${tanpaRef?`\n\n⚠ ${tanpaRef} transaksi TANPA Reference No (nggak bisa dicek dobel).`:''}\n\n${rinci}`)) return;
  adjJalan(list);
});
// Manual adjustment deposit & adjust withdrawal
['#adj-m-amt','#adj-w-amt'].forEach(id=>$(id).addEventListener('input', function(){ const pos=this.selectionStart, before=this.value.length; this.value=formatRibuan(this.value); const d=this.value.length-before; try{ this.setSelectionRange(pos+d,pos+d); }catch(_){} }));
function adjSatuanGo(jenis){
  if(adj.busy) return;
  const p = jenis==='wd' ? 'w' : 'm';
  const id=$(`#adj-${p}-id`).value.trim(), amt=unformat($(`#adj-${p}-amt`).value), reason=$(`#adj-${p}-reason`).value.trim();
  const wallet = jenis==='wd' ? +$('#adj-w-wallet').value : null;
  if(!id){ adjStatus('Username / ID wajib diisi', true); $(`#adj-${p}-id`).focus(); return; }
  if(!amt){ adjStatus('Jumlah wajib diisi', true); $(`#adj-${p}-amt`).focus(); return; }
  const teks = jenis==='wd'
    ? `ADJUST WITHDRAWAL ${id}\nWallet: ${wallet==1?'Commission':'Game'} · Rp ${formatRibuan(amt)}${reason?'\nReason: '+reason:''}\n\nSubmit lalu langsung CONFIRM?`
    : `Manual Adjustment (Deposit) ${id} sebesar Rp ${formatRibuan(amt)}?${reason?'\nReason: '+reason:''}\n\nSubmit lalu langsung CONFIRM?`;
  if(!PW.confirm(teks)) return;
  const r={t:Date.now(), jenis, id, amt, reason, wallet, state:'siap'};
  ADJ_MANUAL.unshift(r); if(ADJ_MANUAL.length>30) ADJ_MANUAL.length=30;
  $(`#adj-${p}-amt`).value='';
  adjJalan([r]);
}
$('#adj-m-go').addEventListener('click', ()=>adjSatuanGo('manual'));
$('#adj-w-go').addEventListener('click', ()=>adjSatuanGo('wd'));
[['m','manual'],['w','wd']].forEach(([p,j])=>[`#adj-${p}-id`,`#adj-${p}-amt`,`#adj-${p}-reason`].forEach(id=>$(id).addEventListener('keydown', e=>{ if(e.key==='Enter' && !e.isComposing && !e.repeat){ e.preventDefault(); adjSatuanGo(j); } })));
// init
{ const c=adjCfg(); $('#adj-bank').value=c.bank; $('#adj-reason').value=c.reason; }
adjRender(); adjRenderManual();

// ===== MAIN FLOW =====
let scriptActive=false, timer=null, runId=0, isRunning=false, nextAt=0, lastScan=null;

function renderRun(){
  const b=$('#w-run');
  b.className='pill '+(scriptActive?'run':'stop');
  $('#w-run-t').textContent=scriptActive?'Running':'Stopped';
  const f=$('#w-f-st'); f.textContent=scriptActive?'● Script Aktif':'● Script Berhenti'; f.className=scriptActive?'':'off';
  document.getElementById('wdm-fab-dot').className='dot'+(scriptActive?' on':'');
  document.getElementById('wdm-fab-t').textContent='WD Manager · '+(scriptActive?'Running':'Stopped');
  if(lastScan) $('#w-f-last').textContent=tglKey(lastScan).split('-').reverse().join('/')+' '+jam(lastScan);
  uiRender();
}
const tickNext = setInterval(()=>{
  if(appStop) return;
  const el=$('#w-next'); if(!el) return;
  if(!scriptActive) el.textContent='-';
  else if(isRunning) el.textContent='memproses…';
  else if(nextAt){ const s=Math.max(0,Math.ceil((nextAt-Date.now())/1000)); el.textContent='Search '+s+'s · real-time'; }
}, 1000);
// v2.42.0: auto lagi jalan cuma ngunci tombol "Proses sekarang"; tombol manual cuma kekunci selama manual sendiri jalan
function setBusy(b){ ['#w-proc'].forEach(id=>$(id).classList.toggle('busy', b)); }
function setBusyManual(b){ ['#w-sel-c','#w-sel-r','#w-big-c'].forEach(id=>$(id).classList.toggle('busy', b)); }

let lagiRefresh=false, KEY_DIKENAL=new Set();
// cari=true -> klik Search BO dulu; cari=false -> cuma baca tabel yang ada sekarang (dipakai proses real-time)
async function refreshData(cari=true){
  if(appStop) return;
  if(cari){
    // v2.42.0: jalur lain lagi klik tombol Confirm di tabel BO -> tunggu selesai dulu sebelum Search (biar tabel nggak reload di tengah klik)
    for(let i=0; lagiKlik && i<300 && !appStop; i++) await sleep(200);
    lagiRefresh=true;
    try{ await refreshTabelBO(); } finally { setTimeout(()=>{ lagiRefresh=false; }, 300); }
  }
  ROWS=scan(); lastScan=new Date(); KEY_DIKENAL=new Set(ROWS.map(r=>r.key));
  await bridgeSync(); tandaiRefund();
  await muatOpsiBO();
  rapikanPilih();
  renderPending(); renderRun(); renderRefund();
  cekWL();   // win/lose + cek sport, jalan di belakang (nggak ditunggu)
  cekWB();   // v2.92.0: cek INVALID WB100% (WD ditahan sampai selesai dicek)
  if(root.querySelector('.view.act[data-view="account"]')) amIsiAgent();
}

// Baris yang gagal: manual -> langsung boleh diproses auto lagi; auto -> coba lagi setelah 30 detik
// Kuncinya per aksi, jadi gagal confirm nggak ngeblok reject (dan sebaliknya).
function tandaGagal(r){
  const k=r.plan.a+':'+r.key;
  if(r.plan.src==='manual') SUDAH.delete(k);
  else SUDAH.set(k, Date.now()-SUDAH_TTL_MS+RETRY_GAGAL_MS);
}

// Cek langsung di tabel BO: baris ini sekarang double confirm?
function masihDouble(key){
  const t=cariTabel(); if(!t) return false;
  const k=kolom(t);
  return [...t.querySelectorAll('tbody tr')].some(tr=>{
    const cb=tr.querySelector('input.multi_check[name="multi[]"]');
    const c=tr.children[k.trx];
    const trx=c?c.innerText.trim().replace(/\s+/g,' '):'';
    return ((cb&&cb.value)===key || trx===key) && isDouble(tr);
  });
}

// Reject per baris. Return false kalau proses harus berhenti.
// v2.13.0: auto reject non-refund (gateway diblokir) NGGAK PERNAH nyentuh double confirm.
//          Double confirm cuma lewat jalur refund (dicek ulang ke bridge tepat sebelum reject).
async function doReject(rej, stopped){
  let habis=false;
  await paralel(rej, PARALEL_REJECT, async r=>{
    if(stopped() || habis) return;
    const tagSrc=(({refund:' [REFUND]', manual:' [MANUAL]', qhgagal:' [GAGAL PG]'})[r.plan.src]||'')+(r.dbl?' [DOUBLE CONFIRM]':'');
    const lbl=`${r.user} (${r.gw||'-'}) – Rp ${formatRibuan(r.nominal||0)}${tagSrc}`;
    // pengaman: auto reject selain refund nggak boleh kena double confirm
    if((r.plan.src==='gateway' || r.plan.src==='qhgagal') && r.bo==='kuning'){
      log('info',`Dilewati: ${lbl}`,'lagi diproses PG (oren di BO)');
      return;
    }
    if(r.plan.src!=='refund' && r.plan.src!=='manual' && r.plan.src!=='qhgagal' && (r.dbl || masihDouble(r.key))){
      log('info',`Dilewati: ${lbl}`,'DOUBLE CONFIRM — cuma boleh di-reject kalau REFUND');
      return;
    }
    if(!klaim(r, lbl, 'reject')) return;
    try{
    SUDAH.set('reject:'+r.key, Date.now());
    if(!r.rejectUrl){ log('err',`Reject gagal: ${lbl}`,'tombol reject nggak ada di baris'); tandaGagal(r); return; }
    // refund auto: cek ulang ke bridge detik ini, masih refund nggak
    if(r.plan.src==='refund'){
      let fresh;
      try{ fresh=await fetchRefunds(); }catch(e){ log('err',`Reject refund dibatalkan: ${lbl}`,'refund nggak bisa dicek ulang'); tandaGagal(r); return; }
      if(!fresh.has(normTid(r.trx))){ log('info',`Dilewati: ${lbl}`,'udah nggak refund di qrishoki'); return; }
    }
    // v3.2.0 GAGAL PG: cek ulang ke qrishoki detik ini (semua status). Ada -> nggak di-reject.
    if(r.plan.src==='qhgagal'){
      let ada;
      try{ ada=await qgDiQrishoki(); }catch(e){ log('err',`Reject GAGAL PG ditunda: ${lbl}`,'qrishoki nggak bisa dicek: '+e.message); tandaGagal(r); return; }
      const st=ada.get(normTid(r.trx));
      if(st){ log('info',`Dilewati: ${lbl}`,'ada di qrishoki (status '+st+')'); PGSENT.delete(normTid(r.trx)); pgSentSimpan(); return; }
    }
    let h;
    try{ h=await rejectSatu(r.rejectUrl, r.plan.alasan); }catch(e){ h={ok:false, pesan:e.message}; }
    if(h.ok){
      DITOLAK.set(r.key, Date.now()); tandaSelesai('reject', r.key);
      tambahStat('r',1); log('rej',`Reject: ${lbl}`,'Alasan: '+r.plan.alasan);
      if(r.refund || r.plan.src==='refund'){ DONE[normTid(r.trx)]=Date.now(); simpanDone(); }
      if(PGSENT.delete(normTid(r.trx))) pgSentSimpan();
    }
    else {
      log('err',`Reject gagal: ${lbl}`, h.pesan||'gagal');
      tandaGagal(r);
      if(/sesi BO habis/.test(h.pesan)) habis=true;
    }
    } finally { lepas(r); }
  });
  if(habis){ matikan('Sesi BO habis. Login ulang lalu Start lagi.'); return false; }
  return true;
}

// Confirm (tombol BO dulu, lalu checkbox per PG). SELALU lewat Payment Gateway. Return false kalau proses harus berhenti.
// v2.12.1: baris DOUBLE CONFIRM dibuang dari daftar sebelum apa pun dikirim.
async function doConfirm(con, stopped){
  con=con.filter(c=>{
    if(!c.dbl) return true;
    log('info',`Dilewati: ${c.user} – Rp ${formatRibuan(c.nominal||0)} [DOUBLE CONFIRM]`,'double confirm nggak boleh di-confirm');
    return false;
  });
  // pengaman terakhir (semua jalur: auto / Confirm Terpilih / Confirm >= 2jt)
  con=con.filter(c=>{
    const id=normTid(c.trx);
    if(!udahDitolak(c.key) && !REFUND_IDS.has(id) && !DONE[id]) return true;
    log('info',`Dilewati: ${c.user} – Rp ${formatRibuan(c.nominal||0)}`, udahDitolak(c.key)?'barusan di-reject — nggak boleh di-confirm':'ada di daftar refund — nggak pernah di-confirm');
    return false;
  });
  const conTombol=con.filter(c=>c.plan.via==='tombol');
  // 1) yang bisa lewat request langsung: barengan, di belakang layar
  let habis=false;
  await paralel(conTombol.filter(c=>c.cPay!=null), PARALEL_CONFIRM, async c=>{
    if(stopped() || habis) return;
    const lbl=`${c.user} (${c.gw||'-'}) – Rp ${formatRibuan(c.nominal||0)}`;
    if(!klaim(c, lbl)) return;
    try{
    SUDAH.set('confirm:'+c.key, Date.now());
    let h;
    try{ h=await confirmSatuReq(c); }catch(e){ h={ok:false, pesan:e.message}; }
    if(h.ok || h.ok===null) pgSentCatat([c]);
    if(h.ok){ tandaSelesai('confirm', c.key); tambahStat('c',1); log('ok',`Confirm: ${lbl}`, h.pesan); }
    else if(h.ok===null){ tandaSelesai('confirm', c.key); log('info',`Confirm (cek BO): ${lbl}`, h.pesan); }
    else if(h.hilang) log('info',`Dilewati: ${lbl}`, h.pesan);
    else { log('err',`Confirm gagal: ${lbl}`, h.pesan||'gagal'); tandaGagal(c); if(/sesi BO habis/.test(h.pesan)) habis=true; }
    } finally { lepas(c); }
  });
  if(habis){ matikan('Sesi BO habis. Login ulang lalu Start lagi.'); return false; }
  // 2) BO lain (tombol tanpa data PG): cara lama, klik tombol satu-satu
  const conKlik=conTombol.filter(c=>c.cPay==null);
  // cara klik pakai tabel & popup BO -> cuma 1 jalur yang boleh klik dalam satu waktu (auto / manual gantian)
  if(conKlik.length){ for(let i=0; lagiKlik && i<600 && !stopped(); i++) await sleep(200); }
  lagiKlik = conKlik.length>0;   // cara klik butuh tabel diam -> Search ditahan dulu
  try{
  for(let i=0;i<conKlik.length;i++){
    if(stopped()) return false;
    const c=conKlik[i];
    const lbl=`${c.user} (${c.gw||'-'}) – Rp ${formatRibuan(c.nominal||0)}`;
    if(!klaim(c, lbl)) continue;
    try{
    SUDAH.set('confirm:'+c.key, Date.now());
    let h;
    try{ h=await confirmLewatTombol(c.key); }catch(e){ h={ok:false, pesan:e.message}; }
    if(h.ok || h.ok===null) pgSentCatat([c]);
    if(h.ok){ tandaSelesai('confirm', c.key); tambahStat('c',1); log('ok',`Confirm: ${lbl}`, h.pesan); }
    else if(h.ok===null){ tandaSelesai('confirm', c.key); log('info',`Confirm (cek BO): ${lbl}`, h.pesan); }   // status nggak jelas -> jangan dicoba ulang
    else if(h.hilang) log('info',`Dilewati: ${lbl}`, h.pesan);
    else { log('err',`Confirm gagal: ${lbl}`, h.pesan||'gagal'); tandaGagal(c); }
    } finally { lepas(c); }
    // tabel BO bisa ke-refresh setelah confirm -> baca ulang (cepat) biar tombol berikutnya masih valid
    if(i<conKlik.length-1){ await sleep(300); ROWS=scan(); tandaiRefund(); }
  }
  } finally { lagiKlik=false; }
  if(stopped()) return false;

  // checkbox: dikelompokkan per PG, tiap grup 1 request dengan payment = PG itu
  const conMulti=con.filter(c=>c.plan.via==='multi');
  const grup={};
  conMulti.forEach(c=>{
    if(!c.pgw || c.pgw==='0'){ log('info',`Dilewati: ${c.user} – Rp ${formatRibuan(c.nominal||0)}`,'nggak ada PG, dibiarkan pending (anti manual)'); return; }
    (grup[c.pgw]=grup[c.pgw]||[]).push(c);
  });
  for(const [pg, list0] of Object.entries(grup)){
    if(stopped()) return false;
    const list=list0.filter(c=>klaim(c, `${c.user} (${c.gw||'-'}) – Rp ${formatRibuan(c.nominal||0)}`));
    if(!list.length) continue;
    list.forEach(c=>SUDAH.set('confirm:'+c.key, Date.now()));
    try{
      const h=await confirmBanyak(list);
      if(h.ok){
        pgSentCatat(list);
        list.forEach(c=>tandaSelesai('confirm', c.key));
        tambahStat('c',list.length);
        list.forEach(c=>log('ok',`Confirm via PG ${pg}: ${c.user} (${c.gw||'-'}) – Rp ${formatRibuan(c.nominal||0)}`));
        if(h.pesan) log('info','BO: '+h.pesan);
      } else { log('err',`Confirm ${list.length} WD via PG ${pg} gagal`, h.pesan||'gagal'); list.forEach(c=>tandaGagal(c)); }
    }catch(e){
      log('err',`Confirm via PG ${pg} gagal`, e.message);
      list.forEach(c=>tandaGagal(c));
      if(/sesi BO habis/.test(e.message)){ list.forEach(lepas); matikan('Sesi BO habis. Login ulang lalu Start lagi.'); return false; }
    }
    finally{ list.forEach(lepas); }
  }
  return true;
}

async function jalankan(force, cuma, cari=true){
  if(appStop) return;
  if(isRunning){ if(!cari) adaPerubahan=true; return; }
  if(!scriptActive && !force) return;
  isRunning=true;
  const myId=runId, stopped=()=>myId!==runId;
  setBusy(true);
  try{
    adaPerubahan=false;
    await refreshData(cari);
    if(stopped()) return;
    // plan dulu, baru cek "udah diproses" per aksi -> WD yang barusan di-confirm tetap bisa di-reject kalau jadi refund
    const tgt=ROWS.map(r=>Object.assign({}, r, {plan:rencana(r)})).filter(r=>!sudahDiproses(r.plan.a+':'+r.key));
    let rej=tgt.filter(r=>r.plan.a==='reject'), con=tgt.filter(r=>r.plan.a==='confirm' && !r.dbl);
    if(cuma==='refund'){ rej=rej.filter(r=>r.plan.src==='refund'); con=[]; }
    if(!rej.length && !con.length) return;
    log('scan',`Scan: ${ROWS.length} pending · ${con.length} confirm · ${rej.length} reject`);
    if(!await doReject(rej, stopped)) return;
    if(!await doConfirm(con, stopped)) return;
    if(!stopped()) klikSearch();   // refresh tabel BO di belakang -> hasilnya diproses real-time
  } finally {
    if(myId===runId) isRunning=false;
    setBusy(false);
    // tabel BO berubah waktu lagi proses (mis. BO reload habis confirm) -> langsung proses lagi
    if(scriptActive && myId===runId && adaPerubahan && !appStop){ adaPerubahan=false; clearTimeout(rtT); rtT=setTimeout(prosesRT, 300); }
  }
}

// ===== PROSES MANUAL (baris yang dicentang) =====
let segarBelakang=null;
async function prosesManual(aksi){
  if(manualJalan){ toast('Proses manual sebelumnya masih jalan, tunggu sebentar'); return; }
  const keys=new Set(PILIH);
  const awal=ROWS.filter(r=>keys.has(r.key));
  if(!awal.length){ toast('Centang dulu WD yang mau diproses'); return; }
  const alasan=cfg.manualRemark;

  if(aksi==='confirm'){
    if(cfg.refundOn && bridgeErr){ toast(namaSrc()+' error — confirm ditahan dulu'); return; }
    const bisa=awal.filter(r=>!r.refund && !r.dbl);
    const nRf=awal.filter(r=>r.refund).length, nDbl=awal.filter(r=>r.dbl && !r.refund).length;
    if(!bisa.length){ toast('Yang dicentang semuanya REFUND / DOUBLE CONFIRM — nggak bisa di-confirm'); return; }
    const tot=bisa.reduce((s,r)=>s+(r.nominal||0),0);
    const catatan=(nRf?`\n\n${nRf} WD REFUND dilewati (nggak akan di-confirm).`:'')+(nDbl?`\n${nDbl} WD DOUBLE CONFIRM dilewati (nggak akan di-confirm).`:'');
    if(!PW.confirm(`Confirm ${bisa.length} WD (total Rp ${formatRibuan(tot)||0}) lewat Payment Gateway?`+catatan)) return;
  } else {
    if(!alasanValid(alasan)){ toast('Alasan itu nggak ada di form BO — pilih alasan lain'); return; }
    const tot=awal.reduce((s,r)=>s+(r.nominal||0),0);
    const nDblBukanRf=awal.filter(r=>r.dbl && !r.refund).length;
    const warn=nDblBukanRf?`\n\n⚠ ${nDblBukanRf} WD DOUBLE CONFIRM yang dicentang BUKAN refund (nggak ada di bridge). Yakin tetap di-reject?`:'';
    if(!PW.confirm(`Reject ${awal.length} WD (total Rp ${formatRibuan(tot)||0}) pakai alasan:\n${alasan}?`+warn)) return;
  }

  manualJalan=true;
  const myId=runId, stopped=()=>myId!==runId || appStop;
  setBusyManual(true);
  awal.forEach(r=>UI_PROSES.set(r.key, aksi)); renderPending();   // v3.3.5: langsung kelihatan, nggak nunggu BO
  const barengAuto=isRunning;
  if(barengAuto) log('info','Manual jalan barengan sama auto','WD yang lagi diproses auto otomatis dilewati');
  try{
    if(segarBelakang) await segarBelakang;   // refresh dari proses manual sebelumnya kelar dulu
    // auto lagi jalan -> jangan klik Search (bisa tabrakan), cukup baca tabel yang ada sekarang
    if(barengAuto || isRunning){ ROWS=scan(); tandaiRefund(); }
    else await refreshData();   // baca ulang tabel biar data paling baru
    if(stopped()) return;
    const fresh=ROWS.filter(r=>keys.has(r.key));
    const hilang=keys.size-fresh.length;
    if(hilang>0) log('info',`${hilang} WD terpilih udah nggak ada di tabel`,'mungkin udah diproses');

    if(aksi==='confirm'){
      if(cfg.refundOn && bridgeErr){ log('err','Confirm manual dibatalkan','refund nggak bisa dicek'); return; }
      const list=[];
      fresh.forEach(r=>{
        if(r.refund){ log('info',`Dilewati: ${r.user} – Rp ${formatRibuan(r.nominal||0)} [REFUND]`,'refund nggak pernah di-confirm'); return; }
        if(r.dbl){ log('info',`Dilewati: ${r.user} – Rp ${formatRibuan(r.nominal||0)} [DOUBLE CONFIRM]`,'double confirm nggak boleh di-confirm'); return; }
        if(diSheetManual(r)){ log('info',`Dilewati: ${r.user} – Rp ${formatRibuan(r.nominal||0)} [WD MANUAL]`,'udah masuk sheet WD Manual — nggak di-confirm PG (anti dobel)'); return; }
        { const w=wbStatus(r); if(w && w.st==='ok' && (wbLanggar(w.state) || w.state==='belumMain')){ log('info',`Dilewati: ${r.user} – Rp ${formatRibuan(r.nominal||0)} [${w.state==='belumMain'?'CANCEL PROMO WB100%':'INVALID WB100%'}]`,'kena aturan WB100% — nggak di-confirm'); return; } }
        const via=viaConfirm(r);
        if(!via){ log('err',`Confirm gagal: ${r.user}`,'nggak ada checkbox / tombol Confirm di BO'); return; }
        list.push(Object.assign({}, r, {plan:{a:'confirm', via, src:'manual'}}));
      });
      if(list.length){ log('scan',`Manual: confirm ${list.length} WD`); await doConfirm(list, stopped); }
    } else {
      const list=fresh.map(r=>Object.assign({}, r, {plan:{a:'reject', alasan, src:'manual'}}));
      if(list.length){ log('scan',`Manual: reject ${list.length} WD`); await doReject(list, stopped); }
    }
    PILIH.clear();
    // v3.3.5: refresh tabel jalan di belakang -> tombol langsung bisa dipakai lagi
    if(!stopped()){
      if(isRunning) adaPerubahan=true;
      else segarBelakang=refreshData().catch(e=>console.error('[WD Manager] refresh', e)).finally(()=>{ segarBelakang=null; });
    }
  } finally {
    manualJalan=false;
    UI_PROSES.clear();
    setBusyManual(false);
    renderPending();
  }
}
$('#w-sel-c').addEventListener('click', ()=>prosesManual('confirm'));
$('#w-big-c').addEventListener('click', ()=>{
  if(manualJalan){ toast('Proses manual sebelumnya masih jalan, tunggu sebentar'); return; }
  const list=kandidatBesar();
  if(!list.length){ toast('Nggak ada WD ≥ 2 juta yang bisa di-confirm'); return; }
  PILIH.clear(); list.forEach(r=>PILIH.add(r.key)); renderPending();
  prosesManual('confirm');   // popup konfirmasi jumlah & total muncul di sini
});
$('#w-sel-r').addEventListener('click', ()=>prosesManual('reject'));

function jadwal(){
  clearTimeout(timer);
  if(!scriptActive) return;
  nextAt=Date.now()+cfg.interval*1000;
  // tiap X detik: klik Search BO (sekalian proses). Kalau lagi proses, Search-nya nunggu giliran berikutnya.
  timer=setTimeout(async()=>{ if(!isRunning) await jalankan(); else if(!lagiKlik) klikSearch(); jadwal(); }, cfg.interval*1000);
}
// v2.25.0 REAL-TIME: tabel BO dipantau. Ada WD baru muncul (BO refresh sendiri / ada aksi lain) -> langsung diproses,
// nggak nunggu jadwal scan berikutnya.
// v2.26.0 PROSES REAL-TIME: tiap tabel BO berubah (habis Search, habis confirm, BO refresh sendiri)
// tabelnya langsung dibaca & diproses, TANPA klik Search lagi. Search-nya sendiri jalan tiap X detik (jadwal()).
let rtT=null, adaPerubahan=false;
const rtObs=new MutationObserver(ms=>{
  if(appStop || !scriptActive || lagiRefresh || !mutasiTabelBO(ms)) return;
  if(isRunning){ adaPerubahan=true; return; }
  clearTimeout(rtT); rtT=setTimeout(prosesRT, 300);
});
rtObs.observe(document.body, {childList:true, subtree:true});
function prosesRT(){
  if(appStop || !scriptActive) return;
  if(isRunning || lagiRefresh){ adaPerubahan=true; return; }
  jalankan(false, null, false);
}
// v2.27.0: data qrishoki disiapin terus di belakang -> begitu ada Refund / Pending baru, panel & proses langsung jalan
let qhSig='', feedSig='';
function qhMasuk(refunds, stat, err){
  const sig=ROWS.map(r=>{ const id=normTid(r.trx); return id+(refunds.has(id)?'R':'')+(stat.get(id)||''); }).join('|')+'#'+(err||'');
  REFUND_IDS=refunds; QH_STAT=stat; qhStatErr=err||'';
  if(sig===qhSig) return;
  qhSig=sig;
  tandaiRefund(); renderPending(); renderRefund();
  if(scriptActive) prosesRT();
}
const qhLoop=setInterval(async ()=>{
  if(appStop || !cfg.refundOn) return;
  if(cfg.refundSrc==='tab'){
    try{ GM_setValue(K_PING, Date.now()); }catch(x){}   // v2.69.0: colek tab qrishoki
    let f=null, e='';
    try{ f=cekFeed(); }catch(x){ e=x.message; }
    if(e){
      // v2.68.0: tab qrishoki mati -> ambil langsung dulu
      let d=null; try{ d=await cadanganTab(e); }catch(x){ e=x.message; }
      if(d){ if(bridgeErr){ log('info',namaSrc()+' tersambung lagi'); bridgeErr=''; } feedSig=''; qhMasuk(d.refunds, d.stat, d.err); renderRefund(); return; }
      if(bridgeErr!==e){ if(!bridgeErr) log('err',namaSrc()+' error', e); bridgeErr=e; REFUND_IDS=new Set(); renderPending(); renderRefund(); } return;
    }
    tabHidup();
    if(bridgeErr){ log('info',namaSrc()+' tersambung lagi'); bridgeErr=''; }
    if(String(f.t)===feedSig) return;
    feedSig=String(f.t);
    (f.wl||[]).forEach(([id,wl])=>{ if(wl) MQ.wl.set(id, wl); });
    qhMasuk(new Set(f.refunds), new Map(f.stat), f.err);
    return;
  }
  if(cfg.refundSrc!=='chrome') return;
  try{
    if(Date.now()-MQ.tFull>QH_FULL_MS) await MQ.full();
    else if(scriptActive && ROWS.length) await MQ.fast();
    else return;
  }catch(e){}
  const e=MQ.err();
  if(e && !bridgeErr){ log('err',namaSrc()+' error', e+' ('+saranSrc()+')'); }
  if(!e && bridgeErr){ log('info',namaSrc()+' tersambung lagi'); }
  bridgeErr=e;
  qhMasuk(MQ.refunds(), MQ.stat(), MQ.errFull);
}, 1000);
// mode tab: begitu tab qrishoki nulis data baru, langsung masuk (nggak nunggu detik berikutnya)
let feedLst=null;
try{ if(typeof GM_addValueChangeListener==='function') feedLst=GM_addValueChangeListener(K_FEED, (k,o,f,remote)=>{
  if(appStop || cfg.refundSrc!=='tab' || !f || !f.t || String(f.t)===feedSig) return;
  feedSig=String(f.t); tabHidup(); if(bridgeErr){ log('info',namaSrc()+' tersambung lagi'); bridgeErr=''; }
  qhMasuk(new Set(f.refunds), new Map(f.stat), f.err);
}); }catch(e){}
function mulai(){
  uiPesan='';
  scriptActive=true; runId++; renderRun();
  log('info','Sistem: siklus pemrosesan dimulai');
  jalankan().then(jadwal);
}
function matikan(pesan){
  uiPesan=pesan||'';
  scriptActive=false; runId++; clearTimeout(timer); timer=null; isRunning=false; nextAt=0;
  renderRun();
  log(pesan?'err':'info', pesan || 'Sistem: script dihentikan');
  if(pesan) toast(pesan);
}
$('#w-run').addEventListener('click', ()=>{ scriptActive ? matikan() : mulai(); });
$('#w-rf-now').addEventListener('click', async ()=>{
  if(isRunning){ toast('Lagi memproses, tunggu sebentar'); return; }
  const n=ROWS.filter(r=>r.refund).length;
  if(!n) return;
  if(!PW.confirm(`Reject ${n} WD refund pakai alasan:\n${cfg.refundRemark}?`)) return;
  const asli=cfg.refundAuto; cfg.refundAuto=true;
  try{ await jalankan(true, 'refund'); } finally { cfg.refundAuto=asli; renderPending(); }
});
$('#w-proc').addEventListener('click', ()=>{
  if(isRunning){ toast('Lagi memproses, tunggu sebentar'); return; }
  jalankan(true);
});
const manualRefresh=async()=>{ if(isRunning){ toast('Lagi memproses…'); return; } await refreshData(); toast('Tabel di-refresh'); };
$('#w-ref').addEventListener('click', manualRefresh);
$('#w-ref2').addEventListener('click', manualRefresh);

// v2.28.1: tombol ⬆ Update cuma ganti KODE. @match (tab qrishoki) & izin baru cuma kepasang kalau di-install ulang
// dari Tampermonkey. Script yang kepasang < 2.27 belum punya izin GM_addValueChangeListener -> ketahuan dari sini.
const PERLU_REINSTALL = typeof GM_addValueChangeListener !== 'function';
if(PERLU_REINSTALL){
  $('#w-reinst').style.display='';
  $('#w-reinst').addEventListener('click', ()=>{ window.open(UPDATE_URL+'?t='+Date.now(), '_blank'); toast('Klik Install / Reinstall di Tampermonkey, lalu refresh halaman ini'); });
  log('err','Script di Tampermonkey masih versi lama', 'tab qrishoki & izin baru belum aktif — klik "⚠ Install ulang di Tampermonkey" di atas');
}

// ===== TOMBOL UPDATE (logika update-nya di luar APP, lihat bagian UPDATER di bawah) =====
env.refreshUpd = ()=>{
  if(appStop) return;
  const b=$('#w-upd'), t=$('#w-upd-t'); if(!b) return;
  const u=env.upd();
  b.classList.toggle('upd-new', u.st==='avail');
  b.classList.toggle('busy', u.st==='checking' || u.st==='applying');
  t.textContent = u.st==='checking' ? 'Cek…' : u.st==='applying' ? 'Masang…' : u.st==='avail' ? 'Update v'+u.ver : 'Update';
  b.title = u.st==='avail' ? `v${VERSI} → v${u.ver} tersedia · klik untuk update (tanpa refresh)`
          : u.st==='error' ? `v${VERSI} · gagal cek update: ${u.msg}` : `Versi v${VERSI} · klik untuk cek update`;
};
$('#w-upd').addEventListener('click', ()=>env.updClick());
// dipakai UPDATER: lagi sibuk? (update ditunda sampai proses selesai biar nggak kepotong di tengah)
env.sibuk = ()=> isRunning || manualJalan || adj.busy || am.running || am.loading || am.csBusy || wmCmJalan;
env.lagiRunning = ()=> scriptActive;
env.toast = t=>toast(t);
env.log = (...a)=>log(...a);


// ==========================================================
// 📒 BUKU vs BO · 🪙 COIN LOG per TID (v2.89.0 · v2.90.0: tombol 📒 Cek Buku lama dibuang dari menu, panelnya tetap ada tapi nggak kebuka) — dari script terpisah coin-log-vs-bo.user.js v0.2.14
// Menu Selisih -> 📒 Buku vs BO. Kode dibungkus sendiri (nama fungsi nggak bentrok sama WD Manager).
// ==========================================================
(function BUKU_VS_BO(mount){
if(!mount) return;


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
  const pgNama = opsi('fund_methods[]').filter(o => /^pg_/i.test(o.value)).map(o => o.text.trim().replace(/^all\s+/i, '').toUpperCase());
  const stAll = opsi('status').find(o => /^all$/i.test(o.text.trim()) || o.value === 'all');
  // v0.2.8: GIGA "ALL" nggak termasuk Promotion -> centang semua pilihan Fund Method satu-satu. UG tetap "all" (udah lengkap).
  const fmSemua = opsi('fund_methods[]').map(o => o.value).filter(v => v && !/^all$/i.test(v));
  const fmAll = opsi('fund_methods[]').find(o => /^all$/i.test(o.text.trim()) || o.value === 'all');
  const kolCari = f.querySelector('[name="form_option"]') ? 'form_option' : f.querySelector('[name="search_criteria"]') ? 'search_criteria' : '';
  const optTid = kolCari ? opsi(kolCari).find(o => /transaction\s*id/i.test(o.text)) : null;
  const optUser = kolCari ? opsi(kolCari).find(o => /^user\s*name$/i.test(o.text.trim())) || opsi(kolCari).find(o => /user\s*name|username/i.test(o.text)) : null;
  if(!confirm) throw new Error('filter status Confirm di BO nggak kebaca');
  const pairs = [];
  [...f.elements].forEach(el => {
    if(!el.name || el.disabled || el.multiple) return;
    // v0.2.7: checkbox ikut setelan bawaan form (GIGA: Show Promotion bawaannya dicentang -> promotion ikut ketarik; Show Subsidi nggak)
    if(/^(checkbox|radio)$/i.test(el.type || '')){ if(el.defaultChecked || el.hasAttribute('checked')) pairs.push([el.name, el.value || 'on']); return; }
    if(/^(submit|button|file)$/i.test(el.type || '')) return;
    pairs.push([el.name, el.tagName === 'SELECT' ? (([...el.options].find(o => o.selected) || el.options[0] || {}).value || '') : (el.value || '')]);
  });
  return (formCache = {pairs, confirm: confirm.value, pgNama, stAll: stAll ? stAll.value : '', fmAll: fmAll ? fmAll.value : 'all', fmList: GIGA && fmSemua.length ? fmSemua : [fmAll ? fmAll.value : 'all'], kolCari, optTid: optTid ? optTid.value : '', optUser: optUser ? optUser.value : ''});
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
    // v0.2.2: <a member_details> isinya: level-icon · badge "New" · USERNAME · badge remark (mis. "9" = CLAIM BUKTI PALSU) -> ambil username aja
    const user = um ? (um[1].replace(/<(span|div)\b[^>]*>[\s\S]*?<\/\1>/gi, ' ').replace(/<[^>]+>/g, ' ').trim().split(/\s+/).filter(w => !/^new$/i.test(w))[0] || '') : '';
    const jam = seg.match(/\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}/g) || [];
    const st = (seg.replace(/<[^>]+>/g, ' ').match(/\b(Confirmed|Confirm|In Progress|Rejected|Reject|Cancelled|Cancel)\b/i) || ['', ''])[1];
    const fm = fmDari(seg), tx = seg.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
    // v0.2.3: Notes BO = sel terakhir baris (sesudah jam confirm), mis. "BEDA NAMA"
    const sel = seg.split(/<td\b/).slice(1).map(x => x.slice(x.indexOf('>') + 1).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim());
    const nt = sel.length ? sel[sel.length - 1] : '', notes = nt && nt !== '-' && !/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}/.test(nt) ? nt.slice(0, 120) : '';
    // v0.2.1 payment gateway: WD "Payment Gateway -- QRISHOKI" · deposit fm "Payment Gateway" + Bank Details "NETZPAY / QRIS" · deposit QRISHOKI fm "Bank" + "Admin Deposit Transfer - QRISHOKI / QRISHOKI"
    let pg = '';
    if(!/adjust/i.test(fm)){
      const m1 = tx.match(/Payment Gateway\s*-+\s*([A-Za-z0-9]+)/i), m2 = tx.match(/Admin Deposit Transfer\s*-\s*([A-Za-z0-9]+)/i);
      // GIGA: WD PG "(QRISHOKI) Bank / BCA", deposit PG "Bank / QRISHOKI"
      const m3 = fm.match(/^\(\s*([A-Za-z0-9]+)\s*\)/), m4 = fm.match(/^(?:bank|e-?wallet)\s*\/\s*([A-Za-z0-9]+)\s*$/i);
      if(m1) pg = m1[1]; else if(m2) pg = m2[1]; else if(m3) pg = m3[1];
      else if(m4 && /QRIS|NETZ|OASIS|ZENPAY|ABCFAST|PAY\d*$/i.test(m4[1]) && !/^(SHOPEEPAY|GOPAY|LINKAJA|OVO|DANA)$/i.test(m4[1])) pg = m4[1];
      else if(/payment gateway/i.test(fm)){ const c = seg.split(/<td\b/).slice(1).map(x => x.slice(x.indexOf('>') + 1).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim()); const i = c.findIndex(x => /^payment gateway$/i.test(x)); pg = ((c[i + 1] || '').match(/^([A-Za-z0-9]+)/) || [])[1] || 'PG'; }
    }
    out.push({tid, k: kTid(tid), user, debit: a[0], credit: a[1], fm, trxT: jam[0] || '', conf: jam[jam.length - 1] || '', status: st, pg: pg.toUpperCase(), notes});
  }
  return out;
}
async function postBO(isi){
  const F = await formBO(), body = new URLSearchParams();
  F.pairs.forEach(([k, v]) => { if(k === '_token') v = csrf() || v; if(k in isi) v = isi[k]; body.append(k, v); });
  F.fmList.forEach(v => body.append('fund_methods[]', v)); body.append('promo_data', '');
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

// v0.2.4: semua transaksi Confirm 1 username di rentang tanggal (WIB)
async function cariUserBO(user, dari, sampai){
  const F = await formBO(); if(!F.kolCari || !F.optUser) throw new Error('pencarian Username di BO nggak kebaca');
  const isi = {daterange: dari + ' 00:00:00 - ' + sampai + ' 23:59:59', status: F.confirm};
  isi[F.kolCari] = F.optUser;
  if(F.kolCari === 'form_option') isi[F.optUser] = user; else isi.search_field = user;
  return postBO(isi);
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
  const cocok = [], arah = [], beda = [], logSaja = [], boSaja = [], nol = [];
  for(const [k, L] of C){
    const b = B.get(k), logNet = L.reduce((t, x) => t + x.kre - x.deb, 0);
    const info = {tid: L[0].tid, tipe: [...new Set(L.map(x => x.tipe))].join(' + '), t: L[0].t, n: L.length,
      logDeb: L.reduce((t, x) => t + x.deb, 0), logKre: L.reduce((t, x) => t + x.kre, 0), logNet};
    if(!b){ (Math.abs(logNet) <= TOL ? nol : logSaja).push(info); continue; }   // v0.2.12: net 0 (mis. PROMOTION + PROMOTION CANCEL) = bukan selisih
    const boNet = b.debit - b.credit, y = Object.assign(info, {user: b.user, fm: b.fm, boDeb: b.debit, boKre: b.credit, boNet, conf: b.conf, trxT: b.trxT});
    if(b.batal) y.ket = 'BO Cancelled — dihitung ikut Coin Log (cancel di periode lain)';
    if(Math.abs(logNet - boNet) <= TOL) (L.length > 1 ? beda : cocok).push(Object.assign(y, L.length > 1 ? {ket: 'TID ' + L.length + '× di Coin Log (net pas)'} : {}));
    else if(Math.abs(logNet + boNet) <= TOL && boNet) arah.push(Object.assign(y, {ket: 'BO ' + (b.credit ? 'Credit' : 'Debit') + ' → Coin Log harusnya ' + (b.credit ? 'Debit' : 'Credit') + ', tapi ' + (y.logKre ? 'Credit' : 'Debit')}));
    else beda.push(Object.assign(y, {ket: (L.length > 1 ? 'TID ' + L.length + '× di Coin Log · ' : '') + 'selisih ' + sgn(logNet - boNet)}));
  }
  for(const [k, b] of B) if(!C.has(k)) boSaja.push(b);
  const sum = (L, f) => L.reduce((t, x) => t + f(x), 0);
  const akhir = cl[0], awal = cl[cl.length - 1];
  return {tgl, cocok, arah, beda, logSaja, boSaja, besok, lewat, B, C, nol,
    nLog: cl.length, nLogTid: C.size, nBO: B.size,
    saldoAwal: awal ? awal.bal - awal.kre + awal.deb : 0, saldoAkhir: akhir ? akhir.bal : 0, gerak: sum(cl, x => x.kre - x.deb),
    efLogSaja: sum(logSaja, x => x.logNet), efBoSaja: sum(boSaja, x => x.debit - x.credit), efBeda: sum(beda, x => x.logNet - x.boNet), efArah: sum(arah, x => x.logNet - x.boNet)};
}

// ---------- 5. BUKU (Google Sheet) ----------
// Cara baca buku sama kayak 📒 Cek Buku di WD Manager: download .xlsx utuh pakai login Google Chrome ini
// (atau kunci akun robot / Service Account lewat Sheets API). Semua tab transaksi (baris 4 ada DATE & USER ID), semua baris.
const BK_BLN = {jan:1,feb:2,mar:3,apr:4,mei:5,may:5,jun:6,jul:7,agu:8,agt:8,aug:8,sep:9,okt:10,oct:10,nov:11,des:12,dec:12};
const BK_ALIAS = {'QRIS HOKI':'QRISHOKI','QHOKI':'QRISHOKI','QRIS ANDA':'QRISANDA','ANDAPAY':'QRISANDA','ABCFASTPAY':'ABCFASTPY','ABC':'ABCFASTPY','OASIS':'OASISPAY','QRIS MVP':'NETZPAY','TSEL':'TELKOMSEL','CIMB':'CIMB NIAGA'};
const gmGet = (k, d) => { try{ return typeof GM_getValue === 'function' ? GM_getValue(k, d) : JSON.parse(localStorage.getItem(k) || 'null') ?? d; }catch(e){ return d; } };
const gmSet = (k, v) => { try{ if(typeof GM_setValue === 'function') GM_setValue(k, v); else localStorage.setItem(k, JSON.stringify(v)); }catch(e){} };
const LINK_KEY = 'clvb_buku_link', SA_KEY = 'clvb_buku_sa';
const linkBaca = () => (gmGet(LINK_KEY, {}) || {})[location.host] || (gmGet('wdm_buku_link', {}) || {})[location.host] || '';   // kosong -> ikut link 📒 Cek Buku lama
const linkSimpan = v => { const m = gmGet(LINK_KEY, {}) || {}; if(v) m[location.host] = v; else delete m[location.host]; gmSet(LINK_KEY, m); };
const sheetId = link => (String(link).match(/\/spreadsheets\/d\/([A-Za-z0-9_-]{20,})/) || [])[1] || '';
function gmBuf(url){
  return new Promise((res, rej) => {
    if(typeof GM_xmlhttpRequest !== 'function') return rej(new Error('GM_xmlhttpRequest nggak ada — install ulang script'));
    GM_xmlhttpRequest({method: 'GET', url, timeout: 90000, anonymous: false, responseType: 'arraybuffer',
      onload: r => {
        if(/accounts\.google\.com|ServiceLogin/i.test(r.finalUrl || '')) return rej(new Error('belum login Google di Chrome ini (atau pakai kunci akun robot)'));
        if(r.status === 429) return rej(new Error('Google lagi nolak (terlalu banyak permintaan) — tunggu 1 menit'));
        if(r.status === 401 || r.status === 403 || r.status === 404) return rej(new Error('akun Google di Chrome ini nggak punya akses ke buku (HTTP ' + r.status + ')'));
        if(r.status < 200 || r.status >= 300) return rej(new Error('Google Sheet HTTP ' + r.status));
        res(r.response);
      },
      onerror: () => rej(new Error('Google Sheet nggak bisa dihubungi — izinkan docs.google.com di pop-up Tampermonkey')),
      ontimeout: () => rej(new Error('Google Sheet timeout'))});
  });
}
async function unzipBuku(buf, mau){
  const u8 = new Uint8Array(buf), dv = new DataView(buf), out = {}, dec = new TextDecoder();
  let e = u8.length - 22; while(e >= 0 && dv.getUint32(e, true) !== 0x06054b50) e--;
  if(e < 0) throw new Error('buku nggak kebaca (bukan xlsx — akun Google nggak punya akses?)');
  let p = dv.getUint32(e + 16, true); const n = dv.getUint16(e + 10, true);
  for(let i = 0; i < n; i++){
    const met = dv.getUint16(p + 10, true), cs = dv.getUint32(p + 20, true), nl = dv.getUint16(p + 28, true), xl = dv.getUint16(p + 30, true), cl = dv.getUint16(p + 32, true), lo = dv.getUint32(p + 42, true);
    const nama = dec.decode(u8.subarray(p + 46, p + 46 + nl)); p += 46 + nl + xl + cl;
    if(!mau(nama)) continue;
    const a = lo + 30 + dv.getUint16(lo + 26, true) + dv.getUint16(lo + 28, true), data = u8.subarray(a, a + cs);
    out[nama] = met === 0 ? dec.decode(data) : await new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).text();
  }
  return out;
}
const unXml = s => String(s).replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&quot;/g,'"').replace(/&apos;/g,"'").replace(/&#(\d+);/g,(m,c)=>String.fromCharCode(+c)).replace(/&amp;/g,'&');
const kolIdx = ref => { let n = 0; for(const ch of String(ref).replace(/[\d$]+/g,'')) n = n * 26 + ch.charCodeAt(0) - 64; return n - 1; };
async function workbook(buf){
  const f = await unzipBuku(buf, nm => /^xl\/(workbook\.xml|_rels\/workbook\.xml\.rels|sharedStrings\.xml|worksheets\/[^/]+\.xml|worksheets\/_rels\/[^/]+\.rels|comments[^/]*\.xml)$/.test(nm));
  const ss = [...(f['xl/sharedStrings.xml'] || '').matchAll(/<si>([\s\S]*?)<\/si>/g)].map(m => unXml([...m[1].matchAll(/<t[^>]*>([\s\S]*?)<\/t>/g)].map(x => x[1]).join('')));
  const rel = {};
  for(const m of (f['xl/_rels/workbook.xml.rels'] || '').matchAll(/<Relationship\b[^>]*>/g)){
    const id = (m[0].match(/Id="([^"]+)"/)||[])[1], tg = (m[0].match(/Target="([^"]+)"/)||[])[1];
    if(id && tg) rel[id] = 'xl/' + tg.replace(/^\/?xl\//,'').replace(/^\//,'');
  }
  const tabs = {}, rumus = {}, note = {};
  for(const m of (f['xl/workbook.xml'] || '').matchAll(/<sheet\b[^>]*>/g)){
    const nama = unXml((m[0].match(/name="([^"]*)"/)||[])[1]||'').trim().toUpperCase(), path = rel[(m[0].match(/r:id="([^"]+)"/)||[])[1]], xml = f[path];
    if(!xml || /^(LOGIN|AKUN|NOMOR)/.test(nama)) continue;
    const srel = f[String(path).replace(/([^/]+)$/, '_rels/$1.rels')] || '';
    for(const cm of srel.matchAll(/Target="([^"]*comments[^"]*)"/g)){
      const cx = f['xl/' + cm[1].replace(/^(\.\.\/|\/?xl\/)/, '')] || '';
      for(const c of cx.matchAll(/<comment\b[^>]*ref="([A-Z]+\d+)"[^>]*>([\s\S]*?)<\/comment>/g))
        (note[nama] || (note[nama] = {}))[c[1]] = unXml([...c[2].matchAll(/<t[^>]*>([\s\S]*?)<\/t>/g)].map(x => x[1]).join(''));
    }
    const rows = [], fr = {};
    for(const rm of xml.matchAll(/<row\b[^>]*?r="(\d+)"[^>]*?(?:\/>|>([\s\S]*?)<\/row>)/g)){
      const r = []; rows[+rm[1]-1] = r; if(!rm[2]) continue;
      for(const cm of rm[2].matchAll(/<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)){
        const at = cm[1], ref = (at.match(/r="([A-Z]+\d+)"/)||[])[1]; if(!ref || !cm[2]) continue;
        const t = (at.match(/t="([^"]+)"/)||[])[1] || 'n', v = (cm[2].match(/<v>([\s\S]*?)<\/v>/)||[])[1], fx = (cm[2].match(/<f[^>]*>([\s\S]*?)<\/f>/)||[])[1];
        if(fx && +rm[1] <= 5) fr[ref] = unXml(fx);
        let val = '';
        if(t === 's') val = ss[+v] || '';
        else if(t === 'inlineStr') val = unXml([...cm[2].matchAll(/<t[^>]*>([\s\S]*?)<\/t>/g)].map(x => x[1]).join(''));
        else if(t === 'str' || t === 'e') val = unXml(v || '');
        else if(t === 'b') val = v === '1' ? 'TRUE' : 'FALSE';
        else val = v == null ? '' : +v;
        r[kolIdx(ref)] = val;
      }
    }
    for(let i = 0; i < rows.length; i++){ rows[i] = rows[i] || []; for(let k = 0; k < rows[i].length; k++) if(rows[i][k] === undefined) rows[i][k] = ''; }
    tabs[nama] = rows; rumus[nama] = fr;
  }
  return {tabs, rumus, note};
}
// ---- akun robot (Service Account) -> Sheets API readonly ----
let saToken = null;
const saBaca = () => { const j = gmGet(SA_KEY, null) || gmGet('wdm_buku_sa', null); return j && j.client_email && j.private_key ? j : null; };   // kosong -> ikut akun robot 📒 Cek Buku lama
const b64u = b => btoa(typeof b === 'string' ? unescape(encodeURIComponent(b)) : String.fromCharCode(...new Uint8Array(b))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
function gmJson(opt){
  return new Promise((res, rej) => GM_xmlhttpRequest(Object.assign({timeout: 60000, anonymous: true,
    onload: r => { let j = null; try{ j = JSON.parse(r.responseText); }catch(e){}
      if(r.status < 200 || r.status >= 300) return rej(new Error((j && j.error && (j.error.message || j.error_description || j.error)) || ('HTTP ' + r.status)));
      res(j); },
    onerror: () => rej(new Error('Google API nggak bisa dihubungi — izinkan googleapis.com di pop-up Tampermonkey')),
    ontimeout: () => rej(new Error('Google API timeout'))}, opt)));
}
async function saAkses(sa){
  if(saToken && saToken.email === sa.client_email && saToken.exp > Date.now() + 60e3) return saToken.t;
  const pem = sa.private_key.replace(/-----[^-]+-----/g, '').replace(/\s+/g, '');
  const key = await crypto.subtle.importKey('pkcs8', Uint8Array.from(atob(pem), c => c.charCodeAt(0)).buffer, {name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256'}, false, ['sign']);
  const now = Math.floor(Date.now() / 1000), aud = sa.token_uri || 'https://oauth2.googleapis.com/token';
  const isi = b64u(JSON.stringify({alg: 'RS256', typ: 'JWT'})) + '.' + b64u(JSON.stringify({iss: sa.client_email, scope: 'https://www.googleapis.com/auth/spreadsheets.readonly', aud, iat: now, exp: now + 3600}));
  const jwt = isi + '.' + b64u(await crypto.subtle.sign('RSASSA-PKCS1-v1_5', key, new TextEncoder().encode(isi)));
  const j = await gmJson({method: 'POST', url: aud, headers: {'Content-Type': 'application/x-www-form-urlencoded'}, data: new URLSearchParams({grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: jwt}).toString()});
  if(!j || !j.access_token) throw new Error('akun robot ditolak Google (kunci salah / dihapus?)');
  saToken = {t: j.access_token, exp: Date.now() + (j.expires_in || 3600) * 1000, email: sa.client_email};
  return saToken.t;
}
async function workbookSA(sid, sa){
  const H = {Authorization: 'Bearer ' + await saAkses(sa)}, api = 'https://sheets.googleapis.com/v4/spreadsheets/' + sid, q = n => "'" + n.replace(/'/g, "''") + "'";
  let meta;
  try{ meta = await gmJson({method: 'GET', url: api + '?fields=' + encodeURIComponent('sheets(properties.title,protectedRanges.range)'), headers: H}); }
  catch(e){ throw new Error(/permission|404|not found/i.test(e.message) ? 'buku belum di-share ke ' + sa.client_email + ' (Bagikan → Viewer)' : e.message); }
  const judul = (meta.sheets || []).map(x => x.properties.title), coin = judul.find(t => t.trim().toUpperCase() === 'COIN HISTORY');
  if(!coin) throw new Error('tab COIN HISTORY nggak ada di buku');
  const fx = await gmJson({method: 'GET', url: api + '/values/' + encodeURIComponent(q(coin) + '!A1:A3') + '?valueRenderOption=FORMULA', headers: H});
  const kolA = (fx.values || []).map(r => String(r[0] || '').replace(/^=/, ''));
  const rumus = {'COIN HISTORY': {A1: kolA[0] || '', A3: kolA[2] || ''}}, note = {'COIN HISTORY': {}};
  try{
    const nt = await gmJson({method: 'GET', headers: H, url: api + '?ranges=' + encodeURIComponent(q(coin) + '!A1:Z1') + '&fields=' + encodeURIComponent('sheets.data.rowData.values.note')});
    (((((nt.sheets || [])[0] || {}).data || [])[0] || {}).rowData || []).forEach((rw, i) => (rw.values || []).forEach((v, c) => {
      if(v && v.note){ let col = '', n = c + 1; while(n){ col = String.fromCharCode(65 + (n - 1) % 26) + col; n = Math.floor((n - 1) / 26); } note['COIN HISTORY'][col + (i + 1)] = v.note; }
    }));
  }catch(e){}
  const lock = (meta.sheets || []).filter(x => (x.protectedRanges || []).some(p => p.range && ['startRowIndex','endRowIndex','startColumnIndex','endColumnIndex'].every(k => p.range[k] == null)))
    .map(x => x.properties.title.trim().toUpperCase()).filter(n => n !== 'COIN HISTORY');
  const tab = judul.filter(t => { const n = t.trim().toUpperCase(); return n === 'COIN HISTORY' || (!lock.includes(n) && !/^(LOGIN|AKUN|NOMOR)/.test(n)); });
  const v = await gmJson({method: 'GET', headers: H, url: api + '/values:batchGet?valueRenderOption=UNFORMATTED_VALUE&dateTimeRenderOption=SERIAL_NUMBER&' + tab.map(n => 'ranges=' + encodeURIComponent(q(n))).join('&')});
  const tabs = {}; (v.valueRanges || []).forEach((x, i) => { tabs[tab[i].trim().toUpperCase()] = (x.values || []).map(r => r.map(c => c == null ? '' : c)); });
  return {tabs, rumus, note, lock};
}
async function ambilBuku(){
  const sid = sheetId(linkBaca()); if(!sid) return null;
  const sa = saBaca();
  return sa ? workbookSA(sid, sa) : workbook(await gmBuf('https://docs.google.com/spreadsheets/d/' + sid + '/export?format=xlsx'));
}
// ---- baca isi buku ----
function bkRange(fx, tabSendiri){
  const out = [];
  // v0.2.2: range terbuka Google Sheet ("G5:Y", "WITHDRAW!G5:AC") juga kebaca
  for(const m of String(fx||'').matchAll(/(?:(?:'([^']+)'|([A-Za-z][\w ]*?))!)?\$?([A-Z]+)\$?(\d+):\$?([A-Z]+)\$?(\d*)/g)){
    const pre = m[0].includes('!') ? (m[1] || m[2] || '').trim().toUpperCase() : tabSendiri;
    out.push({tab: pre, c1: kolIdx(m[3]), c2: kolIdx(m[5]), r1: +m[4]-1, r2: m[6] ? +m[6]-1 : 1e9});
  }
  return out;
}
function bkTgl(s){
  if(typeof s === 'number') return s > 30000 && s < 80000 ? new Date(Date.UTC(1899,11,30) + Math.floor(s) * 864e5).toISOString().slice(0,10) : '';
  s = String(s||'').trim(); let m;
  if((m = s.match(/^(\d{1,2})[-\s\/]([A-Za-z]{3,})[-\s\/](\d{4})$/))){ const b = BK_BLN[m[2].slice(0,3).toLowerCase()]; return b ? m[3] + '-' + String(b).padStart(2,'0') + '-' + m[1].padStart(2,'0') : ''; }
  if((m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/))) return m[3] + '-' + m[2].padStart(2,'0') + '-' + m[1].padStart(2,'0');
  if((m = s.match(/^(\d{4})-(\d{2})-(\d{2})/))) return m[0];
  return '';
}
function bkAngka(s){
  if(typeof s === 'number') return isFinite(s) ? s : 0;
  s = String(s||'').trim(); if(!s) return 0;
  const neg = /^\(.*\)$/.test(s) || /^-/.test(s);
  s = s.replace(/[^\d,.]/g, '');
  if(/,\d{1,2}$/.test(s)) s = s.replace(/\./g, '').replace(',', '.'); else s = s.replace(/[.,]/g, '');
  const n = parseFloat(s) || 0; return neg ? -n : n;
}
const bkUp = s => String(s == null ? '' : s).trim().toUpperCase().replace(/\s+/g, ' ');
const bkKunci = s => { const k = bkUp(s).replace(/[^A-Z0-9 \-]/g, '').replace(/^(BANK|E-?WALLET|PULSA|BCA BOT WD|BOT WD)\s+/, '').replace(/\s+\d+$/, '').trim(); return BK_ALIAS[k] || k; };
const bkTabTrx = wb => Object.keys(wb.tabs).filter(n => n === 'COIN HISTORY' || (!(wb.lock || []).includes(n) && !/^(LOGIN|AKUN|NOMOR)/.test(n) &&
  (h => h.includes('DATE') && h.includes('USER ID'))((wb.tabs[n][3] || []).map(bkUp))));
function bkKolAkhir(rows){
  const h = (rows || [])[3] || []; let c = 6;
  while(c + 1 < h.length && !(typeof h[c + 1] === 'string' && h[c + 1].trim() && isNaN(+h[c + 1].replace(/[.,]/g, '')))) c++;
  return c;
}
// top up di note sel coin awal (mis. "01/12 - 200JT / JUL", "04/12 - (-500JT)/ANT")
function bkTopUp(teks, tgl){
  const out = [], th = +tgl.slice(0, 4), bl = +tgl.slice(5, 7);
  for(const m0 of String(teks || '').matchAll(/(\d{1,2})\s*[\/.]\s*(\d{1,2})(?!\d)(?:[\/.](\d{2,4}))?\s*[-–:=]?\s*\(?\s*([-−])?\s*(?:rp\.?\s*)?(\d[\d.,]*)\s*(jt|juta|m|miliar|rb|ribu|k)?\b\)?([^\n]*)/gi)){
    const neg = m0[4] ? -1 : 1, b = +m0[2]; if(b < 1 || b > 12 || +m0[1] < 1 || +m0[1] > 31) continue;
    let y = m0[3] ? +m0[3] : th; if(y < 100) y += 2000; if(!m0[3] && b - bl > 6) y--; if(!m0[3] && bl - b > 6) y++;
    const u = (m0[6] || '').toLowerCase(), x = u ? parseFloat(m0[5].replace(',', '.')) : bkAngka(m0[5]);
    const amt = Math.round(x * (/^(jt|juta)$/.test(u) ? 1e6 : /^(m|miliar)$/.test(u) ? 1e9 : /^(rb|ribu|k)$/.test(u) ? 1e3 : 1));
    if(amt) out.push({tgl: y + '-' + String(b).padStart(2, '0') + '-' + String(+m0[1]).padStart(2, '0'), amt: neg * amt, ket: m0[7].replace(/^[\s\/·-]+/, '').trim()});
  }
  return out;
}
// v0.2.5: UP / CUT yang CS-nya "QH" (atau ada sel "QH") = urusan QRISHOKI (mis. CUT WD QRISHOKI gagal / refund) -> masuk total QRISHOKI, nggak per ID
const QH_UC = (r, cs, tab) => (/^QH$/i.test(String(cs || '').trim()) || r.some(x => /^QH$/i.test(String(x == null ? '' : x).trim()))) ? 'pg:QRISHOKI:' + (/WITHDRAW|\bWD\b/i.test(tab) ? 'wd' : 'dep') : '';
const PROMO_BK = t => /PROMOTION|PROMO\b/.test(t), REBATE_BK = t => /REBATE/.test(t), REFF_BK = t => /REF+E?RR?AL|REFF\b|REFCOMM/.test(t);
// semua baris buku tanggal tgl -> rows [{tab,row,tgl,user,jam,cs,kunci,jenis:'dep'|'wd'|'up'|'cut'|'luar', nominal, coin}]
// coin = efek ke coin agent: kolom bank +v (deposit) = coin −v, kolom bank −v (WD) = coin +v, UP / CUT (kolom A) = coin ±v
function bacaBuku(wb, tgl){
  const T = wb.tabs, coin = T['COIN HISTORY'];
  if(!coin) throw new Error('tab COIN HISTORY nggak ada di buku');
  const rA3 = (wb.rumus['COIN HISTORY'] || {}).A3 || '', semua = bkTabTrx(wb);
  const rg = bkRange(rA3.split('-').slice(1).join('-'), 'COIN HISTORY').filter(x => x.c1 > 0 && semua.includes(x.tab)).map(x => Object.assign(x, {r2: 1e9}));
  semua.filter(n => !rg.some(x => x.tab === n)).forEach(n => rg.push({tab: n, c1: 6, c2: bkKolAkhir(T[n]), r1: 4, r2: 1e9}));
  const per = {}, rows = [], lain = [], tambah = (dt, v) => { if(dt) per[dt] = (per[dt] || 0) + v; };
  const dA = geser(tgl, -3), dZ = geser(tgl, 7), dekat = dt => dt !== tgl && dt >= dA && dt <= dZ;   // v0.2.4: baris buku tanggal lain (buat lintas tanggal)
  const kolom = rows => { const H = (rows || []).map(bkUp), ci = n => H.indexOf(n);
    return {cD: ci('DATE') >= 0 ? ci('DATE') : 1, cU: ci('USER ID') >= 0 ? ci('USER ID') : 4, cT: ci('TIME'), cC: ci('CS')}; };
  const jamDari = v => typeof v === 'number' ? new Date(Math.round((v % 1) * 864e5)).toISOString().slice(11, 19) : String(v || '').trim();
  // kolom bank / PG
  for(const g of rg){
    const R = T[g.tab]; if(!R) continue;
    const hi = Math.max(0, g.r1 - 1), K = kolom(R[hi]);
    const r2 = R[hi - 2] || [], r3 = R[hi - 1] || [], label = []; let lbl = '';
    for(let c = g.c1; c <= g.c2; c++){ const a = bkUp(r2[c]); if(a) lbl = a; let L = lbl; if(!L || /^RATE$/.test(L)) L = bkUp(r3[c]) || L; label[c] = {kunci: bkKunci(L), akun: String(r3[c] || '').trim()}; }
    for(let i = g.r1; i < R.length; i++){
      const r = R[i]; if(!r) continue; const dt = bkTgl(r[K.cD]); if(!dt) continue;
      for(let c = g.c1; c <= g.c2; c++){
        const v = Math.round(bkAngka(r[c])); if(!v) continue;
        tambah(dt, -v);
        if(dt !== tgl){ if(dekat(dt)){ const u2 = String(r[K.cU] == null ? '' : r[K.cU]).trim(); if(u2) lain.push({tab: g.tab, row: i + 1, tgl: dt, user: u2, jam: K.cT >= 0 ? jamDari(r[K.cT]) : '', kunci: label[c].kunci, jenis: v < 0 ? 'wd' : 'dep', nominal: v, coin: -v}); } continue; }
        const user = String(r[K.cU] == null ? '' : r[K.cU]).trim();
        rows.push({tab: g.tab, row: i + 1, tgl: dt, user, jam: K.cT >= 0 ? jamDari(r[K.cT]) : '', cs: K.cC >= 0 ? String(r[K.cC] || '').trim() : '',
          kunci: label[c].kunci, akun: label[c].akun, jenis: v < 0 ? 'wd' : user ? 'dep' : 'luar', nominal: v, coin: -v});
      }
    }
  }
  // kolom A (UP / CUT CREDIT) semua tab transaksi
  for(const n of semua){
    const R = T[n]; if(!R) continue;
    const r1 = (rg.find(x => x.tab === n) || {r1: 4}).r1, K = kolom(R[Math.max(0, r1 - 1)]);
    for(let i = r1; i < R.length; i++){
      const r = R[i]; if(!r) continue; const dt = bkTgl(r[K.cD]), v = Math.round(bkAngka(r[0])); if(!dt || !v) continue;
      tambah(dt, v);
      if(dt !== tgl){ const u2 = String(r[K.cU] == null ? '' : r[K.cU]).trim(); if(dekat(dt) && u2){ const tk = r.map(bkUp).join(' | ');
        if(!(REBATE_BK(tk) || REFF_BK(tk) || PROMO_BK(tk) || (/BONUS/.test(tk) && v < 0) || QH_UC(r, K.cC >= 0 ? r[K.cC] : '', n))) lain.push({tab: n, row: i + 1, tgl: dt, user: u2, jam: K.cT >= 0 ? jamDari(r[K.cT]) : '', kunci: 'UP / CUT', jenis: v > 0 ? 'up' : 'cut', nominal: v, coin: v,
          ket: r.filter(x => String(x).trim()).slice(1).map(String).filter(x => !/^\d+(\.\d+)?$/.test(x)).join(' · ').slice(0, 80)}); } continue; }
      const teks = r.map(bkUp).join(' | ');
      rows.push({tab: n, row: i + 1, tgl: dt, user: String(r[K.cU] == null ? '' : r[K.cU]).trim(), jam: K.cT >= 0 ? jamDari(r[K.cT]) : '', cs: K.cC >= 0 ? String(r[K.cC] || '').trim() : '',
        kunci: 'UP / CUT', jenis: v > 0 ? 'up' : 'cut', nominal: v, coin: v,
        kat: REBATE_BK(teks) ? 'rebate' : REFF_BK(teks) ? 'reff' : (PROMO_BK(teks) || (/BONUS/.test(teks) && v < 0)) ? 'promo' : QH_UC(r, K.cC >= 0 ? r[K.cC] : '', n),
        ket: r.filter(x => String(x).trim()).slice(1).map(String).filter(x => !/^\d+(\.\d+)?$/.test(x)).join(' · ').slice(0, 100)});
    }
  }
  // v0.2.2: A1 = SUM(kolom A semua tab) + SUM(B1 tiap tab). B1 = SUMIFS(F5:F; E5:E; ""; F5:F; ">"&0) = NOMINAL baris tanpa USER ID (> 0) dibalikin ke coin.
  const rA1 = (wb.rumus['COIN HISTORY'] || {}).A1 || '';
  const tabB1 = [...new Set([...String(rA1).matchAll(/(?:(?:'([^']+)'|([A-Za-z][\w ]*?))!)?\$?B\$?1(?![\d:])/g)].map(m => (m[1] || m[2] || 'COIN HISTORY').trim().toUpperCase()))].filter(n => T[n]);
  let b1Tanpa = 0;
  for(const n of tabB1){
    const R = T[n], fx = String((wb.rumus[n] || {}).B1 || ''), mm = fx.match(/SUMIFS\(\s*\$?([A-Z]+)\$?(\d+):\$?[A-Z]+\$?\d*\s*[;,]\s*\$?([A-Z]+)/i);
    const cN = mm ? kolIdx(mm[1]) : 5, cE = mm ? kolIdx(mm[3]) : 4, r1 = mm ? +mm[2] - 1 : 4;
    const K = kolom(R[3]);
    for(let i = r1; i < R.length; i++){
      const r = R[i]; if(!r) continue; const v = Math.round(bkAngka(r[cN])); if(!(v > 0) || String(r[cE] == null ? '' : r[cE]).trim()) continue;
      const dt = bkTgl(r[K.cD]); if(!dt){ b1Tanpa += v; continue; }
      tambah(dt, v); if(dt !== tgl) continue;
      rows.push({tab: n, row: i + 1, tgl: dt, user: '', jam: K.cT >= 0 ? jamDari(r[K.cT]) : '', cs: K.cC >= 0 ? String(r[K.cC] || '').trim() : '',
        kunci: 'NOMINAL tanpa ID (B1)', jenis: 'b1', nominal: v, coin: v});
    }
  }
  // coin buku per tanggal = rumus A3 (coin awal + UP / CUT − kolom bank) dipotong s/d tanggal itu
  const pre = String(rA3).replace(/^=/, '').split('-')[0];
  const sel = ref => { const m = ref.match(/^([A-Z]+)(\d+)$/); return m ? bkAngka((coin[+m[2]-1] || [])[kolIdx(m[1])]) : 0; };
  const refs = [...pre.replace(/\$/g, '').matchAll(/(^|[^A-Z0-9:!'])([A-Z]{1,3}\d+)(?![\d:(])/g)].map(m => m[2]).filter(x => x !== 'A1');
  const awalList = refs.length ? refs : ['E1'], awal = awalList.reduce((s, x) => s + sel(x), 0) + b1Tanpa;
  const topup = awalList.flatMap(x => bkTopUp(((wb.note || {})['COIN HISTORY'] || {})[x], tgl));
  const awalDi = z => awal - topup.reduce((s, t) => t.tgl > z ? s + t.amt : s, 0);
  const sd = z => Object.keys(per).reduce((s, d) => d <= z ? s + per[d] : s, 0);
  const a3 = String((coin[2] || [])[0] ?? '').trim() === '' ? null : bkAngka((coin[2] || [])[0]);
  return {rows, lain, awalRef: awalList.join(' + ') + (tabB1.length ? ' + B1 (' + tabB1.length + ' tab)' : ''), topup, topupHari: topup.filter(t => t.tgl === tgl).reduce((s, t) => s + t.amt, 0),
    akhir: awalDi(tgl) + sd(tgl), kmrn: awalDi(geser(tgl, -1)) + sd(geser(tgl, -1)), a3, a3Hitung: awal + sd('9999-12-31'), tab: semua};
}

// ---------- 6. BUKU vs BO ----------
// BO = baris Transaction New Record yang jam confirm-nya masuk Coin Log tgl ini (sama persis kayak Coin Log, udah dicek per TID).
//   QRISHOKI (deposit & WD) : total aja, nggak dicek per ID
//   Promotion / Rebate / Reff: total aja
//   sisanya                 : per USER ID (kayak PAGE CARI SELISIH) — efek coin buku vs BO, yang nggak 0 ditampilin
// Selisih per baris = coin buku − coin BO (+ = buku kelebihan coin). Semua dijumlah = selisih baru coin hari ini.
const QH_BK = k => /QRISHOKI|QRIS HOKI|^QH\b|AUTO ?WD|WD QH/i.test(k);
async function bukuVsBO(r, K){
  const C = r.C, low = v => { let x = String(v == null ? '' : v).trim().toLowerCase(); if(/^\d[\d.,\s]*$/.test(x)) x = x.replace(/[.,\s]/g, '').replace(/^0+/, ''); return x; };
  const tipeLog = b => (C.get(b.k) || []).map(x => x.tipe + ' ' + x.by).join(' ');
  // nama PG: dari filter Fund Method BO (ALL NETZPAY, ALL QRISHOKI, …) + yang kebaca di baris BO
  let F = {pgNama: []}; try{ F = await formBO(); }catch(e){}
  const PG = new Set([...F.pgNama, ...[...r.B.values()].map(b => b.pg).filter(x => x && x !== 'PG'), 'QRISHOKI'].map(bkKunci));
  const pgBuku = k => { const x = bkKunci(k).replace(/[\s-]/g, ''); return QH_BK(k) ? 'QRISHOKI' : [...PG].find(p => { const q = p.replace(/[\s-]/g, ''); return x === q || (x.length >= 4 && q.startsWith(x)) || (q.length >= 4 && x.startsWith(q)); }) || ''; };
  const katBO = b => { const t = tipeLog(b), f = b.fm || '';
    // v0.2.6: Adjustment yang notes-nya QRISHOKI / QH (mis. "QRISHOKI WD PENDING" = tarik saldo WD QRISHOKI pending) = urusan QRISHOKI -> total QRISHOKI
    if(/adjust/i.test(t + ' ' + f)) return /qrishoki|qris\s*hoki|q\s*hoki|\bqh\b/i.test(b.notes || '') ? 'pg:QRISHOKI:' + (b.debit ? 'wd' : 'dep') : '';
    if(/cashrebate|rebate/i.test(t) || (!t && /rebate/i.test(f))) return 'rebate';
    if(/refcomm|referral/i.test(t) || (!t && /refcomm|referral|reff\b/i.test(f))) return 'reff';
    if(/promotion|turnover reached|reach to/i.test(t) || (!t && /promo|bonus/i.test(f))) return 'promo';
    if(b.pg || /qrishoki/i.test(t)) return 'pg:' + (b.pg && b.pg !== 'PG' ? bkKunci(b.pg) : /qrishoki/i.test(t) ? 'QRISHOKI' : 'PG') + (b.credit ? ':dep' : ':wd');
    return ''; };
  const efBO = b => b.debit - b.credit;
  const BO = [...r.B.values()].map(b => Object.assign({kat: katBO(b), coin: efBO(b)}, b));
  // buku: kolom PG (nama kolom = nama PG / QRISHOKI / AUTOWD), atau kolom WD yang isinya cuma beberapa baris gede (1 baris total PG)
  const perK = {}; K.rows.filter(y => y.jenis === 'wd').forEach(y => (perK[y.kunci] || (perK[y.kunci] = [])).push(y));
  const lump = new Set(Object.keys(perK).filter(k => perK[k].length <= 5 && perK[k].reduce((s, y) => s - y.nominal, 0) / perK[k].length > 20e6));
  const klas = y => { if(y.kat || /up|cut|b1/.test(y.jenis)) return; const p = pgBuku(y.kunci) || (y.jenis === 'wd' && lump.has(y.kunci) ? 'QRISHOKI' : '');
    if(p) y.kat = 'pg:' + p + (y.jenis === 'wd' ? ':wd' : ':dep'); };
  K.rows.forEach(klas); (K.lain || []).forEach(y => { klas(y); if(!y.kat && QH_BK(y.kunci)) y.kat = 'pg'; });
  // v0.2.11: Adjustment BO dipasangin dulu per ID ke baris buku di kolom PG (mis. "PENDING WD QHOKI" dicatat di kolom QRISHOKI tab JMPAY, ada ID-nya).
  // ID + efek coin sama -> dua-duanya keluar dari total PG, masuk tabel per ID (= pas). Nggak ada pasangan -> adjustment notes QRISHOKI tetap ke total QRISHOKI.
  BO.filter(b => /adjust/i.test(b.fm || '') && (!b.kat || /^pg:/.test(b.kat))).forEach(b => {
    const y = K.rows.find(z => !z.pasAdj && /^pg:/.test(z.kat || '') && z.user && low(z.user) === low(b.user) && Math.abs(z.coin - b.coin) <= TOL);
    if(!y) return;
    y.pasAdj = true; y.kunci = y.kunci + ' (kolom PG)'; y.kat = ''; b.kat = '';
  });
  const perBaris = new Map(); K.rows.forEach(y => { if(!/up|cut|b1/.test(y.jenis)) { const k = y.tab + '|' + y.row; if(!perBaris.has(k)) perBaris.set(k, y); } });
  K.rows.forEach(y => { if(y.jenis === 'b1'){ const z = perBaris.get(y.tab + '|' + y.row); if(z){ y.kat = z.kat; y.kunci = z.kunci + ' · NOMINAL (B1)'; } } });
  const pgKat = [...new Set([...BO, ...K.rows].map(x => x.kat).filter(k => /^pg:/.test(k || '')))].sort((a, b) => (b.includes('QRISHOKI') - a.includes('QRISHOKI')) || a.localeCompare(b));
  const total = (kat, judul) => { const bk = K.rows.filter(y => y.kat === kat), bo = BO.filter(b => b.kat === kat);
    const o = {kat, judul, buku: bk.reduce((s, y) => s + y.coin, 0), bo: bo.reduce((s, b) => s + b.coin, 0), nBuku: bk.length, nBO: bo.length,
      kol: [...new Set(bk.map(y => y.kunci + ' (' + y.tab + ')'))].join(', ')};
    o.selisih = o.buku - o.bo; return o; };
  const tot = [...pgKat.map(k => { const [, n, d] = k.split(':'); return total(k, n + (d === 'wd' ? ' Withdraw' : ' Deposit')); }), total('promo', 'Promotion'), total('rebate', 'Rebate'), total('reff', 'Reff Comm')];
  // per USER ID
  const U = new Map(), u = id => { const k = low(id) || '(tanpa ID)'; return U.get(k) || U.set(k, {user: id || '(tanpa ID)', buku: [], bo: [], sBuku: 0, sBO: 0}).get(k); };
  K.rows.filter(y => !y.kat).forEach(y => { const x = u(y.user); x.buku.push(y); x.sBuku += y.coin; });
  BO.filter(b => !b.kat).forEach(b => { const x = u(b.user); x.bo.push(b); x.sBO += b.coin; });
  // v0.2.6: di dalam 1 ID, baris BO & buku yang nominal + arahnya sama dipasangin (= pas, nggak selisih); yang sisa ditaruh di atas
  U.forEach(x => { const sisa = x.buku.slice();
    x.bo.forEach(b => { const j = sisa.findIndex(y => Math.abs(y.coin - b.coin) <= TOL); if(j >= 0){ b.pas = true; sisa[j].pas = true; sisa.splice(j, 1); } });
    x.bo.sort((a, c) => !!a.pas - !!c.pas); x.buku.sort((a, c) => !!a.pas - !!c.pas); });
  const user = [...U.values()].map(x => Object.assign(x, {selisih: x.sBuku - x.sBO})).filter(x => Math.abs(x.selisih) > TOL)
    .sort((a, b) => (a.user === '(tanpa ID)') - (b.user === '(tanpa ID)') || Math.abs(b.selisih) - Math.abs(a.selisih));
  // v0.2.3 DOUBLE ADJUST: Adjustment (credit) yang ID + nominal-nya sama kayak deposit payment gateway (NETZPAY, QRISHOKI, …) / adjustment lain di hari itu
  const pgDep = new Map(); BO.filter(b => /^pg:.*:dep$/.test(b.kat || '') || /adjust/i.test(b.fm)).forEach(b => { const k = low(b.user) + '|' + Math.round(b.credit || b.debit) + '|' + (b.credit ? 'c' : 'd'); (pgDep.get(k) || pgDep.set(k, []).get(k)).push(b); });
  user.forEach(x => x.bo.forEach(b => { if(!/adjust/i.test(b.fm)) return;
    const L = (pgDep.get(low(b.user) + '|' + Math.round(b.credit || b.debit) + '|' + (b.credit ? 'c' : 'd')) || []).filter(z => z !== b);
    if(L.length){ b.dobel = L.map(z => (z.kat && /^pg:/.test(z.kat) ? z.kat.split(':')[1] : z.fm) + ' TID ' + z.tid + ' · confirm ' + z.conf.slice(5, 16) + (z.notes ? ' · ' + z.notes : '')).join(' / '); x.dobel = true; } }));
  user.forEach(x => { const lain = x.bo.filter(b => b.trxT && b.trxT.slice(0, 10) !== r.tgl); if(lain.length) x.ket = 'BO Transaction Date ' + [...new Set(lain.map(b => b.trxT.slice(0, 10)))].join(', ') + ' (nyebrang?)'; });
  // rekonsiliasi coin
  const sTot = tot.reduce((s, o) => s + o.selisih, 0), sUser = user.reduce((s, x) => s + x.selisih, 0);
  const luarLog = r.saldoAkhir - r.saldoAwal - r.gerak;   // top up / mutasi di luar trx Coin Log
  const boTot = BO.reduce((s, b) => s + b.coin, 0), logTid = r.gerak;   // Coin Log trx = BO + Coin Log tanpa TID / tanpa pasangan
  const coin = {buku: K.akhir, log: r.saldoAkhir, selisih: K.akhir - r.saldoAkhir, kmrn: K.kmrn - r.saldoAwal};
  coin.baru = coin.selisih - coin.kmrn;
  coin.topup = K.topupHari - luarLog;
  coin.logLain = -(logTid - boTot);
  coin.sisa = coin.baru - sTot - sUser - coin.topup - coin.logLain;
  return {tot, user, coin, sTot, sUser, K};
}

// ---------- 6b. LINTAS TANGGAL (v0.2.4) ----------
// ID yang selisih dicari di tanggal lain: BO (per username, Confirm, tgl−2 s/d tgl+7, maks hari ini) + buku (tgl−3 s/d tgl+7).
// Ketemu baris yang jumlahnya persis nutup selisih (maks 3 baris) -> ID itu ✓ ijo + note (mis. "Adjustment 03-12 Dr 100.000 · 📝 TARIK").
//   BO tanggal lain efek coin e  -> ditambah ke selisih "BO"   (buku udah nyatet di tgl ini, BO-nya di tanggal lain)
//   buku tanggal lain efek coin c -> dikurang                 (BO di tgl ini, buku nyatet di tanggal lain)
function subsetPas(cand, target){
  const n = cand.length;
  for(let i = 0; i < n; i++){ if(Math.abs(cand[i].v - target) <= TOL) return [cand[i]]; }
  for(let i = 0; i < n; i++) for(let j = i + 1; j < n; j++) if(Math.abs(cand[i].v + cand[j].v - target) <= TOL) return [cand[i], cand[j]];
  for(let i = 0; i < n; i++) for(let j = i + 1; j < n; j++) for(let k = j + 1; k < n; k++) if(Math.abs(cand[i].v + cand[j].v + cand[k].v - target) <= TOL) return [cand[i], cand[j], cand[k]];
  return null;
}
async function lintasTanggal(B, r, prog){
  const low = v => { let x = String(v == null ? '' : v).trim().toLowerCase(); if(/^\d[\d.,\s]*$/.test(x)) x = x.replace(/[.,\s]/g, '').replace(/^0+/, ''); return x; };
  const tgl = r.tgl, dari = geser(tgl, -2), sampai = [geser(tgl, 7), hariWIB(0)].sort()[0];
  const L = B.user.filter(x => x.user !== '(tanpa ID)').slice(0, 150), dekat = new Map();
  (B.K.lain || []).filter(y => !y.kat).forEach(y => { const k = low(y.user); (dekat.get(k) || dekat.set(k, []).get(k)).push(y); });
  const tidHariIni = new Set([...r.B.keys()]); let n = 0;
  await paralel(L, 4, async x => {
    let bo = [];
    try{ bo = (await cariUserBO(x.user, dari, sampai)).filter(b => low(b.user) === low(x.user) && !tidHariIni.has(b.k) && !b.pg); }
    catch(e){ x.ltErr = e.message; }
    const tg = b => (b.conf || '').slice(0, 10);
    const cand = [
      ...bo.map(b => ({v: b.debit - b.credit, t: tg(b), txt: (b.fm || 'BO') + ' ' + tg(b).slice(5) + ' ' + boNom(b) + ' · TID ' + b.tid + (b.notes ? ' · 📝 ' + b.notes : '')})),
      ...(dekat.get(low(x.user)) || []).map(y => ({v: -y.coin, t: y.tgl, txt: 'buku ' + y.tgl.slice(5) + ' ' + y.kunci + ' ' + rp(y.nominal) + ' (' + y.tab + ' baris ' + y.row + (y.ket ? ' · ' + y.ket : '') + ')'}))
    ].sort((a, b) => Math.abs(Date.parse(a.t) - Date.parse(tgl)) - Math.abs(Date.parse(b.t) - Date.parse(tgl))).slice(0, 16);
    // selisih = buku − BO: BO tanggal lain nambah sisi BO (v), buku tanggal lain ngurangin sisi buku (v = −coin)
    const S = subsetPas(cand, x.selisih);
    if(S){ x.lintas = S.map(c => c.txt).join(' + '); x.lintasTgl = [...new Set(S.map(c => c.t))].join(', '); }
    else if(cand.length) x.lintasCalon = cand.slice(0, 4).map(c => c.txt).join(' · ');
    prog(++n, L.length);
  });
  B.sLintas = B.user.filter(x => x.lintas).reduce((t, x) => t + x.selisih, 0);
  B.ltSelesai = true;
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

const btn = document.createElement('button'); btn.id = 'clvb-btn'; btn.textContent = '🪙 Coin Log vs BO';
const pn = document.createElement('div'); pn.id = 'clvb';
pn.innerHTML = `<button class="x" type="button" id="clvb-x">×</button>
  <h3>📒 Buku vs BO · 🪙 Coin Log <small>v0.2.14</small></h3>
  <small>Coin Log <b>D 01:00:00 – D+1 00:59:59</b> vs BO Transaction New Record <b>Confirm</b>, jam confirm <b>D 00:00 – 23:59</b> WIB.
  Arah harus kebalik: <b>BO Credit = Coin Log Debit</b>, <b>BO Debit = Coin Log Credit</b>.</small>
  <div class="bar"><button type="button" id="clvb-prev">◀</button><input type="date" id="clvb-tgl"><button type="button" id="clvb-next">▶</button>
    <button type="button" id="clvb-go">🔍 Cek</button><span id="clvb-st"></span></div>
  <div class="bar"><span>📒 Buku:</span><input type="text" id="clvb-link" placeholder="Link Google Sheet buku web ini (https://docs.google.com/spreadsheets/d/…)" style="flex:1;min-width:260px;background:#0e0c20;color:#e8e6ff;border:1px solid #4b4590;border-radius:6px;padding:4px 6px;font:inherit">
    <button type="button" id="clvb-link-ok">💾 Simpan</button><button type="button" id="clvb-sa-t">🤖 Akun robot</button>
    <button type="button" id="clvb-file-b" title="Profile Chrome nggak login Google: di Google Sheet File → Download → Microsoft Excel (.xlsx), lalu pilih file-nya di sini">📂 File .xlsx</button><input type="file" id="clvb-file" accept=".xlsx" hidden></div>
  <div id="clvb-file-inf" style="margin:-4px 0 8px"></div>
  <div id="clvb-sa" style="display:none;margin:-4px 0 8px"><small>Profile Chrome ini nggak login Google? Paste isi file kunci <b>.json</b> service account, terus buku di-<b>Bagikan</b> ke email robotnya (Viewer). Disimpan di browser ini aja.</small>
    <textarea id="clvb-sa-isi" rows="3" style="width:100%;background:#0e0c20;color:#e8e6ff;border:1px solid #4b4590;border-radius:6px;font:11px ui-monospace,monospace" placeholder='{"type":"service_account", …}'></textarea>
    <div class="bar" style="margin:4px 0"><button type="button" id="clvb-sa-ok">💾 Simpan kunci</button><button type="button" id="clvb-sa-del">🗑 Hapus kunci</button><small id="clvb-sa-inf"></small></div></div>
  <div id="clvb-buku"></div>
  <details id="clvb-det" style="margin-top:10px"><summary style="cursor:pointer;color:#9a96c0">🪙 Coin Log vs BO per TID</summary><div id="clvb-hasil"></div></details>`;
// WD Manager: panel ditaruh di menu Selisih -> 📒 Buku vs BO. Versi script terpisah (kalau masih ke-install) dibuang dari layar.
['clvb-btn', 'clvb'].forEach(id => { const el = document.getElementById(id); if(el && !el.closest('#wdm-root')) el.remove(); });
css.textContent += `#wdm-root #clvb{position:static;display:block;width:auto;max-height:none;overflow:visible;box-shadow:none;border:0;padding:0;background:none}#wdm-root #clvb-x{display:none}`;
pn.prepend(css); mount.appendChild(pn); pn.style.display = 'block';
const tglEl = $('#clvb-tgl'), st = $('#clvb-st'), hasilEl = $('#clvb-hasil'), bukuEl = $('#clvb-buku');
$('#clvb-link').value = linkBaca();
$('#clvb-link-ok').onclick = () => { const v = $('#clvb-link').value.trim(); if(v && !sheetId(v)){ st.className = 'bad'; st.textContent = '⚠ Link bukan Google Sheet'; return; } linkSimpan(v); st.className = ''; st.textContent = v ? '✓ Link buku disimpan buat ' + location.host : 'Link buku dihapus'; };
// v0.2.14: buku dari file .xlsx (profile Chrome yang nggak login Google, tanpa akun robot). Cuma di tab ini, nggak disimpan.
let fileWb = null;
const fileInfo = () => { $('#clvb-file-inf').innerHTML = fileWb ? `<small class="ok">📂 Buku dari file: <b>${esc(fileWb.nama)}</b> (dibuka ${new Date(fileWb.t).toTimeString().slice(0, 5)}) — dipakai duluan daripada link.</small> <button type="button" id="clvb-file-x" style="padding:1px 8px">× tutup file</button>` : ''; };
$('#clvb-file-b').onclick = () => { $('#clvb-file').value = ''; $('#clvb-file').click(); };
$('#clvb-file').onchange = async () => {
  const f = $('#clvb-file').files[0]; if(!f) return;
  st.className = ''; st.textContent = '⏳ Baca file ' + f.name + '…';
  try{ const wb = await workbook(await f.arrayBuffer()); if(!wb.tabs['COIN HISTORY']) throw new Error('tab COIN HISTORY nggak ada di file ini'); fileWb = {nama: f.name, wb, t: Date.now()}; fileInfo(); st.textContent = '✓ File buku kebaca: ' + Object.keys(wb.tabs).length + ' tab — klik Cek'; }
  catch(e){ st.className = 'bad'; st.textContent = '⚠ File buku nggak kebaca: ' + e.message; }
};
$('#clvb-file-inf').addEventListener('click', e => { if(e.target.closest('#clvb-file-x')){ fileWb = null; fileInfo(); st.className = ''; st.textContent = 'File buku ditutup — balik pakai link'; } });
const saInfo = () => { const sa = saBaca(); $('#clvb-sa-inf').textContent = sa ? '✓ pakai robot: ' + sa.client_email : 'belum ada kunci (pakai login Google Chrome ini)'; };
$('#clvb-sa-t').onclick = () => { const d = $('#clvb-sa'); d.style.display = d.style.display === 'none' ? 'block' : 'none'; saInfo(); };
$('#clvb-sa-ok').onclick = () => { try{ const j = JSON.parse($('#clvb-sa-isi').value); if(!j.client_email || !j.private_key) throw 0; gmSet(SA_KEY, j); saToken = null; $('#clvb-sa-isi').value = ''; }catch(e){ $('#clvb-sa-inf').textContent = '⚠ bukan file kunci service account'; return; } saInfo(); };
$('#clvb-sa-del').onclick = () => { gmSet(SA_KEY, null); saToken = null; saInfo(); };
tglEl.value = hariWIB(1);
btn.onclick = () => { pn.style.display = pn.style.display === 'block' ? 'none' : 'block'; };
$('#clvb-x').onclick = () => { pn.style.display = 'none'; };
const setTgl = t => { if(t > hariWIB(0)) t = hariWIB(0); tglEl.value = t; };
$('#clvb-prev').onclick = () => setTgl(geser(tglEl.value || hariWIB(1), -1));
$('#clvb-next').onclick = () => setTgl(geser(tglEl.value || hariWIB(1), 1));
$('#clvb-go').onclick = () => jalan();

let H = null, HB = null, run = 0, tab = 'masalah';
async function jalan(){
  const tgl = tglEl.value; if(!/^\d{4}-\d{2}-\d{2}$/.test(tgl)) return;
  const id = ++run, t0 = Date.now(), aktif = () => id === run;
  $('#clvb-go').disabled = true; st.className = ''; H = null; HB = null; hasilEl.innerHTML = ''; bukuEl.innerHTML = '';
  let pLog = '⏳', pBO = '0/?', pBk = fileWb || linkBaca() ? '⏳' : '—';
  const pBuku = fileWb || linkBaca() ? (fileWb ? Promise.resolve(fileWb.wb) : ambilBuku()).then(w => { pBk = '✓'; tulis(); return w; }, e => { pBk = '⚠'; tulis(); return e; }) : Promise.resolve(null);
  const tulis = () => { if(aktif()) st.textContent = `Coin Log ${pLog} · BO ${pBO} · Buku ${pBk}`; };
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
      // v0.2.12: BO Cancelled (mis. promo yang cancel-nya lewat periode Coin Log) -> coin tgl ini beneran gerak, BO dianggap ikut Coin Log
      r.logSaja.forEach(x => { const b = hasilCari.get(kTid(x.tid)); if(!b || typeof b !== 'object' || !/cancel/i.test(b.status) || Math.abs(x.logNet) <= TOL) return;
        tambah.push(Object.assign({}, b, {debit: x.logNet > 0 ? x.logNet : 0, credit: x.logNet < 0 ? -x.logNet : 0, conf: jamGeser(x.t, -1), batal: true,
          notes: ((b.notes ? b.notes + ' · ' : '') + 'BO Cancelled, cancel-nya di luar periode Coin Log ini')})); });
      if(tambah.length) r = cocokin(tgl, cl, bo.concat(tambah));
      r.logSaja.forEach(x => { if(hasilCari.has(kTid(x.tid))) x.cari = hasilCari.get(kTid(x.tid)); });
    }
    if(!aktif()) return;
    const wb = await pBuku;
    if(!aktif()) return;
    if(wb && !wb.tabs && wb.message != null) HB = {err: wb.message};
    else if(wb){ try{ HB = await bukuVsBO(r, bacaBuku(wb, tgl)); }catch(e){ HB = {err: e.message}; } }
    else HB = {err: 'Buku belum diisi — paste link Google Sheet buku di atas lalu Simpan, atau 📂 File .xlsx, lalu Cek lagi.'};
    if(HB && !HB.err && HB.user.length){
      H = r; renderBuku();
      try{ await lintasTanggal(HB, r, (a, b) => { if(aktif()) st.textContent = `🔁 Cari ID selisih di tanggal lain ${a}/${b}…`; }); }catch(e){ HB.ltErr = e.message; }
      if(!aktif()) return;
    }
    r.detik = ((Date.now() - t0) / 1000).toFixed(1);
    H = r; renderBuku(); tab = (r.arah.length + r.beda.length + r.logSaja.length + r.boSaja.length) ? 'masalah' : 'cocok';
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
  if(tab === 'nol') r.nol.forEach(x => p('Batal / net 0', Object.assign({}, x, {ket: 'Coin Log ' + x.n + ' baris, net 0 (BO nggak Confirm)'})));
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
      ${kartu('nol', 'Batal / net 0 (info)', r.nol.length, '', 'mis. PROMOTION + CANCEL, TID sama')}
    </div>
    ${lewat ? `<small>Coin Log tanpa TID (nggak dicocokin): ${lewat}</small>` : ''}
    <div class="bar"><b>${esc({masalah: 'Semua masalah', nol: 'Batal / net 0', cocok: 'Cocok', arah: 'Arah nggak kebalik', beda: 'Nominal beda / dobel', log: 'Coin Log saja', bo: 'BO saja', besok: 'BO confirm besok'}[tab])}</b> <small>(${L.length})</small>
      <span style="flex:1"></span><button type="button" id="clvb-copy">⧉ Salin tabel</button><button type="button" id="clvb-xlsx">⬇ Excel</button></div>
    ${L.length ? `<table><thead><tr><th>Jenis</th><th>TID</th><th>User</th><th>Coin Log</th><th class="n">CL Debit</th><th class="n">CL Credit</th><th>BO</th><th class="n">BO Debit</th><th class="n">BO Credit</th><th>Keterangan</th></tr></thead><tbody>
      ${L.slice(0, 1000).map(x => `<tr><td class="${/Cocok|Batal/.test(x.jenis) ? 'ok' : /saja|besok/.test(x.jenis) ? 'warn' : 'bad'}">${esc(x.jenis)}</td><td class="m">${esc(x.tid)}</td><td>${esc(x.user || '')}</td>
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

// ---------- 7. TAMPILAN BUKU ----------
const NOM = {promo: -1, rebate: -1, reff: -1};   // efek coin -> nominal (deposit / promo = coin keluar)
const boNom = b => b.credit ? 'Cr ' + rp(b.credit) : 'Dr ' + rp(b.debit);
function renderBuku(){
  const B = HB; if(!B){ bukuEl.innerHTML = ''; return; }
  if(B.err){ bukuEl.innerHTML = `<div class="c" style="margin:6px 0"><b class="bad" style="font-size:14px">📒 Buku: ${esc(B.err)}</b></div>`; return; }
  const c = B.coin, tgl = H.tgl, pas = Math.abs(c.selisih) <= TOL;
  const ln = (a, b, kls) => `<div style="display:flex;justify-content:space-between;gap:10px"><span>${a}</span><b class="${kls || ''}" style="font-size:13px;display:inline">${b}</b></div>`;
  const rek = [
    ...B.tot.map(o => [o.judul + (o.nBuku || o.nBO ? ` <small>(buku ${o.nBuku} · BO ${o.nBO})</small>` : ''), o.selisih]),
    ...(B.ltSelesai ? [['Per USER ID — lintas tanggal ✓ <small>(' + B.user.filter(x => x.lintas).length + ' ID)</small>', B.sLintas], ['Per USER ID — belum ketemu <small>(' + B.user.filter(x => !x.lintas).length + ' ID)</small>', B.sUser - B.sLintas]]
      : [['Per USER ID <small>(' + B.user.length + ' ID, tabel di bawah)</small>', B.sUser]]),
    ['Top up buku vs saldo Coin Log di luar trx', c.topup],
    ['Coin Log tanpa pasangan BO', c.logLain],
    ['Lain-lain / pembulatan', c.sisa]].filter(x => Math.abs(x[1]) > TOL);
  const kartuTot = o => { const k = NOM[o.kat] || (/:wd$/.test(o.kat) ? 1 : -1), bk = o.buku * k, bo = o.bo * k;
    return `<div class="c"><small>${esc(o.judul)}</small><b class="${Math.abs(o.selisih) <= TOL ? 'ok' : 'bad'}">${Math.abs(o.selisih) <= TOL ? 'PAS' : sgn(bk - bo)}</b>
      <small>buku ${rp(bk)} · BO ${rp(bo)}${o.kol ? '<br>' + esc(o.kol) : ''}</small></div>`; };
  const L = B.ltSelesai ? [...B.user].sort((a, b) => !!a.lintas - !!b.lintas) : B.user, MX = 300;
  const tr = x => { const n = Math.max(x.bo.length, x.buku.length, 1), out = [];
    for(let i = 0; i < n; i++){ const b = x.bo[i], y = x.buku[i];
      const dim = c => c && c.pas ? ' style="opacity:.45"' : '';
      out.push(`<tr style="${i ? '' : 'border-top:2px solid #3b3670;'}${x.lintas ? 'background:#0f2a1c' : ''}"><td${dim(b)}>${b ? esc(b.user) + (b.pas ? ' <small>= pas</small>' : '') : ''}</td><td class="n"${dim(b)}>${b ? boNom(b) : ''}</td>
        <td>${i ? '' : '<b class="' + (x.lintas ? 'ok' : '') + '" style="display:inline;font-size:13px">' + (x.lintas ? '✓ ' : '') + esc(x.user) + '</b>'}</td><td class="n ${x.lintas ? 'ok' : x.selisih > 0 ? 'warn' : 'bad'}">${i ? '' : '<b>' + sgn(x.selisih) + '</b>'}</td>
        <td class="n"${dim(y)}>${y && /up|cut/.test(y.jenis) ? rp(y.nominal) : ''}</td><td${dim(y)}>${y ? esc(y.tgl.slice(5)) : ''}</td><td${dim(y)}>${y ? esc(y.jam) : ''}</td><td${dim(y)}>${y ? esc(y.cs) : ''}</td>
        <td${dim(y)}>${y ? esc(y.user) + (y.pas ? ' <small>= pas</small>' : '') : ''}</td><td class="n"${dim(y)}>${y && !/up|cut/.test(y.jenis) ? rp(y.nominal) : ''}</td>
        <td><small>${y ? esc(y.kunci + ' · ' + y.tab + ' baris ' + y.row) + (y.ket ? ' · ' + esc(y.ket) : '') : ''}${b ? (y ? '<br>' : '') + 'BO TID ' + esc(b.tid) + ' · ' + esc(b.fm) + ' · confirm ' + esc(b.conf.slice(5)) + (b.notes ? ' · <b style="display:inline;font-size:11px;color:#c4b5fd">📝 ' + esc(b.notes) + '</b>' : '') + (b.dobel ? '<br><b style="display:inline;font-size:11px" class="bad">⚠ DOUBLE? sama ID + nominal: ' + esc(b.dobel) + '</b>' : '') : ''}${!i && x.ket && !x.lintas ? '<br><span class="warn">' + esc(x.ket) + '</span>' : ''}${!i && x.lintas ? '<br><b class="ok" style="display:inline;font-size:11px">✓ lintas tanggal ' + esc(x.lintasTgl) + ': ' + esc(x.lintas) + '</b>' : ''}${!i && !x.lintas && x.lintasCalon ? '<br><span style="color:#9a96c0">tanggal lain (nggak pas): ' + esc(x.lintasCalon) + '</span>' : ''}</small></td></tr>`); }
    return out.join(''); };
  bukuEl.innerHTML = `
    <div class="grid">
      <div class="c" style="grid-column:span 2"><small>🪙 COIN buku s/d ${esc(tgl)} vs Coin Log saldo akhir ${esc(clAkhir(tgl).slice(5))}</small><b class="${pas ? 'ok' : 'bad'}">${pas ? 'COIN PAS (0) ✓' : 'Selisih ' + sgn(c.selisih)}</b>
        ${ln('Coin buku', rp(c.buku))}${ln('Coin Log saldo akhir', rp(c.log))}${ln('Selisih kemarin (awal hari)', sgn(c.kmrn), Math.abs(c.kmrn) > TOL ? 'warn' : 'ok')}${ln('Selisih baru ' + esc(tgl.slice(5)), sgn(c.baru), Math.abs(c.baru) > TOL ? 'bad' : 'ok')}
        <small>Coin buku = ${esc(B.K.awalRef)} + UP / CUT − kolom bank, s/d ${esc(tgl)}${B.K.topup.length ? ' · top up: ' + B.K.topup.map(t => esc(t.tgl.slice(5)) + ' ' + sgn(t.amt)).join(', ') : ''}</small></div>
      <div class="c" style="grid-column:span 2"><small>Selisih baru ${esc(tgl.slice(5))} dari mana (coin, + = buku kelebihan coin)</small>
        ${rek.length ? rek.map(x => ln(x[0], sgn(x[1]), 'bad')).join('') : '<b class="ok" style="font-size:13px">nggak ada ✓</b>'}</div>
      ${B.tot.filter(o => o.nBuku || o.nBO).map(kartuTot).join('')}
    </div>
    <div class="bar"><b>🔎 Cari selisih per USER ID</b>${B.ltSelesai ? ' <b class="ok" style="display:inline;font-size:13px">✓ ' + L.filter(x => x.lintas).length + ' ID lintas tanggal (' + sgn(B.sLintas) + ')</b> · <b class="' + (L.some(x => !x.lintas) ? 'bad' : 'ok') + '" style="display:inline;font-size:13px">' + L.filter(x => !x.lintas).length + ' ID belum ketemu (' + sgn(B.sUser - B.sLintas) + ')</b>' : ' <small>🔁 nyari di tanggal lain…</small>'}${B.ltErr ? ' <small class="bad">⚠ ' + esc(B.ltErr) + '</small>' : ''}${L.some(x => x.dobel) ? ' <b class="bad" style="display:inline;font-size:13px">⚠ ' + L.filter(x => x.dobel).length + ' ID kemungkinan double adjust</b>' : ''} <small>(${L.length} ID · selisih ${sgn(B.sUser)} · semua selain payment gateway (QRISHOKI, WD QRISHOKI, NETZPAY, …) & promo / rebate / reff · adjustment ikut)</small><span style="flex:1"></span>
      <button type="button" id="clvb-bk-copy">⧉ Salin</button><button type="button" id="clvb-bk-xlsx">⬇ Excel</button></div>
    ${L.length ? `<table><thead><tr><th colspan="2" style="text-align:center">BO (confirm ${esc(tgl.slice(5))})</th><th>USER ID</th><th class="n">Selisih</th><th colspan="6" style="text-align:center">BUKU ${esc(tgl.slice(5))}</th><th></th></tr>
      <tr><th>Username</th><th class="n">Nominal</th><th></th><th class="n">Buku − BO</th><th class="n">UP / CUT</th><th>Date</th><th>Time</th><th>CS</th><th>User ID</th><th class="n">Nominal</th><th>Ket</th></tr></thead>
      <tbody>${L.slice(0, MX).map(tr).join('')}</tbody></table>${L.length > MX ? '<small>… ' + MX + ' ID pertama, sisanya di Excel / Salin</small>' : ''}`
      : '<div class="ok" style="margin:6px 0">✓ Semua USER ID pas (buku = BO).</div>'}`;
}
const bkKolom = ['BO Username', 'BO Nominal', 'BO TID', 'BO Notes', 'Double?', 'USER ID', 'Selisih (Buku − BO)', 'UP / CUT CREDIT', 'DATE', 'TIME', 'CS', 'USER ID', 'NOMINAL', 'Kolom / Tab', 'Lintas tanggal'];
const bkBaris = () => HB.user.flatMap(x => Array.from({length: Math.max(x.bo.length, x.buku.length, 1)}, (_, i) => { const b = x.bo[i], y = x.buku[i];
  return [b ? b.user : '', b ? (b.credit ? b.credit : -b.debit) : '', b ? b.tid : '', b ? b.notes || '' : '', b && b.dobel ? b.dobel : '', i ? '' : x.user, i ? '' : Math.round(x.selisih),
    y && /up|cut/.test(y.jenis) ? y.nominal : '', y ? y.tgl : '', y ? y.jam : '', y ? y.cs : '', y ? y.user : '', y && !/up|cut/.test(y.jenis) ? y.nominal : '', y ? y.kunci + ' · ' + y.tab + ' ' + y.row : '', i ? '' : x.lintas ? '✓ ' + x.lintasTgl + ': ' + x.lintas : '']; }));
bukuEl.addEventListener('click', e => {
  if(!HB || HB.err) return;
  if(e.target.closest('#clvb-bk-copy')){ const L = bkBaris(); salin([bkKolom, ...L].map(b => b.join('\t')).join('\n')); st.textContent = '✓ ' + L.length + ' baris disalin'; }
  if(e.target.closest('#clvb-bk-xlsx')){
    const ring = [['COIN buku s/d ' + H.tgl, Math.round(HB.coin.buku)], ['Coin Log saldo akhir', Math.round(HB.coin.log)], ['Selisih', Math.round(HB.coin.selisih)], ['Selisih kemarin', Math.round(HB.coin.kmrn)], ['Selisih baru', Math.round(HB.coin.baru)], ['', ''],
      ...HB.tot.map(o => [o.judul + ' (buku − BO, coin)', Math.round(o.selisih)]), ['Per USER ID', Math.round(HB.sUser)], ['Top up vs di luar trx', Math.round(HB.coin.topup)], ['Coin Log tanpa pasangan BO', Math.round(HB.coin.logLain)], ['Lain-lain', Math.round(HB.coin.sisa)]];
    unduh(xlsx([{nama: 'Ringkasan', kolom: ['', 'Coin'], baris: ring, uang: [1]}, {nama: 'Cari selisih', kolom: bkKolom, baris: bkBaris(), uang: [1, 6, 7, 12]}]),
      'buku-vs-bo_' + location.host.split('.')[0] + '_' + H.tgl + '.xlsx');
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

})(document.querySelector('#wdm-root #sl-p-bv'));

// ===== INIT =====
saveCfg();   // simpan autoDouble=false & rejectDouble=false ke storage
renderGw(); isiRemark(); renderToggle(); isiSettings(); renderLog(); renderStat(); renderRefund();
ROWS=scan(); renderPending(); renderRun();
cekWL();
cekWB();
bridgeSync().then(()=>{ tandaiRefund(); renderPending(); renderRefund(); return muatOpsiBO(); });
console.log(`✅ WD Auto Manager v${VERSI} (Adjust Deposit / Withdrawal + auto confirm + No. Rekening di WD Pending + Tambah/Ganti/Perbaiki cepat + Member ID klik ke Member details + CS Tools lebih cepat + anti manual + DOUBLE CONFIRM wajib cek refund + Account Management + saldo/status/suspend member + cek ID lain) siap. Klik "Stopped" di kanan atas untuk Start.`);
env.refreshUpd();
// habis update tanpa refresh: kalau versi lama tadi lagi Running, langsung Start lagi
if(env.autoStart){ env.autoStart=false; mulai(); }

// #####################################################################
// TAMPILAN BARU (v3.3.1+: susunan ngikutin design/wd-manager)
// Elemen asli cuma dipindah & ID-nya tetap, jadi tombol, saklar, dan pengaman (popup konfirmasi, DOUBLE CONFIRM,
// REFUND, WB100%) jalan lewat kode yang sama. Error di bagian ini nggak boleh ngeganggu proses WD.
// #####################################################################
// var (bukan let): renderRun / matikan / mulai bisa kepanggil sebelum baris ini (auto Start habis update)
var uiSiap=false, uiPesan=uiPesan||'', uiFilter=0, uiCari='';
const UI_JUDUL={dashboard:'Beranda', wdmanual:'WD manual', cek:'Cek WD', account:'Akun & rekening', adjust:'Adjust saldo', settle:'Settlement', selisih:'Selisih', log:'Riwayat', stats:'Statistik', settings:'Pengaturan', help:'Bantuan'};
// function (bukan const): tabel bisa digambar sebelum baris ini kebaca
function uiIkonSalin(){ return '<svg aria-hidden="true" viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M9 9h11v11H9zM5 15H4V4h11v1"/></svg>'; }
// menu yang digabung: WD Pending -> Beranda, Alasan Reject -> Pengaturan
function uiView(v){
  v = v==='pending' ? 'dashboard' : v==='reasons' ? 'settings' : v;
  if(uiSiap){ root.querySelector('.top h1').textContent=UI_JUDUL[v]||v; root.querySelector('.top').style.display=v==='dashboard'?'none':''; root.querySelector('.main').scrollTop=0; }
  return v;
}
function uiCss(t){
  const W={'#0b0a1a':'#03060f','#100e24':'#060d20','#24204a':'#16306b','#2a2650':'#1e3f8a','#14122c':'#0b1736','#1a1738':'#0c2247','#121029':'#08112a','#0f0d22':'#050b1d',
    '#1d1a3a':'#132a5c','#221e45':'#132a5c','#7c3aed':'#0e7490','#6d28d9':'#2563eb','#4c3fa0':'#2f5bb8','#6d5bd0':'#2f5bb8','#3b2f86':'#16306b','#3a3660':'#2f5bb8',
    '#1a1640':'#0c1f47','#1c1840':'#0c1f47','#2a2457':'#0c3a5c','#1f1b40':'#102a5a','#a9a5d1':'#c7d6f5','#9a96c0':'#c7d6f5','#cfcbef':'#e6f0ff','#bcb8e0':'#c7d6f5',
    '#e9e7ff':'#e6f0ff','#7d79a8':'#a9bfe8','#a78bfa':'#67e8f9','#c4b5fd':'#a5f3fc','#8b5cf6':'#22d3ee'};
  t=t.replace(/#[0-9a-f]{6}\b/gi, h=>W[h.toLowerCase()]||h).replace(/rgba\(124,58,237/g,'rgba(34,211,238');
  const V='#wdm-root.v4 ';
  return t+`
#wdm-root.v4{grid-template-columns:236px minmax(0,1fr);background:#03060f;font:600 16px/1.35 Rajdhani,"Segoe UI",system-ui,sans-serif}
#wdm-root.v4 *{font-family:inherit}
`+[
'.tabs','.nav.ui-x','.top p','#w-run','.logo','.foot','.brand small','.tag','.cards','.ui-sembunyi'].map(x=>V+x).join(',')+`{display:none}
${V}h1,${V}h2,${V}.ph h3,${V}.brand b,${V}.ui-o{font-family:Orbitron,"Segoe UI",sans-serif;letter-spacing:.02em}
${V}.side{padding:22px 14px 16px;gap:2px;background:#060d20;border-right:1px solid #16306b}
${V}.brand{display:block;margin:0 12px 6px}${V}.brand b{font-size:18px;font-weight:800;color:#67e8f9;letter-spacing:.05em}${V}.brand span{font-size:14px;color:#c7d6f5}
${V}.ui-g{margin:14px 12px 4px;font-size:14px;color:#a9bfe8}
${V}.nav{min-height:44px;padding:0 12px;border-radius:9px;gap:12px;font-size:17px;font-weight:600;color:#c7d6f5}
${V}.nav:hover{background:#0c2247}${V}.nav.act{background:#0c3a5c;color:#fff;box-shadow:inset 0 0 0 1px #0891b2}
${V}.nav svg{width:20px;height:20px;flex-shrink:0}${V}.cnt{background:#fbbf24;color:#1c1200;font-size:14px}
${V}.nav:focus-visible,${V}button:focus-visible,${V}select:focus-visible,${V}input:focus-visible{outline:2px solid #67e8f9;outline-offset:2px}
${V}.ui-f{margin-top:auto;padding-top:18px;display:flex;flex-direction:column;gap:8px}
${V}.ui-f .pill{justify-content:center;width:100%;min-height:38px;border-radius:9px;background:#0b1736;border-color:#1e3f8a;font-size:15px}
${V}.ui-f .pill.upd-new{border-color:#f59e0b;color:#fbbf24}
${V}.main{padding:24px 28px 36px}${V}.top{min-height:44px;margin-bottom:18px}${V}.top h1{font-size:26px;font-weight:800}
${V}.view.act{display:flex;flex-direction:column;gap:18px}${V}.view>*{margin:0!important}
${V}.pnl,${V}.pnl.g,${V}.pnl.r,${V}.pnl.a,${V}.pnl.am{border:1px solid #16306b;border-radius:14px;background:#08112a;box-shadow:none;padding:18px 20px;min-width:0}
${V}.ph{border:0;padding:0;margin-bottom:12px}${V}.ph h3,${V}h2{margin:0;font-size:17px;font-weight:700;color:#fff}${V}.ph small{font-size:15px;color:#c7d6f5}
${V}.btn,${V}.pill{font-size:16px;font-weight:700}
${V}.btn,${V}.btn.sm{min-height:44px;padding:0 16px;border-radius:9px;background:linear-gradient(90deg,#0e7490,#2563eb)}
${V}.btn.ghost{background:#0b1736;border:1px solid #2f5bb8;color:#fff}${V}.btn.green,${V}.ok1{background:#0f5c45;border:1px solid #34d399}${V}.btn.red,${V}.no1{background:#3a1218;border:1px solid #b04a4a}
${V}.ib{width:44px;height:44px;border-color:#2f5bb8;background:#0b1736}
${V}select,${V}input.txt,${V}.inp,${V}.am-f select,${V}.am-f input,${V}.cs-sub>input{min-height:44px;font-size:16px;font-weight:700;border-radius:9px;background:#050b1d}
${V}.inp{align-items:center}${V}.inp input{font-size:17px;font-weight:700}${V}input[type=date]{color-scheme:dark}
${V}th{font-size:15px;font-weight:600;color:#8ab4ff;padding:8px;border-bottom:1px solid #2f5bb8}${V}td{font-size:17px;padding:10px 8px;border-bottom:1px solid #132a5c}
${V}tbody tr:last-child td{border-bottom:0}${V}tr:hover td{filter:none}
${V}.hint,${V}.am-st,${V}.info,${V}.empty{font-size:15px}${V}.empty{font-style:normal;padding:22px 8px}
${V}.sw span{background:#475569}${V}.sw input:checked+span{background:#16a34a}${V}.sw input:focus-visible+span{outline:2px solid #67e8f9;outline-offset:2px}
${V}details.ui-d>summary{cursor:pointer;color:#67e8f9;font-size:15px;min-height:28px}${V}details.ui-d[open]>summary{margin-bottom:8px}
${V}.ui-cp{width:34px;height:34px;margin:-7px 0;padding:0;border:0;border-radius:8px;background:transparent;color:#fff;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;vertical-align:middle}${V}.ui-cp:hover{background:#0c2247}
${V}.plus{color:#34d399}${V}.min{color:#f87171}${V}.kun{color:#fbbf24}${V}.bir{color:#67e8f9}
/* Beranda */
${V}.ui-st{display:flex;flex-wrap:wrap;align-items:center;gap:16px 38px;padding:20px 24px;border:1px solid #1f7a5a;border-radius:16px;background:#062019}${V}.ui-st.off{border-color:#b04a4a;background:#260b12}
${V}.ui-st .k{flex:1 1 300px;display:flex;align-items:center;gap:18px}
${V}.ui-st .d{width:18px;height:18px;border-radius:50%;background:#34d399;box-shadow:0 0 18px #34d399;flex-shrink:0}${V}.ui-st.off .d{background:#f87171;box-shadow:0 0 18px #f87171}
${V}.ui-st .t{font-size:33px;font-weight:800;line-height:1.15;letter-spacing:.04em;color:#34d399}${V}.ui-st.off .t{color:#f87171}${V}.ui-st .x{margin-top:4px;font-size:17px;color:#fff}
${V}.ui-st .n small{display:block;font-size:15px;color:#c7d6f5}${V}.ui-st .n b{font-size:25px;font-weight:700;color:#fff;font-variant-numeric:tabular-nums}
${V}.ui-st .btn{width:auto;margin:0;min-height:48px;min-width:130px;font-size:18px;background:#0b1736;border:1px solid #2f5bb8}${V}.ui-st.off .btn{background:#1d4ed8;border-color:#1d4ed8}
${V}.ui-p{display:flex;flex-wrap:wrap;align-items:center;gap:10px 12px;margin-bottom:12px}${V}.ui-p h2{margin-right:2px}${V}.ui-p .j{margin-right:auto;color:#c7d6f5}
${V}.ui-p select{width:auto;max-width:260px}${V}.ui-p .btn{width:auto;margin:0}${V}.ui-p .btn.red{color:#fca5a5}${V}.ui-p .btn.ghost.busy,${V}.ui-p .btn.busy{opacity:.5}
${V}#w-pend-body tr td{background:transparent;box-shadow:none}${V}#w-pend-body tr.sel td{background:#0c2247}
${V}#w-pend-body .ulink{font-weight:700;color:#67e8f9}${V}#w-pend-body .s2{font-size:14px;color:#a9bfe8}
${V}#w-pend-body td.nm{text-align:right;font-weight:700;color:#fff;font-variant-numeric:tabular-nums;white-space:nowrap;padding-right:22px}
${V}#w-pend-body tr.rw-blue td{background-color:rgba(59,130,246,.30)}
${V}#w-pend-body tr.rw-blue td:first-child{box-shadow:inset 5px 0 #3b82f6}
${V}#w-pend-body tr.sel.rw-blue td{background-image:linear-gradient(rgba(255,255,255,.12),rgba(255,255,255,.12))}
${V}#w-pend-body td.rk{white-space:nowrap;font-variant-numeric:tabular-nums}${V}input.pick{width:20px;height:20px;accent-color:#22d3ee;color-scheme:dark}
${V}.ui-a{display:flex;gap:8px}${V}.ui-a button{min-height:42px;min-width:100px;border-radius:9px;color:#fff;font-size:16px;font-weight:700;cursor:pointer}${V}.ui-a button:disabled{opacity:.45;cursor:not-allowed;background:#0b1736;border-color:#2f5bb8}
${V}.pg{font-size:15px}${V}.pg button{min-width:36px;height:36px}${V}.pg select{min-height:36px}
${V}#w-log .lg{display:grid;grid-template-columns:78px minmax(0,1fr);gap:10px;padding:10px 0}${V}#w-log .lg:nth-child(n+7),${V}#w-log .ico{display:none}${V}#w-log .lg:nth-child(6){border:0}${V}.logbox{max-height:none}
${V}.lg .tm{font-size:16px}${V}.lg .sub{font-size:14px}
/* kartu data */
${V}.ui-2{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,420px),1fr));gap:18px;align-items:start}
${V}.ui-wl{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,400px),1fr));gap:18px;align-items:start}
${V}.ui-wl>.pnl{padding:16px 20px}${V}.hd{display:flex;align-items:center;gap:14px;margin-bottom:8px}${V}.hd b{font-size:21px;color:#67e8f9}${V}.hd span{font-size:18px;color:#fff;margin-right:auto}${V}.hd .btn{width:auto;margin:0}
${V}.r,${V}th.r{text-align:right!important;font-variant-numeric:tabular-nums}${V}tfoot td{font-weight:700;color:#fff;border-top:1px solid #2f5bb8;border-bottom:0}
${V}pre.risk{font:500 15px/1.45 Consolas,Menlo,monospace;background:#050b1d}
${V}tr.sub td{padding:5px 8px;border-bottom:0;color:#c7d6f5;font-size:16px}${V}.ui-wl td .ulink{color:#67e8f9;text-decoration:underline}${V}.ui-wl .ui-d{margin-top:10px}
/* Pengaturan */
${V}.ui-set{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,420px),1fr));gap:18px;align-items:start}${V}.ui-set>div{display:flex;flex-direction:column;gap:18px;min-width:0}
${V}.ui-b{display:flex;flex-wrap:wrap;align-items:center;gap:8px 14px;padding:7px 0;border-top:1px solid #132a5c}${V}.ui-b>span{flex:1 1 110px;font-size:18px;font-weight:700;color:#fff}
${V}.ui-sg,${V}.am-modes{display:flex;flex-wrap:wrap;gap:4px;padding:3px;margin:0;border:1px solid #1e3f8a;border-radius:10px;background:#050b1d}
${V}.ui-sg button,${V}.am-modes button{flex:1 1 auto;min-height:42px;min-width:84px;padding:0 14px;border:0;border-radius:8px;background:transparent;color:#c7d6f5;font-size:16px;font-weight:700;cursor:pointer}
${V}.ui-sg button.on,${V}.am-modes button.act{background:#0c5f86;color:#fff}${V}.ui-sg .c.on{background:#0f5c45}${V}.ui-sg .j.on{background:#8f2430}${V}.ui-sg .p.on{background:#6b4e12}
${V}.ui-r{display:flex;align-items:center;gap:16px;padding:11px 0;border-top:1px solid #132a5c}${V}.ui-r>div{flex:1;min-width:0}${V}.ui-r b{display:block;font-size:18px;color:#fff}${V}.ui-r small{font-size:15px;color:#c7d6f5}${V}.ui-r .sw{align-self:center}
${V}.ui-l{display:block;margin:12px 0 6px;color:#c7d6f5}${V}.ui-m{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:14px}${V}.ui-m .inp{margin:0}
${V}.row label{width:auto;flex:1}
/* Akun */
${V}.ui-cr{display:flex;flex-wrap:wrap;gap:14px}${V}.ui-cr .am-search{flex:1 1 320px;display:grid;grid-template-columns:minmax(0,1fr) auto;gap:6px 10px;margin:0}
${V}.am-search .am-lab{grid-column:1/-1;width:auto;display:block;background:none;box-shadow:none;font-size:16px;font-weight:600;color:#c7d6f5;border-radius:0}${V}.am-search .box{min-height:46px;border-color:#2f5bb8;background:#050b1d}${V}.am-search .box span{display:none}${V}.am-search input{font-size:17px;font-weight:700}${V}.am-search .btn{font-size:16px;min-width:100px}
${V}#am-detail{display:block}${V}#am-detail[style*="none"]{display:none}
${V}.ui-kiri{display:flex;flex-direction:column;gap:18px;min-width:0}${V}.am-head{border:0;padding:0;background:none}${V}.am-head .nm{font-size:24px;color:#67e8f9}${V}.am-bal{font-size:16px;border:1px solid #1f7a5a;background:#062019;color:#fff}${V}.am-bal b{font-size:18px}
${V}.cs-bar{gap:10px;margin-top:14px}${V}.cs-bar button{flex:0 1 auto;min-width:0;min-height:44px;padding:0 16px;background:#0b1736!important;border:1px solid #2f5bb8;font-size:16px}
${V}.am-cap{margin:0 0 8px;font-size:17px}${V}.am-box{border:0;border-radius:0;margin:0!important;overflow-x:auto}${V}.am-box th{background:none;padding:8px}${V}.am-form{margin:0;padding:18px 20px;background:#08112a;border-color:#16306b}
${V}.am-form .am-modes{margin-bottom:14px}${V}.am-form .am-f{flex:1 1 100%}${V}.am-f label{font-size:15px;color:#c7d6f5}${V}.am-chips button{min-height:38px;font-size:15px}${V}.am-go{width:100%;min-height:46px}
${V}.am-act button{min-height:36px;padding:0 12px;font-size:15px;border-color:#2f5bb8;background:#0b1736}
${V}.am-search input:focus-visible{outline:0}${V}.am-search .box:focus-within{outline:2px solid #67e8f9;outline-offset:2px}
${V}select{border:1px solid #2f5bb8;max-width:100%}${V}[data-view="wdmanual"] select{width:auto!important;font-size:16px!important;background:#050b1d!important;border-color:#2f5bb8!important}${V}[data-view="wdmanual"] label,${V}[data-view="wdmanual"] .pnl span{font-size:15px!important}
/* Settlement & Selisih */
${V}.sb-wrap,${V}.st-grid{grid-template-columns:repeat(auto-fit,minmax(190px,1fr))!important;gap:16px;margin:0}
${V}.st-c,${V}.st-c.tot{border:0;border-radius:0;background:none;padding:0}${V}.st-c h4{font-size:16px;font-weight:600;color:#c7d6f5;margin:0}${V}.st-c small{font-size:14px;color:#a9bfe8}
${V}.sb-wrap .ln{flex-direction:row-reverse;justify-content:flex-end;align-items:center;margin-top:2px;gap:4px}${V}.sb-wrap .ln b,${V}.st-c.tot .ln b{font-size:25px!important;color:#fff}${V}.st-c .ln .sb-cp{width:34px;height:34px;border:0;background:none;font-size:17px;color:#fff}
${V}#view-x{display:none}${V}[data-view="selisih"] .st-c{padding:14px 18px;border:1px solid #16306b;border-radius:14px;background:#050b1d}${V}[data-view="selisih"] .st-c h4{color:#fff;font-weight:700}${V}[data-view="selisih"] .st-c .ln{font-size:15px;color:#c7d6f5}${V}[data-view="selisih"] .st-c .ln b{font-size:18px;color:#fff}
${V}.sl-tb td,${V}.sl-tb th{font-size:16px;padding:9px 8px;border-bottom:1px solid #132a5c}${V}.sl-tb td.m{font-family:inherit}${V}.sl-tb .k{font-size:15px}${V}.sl-ok{font-size:17px;padding:18px 20px;border-color:#1f7a5a;background:#062019}
/* Statistik */
${V}.ui-bar{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:10px;height:210px;align-items:end;border-bottom:1px solid #2f5bb8}${V}.ui-bar>div{height:100%;display:flex;flex-direction:column;justify-content:flex-end;align-items:center;gap:4px;color:#fff;font-weight:700}${V}.ui-bar i{width:24px;border-radius:4px 4px 0 0}${V}.ui-tg{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:10px;margin-top:6px;text-align:center;font-size:15px;color:#c7d6f5}
#wdm-fab{border-color:#0891b2!important;background:#08112a!important}#wdm-toast{border-color:#0891b2!important;background:#08112a!important;font-size:15px!important}
@media (max-width:1100px){${V}#am-detail{grid-template-columns:minmax(0,1fr)}}
@media (max-width:760px){#wdm-root.v4{grid-template-columns:minmax(0,1fr);grid-template-rows:auto minmax(0,1fr)}${V}.side{display:flex;flex-direction:row;overflow:auto;padding:8px}${V}.ui-g,${V}.brand{display:none}${V}.nav{flex-shrink:0}${V}.ui-f{flex-direction:row;margin:0;padding:0}${V}.main{padding:16px}}
`;
}

// ---------- Beranda: baris WD ----------
// Kenapa baris ini nggak bisa di-confirm ('' = bisa). Syaratnya ngikutin prosesManual().
function uiTahan(r){
  if(r.refund) return 'REFUND, nggak boleh di-confirm';
  if(r.dbl) return 'DOUBLE CONFIRM, nggak boleh di-confirm';
  if(diSheetManual(r)) return 'udah masuk sheet WD manual';
  if(r.bo==='kuning') return 'lagi diproses Payment Gateway';
  const wb=wbTahan(r); if(wb) return wb;
  if(!viaConfirm(r)) return 'nggak ada tombol Confirm di BO';
  return '';
}
// Status WD di qrishoki buat ditampilin: PENDING / PREPROCESSING / SUCCESS / REFUND dll. Cuma tampilan:
// yang nentuin confirm / reject tetap r.refund, r.qh, dan r.dbl. MQ.semua = semua status yang pernah kebaca.
var QHS=new Map(), qhsJalan=false;   // TID -> {st, err, t} hasil cari ulang (st '' = nggak ada di qrishoki)
function uiQh(r){
  if(r.refund) return 'Refund';
  if(r.qh) return r.qh;
  const id=normTid(r.trx), s=MQ.semua.get(id), l=QHS.get(id);
  if(s && !qhBelumSelesai(s)) return s;
  return (l && l.st) || '';
}
function uiQhTeks(st){
  const t=String(st).toUpperCase().replace(/^PRE[- ]?PROCESSING$/,'PREPROCESSING');
  return [t, /^(SUCCESS|COMPLETED)$/.test(t)?'plus':/^(REFUND|FAILED|REJECTED|CANCEL)/.test(t)?'min':/PROCESSING/.test(t)?'bir':'kun', ''];
}
// WD yang udah dikirim ke PG tapi statusnya belum kebaca (mis. SUCCESS yang udah lama) -> dicari sekali, diulang paling cepat tiap 30 detik
async function uiCariQh(){
  if(appStop || qhsJalan || !cfg.refundOn || cfg.refundSrc==='bridge' || (cfg.refundSrc==='chrome' && !MQ.tFull)) return;
  const L=ROWS.filter(r=>{ if(!(r.dbl || r.bo==='kuning') || !normTid(r.trx)) return false; const l=QHS.get(normTid(r.trx)); return l ? (!l.st || qhBelumSelesai(l.st)) && !r.refund && !r.qh && Date.now()-l.t>30e3 : !uiQh(r); });
  if(!L.length) return;
  qhsJalan=true;
  try{
    const W=L.map(r=>Date.parse(String(r.waktu||'').slice(0,19).replace(' ','T')+'+07:00')).filter(isFinite), batas=Date.now()-3*864e5;
    const a=Math.max(batas, Math.min(Date.now(), ...W)-3*3600e3), ada=new Map(); let err='';
    try{
      for(let page=1; page<=10; page++){
        const j=await gmJson(QH_API+'?'+new URLSearchParams({page:String(page), limit:'1000', 'filter[transaction_date]':new Date(a).toISOString()+','+new Date(Date.now()+60e3).toISOString()}), 40000);
        if(!j || !Array.isArray(j.data)) throw new Error('format qrishoki berubah');
        j.data.forEach(x=>{ const id=qhTid(x.whitelabel_transaction_id); if(id) ada.set(id, String(x.status||'')); });
        if(j.data.length<1000) break;
        if(page===10) err='data qrishoki kebanyakan';
      }
    }catch(e){ err=e.message||'error'; }
    if(QHS.size>1000) QHS.clear();
    L.forEach(r=>{ const id=normTid(r.trx), st=ada.get(id)||''; QHS.set(id, {st, err:st?'':err, t:Date.now()}); });
  }finally{ qhsJalan=false; }
  if(!appStop) renderPending();
}
// [teks, warna, yang disalin ('' | 'wb' | 'cwd')]
function uiStatus(r){
  const p=rencana(r), wb=wbStatus(r);
  { const b=uiSibuk(r); if(b) return [b,'bir','']; }
  if(udahDitolak(r.key)) return ['Sudah di-reject','min',''];
  const q=uiQh(r);
  if(r.refund || q) return uiQhTeks(q);
  if(r.dbl){
    if(!cfg.refundOn || cfg.refundSrc==='bridge') return ['Status qrishoki mati','kun',''];
    const l=QHS.get(normTid(r.trx));
    return bridgeErr || (l && l.err) ? ['qrishoki gagal dicek','min',''] : l ? ['Tidak ada di qrishoki','min',''] : ['Cek qrishoki…','',''];
  }
  if(diSheetManual(r)) return ['Masuk WD manual','bir',''];
  if(r.bo==='kuning') return ['Diproses PG','bir',''];
  if(p.a==='reject') return [scriptActive?'Akan di-reject':'Bank diblokir','min',''];
  if(wb && wb.st==='ok' && wbLanggar(wb.state)) return ['Ditahan, WB100%','kun','wb'];
  if(wb && wb.st==='ok' && wb.state==='belumMain') return ['Cancel promo WB100%','kun','wb'];
  if(wb && wb.st==='load') return ['Sedang cek WB100%','',''];
  if(wb && (wb.st==='err' || wb.state==='unknown')) return ['Cek WB100% manual','kun',''];
  if((r.nominal||0)>=BATAS_BIRU) return ['Tunggu confirm','kun','cwd'];
  if(p.a==='confirm') return scriptActive ? ['Diproses otomatis','plus',''] : ['Belum diproses','min',''];
  return ['Tunggu confirm','kun',''];
}
function uiCp(v,l){ return `<button type="button" class="ui-cp" data-cp="${esc(v)}" title="${esc(l)}" aria-label="${esc(l)}">${uiIkonSalin()}</button>`; }
function uiBaris(r){
  const k=esc(r.key), pil=PILIH.has(r.key); let s=['Cek di BO','kun',''], t='gagal dicek', why='', tr='';
  try{ s=uiStatus(r); t=uiTahan(r); why=rencana(r).why||''; if(r.dbl) why='BO: Need Double Confirm'+(why?' · '+why:''); }catch(e){ console.error('[WD Manager] status baris', e); }
  const sb=uiSibuk(r), kunci=!sb && !r.refund && r.bo==='kuning';
  if(sb) t=sb;
  tr=sb || (r.bo==='kuning' ? 'lagi diproses Payment Gateway' : '');
  const nama = ANCHORS.has(r.key) ? `<a class="ulink" href="#" data-key="${k}" title="Buka member details (tab baru)">${esc(r.user||'-')}</a>` : `<b>${esc(r.user||'-')}</b>`;
  const tanda=[r.first?'Member baru':'', /SPORT/.test(badgeSport(r))?'Main sport':''].filter(Boolean).join(' · ');
  return `<tr class="${(r.nominal||0)>=BATAS_BIRU?'rw-blue':''}${pil?' sel':''}" data-key="${k}">
    <td><input type="checkbox" class="pick" data-key="${k}" aria-label="Pilih ${esc(r.user||'')}" ${pil?'checked':''}></td>
    <td>${esc(String(jamSaja(r.waktu)).slice(0,5))}</td>
    <td>${nama} ${r.user?uiCp(r.user,'Salin username'):''}${tanda?`<div class="s2">${esc(tanda)}</div>`:''}</td>
    <td class="rk" title="${esc(r.rekNama||'')}">${esc(r.rek||'-')} / ${esc(r.gw||r.metodeTxt.slice(0,20)||'-')} ${r.rek?uiCp(r.rek,'Salin nomor rekening'):''}</td>
    <td class="nm">${r.nominal==null?'-':formatRibuan(r.nominal)}</td>
    <td title="${esc(why)}"><span class="${s[1]}">${esc(s[0])}</span>${s[2]?` <button type="button" class="ui-cp" data-sts="${s[2]}" data-key="${k}" title="${s[2]==='wb'?'Salin CUT SALDO':'Salin CEK WD'}" aria-label="${s[2]==='wb'?'Salin CUT SALDO':'Salin CEK WD'}">${uiIkonSalin()}</button>`:''}${kunci?'<div class="s2">Reject dikunci, uang lagi di PG</div>':''}</td>
    <td><div class="ui-a"><button type="button" class="ok1" data-aksi1="confirm" data-key="${k}" ${t?'disabled':''} title="${esc(t||'Confirm WD ini')}">Confirm</button><button type="button" class="no1" data-aksi1="reject" data-key="${k}" ${tr?'disabled':''} title="${esc(tr||'Reject WD ini')}">Reject</button></div></td></tr>`;
}
// Tombol per baris = centang 1 WD itu + prosesManual() yang sama (popup konfirmasi tetap muncul). Centangan lain dibalikin.
async function uiAksiBaris(aksi, key){
  if(manualJalan){ toast('Proses manual sebelumnya masih jalan, tunggu sebentar'); return; }
  if(!ROWS.some(r=>r.key===key)){ toast('WD itu udah nggak ada di tabel'); return; }
  const lain=[...PILIH].filter(k=>k!==key);
  PILIH.clear(); PILIH.add(key);
  try{ await prosesManual(aksi); }
  finally{ PILIH.clear(); lain.forEach(k=>PILIH.add(k)); rapikanPilih(); renderPending(); }
}
function uiSalinStatus(jenis, key){
  const r=ROWS.find(x=>x.key===key); if(!r) return;
  const w=jenis==='wb' ? WB_LIST.find(x=>x.user===r.user) : null, t=jenis==='wb' ? (w && w.teks) : cwdSatu(r);
  if(!t){ toast('Format CUT SALDO belum siap, tunggu saldo selesai dicek'); return; }
  salin(t); toast((jenis==='wb'?(w.cancel?'CANCEL PROMO ':'CUT SALDO '):'CEK WD ')+(r.user||'')+' disalin');
}

// ---------- isi layar ----------
function uiAman(f){ if(!UI_BARU || !uiSiap || appStop) return; try{ f(); }catch(e){ console.error('[WD Manager] tampilan', e); } }
function uiRender(){ uiAman(uiIsi); if(UI_BARU && uiSiap) uiCariQh().catch(e=>console.error('[WD Manager] status qrishoki', e)); }
function uiIsi(){
  const Q=q=>root.querySelector(q), box=Q('.ui-st');
  box.classList.toggle('off', !scriptActive);
  const nyala=[cfg.autoConfirm?'auto confirm':'', cfg.autoReject?'auto reject':''].filter(Boolean);
  box.querySelector('.t').textContent = scriptActive ? 'JALAN' : /sesi/i.test(uiPesan) ? 'SESI HABIS' : 'BERHENTI';
  box.querySelector('.x').textContent = !scriptActive ? (uiPesan || 'WD tidak diproses otomatis sampai kamu jalankan lagi.')
    : cfg.refundOn && bridgeErr ? 'Refund gagal dicek, confirm ditahan dulu.'
    : nyala.length ? (nyala.join(' dan ')+' aktif. Scan tiap '+cfg.interval+' detik.').replace(/^a/,'A') : 'Auto confirm dan auto reject lagi dimatikan.';
  box.querySelector('.btn').textContent = scriptActive ? 'Berhentikan' : 'Jalankan';
  const t=STAT[tglKey()]||{c:0,r:0}, n=box.querySelectorAll('.n b');
  n[0].textContent=t.c; n[1].textContent=t.r; n[2].textContent=lastScan?jam(lastScan):'-';
  Q('.ui-p .j').textContent=ROWS.length+' transaksi, Rp '+(formatRibuan(ROWS.reduce((a,r)=>a+(r.nominal||0),0))||'0');
  const np=ROWS.filter(r=>PILIH.has(r.key)).length;
  $('#w-sel-c').textContent='Confirm terpilih ('+np+')'; $('#w-sel-r').textContent='Reject terpilih ('+np+')';
  Q('.brand span').textContent=(cwdWeb()||location.host)+' · v'+VERSI;

  const besar=ROWS.filter(r=>(r.nominal||0)>=BATAS_BIRU); 
  Q('[data-ui="semua"]').disabled=!besar.length;
  const isi=besar.length ? besar.map(uiKartu).join('') : '<div class="pnl empty">Tidak ada WD 2 juta ke atas</div>';
  if(isi!==uiWlIsi){ uiWlIsi=isi; Q('.ui-wl').innerHTML=isi; }
}
var uiWlIsi='', uiBuka=new Set();   // uiBuka = member yang rincian per harinya lagi dibuka
function uiKartu(r){
  const pid=playerIdDari(r.key), d=WL.get(pid), rb=x=>formatRibuan(Math.round(x||0))||'0', tanda=x=>`<span class="${x<0?'min':'plus'}">${fmtWL(x)}</span>`;
  const bar=(a,b,to,wl,k)=>`<tr${k?' class="sub"':''}><td>${a}</td><td>${b}</td><td class="r">${to}</td><td class="r">${wl}</td></tr>`;
  let isi='';
  if(!d || d.st==='load') isi='<div class="hint">Lagi dicek…</div>';
  else if(d.st==='err') isi=`<div class="hint min">Gagal dicek: ${esc(d.pesan||'')}</div>`;
  else {
    const T=d.toTipe||{};
    isi='<div style="overflow-x:auto"><table><thead><tr><th>Jenis</th><th>Provider</th><th class="r">Turnover</th><th class="r">Win/Lose</th></tr></thead><tbody>'
      + (Object.entries(d.tipe||{}).map(([k,v])=>{
          const p=provJenis(pid,d,k), j=`<b>${esc(k)}</b>`, kr=p.kira?'≈ ':'';
          if(p.rinci && p.rinci.length===1) return bar(j, esc(p.rinci[0].nama), rb(T[k]), tanda(v));
          if(p.rinci) return bar(j, 'Semua', rb(T[k]), tanda(v))+p.rinci.map(x=>bar('', esc(x.nama), kr+rb(x.to), kr+tanda(x.wl), 1)).join('');
          return bar(j, p.names.length ? esc(p.names.slice(0,12).join(', '))+(p.names.length>12?', +'+(p.names.length-12)+' lagi':'') : p.muat ? 'Lagi dicek…' : '-', rb(T[k]), tanda(v));
        }).join('') || '<tr><td colspan="4" class="empty">Belum ada taruhan</td></tr>')
      + `</tbody><tfoot>${bar('Total','',rb(d.to),tanda(d.total||0))}</tfoot></table></div>`;
    const sp=d.sport;
    if(sp) isi+=`<div class="hint">${sp.err?'Detail sport gagal dimuat':'Sport: '+(sp.tiket??sp.list.length)+' tiket, '+esc(Object.entries(sp.status).map(([k,n])=>n+' '+k.toLowerCase()).join(', ')||'-')}</div>`;
    if((d.harian||[]).length) isi+=`<details class="ui-d" data-pid="${esc(pid)}"${uiBuka.has(pid)?' open':''}><summary>Per hari dan tiket</summary><table><thead><tr><th>Tanggal</th><th>Jenis</th><th class="r">Turnover</th><th class="r">Win/Lose</th></tr></thead><tbody>`
      + d.harian.map(h=>{ let u=''; try{ const x=new URL(h.url, location.origin+'/'); if(h.url && x.origin===location.origin) u=x.href; }catch(e){}
          return bar(esc(h.tgl), esc(h.tipe), u?`<a class="ulink" href="${esc(u)}" target="_blank" rel="noopener" title="Buka daftar tiket di BO">${rb(h.to)}</a>`:rb(h.to), tanda(h.wl)); }).join('')+'</tbody></table></details>';
  }
  return `<div class="pnl"><div class="hd"><b>${esc(r.user||'-')}</b><span>WD ${formatRibuan(r.nominal||0)}</span><button type="button" class="btn ghost" data-ui="cwd" data-key="${esc(r.key)}">Salin</button></div>${isi}</div>`;
}
function uiBank(){
  const el=root.querySelector('.ui-bank'); if(!el) return;
  el.innerHTML=ALL_OPTS.map(o=>`<div class="ui-b"><span>${esc(o.k)}</span><div class="ui-sg" role="group" aria-label="${esc(o.k)}">`
    + [['confirm','Confirm','c'],['reject','Reject','j'],['biarin','Biarin','p']].map(([m,x,c])=>`<button type="button" class="${c}${cfg.mode[o.k]===m?' on':''}" aria-pressed="${cfg.mode[o.k]===m}" data-bank="${esc(o.k)}" data-ke="${m}">${x}</button>`).join('')+'</div></div>').join('');
}
function uiGantiBank(k, ke){
  if(cfg.mode[k]===ke) return;
  cfg.mode[k]=ke; saveCfg(); renderGw(); renderPending();
  log('info', ke==='reject' ? `Gateway ${k} diblokir → Auto Reject (double confirm tetap cek refund)` : ke==='biarin' ? `Gateway ${k} di-BIARIN → dibiarkan pending (nggak di-confirm / di-reject, refund tetap di-reject)` : `Gateway ${k} normal → Auto Confirm`);
}
function uiRiwayat(){
  const c=x=>x.tipe==='rej'||/^Reject/.test(x.teks)?2:/^Confirm/.test(x.teks)&&x.tipe==='ok'?1:x.tipe==='err'?3:0, q=uiCari.toLowerCase();
  const L=LOGS.filter(x=>(!uiFilter||c(x)===uiFilter) && (!q||(x.teks+' '+(x.sub||'')).toLowerCase().includes(q)));
  $('#w-log-full').innerHTML = L.length ? '<table><thead><tr><th style="width:110px">Jam</th><th>Kejadian</th><th>Keterangan</th></tr></thead><tbody>'+L.map(x=>`<tr><td title="${esc(tglKey(new Date(x.t)))}">${jam(new Date(x.t))}</td><td><span class="${['','plus','min','kun'][c(x)]}">${esc(x.teks)}</span></td><td>${esc(x.sub||'')}</td></tr>`).join('')+'</tbody></table>' : '<div class="empty">Tidak ada riwayat yang cocok.</div>';
  root.querySelectorAll('[data-rf]').forEach(b=>b.classList.toggle('on', +b.dataset.rf===uiFilter));
}
function uiStatistik(){
  const el=root.querySelector('.ui-sta'); if(!el) return;
  const H=[...Array(7)].map((_,i)=>{ const d=new Date(); d.setDate(d.getDate()-6+i); const s=STAT[tglKey(d)]||{c:0,r:0}; return {l:d.getDate()+' '+SL_BLN[d.getMonth()], c:s.c, r:s.r}; });
  const C=H.reduce((a,x)=>a+x.c,0), R=H.reduce((a,x)=>a+x.r,0), n=x=>formatRibuan(x)||'0';
  const bar=(k,w,j)=>{ const m=Math.max(1,...H.map(x=>x[k])); return `<div class="pnl"><h2>${j} per hari</h2><div class="ui-bar" role="img" aria-label="${j} per hari: ${H.map(x=>x.l+' '+x[k]).join(', ')}" style="margin-top:14px">`+H.map(x=>`<div title="${x.l}: ${x[k]} ${j}">${x[k]}<i style="height:${Math.round(x[k]/m*170)}px;background:${w}"></i></div>`).join('')+`</div><div class="ui-tg" aria-hidden="true">${H.map(x=>`<span>${x.l}</span>`).join('')}</div></div>`; };
  el.innerHTML=`<div class="pnl"><div class="sb-wrap" style="display:grid">`+[['Total 7 hari',n(C+R)],['Confirm',n(C)],['Reject',n(R)],['Persentase reject',(C+R?(R/(C+R)*100).toFixed(1).replace('.',','):'0')+'%']].map(([a,b])=>`<div class="st-c"><h4>${a}</h4><div class="ln"><b>${b}</b></div></div>`).join('')+`</div></div><div class="ui-2">${bar('c','#1fa874','Confirm')}${bar('r','#e05656','Reject')}</div>`;
}
// Settlement per sesi: tabel, bukan kartu. Tombol Excel tetap lewat data-stdl yang sama.
function uiSesi(){
  const r=stHasil, g=$('#st-grid'), f=x=>x?[x.n, x.k, x.b, x.k-x.b].map(v=>sbFmt(v)):['-','-','-','-'];
  const xl=(x,s)=>x && x.n ? `<button type="button" class="btn sm ghost" data-stdl="${s}">Excel</button>` : '';
  const bar=(a,b,x,s)=>`<tr><td><b>${a}</b></td><td>${b}</td>${f(x).map(v=>`<td class="r">${v}</td>`).join('')}<td class="r">${xl(x,s)}</td></tr>`;
  g.innerHTML='<table><thead><tr><th>Sesi</th><th>Jam bayar</th><th class="r">Transaksi</th><th class="r">Kotor</th><th class="r">Bersih</th><th class="r">Fee</th><th></th></tr></thead><tbody>'
    + ST_SESI.map(([s,,,j])=>bar('Sesi '+s.slice(1), esc(j)+(r && r.sesi[s].ket?`<div class="hint" style="margin:0">${esc(r.sesi[s].ket)}</div>`:''), r && r.sesi[s], s)).join('')+'</tbody><tfoot>'+bar('Total','',r && r.tot,'all')+'</tfoot></table>';
}

// ---------- pasang ----------
// Emoji / simbol di depan tulisan tombol & judul dibuang, juga yang digambar ulang belakangan
const UI_EMO=/^(?:[\p{Extended_Pictographic}\uFE0F\u200D⧉⬇⬆⟳↗✓✕◷⚖▶↻🔍]\s*)+(?=\S)/u;
function uiBersih(el){
  const w=document.createTreeWalker(el, NodeFilter.SHOW_TEXT); let n;
  while((n=w.nextNode())){ const p=n.parentElement; if(!p || !p.closest('button,h3,h4,summary,.am-pgrp-h,.am-bal,.am-lab,.am-cap,.bd')) continue; const t=n.nodeValue.trimStart(), b=t.replace(UI_EMO,''); if(b!==t) n.nodeValue=b; }
}
var uiObs=null;
function uiPasang(){
  const V=v=>root.querySelector(`.view[data-view="${v}"]`), el=h=>{ const d=document.createElement('div'); d.innerHTML=h.trim(); return d.firstElementChild; };
  root.classList.add('v4');
  if(!document.getElementById('wdm-font')){ const l=document.createElement('link'); l.id='wdm-font'; l.rel='stylesheet'; l.href='https://fonts.googleapis.com/css2?family=Orbitron:wght@700;800&family=Rajdhani:wght@500;600;700&display=swap'; document.head.appendChild(l); }

  // ----- menu kiri
  const side=root.querySelector('.side'), foot=side.querySelector('.foot'), svg=p=>`<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${p}</svg>`;
  const I={dashboard:'<path d="M4 11l8-7 8 7v9h-5v-6H9v6H4z"/>', wdmanual:'<path d="M4 7h16v10H4z"/><circle cx="12" cy="12" r="2.5"/>', cek:'<circle cx="11" cy="11" r="6.5"/><path d="M16 16l4 4M8.500 11l1.800 1.800 3.500-3.500"/>',
    account:'<circle cx="12" cy="8" r="3.5"/><path d="M5 20c.8-4 3.500-6 7-6s6.200 2 7 6"/>', settle:'<path d="M6 3h12v18l-3-2-3 2-3-2-3 2zM9 8h6M9 12h6"/>', selisih:'<path d="M12 4v16M7 20h10M5 7h14M5 7l-2.500 6h5zM19 7l-2.500 6h5z"/>',
    log:'<circle cx="12" cy="12" r="8"/><path d="M12 7.500V12l3 2"/>', stats:'<path d="M5 20V11M12 20V4M19 20v-6"/>', settings:'<circle cx="12" cy="12" r="3"/><path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.600 5.600l2.100 2.100M16.300 16.300l2.100 2.100M18.400 5.600l-2.100 2.100M7.700 16.300l-2.100 2.100"/>',
    help:'<circle cx="12" cy="12" r="8"/><path d="M9.800 9.500a2.300 2.300 0 1 1 3.200 2.200c-.7.300-1 .8-1 1.600M12 16.300v.1"/>'};
  side.querySelector('.brand').innerHTML='<b>WD MANAGER</b><span></span>';
  const cek=el('<div class="nav" data-v="cek"></div>'); cek.addEventListener('click',()=>bukaView('cek'));
  const nav={cek}; side.querySelectorAll('.nav').forEach(n=>{ nav[n.dataset.v]=n; });
  [['Transaksi',['dashboard','wdmanual','cek']],['Member',['account']],['Laporan',['settle','selisih','log','stats']],['Lainnya',['settings','help']]].forEach(([g,L])=>{
    side.insertBefore(el(`<div class="ui-g">${g}</div>`), foot);
    L.forEach(v=>{ const n=nav[v], c=v==='dashboard'?$('#w-nav-cnt'):n.querySelector('.cnt'); n.textContent=''; n.insertAdjacentHTML('afterbegin', svg(I[v])+`<span>${esc(UI_JUDUL[v])}</span>`); if(c) n.appendChild(c);
      n.tabIndex=0; n.setAttribute('role','button'); n.addEventListener('keydown',e=>{ if(e.key==='Enter'||e.key===' '){ e.preventDefault(); n.click(); } }); side.insertBefore(n, foot); });
  });
  ['pending','reasons','adjust'].forEach(v=>nav[v].classList.add('ui-x'));   // digabung / disembunyiin (Adjust masih ada di tampilan lama)
  const kaki=el('<div class="ui-f"></div>'), lama=el('<button type="button" class="pill" title="Balik ke tampilan lama (halaman dimuat ulang)">Tampilan lama</button>'), tutup=el('<button type="button" class="pill" title="Dashboard disembunyikan, script tetap jalan">Sembunyikan</button>');
  lama.addEventListener('click', ()=>uiGanti('lama')); tutup.addEventListener('click', ()=>$('#w-min').click());
  kaki.append($('#w-reinst'), $('#w-upd'), lama, tutup); side.appendChild(kaki);
  $('#w-next').parentElement.classList.add('ui-sembunyi'); $('#w-min').classList.add('ui-sembunyi'); $('#w-close').classList.add('ui-sembunyi');

  // ----- Beranda
  const D=V('dashboard'), S=V('settings'), log=$('#w-log').closest('.pnl'), P=$('#w-pend-pnl'), refund=$('#w-refund-pnl');
  const st=el('<div class="ui-st off" aria-live="polite"><div class="k"><span class="d"></span><div><div class="t ui-o"></div><div class="x"></div></div></div><div class="n"><small>Confirm hari ini</small><b></b></div><div class="n"><small>Reject hari ini</small><b></b></div><div class="n"><small>Scan terakhir</small><b></b></div><button type="button" class="btn"></button></div>');
  st.querySelector('.btn').addEventListener('click', ()=>$('#w-run').click());
  const bar=el('<div class="ui-p"><h2>WD pending</h2><span class="j"></span></div>'), al=$('#w-mremark'), sc=$('#w-sel-c'), sr=$('#w-sel-r'), rf=$('#w-ref');
  al.setAttribute('aria-label','Alasan reject'); sc.className='btn ghost'; sr.className='btn red'; rf.setAttribute('aria-label','Refresh tabel');
  bar.append(rf, al, sc, sr);
  [P.querySelector('.ph'), P.querySelector('.legend'), P.querySelector('.selbar'), P.querySelector(':scope>.hint')].forEach(x=>x.classList.add('ui-sembunyi'));
  P.prepend(bar);
  const tr=P.querySelector('thead tr'), th0=tr.firstElementChild; tr.textContent=''; tr.appendChild(th0);
  tr.insertAdjacentHTML('beforeend','<th>Jam</th><th>Member</th><th>Rekening / metode</th><th class="r" style="padding-right:22px">Nominal</th><th>Status</th><th style="width:220px">Aksi</th>');
  P.querySelector('table').style.minWidth='880px';
  log.querySelector('.ph').innerHTML='<h3>Aktivitas terakhir</h3>'; $('#w-log').after(el('<a class="ulink" href="#" style="display:inline-flex;align-items:center;min-height:40px;text-decoration:underline">Lihat semua riwayat</a>'));
  log.querySelector('a.ulink').addEventListener('click', e=>{ e.preventDefault(); bukaView('log'); });
  const cards=D.querySelector('.cards'), atur=D.querySelector('.grid2');
  D.prepend(st, P, log);

  // ----- Cek WD
  const C=el('<section class="view" data-view="cek"><div class="ui-p" style="margin:0!important"><div style="margin-right:auto"><h2>WD 2 juta ke atas</h2><span class="j">Taruhan kemarin sampai hari ini</span></div><button type="button" class="btn ghost" data-ui="semua">Salin semua</button><button type="button" class="btn" data-ui="ulang">Cek ulang</button></div><div class="ui-wl"></div><div class="ui-2"></div></section>');
  D.after(C);
  const [pWb,pRisk,pCwd]=['#w-wb-body','#w-risk-body','#w-cwd-body'].map(x=>$(x).closest('.pnl'));
  [pRisk,pWb].forEach(p=>{ p.style.margin='0'; C.querySelector('.ui-2').appendChild(p); p.querySelectorAll('th[style]').forEach(t=>{ t.style.width='130px'; }); });
  pCwd.classList.add('ui-sembunyi'); C.appendChild(pCwd);
  pRisk.querySelector('h3').firstChild.nodeValue='Risky level sport '; pWb.querySelector('h3').firstChild.nodeValue='INVALID WB100% ';
  C.addEventListener('toggle', e=>{ const x=e.target, p=x.dataset && x.dataset.pid; if(p){ if(x.open) uiBuka.add(p); else uiBuka.delete(p); } }, true);
  C.addEventListener('click', e=>{ const b=e.target.closest('[data-ui]'); if(!b || b.disabled) return; const a=b.dataset.ui;
    if(a==='cwd') uiSalinStatus('cwd', b.dataset.key);
    if(a==='semua') $('#w-cwd-all').click();
    if(a==='ulang'){ ROWS.forEach(r=>WL.delete(playerIdDari(r.key))); PROV.clear(); PROV_CTX.clear(); renderPending(); cekWL(); } });

  // ----- Pengaturan
  const baris=(sw,n,d)=>{ const x=el(`<div class="ui-r"><div><b>${n}</b><small>${d}</small></div></div>`); x.appendChild($(sw).closest('.sw')); return x; };
  const asli=[...S.children], kiri=el('<div></div>'), kanan=el('<div></div>'), set=el('<div class="ui-set"></div>'); set.append(kiri,kanan); S.prepend(set);   // dipasang dulu: $() cuma nyari di dalam dashboard
  kiri.appendChild(el('<div class="pnl"><h2>Bank dan e-wallet</h2><div class="hint" style="margin:4px 0 10px">Pilih satu aksi untuk tiap metode. <span class="ui-src"></span></div><div class="ui-bank"></div></div>'));
  kiri.querySelector('.ui-src').appendChild($('#w-gw-src'));
  kiri.querySelector('.ui-bank').addEventListener('click', e=>{ const b=e.target.closest('[data-bank]'); if(b) uiGantiBank(b.dataset.bank, b.dataset.ke); });
  const pb=el('<div class="pnl"><h2>Batas confirm otomatis</h2><div class="ui-m"><div><span class="ui-l">Paling kecil</span></div><div><span class="ui-l">Paling besar</span></div></div><span class="ui-l">Cara confirm</span></div>'); kanan.appendChild(pb);
  pb.querySelectorAll('.ui-m>div')[0].appendChild($('#w-min-in').closest('.inp')); pb.querySelectorAll('.ui-m>div')[1].appendChild($('#w-max-in').closest('.inp'));
  $('#w-min-in').setAttribute('aria-label','Batas paling kecil'); $('#w-max-in').setAttribute('aria-label','Batas paling besar');
  pb.append($('#w-cmode'), el('<div class="hint">Di luar batas ini, WD tetap pending sampai kamu cek.</div>'), $('#w-save-c'), $('#w-msg-c')); $('#w-save-c').textContent='Simpan batas';
  const pa=el('<div class="pnl"><h2 style="margin-bottom:8px">Aturan otomatis</h2></div>');
  pa.append(baris('#w-tg-c','Auto confirm','WD yang lolos aturan langsung di-confirm.'), baris('#w-tg-r','Auto reject','WD dari bank yang dipilih Reject langsung di-reject.'),
    baris('#w-newm','Proses member baru','WD pertama ikut diproses otomatis.'), baris('#w-wbon','Cek INVALID WB100%','WD yang melanggar ditahan.'),
    baris('#w-rf-on','Cek refund','Cocokkan WD dengan daftar refund qrishoki.'), baris('#w-rf-auto','Reject refund','WD yang refund di qrishoki di-reject.'),
    baris('#w-qg-on','Reject gagal PG','WD yang tidak masuk qrishoki di-reject.'), baris('#w-sus-auto','Auto suspend','Rejected di BO tapi masih pending di qrishoki: akun dikunci.'));
  const pr=el('<div class="pnl"><h2>Alasan reject</h2></div>'); kanan.append(pa, pr);
  [['Bank yang di-reject','#w-remark'],['Refund','#w-rfremark'],['Gagal PG','#w-qg-rm']].forEach(([n,q])=>{ pr.append(el(`<span class="ui-l">${n}</span>`), $(q)); $(q).setAttribute('aria-label','Alasan reject '+n); });
  $('#w-rf-now').textContent=''; $('#w-rf-now').append('Reject ', el('<span id="w-rf-n">0</span>'), ' refund sekarang');
  const pq=el('<div class="pnl"><h2>Refund dan login qrishoki</h2></div>'); kiri.appendChild(pq); pq.append($('#w-rf-info'), el('<span class="ui-l">Sumber refund</span>'), $('#w-rf-src'), $('#w-qs-pakai').parentElement, $('#w-rf-now'));
  $('#w-rf-info').className='hint'; $('#w-rf-now').className='btn red'; $('#w-qs-pakai').parentElement.style.marginTop='12px';
  const lain=el('<details class="pnl ui-d"><summary>Pengaturan lain</summary></details>'); asli.concat([...V('reasons').children]).forEach(x=>{ x.style.cssText='border:0;padding:0;margin-top:12px'; lain.appendChild(x); });
  const gudang=el('<div class="ui-sembunyi"></div>'); gudang.append(cards, atur, refund);   // kartu lama: elemennya masih dipakai kode lain
  S.append(lain, gudang);

  // ----- Akun
  const A=V('account'), ap=A.querySelector('.pnl'), det=$('#am-detail'), cari=el('<div class="pnl"><div class="ui-cr"></div></div>');
  cari.firstChild.append(...ap.querySelectorAll('.am-search:not(.ck)')); cari.appendChild($('#am-st')); cari.querySelectorAll('.btn').forEach(b=>{ b.textContent='Cari'; });
  $('#am-empty').classList.add('ui-sembunyi');
  const ki=el('<div class="ui-kiri"><div class="pnl"></div><div class="pnl"></div></div>'), [k1,k2]=ki.children;
  k1.append(det.querySelector('.am-head'), $('#cs-bar'), $('#cs-nama-box'), $('#cs-set-box')); k2.append(det.querySelector('.am-cap'), det.querySelector('.am-box'));
  det.prepend(ki); const ckP=$('#ck-p'); ckP.className='pnl'; ckP.style.margin='';
  A.prepend(cari, ckP, det);

  // ----- Settlement
  const T=V('settle').children, login=T[0], jalan=T[1], mut=T[2], sesi=T[3];
  [[jalan,'Settlement berjalan','Hari ini, 00:00 sampai sekarang'],[mut,'Balance mutation','Tipe Settlement, hari ini'],[sesi,'Deposit per sesi','Dihitung dari jam member selesai bayar']].forEach(([p,a,b])=>{ p.querySelector('h3').textContent=a; p.querySelector('.ph small').textContent=b; });
  sesi.querySelector('.ph').append($('#st-copy')); sesi.querySelector('.st-bar').classList.add('ui-sembunyi'); $('#st-copy').title='Kotor & bersih S1, S2, S3, total. Tempel mulai di kolom Kotor S1.';
  $('#st-grid').style.cssText='display:block;overflow-x:auto';
  const dl=el('<details class="pnl ui-d"><summary>Login qrishoki Settlement</summary></details>'); login.style.cssText='border:0;padding:0'; dl.appendChild(login); V('settle').append(jalan, sesi, mut, dl);

  // ----- Selisih: keterangan panjang dilipat
  const L=V('selisih'); [['dep','Deposit'],['wd','Withdraw'],['cl','Coin Log'],['bv','Buku vs BO'],['tx','Download transaksi']].forEach(([k,n])=>{ L.querySelector(`[data-sl="${k}"]`).textContent=n; });
  L.querySelectorAll('.ph small').forEach(s=>{ if(s.textContent.length<90) return; const d=el('<details class="ui-d"><summary>Cara hitung</summary></details>'); s.before(d); d.appendChild(s); });

  // ----- Riwayat & Statistik
  const R=V('log').querySelector('.pnl'), rh=R.querySelector('.ph'); rh.querySelector('h3').remove();
  const fl=el('<div class="ui-sg" role="group" aria-label="Saring riwayat">'+['Semua','Confirm','Reject','Bermasalah'].map((x,i)=>`<button type="button" data-rf="${i}">${x}</button>`).join('')+'</div>'), q=el('<input class="txt" type="search" placeholder="Cari member" aria-label="Cari member" style="width:240px">');
  fl.addEventListener('click', e=>{ const b=e.target.closest('[data-rf]'); if(b){ uiFilter=+b.dataset.rf; uiAman(uiRiwayat); } }); q.addEventListener('input', ()=>{ uiCari=q.value.trim(); uiAman(uiRiwayat); });
  rh.prepend(fl); $('#w-clr2').before(q); $('#w-clr2').textContent='Bersihkan riwayat';
  V('stats').prepend(el('<div class="ui-sta" style="display:flex;flex-direction:column;gap:18px"></div>')); V('stats').querySelector('.ph h3').textContent='Rincian harian, 31 hari terakhir';

  uiBersih(root); uiObs=new MutationObserver(()=>{ uiObs.disconnect(); try{ uiBersih(root); }finally{ if(!appStop) uiObs.observe(root,{childList:true,subtree:true,characterData:true}); } });
  uiObs.observe(root,{childList:true,subtree:true,characterData:true});
  uiSiap=true;
  bukaView('dashboard'); renderGw(); renderPending(); renderRun(); renderLog(); renderStat(); stRender(); renderRefund();
}
function uiGanti(ke){
  if(isRunning || manualJalan){ toast('Lagi memproses, tunggu sebentar'); return; }
  if(scriptActive && !PW.confirm('Ganti tampilan? Halaman dimuat ulang dan script BERHENTI. Klik Jalankan lagi sesudahnya.')) return;
  try{ localStorage.setItem(KEY_UI, ke); }catch(e){ toast('Pilihan tampilan nggak bisa disimpan'); return; }
  location.reload();
}
if(UI_BARU){
  try{ uiPasang(); }catch(e){ console.error('[WD Manager] tampilan baru gagal dipasang', e); toast('Tampilan baru gagal dipasang. Klik Tampilan lama.'); }
} else {
  const b=document.createElement('button'); b.type='button'; b.className='pill'; b.textContent='Tampilan baru';
  b.addEventListener('click', ()=>uiGanti('baru')); root.querySelector('.top').insertBefore(b, $('#w-min'));
}

// Copot instance ini sampai bersih (dipanggil UPDATER sebelum pasang versi baru)
env.stop = ()=>{
  if(appStop) return;
  appStop = true;
  try{ if(uiObs) uiObs.disconnect(); }catch(e){}
  env.terbuka = !root.classList.contains('hide');   // v2.54.0: versi baru (update tanpa refresh) buka dashboard kalau tadi kebuka
  runId++; scriptActive=false; isRunning=false;
  clearTimeout(timer); clearInterval(tickNext); clearTimeout(toastT); clearTimeout(rtT); rtObs.disconnect(); clearInterval(qhLoop); clearInterval(stLoop); clearInterval(sbLoop); clearInterval(boLoop); clearInterval(susLoop); clearInterval(bulkLoop); clearInterval(adjLoop);
  try{ if(feedLst!=null && typeof GM_removeValueChangeListener==='function') GM_removeValueChangeListener(feedLst); }catch(e){}
  try{ if(am.frame) am.frame.remove(); }catch(e){}
  try{ csBuang(); }catch(e){}
  try{ adjBuang('dep'); adjBuang('wd'); }catch(e){}
  [root, fab, toastEl, css].forEach(el=>{ try{ el.remove(); }catch(e){} });
};
} // ===== akhir APP =====

// file ini dipanggil UPDATER cuma buat ngambil APP versi barunya (bagian di bawah nggak jalan)
if (typeof __HOT__ === 'object' && __HOT__) { __HOT__.APP = APP; __HOT__.VERSION = VERSION_TERPASANG; return; }

// #####################################################################
// UPDATER: cek GitHub -> download versi baru -> copot versi lama -> pasang versi baru. Tanpa refresh.
// Versi yang udah dipasang lewat tombol disimpan (GM_setValue), jadi pas halaman dibuka lagi langsung pakai itu.
// #####################################################################
const K_UPD = 'wdm_upd_cache';
const lg = (...a) => console.log('%c[WD Manager Update]', 'color:#7c3aed;font-weight:bold', ...a);
const cmpVer = (a, b) => {
  const x = String(a).split('.').map(n => parseInt(n, 10) || 0), y = String(b).split('.').map(n => parseInt(n, 10) || 0);
  for (let i = 0; i < Math.max(x.length, y.length); i++) { const d = (x[i] || 0) - (y[i] || 0); if (d) return d > 0 ? 1 : -1; }
  return 0;
};
// baca file versi baru TANPA menjalankan isinya, ambil APP-nya aja
function unpack(code){
  if (!/==UserScript==/.test(code)) throw new Error('file bukan userscript (link salah?)');
  const ver = (code.match(/@version\s+(\S+)/) || [])[1];
  if (!ver) throw new Error('@version nggak ketemu');
  if (!/__HOT__/.test(code)) throw new Error('versi di GitHub belum support update tanpa refresh');
  const h = {};
  const lst = typeof GM_addValueChangeListener === 'function' ? GM_addValueChangeListener : undefined;
  const unl = typeof GM_removeValueChangeListener === 'function' ? GM_removeValueChangeListener : undefined;
  new Function('GM_getValue', 'GM_setValue', 'unsafeWindow', 'GM_xmlhttpRequest', 'GM_info', 'GM_addValueChangeListener', 'GM_removeValueChangeListener', '__HOT__',
    code + '\n//# sourceURL=wd-auto-manager-v' + ver + '.user.js')(
    GM_getValue, GM_setValue, PW, GM_xmlhttpRequest, { script: { version: ver } }, lst, unl, h);
  if (typeof h.APP !== 'function') throw new Error('format file beda');
  return h;
}
// v2.23.1: raw.githubusercontent.com di-cache sampai 5 menit -> versi baru telat kebaca.
// Ambil lewat GitHub API dulu (cache ~1 menit), kalau gagal (mis. limit 60x/jam per IP) baru raw.
const API_URL = 'https://api.github.com/repos/stevenkwok07/cs-helper/contents/wd-auto-manager.user.js?ref=main';
// v2.92.1: GitHub API sering 403 (limit 60x/jam per IP, sekantor 1 IP) -> API dilewati 30 menit, langsung raw.
//   Plus pengaman: request yang nggak pernah selesai (GM_xmlhttpRequest nyangkut) dianggap gagal setelah 25 detik,
//   biar tombol Update nggak nyangkut di "Cek…".
const K_API_BLOK = 'wdm_gh_api_blok';
function gmGet(url, headers){
  let req = null;
  const p = new Promise((res, rej) => { req = GM_xmlhttpRequest({
    method: 'GET', url, headers: headers || {}, nocache: true, timeout: 20000, anonymous: true,
    onload: r => (r.status === 200 ? res(r.responseText) : rej(new Error('GitHub HTTP ' + r.status))),
    onerror: () => rej(new Error('jaringan error')),
    ontimeout: () => rej(new Error('timeout'))
  }); });
  const jaga = new Promise((_, rej) => setTimeout(() => { try { req && req.abort && req.abort(); } catch (e) {} rej(new Error('timeout (nyangkut)')); }, 25000));
  return Promise.race([p, jaga]);
}
// v2.92.2: ambil pakai fetch() biasa dulu (GitHub ngizinin CORS). Di sebagian Chrome, GM_xmlhttpRequest ke GitHub
//   nyangkut / ditahan Tampermonkey -> tombol Update kejebak di "Cek…". GM cuma jadi cadangan.
async function ambilTeks(url, headers){
  const ctl = new AbortController(), to = setTimeout(() => ctl.abort(), 20000);
  try{
    const r = await fetch(url, { headers: headers || {}, cache: 'no-store', credentials: 'omit', signal: ctl.signal });
    if (r.status !== 200) throw new Error('GitHub HTTP ' + r.status);
    return await r.text();
  }catch(e){
    if (/GitHub HTTP/.test(e.message)) throw e;
    lg('fetch GitHub gagal (' + e.message + '), coba GM_xmlhttpRequest');
    return gmGet(url, headers);
  }finally{ clearTimeout(to); }
}
async function fetchCode(){
  let blok = 0; try { blok = +localStorage.getItem(K_API_BLOK) || 0; } catch (e) {}
  if (Date.now() - blok > 30 * 60000){
    try{ return await ambilTeks(API_URL + '&t=' + Date.now(), { 'Accept': 'application/vnd.github.raw' }); }
    catch(e){
      lg('GitHub API gagal (' + e.message + '), pakai raw');
      if (/HTTP 40[39]|HTTP 429/.test(e.message)) { try { localStorage.setItem(K_API_BLOK, String(Date.now())); } catch (x) {} }
    }
  }
  return ambilTeks(UPDATE_URL + '?t=' + Date.now());
}
const env = { version: VERSION_TERPASANG, stop: null, autoStart: false };
const U = { st: 'idle', ver: '', msg: '', h: null, code: '' };
const refresh = () => { try { if (env.refreshUpd) env.refreshUpd(); } catch (e) {} };
const toastU = t => { try { if (env.toast) env.toast(t); } catch (e) {} };
env.upd = () => ({ st: U.st, ver: U.ver, msg: U.msg });

async function check(){
  if (U.st === 'checking' || U.st === 'applying') return;
  U.st = 'checking'; refresh();
  try{
    const code = await fetchCode();
    const h = unpack(code);
    if (cmpVer(h.VERSION, env.version) > 0) Object.assign(U, { st: 'avail', ver: h.VERSION, h, code });
    else U.st = 'latest';
  }catch(e){
    Object.assign(U, { st: 'error', msg: e.message });
    lg('Gagal cek update:', e.message);
  }
  refresh();
}
function run(fn){
  env.stop = null; env.refreshUpd = null; env.toast = null; env.sibuk = null;
  try { fn(env); return true; }
  catch(e){
    console.error('[WD Manager Update] script gagal jalan:', e);
    if (env.stop) env.stop();   // copot sisa yang udah sempat kepasang
    return false;
  }
}
async function apply(){
  if (U.st !== 'avail') return;
  // tunggu proses (confirm / reject / adjust / account) selesai dulu, maks 60 detik
  if (env.sibuk && env.sibuk()){
    toastU('Nunggu proses selesai dulu, habis itu update…');
    const t0 = Date.now();
    while (env.sibuk && env.sibuk() && Date.now() - t0 < 60000) await new Promise(r => setTimeout(r, 500));
    if (env.sibuk && env.sibuk()){ toastU('Masih sibuk, update dibatalin. Coba klik lagi nanti.'); return; }
  }
  U.st = 'applying'; refresh();
  const oldFn = curFn, oldVer = env.version;
  const tadiRunning = !!(env.lagiRunning && env.lagiRunning());
  if (env.stop) env.stop();                       // 1) copot versi lama sampai bersih
  env.version = U.ver; env.autoStart = tadiRunning;
  if (run(U.h.APP)){                              // 2) pasang versi baru
    curFn = U.h.APP;
    try { GM_setValue(K_UPD, { ver: U.ver, code: U.code }); } catch (e) {}
    lg(`Update ke v${U.ver} tanpa refresh`);
    U.st = 'latest';
    if (env.log) env.log('info', `Update v${oldVer} → v${U.ver} (tanpa refresh)`, tadiRunning ? 'auto Start lagi' : '');
    toastU(`✅ WD Manager ke-update ke v${U.ver} (tanpa refresh)`);
  } else {                                        // versi baru error -> balik ke versi lama
    env.version = oldVer; env.autoStart = tadiRunning;
    run(oldFn);
    Object.assign(U, { st: 'error', msg: 'versi baru error, balik ke versi lama' });
    toastU(`⚠️ v${U.ver} error, tetap pakai v${oldVer}. Cek Console (F12).`);
  }
  refresh();
}
env.updClick = async () => {
  if (U.st !== 'avail') await check();
  if (U.st === 'avail') await apply();
  else if (U.st === 'latest') toastU(`✅ Udah versi terbaru (v${env.version})`);
  else if (U.st === 'error') toastU(`⚠️ Gagal cek update: ${U.msg}`);
};

// ---------- mulai ----------
let curFn = APP;
function boot(){
  // kalau sebelumnya udah update lewat tombol & versinya lebih baru dari yang terpasang -> pakai itu
  let cache = null; try { cache = GM_getValue(K_UPD, null); } catch (e) {}
  if (cache && cache.code && cmpVer(cache.ver, VERSION_TERPASANG) > 0){
    try { curFn = unpack(cache.code).APP; env.version = cache.ver; }
    catch(e){ lg('Versi simpanan rusak, pakai versi terpasang', e); curFn = APP; env.version = VERSION_TERPASANG; }
  } else if (cache && cmpVer(cache.ver, VERSION_TERPASANG) < 0) { try { GM_setValue(K_UPD, null); } catch (e) {} }   // v2.32.0: simpanan versi SAMA dipertahankan (dipakai loader)
  if (!run(curFn) && curFn !== APP){
    lg('Versi simpanan error, balik ke versi terpasang');
    try { GM_setValue(K_UPD, null); } catch (e) {}
    curFn = APP; env.version = VERSION_TERPASANG;
    run(APP);
  }
  refresh();
  lg(`v${env.version} jalan`);
  setTimeout(check, 5000);
  setInterval(check, CEK_UPDATE_MENIT * 60000);
}
if (document.body) boot();
else document.addEventListener('DOMContentLoaded', boot, { once: true });
})();