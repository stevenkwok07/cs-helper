// ==UserScript==
// @name         Kunci Member (UG & GIGA) - GET/POST langsung
// @namespace    kunci-member
// @version      1.0.0
// @description  Kunci / buka kunci banyak member sekaligus lewat request langsung, tanpa klik tabel dan tanpa iframe.
// @match        https://*/account_listing*
// @run-at       document-idle
// @grant        none
// @updateURL    https://raw.githubusercontent.com/stevenkwok07/cs-helper/main/kunci-member.user.js
// @downloadURL  https://raw.githubusercontent.com/stevenkwok07/cs-helper/main/kunci-member.user.js
// ==/UserScript==

(function () {
  'use strict';
  // Cuma jalan di halaman Account Listing BO
  if (window.top !== window.self || !document.getElementById('member_search_form')) return;

  const MAKS = 20;          // maksimal member sekali jalan
  const JEDA_MS = 300;      // jeda antar member

  const sama = (a, b) => String(a || '').trim().toLowerCase() === String(b || '').trim().toLowerCase();
  const tidur = (ms) => new Promise((r) => setTimeout(r, ms));
  const html = (t) => new DOMParser().parseFromString(t, 'text/html');

  async function teks(res) {
    if (res.redirected && /login|signin/i.test(res.url)) throw new Error('sesi BO habis');
    if (res.status === 419) throw new Error('token habis, coba lagi');
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const t = await res.text();
    if (/type=["']?password["']?[^>]*name=["']?password/i.test(t) && !/member_search_form|uname_/.test(t)) throw new Error('sesi BO habis');
    return t;
  }

  // 1) GET halaman Account Listing: ambil form + token terbaru
  async function ambilForm() {
    const doc = html(await teks(await fetch('/account_listing', { credentials: 'include' })));
    const form = doc.getElementById('member_search_form');
    if (!form) throw new Error('form pencarian tidak ketemu (sesi BO habis?)');
    const token = (doc.querySelector('meta[name="csrf-token"]') || {}).content || (form.querySelector('[name="_token"]') || {}).value;
    if (!token) throw new Error('token tidak kebaca');
    const path = new URL(form.getAttribute('action') || '/account_listing', location.origin).pathname;
    // UG: /account_listing/<ID agent> · GIGA: /account_listing
    return { isi: [...new FormData(form)], token, path, ug: /^\/account_listing\/\d+/.test(path) };
  }

  // 2) POST pencarian: ambil baris member yang username-nya persis sama
  async function cariMember(f, user) {
    const body = new URLSearchParams();
    f.isi.forEach(([k, v]) => {
      if (k === '_token') v = f.token;
      else if (k === 'form_select' || k === 'form_option') v = 'user_name';
      else if (k === 'user_name') v = user;
      body.append(k, v);
    });
    body.set('user_name', user);
    const doc = html(await teks(await fetch(f.path, {
      method: 'POST', credentials: 'include', headers: { 'X-Requested-With': 'XMLHttpRequest' }, body,
    })));
    const cocok = [...doc.querySelectorAll('[id^="uname_"]')].filter((e) => sama(e.textContent, user));
    if (!cocok.length) throw new Error('member tidak ketemu');
    if (cocok.length > 1) throw new Error('ada lebih dari satu username yang sama');

    const id = cocok[0].id.replace('uname_', '');
    const el = (k) => doc.getElementById(k + id);
    const nilai = (k) => (el(k) ? el(k).value || '' : '');
    const tampil = (k) => { const e = doc.getElementById(k + id + '_display'); return e ? e.textContent.trim() : ''; };
    // Pengaman: kalau isian ini tidak kebaca, jangan simpan (data member bisa ikut berubah)
    for (const k of ['firstname_', 'status_', 'suspend_']) if (!el(k)) throw new Error('isian ' + k + ' tidak kebaca');
    if (!nilai('firstname_') && tampil('firstname_')) throw new Error('nama member tidak kebaca');

    const fa = doc.querySelector('._2fa_' + CSS.escape(id));
    return { id, user: cocok[0].textContent.trim(), nama: nilai('firstname_'), status: nilai('status_'), suspend: nilai('suspend_'),
      lain: { lastname: nilai('lastname_'), lock: nilai('lock_'), ref: nilai('refid_') || nilai('ref_id_'), sosmed: nilai('social_handles_'),
        sosmedIsi: nilai('social_input_'), subs: nilai('subscription_'), emailSubs: nilai('is_email_subscription_'), _2fa: fa ? fa.value || '' : '' } };
  }

  const terkunci = (m) => m.status === '0' && m.suspend === '1';
  const terbuka = (m) => m.status === '1' && m.suspend === '0';
  const ket = (m) => (terkunci(m) ? 'Terkunci' : terbuka(m) ? 'Terbuka' : 'Status ' + (m.status === '1' ? 'On' : 'Off') + ', Suspend ' + (m.suspend === '1' ? 'Yes' : 'No'));

  // 3) POST simpan: cuma Status + Suspend yang diubah, isian lain dikirim apa adanya
  async function simpan(f, m, kunci, alasan) {
    const x = m.lain, umum = { _token: f.token, firstname: m.nama, ref_id: x.ref, lastname: x.lastname, lock: x.lock,
      status: kunci ? '0' : '1', suspend: kunci ? '1' : '0', password: '', pin: '', selected_social_handle_val: x.sosmedIsi, _2fa: x._2fa, reason: alasan };
    const data = f.ug ? { ...umum, selected_social_handle: x.sosmed, subscription: x.subs }
      : { ...umum, player_id: m.id, is_email_subscription: x.emailSubs };
    const t = await teks(await fetch(f.ug ? '/_account_listing/' + encodeURIComponent(m.id) : '/update_account_listing', {
      method: 'POST', credentials: 'include', headers: { 'X-Requested-With': 'XMLHttpRequest' }, body: new URLSearchParams(data),
    }));
    let d = null;
    try { d = JSON.parse(t); } catch (e) { /* bukan JSON: hasilnya dipastikan lewat cek ulang */ }
    if (d && d.form_validation) throw new Error(Object.values(d.errors || {}).flat().join(', ') || 'isian ditolak BO');
    if (d && (d.status === 'f' || d.status === false || d.status === 0 || (typeof d.status === 'number' && d.status !== 200)))
      throw new Error(String(d.message || d.msg || 'ditolak BO').slice(0, 120));
  }

  // 4) POST pencarian lagi: pastikan benar-benar berubah dan nama member tetap
  async function proses(f, user, kunci, alasan) {
    const m = await cariMember(f, user);
    if (kunci ? terkunci(m) : terbuka(m)) return 'Sudah ' + ket(m).toLowerCase() + ', dilewati';
    await simpan(f, m, kunci, alasan);
    const s = await cariMember(f, user);
    if (s.nama !== m.nama) throw new Error('NAMA BERUBAH, cek manual sekarang');
    if (!(kunci ? terkunci(s) : terbuka(s))) throw new Error('BO belum berubah (' + ket(s) + ')');
    return ket(m) + ' → ' + ket(s);
  }

  // ---------- tampilan ----------
  const box = document.createElement('div');
  box.id = 'km-box';
  box.innerHTML = `<style>
#km-box{position:fixed;right:18px;bottom:18px;z-index:99999;width:340px;padding:14px 16px;border:1px solid #2f5bb8;border-radius:14px;background:#08112a;color:#fff;font:600 14px/1.4 "Segoe UI",sans-serif;box-shadow:0 8px 30px rgba(0,0,0,.45)}
#km-box *{box-sizing:border-box;font-family:inherit}
#km-box summary{cursor:pointer;font-size:16px;font-weight:700;color:#67e8f9}
#km-box label{display:block;margin:10px 0 4px;color:#c7d6f5}
#km-box textarea,#km-box input{width:100%;padding:8px 10px;border:1px solid #2f5bb8;border-radius:8px;background:#050b1d;color:#fff;font-size:14px}
#km-box .b{display:flex;gap:8px;margin-top:12px}
#km-box button{flex:1;min-height:40px;border:1px solid #2f5bb8;border-radius:8px;background:#0b1736;color:#fff;font-weight:700;cursor:pointer}
#km-box button.k{border-color:#b04a4a;background:#3a1218}#km-box button.u{border-color:#34d399;background:#0f5c45}
#km-box button:disabled{opacity:.45;cursor:not-allowed}
#km-log{margin-top:10px;max-height:190px;overflow:auto}#km-log div{padding:5px 0;border-top:1px solid #16306b;word-break:break-word}
</style><details open><summary>Kunci Member</summary>
<label for="km-user">Username, satu per baris</label><textarea id="km-user" rows="4"></textarea>
<label for="km-why">Alasan</label><input id="km-why" value="done">
<div class="b"><button type="button" data-a="cek">Cek</button><button type="button" class="k" data-a="kunci">Kunci</button><button type="button" class="u" data-a="buka">Buka</button></div>
<div id="km-log" aria-live="polite"></div></details>`;
  document.body.appendChild(box);

  const $ = (s) => box.querySelector(s);
  function baris(t, warna) {
    const d = document.createElement('div');
    d.textContent = t; d.style.color = warna || '#fff';
    $('#km-log').appendChild(d);
    return d;
  }

  box.addEventListener('click', async (e) => {
    const b = e.target.closest('button[data-a]');
    if (!b) return;
    const aksi = b.dataset.a, tombol = [...box.querySelectorAll('button[data-a]')];
    const users = [...new Map($('#km-user').value.split('\n').map((u) => u.trim()).filter(Boolean).map((u) => [u.toLowerCase(), u])).values()];
    const alasan = $('#km-why').value.trim();
    $('#km-log').textContent = '';
    if (!users.length) return baris('Isi username dulu.', '#fbbf24');
    if (users.length > MAKS) return baris('Maksimal ' + MAKS + ' member sekali jalan.', '#fbbf24');
    if (aksi !== 'cek' && !alasan) return baris('Alasan belum diisi.', '#fbbf24');
    if (aksi !== 'cek' && !window.confirm((aksi === 'kunci' ? 'KUNCI ' : 'BUKA KUNCI ') + users.length + ' member?\n\n' + users.join('\n'))) return;

    tombol.forEach((x) => { x.disabled = true; });
    try {
      const f = await ambilForm();
      baris('BO ' + (f.ug ? 'UG' : 'GIGA') + ', ' + users.length + ' member');
      for (const u of users) {
        const d = baris(u + ': proses...');
        try {
          const h = aksi === 'cek' ? ket(await cariMember(f, u)) : await proses(f, u, aksi === 'kunci', alasan);
          d.textContent = u + ': ' + h; d.style.color = '#34d399';
        } catch (err) {
          d.textContent = u + ': GAGAL, ' + err.message; d.style.color = '#f87171';
          // masalah sesi / nama berubah: berhenti, jangan lanjut ke member berikutnya
          if (/sesi BO|token habis|NAMA BERUBAH/.test(err.message)) { baris('Dihentikan. Member berikutnya belum diproses.', '#fbbf24'); break; }
        }
        await tidur(JEDA_MS);
      }
      baris('Selesai.');
    } catch (err) {
      baris('GAGAL: ' + err.message, '#f87171');
    } finally {
      tombol.forEach((x) => { x.disabled = false; });
    }
  });
})();
