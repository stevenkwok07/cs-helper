// ==UserScript==
// @name         CS Helper MEGA (Loader)
// @namespace    botmega-cs
// @version      1.1.0
// @description  Loader kecil CS Helper MEGA. Kode lengkapnya diambil dari GitHub (stevenkwok07/cs-helper → cs-helper-mega.user.js), disimpan di browser, lalu dijalankan.
// @match        https://*.chatmegagroup.com/*
// @match        https://*/transaction*
// @noframes
// @grant        GM_getValue
// @grant        GM_setValue
// @grant        GM_listValues
// @grant        GM_deleteValue
// @grant        GM_xmlhttpRequest
// @grant        GM_registerMenuCommand
// @grant        unsafeWindow
// @connect      raw.githubusercontent.com
// @connect      api.github.com
// @connect      127.0.0.1
// @connect      script.google.com
// @connect      script.googleusercontent.com
// @connect      *
// @run-at       document-start
// @updateURL    https://raw.githubusercontent.com/stevenkwok07/cs-helper/main/cs-helper-mega.loader.user.js
// @downloadURL  https://raw.githubusercontent.com/stevenkwok07/cs-helper/main/cs-helper-mega.loader.user.js
// ==/UserScript==

/* Cara kerja:
 * 1. Halaman dibuka -> ambil versi terbaru dari GitHub (maks 2,5 detik), lalu jalan.
 * 2. GitHub lambat / putus -> kode simpanan di browser yang jalan; versi baru disimpan buat dibuka berikutnya.
 * Loader cuma perlu di-install ulang kalau header di atas berubah (domain / izin baru). */
(function () {
  'use strict';
  const API = 'https://api.github.com/repos/stevenkwok07/cs-helper/contents/cs-helper-mega.user.js?ref=main';
  const RAW = 'https://raw.githubusercontent.com/stevenkwok07/cs-helper/main/cs-helper-mega.user.js';
  const K = 'loader.code';
  const DI_MEGA = /(^|\.)chatmegagroup\.com$/i.test(location.hostname);
  const PW = typeof unsafeWindow !== 'undefined' ? unsafeWindow : window;

  const verDari = (code) => (String(code).match(/@version\s+(\S+)/) || [])[1] || '';
  const lebihBaru = (a, b) => {
    const x = String(a).split('.').map((n) => parseInt(n, 10) || 0), y = String(b).split('.').map((n) => parseInt(n, 10) || 0);
    for (let i = 0; i < Math.max(x.length, y.length); i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0);
    return false;
  };
  // 1.1.0: fetch() biasa dengan batas waktu (GM_xmlhttpRequest kadang nyangkut)
  async function ambil(url, headers) {
    const c = new AbortController(), t = setTimeout(() => c.abort(), 8000);
    try {
      const r = await fetch(url + (url.includes('?') ? '&' : '?') + 't=' + Date.now(), { headers: headers || {}, cache: 'no-store', credentials: 'omit', signal: c.signal });
      if (r.status !== 200) throw new Error('GitHub HTTP ' + r.status);
      return await r.text();
    } catch (e) { throw e.name === 'AbortError' ? new Error('GitHub kelamaan jawab') : e; } finally { clearTimeout(t); }
  }
  async function ambilKode() {
    let code;
    try { code = await ambil(API, { Accept: 'application/vnd.github.raw' }); } catch (e) { code = await ambil(RAW); }
    if (!/==UserScript==/.test(code) || !verDari(code) || !/function initMega\(\)/.test(code)) throw new Error('file di GitHub bukan CS Helper MEGA');
    return code;
  }

  let jalan = false;
  function jalankan(code) {
    if (jalan) return;
    const ver = verDari(code);
    const fn = new Function('GM_getValue', 'GM_setValue', 'GM_listValues', 'GM_deleteValue', 'unsafeWindow', 'GM_xmlhttpRequest', 'GM_registerMenuCommand', 'GM_info',
      code + '\n//# sourceURL=cs-helper-mega-v' + ver + '.user.js');
    jalan = true;
    fn(GM_getValue, GM_setValue, GM_listValues, GM_deleteValue, PW, GM_xmlhttpRequest, GM_registerMenuCommand, { script: { version: ver, name: 'CS Helper MEGA' } });
    console.log('[CS Helper MEGA Loader] v' + ver + ' jalan');
  }
  function pesan(teks) {
    if (!DI_MEGA) return;
    const tampil = () => {
      const b = document.createElement('div');
      b.textContent = '⚠ CS Helper MEGA: ' + teks;
      b.style.cssText = 'position:fixed;right:16px;bottom:16px;z-index:2147483000;background:#3b0d12;color:#fecaca;border:1px solid #ef4444;border-radius:10px;padding:10px 14px;font:600 13px system-ui,sans-serif;max-width:420px';
      document.body.appendChild(b);
      setTimeout(() => b.remove(), 15000);
    };
    if (document.body) tampil(); else document.addEventListener('DOMContentLoaded', tampil, { once: true });
  }

  const simpan = GM_getValue(K, null);
  const pakaiSimpanan = () => {
    if (jalan || !simpan || !simpan.code) return;
    try { jalankan(simpan.code); } catch (e) { jalan = false; console.error('[CS Helper MEGA Loader] kode simpanan error, ambil ulang', e); GM_setValue(K, null); }
  };
  // halaman transaction (bukan MEGA) cuma buat nyatet alamat panel UG: cukup pakai kode simpanan, nggak usah ke GitHub
  if (!DI_MEGA) { pakaiSimpanan(); return; }
  // 1.1.0: tunggu versi terbaru maks 2,5 detik, jadi 1x refresh langsung dapat yang baru. Lewat itu -> kode simpanan jalan dulu.
  const tunggu = setTimeout(pakaiSimpanan, 2500);
  ambilKode().then((code) => {
    clearTimeout(tunggu);
    const v = verDari(code), baru = !simpan || !simpan.code || lebihBaru(v, simpan.ver);
    if (baru) GM_setValue(K, { ver: v, code });
    if (!jalan) jalankan(baru ? code : simpan.code);
  }).catch((e) => {
    console.error('[CS Helper MEGA Loader] gagal ambil kode:', e);
    clearTimeout(tunggu);
    pakaiSimpanan();
    if (!jalan) pesan('gagal ambil kode dari GitHub (' + e.message + '). Cek internet lalu refresh.');
  });
})();
