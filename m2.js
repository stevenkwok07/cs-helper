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

const clAkhir = t => geser(t, 1) + ' 00:59:59';
const boNom = b => b.credit ? 'Cr ' + rp(b.credit) : 'Dr ' + rp(b.debit);
async function cariUserBO(u){ return u==='eko'?[{tid:'99',k:'99',user:'eko',debit:0,credit:0,fm:'X'}]:u==='fani'?[{tid:'88',k:'88',user:'Fani',debit:30000,credit:0,fm:'Adjustment',notes:'TARIK DOUBLE',conf:'2026-12-09 10:00:00',trxT:'2026-12-09 10:00:00'}]:[]; }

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
  return {tgl, cocok, arah, beda, logSaja, boSaja, besok, lewat, B, C,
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
const linkBaca = () => (gmGet(LINK_KEY, {}) || {})[location.host] || '';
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
const saBaca = () => { const j = gmGet(SA_KEY, null); return j && j.client_email && j.private_key ? j : null; };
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
    if(/adjust/i.test(t + ' ' + f)) return /qrishoki|qris hoki|\bqh\b/i.test(b.notes || '') ? 'pg:QRISHOKI:' + (b.debit ? 'wd' : 'dep') : '';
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


module.exports={cocokin,bacaBuku,bukuVsBO,kTid,lintasTanggal};