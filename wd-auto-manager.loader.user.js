// ==UserScript==
// @name         WD Auto Manager (Loader)
// @namespace    http://tampermonkey.net/
// @version      1.4.0
// @description  Loader kecil WD Auto Manager. Kode lengkapnya diambil dari GitHub (stevenkwok07/cs-helper → wd-auto-manager.user.js), disimpan di browser, lalu dijalankan. Update: tombol ⬆ Update di dashboard (tanpa refresh) atau otomatis waktu halaman dibuka lagi.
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
// @connect      linkpembayaran.online
// @connect      cekrekmega.netlify.app
// @connect      docs.google.com
// @connect      googleusercontent.com
// @connect      oauth2.googleapis.com
// @connect      sheets.googleapis.com
// @connect      raw.githubusercontent.com
// @connect      api.github.com
// @updateURL    https://raw.githubusercontent.com/stevenkwok07/cs-helper/main/wd-auto-manager.loader.user.js
// @downloadURL  https://raw.githubusercontent.com/stevenkwok07/cs-helper/main/wd-auto-manager.loader.user.js
// ==/UserScript==

/* Cara kerja:
 * 1. Buka halaman -> kode simpanan (GM 'wdm_upd_cache') langsung dijalankan, nggak nunggu GitHub.
 * 2. Di belakang, versi terbaru di GitHub dicek. Lebih baru -> disimpan, kepakai waktu halaman dibuka lagi.
 *    (Mau langsung tanpa refresh: tombol ⬆ Update di dashboard WD Manager.)
 * 3. Belum ada simpanan (pertama kali install) -> ambil dari GitHub dulu baru jalan.
 * Loader ini cuma perlu di-install ulang kalau header di atas berubah (domain / izin baru).
 * Script "WD Auto Manager (Dashboard)" versi lengkap yang lama WAJIB dimatikan / di-uninstall biar nggak jalan dobel. */
(function () {
  'use strict';
  if (window.top !== window.self) return;

  const API = 'https://api.github.com/repos/stevenkwok07/cs-helper/contents/wd-auto-manager.user.js?ref=main';
  const RAW = 'https://raw.githubusercontent.com/stevenkwok07/cs-helper/main/wd-auto-manager.user.js';
  const K = 'wdm_upd_cache';
  const PW = typeof unsafeWindow !== 'undefined' ? unsafeWindow : window;

  const verDari = code => (String(code).match(/@version\s+(\S+)/) || [])[1] || '';
  const lebihBaru = (a, b) => {
    const x = String(a).split('.').map(n => parseInt(n, 10) || 0), y = String(b).split('.').map(n => parseInt(n, 10) || 0);
    for (let i = 0; i < Math.max(x.length, y.length); i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0);
    return false;
  };
  const gmGet = (url, headers) => new Promise((res, rej) => GM_xmlhttpRequest({
    method: 'GET', url: url + (url.includes('?') ? '&' : '?') + 't=' + Date.now(), headers: headers || {},
    anonymous: true, nocache: true, timeout: 20000,
    onload: r => (r.status === 200 ? res(r.responseText) : rej(new Error('GitHub HTTP ' + r.status))),
    onerror: () => rej(new Error('jaringan error')),
    ontimeout: () => rej(new Error('timeout'))
  }));
  // v1.3.0: fetch() biasa dulu (GitHub ngizinin CORS), GM_xmlhttpRequest cuma cadangan
  //   (di sebagian Chrome GM ke GitHub nyangkut). API 403 (limit per IP) -> langsung raw.
  async function ambil(url, headers) {
    const ctl = new AbortController(), to = setTimeout(() => ctl.abort(), 20000);
    try {
      const r = await fetch(url + (url.includes('?') ? '&' : '?') + 't=' + Date.now(), { headers: headers || {}, cache: 'no-store', credentials: 'omit', signal: ctl.signal });
      if (r.status !== 200) throw new Error('GitHub HTTP ' + r.status);
      return await r.text();
    } catch (e) {
      if (/GitHub HTTP/.test(e.message)) throw e;
      return gmGet(url, headers);
    } finally { clearTimeout(to); }
  }
  // GitHub API dulu (cache ~1 menit), gagal -> raw (cache sampai 5 menit)
  async function ambilKode() {
    let code;
    try { code = await ambil(API, { Accept: 'application/vnd.github.raw' }); }
    catch (e) { code = await ambil(RAW); }
    if (!/==UserScript==/.test(code) || !verDari(code) || !/function APP\(env\)/.test(code)) throw new Error('file di GitHub bukan WD Auto Manager');
    return code;
  }

  let jalan = false;
  function jalankan(code) {
    if (jalan) return;
    const ver = verDari(code);
    const lst = typeof GM_addValueChangeListener === 'function' ? GM_addValueChangeListener : undefined;
    const unl = typeof GM_removeValueChangeListener === 'function' ? GM_removeValueChangeListener : undefined;
    jalan = true;
    try {
      new Function('GM_getValue', 'GM_setValue', 'unsafeWindow', 'GM_xmlhttpRequest', 'GM_info', 'GM_addValueChangeListener', 'GM_removeValueChangeListener', '__HOT__',
        code + '\n//# sourceURL=wd-auto-manager-v' + ver + '.user.js')(
        GM_getValue, GM_setValue, PW, GM_xmlhttpRequest, { script: { version: ver, name: 'WD Auto Manager' } }, lst, unl, null);
      console.log('[WD Manager Loader] v' + ver + ' jalan');
    } catch (e) {
      jalan = false;
      throw e;
    }
  }

  function pesan(teks) {
    const tampil = () => {
      const b = document.createElement('div');
      b.textContent = '⚠ WD Manager: ' + teks;
      b.style.cssText = 'position:fixed;left:16px;bottom:16px;z-index:2147483000;background:#3b0d12;color:#fecaca;border:1px solid #ef4444;border-radius:10px;padding:10px 14px;font:600 13px system-ui,sans-serif;max-width:420px';
      document.body.appendChild(b);
    };
    if (document.body) tampil(); else document.addEventListener('DOMContentLoaded', tampil, { once: true });
  }

  // 1) jalankan simpanan
  let simpan = null;
  try { simpan = GM_getValue(K, null); } catch (e) { /* */ }
  if (simpan && simpan.code) {
    try { jalankan(simpan.code); }
    catch (e) { console.error('[WD Manager Loader] kode simpanan error, ambil ulang dari GitHub', e); try { GM_setValue(K, null); } catch (x) { /* */ } simpan = null; }
  }

  // 2) cek versi terbaru di belakang
  ambilKode().then(code => {
    const v = verDari(code);
    let lama = null; try { lama = GM_getValue(K, null); } catch (e) { /* */ }
    if (!lama || !lama.code || lebihBaru(v, lama.ver)) { try { GM_setValue(K, { ver: v, code }); } catch (e) { /* */ } }
    if (!jalan) jalankan(code);   // pertama kali / simpanan rusak
  }).catch(e => {
    console.error('[WD Manager Loader] gagal ambil kode dari GitHub:', e);
    if (!jalan) pesan('gagal ambil kode dari GitHub (' + e.message + '). Cek internet lalu refresh.');
  });
})();
