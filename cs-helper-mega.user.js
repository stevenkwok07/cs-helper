// ==UserScript==
// @name         CS Helper MEGA (chatmegagroup.com)
// @namespace    botmega-cs
// @version      2.5.3
// @description  CS Helper buat panel MEGA Chat: sapaan otomatis, auto reply + centang per chat, Cek WD / Cek TO, Waiting biru/merah, auto clear, catat nama CS (Dibalas oleh), Export arsip ke Excel. Turunan cs-helper.user.js v2.12.4.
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
// @connect      127.0.0.1
// @connect      script.google.com
// @connect      script.googleusercontent.com
// @connect      *
// @run-at       document-start
// @updateURL    https://raw.githubusercontent.com/stevenkwok07/cs-helper/main/cs-helper-mega.user.js
// @downloadURL  https://raw.githubusercontent.com/stevenkwok07/cs-helper/main/cs-helper-mega.user.js
// ==/UserScript==

// =====================================================================
// CARA REVISI: edit file ini di GitHub, NAIKIN @version di atas (mis. 1.7.0 -> 1.7.1), commit.
// Semua komputer tinggal klik tombol Update (panel 🤖 / menu ikon slider daftar chat). Ga perlu refresh.
// =====================================================================

(function () {
  'use strict';
  // Link RAW file ini di GitHub (samain dengan @updateURL di atas)
  const UPDATE_URL = 'https://raw.githubusercontent.com/stevenkwok07/cs-helper/main/cs-helper-mega.user.js';
  const CEK_MENIT = 10;        // cek diam-diam tiap X menit; kalau ada versi baru, tombol Update nyala ungu
  const AUTO_UPDATE = false;   // true = versi baru langsung dipasang sendiri tanpa klik (tetap tanpa refresh)

  // versi diambil dari @version di header (cukup ganti di satu tempat)
  const VERSION = (typeof GM_info !== 'undefined' && GM_info && GM_info.script && GM_info.script.version) || '0';
  // 2.8.0: pesan yang dikirim script sendiri (sapaan / auto reply / #dc / #wal) -> dicatat atas nama PC ini + " (otomatis)"
  const AUTO_SENT = [];
  function autoSent(action, payload) {
    try {
      if (action !== 'send_event' || !payload || !payload.event || !payload.event.text) return;
      AUTO_SENT.push({ c: payload.chat_id, t: String(payload.event.text), at: Date.now() });
      if (AUTO_SENT.length > 300) AUTO_SENT.splice(0, 100);
    } catch (e) { /* */ }
  }

  // #####################################################################
  // APP = seluruh isi script. Bisa dicopot (stop) & dipasang ulang versi baru tanpa refresh.
  // #####################################################################
  // 2.2.0: alamat panel UG buat jalur "Tanpa tab" bisa diisi manual (ga perlu buka halaman transaction)
  function askPanelUrl() {
    const cur = GM_getValue('wdPanelUrl', '');
    const v = window.prompt('Alamat panel UG (contoh: https://namapanel.com)\nCukup sekali per Chrome. Panel tetap harus login di Chrome ini.', cur);
    if (v == null) return cur;
    try {
      const o = new URL(/^https?:\/\//i.test(v.trim()) ? v.trim() : 'https://' + v.trim()).origin;
      GM_setValue('wdPanelUrl', o);
      return o;
    } catch (e) { window.alert('Alamat tidak valid'); return cur; }
  }

  function APP(env) {
  const PW = typeof unsafeWindow !== 'undefined' ? unsafeWindow : window;   // window asli halaman
  // 2.0.0: 'ug' = panel UG (halaman transaction), cuma dipakai jalur WD "1 Profil"
  // 2.3.0: 'worker' = halaman kecil bridge.py (http://127.0.0.1:8765/worker) di profil panel UG
  const SITE = /(^|\.)chatmegagroup\.com$/i.test(location.hostname) ? 'mega' : /(^|\.)text\.com$/i.test(location.hostname) ? 'text' : /(^|\.)livechatinc\.com$/i.test(location.hostname) ? 'lc'
    : (location.hostname === '127.0.0.1' && location.pathname.startsWith('/worker')) ? 'worker' : 'ug';

  // 2.12.3: LiveChat & Text = akun beda -> simpanan (tab pengirim, akun agent, setelan sapaan & auto reply) dipisah per situs.
  //         Dulu jadi satu: kalau LiveChat kebuka, tab Text dianggap "bukan tab pengirim" -> auto reply diam.
  const siteKey = (k) => (SITE === 'text' ? k + 'Text' : k);
  // setelan Text yang belum pernah disimpan -> mulai dari setelan lama (yang dulu dipakai bareng)
  const siteGet = (k, def) => { const v = GM_getValue(siteKey(k), undefined); return v === undefined ? GM_getValue(k, def) : v; };

  // 1.7.0: semua yang dipasang script dicatat di sini, biar pas update bisa dicopot bersih (ga dobel)
  let stopped = false;
  const CLEAN = [];
  const onStop = (fn) => CLEAN.push(fn);
  const _tos = new Set(), _ivs = new Set();
  // timer versi script: otomatis mati kalau script dicopot
  const setTimeout = (f, ms, ...a) => {
    const id = window.setTimeout(() => { _tos.delete(id); if (!stopped) f(...a); }, ms);
    _tos.add(id);
    return id;
  };
  const setInterval = (f, ms, ...a) => {
    const id = window.setInterval(() => { if (!stopped) f(...a); }, ms);
    _ivs.add(id);
    return id;
  };
  const requestAnimationFrame = (f) => window.requestAnimationFrame((t) => { if (!stopped) f(t); });
  const on = (target, type, fn, opt) => { target.addEventListener(type, fn, opt); onStop(() => target.removeEventListener(type, fn, opt)); };
  // dijalankan PALING AKHIR waktu stop: buang semua elemen & tanda yang dibikin script
  onStop(() => {
    document.querySelectorAll('[data-csw-flex]').forEach((b) => { for (const c of b.children) c.style.removeProperty('order'); });
    document.querySelectorAll('#csw-ar-panel,#csw-ar-nav,#csw-bar,#csw-native,#csw-style,.csw-ar').forEach((e) => e.remove());
    for (const a of ['data-csw', 'data-csw-dot', 'data-csw-hide', 'data-csw-t', 'data-csw-row', 'data-csw-flex', 'data-csw-dark', 'data-csw-site'])
      document.querySelectorAll('[' + a + ']').forEach((e) => e.removeAttribute(a));
  });
  onStop(() => { _tos.forEach((id) => window.clearTimeout(id)); _ivs.forEach((id) => window.clearInterval(id)); });
  env.stop = () => {
    if (stopped) return;
    stopped = true;
    for (const f of CLEAN.reverse()) { try { f(); } catch (e) { console.error('[CS] stop:', e); } }
  };


  // #####################################################################
  // BAGIAN M: ADAPTER MEGA CHAT (*.chatmegagroup.com)
  // Panel MEGA punya protokol sendiri. Bagian ini "menerjemahkan" data panel ke bentuk yang dipakai CS Helper
  // (list_chats, get_chat, send_event, list_archives, notif chat baru / pesan baru), jadi sapaan, auto reply,
  // Cek WD / Cek TO, Dibalas oleh & Export di bawah tetap pakai logika yang sama dengan LiveChat / Text.
  // Yang dipakai dari panel: S (data), PEND (kiriman tertunda), AR (Archive), send(), api0().
  // #####################################################################
  function megaPage() {
    try {
      return new PW.Function('try{return {S:S,PEND:PEND,AR:AR,send:send,api:api0,hit:cnHit,wait:waitFrom,name:nm,web:pgName}}catch(e){return null}')();
    } catch (e) { return null; }
  }
  function initMega() {
    const G = megaPage();
    const S = G.S;
    const iso = (t) => new Date((+t || 0) * 1000).toISOString();
    const me = () => (S.me && S.me.username) || '';
    const tidOf = (c) => (c.code && /^[A-Z0-9]{6,}$/.test(c.code) ? c.code : 'C' + String(c.id).padStart(8, '0'));
    const custId = (c) => 'member-' + c.member_id;
    const aName = (m) => { const a = (S.agents || []).find((x) => x.id === m.aid); return (a && a.username) || m.author || 'agent'; };
    const mineG = (c) => S.myGroups.has(c.group_id);
    // tampil di My Chats panel (chat masuk ke GRUP: semua CS grup boleh membalas)
    const visible = (c) => c.status === 'open' && !c.bot && !c.ticket && (mineG(c) || c.agent_id === S.me.id);
    // "chat gw" = CS terakhirnya gw, ATAU chat grup gw yang belum dibalas CS mana pun sejak masuk My Chats
    const isMine = (c) => visible(c) && (c.agent_id === S.me.id
      || (mineG(c) && (!c.agent_id || (c.last_agent_at || 0) < (c.opened_at || 0) - 2)));
    // CS lain yang lagi Accepting di grup yang sama -> antre nyapa (lihat ANTRI_SEC) biar ga dobel
    function rekan(c) {
      const g = (S.groups || []).find((x) => x.id === c.group_id);
      const ids = new Set((g && g.members) || []);
      const L = (S.agents || []).filter((a) => ids.has(a.id) && a.online && a.accepting && a.role !== 'bot').map((a) => a.username);
      if (!L.includes(me())) L.push(me());
      return L;
    }
    const agentUser = (n, present) => ({ id: n, type: 'agent', name: n, present });
    const cust = (c) => ({ id: custId(c), type: 'customer', name: G.name(c), email: '' });
    function users(c) {
      const A = isMine(c) ? rekan(c) : c.agent_id ? [aName({ aid: c.agent_id, author: c.agent })].filter((n) => n !== me()) : [];
      return [cust(c), ...A.map((n) => agentUser(n, true))];
    }
    // pesan panel -> event. arsip = true: pesan otomatis & bot ikut sebagai pesan (buat Export)
    function ev(c, m, arsip) {
      const base = { id: tidOf(c) + '_' + m.id, created_at: iso(m.at), visibility: m.kind === 'note' ? 'agents' : 'all', text: m.text || '' };
      if (m.kind === 'form') {
        let f = [];
        try { f = JSON.parse(m.text || '{}').f || []; } catch (e) { /* */ }
        return Object.assign(base, { type: 'filled_form', text: '', author_id: custId(c), fields: f.map((x) => ({ label: String(x[0]), answer: String(x[1] == null ? '' : x[1]) })) });
      }
      const type = m.file ? 'file' : 'message', name = m.file ? (m.meta && m.meta.fn) || m.file : undefined;
      if (m.kind === 'member') return Object.assign(base, { type, name, author_id: custId(c) });
      if (m.kind === 'agent' || m.kind === 'note') return Object.assign(base, { type, name, author_id: aName(m) });
      if (arsip && (m.kind === 'auto' || m.kind === 'bot')) return Object.assign(base, { type, name, author_id: 'bot:' + (m.author || m.kind) });
      return Object.assign(base, { type: 'system_message', author_id: '' });   // event / auto / bot: bukan balasan CS
    }
    const thread = (c, msgs, arsip) => ({
      id: tidOf(c), active: c.status !== 'closed',
      // dibuka kembali dari Archive -> tetap dianggap chat lama (ga disapa ulang)
      created_at: iso(c.reopened_at ? c.created : c.opened_at || c.created),
      events: (msgs || []).filter((m) => !m.pend && !m.dl && (!m.chat_id || m.chat_id === c.id)).map((m) => ev(c, m, arsip)),
    });
    function lastEvents(c) {
      const msgs = S.msgs.get(c.id), out = {};
      if (msgs) {
        for (const m of msgs) {
          if (m.dl || (m.chat_id && m.chat_id !== c.id)) continue;
          const e = ev(c, m);
          if (e.visibility === 'all' && e.type !== 'system_message') out[e.type] = { event: e };
        }
      }
      if (!out.message && !out.file) {            // isi chat belum dimuat -> dari ringkasan daftar chat
        const la = c.last_agent_at || 0, lm = c.last_member_at || 0;
        if (la || lm) out.message = { event: { id: tidOf(c) + '_at' + Math.max(la, lm), type: 'message', created_at: iso(Math.max(la, lm)),
          text: c.last_text || '', author_id: lm > la ? custId(c) : 'agent' } };
      }
      return out;
    }
    const summary = (c) => ({ id: String(c.id), users: users(c), last_thread_summary: { id: tidOf(c), active: c.status !== 'closed',
      created_at: iso(c.reopened_at ? c.created : c.opened_at || c.created) }, last_event_per_type: lastEvents(c) });
    const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
    async function msgsOf(id) {
      if (!S.msgs.has(id)) {
        G.send({ t: 'load', chats: [id] });
        for (let i = 0; i < 40 && !S.msgs.has(id); i++) await sleep(200);
        if (!S.msgs.has(id)) throw new Error('isi chat belum kebaca');
      }
      return S.msgs.get(id);
    }
    const chatOf = (id) => { const c = S.chats.get(+id); if (!c) throw new Error('chat not found'); return c; };

    // ---------- kirim pesan: lewat send() panel, dianggap sukses kalau server mengirim balik pesannya ----------
    const wait = new Map();                       // cid -> {res, rej}
    function kirim(c, text) {
      if (!visible(c)) throw new Error('chat inactive');
      const o = { t: 'send', chat: c.id, text, note: false, files: [], reply_to: 0, a2: 0 };
      return new Promise((res, rej) => {
        G.send(o);
        wait.set(o.cid, { res, rej });
        // 12 dtk tanpa kabar -> dibatalkan dari antrean panel juga, biar ga kekirim dobel belakangan
        setTimeout(() => { if (wait.delete(o.cid)) { G.PEND.delete(o.cid); rej(new Error('server ga jawab, pesan dibatalkan')); } }, 12000);
      });
    }

    // ---------- Archive ----------
    const wib = (s) => new Date(Date.parse(s) + 7 * 3600000).toISOString().slice(0, 10);
    async function getJ(path) {
      const j = await G.api(path);
      if (!j || !j.ok) throw new Error((j && j.err) || 'gagal baca Archive');
      return j;
    }
    async function arsip(p) {
      const k = p.page_id ? JSON.parse(p.page_id) : { f: wib(p.filters.from), t: wib(p.filters.to) };
      const j = await getJ('/api/archive?' + new URLSearchParams(Object.assign({ from: k.f, to: k.t }, k.bi ? { bt: k.bt, bi: k.bi } : {})));
      if (p.limit === 1) return { found_chats: j.total || 0, chats: [] };
      const rows = j.chats || [], out = new Array(rows.length);
      let i = 0;
      const jalan = async () => {
        while (i < rows.length) {
          const n = i++, d = await getJ('/api/archive?chat=' + rows[n].id), c = d.chat;
          const us = new Map([[custId(c), cust(c)]]);
          const th = thread(c, d.msgs, true);
          for (const e of th.events) if (e.author_id && !us.has(e.author_id))
            us.set(e.author_id, /^bot:/.test(e.author_id) ? { id: e.author_id, type: 'bot', name: e.author_id.slice(4) } : agentUser(e.author_id, false));
          out[n] = { id: String(c.id), users: [...us.values()], thread: th };
        }
      };
      await Promise.all([jalan(), jalan(), jalan()]);
      const l = rows[rows.length - 1];
      return { found_chats: j.total || 0, chats: out, next_page_id: j.more && l ? JSON.stringify({ f: k.f, t: k.t, bt: l.closed_at, bi: l.id }) : null };
    }

    const ACT = {
      async list_chats() { return { chats_summary: [...S.chats.values()].filter(visible).map(summary) }; },
      async get_chat(p) {
        const c = chatOf(p.chat_id), msgs = await msgsOf(c.id), now = S.chats.get(c.id) || c;
        const sejak = (now.opened_at || now.created || 0) - 2;
        return { id: String(now.id), users: users(now), last_event_per_type: lastEvents(now), thread: thread(now, msgs),
          // CS mana pun sudah membalas sejak chat masuk My Chats (pesan otomatis / bot tidak dihitung)
          mega_replied: (now.last_agent_at || 0) >= sejak || msgs.some((m) => m.kind === 'agent' && m.at >= sejak && (!m.chat_id || m.chat_id === now.id)) };
      },
      async send_event(p) {
        const r = await kirim(chatOf(p.chat_id), p.event.text);
        G.send({ t: 'typing', chat: +p.chat_id, on: false });
        return r;
      },
      async send_typing_indicator(p) {
        const id = +p.chat_id;
        G.send({ t: 'typing', chat: id, on: !!p.is_typing });
        if (p.is_typing) setTimeout(() => G.send({ t: 'typing', chat: id, on: false }), 6000);
        return {};
      },
      list_archives: arsip,
    };

    // ---------- "koneksi" yang dipakai bagian lain ----------
    const L = { message: new Set(), close: new Set() };
    const emit = (o) => { const e = { data: JSON.stringify(o) }; for (const f of [...L.message]) { try { f(e); } catch (x) { console.error('[CS MEGA]', x); } } };
    const push = (action, payload) => emit({ type: 'push', action, payload });
    const sock = {
      url: 'mega',
      get readyState() { return S.ws && S.ws.readyState === 1 && S.snapOk ? 1 : 0; },
      addEventListener(t, f) { if (L[t]) L[t].add(f); },
      removeEventListener(t, f) { if (L[t]) L[t].delete(f); },
      send(s) {
        const m = JSON.parse(s), fn = ACT[m.action];
        (fn ? Promise.resolve().then(() => fn(m.payload || {})) : Promise.reject(new Error('tidak didukung: ' + m.action))).then(
          (r) => emit({ type: 'response', request_id: m.request_id, action: m.action, success: true, payload: r || {} }),
          (e) => emit({ type: 'response', request_id: m.request_id, action: m.action, success: false, payload: { error: { message: e.message } } }));
      },
    };
    env.sock = sock;

    // ---------- kabar dari server -> notif versi CS Helper ----------
    let prev = null, myName = '';
    function diff() {
      if (!S.me) return;
      if (me() !== myName) {
        myName = me();
        GM_setValue(siteKey('myId'), myName);
        emit({ type: 'response', action: 'login', payload: { my_profile: { id: myName, name: S.me.name || myName } } });
      }
      const cur = new Map();
      for (const c of S.chats.values()) if (visible(c)) cur.set(c.id, c.opened_at || 0);
      if (prev) {
        for (const [id, at] of cur) {
          const c = S.chats.get(id), buka = c.reopened_at && c.reopened_at >= at - 5;
          if (!prev.has(id)) { if (!buka) push('incoming_chat', { chat: { id: String(id), users: users(c), thread: thread(c, S.msgs.get(id)) } }); }
          else if (at > prev.get(id) + 1 && !buka) push('user_added_to_chat', { chat_id: String(id), thread_id: tidOf(c), user: agentUser(myName, true) });
        }
        for (const id of prev.keys()) if (!cur.has(id)) push('chat_deactivated', { chat_id: String(id) });
      }
      prev = cur;
    }
    function onRaw(e) {
      let d;
      try { d = JSON.parse(e.data); } catch (x) { return; }
      if (d.t === 'msg' && d.msg) {
        const m = d.msg, c = S.chats.get(m.chat_id), w = m.cid && wait.get(m.cid);
        if (w) { wait.delete(m.cid); w.res({ event_id: m.id }); }
        if (c && visible(c)) {
          const x = ev(c, m);
          if (x.type !== 'system_message' && x.visibility === 'all') push('incoming_event', { chat_id: String(c.id), thread_id: tidOf(c), event: x });
        }
      } else if (d.t === 'nack') {
        const w = wait.get(d.cid);
        if (w) { wait.delete(d.cid); G.PEND.delete(d.cid); w.rej(new Error(d.closed ? 'chat inactive' : d.why || 'ditolak server')); }
      } else if (d.t === 'chat' || d.t === 'snap') diff();
    }
    let ws = null;
    const pasang = () => {                        // panel ganti sambungan (putus / refresh server) -> ikut pindah
      if (S.ws === ws) return;
      if (ws) ws.removeEventListener('message', onRaw);
      ws = S.ws;
      if (ws) ws.addEventListener('message', onRaw);
      if (S.snapOk) diff();
    };
    onStop(() => { if (ws) ws.removeEventListener('message', onRaw); });
    pasang();
    diff();
    setInterval(pasang, 300);

    // ---------- data buat catatan nama CS (bentuk sama dengan memori LiveChat) ----------
    let stt = null, sttAt = 0;
    function state() {
      if (stt && Date.now() - sttAt < 1500) return stt;
      const byIds = {}, threads = {}, agents = {};
      const add = (c, msgs) => {
        if (!c || !msgs) return;
        const t = tidOf(c), m2 = byIds[t] = byIds[t] || {};
        threads[t] = { chatId: String(c.id), customerName: G.name(c), currentAgentId: '' };
        for (const m of msgs) {
          if (m.pend || (m.chat_id && m.chat_id !== c.id) || !/^(member|agent|note|form)$/.test(m.kind)) continue;
          const e = ev(c, m);
          m2[e.id] = { id: e.id, type: e.type, text: e.text, name: e.name, authorId: e.author_id,
            authorType: { member: 'customer', agent: 'agent' }[m.kind] || 'internal', timestampInMs: Math.round(m.at * 1000), isDeleted: !!m.dl };
        }
      };
      S.msgs.forEach((msgs, id) => add(S.chats.get(id), msgs));
      if (G.AR && G.AR.chat) add(G.AR.chat, G.AR.msgs);
      for (const a of S.agents || []) agents[a.username] = { name: a.name || a.username };
      stt = { entities: { chats: { events: { byIds }, threads }, agents: { loggedInAgentLogin: me(), agents } } };
      sttAt = Date.now();
      return stt;
    }
    const cur = () => (S.cur && S.chats.get(S.cur)) || null;
    return {
      S, state, cur, tidOf,
      name: (c) => G.name(c), waitFrom: (c) => G.wait(c), web: () => G.web(),
      canned: () => (S.canned || []).map((x) => ({ text: x.text, tags: x.codes && x.codes.length ? x.codes : [x.code] })),
      mayGreet: (id) => { const c = S.chats.get(+id); return !!c && (S.me.accepting || c.agent_id === S.me.id || GM_getValue('sapaOff', false)); },
      hashtag: (t) => { if (!/^[\/#][^\n]{1,40}$/.test(t)) return t; const h = G.hit(t); return h ? h.text : t; },
      msgKey(mid) {
        const arsip = document.getElementById('v-arch'), c = arsip && !arsip.hidden ? G.AR && G.AR.chat : cur();
        return c && mid ? tidOf(c) + '_' + mid : null;
      },
    };
  }
  const MG = SITE === 'mega' ? initMega() : null;

  // 2.0.0: TAMPILAN BARU panel MEGA (cuma di browser ini; server & widget member tidak berubah).
  // Nyala / mati: ikon slider daftar chat -> CS Helper -> Tampilan baru.
  const SKIN_CSS = `html.csw-skin{
  --bg:#eff1f4;--base:#34101a;--panel:#fff;--line:#dcdfe5;--soft:#f0f2f5;--hov:#f5f6f8;--fg:#1e1b20;--mut:#676470;
  --brand:#86203a;--brand2:#2563b8;--brandfg:#fff;--tint:#fcf0d3;--ok:#1b7f48;--warn:#a96300;--bad:#d42a1f;
  --me:#f8e2a8;--mefg:#2d1c08;--them:#fff;--themfg:#1e1b20;--bot:#4c5674;--botfg:#fff;--r:0px;--sh:none;
  --k-rail:#34101a;--k-rail2:#4a1a27;--k-ink:#e7cdbf;--k-gold:#eab54a;--k-gold2:#f5c866;--k-goldfg:#2f0d15}
html.csw-skin.csw-skin-d{
  --bg:#17151a;--base:#220a11;--panel:#1f1c23;--line:#35313b;--soft:#2a2630;--hov:#2c2832;--fg:#eeeaf0;--mut:#a49eac;
  --brand:#efbf5f;--brand2:#6ea5ee;--brandfg:#2f0d15;--tint:#3a2f1e;--ok:#4cc583;--warn:#f0a43a;--bad:#f0594c;
  --me:#5b4420;--mefg:#fff3d8;--them:#2a2630;--themfg:#eeeaf0;--bot:#3d4663;--botfg:#eef0ff;--k-rail:#220a11;--k-rail2:#3b1420}

/* ---- kerangka: layar penuh, tanpa lembar melayang ---- */
html.csw-skin body,html.csw-skin #app{background:var(--base)}
@media (min-width:761px){
  html.csw-skin .amain{padding:0}
  html.csw-skin .accbar{margin:0;border-radius:0;min-height:34px;padding:4px 12px;font-size:13px;background:var(--bad)}
  html.csw-skin .accbar.nfbar{background:#2563b8}
  html.csw-skin .accbar button{font-size:12.5px;padding:4px 12px;border-radius:6px}
  html.csw-skin #app{display:grid;grid-template-columns:minmax(0,1fr);grid-template-rows:60px minmax(0,1fr)}
  html.csw-skin .snav,html.csw-skin .snav.min{order:-1;width:auto;height:60px;flex-direction:row;align-items:center;gap:10px;background:var(--k-rail);padding:0 14px}
  html.csw-skin .nlogo{padding:0!important;margin:0 8px 0 0!important;flex:none!important;width:auto!important}
  html.csw-skin .nlogo .logo{width:40px;height:40px;border-radius:9px}
  html.csw-skin .tabs{flex-direction:row!important;align-items:center;gap:2px!important;padding:0!important;width:auto!important;flex:1 1 auto;min-width:0;overflow:auto hidden}
  html.csw-skin .snav button.ni{flex-direction:row!important;width:auto!important;gap:7px;height:38px;padding:0 12px!important;border-radius:8px;color:var(--k-ink);font-size:13.5px!important;font-weight:600}
  html.csw-skin .snav .lbl,html.csw-skin .snav.min .lbl{max-width:none}
  html.csw-skin .snav button.ni svg{padding:0!important;width:18px;height:18px;background:none!important;box-shadow:none!important}
  html.csw-skin .snav button.ni:hover{background:var(--k-rail2)!important}
  html.csw-skin .snav button.ni.on{background:var(--k-gold)!important;color:var(--k-goldfg);font-weight:700}
  html.csw-skin .snav button.ni.on svg{color:inherit}
  html.csw-skin .snav .nb{position:static;font-size:11.5px;line-height:18px}
  html.csw-skin .snav-f{flex-direction:row!important;width:auto!important;margin:0 0 0 auto;padding:0;gap:6px!important;flex:none}
  html.csw-skin .snav .me:hover,html.csw-skin .snav .me[aria-expanded=true]{background:var(--k-rail2)}
  html.csw-skin .mecard{top:56px!important;bottom:auto!important;left:auto!important;right:10px!important;position:fixed!important;transform-origin:100% 0!important}
  html.csw-skin #dk-acc{height:34px;padding:0 13px;border:0;border-radius:8px;font-weight:700;font-size:13px;white-space:nowrap;background:var(--bad);color:#fff}
  html.csw-skin #dk-acc[data-on=true]{background:#1f7a4a}
  html.csw-skin .main{grid-template-columns:320px minmax(0,1fr) 330px}
  html.csw-skin .main.noinfo{grid-template-columns:320px minmax(0,1fr)}
  html.csw-skin .col{border-right:1px solid var(--line)}
}
html.csw-skin .snav button:focus-visible{outline:2px solid var(--k-gold);outline-offset:-2px}
html.csw-skin #csw-ar-nav .csw-ar-led{position:static;box-shadow:none}
@media (min-width:761px) and (max-width:1100px){html.csw-skin .main,html.csw-skin .main.noinfo{grid-template-columns:290px minmax(0,1fr)}html.csw-skin .snav button.ni{padding:0 9px!important}html.csw-skin .main.showinfo .info{top:60px;width:min(350px,90vw)}}
@media (min-width:761px) and (max-width:1280px){html.csw-skin .tabs button.ni:not(.on) .lbl{display:none}html.csw-skin #csw-ar-nav .lbl,html.csw-skin #dk-bo-nav .lbl,html.csw-skin #dk-trx-nav .lbl{display:inline!important}}

/* ---- daftar chat: jam tunggu paling menonjol ---- */
html.csw-skin .listc .bar{padding:10px 12px 6px}
html.csw-skin #q.search{background:var(--soft);border:1px solid transparent;border-radius:8px;padding:0 12px;height:38px}
html.csw-skin #q.search:focus{border:1px solid var(--brand);background:var(--panel)}
html.csw-skin .listc .grp{padding:12px 14px 7px;font-size:14px}
html.csw-skin .listc .it{margin:0;border-radius:0;padding:11px 14px 11px 16px;min-height:62px;border-top:1px solid var(--line);grid-template-columns:38px minmax(0,1fr) auto;gap:11px;position:relative;box-shadow:none!important}
html.csw-skin .listc .it .nm{font-size:14.5px}
html.csw-skin .listc .it .ls{font-size:13px}
html.csw-skin .listc .it:hover{background:var(--hov)}
html.csw-skin .listc .it.on{background:var(--tint)}
html.csw-skin .listc .it::before{content:"";position:absolute;left:0;top:0;bottom:0;width:5px;background:transparent}
html.csw-skin .listc .it[data-csw=blue]::before{background:var(--brand2)}
html.csw-skin .listc .it[data-csw=red]::before{background:var(--bad)}
html.csw-skin .listc .it[data-csw=red]:not(.on){background:color-mix(in srgb,var(--bad) 6%,var(--panel))}
html.csw-skin .listc .av{width:38px;height:38px;border-radius:9px;font-size:15px}
html.csw-skin .listc .tm{font-size:12.5px;font-weight:600}
html.csw-skin .listc .tm.red,html.csw-skin .listc .tm.blue{background:none;padding:0;font-size:17px;font-weight:700;letter-spacing:-.01em;line-height:1.15}
html.csw-skin .listc .tm.red{color:var(--bad)}html.csw-skin .listc .tm.blue{color:var(--brand2)}
html.csw-skin .listc .un{background:var(--fg);color:var(--panel);font-size:11.5px;padding:1px 7px}
html.csw-skin [data-csw-dot]::before{display:none!important}
html.csw-skin #csw-bar{margin:4px 12px 4px!important;align-self:stretch!important;display:flex}
html.csw-skin #csw-bar .csw-need{flex:1;border-radius:8px;padding:10px 12px;font-size:13.5px;font-weight:700;background:color-mix(in srgb,var(--brand2) 14%,var(--panel));color:var(--brand2)}
html.csw-skin #csw-bar .csw-need.red{background:var(--bad);color:#fff}
html.csw-skin .grp .wtp{border-radius:6px}
html.csw-skin .csw-ar{width:18px;height:18px;border-radius:5px;border-color:color-mix(in srgb,var(--mut) 60%,transparent)}
html.csw-skin .csw-ar[aria-checked=true]{background:var(--ok);border-color:var(--ok);color:#fff}

/* ---- isi chat ---- */
html.csw-skin .chatc>.bar{border-bottom:1px solid var(--line);padding:10px 16px;min-height:60px;background:var(--panel)}
html.csw-skin .chatc .hnm{font-size:17px;font-weight:700}
html.csw-skin .chatc>.bar .av{width:38px;height:38px;border-radius:9px}
html.csw-skin #chat,html.csw-skin .arbody,html.csw-skin .draft{background:var(--bg)}
html.csw-skin #chat{padding:18px 20px}
html.csw-skin .msg{font-size:14.5px;padding:10px 13px;border-radius:10px}
html.csw-skin .msg.member{background:var(--them);color:var(--themfg);border:1px solid var(--line)}
html.csw-skin .msg.agent{background:var(--me);color:var(--mefg)}
html.csw-skin .fbx{border-radius:10px;border-color:var(--line);background:var(--panel)}
html.csw-skin .chatc .gnm,html.csw-skin .chatc .gtm{font-size:12px}
html.csw-skin .comp{border-top:1px solid var(--line);padding:12px 16px;background:var(--panel)}
html.csw-skin #cbox{border-radius:10px;border:1.5px solid var(--line);box-shadow:none}
html.csw-skin #cbox:focus-within{border-color:var(--brand);box-shadow:0 0 0 3px color-mix(in srgb,var(--brand) 14%,transparent)}
html.csw-skin #tx{font-size:15px}
html.csw-skin #send{background:var(--k-gold);border-color:var(--k-gold);color:var(--k-goldfg);font-weight:700;font-size:14.5px;padding:9px 22px;border-radius:8px}
html.csw-skin #send:hover{background:var(--k-gold2)}
html.csw-skin .btn{border-radius:8px}

/* ---- info member: daftar rata, bukan kotak di dalam kotak ---- */
html.csw-skin .info .side{background:var(--panel);padding:16px;gap:14px}
html.csw-skin .info .side .card{border-radius:0}

/* ---- Cek WD / Cek TO ---- */
html.csw-skin #csw-wd-cek{background:var(--panel)!important;color:var(--fg)!important;border-bottom:1px solid var(--line);padding:8px 16px!important;font-size:13px!important}
html.csw-skin #csw-wd-cek button[data-act]{background:var(--panel)!important;color:var(--brand)!important;border:1.5px solid var(--brand)!important;border-radius:8px!important;padding:5px 13px!important;font-weight:700!important}
html.csw-skin #csw-wd-cek button[data-act]:hover{background:var(--brand)!important;color:var(--brandfg)!important}
html.csw-skin #csw-wd-cek button[data-a]{border-radius:8px!important}
html.csw-skin #csw-wd-id{background:var(--soft)!important;color:var(--fg)!important;border-color:transparent!important;border-radius:8px!important;height:30px!important;width:118px!important}
html.csw-skin #csw-wd-cek .res [style*="#4ade80"],html.csw-skin #csw-wd-cek .res [style*="#bbf7d0"]{color:var(--ok)!important}
html.csw-skin #csw-wd-cek .res [style*="#ff6b6b"],html.csw-skin #csw-wd-cek .res [style*="#ffb3b3"]{color:var(--bad)!important}
html.csw-skin #csw-wd-cek .res [style*="#fbbf24"],html.csw-skin #csw-wd-cek .res [style*="#fde68a"]{color:var(--warn)!important}
html.csw-skin #csw-wd-cek .res [style*="#aaa"],html.csw-skin #csw-wd-cek .res [style*="#ddd"]{color:var(--mut)!important}
html.csw-skin #csw-wd-badge{display:none}

html.csw-skin #csw-native .sw[aria-checked=true],html.csw-skin .sw.on{background:var(--ok)}
html.csw-skin #csw-native input{border-color:var(--line)}
html.csw-skin .lsp{border-radius:10px;width:270px}
html.csw-skin .box{border-radius:12px}
html.csw-skin .tbl,html.csw-skin .pg .card{border-radius:8px}
html.csw-skin th{text-transform:none;letter-spacing:0;font-size:12.5px}

/* ---- penyesuaian ---- */
html.csw-skin #list .lbody{padding:0!important}
html.csw-skin #list .it .tm.red,html.csw-skin #list .it .tm.blue{font-size:16px!important;font-weight:700!important;background:none!important;padding:0!important;line-height:1.2}
html.csw-skin #list .it .tm.red{color:var(--bad)!important}html.csw-skin #list .it .tm.blue{color:var(--brand2)!important}
html.csw-skin #list .it{border-radius:0!important;margin:0!important}
html.csw-skin #list .it .av{width:38px!important;height:38px!important}
html.csw-skin #send{padding:0 22px!important;display:inline-flex;align-items:center;justify-content:center}
html.csw-skin #chat .msg.agent.auto,html.csw-skin #chat .msg.bot,html.csw-skin #chat .msg.agent.bot,html.csw-skin .arbody .msg.agent.auto,html.csw-skin .arbody .msg.bot,html.csw-skin .arbody .msg.agent.bot{background:#dfe4ee!important;color:#28304a!important}
html.csw-skin.csw-skin-d #chat .msg.agent.auto,html.csw-skin.csw-skin-d #chat .msg.bot,html.csw-skin.csw-skin-d #chat .msg.agent.bot,html.csw-skin.csw-skin-d .arbody .msg.agent.auto,html.csw-skin.csw-skin-d .arbody .msg.bot,html.csw-skin.csw-skin-d .arbody .msg.agent.bot{background:#2c3347!important;color:#dfe4f4!important}
html.csw-skin .info .side>*{background:transparent!important;padding:0!important;box-shadow:none!important}
html.csw-skin .snav .nb:not(:empty){min-width:17px;padding:0 3px}
html.csw-skin .lsp{max-height:min(84vh,660px)}
html.csw-skin #list .it{grid-template-columns:38px minmax(0,1fr) auto!important;gap:11px!important;padding:11px 14px 11px 16px!important}

/* ==== 2.4.0 layar chat: susunan baru (bukan cuma warna) ==== */
html.csw-skin{--cv:#f4eef0;--lst:#fbf8f9;--card:#fff;--ring:rgba(134,32,58,.18);--sh1:0 1px 2px rgba(52,16,26,.07),0 3px 10px rgba(52,16,26,.05);
  --ag1:#9a2c4a;--ag2:#6c1a30;--agfg:#fff;--botbg:#e9e4f0;--botfg2:#3a3150;--redbg:#fdeceb;--bluebg:#e9f0fb}
html.csw-skin.csw-skin-d{--cv:#17141a;--lst:#1a171d;--card:#232027;--ring:rgba(239,191,95,.22);--sh1:0 1px 2px rgba(0,0,0,.35);
  --ag1:#80223b;--ag2:#59152a;--agfg:#fff3f5;--botbg:#2a2c3b;--botfg2:#dcdff2;--redbg:#3a1f22;--bluebg:#1f2a3c}

/* --- daftar chat: baris tiket, timer jadi pil, auto-reply jadi lencana di avatar --- */
html.csw-skin .listc{background:var(--lst)}
html.csw-skin .listc .bar{padding:12px 12px 8px}
html.csw-skin #q.search{background:var(--card);border:1px solid var(--line);border-radius:12px;height:40px}
html.csw-skin #csw-bar{margin:2px 12px 8px!important}
html.csw-skin #csw-bar .csw-need{border-radius:12px;text-align:left;padding:11px 14px;display:flex;align-items:center;gap:8px}
html.csw-skin #csw-bar .csw-need.red{background:var(--redbg);color:var(--bad);box-shadow:inset 0 0 0 1px color-mix(in srgb,var(--bad) 30%,transparent)}
html.csw-skin .listc .grp{padding:10px 18px 6px;font-size:12.5px;color:var(--mut);font-weight:700;letter-spacing:.02em}
html.csw-skin .listc .grp .gn{background:var(--soft);border-radius:999px;padding:1px 8px;color:var(--fg)}
html.csw-skin #list .lbody{padding:0 8px 12px!important}
html.csw-skin #list .it{margin:0 0 2px!important;border:0!important;border-radius:14px!important;background:transparent;padding:10px 12px!important;min-height:64px;
  grid-template-columns:46px minmax(0,1fr) auto!important;gap:12px!important;align-items:center}
html.csw-skin #list .it::before{display:none}
html.csw-skin #list .it:hover{background:color-mix(in srgb,var(--card) 70%,transparent)}
html.csw-skin #list .it.on{background:var(--card)!important;box-shadow:var(--sh1)!important}
html.csw-skin #list .it.on::after{content:"";position:absolute;left:-8px;top:14px;bottom:14px;width:4px;border-radius:0 4px 4px 0;background:var(--brand)}
html.csw-skin #list .it[data-csw=red]:not(.on){background:transparent}
html.csw-skin #list .it .av{width:46px!important;height:46px!important;border-radius:50%!important;font-size:17px;box-shadow:0 0 0 2.5px var(--lst),0 0 0 4.5px transparent}
html.csw-skin #list .it[data-csw=red] .av{box-shadow:0 0 0 2.5px var(--lst),0 0 0 4.5px var(--bad)}
html.csw-skin #list .it[data-csw=blue] .av{box-shadow:0 0 0 2.5px var(--lst),0 0 0 4.5px var(--brand2)}
html.csw-skin #list .it.on .av{--lst:var(--card)}
html.csw-skin #list .it .nm{font-size:14.5px;font-weight:700;display:block}
html.csw-skin #list .it .ls{font-size:13px;color:var(--mut);margin-top:2px}
html.csw-skin #list .it .csw-ar{position:absolute;left:44px;top:42px;width:20px;height:20px;border-radius:50%;border:2.5px solid var(--lst);background:var(--soft);margin:0;z-index:1;font-size:0}
html.csw-skin #list .it.on .csw-ar{border-color:var(--card)}
html.csw-skin #list .it .csw-ar[aria-checked=true]{background:var(--ok)}
html.csw-skin #list .it .csw-ar[aria-checked=true]::after{content:"";position:absolute;inset:4px 3px;border:solid #fff;border-width:0 0 2px 2px;transform:rotate(-45deg) translate(1px,-1px);height:4px}
html.csw-skin #list .it .rt{display:flex;flex-direction:column;align-items:flex-end;gap:5px}
html.csw-skin #list .it .tm.red,html.csw-skin #list .it .tm.blue{font-size:13.5px!important;font-weight:800!important;padding:3px 9px!important;border-radius:999px;line-height:1.2;font-variant-numeric:tabular-nums}
html.csw-skin #list .it .tm.red{background:var(--redbg)!important}html.csw-skin #list .it .tm.blue{background:var(--bluebg)!important}
html.csw-skin #list .it .tm:not(.red):not(.blue){color:var(--mut);font-weight:600}
html.csw-skin #list .it .un{background:var(--brand);color:var(--brandfg);border-radius:999px;font-weight:800;min-width:20px;text-align:center}

/* --- kepala chat --- */
html.csw-skin .chatc>.bar{background:var(--card);border-bottom:1px solid var(--line);min-height:64px;padding:10px 18px;gap:12px}
html.csw-skin .chatc>.bar .av{width:42px;height:42px;border-radius:50%!important;font-size:17px}
html.csw-skin .chatc .hnm{font-size:18px;font-weight:800;letter-spacing:-.01em}
html.csw-skin .chatc>.bar .btn{border-radius:12px;border-color:var(--line)}
html.csw-skin #csw-wd-cek{background:var(--card)!important;border-bottom:1px solid var(--line);padding:0 18px 10px!important}
html.csw-skin #csw-wd-cek button[data-act],html.csw-skin #csw-wd-cek button[data-a]{border-radius:10px!important;border:1px solid var(--line)!important;background:var(--soft)!important;color:var(--fg)!important;padding:6px 14px!important;font-weight:700!important}
html.csw-skin #csw-wd-cek button[data-act]:hover{background:var(--brand)!important;border-color:var(--brand)!important;color:var(--brandfg)!important}
html.csw-skin #csw-wd-cek .dk-wal{border-color:color-mix(in srgb,var(--bad) 35%,var(--line))!important;color:var(--bad)!important;background:var(--redbg)!important}
html.csw-skin #csw-wd-id{border-radius:10px!important;background:var(--card)!important;border:1px solid var(--line)!important;padding:0 12px!important;height:32px!important}

/* --- isi chat: jam di dalam gelembung, ekor gelembung, pemisah hari --- */
html.csw-skin #chat{background:var(--cv);padding:18px 28px 10px}
html.csw-skin #chat .dday span{background:var(--card);color:var(--mut);border-radius:999px;padding:4px 14px;font-size:12px;font-weight:700;box-shadow:var(--sh1)}
html.csw-skin #chat .gtm{display:none!important}
html.csw-skin #chat .gnm{font-size:12px;font-weight:700;color:var(--mut);margin-top:12px}
html.csw-skin #chat .gnm.member{color:var(--brand)}
html.csw-skin #chat .msg{position:relative;border-radius:18px;line-height:1.45;box-shadow:var(--sh1);max-width:min(560px,76%);padding:8px 12px 8px 14px;font-size:14.5px;margin-top:3px}
html.csw-skin #chat .msg .mt{display:inline-flex!important;align-items:center;gap:3px;float:right;margin:7px -2px -3px 12px;font-size:11px;opacity:.65;position:static!important;visibility:visible!important;background:none!important;color:inherit!important;padding:0!important}
/* 2.4.5: double-click / blok isi pesan -> jam nggak ikut keblok & ke-copy */
html.csw-skin #chat .msg .mt{-webkit-user-select:none;user-select:none}
html.csw-skin #chat .msg .mt .tk svg{width:14px;height:14px}
html.csw-skin #chat .msg.member{background:var(--card);border:0;color:var(--themfg)}
html.csw-skin #chat .msg.member.g-one,html.csw-skin #chat .msg.member.g-last{border-bottom-left-radius:5px}
html.csw-skin #chat .msg.member.g-first,html.csw-skin #chat .msg.member.g-mid{border-bottom-left-radius:8px}
html.csw-skin #chat .msg.member.g-mid,html.csw-skin #chat .msg.member.g-last{border-top-left-radius:8px}
html.csw-skin #chat .msg.agent{background:linear-gradient(150deg,var(--ag1),var(--ag2));color:var(--agfg)}
html.csw-skin #chat .msg.agent.g-one,html.csw-skin #chat .msg.agent.g-last{border-bottom-right-radius:5px}
html.csw-skin #chat .msg.agent.g-first,html.csw-skin #chat .msg.agent.g-mid{border-bottom-right-radius:8px}
html.csw-skin #chat .msg.agent.g-mid,html.csw-skin #chat .msg.agent.g-last{border-top-right-radius:8px}
html.csw-skin #chat .msg.agent a{color:#ffd98a}
html.csw-skin #chat .msg.agent.auto,html.csw-skin #chat .msg.bot,html.csw-skin #chat .msg.agent.bot{background:var(--botbg)!important;color:var(--botfg2)!important}
html.csw-skin #chat .fbx{border:0;border-radius:16px;box-shadow:var(--sh1);background:var(--card);border-top:4px solid var(--k-gold);max-width:420px;margin:6px auto 10px}
html.csw-skin #chat .fbx .ft{color:var(--mut)}

/* --- kotak balas: kartu melayang, tombol bulat --- */
html.csw-skin .comp{background:var(--cv);border-top:0;padding:6px 22px 18px}
html.csw-skin #cbox{background:var(--card);border:1px solid var(--line);border-radius:20px;box-shadow:0 8px 26px rgba(52,16,26,.09);padding:4px 6px 6px}
html.csw-skin #cbox:focus-within{border-color:var(--ring);box-shadow:0 8px 26px rgba(52,16,26,.09),0 0 0 3px color-mix(in srgb,var(--brand) 12%,transparent)}
html.csw-skin #tx{padding:10px 12px!important}
html.csw-skin .ctool .tb{border-radius:50%;width:34px;height:34px}
html.csw-skin .ctool .tb:hover{background:var(--soft)}
html.csw-skin .mdb{border-radius:999px!important}
html.csw-skin #send{border-radius:999px!important;background:var(--brand);color:var(--brandfg);border:0;min-width:104px;height:38px;box-shadow:0 4px 12px color-mix(in srgb,var(--brand) 35%,transparent)}
html.csw-skin #send:hover{filter:brightness(1.08)}

/* --- kolom member: kartu profil --- */
html.csw-skin .info .side .cu-hd{margin:-16px -16px 6px;padding:22px 16px 16px;background:linear-gradient(160deg,color-mix(in srgb,var(--brand) 14%,var(--panel)),var(--panel) 75%)}
html.csw-skin .info .side .cu-hd .av{width:54px;height:54px;border-radius:50%;font-size:21px;box-shadow:0 0 0 3px var(--panel)}
html.csw-skin .info .side .cu-nm{font-size:18px;font-weight:800}
html.csw-skin .info .side .cu-sec{background:var(--soft)!important;border-radius:14px;padding:12px 14px!important;margin-top:10px;border:0}
html.csw-skin .info .side .cu-st{font-size:12.5px;font-weight:800;color:var(--mut);margin-bottom:4px}
html.csw-skin .info .side .cu-li{border:0!important;padding:5px 0}
html.csw-skin .info .side .cu-li b{font-weight:500;color:var(--mut)}
html.csw-skin .info .side .cu-li span{font-weight:700}
@media (prefers-reduced-motion:no-preference){html.csw-skin #list .it{transition:background .12s,box-shadow .12s}}
html.csw-skin #list .it .csw-ar{width:22px;height:22px;left:42px;top:40px;cursor:pointer}
html.csw-skin #list .it .csw-ar[aria-checked=false]{background:var(--card);box-shadow:inset 0 0 0 1.5px var(--mut)}
html.csw-skin #list .it .csw-ar[aria-checked=false]:hover{background:color-mix(in srgb,var(--ok) 35%,var(--soft))}
html.csw-skin .info .side .cu-form{background:var(--card);border-radius:10px;padding:4px 10px}
html.csw-skin #csw-wd-cek>*:not(.res){flex-shrink:0}html.csw-skin #csw-wd-cek .res{flex:1 1 0;min-width:0;white-space:nowrap}
html.csw-skin #csw-wd-cek{overflow-x:auto!important;scrollbar-width:none}html.csw-skin #csw-wd-id{width:92px!important}@media (max-width:1400px){html.csw-skin #csw-wd-cek button[data-act],html.csw-skin #csw-wd-cek button[data-a]{padding:6px 10px!important}}

/* ---- layar baru: tab kanan, Response, Setting (warna ikut variabel panel) ---- */
#dk-acc{border:1px solid var(--line);border-radius:8px;font-size:11px}
html:not(.csw-skin) #dk-acc{display:none}
#dk-tabs{display:flex;gap:2px;padding:10px 12px 0;border-bottom:1px solid var(--line);background:var(--panel);flex:none}
#dk-tabs [data-t]{border:0;background:none;padding:9px 10px 10px;font-weight:600;font-size:13.5px;color:var(--mut);border-bottom:3px solid transparent;margin-bottom:-1px}
#dk-tabs [data-t]:hover{color:var(--fg)}
#dk-tabs [aria-selected=true]{color:var(--fg);border-bottom-color:var(--brand)}
.dk-x{margin-left:auto;border:0;background:none;width:34px;height:34px;border-radius:8px;color:var(--mut);font-size:14px}.dk-x:hover{background:var(--soft);color:var(--fg)}
@media (min-width:1101px){#dk-tabs .dk-x{display:none}}
.info[data-tab] .sclose{display:none!important}
.info:not([data-tab=member]) #side,.info:not([data-tab=bo]) #dk-bo,.info:not([data-tab=rk]) #dk-rk,.info:not([data-tab=rs]) #dk-rs{display:none!important}
.info #side{flex:1;min-height:0}
.dk-pane{flex:1;min-height:0;overflow-y:auto;padding:14px 16px 20px}
.dk-pane h4,#dk-set-rs h4{margin:16px 0 8px;font-size:13.5px}.dk-pane h4 b{font-weight:600;color:var(--mut)}
.dk-ket{color:var(--mut);font-size:13px;line-height:1.5;margin:0 0 10px;max-width:62ch}.dk-kosong{color:var(--mut);font-size:13px;margin:10px 0}
.dk-err,.bad{color:var(--bad)}.dk-err{font-size:13px;margin:10px 0;overflow-wrap:anywhere}.dk-err:empty{margin:0}
.dk-net{display:flex;align-items:center;gap:8px;margin:0 0 12px;font-size:13px;color:var(--mut)}.dk-net span{flex:1;min-width:0;overflow-wrap:anywhere}
.dk-net i{width:9px;height:9px;border-radius:50%;background:var(--bad);flex:none}.dk-net i.ok{background:var(--ok)}
.dk-net button{border:0;background:none;color:var(--brand);font-weight:700;padding:4px}
.dk-btn,.dk-btn2{border-radius:8px;padding:8px 14px;font-weight:700;font-size:13.5px;border:1.5px solid var(--brand);background:var(--brand);color:var(--brandfg)}
.dk-btn2{background:none;border-color:var(--line);color:var(--fg)}.dk-btn2:hover{background:var(--soft)}.dk-btn:hover{filter:brightness(1.08)}.dk-full{width:100%;margin-top:12px}
.dk-2{display:grid;grid-template-columns:1fr 1fr;gap:8px}
#dk-bo section{border-top:1px solid var(--line);margin-top:16px}
#dk-bo dl{display:grid;grid-template-columns:96px minmax(0,1fr);gap:6px 10px;margin:10px 0;font-size:13.5px}#dk-bo dt{color:var(--mut)}#dk-bo dd{margin:0;font-weight:600;overflow-wrap:anywhere}
.dk-big{font-size:21px;font-weight:700;margin:4px 0 8px;letter-spacing:-.01em}.dk-big.ok{color:var(--ok)}.dk-big.warn{color:var(--warn)}
.dk-bar{height:9px;border-radius:5px;background:var(--soft);overflow:hidden}.dk-bar i{display:block;height:100%;background:var(--brand)}
.dk-chips{display:grid;grid-template-columns:repeat(auto-fill,minmax(124px,1fr));gap:7px}
.dk-chip{display:flex;flex-direction:column;align-items:flex-start;gap:1px;text-align:left;padding:8px 11px;border-radius:8px;border:1px solid var(--line);border-left:4px solid var(--ok);background:var(--panel);color:var(--fg)}
.dk-chip b{font-size:13px}.dk-chip span{font-size:12px;color:var(--ok)}.dk-chip:hover{background:var(--soft)}
.dk-chip.mati{border-left-color:var(--bad);background:color-mix(in srgb,var(--bad) 8%,var(--panel))}.dk-chip.mati span,.dk-chip.hapus span{color:var(--bad)}.dk-chip.hapus{border-left-color:var(--line)}
.dk-add{display:flex;gap:6px;margin:12px 0 0;flex-wrap:wrap}.dk-add input{flex:1;min-width:120px}
#dk-rs>[data-atur],#dk-set-rs>[data-atur]{margin-top:12px}
.dk-prev{white-space:pre-wrap;overflow-wrap:anywhere;margin:0;padding:11px 13px;border-radius:8px;background:var(--me);color:var(--mefg);font:13px/1.5 inherit;font-family:inherit;max-height:260px;overflow-y:auto}
#csw-ar-panel{position:fixed;inset:0;z-index:60;display:grid;place-items:center;padding:20px;background:rgba(20,8,12,.5)}
#csw-ar-panel button,.dk-pane button,#dk-tabs button{cursor:pointer;font-family:inherit}
#csw-ar-panel button:focus-visible,.dk-pane button:focus-visible,#dk-tabs button:focus-visible{outline:2px solid var(--brand2);outline-offset:2px}
.dk-box{position:relative;display:grid;grid-template-columns:196px minmax(0,1fr);width:min(900px,100%);height:min(700px,100%);background:var(--panel);color:var(--fg);border-radius:14px;overflow:hidden;box-shadow:0 24px 70px rgba(20,8,12,.4)}
.dk-nav{background:var(--k-rail,#16252b);color:#fff;padding:18px 10px 14px;display:flex;flex-direction:column;gap:2px;overflow-y:auto}
.dk-nav>b{font-size:16px;padding:0 10px 12px}
.dk-nav button{border:0;background:none;color:var(--k-ink,#d5e0e3);text-align:left;padding:9px 11px;border-radius:8px;font-weight:600;font-size:14px}
.dk-nav button:hover{background:rgba(255,255,255,.08)}.dk-nav button[aria-current=true]{background:var(--k-gold,#1d9c8e);color:var(--k-goldfg,#fff)}
#ar-conn{margin-top:auto;padding:12px 10px 0;font-size:12px;line-height:1.5;color:var(--k-ink,#d5e0e3);white-space:pre-line}
.dk-box>.dk-x{position:absolute;top:12px;right:12px;z-index:2}
#ar-body{overflow-y:auto;padding:22px 28px 28px;font-size:14px}
#ar-body h3{margin:0 40px 16px 0;font-size:20px}#ar-body h3 small{font-size:13px;font-weight:500;color:var(--mut)}
#ar-body input:not([type=checkbox]):not([type=radio]),#ar-body select,#ar-body textarea,.dk-add input,.dk-add select{border:1px solid var(--line);border-radius:8px;background:var(--panel);color:var(--fg);padding:8px 10px;font:inherit;font-size:14px}
#ar-body input:focus,#ar-body select:focus,#ar-body textarea:focus,.dk-add input:focus{outline:2px solid var(--brand);outline-offset:-1px}
#ar-body input[type=number]{width:66px}#ar-body input[type=checkbox],#ar-body input[type=radio]{width:18px;height:18px;margin:0;accent-color:var(--brand);flex:none}
.dk-f{display:block;margin:0 0 14px}.dk-f>span{display:block;font-weight:600;margin-bottom:5px}.dk-f>input,.dk-f>textarea,.dk-f>select{width:100%;max-width:560px}.dk-f>textarea{resize:vertical;line-height:1.5;max-width:none}
.dk-c{display:flex;align-items:center;gap:10px;margin:0 0 12px}.dk-row{display:flex;align-items:center;flex-wrap:wrap;gap:10px 16px;margin:4px 0 14px}.dk-row .dk-c{margin:0}
.dk-slot{display:grid;grid-template-columns:64px auto auto auto 1fr;align-items:center;gap:8px 14px;padding:13px 0;border-top:1px solid var(--line)}
.dk-slot input[type=number]{width:60px!important}.dk-slot input[data-s=tag]{width:120px}.dk-slot .dk-btn2{justify-self:end;padding:6px 11px}
.dk-slot p{grid-column:1/-1;margin:0;white-space:pre-wrap;color:var(--mut);font-size:13px;line-height:1.5;max-height:84px;overflow-y:auto}.dk-slot p.bad{color:var(--bad)}
.dk-slot.kini>b{color:var(--brand)}.dk-slot.kini>b::after{content:" \\2022"}
.dk-o{display:flex;gap:12px;align-items:flex-start;padding:12px 14px;border:1px solid var(--line);border-radius:10px;margin-bottom:8px;cursor:pointer}.dk-o:has(:checked){border-color:var(--brand);background:var(--tint)}
.dk-o span{color:var(--mut);font-size:13px}.dk-o b{display:block;color:var(--fg);font-size:14px}
#dk-ck-box{padding:14px 0 4px}#dk-bo-st.ok{color:var(--ok);font-weight:700}#dk-bo-st{overflow-wrap:anywhere;flex:1 1 220px}
#ar-body details{margin:12px 0}#ar-body summary{cursor:pointer;font-weight:600;padding:4px 0}
#ar-log{white-space:pre-wrap;background:var(--soft);border-radius:8px;padding:12px;min-height:160px;margin:0;font:12.5px/1.6 ui-monospace,Consolas,monospace}
#ar-body #ar-exp [style]{color:inherit!important;background:none!important}#ar-body #ar-exp input[type=date]{border:1px solid var(--line)!important;padding:7px 9px!important}
#ar-body #ar-exp button{border:1px solid var(--line)!important;border-radius:8px!important;padding:8px 13px!important}#ar-body #ar-exp #exp-go{background:var(--brand)!important;color:var(--brandfg)!important}#ar-body #ar-exp hr,#ar-body #ar-exp summary{display:none}#ar-body #ar-exp label{display:inline-flex;gap:9px;margin:6px 0}
html[data-csw-site="mega"] #list .lbody{display:flex;flex-direction:column}html[data-csw-site="mega"] #list .lbody>.it{flex:none}
html.csw-skin #csw-wd-cek .dk-wal{margin-left:auto}
@media (max-width:760px){.dk-box{grid-template-columns:1fr;grid-template-rows:auto 1fr}.dk-nav{flex-direction:row;overflow-x:auto;padding:8px 48px 8px 8px}.dk-nav>b,#ar-conn{display:none}.dk-nav button{white-space:nowrap}#ar-body{padding:16px}.dk-slot{grid-template-columns:1fr 1fr}}
#dk-sp-st{margin:0 0 14px;padding:10px 13px;border-radius:8px;font-weight:600;background:var(--soft)}#dk-sp-st.ok{color:var(--ok)}
#dk-rk input,#dk-rk select,#dk-rk textarea{width:100%;border:1px solid var(--line);border-radius:8px;background:var(--panel);color:var(--fg);padding:8px 10px;font:inherit;font-size:14px}
#dk-rk input:focus,#dk-rk select:focus,#dk-rk textarea:focus{outline:2px solid var(--brand);outline-offset:-1px}
#dk-rk .dk-f{margin-bottom:10px;font-size:13.5px}.dk-rk2{display:grid;grid-template-columns:1fr 1.25fr;gap:8px;margin-top:14px}#dk-rk .dk-full{margin-top:2px}
#dk-rk-h section{border-top:1px solid var(--line);margin-top:16px}#dk-rk .dk-big{overflow-wrap:anywhere}

/* ---- 2.3.0 BO & Transaksi ---- */
.bo-ov{position:fixed;inset:0;z-index:58;display:grid;padding:68px 18px 18px;background:rgba(24,10,15,.55)}.bo-ov[hidden]{display:none}
.bo-w{display:flex;flex-direction:column;min-height:0;min-width:0;width:min(1240px,100%);margin:0 auto;background:var(--bg);color:var(--fg);border-radius:16px;overflow:hidden;box-shadow:0 28px 80px rgba(24,10,15,.45)}
.bo-w button{cursor:pointer;font-family:inherit}.bo-w button:focus-visible{outline:2px solid var(--brand2);outline-offset:2px}.bo-w button:disabled{opacity:.45;cursor:not-allowed}
.bo-hd{display:flex;align-items:center;gap:12px;padding:12px 14px 12px 18px;background:var(--k-rail);color:#fff;flex:none;flex-wrap:wrap}
.bo-judul{font-size:17px;margin-right:4px}
.bo-hd form{display:flex;gap:8px;flex:1 1 420px;max-width:620px}
.bo-hd input,.bo-hd select{border:0;border-radius:9px;padding:10px 13px;font:inherit;font-size:15px;background:#fff;color:#1e1b20}
.bo-hd input{flex:1;min-width:0}.bo-hd input:focus,.bo-hd select:focus{outline:3px solid var(--k-gold);outline-offset:0}.bo-hd input:disabled{background:#e9e4e6;color:#6b6470}
.bo-hd .dk-btn{background:var(--k-gold);border-color:var(--k-gold);color:var(--k-goldfg);padding:0 20px}
.bo-saran{border:1px dashed rgba(255,255,255,.45);background:none;color:var(--k-ink);border-radius:999px;padding:6px 12px;font-size:13px}.bo-saran:hover{background:var(--k-rail2);color:#fff}.bo-saran b{color:#fff}
.bo-st{flex:1 1 160px;min-width:0;font-size:13.5px;font-weight:600;color:var(--k-ink);overflow-wrap:anywhere}.bo-st.ok{color:#9be3b6}.bo-st.bad{color:#ffb1a8}
.bo-hd .dk-x{color:var(--k-ink);margin-left:auto}.bo-hd .dk-x:hover{background:var(--k-rail2);color:#fff}
.bo-isi{overflow-y:auto;padding:18px 20px 26px;min-height:0;flex:1}
.bo-kosong{max-width:520px;margin:40px auto;text-align:center;color:var(--mut)}.bo-kosong h3{color:var(--fg);font-size:19px;margin:0 0 8px}.bo-kosong .dk-ket{margin:6px auto}
.bo-p{display:flex;flex-wrap:wrap;gap:8px;justify-content:center;margin-top:12px}.bo-p .dk-btn2{font-weight:500;background:var(--panel)}
.bo-top{display:flex;align-items:flex-start;gap:16px;padding:18px;border-radius:14px;background:var(--panel);border:1px solid var(--line)}
.bo-top.kena{border-color:var(--bad);box-shadow:inset 5px 0 0 var(--bad)}
.bo-av{width:54px;height:54px;border-radius:14px;display:grid;place-items:center;background:var(--k-rail);color:var(--k-gold);font-size:24px;font-weight:700;flex:none}
.bo-nm{flex:1;min-width:0}.bo-nm h2{margin:0;font-size:24px;letter-spacing:-.01em;overflow-wrap:anywhere}.bo-nm>p{margin:2px 0 10px;color:var(--mut);font-size:14px}
.bo-bs{display:flex;flex-wrap:wrap;gap:6px}
.bo-b{display:inline-block;padding:3px 10px;border-radius:999px;font-size:12.5px;font-weight:700;background:var(--soft);color:var(--fg);white-space:nowrap}
.bo-b.ok{background:color-mix(in srgb,var(--ok) 14%,var(--panel));color:var(--ok)}.bo-b.bad{background:color-mix(in srgb,var(--bad) 14%,var(--panel));color:var(--bad)}
.bo-b.warn{background:color-mix(in srgb,var(--warn) 16%,var(--panel));color:var(--warn)}.bo-b.lv{background:color-mix(in srgb,var(--k-gold) 28%,var(--panel));color:var(--fg)}
.bo-ak{display:flex;flex-direction:column;align-items:flex-end;gap:8px;flex:none}.bo-ak a{color:var(--brand);font-weight:600;font-size:13.5px}
.bo-ban{margin:10px 0 0;padding:11px 14px;border-radius:10px;background:var(--bad);color:#fff;font-weight:600;font-size:14px}
.bo-kpi{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:10px;margin:14px 0}
.bo-kpi>div{background:var(--panel);border:1px solid var(--line);border-radius:12px;padding:11px 14px;min-width:0}.bo-kpi span{display:block;font-size:12.5px;color:var(--mut)}
.bo-kpi b{display:block;font-size:19px;margin-top:2px;font-variant-numeric:tabular-nums;overflow-wrap:anywhere}.bo-kpi b.ok,.tx-sum b.ok,.bo-tb .ok{color:var(--ok)}.bo-kpi b.bad,.tx-sum b.bad,.bo-tb .bad{color:var(--bad)}.tx-sum b.warn,.bo-tb .warn{color:var(--warn)}
.bo-a{display:flex;flex-wrap:wrap;gap:8px}.bo-a .dk-btn2{background:var(--panel)}
.bo-y{margin-top:12px;padding:14px 16px 4px;border:1.5px solid var(--brand);border-radius:12px;background:var(--tint)}.bo-y h4{margin:0 0 10px;font-size:15px;font-weight:500}
.bo-w .dk-f input{width:100%;max-width:420px;border:1px solid var(--line);border-radius:8px;background:var(--panel);color:var(--fg);padding:8px 10px;font:inherit}
.bo-tabs{display:flex;gap:2px;margin:18px 0 0;border-bottom:1px solid var(--line);overflow-x:auto}
.bo-tabs button{border:0;background:none;padding:10px 14px;font-weight:600;font-size:14px;color:var(--mut);border-bottom:3px solid transparent;margin-bottom:-1px;white-space:nowrap}
.bo-tabs button:hover{color:var(--fg)}.bo-tabs [aria-selected=true]{color:var(--fg);border-bottom-color:var(--brand)}
.bo-pane{padding-top:14px;display:grid;grid-template-columns:repeat(auto-fill,minmax(340px,1fr));gap:12px;align-items:start}.bo-pane>:not(.bo-sek){grid-column:1/-1}
.bo-sek{background:var(--panel);border:1px solid var(--line);border-radius:12px;padding:12px 16px}.bo-sek h4{margin:0 0 8px;font-size:14px}
.bo-sek dl{display:grid;grid-template-columns:minmax(110px,42%) minmax(0,1fr);gap:7px 12px;margin:0;font-size:13.5px}.bo-sek dt{color:var(--mut)}.bo-sek dd{margin:0;font-weight:600;overflow-wrap:anywhere}.bo-sek dd.warn{color:var(--warn)}
.bo-rk{display:grid;gap:8px}.bo-rk>div{display:grid;grid-template-columns:80px 120px minmax(150px,auto) minmax(0,1fr) auto auto;align-items:center;gap:12px;padding:11px 14px;background:var(--panel);border:1px solid var(--line);border-radius:12px;font-size:14px}
.bo-rk>div.mati{opacity:.65}.bo-rk code{font:700 16px/1.3 inherit;font-family:inherit;font-variant-numeric:tabular-nums;letter-spacing:.02em}.bo-j{font-size:12px;color:var(--mut)}.bo-rk .dk-btn2{padding:5px 10px}
.bo-note{white-space:pre-wrap;margin:0;padding:12px 14px;background:var(--panel);border:1px solid var(--line);border-radius:12px;font:inherit;font-size:14px}
.bo-riw{list-style:none;margin:0;padding:0}.bo-riw li{padding:8px 0;border-bottom:1px solid var(--line);font-size:13.5px}.bo-riw span{color:var(--mut);margin-right:10px;font-variant-numeric:tabular-nums}.bo-riw i{color:var(--mut);font-style:normal}
.bo-tb{width:100%;border-collapse:collapse;font-size:13px;background:var(--panel)}.bo-tb th{position:sticky;top:0;background:var(--soft);text-align:left;padding:9px 10px;font-size:12.5px;white-space:nowrap;z-index:1}
.bo-tb td{padding:9px 10px;border-top:1px solid var(--line);vertical-align:top;overflow-wrap:anywhere}.bo-tb .n{text-align:right;white-space:nowrap;font-weight:700;font-variant-numeric:tabular-nums}.bo-tb .w{white-space:nowrap;font-variant-numeric:tabular-nums}
.bo-tb small{display:block;color:var(--mut);font-size:11.5px}.bo-tb .nt{max-width:260px;color:var(--mut)}.bo-tb tbody tr:hover td{background:var(--hov)}
.tx-f{display:flex;flex-wrap:wrap;align-items:center;gap:8px 14px;padding:10px 18px;background:var(--panel);border-bottom:1px solid var(--line);font-size:13.5px;flex:none}
.tx-f input,.tx-f select,.tx-sr input{border:1px solid var(--line);border-radius:8px;background:var(--panel);color:var(--fg);padding:7px 9px;font:inherit;font-size:13.5px}
.tx-seg{display:inline-flex;border:1px solid var(--line);border-radius:9px;overflow:hidden}.tx-seg button{border:0;background:var(--panel);color:var(--fg);padding:7px 12px;font-size:13px;font-weight:600}
.tx-seg button+button{border-left:1px solid var(--line)}.tx-seg [aria-pressed=true]{background:var(--k-rail);color:#fff}
.tx-sum{display:flex;flex-wrap:wrap;gap:10px;margin-bottom:12px}.tx-sum>div{background:var(--panel);border:1px solid var(--line);border-radius:12px;padding:9px 14px;min-width:120px}
.tx-sum span{display:block;font-size:12px;color:var(--mut)}.tx-sum b{font-size:18px;font-variant-numeric:tabular-nums}.tx-sr{margin-left:auto;align-self:center}.tx-sr input{width:220px}
.tx-tb{border:1px solid var(--line);border-radius:12px;overflow:auto;max-height:calc(100vh - 330px)}
.tx-u,.tx-id{border:0;background:none;padding:0;color:var(--brand);font:inherit;font-weight:700;text-align:left}.tx-id{color:var(--fg);font-weight:500;font-variant-numeric:tabular-nums}.tx-u:hover,.tx-id:hover{text-decoration:underline}
.sibuk .bo-isi{opacity:.6;pointer-events:none}
@media (max-width:1100px){.bo-kpi{grid-template-columns:repeat(3,minmax(0,1fr))}.bo-rk>div{grid-template-columns:1fr 1fr}}
@media (max-width:760px){.bo-ov{padding:8px}.bo-top{flex-wrap:wrap}.bo-ak{flex-direction:row}.bo-kpi{grid-template-columns:1fr 1fr}}
.dk-sub{margin:18px 0 6px;font-size:14px}
.bo-hasil{margin-top:12px;padding:14px 16px;border-radius:12px;background:color-mix(in srgb,var(--ok) 10%,var(--panel));border:1.5px solid color-mix(in srgb,var(--ok) 45%,transparent)}.bo-hasil>div:first-child{display:flex;flex-wrap:wrap;gap:4px 12px;align-items:baseline}.bo-hasil>div:first-child span{color:var(--ok);font-weight:600;font-size:13.5px}.bo-hasil pre{margin:10px 0;padding:10px 12px;border-radius:8px;background:var(--panel);border:1px solid var(--line);font:600 15px/1.5 inherit;font-family:inherit;white-space:pre-wrap}#dk-fmt{width:100%;font:inherit;border:1px solid var(--line);border-radius:8px;padding:8px 10px;background:var(--panel);color:var(--fg)}
/* ==== 2.4.8 susunan baru layar chat: chat jadi lembar utama, profil member di tengah, tab jadi pil. Cuma tampilan ==== */
html.csw-skin{--wall:#f1e9ec;--cv:#fff;--lst:#f1e9ec;--card:#fff;--soft:#f6f0f2;--line:#e6dade;--fill:#f5eff1;--edge:rgba(52,16,26,.08);--rail:#3a0f1c;--lift:0 1px 2px rgba(52,16,26,.05),0 14px 40px rgba(52,16,26,.09)}
html.csw-skin.csw-skin-d{--wall:#120d10;--bg:#120d10;--panel:#1c1519;--cv:#1c1519;--lst:#120d10;--card:#241b20;--fill:#2a2025;--soft:#2a2025;--hov:#221a1e;--line:#372a30;--fg:#f6f0f2;--mut:#ab9ba2;--tint:#2b2118;--edge:rgba(255,235,225,.07);--rail:#1d0a11;--lift:0 18px 50px rgba(0,0,0,.45);--ag1:#8c2745;--ag2:#7a203b}
@media (min-width:761px){
  /* tengah = lembar utama, kiri & kanan menyatu dengan latar */
  html.csw-skin #v-chat{background:var(--wall)}
  html.csw-skin #v-chat>.main{box-sizing:border-box;padding:10px 10px 10px 0;grid-template-columns:300px minmax(0,1fr) 312px}
  html.csw-skin #v-chat>.main.noinfo{grid-template-columns:300px minmax(0,1fr)}
  html.csw-skin #v-chat .col{border:0}
  html.csw-skin #v-chat .listc{background:none}
  html.csw-skin #v-chat .chatc{background:var(--cv)!important;border:1px solid var(--edge);border-radius:24px;box-shadow:var(--lift)}
}
@media (min-width:761px) and (max-width:1100px){html.csw-skin #v-chat>.main,html.csw-skin #v-chat>.main.noinfo{grid-template-columns:270px minmax(0,1fr)}}
@media (min-width:1101px){html.csw-skin #v-chat .info,html.csw-skin #v-chat .info>#dk-tabs,html.csw-skin #v-chat .info>.side,html.csw-skin #v-chat .info>.dk-pane{background:none}}
/* daftar chat */
html.csw-skin #v-chat #q.search{height:44px;border-radius:15px;background:var(--card);border:1px solid var(--edge);padding:0 16px}
html.csw-skin #v-chat #q.search:focus{border-color:var(--brand)}
html.csw-skin #v-chat .listc .grp{font-size:15px;font-weight:700;color:var(--fg);padding:12px 18px 10px}
html.csw-skin #v-chat #list .lbody{padding:0 12px 12px!important}
html.csw-skin #v-chat #list .it{border-radius:18px!important;min-height:72px;padding:12px!important;margin:0 0 4px!important}
html.csw-skin #v-chat #list .it:hover{background:color-mix(in srgb,var(--card) 55%,transparent)}
html.csw-skin #v-chat #list .it.on{background:var(--card)!important;box-shadow:0 0 0 1px var(--edge),0 8px 22px rgba(0,0,0,.12)!important}
html.csw-skin #v-chat #list .it.on::after{left:0;top:22px;bottom:22px;width:3px;border-radius:0 3px 3px 0}
html.csw-skin #v-chat #list .it .av{border-radius:50%!important}
html.csw-skin #v-chat #list .it .nm{font-size:15px}
html.csw-skin #v-chat .lsec.mine>.lbody:empty::after{content:"Belum ada chat masuk\\A Chat baru otomatis muncul di sini.";white-space:pre-line;display:block;padding:26px 16px;border-radius:18px;background:color-mix(in srgb,var(--card) 60%,transparent);color:var(--mut);font-size:13px;line-height:1.6;text-align:center}
html.csw-skin #v-chat .lsec.fold>.lbody:empty::after{display:none}
/* kepala chat + baris alat */
html.csw-skin #v-chat .chatc>#head{height:76px;min-height:76px;background:none;border:0;padding:12px 18px 8px 20px}
html.csw-skin #v-chat .chatc>#head .av{width:46px;height:46px;border-radius:50%!important}
html.csw-skin #v-chat .chatc>#head .hnm{font-size:19px}
html.csw-skin #v-chat .chatc>#head .btn:not(.back){background:var(--fill);border-color:transparent;border-radius:14px;min-width:40px;height:40px}
html.csw-skin #v-chat #csw-wd-cek{margin:0 16px 6px;padding:5px!important;gap:4px!important;border:0;border-radius:16px;background:var(--fill)!important}
html.csw-skin #v-chat #csw-wd-cek button[data-act],html.csw-skin #v-chat #csw-wd-cek button[data-a]{border:0!important;border-radius:12px!important;background:none!important;padding:8px 12px!important}
html.csw-skin #v-chat #csw-wd-cek button[data-act]:hover{background:var(--card)!important;color:var(--fg)!important}
html.csw-skin #v-chat #csw-wd-cek .dk-wal,html.csw-skin #v-chat #csw-wd-cek .dk-wal:hover{color:var(--bad)!important}
html.csw-skin #v-chat #csw-wd-id{border-color:transparent!important;border-radius:12px!important;width:108px!important}
/* isi chat */
html.csw-skin #v-chat #chat{background:none;padding:14px 24px}
html.csw-skin #v-chat #chat .msg{box-shadow:none;border-radius:20px;padding:10px 14px 10px 16px;line-height:1.5}
html.csw-skin #v-chat #chat .msg.member:not(.gone){background:var(--fill)}
html.csw-skin #v-chat #chat .msg.agent:not(.auto):not(.bot):not(.gone){background:var(--ag1)}
html.csw-skin #v-chat #chat .msg.member.g-one,html.csw-skin #v-chat #chat .msg.member.g-last{border-bottom-left-radius:6px}
html.csw-skin #v-chat #chat .msg.agent.g-one,html.csw-skin #v-chat #chat .msg.agent.g-last{border-bottom-right-radius:6px}
html.csw-skin #v-chat #chat .gnm.member{color:var(--mut)}
html.csw-skin #v-chat #chat .dday::before,html.csw-skin #v-chat #chat .dday::after{border-color:transparent}
html.csw-skin #v-chat #chat .dday span{background:var(--fill);box-shadow:none}
/* kotak balas */
html.csw-skin #v-chat .comp{background:none;padding:6px 16px 16px}
html.csw-skin #v-chat .comp:not(.notem) #cbox{background:var(--fill);border-color:transparent;box-shadow:none}
html.csw-skin #v-chat .comp #cbox{padding:6px 8px 8px}
html.csw-skin #v-chat .comp:not(.notem) #cbox:focus-within{border-color:color-mix(in srgb,var(--brand) 55%,transparent);box-shadow:0 0 0 4px color-mix(in srgb,var(--brand) 10%,transparent)}
html.csw-skin #v-chat #send{height:42px;border-radius:15px!important;box-shadow:none}
html.csw-skin #v-chat .mdb{height:36px;border-color:transparent;background:var(--card);border-radius:13px!important}
/* kolom kanan: tab pil, profil di tengah, isian lega */
html.csw-skin #v-chat .info>#dk-tabs{margin:12px 14px 4px;padding:4px;gap:2px;border:0;border-radius:16px;background:var(--card)}
html.csw-skin #v-chat #dk-tabs [data-t]{flex:1 1 auto;margin:0;padding:9px 6px;border:0;border-radius:12px;font-size:13px;text-align:center}
html.csw-skin #v-chat #dk-tabs [aria-selected=true]{background:var(--fill);color:var(--fg);box-shadow:inset 0 0 0 1px var(--edge)}
html.csw-skin #v-chat .info .side{padding:14px}
html.csw-skin #v-chat .info .side .cu-hd{margin:0 0 14px;padding:14px 8px 6px;flex-direction:column;align-items:center;gap:12px;text-align:center;background:none}
html.csw-skin #v-chat .info .side .cu-hd .av{width:76px;height:76px;border-radius:50%!important;font-size:30px;box-shadow:0 0 0 6px color-mix(in srgb,var(--card) 80%,transparent)}
html.csw-skin #v-chat .info .side .cu-nm{font-size:20px}
html.csw-skin #v-chat .info .side .cu-cd{justify-content:center}
html.csw-skin #v-chat .info .side .cu-sec{background:var(--card)!important;border-radius:18px;padding:14px 16px!important}
html.csw-skin #v-chat .info .side .cu-form{background:none;padding:0}
html.csw-skin #v-chat .info .dk-pane input:not([type=checkbox]):not([type=radio]),html.csw-skin #v-chat .info .dk-pane select,html.csw-skin #v-chat .info .dk-pane textarea{background:var(--card);border-color:var(--edge);border-radius:14px;padding:10px 13px}
html.csw-skin #v-chat .info .dk-pane .dk-btn,html.csw-skin #v-chat .info .dk-pane .dk-btn2{border-radius:14px;padding:11px 16px}
/* belum ada chat yang dibuka */
html.csw-skin #v-chat .nochat{color:var(--mut);font-size:15px;line-height:1.55}
html.csw-skin #v-chat .nochat>svg{box-sizing:border-box;width:104px;height:104px;padding:31px;border-radius:36px;color:var(--brand);stroke:currentColor;fill:none;background:var(--fill);margin-bottom:22px}
html.csw-skin #v-chat .nochat>b{font-size:24px;font-weight:800;letter-spacing:-.02em;color:var(--fg)}
html.csw-skin #v-chat .nochat .btn{border-radius:15px;padding:12px 24px;font-size:14.5px;font-weight:700;margin-top:16px}
html.csw-skin #v-chat .nochat::after{content:"Alt + \\2191  \\2193  pindah chat      #  panggil hashtag";white-space:pre;margin-top:24px;font-size:12.5px;color:var(--mut)}
/* baris alat (Cek WD dll) di bawah: pas di atas kotak balas */
html.csw-skin #v-chat .chatc>#csw-wd-cek{order:1;margin:6px 16px 0}
html.csw-skin #v-chat .chatc>#comp{order:2;padding-top:8px}
html.csw-skin #v-chat .chatc>#bmFt{order:3}
/* menu tetap di atas, bentuknya disamakan */
@media (min-width:761px){
  html.csw-skin .snav,html.csw-skin .snav.min{height:64px;background:var(--rail);padding:0 16px}
  html.csw-skin #app{grid-template-rows:64px minmax(0,1fr)}
  html.csw-skin .nlogo .logo{width:42px;height:42px;border-radius:14px}
  html.csw-skin .tabs{gap:4px!important}
  html.csw-skin .snav button.ni{height:42px;border-radius:14px}
  html.csw-skin #dk-acc{height:42px;border-radius:14px;padding:0 16px}
  html.csw-skin .mecard{top:62px!important}
}
`;
  const skinOn = () => GM_getValue('skin', true);
  function skinApply() {
    const h = document.documentElement, t = h.dataset.theme, nyala = skinOn();
    h.classList.toggle('csw-skin', nyala);
    h.classList.toggle('csw-skin-d', nyala && (t === 'dark' || (t !== 'light' && window.matchMedia('(prefers-color-scheme:dark)').matches)));
  }
  if (MG) {
    const el = document.createElement('style');
    el.id = 'csw-skin';
    el.textContent = SKIN_CSS;
    (document.head || document.documentElement).appendChild(el);
    skinApply();
    setInterval(skinApply, 1000);            // tema diganti di profil / perangkat -> ikut
    onStop(() => { el.remove(); document.documentElement.classList.remove('csw-skin', 'csw-skin-d'); });
  }

  // 1.5.2: Alt+↑/↓ dipasang sedini mungkin (document-start) supaya jalan duluan sebelum shortcut LiveChat/Text
  let altNav = null;
  on(window, 'keydown', (e) => { if (altNav) altNav(e); }, true);

  // #####################################################################
  // BAGIAN A: SAPAAN OTOMATIS (hanya LiveChat)
  // Harus jalan di document-start supaya bisa numpang koneksi LiveChat.
  // #####################################################################
  function initSapaan() {
    const W = PW;

    // =========================================================
    // ISI BAGIAN INI SAJA
    // =========================================================
    // Member yang disapa (nama/email persis). Kosongkan [] = semua chat baru disapa.
    const MEMBERS = [
      // 'Jalil123',
      // 'Jujun90',
    ];

    // 1.6.0: sapaan diambil dari canned response (#shortcut) LiveChat. Shortcut per waktu diatur di panel 🤖.
    const TAG_AWAL = { pagi: 'pagi', siang: 'siang', sore: 'sore', malam: 'malam' };
    // Teks di bawah cuma CADANGAN, dipakai kalau #shortcut-nya tidak ketemu.
    const TEKS_AWAL = {
      pagi: `Hello bossku,
Selamat pagi, ada yang bisa kami bantu?`,
      siang: `Hello bossku,
Selamat Siang bossku, ada yang bisa kami bantu?`,
      sore: `Hello bossku,
Selamat sore bossku, ada yang bisa kami bantu?`,
      malam: `Hello bossku,
Selamat malam, ada yang bisa kami bantu?`
    };

    const AKTIF = true;
    const ONLY_MINE = true;        // true = cuma sapa chat yang masuk ke akun lo (aman kalau dipakai bareng partner)
    const DELAY_MIN = 0;           // 1.4.2: komputer UTAMA langsung kirim begitu chat masuk (detik)
    const DELAY_MAX = 0;
    const CADANGAN_SEC = 5;        // komputer CADANGAN nunggu segini (+acak 0-2 dtk), cek isi chat, baru kirim kalau belum disapa
    // Mode per komputer diatur di panel 🤖 (menu kiri) atau menu ikon slider daftar chat: Utama / Cadangan / Off.
    // 1 akun dipakai di 2 komputer -> SATU komputer Utama, sisanya Cadangan.
    const MAX_UMUR_CHAT = 120;     // chat yang mulai lebih lama dari ini (detik) dianggap chat lama, ga disapa
    const SWEEP_SEC = 15;          // cek ulang daftar chat tiap X detik (cadangan kalau notif kelewat)
    const SAPA_TRANSFER = true;    // true = chat yang ditransfer / di-assign ke lo di tengah jalan juga disapa 1x
    const DEBUG = true;
    // 1.4.3: tepat sebelum kirim, cek isi chat. Kalau agent yang ada di chat ini SUDAH BALAS apa pun
    // (sapaan dari komputer lain, atau lo ketik manual) -> sapaan ga dikirim.
    const ANTRI_SEC = 1;          // kalau 2 agent sama-sama di chat: agent ke-2 nunggu segini detik lebih lama, lalu cek lagi
    // =========================================================

    if (!AKTIF) return null;
    const log = (...a) => console.log('%c[Sapaan BG]', 'color:#2e7d4f;font-weight:bold', ...a);
    const dbg = (...a) => { if (DEBUG) log(...a); };
    const norm = s => String(s || '').trim().toLowerCase();
    const members = MEMBERS.map(norm).filter(Boolean);
    const rand = (a, b) => a + Math.random() * Math.max(0, b - a);
    const sleep = ms => new Promise(r => setTimeout(r, ms));
    const TAB_ID = env.tabId;   // 1.7.0: ID tab tetap sama walau script di-update (tetap jadi tab pengirim)

    // 1.5.3: ANTI-DOBEL ANTAR TAB. Kalau LiveChat kebuka di >1 tab/jendela di browser ini, cuma SATU tab
    // ("tab pengirim") yang boleh kirim sapaan & auto reply. Tab pengirim lapor tiap 2 dtk; kalau tab itu
    // ditutup / koneksinya putus, sesudah ±6 dtk tab lain otomatis gantiin.
    const LEAD_KEY = siteKey('sapaLeader'), LEAD_TTL = 6000;
    function isLeader() {
      const l = GM_getValue(LEAD_KEY, null);
      return !!l && l.tab === TAB_ID && Date.now() - l.ts < LEAD_TTL;
    }
    function beat() {
      if (!sock || sock.readyState !== 1) return;          // cuma tab yang koneksinya hidup yang boleh jadi pengirim
      const l = GM_getValue(LEAD_KEY, null), now = Date.now();
      if (!l || l.tab === TAB_ID || now - l.ts > LEAD_TTL) {
        if (!l || l.tab !== TAB_ID) log('Tab ini jadi tab pengirim');
        GM_setValue(LEAD_KEY, { tab: TAB_ID, ts: now });
      }
    }
    setInterval(beat, 2000);
    // mode dibaca ulang tiap kali (diganti di 1 tab -> semua tab ikut)
    const curMode = () => siteGet('modeSapa', 'utama');
    // ID thread -> ID chat (daftar chat di LiveChat pakai ID thread)
    const thr2chat = new Map();

    // 1.5.1: teks & jam mulai tiap waktu bisa diubah dari panel (disimpan di browser ini)
    const SLOTS = ['pagi', 'siang', 'sore', 'malam'];
    const JAM_AWAL = { pagi: 2, siang: 12, sore: 15, malam: 19 };   // jam MULAI (WIB)
    const SET = (() => {
      const s = siteGet('sapaSet', {}) || {};
      return { teks: Object.assign({}, TEKS_AWAL, s.teks), jam: Object.assign({}, JAM_AWAL, s.jam), tag: Object.assign({}, TAG_AWAL, s.tag) };
    })();
    const normTag = t => String(t || '').trim().replace(/^#/, '').toLowerCase();

    // 1.6.0: CANNED RESPONSE. LiveChat sendiri mengambil daftar canned dari /v2/canned_responses waktu halaman dibuka;
    // jawabannya ikut dibaca di sini (tanpa request tambahan). Shortcut = tag canned (tanpa #).
    // 2.12.1: simpanan canned dipisah per situs (akun LiveChat & Text bisa beda isi canned-nya)
    const CANNED_KEY = SITE === 'text' ? 'cannedCacheText' : 'cannedCache';
    let canned = GM_getValue(CANNED_KEY, {}) || {};   // tag -> teks
    function storeCanned(data) {
      const list = Array.isArray(data) ? data : (data && (data.canned_responses || data.items || data.result)) || [];
      if (!Array.isArray(list) || !list.length) return;
      const m = {};
      for (const c of list) {
        const text = String(c && c.text || '').trim();
        if (!text) continue;
        for (const t of (c.tags || [])) { const k = normTag(t); if (k && !m[k]) m[k] = text; }
      }
      if (!Object.keys(m).length) return;
      const same = JSON.stringify(m) === JSON.stringify(canned);
      canned = m;
      if (same) return;
      GM_setValue(CANNED_KEY, m);
      log(`Canned response kebaca: ${Object.keys(m).length} shortcut`);
    }
    // 2.12.1: Text nggak pakai /v2/canned_responses. Canned-nya ada di memori react-query Text (HANYA BACA):
    //   ["configuration-api","canned-responses",<id>] = {id, text, tags}
    function textCannedQC() {
      const root = PW.document.querySelector('[aria-label="Chat list"]') || PW.document.getElementById('root');
      const fk = root && Object.keys(root).find((k) => k.startsWith('__reactFiber$'));
      for (let f = fk && root[fk], n = 0; f && n < 800; f = f.return, n++) {
        for (const c of [f.memoizedProps, f.memoizedProps && f.memoizedProps.value]) {
          if (c && typeof c.getQueryCache === 'function') return c;
          if (c && c.client && typeof c.client.getQueryCache === 'function') return c.client;
        }
      }
      return null;
    }
    let txCannedN = -1;
    function readTextCanned() {
      if (stopped) return;
      try {
        const qc = textCannedQC();
        if (!qc) return;
        const list = qc.getQueryCache().getAll()
          .filter((q) => q.queryKey[0] === 'configuration-api' && q.queryKey[1] === 'canned-responses'
            && q.queryKey.length === 3 && q.state && q.state.data && q.state.data.text)
          .map((q) => q.state.data);
        if (!list.length || list.length === txCannedN) return;
        txCannedN = list.length;
        storeCanned(list);
      } catch (e) { /* */ }
    }
    if (SITE === 'text') { setTimeout(readTextCanned, 3000); setInterval(readTextCanned, 15000); }
    // MEGA: canned = menu Hashtag, dibaca langsung dari memori panel
    const readMega = () => { try { storeCanned(MG.canned()); } catch (e) { /* */ } };
    readMega(); setInterval(readMega, 15000);
    const cannedText = tag => canned[normTag(tag)] || '';
    const TEKS = SET.teks;
    const saveSet = () => GM_setValue(siteKey('sapaSet'), SET);

    // waktu = slot yang jam mulainya paling akhir <= jam sekarang (lewat tengah malam -> slot paling akhir)
    function slotNow() {
      const h = Number(new Intl.DateTimeFormat('en-GB', {
        hour: '2-digit', hourCycle: 'h23', timeZone: 'Asia/Jakarta'
      }).format(new Date()));
      const urut = SLOTS.slice().sort((a, b) => SET.jam[a] - SET.jam[b]);
      let cur = urut[urut.length - 1];
      for (const k of urut) if (SET.jam[k] <= h) cur = k;
      return cur;
    }

    // lo beneran anggota aktif chat ini? (agent yang udah keluar/ditransfer bisa masih kecatat dengan present:false)
    const aktifDiChat = users => !!myId && users.some(u => u.id === myId && u.present !== false);

    // =================== KONEKSI (numpang WebSocket LiveChat) ===================
    let sock = null;
    let myId = GM_getValue(siteKey('myId'), null);
    let mode = siteGet('modeSapa', 'utama');   // 1.4.2: utama | cadangan | off (disimpan per komputer)
    let reqN = 0;
    const pend = new Map();


    function attach(ws) {
      sock = ws;
      env.sock = ws;
      const onClose = () => { if (sock === ws) sock = null; log('Koneksi putus, nunggu MEGA nyambung lagi'); };
      ws.addEventListener('message', onMsg);
      ws.addEventListener('close', onClose);
      onStop(() => { ws.removeEventListener('message', onMsg); ws.removeEventListener('close', onClose); });
      log('Terhubung ke panel MEGA');
      setTimeout(beat, 300);
      setTimeout(sweep, 2000);
    }

    function rtm(action, payload, timeout = 15000) {
      autoSent(action, payload);
      return new Promise((res, rej) => {
        if (stopped || !sock || sock.readyState !== 1) return rej(new Error('koneksi belum siap'));
        const id = 'sapa_' + ++reqN + '_' + Date.now();
        pend.set(id, { res, rej });
        setTimeout(() => { if (pend.delete(id)) rej(new Error('timeout ' + action)); }, timeout);
        sock.send(JSON.stringify({ request_id: id, action, payload }));
      });
    }

    function onMsg(ev) {
      let m;
      try { m = JSON.parse(ev.data); } catch (e) { return; }
      if (m.request_id && pend.has(m.request_id)) {
        const p = pend.get(m.request_id);
        pend.delete(m.request_id);
        if (m.success === false) p.rej(new Error(m.payload?.error?.message || 'error'));
        else p.res(m.payload || {});
        return;
      }
      if (m.action === 'login' && m.type === 'response' && m.payload?.my_profile?.id) {
        myId = m.payload.my_profile.id;
        GM_setValue(siteKey('myId'), myId);
        log('Akun agent kebaca:', myId, m.payload.my_profile.name || '');
      }
      if (m.type !== 'push') return;
      if (/incoming_chat|chat_transferred|user_added_to_chat|user_removed_from_chat|chat_deactivated/.test(m.action))
        dbg('notif:', m.action, JSON.stringify(m.payload || {}).slice(0, 300));

      // Chat baru masuk -> langsung sapa
      if (m.action === 'incoming_chat' && m.payload?.chat) {
        const c = m.payload.chat;
        const thread = c.thread || {};
        consider(c.id, thread.id, c.users || [], thread.active !== false, 'chat baru');
      }
      // Chat ditransfer / agent ditambahkan ke chat yang udah jalan
      if (m.action === 'user_added_to_chat') {
        const p = m.payload || {};
        if (p.user?.type === 'agent' && (!ONLY_MINE || p.user.id === myId)) onTransfer(p.chat_id, p.thread_id);
      }
      if (m.action === 'chat_transferred') {
        const p = m.payload || {};
        const to = p.transferred_to?.agent_ids || [];
        if (!ONLY_MINE || to.includes(myId)) onTransfer(p.chat_id, p.thread_id);
        else setTimeout(sweep, 800);   // transfer ke grup: tunggu assign, cek lewat sweep
      }
    }

    // ambil data chat lengkap (nama member dll), lalu sapa
    async function onTransfer(chatId, threadId, why = 'chat transfer') {
      if (!SAPA_TRANSFER || !chatId) return;
      try {
        let ch = null;
        for (let i = 0; i < 3; i++) {                 // kadang data agent baru masuk 1-2 detik setelah notif
          ch = await rtm('get_chat', { chat_id: chatId });
          if (!ONLY_MINE || aktifDiChat(ch.users || [])) break;
          await sleep(1500);
        }
        const t = ch.thread || {};
        dbg(`${why} ${chatId}: lo anggota = ${aktifDiChat(ch.users || [])}`);
        consider(chatId, t.id || threadId, ch.users || [], t.active !== false, why, true);
      } catch (e) {
        dbg(`gagal ambil chat (${why}): ` + e.message);
      }
    }

    // =================== CATATAN SUDAH DISAPA (per thread, antar tab) ===================
    function greetedMap() { return GM_getValue('greetedThreads', {}); }
    function isGreeted(threadId) { return !!greetedMap()[threadId]; }
    function markGreeted(threadId, val) {
      const m = greetedMap(), now = Date.now();
      for (const k of Object.keys(m)) if (now - (m[k].ts || 0) > 6 * 3600000) delete m[k];   // bersihin catatan > 6 jam
      m[threadId] = { ts: now, by: val };
      GM_setValue('greetedThreads', m);
    }
    // klaim thread biar kalau ada 2 tab/2 script, cuma satu yang kirim
    async function claim(threadId) {
      if (isGreeted(threadId)) return false;
      markGreeted(threadId, TAB_ID);
      await sleep(rand(40, 120));
      return greetedMap()[threadId]?.by === TAB_ID;
    }

    // =================== LOGIKA SAPA ===================
    const inProgress = new Set();

    // transfer = true: chat lama yang baru masuk ke lo. Kuncinya beda ("tr:<thread>"),
    // jadi tetap disapa walau thread-nya tadinya ditandai "lama", tapi cuma 1x per thread.
    function consider(chatId, threadId, users, active, why, transfer = false) {
      if (!chatId || !threadId || !active) return;
      thr2chat.set(String(threadId).replace(/^tr:/, ''), chatId);
      mode = curMode();
      if (!isLeader()) { dbg(`${why}: dilewati, bukan tab pengirim (tab MEGA lain yang kirim)`); return; }
      const base = String(threadId).replace(/^tr:/, ''), trKey = 'tr:' + base;
      const gm = greetedMap();
      // jangan dobel: thread ini lagi diproses / udah disapa lewat jalur mana pun
      if (inProgress.has(base) || inProgress.has(trKey) || gm[trKey]) return;
      if (gm[base] && (!transfer || gm[base].by !== 'lama')) return;
      if (transfer) threadId = trKey;

      const cust = users.find(u => u.type === 'customer');
      if (!cust) return;

      if (ONLY_MINE) {
        if (!myId) { dbg('Akun agent belum kebaca, refresh halaman sekali'); return; }
        if (!aktifDiChat(users)) return;
      }
      if (MG && !MG.mayGreet(chatId)) return;   // lagi Not accepting -> chat grup ga disapa
      if (members.length) {
        const keys = [cust.name, cust.email, cust.id].map(norm);
        if (!members.some(x => keys.includes(x))) return;
      }

      if (mode === 'off') return;
      inProgress.add(threadId);
      const name = cust.name || 'member';
      const delay = (mode === 'cadangan' ? CADANGAN_SEC + rand(0, 2) : rand(DELAY_MIN, DELAY_MAX)) * 1000;
      dbg(`${why}: ${name} -> sapa ${(delay / 1000).toFixed(1)} dtk lagi (${mode})`);
      const go = () => greet(chatId, threadId, name, users).finally(() => inProgress.delete(threadId));
      if (delay > 0) setTimeout(go, delay); else go();
    }

    // =================== 1.4.3 CEK "SUDAH DIBALAS" (baca isi chat di LiveChat) ===================
    // sudah dibalas = agent yang MASIH ada di chat ini sudah kirim pesan / file apa pun di thread ini
    // (agent lama yang sudah transfer & keluar ga dihitung, jadi chat transfer tetap disapa)
    async function cekChat(chatId, threadId) {
      const ch = await rtm('get_chat', { chat_id: chatId, thread_id: threadId });
      const agents = (ch.users || []).filter(u => u.type === 'agent' && u.present !== false).map(u => u.id).sort();
      if (typeof ch.mega_replied === 'boolean') return { sudah: ch.mega_replied, agents };
      const ada = new Set(agents);
      const ev = (ch.thread && ch.thread.events) || [];
      const sudah = ev.some(e => (e.type === 'message' || e.type === 'file') && ada.has(e.author_id));
      return { sudah, agents };
    }

    async function greet(chatId, threadId, name, users = []) {
      if (!(await claim(threadId))) { dbg(`${name}: udah disapa (tab/script lain)`); return; }
      const base = String(threadId).replace(/^tr:/, '');
      // 1.4.3: SELALU cek dulu (cuma ±0,1-0,3 dtk): kalau udah dibalas -> ga kirim
      try {
        const c1 = await cekChat(chatId, base);
        if (c1.sudah) { log(`⏭️ ${name}: sudah dibalas, sapaan ga dikirim`); return; }
        if (mode !== 'cadangan' && c1.agents.length > 1) {
          // 2 agent beda di 1 chat: agent urutan ke-2 dst nunggu lebih lama, lalu cek lagi
          const idx = Math.max(0, c1.agents.indexOf(myId));
          if (idx > 0) {
            await sleep(idx * ANTRI_SEC * 1000);
            const c2 = await cekChat(chatId, base);
            if (c2.sudah) { log(`⏭️ ${name}: sudah disapa (agent lain)`); return; }
          }
        }
      } catch (e) {
        if (/not user of the chat|not found|inactive/i.test(e.message)) {
          markGreeted(threadId, 'gagal'); log(`⚠️ ${name}: ${e.message}`); return;
        }
        dbg(`cek chat gagal (${e.message}), tetap kirim`);
      }
      const slot = slotNow();
      let text = cannedText(SET.tag[slot]).trim();
      if (!text) {
        text = String(TEKS[slot] || '').trim();
        log(`⚠️ #${normTag(SET.tag[slot])} tidak ketemu di canned response, pakai teks cadangan ${slot}`);
      }
      if (!text) { log(`Teks ${slot} kosong`); return; }
      try {
        await rtm('send_event', { chat_id: chatId, event: { type: 'message', text, visibility: 'all' } });
        log(`✅ Kirim ${slot} (#${normTag(SET.tag[slot])}) ke ${name}`);
      } catch (e) {
        if (/not user of the chat|not found|inactive/i.test(e.message)) {
          markGreeted(threadId, 'gagal');   // bukan chat lo / udah selesai -> ga usah dicoba lagi
        } else {
          const m = greetedMap(); delete m[threadId]; GM_setValue('greetedThreads', m);   // dicoba lagi pas sweep
        }
        log(`⚠️ Gagal kirim ke ${name}: ${e.message}`);
      }
    }

    // =================== SWEEP (cadangan) ===================
    let seeded = GM_getValue('seededAt', 0) > Date.now() - 6 * 3600000;
    let sweeping = false, lastSweep = 0, holdUntil = 0;   // 2.12.1: holdUntil = jeda kalau server nolak (Too many requests)
    let mine = null;   // chat yang di sweep sebelumnya udah dipegang lo (buat deteksi transfer yang notifnya kelewat)

    async function sweep() {
      if (!sock || sock.readyState !== 1 || sweeping || Date.now() < holdUntil) return;
      sweeping = true;
      try {
        const all = [];
        let page = null, n = 0;
        do {
          const r = await rtm('list_chats', page ? { page_id: page } : { limit: 100 });
          all.push(...(r.chats_summary || []));
          // 2.12.4: halaman yang isinya udah selesai semua -> stop (dulu selalu narik 5 halaman -> Too many requests)
          page = (r.chats_summary || []).some((c) => c.last_thread_summary?.active !== false) ? r.next_page_id : null;
          n++;
        } while (page && n < 5);
        all.forEach(c => { if (c.last_thread_summary?.id) thr2chat.set(c.last_thread_summary.id, c.id); });

        if (!seeded) {
          // pertama kali jalan: semua chat yang udah ada dianggap lama, ga disapa
          all.forEach(c => { const t = c.last_thread_summary; if (t?.id) markGreeted(t.id, 'lama'); });
          seeded = true;
          GM_setValue('seededAt', Date.now());
          log(`Mulai memantau (${all.length} chat lama dilewati). Jadwal sekarang #${slotNow()}`);
        } else {
          for (const c of all) {
            const t = c.last_thread_summary || {};
            if (!t.id || t.active === false) continue;
            const users = c.users || [];
            const pegang = aktifDiChat(users);
            // transfer yang notifnya kelewat: tadi bukan punya lo, sekarang punya lo
            const umur = t.created_at ? (Date.now() - new Date(t.created_at)) / 1000 : Infinity;
            if (SAPA_TRANSFER && mine && pegang && !mine.has(c.id) && umur > MAX_UMUR_CHAT) {
              consider(c.id, t.id, users, true, 'transfer (sweep)', true);
              continue;
            }
            if (isGreeted(t.id)) continue;
            if (umur > MAX_UMUR_CHAT) { markGreeted(t.id, 'lama'); continue; }
            consider(c.id, t.id, users, true, 'sweep');
          }
        }
        // catat chat yang sekarang lo pegang (sweep pertama setelah refresh cuma mencatat)
        mine = new Set(all.filter(c => c.last_thread_summary?.active !== false &&
          aktifDiChat(c.users || [])).map(c => c.id));
        lastSweep = Date.now();
      } catch (e) {
        log('⚠️ ' + e.message);
        // 2.12.1: gagal -> coba lagi nanti (dulu ngulang tiap 1 detik -> makin kena Too many requests)
        holdUntil = Date.now() + 5000;   // 2.12.4: dulu 30 dtk
        lastSweep = holdUntil - SWEEP_SEC * 1000;
      } finally {
        sweeping = false;
      }
    }

    setInterval(() => {
      if (sock && Date.now() - lastSweep > SWEEP_SEC * 1000) sweep();
    }, 1000);

    log(`Siap. Jadwal sekarang #${slotNow()}. Nunggu koneksi MEGA...`);
    // 1.7.0: habis update tanpa refresh -> langsung numpang koneksi LiveChat yang udah kebuka
    if (env.sock) attach(env.sock);

    // 1.4.0: dipanggil Inbox Helper waktu di daftar chat muncul tulisan "Transferred - by ..."
    return {
      // 1.5.3: daftar chat kasih ID thread -> cari ID chat-nya dulu (kalau belum kenal, tunggu sweep)
      fromDom(threadId) {
        if (!sock) return;
        const chatId = thr2chat.get(threadId);
        if (chatId) onTransfer(chatId, threadId, 'transfer (daftar chat)');
        else { lastSweep = 0; dbg(`transfer (daftar chat) ${threadId}: nunggu daftar chat dibaca ulang`); }
      },
      isLeader,
      getMode: () => curMode(),
      slots: SLOTS,
      slotNow,
      getTeks: (k) => SET.teks[k] || '',
      getTag: (k) => SET.tag[k] || '',
      isi: (k) => cannedText(SET.tag[k]),
      setTag(k, v) { SET.tag[k] = normTag(v); saveSet(); },
      tagStatus: (k) => (cannedText(SET.tag[k]) ? '✅' : (Object.keys(canned).length ? '❌ tidak ada' : '⏳ nunggu canned')),
      setTeks(k, v) { SET.teks[k] = v; saveSet(); },
      getJam: (k) => SET.jam[k],
      setJam(k, v) { SET.jam[k] = v; saveSet(); },
      setMode(m) { mode = m; GM_setValue(siteKey('modeSapa'), m); log(`Mode sapaan komputer ini: ${m}`); },
    };
  }

  // 2.11.0: Text (text.com) = LiveChat versi baru, koneksinya sama (/v3.5/agent/rtm/ws) -> fitur LiveChat ikut jalan di Text
  const SAPA = SITE === 'lc' || SITE === 'text' || SITE === 'mega' ? initSapaan() : null;

  // #####################################################################
  // BAGIAN C: AUTO REPLY (hanya LiveChat) - dari "LiveChat Auto Reply dari Archive" 4.3-lc
  // 1.5.0: centang di samping nama chat = auto reply aktif buat chat itu.
  //        Setelan dibuka dari tombol 🤖 di menu kiri (di atas Billing).
  // #####################################################################
  function initAutoReply() {
    const W = PW;

    // =================== SETTING ===================
    const DEF = {
      on: true,              // saklar utama auto-reply
      onlyMine: SITE !== 'mega',   // cuma balas chat yang lagi dipegang akun gw. 2.4.3: MEGA default mati, agent lain ikut chat -> auto reply tetap jalan
      filterIds: '',         // ID yang dibalas (diisi otomatis lewat centang di daftar chat)
      phrases: `1

Mohon maaf bossku.. menang kalahnya anda dalam permainan semua tergantung bagaimana cara anda memainkan permainan tersebut ya bossku..semua murni dari keberuntungan masing-masing pemain bossku 🙏😉

2

Semoga apa pun hasil hari ini, Bosku tetap kuat, sabar, dan optimis. 🙏✨ Kalah ataupun menang, semoga selalu diberi keberuntungan, rezeki yang lancar, dan pikiran yang tenang. Jangan lupa, yang terpenting tetap bermain dengan bijak dan tahu batas. Semoga hari-hari berikutnya membawa kabar baik dan rezeki yang lebih besar. Aamiin 🤲💫

3

yang sabar ya bossku, semoga di kesempatan kali ini bisa mendapatkan kemenangan anda bersama kami bossku ^^

4

Silakan dicoba bermain kembali bosku, dengan semangat ya bosku. Kami disini selalu mendoakan anda menang banyak disitus kami bossku, jangan mudah menyerah untuk mencoba bermain dengan menang banyak bosku:)

5

semoga di kesempatan lain hari bosku ada peluang menang di situs kami juga ya bosku jangan cepat patah semangat bosku 🙏

6

Semangat terus ya, Bosku! Kami yakin, ID akun Anda berpeluang besar meraih jackpot! Di sini, kami selalu mendoakan yang terbaik untuk Anda. Semoga ke depannya Bosku menang besar dan hoki terus, ya! 💥🎉

7

🔥 SEMANGAT TERUS YA BOSKU! 🔥
Jangan pernah biarkan kekalahan sementara membuat hati Bosku lemah! 💪 Kekalahan itu bukan akhir segalanya ❌, justru itulah batu loncatan menuju kemenangan yang lebih besar dan lebih manis di masa depan! 🌟 Ingat, keberuntungan itu seperti roda yang selalu berputar ⚡️, tidak ada yang tahu kapan ia akan berpihak kepada kita 🍀. Selama Bosku tetap berusaha dan pantang menyerah, peluang itu akan selalu ada! 🙌

8

Setiap kali Bosku melangkah, sekecil apa pun langkah itu 👣, berarti Bosku sedang semakin dekat menuju jackpot besar yang ditunggu-tunggu 💥. Teruslah melangkah ke depan 🏃‍♂️🔥, jangan terburu-buru 😎, tetap tenang 🧘‍♂️, dan bermainlah dengan penuh kesabaran 🌱. Kita tidak pernah tahu kapan rezeki besar akan datang menghampiri, tapi yang pasti: orang yang sabar dan konsisten akan menuai hasil luar biasa! 🚀

9

✨ PERCAYA DIRI ADALAH SENJATA TERKUAT BOSKU! ✨
Jangan pernah ragu untuk mencoba kembali 🔄. Ingat, setiap kali Bosku berani melangkah 💪, itu artinya Bosku sedang membuka pintu peluang baru 🚪✨. Keberuntungan bisa saja sudah sangat dekat 💫, dan kemenangan besar mungkin hanya tinggal satu langkah lagi di depan mata 👀. Dengan keyakinan penuh dan tekad yang membara 🔥, jalan menuju kemenangan akan semakin terbuka lebar! 💥

10

Kami di sini selalu ada mendukung Bosku sepenuhnya 🤝. Setiap usaha yang Bosku lakukan kami doakan bisa membawa hasil yang luar biasa 🏆 dan memberi kebahagiaan yang lebih besar dari sebelumnya 🌈. Memang perjalanan menuju kemenangan sejati kadang penuh rintangan ⛰️, tapi dengan hati yang kuat 🦾, mental yang tangguh ⚡️, dan kesabaran yang terjaga 🌱, Bosku pasti akan sampai di puncak keberhasilan! 🏔️

11

🔥 JANGAN PERNAH TAKUT KEKALAHAN! 🔥
Jadikan setiap kekalahan kecil sebagai bahan bakar untuk bangkit lebih kuat 💣. Jangan biarkan rasa kecewa menguasai hati 💔. Bosku punya potensi besar untuk jadi pemenang sejati 🏅, dan semua itu akan terwujud selama Bosku tetap berjuang tanpa kenal lelah 💪🔥.

12

💰 Semoga ke depannya Bosku menang banyak 💰💰, membawa pulang hasil yang memuaskan 🎉, dan bisa menikmati setiap kemenangan dengan penuh rasa syukur 🙏. Kami percaya 💫, keberuntungan besar sudah menunggu Bosku di depan sana. Tinggal sedikit lagi Bosku, teruskan langkah itu dan jangan pernah berhenti! 🚀

13

✨ Tetap semangat 🔥, tetap fokus 🎯, dan jangan pernah menyerah 💪. Keberuntungan besar bisa datang kapan saja ⏳, dan ketika waktunya tiba, Bosku akan menjadi pemenang yang luar biasa! 💎🔥 AYO BOSKU! JACKPOT BESAR SUDAH DI DEPAN MATA! 🚀🍀

14

💎 TERUS MELANGKAH TANPA RAGU, BOSKU! 💎 Sekecil apa pun langkah yang Bosku ambil hari ini 👣, itu berarti Bosku sudah lebih dekat dengan jackpot besar yang dinanti 💥. Jangan terburu-buru 😌, nikmati setiap prosesnya, dan tetap jaga emosi agar permainan tetap nyaman 🎯.Kami yakin, dengan konsistensi dan keyakinan penuh 💪, keberuntungan besar akan segera berpihak kepada Bosku 🍀🔥.

15

🚀 AYO BOSKU, KEMENANGAN BESAR SUDAH MENUNGGU! 🚀 Tetap semangat 🔥, tetap fokus 🎯, dan jangan pernah menyerah 💪 dalam keadaan apa pun. Setiap perjuangan yang Bosku jalani hari ini sedang menumpuk menjadi satu hasil luar biasa di kemudian hari 💰✨. Kami selalu mendoakan yang terbaik untuk Bosku 🤝, semoga hari ini penuh hoki 🍀 dan membawa kemenangan yang membuat Bosku tersenyum bangga 🎉🏆.

16

Kami selalu mendukung Bosku! 🤝💖 Semoga setiap usaha hari ini berubah menjadi hasil manis yang membanggakan 🏆🎉

17

Bosku punya potensi besar! 🌟💪 Tinggal menunggu waktu yang tepat untuk bersinar dan menang besar 💥🍀

18

Tetap yakin dan konsisten! 💎💪 Keberuntungan selalu berpihak pada mereka yang tidak menyerah 🍀🌟, Bosku sudah sejauh ini, jangan berhenti! 🏃‍♂️🔥 Satu langkah lagi bisa menjadi momen kemenangan terbesar 🎉💥

19

Setiap putaran adalah harapan! 🔄🌟 Terus berjuang, karena jackpot tidak akan salah alamat 💥🚀 Kami percaya pada Bosku! 💖✨ Keberuntungan besar sedang menunggu waktu yang tepat untuk menghampiri 🍀🎉

20

✨ SETIAP PUTARAN MEMBAWA CERITA BARU, BOSKU! 🎰🌟 Nikmati setiap permainan dengan santai dan jangan biarkan emosi menguasai diri. 🔄💫 Siapa tahu hari ini menjadi momen yang menyenangkan, tetapi ingat bahwa hasil setiap putaran tetap bergantung pada keberuntungan dan tidak ada kemenangan yang bisa dijamin. 🍀🔥 Tetapkan batas permainan dan bermainlah sesuai kemampuan. Jika mendapatkan hasil yang bagus, syukuri dan gunakan dengan bijak. Jika belum beruntung, jangan mengejar kekalahan dan jangan memaksakan diri. 💪✨ Yang terpenting adalah tetap tenang, bermain dengan tanggung jawab, serta tahu kapan waktunya berhenti. 🌈🎉 Semoga hari Bosku dipenuhi keberuntungan, rezeki, dan keputusan yang bijaksana. 🤲💖`,
      delayMode: 'random',   // instant | random
      delayMin: 3,
      delayMax: 8,
      typing: true,          // tampilkan "sedang mengetik" sebelum kirim
      cooldown: 0,           // jeda minimal antar balasan di chat yang sama (detik)
      maxAgeMin: 10,         // abaikan pesan customer yang lebih lama dari ini (menit)
      autoRemove: true,      // hapus ID dari filter setelah chat member selesai
      removeOffline: false,  // hapus juga kalau member offline / keluar dari website
      sweepSec: 15,          // cek ulang semua chat tiap X detik
      minimized: false,
      panelOpen: false,      // 1.5.0: panel setelan dibuka/ditutup lewat tombol 🤖 di menu kiri
    };
    const S = Object.assign({}, DEF, siteGet('settings', {}));
    const saveS = () => GM_setValue(siteKey('settings'), S);
    // 2.4.3: setelan lama masih nyimpan onlyMine = true -> dimatikan SEKALI. Sesudah itu ikut pilihan di Setting CS.
    if (SITE === 'mega' && !S.agentLain) { S.agentLain = true; S.onlyMine = false; saveS(); }
    // 2.5.1: masih pakai 3 balasan bawaan lama -> diganti 20 balasan bawaan baru. Yang sudah diubah sendiri nggak disentuh.
    if (/^\s*\**1\**\s+Mohon maaf bossku\.\. menang kalahnya/.test(S.phrases) && /^\s*\**3\**\s*\n✨ SETIAP PUTARAN MEMBAWA CERITA BARU/m.test(S.phrases) && !/^\s*\**4\**\s*$/m.test(S.phrases)) { S.phrases = DEF.phrases; saveS(); }
    // 2.12.3: penanda balasan sekarang angka saja (1, 2, dst); tulisan lama **1** otomatis dirapikan
    S.phrases = String(S.phrases).replace(/^[ \t]*\*\*[ \t]*(\d+)[ \t]*\*\*[ \t]*$/gm, '$1');
    // 2.12.3: centang / setelan yang diubah di tab lain (situs sama) ikut kebaca di tab pengirim
    function pullS() {
      const v = GM_getValue(siteKey('settings'), null);
      if (!v) return;
      for (const k of ['on', 'onlyMine', 'filterIds', 'autoRemove']) if (k in v) S[k] = v[k];
      syncFilterBox();
    }

    const rand = (a, b) => a + Math.random() * Math.max(0, b - a);

    // =================== KONEKSI REALTIME (numpang koneksi LiveChat) ===================
    let sock = null;
    let myId = GM_getValue(siteKey('myId'), null);
    let reqN = 0;
    const pend = new Map();


    function attach(ws) {
      sock = ws;
      env.sock = ws;
      const onClose = () => { if (sock === ws) sock = null; ui(); };
      ws.addEventListener('message', onMsg);
      ws.addEventListener('close', onClose);
      onStop(() => { ws.removeEventListener('message', onMsg); ws.removeEventListener('close', onClose); });
      ui();
      scheduleSweep(2000);
    }

    function rtm(action, payload, timeout = 15000) {
      autoSent(action, payload);
      return new Promise((res, rej) => {
        if (stopped || !sock || sock.readyState !== 1) return rej(new Error('koneksi belum siap'));
        const id = 'arbot_' + ++reqN + '_' + Date.now();
        pend.set(id, { res, rej });
        setTimeout(() => { if (pend.delete(id)) rej(new Error('timeout ' + action)); }, timeout);
        sock.send(JSON.stringify({ request_id: id, action, payload }));
      });
    }

    function onMsg(ev) {
      let m;
      try { m = JSON.parse(ev.data); } catch (e) { return; }
      if (m.request_id && pend.has(m.request_id)) {
        const p = pend.get(m.request_id);
        pend.delete(m.request_id);
        if (m.success === false) p.rej(new Error(m.payload?.error?.message || 'error'));
        else p.res(m.payload || {});
        return;
      }
      if (m.action === 'login' && m.type === 'response' && m.payload?.my_profile?.id) {
        myId = m.payload.my_profile.id;
        GM_setValue(siteKey('myId'), myId);
        ui();
      }
      if (m.type !== 'push') return;
      if (m.action === 'chat_deactivated' && m.payload?.chat_id) {
        memberLeft(m.payload.chat_id, 'chat selesai');
      }
      if (m.action === 'incoming_event') return onEvent(m.payload || {});
      if (/incoming_chat|chat_deactivated|chat_transferred|user_added_to_chat|user_removed_from_chat/.test(m.action)) {
        const t = tracked.get(m.payload?.chat_id);
        if (t) t.c = null;               // isi chat / agent berubah -> baca ulang dulu
        scheduleSweep(400);
      }
    }

    // 2.12.4: pesan masuk di chat yang dicentang -> diproses LANGSUNG dari notif (tanpa narik daftar chat).
    //         Tarik daftar chat tinggal cadangan tiap sweepSec detik.
    function onEvent(p) {
      const t = tracked.get(p.chat_id), e = p.event;
      if (!t || !e || (e.type !== 'message' && e.type !== 'file')) return;
      if (!t.c || (p.thread_id && t.c.last_thread_summary?.id !== p.thread_id)) return scheduleSweep(400);
      t.c.last_event_per_type = Object.assign({}, t.c.last_event_per_type, { [e.type]: { event: e } });
      handleChat(t.c);
      ui();
    }

    // =================== FILTER ID ===================
    const entries = () => S.filterIds.split(/[\n,]+/).map((s) => s.trim()).filter(Boolean);
    const tracked = new Map(); // chatId -> { entry, name } chat aktif yang cocok sama filter

    function matchEntry(c, cust) {
      // 1.5.0: + ID thread (ID yang dipakai di daftar chat / centang)
      const keys = [c.id, c.last_thread_summary?.id, cust.id, cust.name, cust.email]
        .filter(Boolean).map((s) => String(s).toLowerCase().trim());
      const form = c.last_event_per_type?.filled_form?.event;
      (form?.fields || []).forEach((f) => { if (typeof f.answer === 'string') keys.push(f.answer.toLowerCase().trim()); });
      return entries().find((e) => keys.includes(e.toLowerCase())) || null;
    }

    function memberLeft(chatId, why) {
      const t = tracked.get(chatId);
      if (!t) return;
      tracked.delete(chatId);
      cancel(chatId, why);
      if (!S.autoRemove) return;
      if ([...tracked.values()].some((x) => x.entry.toLowerCase() === t.entry.toLowerCase())) return;
      const before = entries();
      const after = before.filter((e) => e.toLowerCase() !== t.entry.toLowerCase());
      if (after.length === before.length) return;
      S.filterIds = after.join('\n');
      saveS();
      syncFilterBox();
      log(`🗑️ ${t.name}: ${why}, ID "${t.entry}" dihapus dari filter`);
    }

    // =================== AUTO REPLY ===================
    const timers = new Map();
    const handled = new Set();
    const lastSent = new Map();
    const lastPhrase = new Map();
    let sweepT = null, sweeping = false, again = false, lastSweep = 0;
    // 2.12.1: tiap pesan member dulu langsung narik daftar chat (member spam = request beruntun) & kalau ditolak ngulang tiap 1 detik.
    //         Sekarang minimal SWEEP_GAP ms antar tarikan, ditolak -> ulang 5 dtk lagi.
    const SWEEP_GAP = 3000;
    let lastTry = 0, holdUntil = 0;

    function scheduleSweep(ms) {
      const now = Date.now();
      const wait = Math.max(ms, lastTry + SWEEP_GAP - now, holdUntil - now, 0);
      clearTimeout(sweepT);
      sweepT = setTimeout(sweep, wait);
    }

    async function sweep() {
      if (!sock || sock.readyState !== 1) return;
      pullS();
      if (Date.now() < holdUntil || Date.now() - lastTry < SWEEP_GAP) { if (!sweeping) scheduleSweep(0); else again = true; return; }
      if (!S.on && !(S.autoRemove && tracked.size)) return;
      if (!entries().length && !tracked.size) { lastSweep = Date.now(); return; }   // 2.12.4: ga ada yang dicentang -> ga usah narik
      if (sweeping) { again = true; return; }
      sweeping = true;
      lastTry = Date.now();
      try {
        let page = null, n = 0;
        do {
          const r = await rtm('list_chats', page ? { page_id: page } : { limit: 100 });
          (r.chats_summary || []).forEach(handleChat);
          page = (r.chats_summary || []).some((c) => c.last_thread_summary?.active !== false) ? r.next_page_id : null;
          n++;
        } while (page && n < 5);
        lastSweep = Date.now();
      } catch (e) {
        log('⚠️ Cek daftar chat: ' + e.message + ' (ulang 5 dtk lagi, balasan tetap jalan)');
        holdUntil = Date.now() + 5000;
        lastSweep = holdUntil - S.sweepSec * 1000;     // interval 1 dtk di bawah nggak langsung ngulang
      } finally {
        sweeping = false;
        if (again) { again = false; scheduleSweep(300); }
        ui();
      }
    }

    // 2.12.3: alasan chat yang dicentang TIDAK dibalas ditulis di log (sekali per alasan), ga diam-diam lagi
    const skipped = new Map();
    function skip(chatId, name, why) {
      cancel(chatId, why);
      if (skipped.get(chatId) === why) return;
      skipped.set(chatId, why);
      log(`⏭️ ${name}: ga dibalas (${why})`);
    }

    function cancel(chatId, why) {
      const j = timers.get(chatId);
      if (!j) return;
      clearTimeout(j.t); clearTimeout(j.ty);
      timers.delete(chatId);
      log(`✋ ${j.name}: batal (${why})`);
    }

    function handleChat(c) {
      const cust = (c.users || []).find((u) => u.type === 'customer');
      if (!cust) return;
      const active = c.last_thread_summary?.active !== false;

      if (tracked.has(c.id)) {
        if (!active) return memberLeft(c.id, 'chat selesai');
        if (S.removeOffline && (cust.present === false || cust.online === false)) return memberLeft(c.id, 'member offline');
      }
      if (!active) return;

      const entry = matchEntry(c, cust);
      if (!entry) { tracked.delete(c.id); return cancel(c.id, 'udah ga ada di filter'); }
      const name = cust.name || 'kak';
      tracked.set(c.id, { entry, name, c });
      if (!S.on) return;
      if (SAPA && !SAPA.isLeader()) return skip(c.id, name, 'yang ngirim tab ' + 'MEGA lain');   // 1.5.3: cuma 1 tab yang balas
      if (S.onlyMine) {
        if (!myId) return skip(c.id, name, 'akun agent belum kebaca, refresh halaman sekali');
        if (!(c.users || []).some((u) => u.id === myId && u.present !== false)) return skip(c.id, name, 'chat dipegang agent lain');
      }
      skipped.delete(c.id);

      const L = c.last_event_per_type || {};
      const ev = ['message', 'file']
        .map((t) => L[t]?.event).filter(Boolean)
        .sort((a, b) => new Date(b.created_at) - new Date(a.created_at))[0];
      if (!ev) return;
      if (ev.author_id !== cust.id) return cancel(c.id, 'udah dibalas');

      const key = c.id + ':' + ev.id;
      if (handled.has(key)) return;
      handled.add(key);
      if (S.maxAgeMin > 0 && (Date.now() - new Date(ev.created_at)) / 60000 > S.maxAgeMin) return log(`⏭️ ${name}: ga dibalas (pesan terakhir lebih dari ${S.maxAgeMin} menit)`);
      if (timers.has(c.id)) return;

      const cd = S.cooldown * 1000 - (Date.now() - (lastSent.get(c.id) || 0));
      const delay = Math.max(S.delayMode === 'instant' ? rand(300, 2000) : rand(S.delayMin, S.delayMax) * 1000, cd, 0);
      const job = { chatId: c.id, name, custId: cust.id };
      job.t = setTimeout(() => fire(job), delay);
      if (S.typing && delay > 1500)
        job.ty = setTimeout(() => rtm('send_typing_indicator', { chat_id: c.id, is_typing: true, visibility: 'all' }).catch(() => {}), delay - 1500);
      timers.set(c.id, job);
      const what = ev.type === 'file' ? '[gambar/file]' : '"' + (ev.text || '').slice(0, 30) + '"';
      log(`⏳ ${name}: ${what} → balas ${Math.round(delay / 1000)} dtk lagi`);
    }

    const MARK = /^\s*\*{0,2}\s*\d{1,3}\s*[.)]?\s*\*{0,2}\s*$/;
    function parsePhrases() {
      const lines = S.phrases.replace(/\r/g, '').split('\n');
      let blocks;
      if (lines.some((l) => MARK.test(l))) {
        blocks = [];
        let cur = null;
        lines.forEach((l) => {
          if (MARK.test(l)) { if (cur) blocks.push(cur); cur = []; }
          else if (cur) cur.push(l);
        });
        if (cur) blocks.push(cur);
        blocks = blocks.map((b) => b.join('\n'));
      } else if (/\n\s*\n/.test(S.phrases)) {
        blocks = S.phrases.split(/\n\s*\n/);
      } else {
        blocks = lines;
      }
      return blocks.map((s) => s.trim()).filter(Boolean);
    }

    function randomPhrase(chatId) {
      const ps = parsePhrases();
      if (!ps.length) return null;
      let p;
      for (let i = 0; i < 6; i++) {
        p = ps[Math.floor(Math.random() * ps.length)];
        if (ps.length === 1 || p !== lastPhrase.get(chatId)) break;
      }
      lastPhrase.set(chatId, p);
      return p;
    }

    async function fire(job) {
      timers.delete(job.chatId);
      if (!S.on) return;
      if (SAPA && !SAPA.isLeader()) return;
      // cek ulang tepat sebelum kirim: kalau udah dibalas (sama lo, partner, atau script di komputer lain) → batal
      try {
        const ch = await rtm('get_chat', { chat_id: job.chatId });
        const last = (ch.thread?.events || []).filter((e) => e.type === 'message' || e.type === 'file').pop();
        if (ch.thread?.active === false) { log(`✋ ${job.name}: batal (chat udah selesai)`); return; }
        if (last && last.author_id !== job.custId) { log(`✋ ${job.name}: batal (udah dibalas duluan)`); return; }
      } catch (e) {
        log(`⚠️ ${job.name}: gagal cek ulang (${e.message}), tetap kirim`);
      }
      const p = randomPhrase(job.chatId);
      if (!p) { log('⚠️ Isi balasan masih kosong'); return; }
      const reply = p.replace(/\{nama\}/gi, job.name);
      try {
        for (let i = 0; ; i++) {
          try {
            await rtm('send_event', { chat_id: job.chatId, event: { type: 'message', text: reply, visibility: 'all' } });
            break;
          } catch (e) {                  // 2.12.4: ditolak server karena kebanyakan request -> coba lagi (maks 3x)
            if (i >= 3 || !/too many/i.test(String(e.message))) throw e;
            await new Promise((ok) => setTimeout(ok, 1500));
          }
        }
        lastSent.set(job.chatId, Date.now());
        log(`✅ ${job.name}: ${reply.replace(/\n/g, ' ').slice(0, 50)}`);
      } catch (e) {
        log(`⚠️ ${job.name}: gagal kirim (${e.message})`);
      }
      ui();
    }

    setInterval(() => {
      if (sock && Date.now() - lastSweep > S.sweepSec * 1000) scheduleSweep(0);
    }, 1000);

    // =================== PANEL ===================
    const logs = [];
    let panel = null;
    function log(s) {
      logs.unshift(`${new Date().toTimeString().slice(0, 8)} ${s}`);
      logs.length = Math.min(logs.length, 40);
      ui();
    }
    function syncFilterBox() {
      const box = panel?.querySelector('[data-k="filterIds"]');
      if (box && box.ownerDocument.activeElement !== box) box.value = S.filterIds;
      const on = panel?.querySelector('[data-k="on"]');
      if (on) on.checked = !!S.on;
    }

    function ui() {
      updateNav();
      if (!panel) return;
      const q = (id) => panel.querySelector('#' + id);
      q('ar-conn').textContent =
        (sock && sock.readyState === 1 ? '🟢 Terhubung' : '🔴 Belum terhubung (refresh halaman)') +
        ` · ID aktif: ${tracked.size} · antrian: ${timers.size}` +
        (S.onlyMine && !myId ? '\n⚠️ Akun agent belum kebaca, refresh halaman sekali' : '');
      q('ar-log').textContent = logs.join('\n');
      q('ar-count').textContent = `→ kebaca ${parsePhrases().length} pilihan balasan`;
      const ub = q('ar-updbtn');
      if (ub) {
        q('ar-ver').textContent = env.updLabel();
        ub.textContent = env.updBtn();
        ub.disabled = env.updBusy();
        ub.style.background = env.updAvail() ? '#7c3aed' : '#3a3f4b';
      }
      const ui2 = q('ar-upd');
      if (ui2) ui2.style.color = env.updAvail() ? '#c4a5ff' : '';
      if (SAPA) {
        const sm = panel.querySelector('[data-s="mode"]');
        if (sm && sm.ownerDocument.activeElement !== sm && sm.value !== SAPA.getMode()) sm.value = SAPA.getMode();
        const now = q('sp-now');
        if (now) now.textContent = `· sekarang: ${SAPA.slotNow()}`;
        panel.querySelectorAll('[data-s-st]').forEach((el) => { el.textContent = SAPA.tagStatus(el.dataset.sSt); });
      }
    }

    function showPanel(v) {
      S.panelOpen = v; saveS();
      if (pip) { if (!v) pip.close(); return; }
      if (panel) panel.style.display = v ? '' : 'none';
      updateNav();
    }

    function buildPanel() {
      panel = document.createElement('div');
      panel.id = 'csw-ar-panel';
      S.minimized = false; S.panelOpen = false;       // halaman Setting: selalu mulai tertutup
      panel.innerHTML = `
        <div class="dk-box" role="dialog" aria-label="Setting CS Helper">
          <nav class="dk-nav" aria-label="Bagian setting">
            <b id="ar-drag">Setting CS</b>
            ${[['sapa', 'Sapaan'], ['ar', 'Auto reply'], ['rs', 'Bank & e-wallet'], ['bo', 'Koneksi BO'], ['daftar', 'Daftar chat'], ['nama', 'Nama CS'], ['exp', 'Export Excel'], ['log', 'Log & update']]
              .map(([k, t]) => `<button type="button" data-nav="${k}">${t.replace('&', '&amp;')}</button>`).join('')}
            <span id="ar-conn"></span>
          </nav>
          <span hidden><i id="ar-upd"></i><i id="ar-pop"></i><i id="ar-min"></i></span>
          <button type="button" id="ar-x" class="dk-x" aria-label="Tutup setting">✕</button>
          <div id="ar-body">
            <section data-sec="sapa"><h3>Sapaan otomatis <small id="sp-now"></small></h3>
              <label class="dk-f"><span>Komputer ini</span><select data-s="mode">
                <option value="utama">Utama: langsung nyapa</option><option value="cadangan">Cadangan: nyapa kalau belum ada yang nyapa</option><option value="off">Off: nggak nyapa</option></select></label>
              <p id="dk-sp-st" role="status"></p>
              <label class="dk-c"><input type="checkbox" id="dk-sp-off"> Tetap nyapa walau Terima chat OFF</label>
              <p class="dk-ket">Isi sapaan diambil dari menu Hashtag. Jam pakai WIB.</p>
              <datalist id="dk-tags"></datalist>
              ${SAPA.slots.map((k) => `<div class="dk-slot"><b>${k[0].toUpperCase() + k.slice(1)}</b>
                <label>mulai jam <input type="number" min="0" max="23" data-s="jam" data-slot="${k}"></label>
                <label>hashtag # <input data-s="tag" data-slot="${k}" list="dk-tags" autocomplete="off"></label>
                <span data-s-st="${k}"></span><button type="button" class="dk-btn2" data-hash="${k}">Edit isinya</button>
                <p data-prev="${k}"></p></div>`).join('')}
              <details><summary>Teks cadangan kalau hashtag nggak ketemu</summary>
              ${SAPA.slots.map((k) => `<label class="dk-f"><span>${k[0].toUpperCase() + k.slice(1)}</span><textarea data-s="teks" data-slot="${k}" rows="3"></textarea></label>`).join('')}</details>
            </section>
            <section data-sec="ar" hidden><h3>Auto reply</h3>
              <label class="dk-c"><input type="checkbox" data-k="on"> Auto reply aktif</label>
              <label class="dk-c"><input type="checkbox" data-k="onlyMine"> Cuma chat yang gw pegang (nyala = berhenti kalau agent lain ikut balas)</label>
              <label class="dk-f"><span>ID yang dibalas</span><textarea data-k="filterIds" rows="3" placeholder="Centang kotak di samping nama chat, atau tulis satu ID per baris"></textarea></label>
              <label class="dk-c"><input type="checkbox" data-k="autoRemove"> Hapus ID setelah chat selesai</label>
              <label class="dk-f"><span>Isi balasan, dipilih acak</span><textarea data-k="phrases" rows="10"></textarea></label>
              <p class="dk-ket">Tulis angka 1, 2, dst di baris sendiri, isinya di bawahnya. {nama} diganti nama member. <span id="ar-count"></span></p>
              <div class="dk-row"><label>Jeda <select data-k="delayMode"><option value="instant">langsung</option><option value="random">acak</option></select></label>
                <label><input type="number" data-k="delayMin" min="0"> sampai</label><label><input type="number" data-k="delayMax" min="0"> detik</label></div>
              <label class="dk-c"><input type="checkbox" data-k="typing"> Tampilkan "sedang mengetik" sebelum kirim</label>
              <div class="dk-row"><label>Jeda minimal antar balasan <input type="number" data-k="cooldown" min="0"> detik</label>
                <label>Abaikan pesan lebih dari <input type="number" data-k="maxAgeMin" min="0"> menit</label></div>
            </section>
            <section data-sec="rs" hidden><h3>Bank &amp; e-wallet</h3><div id="dk-set-rs"></div></section>
            <section data-sec="bo" hidden><h3>Koneksi BO</h3>
              <label class="dk-f"><span>Alamat BO</span><input id="dk-bo-url" placeholder="https://namapanel.com" autocomplete="off" spellcheck="false"></label>
              <label class="dk-o"><input type="radio" name="dk-bo-mode" value="profil"><span><b>Profil Chrome ini</b>Login BO di tab mana pun di profil ini. Nggak perlu salin apa-apa.</span></label>
              <label class="dk-o"><input type="radio" name="dk-bo-mode" value="cookie"><span><b>Cookies</b>BO login di profil atau browser lain, cookies-nya ditempel di sini.</span></label>
              <div id="dk-ck-box" hidden>
                <label class="dk-f"><span>Cookies BO</span><input type="password" id="dk-ck" placeholder="Tempel di sini" autocomplete="new-password" spellcheck="false"></label>
                <div class="dk-row"><button type="button" class="dk-btn" id="dk-ck-save">Simpan cookies</button><button type="button" class="dk-btn2" id="dk-ck-del">Hapus</button><span id="dk-ck-st"></span></div>
                <details><summary>Cara ambil cookies</summary><ol><li>Buka BO yang sudah login, tekan F12, buka tab Network.</li><li>Refresh halaman, klik baris paling atas.</li><li>Di Request Headers, salin isi baris Cookie.</li></ol></details>
                <p class="dk-ket">Cookies sama kuatnya dengan password: siapa pun yang pegang bisa masuk BO lo. Disimpan cuma di browser ini dan cuma dikirim ke alamat BO di atas. Jangan kirim lewat chat.</p>
              </div>
              <div class="dk-row"><button type="button" class="dk-btn" id="dk-bo-tes">Tes koneksi</button><span id="dk-bo-st" role="status"></span></div>
              <details id="dk-bo-cepat"><summary>Kecepatan BO (30 terakhir)</summary><pre></pre></details>
              <h4 class="dk-sub">Reset password member</h4>
              <label class="dk-f"><span>Password default</span><input type="password" id="dk-sandi" autocomplete="new-password" spellcheck="false" placeholder="Belum diisi"></label>
              <div class="dk-row"><button type="button" class="dk-btn" id="dk-sandi-save">Simpan</button><button type="button" class="dk-btn2" id="dk-sandi-lihat">Lihat</button><button type="button" class="dk-btn2" id="dk-sandi-del">Hapus</button><span id="dk-sandi-st" role="status"></span></div>
              <p class="dk-ket">Klik Reset password di halaman BO langsung jalan pakai password default, terus ID member otomatis ke-copy. Disimpan cuma di browser ini, nggak ikut ke repo atau riwayat.</p>
            </section>
            <section data-sec="daftar" hidden><h3>Daftar chat</h3>
              <label class="dk-c"><input type="checkbox" data-c="skin"> Tampilan baru</label>
              <label class="dk-f"><span>Urutan chat</span><select data-c="urut"><option value="masuk">Sesuai masuk: chat baru di bawah, nomor tetap</option><option value="baru">Yang baru masuk di atas (dibalas tetap di tempatnya)</option><option value="nunggu">Yang paling lama nunggu di atas (bisa pindah)</option><option value="mega">Ikut Sort panel MEGA</option></select></label>
              <label class="dk-c"><input type="checkbox" data-c="blue"> Tandai biru yang belum dibalas</label>
              <div class="dk-row"><label class="dk-c"><input type="checkbox" data-c="red"> Merah setelah</label><label><input type="number" min="1" max="120" data-c="redMin"> menit</label></div>
              <label class="dk-c"><input type="checkbox" data-c="auto"> Bersihkan chat yang sudah selesai</label>
            </section>
            <section data-sec="nama" hidden><h3>Nama CS</h3>
              <label class="dk-f"><span>Yang pakai komputer ini</span><input data-c="name" maxlength="30" placeholder="Isi nama lo"></label>
              <p class="dk-ket">Ganti tiap ganti shift. Klik dua kali balasan CS buat lihat siapa yang balas.</p>
              <div class="dk-row"><button type="button" class="dk-btn2" data-setor>Setor sekarang</button><span id="dk-setor"></span></div>
            </section>
            <section data-sec="exp" hidden><h3>Export arsip ke Excel</h3><div id="ar-exp"></div></section>
            <section data-sec="log" hidden><h3>Log &amp; update</h3>
              <div class="dk-row"><span id="ar-ver"></span><button type="button" class="dk-btn2" id="ar-updbtn">Cek update</button></div>
              <pre id="ar-log"></pre></section>
          </div>
        </div>
`;
      panel.style.display = S.panelOpen ? '' : 'none';
      document.body.appendChild(panel);

      panel.querySelectorAll('[data-k]').forEach((el) => {
        const k = el.dataset.k;
        if (el.type === 'checkbox') el.checked = !!S[k]; else el.value = S[k];
        el.addEventListener('change', () => {
          if (el.type === 'checkbox') S[k] = el.checked;
          else if (el.type === 'number') { const v = parseFloat(el.value); S[k] = isNaN(v) ? DEF[k] : v; el.value = S[k]; }
          else S[k] = el.value;
          if (k === 'delayMax' && S.delayMax < S.delayMin) { S.delayMax = S.delayMin; el.value = S.delayMax; }
          saveS();
          if (k === 'on') {
            log(S.on ? '▶️ Auto-reply nyala' : '⏸️ Auto-reply mati');
            if (!S.on) [...timers.keys()].forEach((id) => cancel(id, 'dimatiin'));
          }
          if (k === 'on' || k === 'filterIds') handled.clear();
          scheduleSweep(200);
          ui();
        });
      });

      // 1.5.1: setelan sapaan (mode, jam, teks)
      if (SAPA) {
        panel.querySelectorAll('[data-s]').forEach((el) => {
          const k = el.dataset.s, slot = el.dataset.slot;
          if (k === 'mode') el.value = SAPA.getMode();
          if (k === 'jam') el.value = SAPA.getJam(slot);
          if (k === 'teks') el.value = SAPA.getTeks(slot);
          if (k === 'tag') el.value = SAPA.getTag(slot);
          el.addEventListener('change', () => {
            if (k === 'tag') { SAPA.setTag(slot, el.value); el.value = SAPA.getTag(slot); log(`👋 Sapaan ${slot} pakai #${SAPA.getTag(slot)}`); }
            if (k === 'mode') { SAPA.setMode(el.value); log(`👋 Sapaan komputer ini: ${el.value}`); }
            if (k === 'jam') {
              const v = Math.round(+el.value);
              if (v >= 0 && v <= 23) { SAPA.setJam(slot, v); log(`👋 Sapaan ${slot} mulai jam ${v}`); }
              else el.value = SAPA.getJam(slot);
            }
            if (k === 'teks') { SAPA.setTeks(slot, el.value); log(`👋 Teks sapaan ${slot} disimpan`); }
            ui();
          });
        });
      }

      const body = panel.querySelector('#ar-body');
      const minBtn = panel.querySelector('#ar-min');
      const applyMin = () => { body.style.display = S.minimized ? 'none' : ''; minBtn.textContent = S.minimized ? '+' : '–'; };
      applyMin();
      minBtn.onclick = () => { S.minimized = !S.minimized; saveS(); applyMin(); };
      panel.querySelector('#ar-x').onclick = () => showPanel(false);
      // 1.7.0: tombol update
      // 2.1.1: tombol digambar ulang sesudah selesai (dulu nyangkut di 'Ngecek update...')
      const doUpd = async () => { const p = env.updClick(); ui(); await p; if (!stopped) ui(); };
      setInterval(() => { if (panel && panel.style.display !== 'none') ui(); }, 1000);
      panel.querySelector('#ar-upd').onclick = doUpd;
      panel.querySelector('#ar-updbtn').onclick = doUpd;

      // ---- geser panel di dalam halaman (tarik judulnya) ----
      const pos = null;
      if (pos) Object.assign(panel.style, { left: pos.x + 'px', top: pos.y + 'px', right: 'auto', bottom: 'auto' });
      panel.querySelector('#ar-drag').addEventListener('mousedown', (e) => {
        if (pip || MG) return;
        e.preventDefault();
        const r = panel.getBoundingClientRect();
        const dx = e.clientX - r.left, dy = e.clientY - r.top;
        const move = (ev) => {
          const x = Math.min(Math.max(0, ev.clientX - dx), innerWidth - 60);
          const y = Math.min(Math.max(0, ev.clientY - dy), innerHeight - 30);
          Object.assign(panel.style, { left: x + 'px', top: y + 'px', right: 'auto', bottom: 'auto' });
        };
        const up = () => {
          document.removeEventListener('mousemove', move);
          document.removeEventListener('mouseup', up);
          GM_setValue('panelPos', { x: parseInt(panel.style.left), y: parseInt(panel.style.top) });
        };
        document.addEventListener('mousemove', move);
        document.addEventListener('mouseup', up);
      });

      // ---- pisahin panel jadi jendela sendiri (Document Picture-in-Picture) ----
      panel.querySelector('#ar-pop').onclick = async () => {
        if (pip) { pip.close(); return; }
        const api = W.documentPictureInPicture || window.documentPictureInPicture;
        if (!api) { log('⚠️ Chrome lu belum dukung jendela terpisah (butuh Chrome 116+)'); return; }
        try {
          pip = await api.requestWindow({ width: 340, height: 640 });
        } catch (e) { log('⚠️ Gagal bikin jendela: ' + e.message); return; }
        const d = pip.document;
        d.title = '🤖 Auto Reply';
        d.body.style.cssText = 'margin:0;background:#1f2229';
        savedCss = panel.style.cssText;
        panel.style.cssText =
          'background:#1f2229;color:#eee;font:12px sans-serif;padding:8px 10px;box-sizing:border-box;' +
          'width:100%;min-height:100vh;overflow:auto';
        d.body.appendChild(panel);
        panel.querySelector('#ar-pop').textContent = '⇲';
        panel.querySelector('#ar-pop').title = 'Balikin panel ke halaman MEGA';
        log('🪟 Panel dipisah. Tutup jendelanya buat balikin.');
        pip.addEventListener('pagehide', () => {
          pip = null;
          if (stopped) return;   // 1.7.0: lagi di-update, panel lama ga usah dibalikin
          panel.style.cssText = savedCss;
          panel.style.display = S.panelOpen ? '' : 'none';
          document.body.appendChild(panel);
          panel.querySelector('#ar-pop').textContent = '⧉';
          panel.querySelector('#ar-pop').title = 'Pisahin jadi jendela sendiri (bisa ditaruh di luar Chrome)';
          ui();
        });
        ui();
      };
      ui();
    }
    let pip = null, savedCss = '';
    onStop(() => { if (pip) pip.close(); });

    // =================== 1.5.0 TOMBOL 🤖 DI MENU KIRI (di atas Billing) ===================
    let nav = null;
    const NAV_SVG = '<svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" width="24" height="24">'
      + '<path stroke="currentcolor" stroke-linecap="round" stroke-linejoin="round" stroke-width="2" '
      + 'd="M12 3v3M7 6h10a3 3 0 0 1 3 3v6a3 3 0 0 1-3 3H7a3 3 0 0 1-3-3V9a3 3 0 0 1 3-3zM9 11v1M15 11v1M10 15h4"/></svg>';
    function navInject() {
      if (nav && nav.isConnected) return;
      if (MG) { navInjectMega(); return; }
      const tx = document.querySelector('a[data-testid="settings-nav-item"]');
      if (SITE === 'text') { if (tx) navInjectText(tx); return; }
      const a = document.querySelector('li#Billing a, a[aria-label="Billing"]');
      const inner = a && a.closest('li');
      if (!inner) return;
      const outer = inner.parentElement && inner.parentElement.closest('li');
      const holder = outer && outer.parentElement && outer.parentElement.tagName === 'UL' ? outer : inner;
      nav = holder.cloneNode(false);
      nav.removeAttribute('id');
      nav.id = 'csw-ar-nav';
      const wrap = holder === outer ? inner.cloneNode(false) : null;
      if (wrap) wrap.removeAttribute('id');
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = a.className;
      btn.setAttribute('aria-label', 'Auto Reply');
      btn.title = 'Auto Reply (setelan & isi balasan)';
      btn.innerHTML = `<span class="${(a.firstElementChild && a.firstElementChild.className) || ''}">${NAV_SVG}</span><i class="csw-ar-led"></i>`;
      btn.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); showPanel(!(S.panelOpen && (pip || panel?.style.display !== 'none'))); });
      (wrap || nav).appendChild(btn);
      if (wrap) nav.appendChild(wrap);
      holder.parentElement.insertBefore(nav, holder);
      updateNav();
    }
    // 2.11.0: sidebar Text: div.navigation-item > div.trigger > a  (+ span label) -> tombol 🤖 ditaruh di atas Settings
    function navInjectText(a) {
      const trig = a.parentElement, item = trig && trig.parentElement;
      if (!item || !item.parentElement) return;
      nav = item.cloneNode(false);
      nav.id = 'csw-ar-nav';
      const t = trig.cloneNode(false);
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = a.className;
      btn.setAttribute('aria-label', 'Auto Reply');
      btn.title = 'Auto Reply (setelan & isi balasan)';
      btn.innerHTML = `<span class="${(a.firstElementChild && a.firstElementChild.className) || ''}">${NAV_SVG}</span><i class="csw-ar-led"></i>`;
      btn.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); showPanel(!(S.panelOpen && (pip || panel?.style.display !== 'none'))); });
      t.appendChild(btn);
      nav.appendChild(t);
      const lab = [...item.children].find((c) => c !== trig && c.tagName === 'SPAN');
      if (lab) { const l = lab.cloneNode(false); l.textContent = 'Bot'; nav.appendChild(l); }
      item.parentElement.insertBefore(nav, item);
      updateNav();
    }
    function navInjectMega() {
      const tabs = document.getElementById('tabs');
      if (!tabs) return;
      nav = document.createElement('div');
      nav.id = 'csw-ar-nav';
      nav.style.cssText = 'display:contents';
      nav.innerHTML = `<button type="button" class="ni" title="Auto Reply & sapaan (CS Helper)">${NAV_SVG}<span class="lbl">Setting CS</span><i class="csw-ar-led"></i></button>`;
      nav.querySelector('button').addEventListener('click', (e) => {
        e.preventDefault(); e.stopPropagation();
        showPanel(!(S.panelOpen && (pip || panel?.style.display !== 'none')));
      });
      tabs.appendChild(nav);
      updateNav();
    }
    function updateNav() {
      if (!nav) return;
      const b = nav.querySelector('button');
      if (!b) return;
      const v = S.on ? 'on' : 'off';
      if (b.dataset.ar !== v) b.dataset.ar = v;
      const open = S.panelOpen ? '1' : '';
      if ((b.dataset.open || '') !== open) { if (open) b.dataset.open = open; else delete b.dataset.open; }
    }
    setInterval(() => { try { navInject(); } catch (e) { /* */ } }, 1000);

    if (document.body) buildPanel();
    else on(document, 'DOMContentLoaded', buildPanel);
    // 1.7.0: habis update tanpa refresh -> langsung numpang koneksi LiveChat yang udah kebuka
    if (env.sock) attach(env.sock);

    // =================== API buat centang di daftar chat ===================
    const low = (s) => String(s || '').toLowerCase().trim();
    return {
      isOn: () => !!S.on,
      panel: (v) => showPanel(v),
      isTracked(id, name) {
        const e = entries().map(low);
        return e.includes(low(id)) || (!!name && e.includes(low(name)));
      },
      toggle(id, name) {
        const e = entries();
        const hit = (x) => low(x) === low(id) || (!!name && low(x) === low(name));
        if (e.some(hit)) {
          S.filterIds = e.filter((x) => !hit(x)).join('\n');
          log(`☐ ${name || id}: auto reply dimatiin`);
        } else {
          S.filterIds = e.concat(id).join('\n');
          if (!S.on) { S.on = true; log('▶️ Auto-reply nyala'); }
          log(`☑ ${name || id}: auto reply aktif`);
        }
        saveS();
        syncFilterBox();
        handled.clear();
        scheduleSweep(200);
      },
    };
  }

  const AR = SITE === 'lc' || SITE === 'text' || SITE === 'mega' ? initAutoReply() : null;

  // #####################################################################
  // 2.0.0 JALUR CEK WD: "bridge" = lewat bridge.py (LiveChat & panel UG beda profil/komputer)
  //                     "langsung" (2.1.0, "Tanpa tab") = LiveChat nanya panel UG di belakang layar
  //                     "profil" = LiveChat & panel UG di profil Chrome yang SAMA, tanpa bridge
  //                               (ngobrol lewat penyimpanan Tampermonkey script ini)
  // Dipilih per browser lewat menu ikon slider daftar chat: "Jalur cek WD".
  // #####################################################################
  // timer lewat Worker: Chrome tidak memperlambatnya walau tab panel di belakang / di-minimize
  function every(ms, fn) {
    let stop;
    try {
      const w = new Worker(URL.createObjectURL(new Blob([`setInterval(() => postMessage(0), ${ms})`])));
      w.onmessage = () => { if (!stopped) fn(); };
      stop = () => w.terminate();
    } catch (e) { // CSP halaman melarang Worker -> timer biasa
      const id = setInterval(fn, ms);
      stop = () => window.clearInterval(id);
    }
    onStop(stop);
    return stop;
  }

  // ---------- tabel transaksi panel UG (dipakai jalur "1 Profil" & "Tanpa tab") ----------
  // kolom diambil berdasarkan judul header tabel, jadi urutan kolom tidak masalah
  const COLS = {
    username: /user\s*name/i,
    status: /^status/i,
    by: /confirm|reject|approve|process|by/i,
    note: /note|remark|keterangan/i,
    debit: /^debit/i,
    date: /transaction\s*date/i,
  };
  // aturan balasan otomatis berdasarkan withdraw terbaru; yang pertama cocok dipakai
  const RULES = [
    { key: 'dc', test: r => /double\s*confirm/i.test(r.status) },
    { key: 'wal', test: r => /gangguan\s*wd|metode\s*bank\s*atau\s*e-?wallet\s*lain/i.test(r.note) },
  ];
  const cellTxt = (c) => ((c && (c.innerText || c.textContent)) || '').trim();
  // 2.5.0: GIGA nempelin badge di dalam link username -> ambil tulisan username-nya aja
  const cellUser = (c) => {
    const a = c && c.querySelector('a');
    const t = a ? [...a.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent).join(' ').replace(/\s+/g, ' ').trim() : '';
    return t || cellTxt(c).replace(/\s+/g, ' ');
  };
  function scrapeRows(root, user) {
    for (const t of root.querySelectorAll('table')) {
      const heads = [...t.querySelectorAll('thead th')].map(cellTxt);
      const idx = {};
      for (const k in COLS) idx[k] = heads.findIndex(h => COLS[k].test(h));
      if (idx.username < 0 || idx.status < 0) continue;
      return [...t.querySelectorAll('tbody tr')]
        .filter(tr => tr.cells.length > 1 && cellUser(tr.cells[idx.username]).toLowerCase() === user.toLowerCase())
        .map(tr => {
          const get = k => idx[k] >= 0 ? cellTxt(tr.cells[idx[k]]) : '';
          return { status: get('status'), by: get('by'), note: get('note'), debit: get('debit'), date: get('date').replace(/^Game Wallet\s*/i, '').slice(0, 19) };
        });
    }
    return null; // tabel belum ada
  }
  // withdraw = baris dengan Debit bukan 0; tabel urut terbaru di atas, jadi ambil yang pertama
  const latestWD = rows => (rows || []).filter(r => r.debit && !/^0(\.0+)?$/.test(r.debit.replace(/,/g, ''))).slice(0, 1);

  const WDQ = (() => {
    const BR = 'http://127.0.0.1:8765';
    const P = 'wdq|', R = 'wdres|', UMUR = 5 * 60000;   // antrean lebih tua dari 5 menit dibuang
    // 2.4.0: cuma 2 jalur. 1 Profil = cek di belakang layar (dulu "Tanpa tab"); nilai lama 'profil' ikut jadi itu
    // 2.0.0 (MEGA): BO ditanya langsung dari browser ini. Login-nya dari profil Chrome ini, atau dari cookies yang ditempel di Setting.
    const jalur = () => 'langsung';
    const mode = () => GM_getValue('boMode', 'profil');
    const ck = () => GM_getValue('boCookie', null);
    // cookies cuma ikut ke alamat BO yang diisi user, tidak ke alamat lain
    function login(url) {
      if (mode() !== 'cookie') return { anonymous: false };
      const c = ck();
      if (!c || !c.v) throw new Error('cookies BO belum diisi (Setting CS > Koneksi BO)');
      if (new URL(url).origin !== GM_getValue('wdPanelUrl', '')) throw new Error('BO mengarah ke alamat lain, cookies tidak dikirim');
      return { anonymous: true, cookie: c.v };
    }
    function setCookie(v) {
      tok = ''; al = null;
      if (v === null) { GM_deleteValue('boCookie'); return ''; }
      let t = String(v).trim().replace(/^cookie:\s*/i, '');
      if (/^\[/.test(t)) { try { t = JSON.parse(t).map((x) => x.name + '=' + x.value).join('; '); } catch (e) { return 'Cookies-nya nggak kebaca.'; } }
      t = t.replace(/[\r\n]+/g, ' ').trim();
      if (!/^[^=;\s]+=[^;]*/.test(t)) return 'Itu bukan cookies. Formatnya: nama=isi; nama=isi';
      GM_setValue('boCookie', { v: t, at: Date.now() });
      return '';
    }
    const cookieInfo = () => { const c = ck(); return c && c.v ? c.v.split(';').filter((x) => x.includes('=')).length + ' cookies tersimpan ' + new Date(c.at).toLocaleString('id-ID', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : 'Belum ada cookies'; };
    const gx = (method, url, body) => new Promise((res, rej) => GM_xmlhttpRequest({
      method, url, timeout: 5000, headers: { 'Content-Type': 'application/json' },
      data: body ? JSON.stringify(body) : undefined,
      onload: (r) => { try { res(JSON.parse(r.responseText) || {}); } catch (e) { res({}); } },
      onerror: () => rej(new Error('bridge mati? jalankan bridge.py')), ontimeout: () => rej(new Error('bridge timeout')),
    }));
    // ---------- 2.1.0 jalur "langsung" (Tanpa tab): tanya panel UG di belakang layar ----------
    // pakai sesi login panel UG di Chrome ini; tab panel ga perlu kebuka. Alamat panel kecatat otomatis
    // waktu halaman transaction panel UG pernah dibuka sekali di profil ini.
    let tok = '';
    // 2.5.0: xhr=false -> kirim kayak form biasa (tanpa X-Requested-With), dipakai search Account List
    // 2.2.2: batas waktu sendiri (kadang GM_xmlhttpRequest nyangkut tanpa kabar)
    const batas = (p) => Promise.race([p, new Promise((r, rej) => setTimeout(() => rej(new Error('BO kelamaan jawab, coba lagi')), 16000))]);
    // 2.4.3: lama tiap permintaan ke BO dicatat (Setting CS > Koneksi BO). Cuma nama halaman, tanpa ID / isi. Nggak disimpan.
    const cepat = [];
    function ukur(method, url, p) {
      const t0 = Date.now(), hal = new URL(url).pathname.replace(/\/\d[^/]*/g, '/…');
      const beres = (st) => {
        cepat.unshift(new Date(t0).toTimeString().slice(0, 8) + '  ' + ((Date.now() - t0) / 1000).toFixed(1) + ' dtk  ' + method + ' ' + hal + '  ' + st);
        cepat.length = Math.min(cepat.length, 30);
      };
      p.then((r) => beres(r.status), () => beres('GAGAL'));
      return p;
    }
    const gt = (method, url, data, xhr) => ukur(method, url, batas(gt0(method, url, data, xhr)));
    const gt0 = (method, url, data, xhr = true) => new Promise((res, rej) => GM_xmlhttpRequest({
      method, url, data, timeout: 15000, ...login(url),
      headers: data ? Object.assign({ 'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8' }, xhr ? { 'X-Requested-With': 'XMLHttpRequest' } : {}) : {},
      onload: res, onerror: () => rej(new Error('BO nggak bisa dihubungi')), ontimeout: () => rej(new Error('BO kelamaan jawab')),
    }));
    const parse = (html) => new DOMParser().parseFromString(html || '', 'text/html');
    // ---------- 2.5.0: halaman Transaksi BO UG dan GIGA dipisah (alamat + isian form beda) ----------
    // jenis: '' semua, '1' debit (withdraw), '2' credit (deposit). by: user_name / transaction_id / acc_num / Search (semua member)
    const TRX_BO = {
      UG: {
        form: '/transaction', ajax: '/transaction_ajax',
        kenal: (d) => !!d.getElementById('lahanat_member'),
        isi(f) {
          const o = [['promo_data', '1'], ['show_subsidi', '0'], ['_token', tok], ['daterange', rentang(f)], ['_token', tok],
            ['recordType', f.jenis || ''], ['all', '0'], ['form_option', f.by || 'Search'], ['agent_id', '']];
          for (const k of ['user_name', 'acc_name', 'acc_num', 'transaction_id', 'ref_id', 'ref_no']) o.push([k, k === f.by ? f.q : '']);
          o.push(['status', f.status || 'all']);
          for (const m of f.metode || []) o.push(['fund_methods[]', m]);
          o.push(['approved_user', ''], ['show_promotion', 'on']);
          return o;
        },
      },
      GIGA: {
        form: '/transactions/transaction_new_record', ajax: '/transactions/transaction_new_record_ajax',
        kenal: (d) => !!d.querySelector('#searchForm [name="search_criteria"]'),
        isi(f) {
          const semua = !f.by || f.by === 'Search';
          const o = [['_token', tok], ['daterange', rentang(f)], ['_token', tok],
            ['recordType', { 1: '2', 2: '1' }[f.jenis] || '0'],          // GIGA kebalik dari UG: 1 = Credit, 2 = Debit
            ['search_criteria', semua ? '0' : f.by], ['search_field', semua ? '' : f.q], ['player_remark', '0'], ['status', f.status || 'all']];
          for (const m of f.metode || []) o.push(['fund_methods[]', m]);
          o.push(['approved_by', '0'], ['show_promotion', 'on']);
          return o;
        },
      },
    };
    const rentang = (f) => f.dari + '  00:00:00 - ' + f.sampai + '  23:59:59';
    // jenis BO diingat per alamat. Belum tahu -> coba UG dulu, 404 -> GIGA
    const jenisBO = (base) => ((GM_getValue('boJenis', {}) || {})[base] === 'GIGA' ? 'GIGA' : 'UG');
    const ingatBO = (base, j) => GM_setValue('boJenis', Object.assign({}, GM_getValue('boJenis', {}), { [base]: j }));
    async function formTrx(base) {
      const awal = jenisBO(base);
      let r, d;
      for (const j of [awal, awal === 'UG' ? 'GIGA' : 'UG']) {
        r = await gt('GET', base + TRX_BO[j].form);
        d = parse(r.responseText);
        const t = d.querySelector('input[name="_token"]');
        if (t && TRX_BO[j].kenal(d)) {
          if (j !== awal) ingatBO(base, j);
          tok = t.value;
          return d;
        }
        if (r.status !== 404) break;
      }
      // 2.3.1: diagnosa - panel ngasih apa sebenarnya
      let path = '';
      try { const u = new URL(r.finalUrl || base); path = (u.origin !== base ? u.host : '') + u.pathname; } catch (e) { /* */ }
      const info = `HTTP ${r.status || '?'} ${path} "${(d.title || '').trim().slice(0, 40)}"`;
      console.log('%c[WD] panel ngasih:', 'color:#c00', info, (r.responseText || '').slice(0, 300));
      if (d.querySelector('input[name="p"], input[type="password"]'))
        throw new Error(mode() === 'cookie' ? 'BO minta login lagi: cookies sudah habis, ambil yang baru' : 'BO belum login di profil Chrome ini. Login dulu di tab lain');
      throw new Error('halaman panel ga dikenal (' + info + ') - alamat panel bener?');
    }
    const pad = (n) => String(n).padStart(2, '0');
    const ymd = (d) => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
    // isi persis kayak form Search panel (rentang default panel: kemarin 00:00 - hari ini 23:59)
    async function cari(base, user, recordType) {
      for (let i = 0; i < 2; i++) {
        if (!tok || i) await formTrx(base);
        const now = new Date(), kmrn = new Date(Date.now() - 86400000), B = TRX_BO[jenisBO(base)];
        const body = new URLSearchParams(B.isi({ by: 'user_name', q: user, jenis: recordType, dari: ymd(kmrn), sampai: ymd(now) }));
        const rows = scrapeRows(parse((await gt('POST', base + B.ajax, body.toString())).responseText), user);
        if (rows) return rows;   // tabel ga ada -> token basi / sesi habis: ambil token baru, coba sekali lagi
      }
      throw new Error('panel UG ga ngasih tabel (sesi habis? login ulang di panel)');
    }
    async function lookup(user) {
      const base = GM_getValue('wdPanelUrl', '');
      if (!base) throw new Error('alamat BO belum diisi (Setting CS > Koneksi BO)');
      let wd = latestWD(await cari(base, user, '1'));            // 1 = Debit (cuma withdraw)
      if (!wd.length) wd = latestWD(await cari(base, user, '')); // jaga-jaga: semua transaksi, cara lama
      return Object.assign({ user, found: !!wd[0], ts: Date.now() }, wd[0] || {});
    }
    // ---------- 2.5.0 CEK TO: Account List -> ID member -> Member Detail (Total Target TO + Promotion Turnover) ----------
    const numOf = (s) => { const v = parseFloat(String(s || '').replace(/[^\d.\-]/g, '')); return isNaN(v) ? 0 : v; };
    const tx = (e) => ((e && e.textContent) || '').replace(/\s+/g, ' ').trim();
    // 2.4.4: tabel Account List kebaca tapi isinya kosong ("No data available in table") = datanya memang nggak ada.
    //        Tabelnya nggak ada sama sekali = BO belum jawab bener, JANGAN dibilang nggak ada.
    const adaTabel = (d) => !!d.querySelector('[id^="uname_"]') || /no data available in table/i.test(tx(d.body))
      || [...d.querySelectorAll('table th')].some((h) => /^(account name|user\s*name)$/i.test(tx(h)));
    const TANPA_TABEL = 'BO nggak ngasih tabel, jadi belum tentu datanya nggak ada. Coba lagi';
    const loginPage = (d) => !!d.querySelector('input[type="password"], input[name="p"]');

    // 2.2.2: halaman Account List berat -> form-nya disimpan selama panel kebuka (2.4.9, dulu 10 menit), nggak dibuka ulang tiap cek
    let al = null;
    async function formAL(base, segar) {
      const k = base + '|' + mode();
      if (!segar && al && al.k === k) return al.p;
      const ini = al = { k, at: Date.now(), p: ambilAL(base) };
      ini.p.catch(() => { if (al === ini) al = null; });
      return ini.p;
    }
    async function ambilAL(base) {
      const r = await gt('GET', base + '/account_listing'), d = parse(r.responseText), f = d.getElementById('member_search_form');
      if (f) return { d, f };
      if (loginPage(d)) throw new Error(mode() === 'cookie' ? 'BO minta login lagi: cookies sudah habis, ambil yang baru' : 'BO belum login di profil Chrome ini. Login dulu di tab lain');
      throw new Error('form Account List ga ketemu (HTTP ' + r.status + ')');
    }
    // 2.4.9: halaman Account List (+-5 dtk) dibuka duluan di belakang layar, jadi Cek nomor / BO langsung nyari.
    //        Umur > 45 menit -> diganti diam-diam, yang lama tetap dipakai sampai yang baru datang. Sesi ganti -> jalur ulang yang sudah ada.
    function siapAL() {
      const base = GM_getValue('wdPanelUrl', '');
      if (!base) return;
      const lama = al, k = base + '|' + mode();
      if (!lama || lama.k !== k) { formAL(base).catch(() => {}); return; }
      if (lama.ganti || Date.now() - lama.at < 45 * 60000) return;
      lama.ganti = true;
      ambilAL(base).then((x) => { if (al === lama) al = { k, at: Date.now(), p: Promise.resolve(x) }; }, () => { lama.ganti = false; });
    }
    // 2.5.1: isi tab Member Details (details / bank_listing / promotion_turnover)
    //   UG   : GET  /member_details/<tab>/<ID>
    //   GIGA : POST /member_details/<tab>  (player_id)
    async function tabMember(base, tab, id, csrf) {
      const awal = jenisBO(base);
      let r;
      for (const j of [awal, awal === 'UG' ? 'GIGA' : 'UG']) {
        r = j === 'GIGA' ? await gt('POST', base + '/member_details/' + tab, new URLSearchParams({ _token: csrf, player_id: id }).toString())
          : await gt('GET', base + '/member_details/' + tab + '/' + encodeURIComponent(id));
        if (r.status === 404 || r.status === 405) continue;
        if (j !== awal && r.status === 200 && !loginPage(parse(r.responseText))) ingatBO(base, j);
        return r;
      }
      return r;
    }
    const csrfAL = async (base) => { const { d, f } = await formAL(base); return (d.querySelector('meta[name="csrf-token"]') || {}).content || (f.querySelector('[name="_token"]') || {}).value || ''; };
    const idMember = new Map();           // username -> ID member (nggak pernah berubah)
    // isi form Search Account List persis kayak klik Search (Search Criteria = Username)
    async function memberIdOf(base, user, segar) {
      const { d: d0, f } = await formAL(base, segar);
      const labelFor = (re) => {
        const lab = [...f.querySelectorAll('label')].find((l) => re.test(tx(l)));
        if (!lab) return null;
        const id = lab.getAttribute('for');
        return (id && f.querySelector('#' + CSS.escape(id))) || lab.parentElement.querySelector('select,input:not([type=hidden])');
      };
      const crit = (() => { const s = labelFor(/^search criteria$/i); return s && s.tagName === 'SELECT' ? s : null; })()
        || [...f.querySelectorAll('select')].find((s) => [...s.options].some((o) => /^user\s*name$/i.test(tx(o))));
      const uin = (() => { const i = labelFor(/^user\s*name$/i); return i && i.tagName === 'INPUT' ? i : null; })()
        || f.querySelector('input[name="user_name"], input[name="username"], #user_name');
      if (!uin || !uin.name) throw new Error('kolom Username di Account List ga ketemu');
      const body = new URLSearchParams();
      for (const e of f.querySelectorAll('input[name],select[name],textarea[name]')) {
        const t = (e.type || '').toLowerCase();
        if (e.disabled || /^(submit|button|file|reset|image)$/.test(t)) continue;
        if ((t === 'checkbox' || t === 'radio') && !e.checked) continue;
        if (e === uin) { body.append(e.name, user); continue; }
        if (e === crit) {
          const o = [...e.options].find((x) => /^user\s*name$/i.test(tx(x)));
          body.append(e.name, o ? o.value : 'user_name');
          continue;
        }
        if (e.tagName === 'SELECT') {
          if (e.multiple) { for (const o of e.options) if (o.selected) body.append(e.name, o.value); }
          else body.append(e.name, e.value);
          continue;
        }
        body.append(e.name, e.tagName === 'TEXTAREA' ? e.textContent : (e.getAttribute('value') || ''));
      }
      const action = new URL(f.getAttribute('action') || '/account_listing', base + '/').href;
      const r1 = await gt('POST', action, body.toString(), false);
      const d1 = parse(r1.responseText);
      if (!segar && (r1.status !== 200 || loginPage(d1))) return memberIdOf(base, user, true);
      const links = [...d1.querySelectorAll('a[href*="member_details/"]')];
      const a = links.find((l) => tx(l).toLowerCase() === user.toLowerCase());
      if (!a) {
        if (loginPage(d1)) throw new Error('BO belum login / sesi habis');
        if (!adaTabel(d1)) throw new Error(TANPA_TABEL);
        console.log('%c[TO] hasil search ga ada link member:', 'color:#c00', links.map(tx));
        return {};
      }
      const csrf = ((d1.querySelector('meta[name="csrf-token"]') || d0.querySelector('meta[name="csrf-token"]') || {}).content) || '';
      return { id: (a.getAttribute('href').match(/member_details\/([^/?#"']+)/) || [])[1] || '', csrf };
    }

    // Promotion Turnover & Freebet Turnover (isi tab "Promotion Turnover"): baris yang Remaining Turnover-nya masih > 0
    function parsePromos(d) {
      const promos = [];
      const titles = [...d.querySelectorAll('h1,h2,h3,h4,h5,h6')].map(tx);
      [...d.querySelectorAll('table')].forEach((tb, i) => {
        const heads = [...tb.querySelectorAll('thead th')].map(tx);
        const iRem = heads.findIndex((h) => /remaining\s*turnover/i.test(h));
        if (iRem < 0) return;
        const iDate = heads.findIndex((h) => /date/i.test(h)), iAmt = heads.findIndex((h) => /amount/i.test(h));
        // 2.5.2: nama bonus = kolom Remark / Promotion / Bonus name (bukan kolom angka)
        const iName = heads.findIndex((h) => /remark|promo|bonus\s*name|keterangan|description/i.test(h)
          && !/amount|deposit|turnover|multiply|winning|rollover|winlose/i.test(h));
        for (const tr of tb.querySelectorAll('tbody tr')) {
          if (tr.cells.length <= iRem) continue;
          const rem = numOf(tx(tr.cells[iRem]));
          if (rem > 0) promos.push({
            jenis: titles[i] || 'Promotion', remaining: rem,
            date: iDate >= 0 ? tx(tr.cells[iDate]).slice(0, 19) : '', amount: iAmt >= 0 ? tx(tr.cells[iAmt]) : '',
            bonus: iName >= 0 && iName < tr.cells.length ? tx(tr.cells[iName]).slice(0, 80) : '',
          });
        }
      });
      return promos;
    }

    // Sumber data (sama kayak halaman Member Detail):
    //  - POST /check_withdraw_status {player_id} -> status WD (1 = ON, 0 = OFF) + pulsa_array (kotak Target TO; [0] = paling atas)
    //  - GET  /member_details/promotion_turnover/<id> -> tabel Promotion Turnover & Freebet Turnover
    async function toLookup(user, ulang) {
      const base = GM_getValue('wdPanelUrl', '');
      if (!base) throw new Error('alamat BO belum diisi (Setting CS > Koneksi BO)');
      const kId = base + '|' + user.toLowerCase(), simpan = idMember.get(kId);
      let { id, csrf } = simpan ? { id: simpan, csrf: (((await formAL(base)).d.querySelector('meta[name="csrf-token"]') || {}).content) || '' } : await memberIdOf(base, user);
      if (id) idMember.set(kId, id);
      if (!id) return { user, found: false, ts: Date.now() };
      if (!csrf) {   // jaga-jaga: token CSRF dari halaman member
        const dm = parse((await gt('GET', base + '/member_details/' + id)).responseText);
        csrf = ((dm.querySelector('meta[name="csrf-token"]') || {}).content) || '';
      }
      const pPromo = tabMember(base, 'promotion_turnover', id, csrf);      // barengan sama status TO
      pPromo.catch(() => {});
      const rs = await ukur('POST', base + '/check_withdraw_status', batas(new Promise((res, rej) => GM_xmlhttpRequest({
        method: 'POST', url: base + '/check_withdraw_status', data: 'player_id=' + encodeURIComponent(id), timeout: 15000, ...login(base + '/check_withdraw_status'),
        headers: { 'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8', 'X-Requested-With': 'XMLHttpRequest',
          'Accept': 'application/json', 'X-CSRF-TOKEN': csrf },
        onload: res, onerror: () => rej(new Error('BO nggak bisa dihubungi')), ontimeout: () => rej(new Error('BO kelamaan jawab')),
      }))));
      if (rs.status === 419 && !ulang) { al = null; return toLookup(user, true); }      // sesi ganti -> sekali lagi pakai yang baru
      let j;
      try { j = JSON.parse(rs.responseText); } catch (e) {
        console.log('%c[TO] check_withdraw_status ngasih:', 'color:#c00', rs.status, (rs.responseText || '').slice(0, 300));
        throw new Error('status WD/TO ga kebaca (HTTP ' + rs.status + (rs.status === 419 ? ', sesi panel habis' : '') + ')');
      }
      const top = (j.pulsa_array || [])[0];
      const deposit = numOf(top && top.deposit_credit), reached = numOf(top && top.reached_withdraw_TO), target = numOf(top && top.withdraw_TO_target);
      const method = String(j.withdraw_status_update_method || '').trim();
      const wd = (+j.status === 1 ? 'ON' : 'OFF') + (method ? ' (' + method + ')' : '');
      const rp = await pPromo;
      const promos = parsePromos(parse(rp.responseText));
      return { user, found: true, memberId: id, ts: Date.now(), hasTO: !!top, deposit, reached, target,
        sisa: Math.max(0, target - reached), pct: target > 0 ? Math.min(100, (reached / target) * 100) : 0,
        wd, promos, depDate: (top && top.confirm_date) || '' };
    }

    // ---------- 2.2.0 HALAMAN BO: data member, rekening, transaksi, reset password / PIN, kunci, ganti nama ----------
    // Tiap aksi dicek dulu: tombolnya harus ada di BO buat akun yang login (izin BO tetap berlaku). Sesudah itu dicek ulang.
    const bo = (() => {
      const alamat = () => { const b = GM_getValue('wdPanelUrl', ''); if (!b) throw new Error('alamat BO belum diisi (Setting CS > Koneksi BO)'); return b; };
      const HABIS = () => new Error(mode() === 'cookie' ? 'BO minta login lagi: cookies sudah habis, ambil yang baru' : 'BO belum login di profil Chrome ini. Login dulu di tab lain');
      async function hal(path, data) {
        const b = alamat(), url = new URL(path, b + '/');
        if (url.origin !== b) throw new Error('BO mengarah ke alamat lain');
        return cekJawab(await gt(data ? 'POST' : 'GET', url.href, data && data.toString()));
      }
      const tab = async (nama, m) => cekJawab(await tabMember(alamat(), nama, m.detail, await csrfAL(alamat())));
      function cekJawab(r) {
        if (r.status === 419) { al = null; throw new Error('sesi BO habis, coba lagi'); }
        if (r.status !== 200) throw new Error('BO menjawab HTTP ' + r.status);
        return r.responseText || '';
      }
      const dok = (t, aman) => { const d = parse(t); if (!aman && loginPage(d)) throw HABIS(); return d; };
      const isi = (f) => {
        const o = [];
        for (const e of f.querySelectorAll('input[name],select[name],textarea[name]')) {
          const t = (e.type || '').toLowerCase();
          if (e.disabled || /^(submit|button|file|reset|image)$/.test(t) || ((t === 'checkbox' || t === 'radio') && !e.checked)) continue;
          if (e.tagName === 'SELECT' && e.multiple) { for (const x of e.options) if (x.selected) o.push([e.name, x.value]); } else o.push([e.name, e.value || '']);
        }
        return o;
      };
      async function listing(jenis, nilai, segar) {          // jenis: user_name / user_account_number
        const { d: d0, f } = await formAL(alamat(), segar);
        const body = new URLSearchParams();
        let ada = false;
        if (![...f.querySelectorAll('[name="form_option"] option,[name="form_select"] option')].some((o) => o.value === jenis)) return null;   // BO ini nggak punya pilihan itu
        for (const [k, v] of isi(f)) {
          if (k === jenis) ada = true;
          body.append(k, k === 'form_option' || k === 'form_select' ? jenis : k === jenis ? nilai : /^user_(name|mobile|account_number)$/.test(k) ? '' : v);
        }
        if (!ada) body.append(jenis, nilai);
        let d;
        try { d = dok(await hal(f.getAttribute('action') || '/account_listing', body)); } catch (e) {
          if (segar || /kelamaan jawab|nggak bisa dihubungi/.test(e.message)) throw e;   // 2.4.4: BO lagi lambat -> jangan ditambahin beban
          return listing(jenis, nilai, true);          // form simpanan basi (sesi ganti) -> ambil yang baru, sekali
        }
        if (!adaTabel(d)) { if (segar) throw new Error(TANPA_TABEL); return listing(jenis, nilai, true); }
        return { d, d0, f };
      }
      // 2.2.1: nomor rekening / e-wallet -> daftar username pemiliknya. 2.4.6: cari lewat No. HP dibuang (lambat, +-4,5 dtk)
      // 2.4.4: satu per satu, berhenti begitu ketemu. Dulu 2-4 pencarian barengan: BO ngerjainnya antre.
      //        masih() = false -> user sudah cari yang lain, sisanya nggak usah dikirim
      async function pemilik(nomor, masih = () => true, tahap = () => {}) {
        let n = String(nomor).replace(/\D/g, '');
        const coba = [n];
        if (/^62\d{8,}$/.test(n)) coba.unshift('0' + n.slice(2)); else if (/^8\d{8,12}$/.test(n)) coba.unshift('0' + n);
        await formAL(alamat());
        const tugas = coba.map((c) => () => { tahap(); return listing('user_account_number', c); });
        for (const x of tugas) {
          if (!masih()) return [];
          const r = await x();
          if (!r) continue;
          const out = new Map();
          for (const e of r.d.querySelectorAll('[id^="uname_"]')) out.set(tx(e), tx(r.d.getElementById('firstname_' + e.id.slice(6) + '_display')));
          if (out.size === 1) {
            const u = [...out.keys()][0];
            let m = null;
            try { m = baca(dariL(r, u)); if (!m.status || !m.suspend) m = null; } catch (e) { /* baris nggak lengkap -> dicari lagi lewat username */ }
            return [{ user: u, nama: out.get(u), m }];
          }   // datanya sudah lengkap, nggak perlu cari lagi
          if (out.size) return [...out].map(([user, nama]) => ({ user, nama }));
        }
        return [];
      }
      // 2.4.7: nomor ini sudah dipakai ID mana? Cuma lewat No. rekening / e-wallet, satu permintaan, terus nomornya dicocokin PERSIS ke daftar rekening member.
      //        [] = BO jawab kosong (belum terdaftar). pasti = false -> BO nemu, tapi nomor persisnya nggak kebaca di daftar rekening ID itu.
      async function terdaftar(num, masih = () => true) {
        const L = await listing('user_account_number', num);
        if (!L) throw new Error('Pencarian No. rekening nggak ada di BO ini.');
        const inti = (x) => String(x).replace(/\D/g, '').replace(/^(62|0)(?=8)/, '');
        const out = [], U = [...new Set([...L.d.querySelectorAll('[id^="uname_"]')].map(tx))].filter(Boolean);
        for (const [i, user] of U.entries()) {
          if (!masih()) return out;
          const x = { user, pasti: false, bank: '', nama: '', status: '' };
          if (i < 5) {
            try {
              const c = (await rekening(baca(dariL(L, user)))).find((y) => inti(y.no) === inti(num));
              if (c) Object.assign(x, { pasti: true, bank: c.bank || c.jenis, nama: c.nama, status: c.status });
            } catch (e) { /* daftar rekening nggak kebaca -> tetap ditulis, tapi belum pasti */ }
          }
          out.push(x);
        }
        return out.some((x) => x.pasti) ? out.filter((x) => x.pasti) : out;
      }
      // cari member yang username-nya PERSIS sama
      async function baris(user) {
        const L = await listing('user_name', user);
        if (!L) throw new Error('Pencarian Username nggak ada di BO ini.');
        return dariL(L, user);
      }
      function dariL(L, user) {
        const { d, d0, f } = L, el = [...d.querySelectorAll('[id^="uname_"]')].filter((e) => tx(e).toLowerCase() === user.toLowerCase());
        if (!el.length) throw Object.assign(new Error('Username ' + user + ' nggak ada di BO.'), { kosong: true });
        if (el.length > 1) throw new Error('Ada lebih dari satu username ' + user + ', buka langsung di BO.');
        const id = el[0].id.slice(6), tr = el[0].closest('tr');
        const csrf = ((d.querySelector('meta[name="csrf-token"]') || d0.querySelector('meta[name="csrf-token"]') || {}).content) || (f.querySelector('[name="_token"]') || {}).value || '';
        if (!/^\w+$/.test(id) || !tr) throw new Error('Data member nggak kebaca.');
        return { d, tr, id, csrf, user: tx(el[0]) };
      }
      function baca(b) {
        const { tr, id, d } = b, heads = [...tr.closest('table').querySelectorAll('thead th')].map((h) => tx(h).toLowerCase());
        const kol = (re) => { const i = heads.findIndex((h) => re.test(h)); return i >= 0 && tr.cells[i] ? tx(tr.cells[i]) : ''; };
        const tampil = (k) => tx(d.getElementById(k + '_' + id + '_display'));
        const a = tr.querySelector('a[href*="member_details/"]');
        return { id, user: b.user, detail: ((a && a.getAttribute('href').match(/member_details\/([^/?#"']+)/)) || [])[1] || id,
          nama: tampil('firstname') || kol(/^account name$/), status: tampil('status'), suspend: tampil('suspend'),
          saldo: kol(/^(credit )?balance$/), ref: kol(/^referral balance$/), terakhir: kol(/^last deposit date$/), masuk: kol(/^last login time$/), daftar: kol(/^created date$/),
          remark: kol(/^player remark$/), info: heads.map((h, i) => [tx(tr.closest('table').querySelectorAll('thead th')[i]), tr.cells[i] ? bersih(tr.cells[i]) : '']).filter(([h, v]) => h && v && !/^(#|edit|status|suspend)$/i.test(h)),
          // GIGA: kolom Account Name dimatiin BO kalau akunnya nggak punya izin ganti nama
          bisa: { edit: !!tr.querySelector('[onclick*="edit_button"]'), nama: !!tr.querySelector('[onclick*="edit_button"]') && !(d.getElementById('ref_id_' + id) && (d.getElementById('firstname_' + id) || {}).disabled), sandi: !!tr.querySelector('[onclick*="account_password_edit"]') } };
      }
      // isi sel tanpa pilihan dropdown / tombol (dulu "On" kebaca "On On Off")
      function bersih(td) {
        const s = td.querySelector('[id$="_display"]');
        if (s) return tx(s);
        const c = td.cloneNode(true);
        c.querySelectorAll('select,option,input,textarea,button,script,style,i').forEach((e) => e.remove());
        return tx(c).slice(0, 200);
      }
      // 2.3.0: halaman Member Details (Basic Information, Level, Saldo, Status WD, riwayat Status/Suspend, Catatan)
      async function detail(m) {
        const d = dok(await tab('details', m));
        const nilai = (td) => {
          const s = [...td.querySelectorAll('select')].map((e) => (e.options[e.selectedIndex] ? tx(e.options[e.selectedIndex]) : '')).filter(Boolean);
          if (s.length) return s.join(' / ');
          const cb = td.querySelector('input[type="checkbox"]');
          if (cb) return cb.checked ? 'Ya' : 'Tidak';
          const i = [...td.querySelectorAll('input:not([type=hidden]):not([type=radio]),textarea')].map((e) => String(e.value || e.textContent || '').trim()).filter(Boolean);
          return i.length ? i.join(' / ') : bersih(td);
        };
        const JUDUL = /^(basic information|account information|member level|member deposit bank group|member turnover withdraw status|balance information|rewards program.*|status|(internal )?notes information)$/i;
        const sek = [];
        let cur = null;
        for (const tr of d.querySelectorAll('tr')) {
          if (tr.closest('.modal')) continue;
          const c = [...tr.children], isi = c.filter((x) => tx(x));
          if (isi.length === 1 && JUDUL.test(tx(isi[0]))) { cur = { h: tx(isi[0]), kv: [] }; sek.push(cur); continue; }
          if (!cur) continue;
          for (let i = 0; i < c.length - 1; i++) {
            const l = tx(c[i]);
            if (!/:\s*\*?\s*$/.test(l)) continue;
            const v = nilai(c[i + 1]);
            if (v) cur.kv.push([l.replace(/\s*:\s*\*?\s*$/, ''), v.slice(0, 200)]);
          }
        }
        const lt = [...d.querySelectorAll('table')].find((x) => { const h = [...x.querySelectorAll('th')].map(tx); return h.includes('Alias') && h.some((y) => /date/i.test(y)); });
        const nt = d.querySelector('textarea[name="notes"]');
        return { sek: sek.filter((s) => s.kv.length), log: lt ? [...lt.querySelectorAll('tbody tr')].filter((r) => r.cells.length >= 4).map((r) => [...r.cells].slice(0, 4).map(tx)) : [],
          notes: nt ? String(nt.value || nt.textContent || '').trim() : '' };
      }
      // 2.3.0: halaman Transaksi. by: user_name / transaction_id / acc_num / Search (semua member)
      let opsi = null;
      async function opsiTrx() {
        const b = alamat();
        if (opsi && opsi.b === b && Date.now() - opsi.at < 30 * 60000) return opsi;
        const f = (await formTrx(b)).querySelector('[name="fund_methods[]"]');
        opsi = { b, at: Date.now(), metode: f ? [...f.options].filter((o) => o.value && o.value !== 'all').map((o) => [o.value, tx(o)]) : [] };
        return opsi;
      }
      async function trx(f) {
        const b = alamat();
        for (let i = 0; i < 2; i++) {
          if (!tok || i) await formTrx(b);
          const B = TRX_BO[jenisBO(b)];
          const d = parse(await hal(B.ajax, new URLSearchParams(B.isi(f))));
          const t = [...d.querySelectorAll('table')].find((x) => { const h = [...x.querySelectorAll('thead th')].map(tx); return h.some((y) => /user\s*name/i.test(y)) && h.some((y) => /^status/i.test(y)); });
          if (!t) { if (loginPage(d)) throw HABIS(); continue; }
          const H = [...t.querySelectorAll('thead th')].map(tx), ix = (re) => H.findIndex((h) => re.test(h));
          const K = { tgl: ix(/transaction\s*date/i), trx: ix(/transaction\s*id/i), nama: ix(/account\s*name/i), user: ix(/user\s*name/i), refno: ix(/^ref\s*no/i), via: ix(/fund\s*method/i),
            bank: ix(/bank\s*detail/i), status: ix(/^status/i), debit: ix(/^debit/i), kredit: ix(/^credit/i), oleh: ix(/(confirm|comfirm|reject|approv).*by/i), waktu: ix(/(confirm|comfirm|reject).*time/i), note: ix(/note|remark/i) };
          const L = [...t.querySelectorAll('tbody tr')].filter((r) => r.cells.length > 5)
            .map((r) => Object.fromEntries(Object.entries(K).map(([k, n]) => [k, n >= 0 && r.cells[n] ? (k === 'user' ? cellUser(r.cells[n]) : tx(r.cells[n])).slice(0, 300) : ''])));
          return f.by === 'user_name' ? L.filter((r) => r.user.toLowerCase() === f.q.toLowerCase()) : L;
        }
        throw new Error('BO nggak ngasih tabel transaksi (sesi habis? login ulang di BO)');
      }

      async function rekening(m) {
        const d = dok(await tab('bank_listing', m)), out = [];
        for (const e of d.querySelectorAll('[id^="acc_no_"]')) {
          const id = e.id.slice(7);
          if (!/^[a-f0-9]+$/i.test(id)) continue;          // UG angka, GIGA huruf + angka; acc_no_edit_... dilewati
          const g = (p) => tx(d.getElementById(p + id)), h = [...e.closest('table').querySelectorAll('th')].map(tx);
          out.push({ jenis: h.some((x) => /e-?wallet/i.test(x)) ? 'E-wallet' : h.some((x) => /pulsa|phone/i.test(x)) ? 'Pulsa' : 'Bank', bank: g('acc_code_'), nama: g('acc_name_'), no: tx(e), status: g('acc_status_') });
        }
        return out;
      }
      function jawab(t) {
        let j = null;
        try { j = JSON.parse(t); } catch (e) { if (loginPage(parse(t))) throw HABIS(); throw new Error('Jawaban BO nggak kebaca. Cek hasilnya langsung di BO sebelum coba lagi.'); }
        if (j.form_validation) throw new Error('BO menolak: ' + Object.values(j.errors || {}).flat().join(', ').slice(0, 200));
        const s = String(j.s || j.status || '');
        if (!/^(s|success|200|true)$/i.test(s)) throw new Error('BO menolak: ' + String(j.m || j.message || s || 'tanpa keterangan').slice(0, 200));
        return String(j.m || j.message || '').slice(0, 200);
      }
      const pas = async (m) => { const b = await baris(m.user); if (b.id !== m.id) throw new Error('ID member berubah, cari ulang dulu.'); return b; };
      async function formSandi(m) {
        const b = await pas(m);
        if (!baca(b).bisa.sandi) throw new Error('Akun BO ini nggak punya izin ganti password / PIN.');
        // 2.5.3: UG   -> ?id=<ID member>, kolom password
        //        GIGA -> ?id=<ID dalam, 24 huruf/angka dari link Edit Password>&agent_id=<ID member>, kolom player_password
        const G = !b.d.getElementById('refid_' + b.id) && !!b.d.getElementById('ref_id_' + b.id);
        const dalam = G ? (((b.tr.querySelector('[onclick*="account_password_edit"]') || { getAttribute: () => '' }).getAttribute('onclick') || '').match(/\b[a-f0-9]{24}\b/) || [])[0] : m.id;
        if (!dalam) throw new Error('Link Edit Password di BO nggak kebaca.');
        const d = dok(await hal('/account_password_edit?' + new URLSearchParams(G ? { id: dalam, agent_id: m.id } : { id: m.id })), true);
        const p = d.querySelector('input[type="password"][name="' + (G ? 'player_password' : 'password') + '"]'), f = p && p.closest('form'), v = (k) => (f.querySelector('[name="' + k + '"]') || {}).value;
        if (!f || v('id') !== dalam || (G && v('agent_id') !== m.id)) throw new Error('Form password di BO nggak kebaca (sesi habis?).');
        return { b, d, f, G, kolom: p.name };
      }
      async function sandi(m, baru) {
        const { f, kolom } = await formSandi(m), body = new URLSearchParams();
        for (const [k, v] of isi(f)) body.append(k, k === kolom ? baru : v);
        return jawab(await hal('/account_password_edit', body));
      }
      async function pin(m) {
        const { b, d, G } = await formSandi(m);
        if (!d.querySelector('[onclick*="reset_pin"]')) throw new Error('Tombol Reset PIN nggak ada di BO buat akun ini.');
        return jawab(G ? await hal('/_reset_pin', new URLSearchParams({ _token: b.csrf, player_id: m.id }))
          : await hal('/_reset_pin/' + encodeURIComponent(m.id), new URLSearchParams({ _token: b.csrf, id: m.id })));
      }
      // ubah = { kunci: true/false, alasan } atau { nama }. Isian lain dikirim apa adanya (sama dengan Kunci Member 1.0.0)
      async function ubah(m, u) {
        const b = await pas(m), s = baca(b);
        if (!s.bisa.edit) throw new Error('Akun BO ini nggak punya izin edit member.');
        if ('nama' in u && !s.bisa.nama) throw new Error('Akun BO ini nggak punya izin ganti nama (kolomnya dimatiin BO).');
        const el = (k) => b.d.getElementById(k + b.id), nilai = (k) => { const e = el(k); return e ? e.value || '' : ''; };
        const on = /^on$/i.test(s.status) ? '1' : /^off$/i.test(s.status) ? '0' : null, sus = /^no$/i.test(s.suspend) ? '0' : /^(suspended|yes)$/i.test(s.suspend) ? '1' : null;
        // 2.5.2: GIGA -> kolom ref_id_, simpan ke /update_account_listing (sudah dites di akun tes). UG -> refid_, /_account_listing/<ID>
        const G = !el('refid_') && !!el('ref_id_'), R = G ? 'ref_id_' : 'refid_';
        const ref = tx(b.d.getElementById(R + b.id + '_display'));
        // pengaman: ada isian yang nggak kebaca -> jangan simpan, biar data member nggak ikut berubah
        if (on === null || sus === null || !el('firstname_') || !el(R) || nilai('firstname_') !== s.nama || (ref && !nilai(R))) throw new Error('Data member di BO nggak kebaca lengkap, nggak jadi disimpan.');
        const K = 'kunci' in u;
        if (K && on === (u.kunci ? '0' : '1') && sus === (u.kunci ? '1' : '0')) return { m: s, sama: true };
        const inti = { _token: b.csrf, ref_id: nilai(R), firstname: K ? nilai('firstname_') : u.nama, suspend: K ? (u.kunci ? '1' : '0') : sus, status: K ? (u.kunci ? '0' : '1') : on, reason: K ? u.alasan : '' };
        const t = G ? await hal('/update_account_listing', new URLSearchParams({ ...inti, player_id: b.id }))
          : await hal('/_account_listing/' + encodeURIComponent(b.id), new URLSearchParams({ ...inti, lastname: nilai('lastname_'), lock: nilai('lock_'), password: '', selected_social_handle: nilai('social_handles_'), selected_social_handle_val: nilai('social_input_'),
          pin: '', subscription: nilai('subscription_'), _2fa: '' }));
        jawab(t);
        const b2 = await pas(m), z = baca(b2);
        if (K ? !(/^(suspended|yes)$/i.test(z.suspend) === u.kunci && /^off$/i.test(z.status) === u.kunci) : z.nama.toUpperCase() !== u.nama.toUpperCase()) throw new Error('BO belum berubah (Status ' + z.status + ', Suspend ' + z.suspend + ', nama ' + z.nama + '). Cek langsung di BO.');
        if (K && z.nama !== s.nama) throw new Error('NAMA MEMBER IKUT BERUBAH, cek langsung di BO sekarang.');
        if (tx(b2.d.getElementById(R + b.id + '_display')) !== ref) throw new Error('UPLINE REF MEMBER IKUT BERUBAH, cek langsung di BO sekarang.');
        return { m: z };
      }
      return { siap: siapAL, cari: async (u) => baca(await baris(u)), pemilik, terdaftar, detail, trx, opsiTrx, rekening, sandi, pin, ubah, url: (m) => alamat() + '/member_details/' + encodeURIComponent(m.detail) };
    })();

    const keys = (q) => GM_listValues().filter((k) => k.startsWith(P + q + '|')).sort();
    return {
      bo, toLookup, mode, setCookie, cookieInfo, cepat: () => cepat.join('\n') || 'Belum ada permintaan ke BO.',
      setMode: (v) => { GM_setValue('boMode', v); tok = ''; al = null; },
      reset: () => { tok = ''; al = null; },
      tes: async () => { const b = GM_getValue('wdPanelUrl', ''); if (!b) throw new Error('Isi alamat BO dulu.'); await formTrx(b); },
      jalur,
      setJalur: (v) => GM_setValue('wdJalur', v),
      // q: '' = antrean cari di panel, 'dc' / 'wal' = antrean balasan
      async push(q, user) {
        if (jalur() === 'bridge') return gx('POST', BR + '/push' + (q ? '/' + q : ''), { user });
        // tiap item 1 key sendiri, biar tab LiveChat & tab panel ga saling timpa
        if (keys(q).some((k) => GM_getValue(k, '') === user)) return;
        GM_setValue(P + q + '|' + Date.now() + '|' + Math.random().toString(36).slice(2, 6), user);
      },
      async pull(q) {
        if (jalur() === 'bridge') return (await gx('GET', BR + '/pull' + (q ? '/' + q : ''))).user || '';
        for (const k of keys(q)) {
          const u = GM_getValue(k, '');
          GM_deleteValue(k);
          if (u && Date.now() - (+k.split('|')[2] || 0) < UMUR) return u;
        }
        return '';
      },
      async setResult(user, r) {
        if (jalur() === 'bridge') return gx('POST', BR + '/result', Object.assign({ user }, r));
        const now = Date.now();
        for (const k of GM_listValues()) if (k.startsWith(R) && now - ((GM_getValue(k, {}) || {}).ts || 0) > 6 * 3600000) GM_deleteValue(k);
        GM_setValue(R + user.toLowerCase(), Object.assign({ user }, r, { ts: now }));
      },
      async result(user) {
        if (jalur() === 'bridge') return gx('GET', BR + '/result?user=' + encodeURIComponent(user));
        return GM_getValue(R + user.toLowerCase(), {}) || {};
      },
      lookup,
      bridge: (method, path, body) => gx(method, BR + path, body),   // 2.3.0: buat halaman worker
    };
  })();

  // #####################################################################
  // BAGIAN D: CEK WITHDRAW + AUTO BALAS #dc / #wal (hanya LiveChat)  - 1.8.0
  // - pesan customer berisi wd/withdraw di chat MANA PUN -> username dikirim ke panel (bridge.py)
  // - panel taruh username di antrean /pull/dc atau /pull/wal -> teksnya dikirim ke chat itu
  // Cuma tab pengirim yang jalan (biar ga dobel kalau LiveChat kebuka di banyak tab).
  // #####################################################################
  function initWD() {
    const W = PW;
    const WD_AKTIF = true;
    // withdraw + salah ketik (widraw, witdraw, withdrw), wd/wdnya/wd2, tarik/penarikan
    const WD = /\bwd|w\w{0,3}dr\w?w|\btarik|penarikan/i;
    const ONLY_MINE = true; // cuma chat yang lagi dipegang akun lo
    // isi canned response #dc (dikirim lewat koneksi, jadi shortcut #dc tidak bisa dipakai di sini)
    const DC_TEXT = `Hallo bosskuu 🙌✨

Untuk ID Anda, saat ini proses withdraw sedang berjalan melalui sistem auto withdraw ya bossku 💸

Namun, saat ini sedang ada kendala pada sistem auto withdraw ⚠️
Jika sistem sudah kembali normal, withdraw Anda akan langsung diproses ke nomor e-wallet / rekening yang terdaftar di ID Anda ✅✨

Apabila sistem masih belum normal, maka withdraw akan otomatis direject dan saldo akan kembali masuk ke ID Anda ya bossku 👍😊

Mohon ditunggu ya bosskuu 🙏
Terima kasih atas pengertiannya 🔥`;
    // isi canned response #wal
    const WAL_TEXT = `Mohon maaf atas ketidaknyamanannya, bossku 🙏

Untuk saat ini, transaksi withdraw melalui BCA, BNI, BRI, MANDIRI, BSI dan SEABANK sedang mengalami gangguan/offline sementara ya, bossku.

Kami sarankan bossku untuk menggunakan rekening Bank atau E-Wallet alternatif yang tersedia agar proses withdraw dapat tetap dilakukan tanpa harus menunggu layanan kembali normal.

E-Wallet yang dapat digunakan:
- DANA
- GOPAY
- LINKAJA
- OVO
- SHOPEEPAY

Jika bossku ingin menggunakan rekening Bank atau E-Wallet alternatif, silakan berikan nomor rekening/nomor HP dengan nama pemilik yang sama agar dapat kami bantu tambahkan ke akun bossku ya 😉

Terima kasih atas pengertian dan kesabarannya, bossku ❤️`;
    // kunci antrean dari panel -> teks yang dikirim
    const REPLIES = { dc: DC_TEXT, wal: WAL_TEXT };
    // 2.4.0: false = #dc / #wal TIDAK dikirim otomatis; Cek WD cuma nampilin hasil. true = nyalain lagi.
    const AUTO_BALAS = false;

    if (!WD_AKTIF) return null;
    // tab pengirim diatur bagian Sapaan; kalau Sapaan mati, tab ini dianggap pengirim
    const leader = () => !SAPA || SAPA.isLeader();
    const sleep = ms => new Promise(r => setTimeout(r, ms));

    // ---------- badge status (kiri bawah) ----------
    let badge = null, lastLog = 'nunggu koneksi MEGA...';
    const log = t => {
      lastLog = new Date().toTimeString().slice(0, 8) + ' ' + t;
      console.log('%c[WD]', 'color:#0a0;font-weight:bold', t);
      if (badge) badge.textContent = '[WD] ' + lastLog;
    };
    const mkBadge = () => {
      badge = document.createElement('div');
      badge.id = 'csw-wd-badge';
      badge.style.cssText = 'position:fixed;left:64px;bottom:2px;z-index:20;background:#222;color:#0f0;font:11px monospace;' +
        'padding:3px 6px;border-radius:4px;opacity:.85;pointer-events:none;max-width:60vw;white-space:nowrap;overflow:hidden';
      badge.textContent = '[WD] ' + lastLog;
      document.body.appendChild(badge);
    };
    if (document.body) mkBadge(); else on(document, 'DOMContentLoaded', mkBadge);
    onStop(() => { if (badge) badge.remove(); });

    // ---------- numpang koneksi WebSocket LiveChat ----------
    let sock = null, myId = GM_getValue(siteKey('myId'), null), reqN = 0;
    const pend = new Map();

    function attach(ws) {
      sock = ws;
      env.sock = ws;
      const onClose = () => { if (sock === ws) { sock = null; log('koneksi putus, nunggu MEGA nyambung lagi'); } };
      ws.addEventListener('message', onMsg);
      ws.addEventListener('close', onClose);
      onStop(() => { ws.removeEventListener('message', onMsg); ws.removeEventListener('close', onClose); });
      log('terhubung');
    }
    function rtm(action, payload, timeout = 15000) {
      autoSent(action, payload);
      return new Promise((res, rej) => {
        if (stopped || !sock || sock.readyState !== 1) return rej(new Error('koneksi belum siap'));
        const id = 'wd_' + ++reqN + '_' + Date.now();
        pend.set(id, { res, rej });
        setTimeout(() => { if (pend.delete(id)) rej(new Error('timeout ' + action)); }, timeout);
        sock.send(JSON.stringify({ request_id: id, action, payload }));
      });
    }

    // ---------- data chat ----------
    const userChat = new Map(); // username (huruf kecil) -> chat_id
    // username = jawaban "USER ID" di pre-chat form; kalau tidak ada, nama customer
    function usernameOf(chat, events) {
      const forms = (events || []).filter(e => e.type === 'filled_form');
      const f = chat.last_event_per_type?.filled_form?.event;
      if (f) forms.push(f);
      for (const ev of forms)
        for (const fl of ev.fields || [])
          if (/user\s*id|username/i.test(fl.label || '') && typeof fl.answer === 'string' && fl.answer.trim()) return fl.answer.trim();
      return (chat.users || []).find(u => u.type === 'customer')?.name || '';
    }
    const formText = events => (events || []).filter(e => e.type === 'filled_form')
      .flatMap(e => (e.fields || []).map(f => (f.answer && (f.answer.label || f.answer)) || '')).join(' ');
    const mine = users => !ONLY_MINE || (!!myId && (users || []).some(u => u.id === myId && u.present !== false));

    function onMsg(ev) {
      let m;
      try { m = JSON.parse(ev.data); } catch (e) { return; }
      if (m.request_id && pend.has(m.request_id)) {
        const p = pend.get(m.request_id);
        pend.delete(m.request_id);
        if (m.success === false) p.rej(new Error(m.payload?.error?.message || 'error'));
        else p.res(m.payload || {});
        return;
      }
      if (m.action === 'login' && m.type === 'response' && m.payload?.my_profile?.id) {
        myId = m.payload.my_profile.id;
        log('akun agent kebaca, siap jalan di belakang layar');
      }
      if (m.type !== 'push' || !leader()) return;
      const p = m.payload || {};
      // chat baru: pre-chat "Layanan = Withdraw"
      if (m.action === 'incoming_chat' && p.chat) {
        const c = p.chat, evs = c.thread?.events || [];
        if (WD.test(formText(evs))) check(c.id, 'pre-chat withdraw');
      }
      // pesan baru di chat mana pun
      if (m.action === 'incoming_event' && p.event?.type === 'message' && WD.test(p.event.text || '')) {
        check(p.chat_id, '"' + p.event.text.slice(0, 20) + '"', p.event.author_id);
      }
    }

    // pastikan pesan dari customer & chat ini punya lo, lalu kirim username ke panel
    async function check(chatId, why, authorId) {
      try {
        const ch = await rtm('get_chat', { chat_id: chatId });
        const cust = (ch.users || []).find(u => u.type === 'customer');
        if (!cust || (authorId && authorId !== cust.id)) return; // pesan dari agent (mis. teks #dc) tidak dihitung
        if (!mine(ch.users)) return;
        const user = usernameOf(ch, ch.thread?.events);
        if (!user) return log('username tidak ketemu di chat ' + chatId);
        userChat.set(user.toLowerCase(), chatId);
        push(user, why);
      } catch (e) { log('gagal baca chat: ' + e.message); }
    }

    // username sama tidak dikirim ulang dalam 60 detik
    const lastPush = new Map();
    function push(user, why) {
      const k = user.toLowerCase();
      if (Date.now() - (lastPush.get(k) || 0) < 60000) return;
      lastPush.set(k, Date.now());
      if (WDQ.jalur() === 'langsung') {
        log('cek ' + user + ' (' + why + ', tanpa tab)');
        viaLangsung(user, userChat.get(k))
          .then((r) => log(user + ': ' + (r.found ? r.status + (r.note ? ' · ' + r.note : '') : 'tidak ada withdraw')))
          .catch((e) => { lastPush.delete(k); log('⚠️ ' + e.message); });
        return;
      }
      WDQ.push('', user).catch((e) => { lastPush.delete(k); log(e.message); });
      log('cek ' + user + ' (' + why + ')');
    }

    // 2.1.0 jalur "Tanpa tab": cari langsung ke panel, tampilkan di samping Cek WD, jalankan aturan #dc / #wal
    async function viaLangsung(user, chatId) {
      const r = await WDQ.lookup(user);
      if (chatId) boSet(chatId, { wd: r, sibuk: '', err: '' });
      if (chatId) { const l = wdLabel(r); set(chatId, l.html, l.title); }
      const rule = AUTO_BALAS && r.found && RULES.find((x) => x.test(r));
      if (rule) sendReply(user, rule.key);
      return r;
    }

    // ---------- balas #dc / #wal ----------
    const replyDone = new Set(); // "kunci|thread" yang sudah dikirimi
    async function sendReply(user, key) {
      const tag = '#' + key;
      try {
        let chatId = userChat.get(user.toLowerCase());
        if (!chatId) { // belum kenal (mis. tab baru di-refresh): cari di daftar chat
          const r = await rtm('list_chats', { limit: 100 });
          const c = (r.chats_summary || []).find(c => usernameOf(c).toLowerCase() === user.toLowerCase());
          chatId = c?.id;
        }
        if (!chatId) return log(tag + ' batal: chat ' + user + ' tidak ketemu');
        const ch = await rtm('get_chat', { chat_id: chatId });
        const t = ch.thread || {};
        if (t.active === false) return log(tag + ' batal: chat ' + user + ' sudah selesai');
        if (!mine(ch.users)) return log(tag + ' batal: chat ' + user + ' bukan punya lo');
        if (replyDone.has(key + '|' + t.id)) return log(tag + ' sudah pernah dikirim ke ' + user);
        replyDone.add(key + '|' + t.id);
        await rtm('send_event', { chat_id: chatId, event: { type: 'message', text: REPLIES[key], visibility: 'all' } });
        log('✅ ' + tag + ' terkirim ke ' + user);
      } catch (e) { log('⚠️ ' + tag + ' gagal ke ' + user + ': ' + e.message); }
    }

    // ambil antrean balasan dari panel (satu antrean per kunci: /pull/dc, /pull/wal)
    // cuma tab pengirim yang ngambil, biar antrean ga "dimakan" tab lain.
    // 2.4.0: AUTO_BALAS = false -> antrean cuma dibuang (hasil tetap tampil di samping Cek WD), ga ada yang dikirim
    setInterval(async () => {
      if (!sock || !leader()) return;
      for (const key of Object.keys(REPLIES)) {
        try {
          const user = await WDQ.pull(key);
          if (user && !stopped && AUTO_BALAS) sendReply(user, key);
        } catch (e) { /* bridge mati */ }
      }
    }, 2000);

    // ---------- 1.9.0: tombol Cek WD di header chat (samping nama customer) ----------
    // klik -> username dikirim ke panel UG -> hasil (pending / success / reject + note) tampil di sampingnya
    const cekRes = new Map();   // chat_id -> { html, title } hasil terakhir (balik lagi pas chat dibuka ulang)
    // 2.11.0: Text -> /app/inbox/chats/all/<chatId>/<threadId> (folder "all" dll dilewati)
    const chatIdNow = () => MG ? String(MG.cur() && !MG.S.botMode ? MG.cur().id : '') : (location.pathname.match(/\/chats\/(?:[a-z_-]+\/)*([A-Z0-9]{6,})/) || [])[1] || '';
    // judul chat (nama member) tempat tombol Cek WD / Cek TO: LiveChat h4 di feed, Text h5 di header chat
    const chatTitle = () => MG ? (chatIdNow() ? document.getElementById('head') : null) : document.querySelector('[data-testid="feed-container"] h4')
      || [...document.querySelectorAll('h5')].find((h) => h.parentElement && h.parentElement.querySelector('[data-testid="chat-header-actions"]'));
    const escH = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
    function wdLabel(r) {
      if (r.error) return { html: `<span style="color:#ff6b6b">⚠️ ${escH(r.error)}</span>`, title: '' };
      if (!r.found) return { html: '<span style="color:#aaa">Nggak ada WD (kemarin & hari ini)</span>', title: '' };
      const s = r.status || '-';
      const title = [r.debit && 'Debit: ' + r.debit, r.date && 'Tgl: ' + r.date, r.by && 'Oleh: ' + r.by, r.note && 'Note: ' + r.note].filter(Boolean).join('\n');
      // 2.4.1: note dari panel selalu ikut tampil kalau ada (status apa pun); "-" dianggap kosong
      const note = String(r.note || '').trim();
      const withNote = (html, col) => html + (note && note !== '-' ? `<span style="color:${col}"> · ${escH(note)}</span>` : '');
      if (/reject|tolak|cancel|decline|fail|gagal/i.test(s)) return { html: withNote(`<span style="color:#ff6b6b">❌ ${escH(s)}</span>`, '#ffb3b3'), title };
      if (/pending|double\s*confirm|process|wait|proses/i.test(s)) return { html: withNote(`<span style="color:#fbbf24">⏳ ${escH(s)}</span>`, '#fde68a'), title };
      if (/success|sukses|berhasil|approve|complete|done|confirm/i.test(s)) return { html: withNote(`<span style="color:#4ade80">✅ ${escH(s)}</span>`, '#bbf7d0'), title };
      return { html: withNote(`<span style="color:#ddd">${escH(s)}</span>`, '#ddd'), title };
    }
    // 2.0.0: data lengkap buat tab BO
    const boData = new Map();
    const boSet = (c, o) => boData.set(String(c), Object.assign({}, boData.get(String(c)), o));
    if (MG) MG.bo = { data: boData, wd: () => cekWD(), to: () => cekTO(), img: () => recopyTO(), user: (c) => userFor(c) };
    let cekEl = null, cekChat = '';
    const manualId = new Map();   // 2.6.3: chat_id -> ID yang diketik di box
    // ID dari box (kosong = '')
    const boxId = () => {
      const v = ((document.getElementById('csw-wd-id') || {}).value || '').trim();
      const c = chatIdNow();
      if (c) { if (v) manualId.set(c, v); else manualId.delete(c); }
      return v;
    };
    // box diisi -> ID dari box; kosong -> ambil dari chat (pre-chat form / nama)
    async function userFor(chatId) {
      const v = boxId();
      if (v) return v;
      const ch = await rtm('get_chat', { chat_id: chatId });
      return usernameOf(ch, ch.thread?.events);
    }
    function cekShow(chatId, html, title = '') {
      if (chatId === chatIdNow() && cekEl) { const o = cekEl.querySelector('.res'); o.innerHTML = html; o.title = title; }
    }
    function cekInject() {
      const h = chatTitle();
      if (!h) { if (cekEl) cekEl.remove(); cekChat = ''; return; }
      // nama aslinya melebar penuh -> dibikin selebar teksnya biar tombol nempel di samping nama
      if (!MG && h.style.width !== 'auto') { h.style.width = 'auto'; h.style.flex = '0 1 auto'; }
      if (!cekEl) {
        cekEl = document.createElement('span');
        cekEl.id = 'csw-wd-cek';
        cekEl.style.cssText = 'display:flex;flex:none;align-items:center;gap:8px;padding:6px 12px;background:#1f2229;color:#eee;font:600 12px system-ui,sans-serif;min-width:0;overflow:hidden;white-space:nowrap';   // MEGA: baris sendiri di bawah header
        const bs = 'border:0;border-radius:999px;padding:4px 10px;cursor:pointer;font:inherit;color:#fff;flex:none;background:';
        cekEl.innerHTML = `<button type="button" data-act="wd" style="${bs}#2f6fed">Cek WD</button>`
          + `<button type="button" data-act="to" style="${bs}#7c3aed">Cek TO</button>`
          + `<button type="button" data-act="rek" title="Ambil nomor & jenis bank / e-wallet dari chat member, terus dicek" style="${bs}#0f766e">Cek nomor</button>`
          // 2.6.3: box ID manual. Diisi -> Cek WD / Cek TO cari ID ini. Kosong -> ambil dari chat kayak biasa.
          + '<input type="text" id="csw-wd-id" placeholder="ID (opsional)" autocomplete="off" spellcheck="false" style="flex:none;width:120px;height:24px;box-sizing:border-box;padding:0 8px;border:1px solid #555;border-radius:999px;background:#2b2f38;color:#eee;font:inherit;font-weight:500;outline:none">'
          + '<span class="res" style="overflow:hidden;text-overflow:ellipsis"></span><button type="button" class="dk-wal" data-act="wal" title="Bank & e-wallet yang lagi gangguan">Bank gangguan</button>';
        cekEl.querySelector('[data-act=rek]').addEventListener('click', (e) => { e.stopPropagation(); if (MG.cekNomor) MG.cekNomor(); });
        cekEl.querySelector('[data-act=wal]').addEventListener('click', () => { if (MG.dock) MG.dock('rs'); });
        cekEl.querySelector('[data-act=wd]').addEventListener('click', e => { e.preventDefault(); e.stopPropagation(); cekWD(); });
        cekEl.querySelector('[data-act=to]').addEventListener('click', e => { e.preventDefault(); e.stopPropagation(); cekTO(); });
        cekEl.addEventListener('click', e => { if (e.target.closest('[data-a=recopy]')) { e.preventDefault(); e.stopPropagation(); recopyTO(); } });
        const inp = cekEl.querySelector('#csw-wd-id');
        // ketikan di box jangan ditangkap shortcut / kolom chat LiveChat
        ['keydown', 'keyup', 'keypress', 'input', 'mousedown', 'click', 'paste'].forEach(t => inp.addEventListener(t, e => e.stopPropagation()));
        inp.addEventListener('keydown', e => {
          if (e.key === 'Enter') { e.preventDefault(); cekWD(); }   // Enter = Cek WD
          if (e.key === 'Escape') { e.preventDefault(); inp.value = ''; inp.blur(); }
        });
      }
      if (h.nextSibling !== cekEl) h.after(cekEl);
      const id = chatIdNow();
      if (id !== cekChat) {          // ganti chat -> tampilkan hasil terakhir chat itu (kalau ada)
        cekChat = id;
        const inp = cekEl.querySelector('#csw-wd-id');
        if (inp) inp.value = manualId.get(id) || '';   // isi box diingat per chat
        const r = cekRes.get(id);
        cekShow(id, r ? r.html : '', r ? r.title : '');
      }
    }
    setInterval(() => { try { cekInject(); } catch (e) { /* */ } }, 700);
    onStop(() => {
      if (cekEl) cekEl.remove();
      const h = chatTitle();
      if (h) { h.style.removeProperty('width'); h.style.removeProperty('flex'); }
    });

    const set = (chatId, html, title) => { cekRes.set(chatId, { html, title }); cekShow(chatId, html, title); };
    async function cekWD() {
      const chatId = chatIdNow();
      if (!chatId) return;
      if (!sock) return set(chatId, '<span style="color:#ff6b6b">koneksi MEGA belum siap</span>');
      set(chatId, '<span style="color:#aaa">⏳ mencari...</span>');
      try {
        const user = await userFor(chatId);
        if (!user) return set(chatId, '<span style="color:#ff6b6b">username tidak ketemu</span>');
        userChat.set(user.toLowerCase(), chatId);
        lastPush.set(user.toLowerCase(), Date.now());   // biar deteksi otomatis ga ngirim dobel
        if (WDQ.jalur() === 'langsung') {
          set(chatId, `<span style="color:#aaa">⏳ cek ${escH(user)} di BO...</span>`);
          boSet(chatId, { sibuk: user, err: '' });
          log('Cek WD ' + user + ' (tombol, tanpa tab)');
          await viaLangsung(user, chatId);
          return;
        }
        const t0 = Date.now() - 2000;
        await WDQ.push('', user);
        set(chatId, `<span style="color:#aaa">⏳ cek ${escH(user)} di panel...</span>`);
        log('Cek WD ' + user + ' (tombol)');
        for (let i = 0; i < 45 && !stopped; i++) {       // panel butuh ±2-17 dtk
          await sleep(1000);
          const r = await WDQ.result(user);
          if (r && r.ts >= t0) { const l = wdLabel(r); return set(chatId, l.html, l.title); }
        }
        set(chatId, '<span style="color:#ff6b6b">panel UG ga jawab (' + (WDQ.jalur() === 'profil'
          ? 'tab panel UG kebuka di profil Chrome ini?' : 'tab panel kebuka? bridge jalan?') + ')</span>');
      } catch (e) { boSet(chatId, { sibuk: '', err: 'Cek WD: ' + e.message }); set(chatId, `<span style="color:#ff6b6b">⚠️ ${escH(e.message)}</span>`); }
    }

    // ---------- 2.5.0: tombol Cek TO ----------
    // Jalur Bridge -> antre ke worker (/push/to), tunggu hasil (/result?kind=to). Jalur lain -> tanya panel langsung.
    // 2.5.3: klik Cek TO -> di samping tombol muncul tombol "📋 Copy gambar" (gambar ga ditampilin) + teks promo.
    const fmtN = n => Number(n || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    const promoName = p => p.bonus || p.amount || p.jenis;
    const promoLine = r => {
      const ps = r.promos || [];
      return ps.length ? ps.map(p => `${promoName(p)} · sisa TO ${fmtN(p.remaining)}`).join(' | ') : 'Promo kosong';
    };
    function toText(r) {
      const L = [`Username : ${r.user}`, `Withdraw : ${r.wd || '-'}`];
      if (r.hasTO) L.push(`Total Deposit : IDR ${fmtN(r.deposit)}`, `TO Reached : ${fmtN(r.reached)}`,
        `Target TO : ${fmtN(r.target)}`, `Sisa TO : ${fmtN(r.sisa)}`);
      else L.push('Target TO : belum ada TO deposit');
      const ps = r.promos || [];
      L.push('Promotion : ' + (ps.length ? '' : 'kosong'));
      ps.forEach(p => L.push(`- ${promoName(p)}${p.date ? ' (' + p.date + ')' : ''} sisa TO ${fmtN(p.remaining)}`));
      return L.join('\n');
    }
    // gambar = kotak Target TO aja, dibikin mirip kartu "Cumulative Deposit Turnover" di panel UG
    // 2.6.4: gaya panel asli (tulisan kecil tipis, bar bergaris), link "Check Deposit Details" diganti "Sisa TO"
    function toCanvas(r) {
      const W = 400, H = 116, K = 3, BAR = 'rgb(222,112,111)', OK = '#28a745';
      const c = document.createElement('canvas');
      c.width = W * K; c.height = H * K;
      const g = c.getContext('2d');
      g.scale(K, K);
      const F = (w, s) => `${w} ${s}px Nunito,"Segoe UI",system-ui,-apple-system,Roboto,sans-serif`;
      const txt = (s, x, y, font, col, al = 'left') => { g.font = font; g.fillStyle = col; g.textAlign = al; g.fillText(s, x, y); };
      // kartu: putih, garis tipis, header abu muda
      g.fillStyle = '#fff'; g.fillRect(0, 0, W, H);
      g.fillStyle = '#f7f7f7'; g.fillRect(0, 0, W, 38);
      g.strokeStyle = '#dfdfdf'; g.lineWidth = 1;
      g.beginPath(); g.moveTo(0, 38.5); g.lineTo(W, 38.5); g.stroke();
      g.strokeRect(.5, .5, W - 1, H - 1);
      txt('Total Deposit : ', 14, 23, F(400, 11), '#6c757d');
      g.font = F(400, 11);
      const x0 = 14 + g.measureText('Total Deposit : ').width;
      txt(r.hasTO ? 'IDR ' + fmtN(r.deposit) : '-', x0, 23, F(400, 11), '#f0ad4e');
      if (!r.hasTO) { txt('Belum ada TO deposit', 14, 72, F(600, 11), BAR); return c; }
      txt('Total Reached TO : ' + fmtN(r.reached), 14, 62, F(400, 10.5), '#6c757d');
      txt('Target TO : ' + fmtN(r.target), W - 14, 62, F(400, 10.5), '#6c757d', 'right');
      // progress bar ala Bootstrap: abu, isi merah bergaris miring, persen putih di tengah isi
      const bx = 14, by = 69, bw = W - 28, bh = 14, done = r.pct >= 100;
      const fw = Math.max(0, Math.min(bw, bw * r.pct / 100)), col = done ? OK : BAR;
      g.fillStyle = '#e9ecef'; g.beginPath(); g.roundRect(bx, by, bw, bh, 3); g.fill();
      if (fw > 0) {
        g.save();
        g.beginPath(); g.roundRect(bx, by, fw, bh, 3); g.clip();
        g.fillStyle = col; g.fillRect(bx, by, fw, bh);
        g.fillStyle = 'rgba(255,255,255,.15)';
        for (let x = bx - bh; x < bx + fw + bh; x += 20) {
          g.beginPath(); g.moveTo(x, by + bh); g.lineTo(x + 10, by + bh); g.lineTo(x + 10 + bh, by); g.lineTo(x + bh, by); g.closePath(); g.fill();
        }
        g.restore();
      }
      const pct = r.pct.toFixed(2) + '%';
      g.font = F(600, 9.5);
      if (fw >= g.measureText(pct).width + 8) txt(pct, bx + fw / 2, by + 10.5, F(600, 9.5), '#fff', 'center');
      else txt(pct, bx + fw + 4, by + 10.5, F(600, 9.5), '#495057');
      // ganti "Check Deposit Details"
      txt(r.sisa > 0 ? 'Sisa TO : ' + fmtN(r.sisa) : 'Sisa TO : 0.00 (TO tercapai)', 14, 100, F(700, 10.5), r.sisa > 0 ? BAR : OK);
      return c;
    }
    const toBlob = r => new Promise((res, rej) => toCanvas(r).toBlob(b => (b ? res(b) : rej(new Error('gagal bikin gambar'))), 'image/png'));
    // copy gambar: ClipboardItem dibikin LANGSUNG waktu klik (biar izin copy dari klik ga kedaluwarsa), gambarnya nyusul
    function copyImg(blobPromise) {
      try { return navigator.clipboard.write([new ClipboardItem({ 'image/png': blobPromise })]); }
      catch (e) { return Promise.reject(e); }
    }
    const lastTO = new Map();   // chat_id -> hasil Cek TO terakhir (buat tombol copy ulang)

    // ambil data TO (nunggu worker / tanya panel), lempar error kalau gagal
    async function getTO(chatId) {
      const user = await userFor(chatId);
      if (!user) throw new Error('username tidak ketemu');
      set(chatId, `<span style="color:#aaa">⏳ cek TO ${escH(user)} di panel...</span>`);
      boSet(chatId, { sibuk: user, err: '' });
      log('Cek TO ' + user + ' (' + (WDQ.jalur() === 'bridge' ? 'worker' : 'tanpa tab') + ')');
      let r = null;
      if (WDQ.jalur() === 'bridge') {
        const t0 = Date.now() - 2000;
        await WDQ.bridge('POST', '/push/to', { user });
        for (let i = 0; i < 45 && !stopped && !r; i++) {
          await sleep(1000);
          const x = await WDQ.bridge('GET', '/result?kind=to&user=' + encodeURIComponent(user));
          if (x && x.ts >= t0) r = x;
        }
        if (!r) throw new Error('worker ga jawab (tab worker kebuka? bridge.py jalan & versi baru?)');
      } else r = await WDQ.toLookup(user);
      if (r.error) throw new Error(r.error);
      if (!r.found) throw new Error(user + ' nggak ada di BO');
      return r;
    }

    // 2.5.3: hasil = tombol "📋 Copy gambar" (gambar ga ditampilin) + teks promo
    function showTOres(chatId, r, copied) {
      const col = (r.promos || []).length ? '#fbbf24' : '#4ade80';
      const btn = `<button type="button" data-a="recopy" title="Copy gambar kotak TO (tinggal Ctrl+V)" style="border:0;border-radius:999px;`
        + `padding:3px 10px;cursor:pointer;font:inherit;color:#fff;background:${copied ? '#16a34a' : '#3a3f4b'}">`
        + (copied ? '✅ Ke-copy' : '📋 Copy gambar') + '</button>';
      // 2.5.4: status Game Wallet Withdraw (ON hijau / OFF merah)
      const on = /^on\b/i.test(r.wd || '');
      const wd = r.wd ? `<span style="color:${on ? '#4ade80' : '#ff6b6b'}">WD ${escH(r.wd)}</span> · ` : '';
      set(chatId, `${btn} ${wd}<span style="color:${col}">${escH(promoLine(r))}</span>`, toText(r));
    }

    let toBusy = false;
    function cekTO() {
      const chatId = chatIdNow();
      if (!chatId || toBusy) return;
      if (!sock) return set(chatId, '<span style="color:#ff6b6b">koneksi MEGA belum siap</span>');
      toBusy = true;
      set(chatId, '<span style="color:#aaa">⏳ cek TO...</span>');
      getTO(chatId).then((r) => {
        lastTO.set(chatId, r);
        boSet(chatId, { to: r, sibuk: '', err: '' });
        showTOres(chatId, r, false);
        log(r.user + ': WD ' + (r.wd || '-') + ' · sisa TO ' + fmtN(r.sisa) + ' · ' + promoLine(r));
      }).catch((e) => {
        boSet(chatId, { sibuk: '', err: 'Cek TO: ' + e.message });
        set(chatId, `<span style="color:#ff6b6b">⚠️ TO: ${escH(e.message)}</span>`);
        log('⚠️ Cek TO: ' + e.message);
      }).finally(() => { toBusy = false; });
    }
    // klik "📋 Copy gambar" -> gambar kotak TO masuk clipboard
    function recopyTO() {
      const chatId = chatIdNow(), r = lastTO.get(chatId);
      if (!r) return;
      copyImg(toBlob(r)).then(() => {
        showTOres(chatId, r, true);
        setTimeout(() => { if (lastTO.get(chatId) === r) showTOres(chatId, r, false); }, 2500);
      }).catch((e) => set(chatId, `<span style="color:#ff6b6b">⚠️ gagal copy: ${escH(e.message)}</span>`));
    }

    // habis update tanpa refresh -> langsung numpang koneksi LiveChat yang udah kebuka
    if (env.sock) attach(env.sock);
    return {};
  }

  const WDX = SITE === 'lc' || SITE === 'text' || SITE === 'mega' ? initWD() : null;

  // #####################################################################
  // BAGIAN E: PANEL UG - 2.4.0: semua jalur cek di belakang layar, halaman panel cuma nyatet alamatnya
  // (biar ga perlu diisi manual). Nyari lewat tab panel udah ga dipakai lagi.
  // #####################################################################
  function initPanelUG() {
    if (!GM_getValue('wdPanelUrl', '')) GM_setValue('wdPanelUrl', location.origin);   // MEGA: alamat yang diisi manual tidak ditimpa
    return {};
  }
  const PUG = SITE === 'ug' ? initPanelUG() : null;

  // #####################################################################
  // BAGIAN F: WORKER BRIDGE (2.3.0) - halaman http://127.0.0.1:8765/worker dibuka di PROFIL PANEL UG
  // Ganti tab transaction: ambil antrean dari bridge, tanya panel UG di belakang layar pakai login panel
  // di profil ini, kirim hasil + aturan #dc / #wal balik ke bridge. LiveChat tetap jalur "Bridge".
  // #####################################################################
  function initWorker() {
    const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
    document.title = 'CS Helper - Worker WD';
    document.body.style.cssText = 'margin:0;background:#1f2229;color:#eee;font:13px system-ui,sans-serif';
    document.body.innerHTML = `<div style="max-width:720px;margin:24px auto;padding:0 16px">
      <h2 style="margin:0 0 4px">🔎 Worker Cek WD</h2>
      <div style="color:#aaa;margin-bottom:12px">Biarkan tab ini terbuka di profil panel UG (boleh di-pin / di belakang). Halaman panel tidak perlu dibuka.</div>
      <div id="st" style="margin-bottom:10px"></div>
      <div style="margin-bottom:12px">Alamat panel UG: <input id="url" style="width:260px;background:#2b2f38;color:#eee;border:1px solid #555;border-radius:4px;padding:3px 6px">
        <button id="save" style="border:0;border-radius:999px;padding:4px 12px;background:#2f6fed;color:#fff;cursor:pointer">Simpan</button></div>
      <pre id="log" style="background:#15171c;border-radius:6px;padding:8px;min-height:200px;white-space:pre-wrap;font:12px monospace;color:#ccc"></pre></div>`;
    const $ = (id) => document.getElementById(id);
    $('url').value = GM_getValue('wdPanelUrl', '');
    $('save').onclick = () => {
      const v = $('url').value.trim();
      try { GM_setValue('wdPanelUrl', new URL(/^https?:\/\//i.test(v) ? v : 'https://' + v).origin); $('url').value = GM_getValue('wdPanelUrl', ''); log('alamat panel disimpan'); }
      catch (e) { log('⚠️ alamat tidak valid'); }
    };
    const logs = [];
    function log(t) {
      logs.unshift(new Date().toTimeString().slice(0, 8) + ' ' + t);
      logs.length = Math.min(logs.length, 100);
      $('log').textContent = logs.join('\n');
    }
    const status = (t) => { if ($('st').textContent !== t) $('st').textContent = t; };
    onStop(() => { document.body.innerHTML = '<p style="font:13px sans-serif">CS Helper lagi di-update...</p>'; });

    let busy = false;
    every(2000, async () => {
      if (busy) return;
      busy = true;
      try {
        const { user } = await WDQ.bridge('GET', '/pull');
        status(GM_getValue('wdPanelUrl', '') ? '🟢 Nyambung ke bridge, nunggu antrean' : '🟡 Isi alamat panel UG dulu');
        if (user && !stopped) {
          log('cari ' + user + '...');
          let r;
          try { r = await WDQ.lookup(user); }
          catch (e) { r = { user, found: false, error: e.message }; }
          await WDQ.bridge('POST', '/result', r);
          const rule = r.found && RULES.find((x) => x.test(r));
          if (rule) await WDQ.bridge('POST', '/push/' + rule.key, { user });
          log(user + ': ' + (r.error ? '⚠️ ' + r.error : r.found ? r.status + (r.note ? ' · ' + r.note : '') : 'tidak ada withdraw')
            + (rule ? '  → #' + rule.key : ''));
        }
        // 2.5.0: antrean Cek TO (tombol Cek TO di LiveChat)
        const { user: toUser } = await WDQ.bridge('GET', '/pull/to');
        if (toUser && !stopped) {
          log('cek TO ' + toUser + '...');
          let r;
          try { r = await WDQ.toLookup(toUser); }
          catch (e) { r = { user: toUser, found: false, error: e.message }; }
          await WDQ.bridge('POST', '/result', Object.assign({ kind: 'to' }, r));
          log(toUser + ' (TO): ' + (r.error ? '⚠️ ' + r.error : !r.found ? 'ga ketemu di Account List'
            : !r.hasTO ? 'Belum ada TO deposit' : 'sisa TO ' + r.sisa.toLocaleString('en-US') + ' · promo ' + (r.promos.length ? 'ada ' + r.promos.length : 'kosong')));
        }
      } catch (e) { status('🔴 Bridge mati? jalankan bridge.py'); }
      busy = false;
    });
    log('worker siap');
    return {};
  }
  const WRK = SITE === 'worker' ? initWorker() : null;

  // #####################################################################
  // BAGIAN G: EXPORT ARSIP (2.9.0, simpanan per hari 2.10.0) - tombol 📤 di panel 🤖
  // Tarik arsip chat LiveChat (list_archives lewat koneksi LiveChat yang sudah login di tab ini),
  // nilai tiap balasan agent PAKAI ATURAN YANG SAMA DENGAN apps-script/Kode.gs (nada_ + cocok_),
  // lalu simpan jadi file Excel (.xlsx). Semua jalan di browser ini, data tidak dikirim ke mana pun.
  // Kata tambahan dari tombol "Atur kata" di halaman Search ikut dipakai (butuh Kode.gs v3.1 / ?a=kata).
  // #####################################################################
  function initExport() {
    const EXP_URL = 'https://script.google.com/macros/s/AKfycbz7yrPzilAT82CWh590kJMp-j2IFUU1hYrmb6QNr1kfKKg-VhIomEubsNKxCvQCtb3bXg/exec';   // = WHO_URL
    const EXP_KEY = 'Tester123';                                                                                                      // = WHO_KEY
    const TZ = 'Asia/Jakarta';

    // ======== ATURAN: SALINAN apps-script/Kode.gs (kalau Kode.gs diubah, samakan bagian ini) ========
    // ---------- penanda nada balasan CS (boleh ditambah / dikurangi; huruf kecil semua) ----------
    // KASAR = kata kasar / makian. KETUS = semua yang TIDAK SOPAN: ketus, menyindir, menyalahkan, menuduh, cuek, panggilan lu/gue.
    const KASAR = ['anjing', 'anjir', 'anjg', 'bangsat', 'bgst', 'babi', 'goblok', 'goblog', 'gblk', 'tolol', 'bodoh', 'bego',
      'idiot', 'dungu', 'kampret', 'brengsek', 'bajingan', 'sialan', 'keparat', 'asu', 'monyet', 'setan', 'tai', 'taik',
      'bacot', 'bacod', 'jancok', 'jancuk', 'cok', 'kontol', 'memek', 'ngentot', 'pantek', 'kurang ajar', 'sinting', 'gila lu'];
    const KETUS = ['baca dong', 'baca lagi', 'dibaca dong', 'baca baik', 'baca dulu', 'kan sudah', 'kan udah', 'kan udh',
      'udah dibilang', 'sudah dibilang', 'udh dibilang', 'sudah dijelaskan', 'udah dijelasin', 'dibilangin', 'makanya',
      'salah sendiri', 'salah anda sendiri', 'terserah', 'bukan urusan', 'cek sendiri', 'cari sendiri', 'urus sendiri',
      'ga usah', 'gak usah', 'nggak usah', 'tidak usah bawel', 'bawel', 'jangan rewel', 'rewel', 'ngeyel', 'sabar dong',
      'sabar aja', 'ngerti gak', 'ngerti ga', 'ngerti nggak', 'paham gak', 'paham ga', 'paham nggak', 'berapa kali',
      'diulang-ulang', 'ulang ulang', 'masalah buat', 'apaan sih', 'apa sih', 'ya udah sih', 'yaudah sih', 'suka-suka',
      'emang kenapa', 'masa gitu', 'gitu aja ga', 'gitu doang', 'ga ngerti', 'gak ngerti', 'nggak ngerti', 'ga paham', 'gak paham',
      'akal akalan', 'akal-akalan', 'ngakalin', 'ngakal', 'mengakali', 'curang', 'jangan curang', 'bohong', 'jangan bohong',
      'penipu', 'menipu', 'tipu-tipu', 'modus', 'jangan macam-macam', 'jangan macam macam', 'jangan aneh-aneh', 'jangan aneh aneh',
      'tidak akan kami bantu', 'tidak kami bantu', 'tidak akan dibantu', 'ga akan dibantu', 'gak akan dibantu', 'ga kami bantu',
      'gak kami bantu', 'nggak kami bantu', 'bukan tanggung jawab kami', 'bukan salah kami', 'urusan anda', 'itu urusan anda',
      'ngelunjak', 'tidak tahu diri', 'tau diri', 'sok tahu', 'sok tau', 'lebay', 'drama', 'halu', 'ngarang',
      // panggilan tidak sopan ke member (seharusnya: anda / bosku / kak)
      'lu', 'lo', 'elu', 'elo', 'loe', 'lw', 'gue', 'gua', 'gw', 'ente', 'kau',
      // cuek / meremehkan
      'bodo amat', 'bomat', 'egp', 'emang gue pikirin', 'dih', 'idih', 'yee', 'yeee', 'terus kenapa', 'trus kenapa', 'ya terus',
      'so what', 'ga peduli', 'gak peduli', 'nggak peduli', 'tidak peduli', 'bukan urusan saya', 'derita lu', 'derita anda',
      'bisa baca', 'uda ada diatas', 'udah ada diatas', 'udh ada diatas', 'sudah ada diatas', 'uda ada di atas', 'udah ada di atas',
      'sudah ada di atas', 'sudah ada diatas ya', 'liat diatas', 'lihat diatas', 'liat di atas', 'lihat di atas', 'baca diatas',
      'baca di atas', 'cek diatas', 'cek di atas', 'scroll ke atas', 'scroll atas', 'kan udah dikirim', 'kan sudah dikirim',
      'kalo bisa baca', 'kalau bisa baca', 'bisa baca kan', 'bisa baca gak', 'bisa baca ga', 'bisa baca tidak', 'bisa baca nggak',
      'ga bisa baca', 'gak bisa baca', 'buta', 'ga ngerti-ngerti', 'kok ga ngerti', 'mikir'];
    // PERSIS = balasan yang ISINYA CUMA ini (sapaan bos / ya / kak tidak dihitung) -> tidak sopan karena terlalu singkat.
    // Kalimat yang lebih panjang (mis. "ga ada kendala ya bosku, silahkan login") tidak kena.
    const PERSIS = ['dibaca', 'baca', 'ga ada', 'gak ada', 'gk ada', 'gaada', 'nggak ada', 'ngga ada', 'ga tau', 'gak tau', 'gatau',
      'nggak tau'];
    const SAPAAN = ['bos', 'boss', 'bosku', 'bossku', 'ya', 'yaa', 'yah', 'kak', 'kakak', 'min', 'gan', 'sis', 'bro', 'dong', 'deh'];
    // kata sopan / sapaan: kalau ada, HURUF BESAR & tanda seru TIDAK dianggap tidak sopan (mis. promo, "Terima kasih !!")
    const SOPAN = ['bos', 'boss', 'bosku', 'bossku', 'kak', 'kakak', 'pak', 'bu', 'mohon', 'maaf', 'terima kasih', 'terimakasih',
      'makasih', 'silahkan', 'silakan', 'ya', 'yaa', 'yah', 'nggih', 'tolong', 'baik', 'member', 'selamat', '🙏', '😊', '🙂'];
    // Kata tambahan dari halaman Search (tombol "Atur kata") -> disimpan di Script Properties, TANPA perlu deploy ulang.
    const list_ = (s) => String(s || '').toLowerCase().split(/[\n,]+/).map((x) => x.trim().replace(/\s+/g, ' ')).filter(Boolean);
    let LISTS = null, EXTRA = { kasar: '', ketus: '', persis: '', topik: '' };   // EXTRA = kata dari "Atur kata" (?a=kata)
    function lists_() {
      if (!LISTS) LISTS = { kasar: KASAR.concat(list_(EXTRA.kasar)), ketus: KETUS.concat(list_(EXTRA.ketus)), persis: PERSIS.concat(list_(EXTRA.persis)) };
      return LISTS;
    }
    const words_ = (t) => ' ' + t.toLowerCase().replace(/[^a-z0-9\u00C0-\uFFFF\s-]/g, ' ').replace(/\s+/g, ' ') + ' ';

    // ---------- cek "balas asal" TANPA AI: cocokkan topik pesan member dengan isi balasan CS ----------
    // Format 1 topik: [nama, kata di pesan member, kata yang wajar ada di balasan CS untuk topik itu]
    // Format 1 topik: [nama, kata di pesan member, kata yang wajar ada di balasan CS, INTI = kata pokok topik]
    // INTI dipakai untuk mendeteksi balasan yang membahas TOPIK LAIN (mis. member tanya WD, CS jawab soal deposit).
    const TOPIK = [
      ['WD', 'wd, withdraw, wede, tarik, penarikan, tarikan, cair, pencairan, cairkan, belum cair',
        'wd, withdraw, tarik, penarikan, cair, proses, diproses, antri, antrian, bank, rekening, rek, saldo, dana, transfer, masuk, berhasil, sukses, gangguan, offline, maintenance, mutasi, minimal, maksimal',
        'wd, withdraw, penarikan, tarik dana, pencairan'],
      ['Deposit', 'depo, deposit, isi saldo, topup, top up, qris, tf, transfer, saldo belum masuk, saldo blm masuk, belum masuk saldo',
        'depo, deposit, saldo, qris, transfer, tf, bukti, mutasi, masuk, proses, diproses, rekening, rek, tujuan, nominal, barcode, kode, bank, dana, ovo, gopay, pulsa, minimal',
        'depo, deposit, top up, topup, qris, barcode'],
      ['Akun / login', 'login, log in, masuk akun, password, pass, sandi, pw, lupa, terkunci, kekunci, kunci, akun saya, username, user id, userid, pin, otp',
        'login, password, sandi, pw, reset, akun, kunci, buka, dibuka, username, user, pin, otp, verifikasi, data, nama, nomor',
        'login, password, sandi, kata sandi, reset'],
      ['Rekening', 'ganti rekening, tambah rekening, ubah rekening, ganti rek, tambah rek, rekening, rek, nomor rekening, e-wallet, ewallet, ewalet, e wallet, wallet, dana, ovo, gopay, kartu, kartunya',
        'rekening, rek, bank, dana, ovo, gopay, e-wallet, ewallet, data, nama, nomor, diperbarui, ditambahkan, diganti, diubah, ganti, tambah, ubah',
        'ganti rekening, tambah rekening, ubah rekening, rekening baru'],
      ['Bonus / promo', 'bonus, promo, cashback, rollingan, rolling, rebate, event, koin, hadiah, freespin, free spin, turnover, klaim, claim, referral, reward',
        'bonus, promo, cashback, rolling, rollingan, rebate, event, koin, hadiah, turnover, syarat, ketentuan, klaim, claim, masuk, ditambahkan, referral, reward, periode',
        'bonus, promo, cashback, rollingan, rebate, turnover, freespin, referral'],
      ['Link / akses', 'link, alternatif, blokir, diblokir, tidak bisa dibuka, gak bisa dibuka, ga bisa dibuka, nawala, internet positif, dns, vpn, apk, aplikasi',
        'link, alternatif, blokir, dns, vpn, buka, dibuka, akses, situs, web, browser, chrome, apk, aplikasi, download, unduh',
        'link, alternatif, dns, vpn, apk'],
      ['Game / RTP', 'rtp, gacor, pola, jam gacor, scatter, maxwin, game, slot, error, lag, ngelag, freeze, stuck, macet, loading',
        'rtp, pola, game, slot, link, refresh, cache, ulang, coba, error, provider, maintenance, lag, jaringan, koneksi',
        'rtp, pola, gacor, scatter, maxwin'],
    ];
    // balasan ini dianggap WAJAR untuk topik apa pun (minta tunggu, minta data, sedang dicek)
    const UMUM = 'mohon ditunggu, ditunggu, sedang kami cek, kami cek, dicek, cek terlebih dahulu, pengecekan, kami bantu, dibantu, '
      + 'akan kami bantu, mohon maaf, screenshot, ss, bukti, user id, userid, username, id anda, kirimkan, lampirkan, informasikan, '
      + 'jelaskan, dijelaskan, kendala, sedang diproses, kami proses, kami teruskan, diteruskan, tim terkait';
    // member marah / kecewa + balasan menenangkan = AMAN (selama tidak kasar)
    const MARAH = 'busuk, penipu, nipu, tipu, scam, maling, rampok, rungkad, kalah terus, kalah mulu, kecewa, rugi, sampah, bohong, '
      + 'anjing, anjir, bangsat, babi, goblok, tolol, kontol, kampret, brengsek, sialan, situs apa ini, web apa ini, gak jelas, ga jelas, '
      + 'parah, payah, lama banget, lambat, lemot, kapok, apaan, situs kalian, situs ini, mulu, padahal, deposit terus, depo terus, '
      + 'kalah, kalah mulu, gak menang, ga menang, nggak menang, zonk, boncos, habis terus, rugi terus, gacor apaan, nyesel';
    // member KIRIM DATA (nomor HP / rekening / e-wallet + nama): balasan yang wajar = kasih akun / cek data / konfirmasi.
    // Balasan lain -> balas asal.
    const DATA_OK = 'id, user id, userid, username, user, password, pass, pw, login, akun, terdaftar, daftar, didaftarkan, '
      + 'registrasi, nomor, no, rekening, rek, e-wallet, ewallet, dana, ovo, gopay, nama, data, sesuai, valid, salah, benar, '
      + 'cek, dicek, kami cek, diperbarui, ditambahkan, diganti, berhasil, sukses, aktif, kirim, kirimkan';
    // jawaban langsung ya/tidak untuk pertanyaan member (mis. "bisa ditambah?" -> "tidak bisa ya bossku")
    const JAWAB = 'bisa, tidak bisa, gak bisa, ga bisa, boleh, tidak boleh, sudah, belum, iya, betul, benar, tentu, bisa kok';
    // kata umum yang TIDAK dihitung saat mencari kata yang sama di pesan member & balasan
    const UMUM_KATA = 'bosku, bossku, silahkan, silakan, terima, kasih, terimakasih, mohon, untuk, dengan, sudah, belum, karena, kalau, '
      + 'tetapi, sedang, sampai, kembali, bermain, selamat, semoga, akan, kami, anda, saya, bisa, tidak, sebentar';
    const EMPATI = 'semangat, tetap semangat, sabar, mohon maaf, maaf, mengerti, paham, ketidaknyamanan, jangan menyerah, '
      + 'semoga beruntung, semoga, rezeki, terima kasih, terimakasih, kami bantu, dibantu';
    let TOP = null;
    function topik_() {
      if (TOP) return TOP;
      const map = {};
      const add = (nama, m, b, inti) => {
        const k = String(nama || '').trim();
        if (!k) return;
        const o = map[k.toLowerCase()] = map[k.toLowerCase()] || { nama: k, m: [], b: [], inti: [] };
        o.m = o.m.concat(list_(m)); o.b = o.b.concat(list_(b)); o.inti = o.inti.concat(list_(inti));
      };
      for (const t of TOPIK) add(t[0], t[1], t[2], t[3]);
      // tambahan dari halaman Search (Atur kata): 1 baris = nama | kata member | kata balasan
      const x = EXTRA.topik || '';
      for (const l of x.split('\n')) { const c = l.split('|'); if (c.length >= 2) add(c[0], c[1], c[2] || '', c[3] || ''); }
      TOP = { list: Object.keys(map).map((k) => map[k]), umum: list_(UMUM), marah: list_(MARAH), empati: list_(EMPATI),
        jawab: list_(JAWAB), stop: list_(UMUM_KATA), data: list_(DATA_OK) };
      return TOP;
    }
    const has_ = (w, k) => w.indexOf(' ' + k + ' ') >= 0;
    // cocok juga untuk bentuk turunan: "nama" ~ "namanya", "proses" ~ "proseskan" (kata tunggal >= 4 huruf)
    const hasP_ = (w, k) => has_(w, k) || (k.length >= 4 && k.indexOf(' ') < 0 && w.indexOf(' ' + k) >= 0);
    // hasil: '' (tidak dinilai / nyambung) atau 'asal|alasan'
    function cocok_(tanya, balas) {
      const q = String(tanya || ''), b = String(balas || '');
      if (!q || !b || /^\[file\]/.test(b)) return '';
      const T = topik_(), wq = words_(q.replace(/\[gambar\/file\]/g, ' ')), wb = words_(b);
      // balasan mengulang nomor / ID dari member (konfirmasi data) -> normal
      const dataQ = (q.match(/\b(?=[a-z\d]*\d)[a-z\d]{5,}\b/gi) || []).map((x) => x.toLowerCase());
      if (dataQ.some((x) => wb.indexOf(x) >= 0)) return '';
      if (!/[a-z]{3,}/i.test(b.replace(/\b(?=[a-z\d]*\d)[a-z\d]+\b/gi, '').replace(/\b(id|no|rek|nomor|atas nama|an)\b/gi, ''))) return '';
      // member kirim data (ada nomor panjang): balasan harus kasih akun / cek data / konfirmasi
      if (/\d{8,}/.test(q.replace(/[\s.-]/g, ''))) {
        if (T.data.some((k) => hasP_(wb, k)) || T.umum.some((k) => has_(wb, k))) return '';
        return 'asal|member kirim data (nomor / rekening), balasan tidak menanggapi data';
      }
      const kena = T.list.filter((t) => t.m.some((k) => has_(wq, k)));
      if (!kena.length) return '';                                                 // topik tidak dikenali -> tidak dinilai
      if (kena.some((t) => t.inti.some((k) => hasP_(wb, k)))) return '';           // balasan menyebut topik yang ditanya
      const alasan = 'member bahas ' + kena.map((t) => t.nama).join(' / ');
      const lain = T.list.filter((t) => kena.indexOf(t) < 0 && t.inti.some((k) => hasP_(wb, k))).map((t) => t.nama);
      if (lain.length) return 'asal|' + alasan + ', balasan bahas ' + lain.slice(0, 2).join(' / ');   // jawab topik lain
      if (kena.some((t) => t.b.some((k) => hasP_(wb, k)))) return '';
      if (T.umum.some((k) => has_(wb, k))) return '';
      if (T.jawab.some((k) => has_(wb, k))) return '';                              // jawaban langsung bisa / tidak bisa / sudah ...
      const isi = (w) => w.trim().split(' ').filter((x) => x.length >= 5 && T.stop.indexOf(x) < 0);
      const kq = isi(wq);
      if (isi(wb).some((x) => kq.indexOf(x) >= 0)) return '';                       // balasan memakai kata penting dari pesan member
      if (T.marah.some((k) => has_(wq, k)) && T.empati.some((k) => has_(wb, k))) return '';   // member marah, CS menenangkan
      return 'asal|' + alasan + ', balasan tidak menyinggung';
    }
    // v3.2: sebelum dinilai, DATA dibuang dulu: ID member (nama member "babi88" bukan kata kasar), kata yang ada angkanya
    // (ID, nomor rekening / HP), nama sesudah "a/n" / "atas nama" / "Nama Rekening :", dan nama yang ditulis member lalu diulang CS
    // (DARMANSYAH PUTRA HASIBUAN bukan teriak).
    const BUKAN_NAMA = ['tidak', 'bisa', 'sudah', 'belum', 'ada', 'yang', 'anda', 'kami', 'saya', 'sesuai', 'sop', 'jangan', 'harus',
      'tunggu', 'sabar', 'mohon', 'baca', 'ya', 'bos', 'boss', 'bosku', 'bossku', 'kak', 'dong', 'aja', 'saja', 'lagi', 'sih'];
    function bersih_(text, member, tanya) {
      let t = String(text || '');
      const esc = (x) => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const m = String(member || '').trim();
      if (m.length >= 3) t = t.replace(new RegExp(esc(m), 'gi'), ' ');
      t = t.replace(/[^\s:,;|()]*\d[^\s:,;|()]*/g, ' ');
      t = t.replace(/(\ba\s*\/\s*n\b|\batas nama\b|\bnama(?:[\s\/]+(?:rekening|rek|akun|pemilik|e-?wallet|bank))*\s*:)[^\n,.;]*/gi, '$1 ');
      // kata berhuruf depan besar yang juga ditulis member (nama) -> buang, kecuali kata biasa / kata kasar / kata ketus
      const mq = {};
      for (const w of String(tanya || '').toLowerCase().match(/[a-z]{3,}/g) || []) mq[w] = 1;
      const L = lists_();
      t = t.replace(/\b[A-Z][A-Za-z]{2,}\b/g, (w) => {
        const k = w.toLowerCase();
        return mq[k] && BUKAN_NAMA.indexOf(k) < 0 && L.kasar.indexOf(k) < 0 && L.ketus.indexOf(k) < 0 ? ' ' : w;
      });
      return t;
    }
    function nada_(text, member, tanya) {
      const t = bersih_(text, member, tanya).trim();
      if (!t || /^\[file\]/.test(t) || !/[a-z]/i.test(t)) return '';
      const w = words_(t);
      const hit = (list) => list.filter((k) => w.indexOf(' ' + k + ' ') >= 0);
      const L = lists_();
      const kasar = hit(L.kasar);
      if (kasar.length) return 'kasar: ' + kasar.slice(0, 3).join(', ');
      const ketus = hit(L.ketus);
      if (ketus.length) return 'tidak sopan: ' + ketus.slice(0, 3).join(', ');
      const inti = w.trim().split(' ').filter((x) => x && SAPAAN.indexOf(x) < 0).join(' ');
      if (inti && L.persis.indexOf(inti) >= 0) return 'tidak sopan: terlalu singkat ("' + inti + '")';
      if (/\bw+a?k+w+k+\w*/i.test(t) || /\b(?:awok)+/i.test(t)) return 'tidak sopan: menertawakan (wkwk)';
      const sopan = SOPAN.some((k) => (/\p{Extended_Pictographic}/u.test(k) ? t.indexOf(k) >= 0 : w.indexOf(' ' + k + ' ') >= 0));
      const letters = t.replace(/[^a-z]/gi, '');
      const pendek = t.length <= 150;          // teks panjang (promo, syarat & ketentuan) tidak dinilai dari huruf besar / tanda seru
      // HURUF BESAR SEMUA = teriak, walaupun ada "bos" / "ya" (1.x: "TIDAK BISA BOS", "SESUAI SOP YA BOS")
      if (pendek && letters.length >= 8 && letters.replace(/[^A-Z]/g, '').length / letters.length > 0.7)
        return 'tidak sopan: HURUF BESAR SEMUA';
      if (pendek && !sopan && /[!?]{3,}|!{2,}/.test(t)) return 'tidak sopan: tanda seru / tanya berlebihan';
      return '';
    }
    // ======== akhir salinan Kode.gs ========

    // kata tambahan (Atur kata) dari Apps Script
    async function loadExtra() {
      EXTRA = { kasar: '', ketus: '', persis: '', topik: '' };
      LISTS = null; TOP = null;
      try {
        const r = await new Promise((res, rej) => GM_xmlhttpRequest({ method: 'GET', url: EXP_URL + '?a=kata&k=' + encodeURIComponent(EXP_KEY),
          timeout: 30000, onload: (x) => { try { res(JSON.parse(x.responseText)); } catch (e) { rej(e); } }, onerror: rej, ontimeout: rej }));
        if (r && r.ok) { EXTRA = r; return 'kata tambahan (Atur kata) ikut dipakai'; }
      } catch (e) { /* */ }
      return 'kata tambahan tidak kebaca (Kode.gs belum v3.1), pakai daftar bawaan';
    }

    // ---------- koneksi LiveChat ----------
    let reqN = 0;
    function rtm(action, payload, timeout = 60000) {
      return new Promise((res, rej) => {
        const ws = env.sock;
        if (stopped || !ws || ws.readyState !== 1) return rej(new Error('koneksi MEGA belum siap'));
        const id = 'exp_' + ++reqN + '_' + Date.now();
        const done = (fn, v) => { ws.removeEventListener('message', onM); window.clearTimeout(t); fn(v); };
        const onM = (ev) => {
          let m; try { m = JSON.parse(ev.data); } catch (e) { return; }
          if (m.request_id !== id) return;
          if (m.success === false) done(rej, new Error((m.payload && m.payload.error && m.payload.error.message) || 'error'));
          else done(res, m.payload || {});
        };
        const t = window.setTimeout(() => done(rej, new Error('timeout')), timeout);
        ws.addEventListener('message', onM);
        ws.send(JSON.stringify({ request_id: id, action, payload }));
      });
    }
    const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
    // 2.10.0: koneksi putus (tab berat / LiveChat nyambung ulang) -> TUNGGU sampai nyambung lagi (maks 15 menit), baru lanjut
    async function rtmRetry(action, payload) {
      for (let i = 0; ; ) {
        if (stopped || ST.cancel) throw new Error('dibatalkan');
        if (!env.sock || env.sock.readyState !== 1) {
          const t0 = Date.now();
          while (!env.sock || env.sock.readyState !== 1) {
            if (stopped || ST.cancel) throw new Error('dibatalkan');
            if (Date.now() - t0 > 15 * 60000) throw new Error('koneksi MEGA putus lebih dari 15 menit');
            ST.msg = 'nunggu koneksi MEGA nyambung lagi…'; paint();
            await sleep(3000);
          }
        }
        try { return await rtm(action, payload); } catch (e) {
          if (/belum siap/.test(e.message)) continue;          // putus di tengah -> balik nunggu, tidak dihitung gagal
          if (++i > 6) throw e;
          ST.msg = 'jeda (' + e.message + '), coba lagi…'; paint();
          await sleep(/too many/i.test(e.message) ? 15000 : 4000 * i);
        }
      }
    }

    // ---------- simpanan permanen (IndexedDB di browser ini) ----------
    // 1 hari = 1 catatan: { chats, rows: [ts, nama agent, akun, ID member, isi, pertanyaan member, sesi, ID chat, manusia 1/0] }
    // Hari yang sudah lewat & selesai ditarik tidak ditarik ulang. Aturan dinilai waktu bikin Excel -> aturan baru langsung kepakai.
    const DB = (() => {
      let p = null;
      const open = () => p || (p = new Promise((res, rej) => {
        const r = indexedDB.open('cs-export-arsip', 1);
        r.onupgradeneeded = () => r.result.createObjectStore('days');
        r.onsuccess = () => res(r.result);
        r.onerror = () => { p = null; rej(r.error); };
      }));
      const tx = async (mode, fn) => {
        const db = await open();
        return new Promise((res, rej) => {
          const t = db.transaction('days', mode), q = fn(t.objectStore('days'));
          t.oncomplete = () => res(q && q.result);
          t.onerror = () => rej(t.error);
        });
      };
      return { get: (k) => tx('readonly', (s) => s.get(k)), put: (k, v) => tx('readwrite', (s) => s.put(v, k)),
        keys: () => tx('readonly', (s) => s.getAllKeys()), del: (k) => tx('readwrite', (s) => s.delete(k)), clear: () => tx('readwrite', (s) => s.clear()) };
    })();

    // ---------- baca 1 thread (data mentah, belum dinilai) ----------
    const fmtD = new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' });
    const fmtT = new Intl.DateTimeFormat('en-GB', { timeZone: TZ, hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false });
    function evText(e) {
      if (e.type === 'file') return '[file] ' + (e.name || '');
      let t = e.text || '';
      if (!t && e.type === 'rich_message') { try { t = JSON.stringify(e.elements || '').replace(/[{}"[\]]/g, ' '); } catch (x) { /* */ } }
      return String(t).slice(0, 1000);
    }
    function readThread(chat, out) {
      const th = chat.thread || {};
      const users = {};
      for (const u of chat.users || []) users[u.id] = u;
      const cust = (chat.users || []).find((u) => u.type === 'customer') || {};
      let member = '';
      const evs = (th.events || []).filter((e) => e && (e.visibility || 'all') === 'all');
      for (const e of evs) if (e.type === 'filled_form')
        for (const f of e.fields || []) if (/user\s*id|username/i.test(f.label || '') && typeof f.answer === 'string' && f.answer.trim()) member = f.answer.trim();
      member = member || cust.name || '';
      const msgs = evs.filter((e) => /^(message|file|rich_message)$/.test(e.type)).sort((a, b) => (a.created_at < b.created_at ? -1 : 1));
      let ask = [], prev = [];                       // = memberAsk: pesan member sesudah balasan agent sebelumnya (maks 3)
      for (const e of msgs) {
        const u = users[e.author_id] || {};
        if (u.type === 'customer' || e.author_id === cust.id) {
          if (e.type === 'message' && e.text) ask.push(String(e.text));
          else if (e.type === 'file') ask.push('[gambar/file]');
          if (ask.length > 3) ask.shift();
          continue;
        }
        const q = ask.length ? ask : prev;           // CS balas 2x berturut-turut -> pesan member terakhir sebelumnya
        if (ask.length) prev = ask;
        ask = [];
        out.push([Date.parse(e.created_at) || 0, u.name || '', e.author_id || '', member, evText(e), q.join(' | ').slice(0, 600),
          th.id || '', chat.id || '', (MG ? u.type === 'agent' : /@/.test(String(e.author_id || ''))) ? 1 : 0]);
      }
    }

    // ---------- jalan ----------
    const ST = { run: false, cancel: false, bot: false, all: false, msg: '', chats: 0, total: 0, from: '', to: '' };
    let box = null;
    const day0 = (s) => new Date(s + 'T00:00:00+07:00');
    const iso = (d) => d.toISOString().replace('Z', '000+00:00');   // RFC3339, resolusi mikrodetik
    const daysOf = (from, to) => { const o = []; for (let d = day0(from); d <= day0(to); d = new Date(d.getTime() + 86400000)) o.push(fmtD.format(d)); return o; };
    async function run(from, to) {
      Object.assign(ST, { run: true, cancel: false, msg: 'mulai…', chats: 0, total: 0, from, to });
      paint();
      try {
        const days = daysOf(from, to);
        try { const r = await rtmRetry('list_archives', { filters: { from: iso(day0(from)), to: iso(new Date(day0(to).getTime() + 86399999)) }, limit: 1 });
          ST.total = r.found_chats || 0; } catch (e) { if (ST.cancel) throw e; }
        let pulled = 0;
        for (const day of days) {
          const old = await DB.get(day);
          if (old && old.done) { ST.chats += old.chats; ST.msg = day + ' · dari simpanan'; paint(); continue; }
          const d = day0(day), rows = [], seen = new Set();
          let r = await rtmRetry('list_archives', { filters: { from: iso(d), to: iso(new Date(d.getTime() + 86399999)) }, limit: 100, sort_order: 'asc' });
          for (;;) {
            for (const c of r.chats || []) {
              const k = (c.thread && c.thread.id) || c.id;
              if (seen.has(k)) continue;
              seen.add(k); ST.chats++;
              readThread(c, rows);
            }
            ST.msg = day + ' · ' + rows.length + ' balasan'; paint();
            if (!r.next_page_id) break;
            await sleep(250);
            r = await rtmRetry('list_archives', { page_id: r.next_page_id });
          }
          // hari yang sudah lewat (WIB) = selesai, tidak ditarik ulang. Hari ini disimpan tapi ditarik ulang lain kali.
          await DB.put(day, { chats: seen.size, rows, done: d.getTime() + 86400000 + 3600000 < Date.now() });
          pulled++;
        }
        ST.msg = 'bikin Excel…'; paint();
        await sleep(50);
        const s = await saveXlsx(from, to);
        ST.msg = `✅ selesai: ${s.chats} chat, ${s.n} balasan, ${s.bad} tidak sopan/kasar, ${s.asal} balas asal (${pulled} hari ditarik, sisanya dari simpanan)\n`
          + 'File belum muncul di Download (Ctrl+J)? Klik 💾 Download dari simpanan (tidak tarik ulang).';
      } catch (e) {
        ST.msg = (ST.cancel ? '⏹ dibatalkan' : '❌ ' + e.message) + '. Hari yang sudah selesai TERSIMPAN: klik Export lagi = lanjut, atau 💾 Download dari simpanan.';
      }
      ST.run = false; paint(); info();
    }

    // ---------- Excel (.xlsx tanpa library) ----------
    const CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
    const crc32 = (u) => { let c = 0xFFFFFFFF; for (let i = 0; i < u.length; i++) c = CRC[(c ^ u[i]) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; };
    function zip(files) {                                    // ZIP tanpa kompres (store)
      const te = new TextEncoder(), parts = [], cen = [];
      let off = 0;
      for (const [name, str] of files) {
        const nm = te.encode(name), data = te.encode(str), crc = crc32(data);
        const h = new DataView(new ArrayBuffer(30));
        h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(6, 0x0800, true); h.setUint32(14, crc, true);
        h.setUint32(18, data.length, true); h.setUint32(22, data.length, true); h.setUint16(26, nm.length, true);
        parts.push(h, nm, data);
        const c = new DataView(new ArrayBuffer(46));
        c.setUint32(0, 0x02014b50, true); c.setUint16(4, 20, true); c.setUint16(6, 20, true); c.setUint16(8, 0x0800, true);
        c.setUint32(16, crc, true); c.setUint32(20, data.length, true); c.setUint32(24, data.length, true); c.setUint16(28, nm.length, true);
        c.setUint32(42, off, true);
        cen.push(c, nm);
        off += 30 + nm.length + data.length;
      }
      const size = cen.reduce((s, x) => s + x.byteLength, 0);
      const e = new DataView(new ArrayBuffer(22));
      e.setUint32(0, 0x06054b50, true); e.setUint16(8, files.length, true); e.setUint16(10, files.length, true);
      e.setUint32(12, size, true); e.setUint32(16, off, true);
      return new Blob([...parts, ...cen, e], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
    }
    const xe = (s) => String(s == null ? '' : s).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
    const colL = (i) => { let s = ''; i++; while (i) { const m = (i - 1) % 26; s = String.fromCharCode(65 + m) + s; i = (i - m - 1) / 26; } return s; };
    function sheetXml(rows, widths, styleOf) {
      const out = ['<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">',
        '<sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>',
        widths.map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`).join(''), '</cols><sheetData>'];
      rows.forEach((r, ri) => {
        const s = ri === 0 ? 1 : styleOf ? styleOf(r) : 0;
        out.push(`<row r="${ri + 1}">` + r.map((v, ci) => {
          const ref = colL(ci) + (ri + 1);
          return typeof v === 'number' ? `<c r="${ref}" s="${s}"><v>${v}</v></c>` : `<c r="${ref}" t="inlineStr" s="${s}"><is><t xml:space="preserve">${xe(v)}</t></is></c>`;
        }).join('') + '</row>');
      });
      out.push(`</sheetData><autoFilter ref="A1:${colL(Math.max(0, rows[0].length - 1))}${rows.length}"/></worksheet>`);
      return out.join('');
    }
    // ---------- nilai + bikin Excel dari simpanan ----------
    async function saveXlsx(from, to) {
      await loadExtra();
      const H = ['Tanggal', 'Jam', 'Nama agent', 'Akun', 'ID member', 'Isi balasan', 'Pertanyaan member', 'Nada', 'Cek aturan (balas asal)', 'Sesi chat', 'ID chat'];
      const lv = (r) => (/^kasar/.test(r[7]) ? 2 : r[7] ? 3 : r[8] ? 4 : 0);
      const per = {}, uq = new Map(), flagged = [], all = [], seenT = new Set();
      let chats = 0, n = 0, bad = 0, asal = 0, hari = 0, cut = false;
      for (const day of daysOf(from, to)) {
        const rec = await DB.get(day);
        if (!rec) continue;
        hari++; chats += rec.chats;
        const here = new Set();
        for (const x of rec.rows) {
          if (seenT.has(x[6])) continue;               // sesi yang sama ikut kebaca di hari lain -> sekali saja
          here.add(x[6]);
          if (!x[8] && !ST.bot) continue;
          const d = new Date(x[0]), nd = nada_(x[4], x[3], x[5]), rr = cocok_(x[5], x[4]), as = rr ? rr.replace(/^asal\|/, '') : '';
          const row = [fmtD.format(d), fmtT.format(d), x[1] || (x[8] ? '' : '(bot)'), x[2], x[3], x[4], x[5], nd, as, x[6], x[7]];
          n++;
          const k = (row[2] || '(tanpa nama)') + ' · ' + row[3];
          const o = per[k] = per[k] || [k, 0, 0, 0, 0];
          o[1]++; if (/^kasar/.test(nd)) o[2]++; else if (nd) o[3]++; if (as) o[4]++;
          if (nd) bad++; if (as) asal++;
          if (nd || as) {
            flagged.push(row);
            const t = row[5].trim(), u = uq.get(t) || { n: 0, nd, as, who: {} };
            u.n++; u.who[row[2] || row[3]] = (u.who[row[2] || row[3]] || 0) + 1; uq.set(t, u);
          }
          if (ST.all) { if (all.length < 300000) all.push(row); else cut = true; }
        }
        here.forEach((t) => seenT.add(t));
        if (hari % 5 === 0) { ST.msg = 'menilai ' + day + '…'; paint(); await sleep(0); }
      }
      if (!hari) throw new Error('belum ada simpanan untuk tanggal ' + from + ' s/d ' + to + ', klik Export dulu');
      const sum = [['Agent · akun', 'Total balasan', 'Kasar', 'Tidak sopan', 'Balas asal']].concat(Object.values(per).sort((a, b) => b[1] - a[1]));
      sum.push([], ['Periode', from + ' s/d ' + to], ['Hari tersimpan', hari + ' dari ' + daysOf(from, to).length], ['Chat dibaca', chats],
        ['Aturan', 'sama dengan apps-script/Kode.gs (nada_ + cocok_); ID member, nomor & nama rekening tidak ikut dinilai']);
      if (cut) sum.push(['Catatan', 'sheet "Semua balasan" dipotong di 300.000 baris pertama']);
      const uniq = [['Nada', 'Balas asal', 'Isi balasan', 'Jumlah dikirim', 'Dikirim oleh']].concat([...uq.entries()]
        .sort((a, b) => (a[1].nd ? 0 : 1) - (b[1].nd ? 0 : 1) || b[1].n - a[1].n)
        .map(([t, o]) => [o.nd, o.as, t, o.n, Object.entries(o.who).sort((a, b) => b[1] - a[1]).slice(0, 4).map((x) => x[0] + ' (' + x[1] + ')').join(', ')]));
      flagged.sort((a, b) => lv(a) - lv(b) || (a[0] + a[1] < b[0] + b[1] ? -1 : 1));
      const W = [11, 9, 14, 24, 16, 60, 45, 30, 40, 13, 13];
      const sheets = [['Ringkasan', sheetXml(sum, [40, 14, 10, 12, 12])],
        ['Kalimat unik', sheetXml(uniq, [32, 40, 70, 14, 40], (r) => (/^kasar/.test(r[0]) ? 2 : r[0] ? 3 : 4))],
        ['Ditandai', sheetXml([H].concat(flagged), W, (r) => lv(r))]].concat(ST.all ? [['Semua balasan', sheetXml([H].concat(all), W, (r) => lv(r))]] : []);
      const styles = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">'
        + '<fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts>'
        + '<fills count="6"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill>'
        + '<fill><patternFill patternType="solid"><fgColor rgb="FFE8EAF0"/></patternFill></fill><fill><patternFill patternType="solid"><fgColor rgb="FFFDE2E2"/></patternFill></fill>'
        + '<fill><patternFill patternType="solid"><fgColor rgb="FFFFF1D6"/></patternFill></fill><fill><patternFill patternType="solid"><fgColor rgb="FFE3F0FF"/></patternFill></fill></fills>'
        + '<borders count="1"><border/></borders><cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="5">'
        + '<xf fontId="0" fillId="0" borderId="0"/><xf fontId="1" fillId="2" borderId="0" applyFont="1" applyFill="1"/>'
        + '<xf fontId="0" fillId="3" borderId="0" applyFill="1"/><xf fontId="0" fillId="4" borderId="0" applyFill="1"/><xf fontId="0" fillId="5" borderId="0" applyFill="1"/>'
        + '</cellXfs></styleSheet>';
      const files = [
        ['[Content_Types].xml', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">'
          + '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>'
          + '<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>'
          + '<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>'
          + sheets.map((s, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('') + '</Types>'],
        ['_rels/.rels', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'
          + '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>'],
        ['xl/workbook.xml', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>'
          + sheets.map((s, i) => `<sheet name="${s[0]}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')
          + `</sheets><definedNames>${sheets.map((s, i) => `<definedName name="_xlnm._FilterDatabase" localSheetId="${i}" hidden="1">'${s[0]}'!$A$1:$A$1</definedName>`).join('')}</definedNames></workbook>`],
        ['xl/_rels/workbook.xml.rels', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'
          + sheets.map((s, i) => `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('')
          + `<Relationship Id="rId${sheets.length + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`],
        ['xl/styles.xml', styles],
      ].concat(sheets.map((s, i) => ['xl/worksheets/sheet' + (i + 1) + '.xml', s[1]]));
      // 2.9.2: link TIDAK ditempel ke halaman -> klik tidak ketangkep LiveChat (dulu download batal tanpa pesan)
      const a = document.createElement('a');
      a.href = URL.createObjectURL(zip(files));
      a.download = `arsip-cs_${from}_sd_${to}.xlsx`;
      a.rel = 'noopener';
      a.dispatchEvent(new MouseEvent('click', { bubbles: false, cancelable: true, view: window }));
      window.setTimeout(() => URL.revokeObjectURL(a.href), 600000);
      return { chats, n, bad, asal };
    }

    // ---------- tampilan di panel 🤖 ----------
    let infoTxt = '';
    async function info() {
      try {
        const k = (await DB.keys()).sort();
        infoTxt = k.length ? `💾 Simpanan di browser ini: ${k.length} hari (${k[0]} s/d ${k[k.length - 1]})` : '💾 Simpanan: kosong';
      } catch (e) { infoTxt = '💾 Simpanan tidak bisa dibuka: ' + e.message; }
      paint();
    }
    function paint() {
      if (!box) return;
      const q = (s) => box.querySelector(s);
      q('#exp-go').textContent = ST.run ? '⏹ Batal' : '📤 Export Excel';
      q('#exp-save').disabled = q('#exp-del').disabled = ST.run;
      const pct = ST.total ? ' · ' + Math.min(100, Math.round((100 * ST.chats) / ST.total)) + '%' : '';
      q('#exp-st').textContent = (ST.run ? `${ST.chats}${ST.total ? '/' + ST.total : ''} chat${pct} · ` : '') + ST.msg;
      q('#exp-info').textContent = infoTxt;
    }
    function mount(el) {
      if (!el) return;
      box = el;
      const inp = 'background:#2b2f38;color:#eee;border:1px solid #555;border-radius:4px;padding:2px 4px';
      const btn = 'border:0;border-radius:999px;padding:3px 10px;cursor:pointer;font:inherit;';
      const y = new Date(Date.now() - 86400000);
      el.innerHTML = `<details><summary style="cursor:pointer;font-weight:bold">📤 Export arsip chat → Excel</summary>
        <div style="margin-top:4px">Dari <input type="date" id="exp-from" style="${inp}"> s/d <input type="date" id="exp-to" style="${inp}"></div>
        <label><input type="checkbox" id="exp-bot"> Ikut balasan bot (Calista dll.)</label><br>
        <label><input type="checkbox" id="exp-all"> Sertakan sheet "Semua balasan" (berat, maks 300 ribu baris)</label>
        <div style="margin-top:4px;display:flex;gap:6px;flex-wrap:wrap">
        <button type="button" id="exp-go" style="${btn}font-weight:600;background:#3a5bd9;color:#fff">📤 Export Excel</button>
        <button type="button" id="exp-save" style="${btn}background:#3a3f4b;color:#eee" title="Bikin Excel dari data yang sudah tersimpan, tanpa tarik ulang">💾 Download dari simpanan</button>
        <button type="button" id="exp-del" style="${btn}background:#3a3f4b;color:#eee" title="Hapus data arsip yang tersimpan di browser ini">🗑</button></div>
        <div id="exp-st" style="margin-top:4px;color:#8c8;white-space:pre-wrap"></div>
        <div id="exp-info" style="color:#aaa"></div>
        <div style="color:#888">Dinilai pakai aturan Kode.gs (kasar / tidak sopan / balas asal); ID member, nomor & nama rekening tidak ikut dinilai.
        Data yang sudah ditarik DISIMPAN per hari di browser ini: tab hang / refresh / update → klik Export lagi, lanjut dari hari terakhir.
        ±1 bulan (±46 ribu chat) ≈ 10–20 menit.</div></details>
        <hr style="border:0;border-top:1px solid #444;margin:8px 0">`;
      const f = el.querySelector('#exp-from'), to = el.querySelector('#exp-to');
      f.value = GM_getValue('expFrom', fmtD.format(y)); to.value = GM_getValue('expTo', fmtD.format(y));
      el.querySelector('#exp-bot').checked = ST.bot;
      el.querySelector('#exp-bot').onchange = (e) => { ST.bot = e.target.checked; };
      el.querySelector('#exp-all').checked = ST.all;
      el.querySelector('#exp-all').onchange = (e) => { ST.all = e.target.checked; };
      const ok = () => {
        if (!f.value || !to.value || f.value > to.value) { ST.msg = 'isi tanggal dulu (Dari ≤ s/d)'; paint(); return false; }
        GM_setValue('expFrom', f.value); GM_setValue('expTo', to.value);
        return true;
      };
      el.querySelector('#exp-go').onclick = () => {
        if (ST.run) { ST.cancel = true; return; }
        if (!ok()) return;
        if (ST.all && daysOf(f.value, to.value).length > 31) { ST.msg = '"Semua balasan" maksimal 1 bulan (biar tab tidak hang). Hilangkan centangnya atau perkecil tanggal.'; paint(); return; }
        run(f.value, to.value);
      };
      el.querySelector('#exp-save').onclick = async () => {
        if (ST.run || !ok()) return;
        ST.run = true; ST.msg = 'bikin Excel dari simpanan…'; paint();
        try { const s = await saveXlsx(f.value, to.value); ST.msg = `✅ ${s.chats} chat, ${s.n} balasan, ${s.bad} tidak sopan/kasar, ${s.asal} balas asal (dari simpanan)`; }
        catch (e) { ST.msg = '❌ ' + e.message; }
        ST.run = false; paint();
      };
      el.querySelector('#exp-del').onclick = async () => {
        if (ST.run) return;
        if (!window.confirm('Hapus semua data arsip yang tersimpan di browser ini?\nExport berikutnya akan tarik ulang dari Archive MEGA.')) return;
        await DB.clear(); ST.msg = '🗑 simpanan dihapus'; info();
      };
      paint(); info();
    }
    onStop(() => { ST.cancel = true; });
    // panel 🤖 dibikin belakangan (nunggu halaman siap) -> pasang tombol begitu kotaknya ada
    setInterval(() => { const el = document.querySelector('#ar-exp'); if (el && !el.dataset.exp) { el.dataset.exp = '1'; mount(el); } }, 1000);
    return { mount };
  }
  const EXP = SITE === 'lc' || SITE === 'text' || SITE === 'mega' ? initExport() : null;

  // #####################################################################
  // BAGIAN H: LAYAR BARU (2.0.0, khusus MEGA)
  // - kolom kanan jadi tab Member / BO / Response
  // - Response manager: bank & e-wallet ON / OFF -> isi #wal kesusun sendiri (dari "LiveChat Smart Response Manager" 2.5.0)
  // - halaman Setting (dibuka dari tombol Setting CS di menu atas)
  // #####################################################################
  const escD = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const RESP = (() => {
    const K = 'respon.wal';
    const on = (n) => ({ name: n, enabled: true }), off = (n) => ({ name: n, enabled: false });
    const AWAL = { banks: [...['BCA', 'BNI', 'BRI', 'MANDIRI', 'BSI', 'CIMB', 'SUPERBANK', 'BANK NEO', 'BANK JAGO'].map(on), off('SEABANK')],
      wallets: [off('DANA'), on('GOPAY'), on('LINKAJA'), on('OVO')] };
    const get = () => { const d = GM_getValue(K, null); return d && Array.isArray(d.banks) && Array.isArray(d.wallets) ? d : JSON.parse(JSON.stringify(AWAL)); };
    const daftar = (a) => (a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' dan ' + a[a.length - 1]);
    const teks = () => {
      const d = get(), nm = (k, v) => d[k].filter((x) => x.enabled === v).map((x) => x.name);
      const ggn = [...nm('banks', false), ...nm('wallets', false)], B = nm('banks', true), E = nm('wallets', true);
      const L = ['Mohon maaf atas ketidaknyamanannya, bossku 🙏', ''];
      if (ggn.length) L.push(`Untuk saat ini, transaksi withdraw melalui ${daftar(ggn)} sedang mengalami gangguan/offline sementara ya, bossku.`, '');
      L.push('Kami sarankan bossku untuk menggunakan rekening Bank atau E-Wallet alternatif yang tersedia agar proses withdraw dapat tetap dilakukan tanpa harus menunggu layanan kembali normal.', '');
      if (B.length) L.push('Bank yang dapat digunakan:', ...B.map((n) => '- ' + n), '');
      if (E.length) L.push('E-Wallet yang dapat digunakan:', ...E.map((n) => '- ' + n), '');
      L.push('Jika bossku ingin menggunakan rekening Bank atau E-Wallet alternatif, silakan berikan nomor rekening/nomor HP dengan nama pemilik yang sama agar dapat kami bantu tambahkan ke akun bossku ya 😉', '',
        'Terima kasih atas pengertian dan kesabarannya, bossku ❤️');
      return L.join('\n');
    };
    return {
      get, teks,
      toggle(k, n) { const d = get(), x = d[k].find((y) => y.name === n); if (x) { x.enabled = !x.enabled; GM_setValue(K, d); } },
      tambah(k, nama) {
        const n = String(nama).trim().replace(/\s+/g, ' ').toUpperCase().slice(0, 30), d = get();
        if (!n) return 'Isi nama dulu.';
        if ([...d.banks, ...d.wallets].some((x) => x.name.toUpperCase() === n)) return n + ' sudah ada di daftar.';
        d[k].push(on(n)); GM_setValue(K, d); return '';
      },
      hapus(k, n) { const d = get(); d[k] = d[k].filter((x) => x.name !== n); GM_setValue(K, d); },
    };
  })();

  // #####################################################################
  // BAGIAN I: CEK NOMOR REKENING / E-WALLET (2.1.0) lewat https://cekrekmega.netlify.app
  // Yang diambil dari chat cuma NOMOR dan JENIS bank / e-wallet. Nama tidak dibaca & tidak dikirim.
  // #####################################################################
  const REK = (() => {
    const API = 'https://cekrekmega.netlify.app/api/validate';
    // [jenis, kode, label, ...sebutan lain]
    const P = `bank|014|BCA
bank|002|BRI
bank|009|BNI
bank|008|MANDIRI|MDR
bank|451|BSI
bank|022|CIMB NIAGA|CIMB
bank|535|SEABANK|SEA BANK
bank|562|SUPERBANK|SUPER BANK
bank|490|BANK NEO|NEO|BNC|NEO COMMERCE
bank|542|BANK JAGO|JAGO
bank|011|DANAMON
bank|013|PERMATA
bank|200|BTN
bank|567|ALLO BANK|ALLO
bank|501|BLU|BCA DIGITAL|BLU BCA
bank|213|BTPN|JENIUS
bank|019|PANIN
bank|028|OCBC|OCBC NISP
bank|016|MAYBANK
bank|426|BANK MEGA
bank|147|MUAMALAT
bank|153|SINARMAS
bank|110|BANK BJB|BJB
bank|111|BANK DKI|DKI
bank|113|BANK JATENG|JATENG
bank|114|BANK JATIM|JATIM
bank|117|BANK SUMUT|SUMUT
bank|441|BUKOPIN|KB BUKOPIN
bank|494|BANK RAYA
bank|459|KROM|BANK KROM
bank|947|BANK ALADIN|ALADIN
bank|536|BCA SYARIAH
ewallet|DANA|DANA
ewallet|GOPAY|GOPAY|GO PAY|GPAY
ewallet|OVO|OVO
ewallet|SHOPEEPAY|SHOPEEPAY|SHOPEE PAY|SPAY|SHOPEE
ewallet|LINKAJA|LINKAJA|LINK AJA
ewallet|GOPAYDRIVER|GOPAY DRIVER
ewallet|MAXIM|MAXIM`.split('\n').map((l) => { const a = l.split('|'); return { type: a[0], code: a[1], label: a[2], key: a[0] + '|' + a[1], a: a.slice(2) }; });
    const lev = (a, b) => {
      let p = [...Array(b.length + 1).keys()];
      for (let i = 1; i <= a.length; i++) { const q = [i]; for (let j = 1; j <= b.length; j++) q[j] = Math.min(p[j] + 1, q[j - 1] + 1, p[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); p = q; }
      return p[b.length];
    };
    function jenis(s) {
      const up = ' ' + String(s).toUpperCase() + ' ';
      let best = null;
      for (const p of P) for (const al of p.a) {
        if (new RegExp('[^A-Z]' + al.replace(/ /g, '\\s*') + '[^A-Z]').test(up) && (!best || al.length > best.n)) best = { p, n: al.length };
      }
      if (best) return best.p;
      const c = [];                                   // salah ketik 1 huruf (mis. MANDIRY, SEABNK); ragu -> tidak ditebak
      for (const t of up.match(/[A-Z]{5,}/g) || []) for (const p of P) for (const al of p.a) { const x = al.replace(/ /g, ''); if (x.length >= 5 && lev(t, x) === 1) c.push(p); }
      return c.length && c.every((p) => p === c[0]) ? c[0] : null;
    }
    const nomor = (s) => (String(s).match(/\+?\d(?:[\s.,\-_/]?\d){4,}/g) || []).map((x) => x.replace(/\D/g, '')).filter((x) => x.length >= 5 && x.length <= 20);
    const LBL = /^[\s\-–•*.\d)]*(nama|nomor|nomer|no|norek|nomor\s*hp|jenis|bank|e-?\s?wallet|rekening|rek|via|metode)\b([^:=]{0,40})[:=]\s*(.*)$/i;
    // format "- nomor rekening / e-wallet : ..." dan "- jenis bank / e-wallet : ..."; tanpa label juga kebaca
    function baca(teks) {
      let t = String(teks || '').replace(/\r/g, '');
      const i = t.toLowerCase().search(/data\s*(rekening\s*)?baru(?![\s\S]*data\s*(rekening\s*)?baru)/);
      if (i >= 0) t = t.slice(i);                    // ada "Data lama" & "Data baru" -> cuma yang baru
      const isi = { nama: '', nomor: '', jenis: '' }, sisa = [];
      let cur = '';
      for (const l of t.split('\n')) {
        const m = LBL.exec(l);
        if (m) {
          const k = m[1].toLowerCase();
          cur = k === 'nama' ? 'nama' : /^(no|rek|norek)/.test(k) ? 'nomor' : 'jenis';
          isi[cur] += ' ' + m[3];
        } else if (cur && l.trim() && !isi[cur].trim()) isi[cur] += ' ' + l;   // isinya ditulis di baris bawahnya
        else sisa.push(l);
      }
      // tanpa label: minimal 8 angka, biar nominal (mis. 500.000) nggak dikira nomor rekening
      const bebas = sisa.join('\n');
      const num = nomor(isi.nomor)[0] || nomor(isi.jenis)[0] || nomor(bebas).filter((x) => x.length >= 8).sort((a, b) => b.length - a.length)[0] || '';
      return { num, p: jenis(isi.jenis) || jenis(isi.nomor) || jenis(bebas) };
    }
    const rapi = (type, v) => { let d = String(v || '').replace(/\D/g, ''); if (type === 'ewallet') { if (d.startsWith('62')) d = '0' + d.slice(2); else if (d.startsWith('8')) d = '0' + d; } return d; };
    function salah(p, num) {
      if (!p) return 'Pilih bank / e-wallet dulu.';
      if (p.type === 'ewallet' ? !/^08\d{7,13}$/.test(num) : num.length < 5) return p.type === 'ewallet' ? 'Nomor e-wallet harus nomor HP, contoh 08123456789.' : 'Nomor rekening belum bener.';
      return '';
    }
    function cek(p, num, ulang) {
      return new Promise((res, rej) => GM_xmlhttpRequest({
        method: 'POST', url: API, timeout: 30000, anonymous: true,
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        data: JSON.stringify({ type: p.type, code: p.code, accountNumber: num, refresh: ulang ? '1' : '0', pname: p.label }),
        onload: (r) => {
          let d = {};
          try { d = JSON.parse(r.responseText) || {}; } catch (e) { /* */ }
          if (d.success && d.data && d.data.account_name) res(String(d.data.account_name));
          else rej(new Error(d.message || (d.notFound ? 'Nomor tidak ditemukan' : 'Web cek nomor lagi gangguan (HTTP ' + r.status + ')')));
        },
        onerror: () => rej(new Error('Web cek nomor nggak bisa dihubungi')), ontimeout: () => rej(new Error('Web cek nomor kelamaan jawab')),
      }));
    }
    return { P, baca, rapi, salah, cek };
  })();

  function initDesk() {
    const $ = (id) => document.getElementById(id);
    const main = $('main'), info = main && main.querySelector('.col.info');
    if (!info) return;

    // ---------- #wal ikut popup hashtag panel (ketik #wal, Enter). Data Hashtag di server TIDAK diubah ----------
    const asli = PW.cnSorted;
    if (typeof asli === 'function') {
      const wal = { id: 'csw-wal', code: '#wal', codes: ['#wal'], photos: [], owner: 0, get text() { return RESP.teks(); } };
      const baru = () => [wal, ...asli().filter((x) => !(x.codes && x.codes.length ? x.codes : [x.code]).some((c) => String(c).toLowerCase() === '#wal'))];
      PW.cnSorted = baru;
      onStop(() => { if (PW.cnSorted === baru) PW.cnSorted = asli; });
    }

    // ---------- tombol di menu atas ----------
    const acc = document.createElement('button');
    acc.type = 'button'; acc.id = 'dk-acc';
    acc.addEventListener('click', () => $('acc').click());
    const foot = document.querySelector('#snav .snav-f');
    if (foot) foot.prepend(acc);

    // ---------- kolom kanan ----------
    const tabs = document.createElement('div'), bo = document.createElement('div'), rs = document.createElement('div'), rk = document.createElement('div');
    tabs.id = 'dk-tabs'; bo.id = 'dk-bo'; rs.id = 'dk-rs'; rk.id = 'dk-rk';
    bo.className = rk.className = rs.className = 'dk-pane';
    tabs.setAttribute('role', 'tablist');
    tabs.innerHTML = [['member', 'Member'], ['bo', 'BO'], ['rk', 'Rekening'], ['rs', 'Response']].map(([k, t]) => `<button type="button" role="tab" data-t="${k}">${t}</button>`).join('')
      + '<button type="button" class="dk-x" data-x aria-label="Tutup kolom">✕</button>';
    info.prepend(tabs);
    info.append(bo, rk, rs);
    // panel menutup kolom ini kalau ada klik "di luar"; isi tab digambar ulang waktu diklik, jadi kliknya ditahan di sini
    [tabs, bo, rk, rs].forEach((e) => e.addEventListener('click', (x) => x.stopPropagation()));
    let tab = GM_getValue('dkTab', 'member');
    const siapT = window.setTimeout(() => WDQ.bo.siap(), 3000), siapI = window.setInterval(() => { if (!document.hidden) WDQ.bo.siap(); }, 5 * 60000);
    onStop(() => { window.clearTimeout(siapT); window.clearInterval(siapI); });
    const pilih = (t) => {
      tab = t; GM_setValue('dkTab', t);
      info.dataset.tab = t;
      tabs.querySelectorAll('[data-t]').forEach((b) => b.setAttribute('aria-selected', b.dataset.t === t ? 'true' : 'false'));
      if (t === 'rs') gambarRs(rs);
      if (t === 'rk' || t === 'bo') WDQ.bo.siap();
      boKey = ''; gambarBo();
    };
    const buka = (t) => {
      if (window.innerWidth > 1100) { if (main.classList.contains('noinfo')) { const i = $('inf'); if (i) i.click(); else main.classList.remove('noinfo'); } }
      else window.setTimeout(() => main.classList.add('showinfo'), 0);   // sesudah klik selesai, biar nggak langsung ketutup lagi
      pilih(t);
    };
    tabs.addEventListener('click', (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      if ('x' in b.dataset) main.classList.remove('showinfo'); else pilih(b.dataset.t);
    });

    // ---------- tab BO ----------
    const rp = (v) => Number(v || 0).toLocaleString('en-US', { maximumFractionDigits: 2 });
    const kv = (a) => '<dl>' + a.filter((x) => x[1] !== '' && x[1] != null && x[1] !== '-').map(([k, v]) => `<dt>${k}</dt><dd>${escD(v)}</dd>`).join('') + '</dl>';
    let boKey = '';
    function gambarBo() {
      if (tab !== 'bo' || !MG.bo) return;
      const c = MG.cur(), id = c ? String(c.id) : '', d = MG.bo.data.get(id) || {};
      const key = id + '|' + (d.wd ? d.wd.ts : '') + '|' + (d.to ? d.to.ts : '') + '|' + (d.err || '') + '|' + (d.sibuk || '') + '|' + WDQ.mode() + GM_getValue('wdPanelUrl', '');
      if (key === boKey) return;
      boKey = key;
      const base = GM_getValue('wdPanelUrl', '');
      let h = `<p class="dk-net"><i class="${base ? 'ok' : ''}"></i><span>${base ? escD(new URL(base).host) + (WDQ.mode() === 'cookie' ? ' lewat cookies' : ' lewat profil Chrome ini') : 'Alamat BO belum diisi'}</span><button type="button" data-a="set">Atur</button></p><button type="button" class="dk-btn2 dk-full" style="margin:0 0 12px" data-a="hal">Transaksi, rekening, reset password</button>`;
      if (!c) h += '<p class="dk-kosong">Pilih chat dulu, terus cek WD atau TO-nya dari sini.</p>';
      else {
        h += '<div class="dk-2"><button type="button" class="dk-btn" data-a="wd">Cek WD</button><button type="button" class="dk-btn" data-a="to">Cek TO</button></div>';
        if (d.sibuk) h += `<p class="dk-kosong">Mencari ${escD(d.sibuk)} di BO…</p>`;
        if (d.err) h += `<p class="dk-err">${escD(d.err)}</p>`;
        if (d.wd) {
          const s = d.wd.status || '', cls = /reject|tolak|cancel|fail|gagal/i.test(s) ? 'bad' : /pending|double|process|wait/i.test(s) ? 'warn' : 'ok';
          h += `<section><h4>Withdraw terakhir <b>${escD(d.wd.user)}</b></h4>` + (d.wd.found
            ? `<p class="dk-big ${cls}">${escD(s)}</p>` + kv([['Nominal', d.wd.debit], ['Tanggal', d.wd.date], ['Oleh', d.wd.by], ['Catatan', d.wd.note]])
            : '<p class="dk-kosong">Nggak ada withdraw dari kemarin sampai hari ini.</p>') + '</section>';
        }
        if (d.to) {
          const t = d.to, p = Math.round(t.pct || 0);
          h += `<section><h4>Turnover <b>${escD(t.user)}</b></h4>` + (t.hasTO
            ? `<p class="dk-big ${t.sisa > 0 ? 'warn' : 'ok'}">${t.sisa > 0 ? 'Sisa ' + rp(t.sisa) : 'TO tercapai'}</p><div class="dk-bar" role="img" aria-label="${p}% tercapai"><i style="width:${p}%"></i></div>`
              + kv([['Tercapai', rp(t.reached)], ['Target', rp(t.target)], ['Deposit', rp(t.deposit)], ['Withdraw', t.wd]])
            : kv([['Target TO', 'belum ada TO deposit'], ['Withdraw', t.wd]]))
            + (t.promos && t.promos.length ? t.promos.map((x) => kv([['Promo', x.bonus || x.amount || x.jenis], ['Sisa TO promo', rp(x.remaining)]])).join('') : '<p class="dk-kosong">Nggak ada promo yang jalan.</p>')
            + '<button type="button" class="dk-btn2" data-a="img">Copy gambar TO</button></section>';
        }
      }
      bo.innerHTML = h;
    }
    bo.addEventListener('click', (e) => {
      const a = e.target.closest('[data-a]');
      if (!a) return;
      if (a.dataset.a === 'wd') MG.bo.wd();
      if (a.dataset.a === 'to') MG.bo.to();
      if (a.dataset.a === 'img') { MG.bo.img(); a.textContent = 'Gambar ke-copy'; setTimeout(() => { a.textContent = 'Copy gambar TO'; }, 2000); }
      if (a.dataset.a === 'set') MG.setting('bo');
      if (a.dataset.a === 'hal') MG.bukaBo();
    });

    // ---------- tab Rekening: cek nomor bank / e-wallet ----------
    rk.innerHTML = `<form><label class="dk-f"><span>Tempel data atau ketik</span><textarea id="dk-rk-in" rows="4" placeholder="dana 081234567890"></textarea></label>
      <button type="button" class="dk-btn2" data-r="chat">Ambil dari chat member</button>
      <div class="dk-rk2"><label class="dk-f"><span>Jenis</span><select id="dk-rk-p"><option value="">Pilih</option>${[['bank', 'Bank'], ['ewallet', 'E-wallet']]
        .map(([k, n]) => `<optgroup label="${n}">${REK.P.filter((p) => p.type === k).map((p) => `<option value="${p.key}">${p.label}</option>`).join('')}</optgroup>`).join('')}</select></label>
      <label class="dk-f"><span>Nomor</span><input id="dk-rk-n" inputmode="numeric" autocomplete="off"></label></div>
      <button class="dk-btn dk-full">Cek nomor</button></form><div id="dk-rk-h" role="status"></div>`;
    const rkIn = rk.querySelector('#dk-rk-in'), rkP = rk.querySelector('#dk-rk-p'), rkN = rk.querySelector('#dk-rk-n'), rkH = rk.querySelector('#dk-rk-h');
    const rkSimpan = new Map();              // ID chat -> isian & hasil terakhir, biar nggak ketuker waktu pindah chat
    const rkTok = new Map();                 // ID chat -> cek yang lagi jalan / terakhir
    let rkChat = null;
    const idNow = () => (MG.cur() ? String(MG.cur().id) : '');
    const rkKet = (t, bad) => { rkH.innerHTML = t ? `<p class="${bad ? 'dk-err' : 'dk-kosong'}">${escD(t)}</p>` : ''; };
    const rkIsi = (b) => { if (b.p) rkP.value = b.p.key; if (b.num) rkN.value = b.p ? REK.rapi(b.p.type, b.num) : b.num; return !!(b.p && b.num); };
    function rkGanti() {                     // pindah chat -> isian chat lama disimpan, isian chat ini dibalikin
      const id = idNow();
      if (id === rkChat) return;
      if (rkChat !== null) rkSimpan.set(rkChat, [rkIn.value, rkP.value, rkN.value, rkH.innerHTML]);
      rkChat = id;
      const s = rkSimpan.get(id) || ['', '', '', ''];
      [rkIn.value, rkP.value, rkN.value] = s; rkH.innerHTML = /dk-load/.test(s[3]) ? '' : s[3];
    }
    async function rkCek(ulang) {
      const p = REK.P.find((x) => x.key === rkP.value), num = REK.rapi(p && p.type, rkN.value), er = REK.salah(p, num);
      if (num) rkN.value = num;
      if (er) { rkTok.delete(rkChat); rkKet(er, true); return; }
      const id = rkChat, kunci = p.key + '|' + num, lama = rkTok.get(id);
      if (lama && lama.jalan && lama.kunci === kunci) return;                  // diklik berkali-kali -> cukup satu, biar BO nggak antre
      const T = { kunci, jalan: true }, masih = () => rkTok.get(id) === T, t0 = Date.now();
      rkTok.set(id, T);
      let nama = null, er1 = '', L = null, er2 = '';
      const cp = (v, t) => `<button type="button" class="dk-btn2" data-r="copy" data-v="${escD(v)}">${t}</button>`;
      const gambar = () => {
        if (!masih()) return;
        const dtk = Math.round((Date.now() - t0) / 1000), nunggu = (t) => `<p class="dk-kosong dk-load">${t}…${dtk >= 2 ? ' ' + dtk + ' dtk' : ''}</p>`;
        let h = `<section><h4>${escD(p.label)} <b>${escD(num)}</b></h4>`
          + (nama !== null ? `<p class="dk-big ok">${escD(nama)}</p>` : er1 ? `<p class="dk-err">${escD(er1)}</p>` : nunggu('Mengecek nama'));
        // 2.4.7: sudah terdaftar di BO atau belum
        if (er2) h += `<p class="dk-err">Belum tahu sudah terdaftar atau belum: ${escD(er2)}</p>`;
        else if (!L) h += nunggu('Cek di BO, nunggu BO jawab');
        else if (L.length) {
          const pasti = L[0].pasti, t = 'Nomor sudah terdaftar pada id ( ' + L.map((x) => x.user).join(', ') + ' )';
          h += pasti ? `<p class="dk-big bad">${escD(t)}</p>` + L.map((x) => `<p class="dk-kosong">${escD([x.user, x.bank, x.nama, x.status].filter(Boolean).join(' · '))}</p>`).join('') + `<div class="dk-row">${cp(t, 'Copy tulisan')}${L.length === 1 ? cp(L[0].user, 'Copy ID') : ''}</div>`
            : `<p class="dk-err">BO nemu nomor ini / yang mirip di id ( ${escD(L.slice(0, 5).map((x) => x.user).join(', '))}${L.length > 5 ? ', …' : ''} ), tapi nomor persisnya nggak kebaca di daftar rekeningnya. Cek dulu di BO.</p>`;
        } else {
          h += '<p class="dk-big ok">Nomor belum terdaftar</p>';
          if (nama !== null) {
            const f = 'Nama Rekening / E-wallet : ' + nama + '\nNo. Rekening / E-wallet : ' + num + '\nBank / E-wallet : ' + p.label;
            h += `<pre class="dk-prev">${escD(f)}</pre><div class="dk-row" style="margin-top:10px">${cp(f, 'Copy format')}<button type="button" class="dk-btn2" data-r="balas" data-v="${escD(f)}">Masukkan ke balasan</button></div>`;
          } else if (er1) h += '<p class="dk-kosong">Format belum dibuat karena nama rekeningnya belum kebaca.</p>';
        }
        h += `<div class="dk-row">${nama !== null ? cp(nama, 'Copy nama') : ''}<button type="button" class="dk-btn2" data-r="ulang">Cek ulang</button></div></section>`;
        if (id === rkChat) rkH.innerHTML = h;
        else if (rkSimpan.has(id)) rkSimpan.get(id)[3] = h;                    // udah pindah chat: hasil disimpan di chat asalnya
      };
      gambar();
      const jam = setInterval(() => { if (id === rkChat) gambar(); }, 1000);
      try {
        await Promise.all([
          REK.cek(p, num, ulang).then((x) => { nama = x; }, (e) => { er1 = e.message; }).then(gambar),
          WDQ.bo.terdaftar(num, masih).then((x) => { L = x; }, (e) => { er2 = e.message; }).then(gambar),
        ]);
      } finally { window.clearInterval(jam); T.jalan = false; }
    }
    // cari dari pesan member paling baru ke atas; nomor & jenis boleh kepisah di beberapa pesan beruntun
    function dariChat() {
      const c = MG.cur(), M = c ? (MG.S.msgs.get(c.id) || []).filter((m) => m.kind === 'member' && !m.dl && m.text && (!m.chat_id || m.chat_id === c.id)).slice(-15) : [];
      // nomor PALING BARU yang dipakai. Jenisnya nggak ada di pesan itu -> lihat pesan sesudahnya, lalu sebelumnya. Nomor lama nggak pernah dipakai.
      for (let i = M.length - 1; i >= 0; i--) {
        const b = REK.baca(M[i].text);
        if (!b.num) continue;
        if (b.p) return Object.assign(b, { teks: M[i].text });
        for (const k of [i + 1, i + 2, i - 1, i - 2]) {
          const g = M[k] && REK.baca(M[k].text);
          if (!g || !g.p || g.num) continue;          // pesan itu punya nomornya sendiri -> jenisnya bukan buat nomor ini
          return { num: b.num, p: g.p, teks: (k > i ? [M[i], M[k]] : [M[k], M[i]]).map((m) => m.text).join('\n') };
        }
        return Object.assign(b, { teks: M[i].text });
      }
      return { num: '', p: null };
    }
    function rkAmbil() {
      rkGanti();
      const b = dariChat();
      if (!b.num) { rkTok.delete(rkChat); rkKet('Nomor nggak ketemu di chat member. Tempel atau ketik di atas.', true); return; }
      rkIn.value = b.teks; rkP.value = ''; rkN.value = '';
      if (rkIsi(b)) { rkCek(false); return; }
      rkTok.delete(rkChat);
      rkKet('Nomor ketemu, jenis bank / e-wallet belum. Pilih jenisnya terus klik Cek nomor.', true);
    }
    MG.cekNomor = () => { buka('rk'); rkAmbil(); };
    let rkPaste = false;
    rkIn.addEventListener('paste', () => { rkPaste = true; });
    rkIn.addEventListener('input', () => {
      const tempel = rkPaste; rkPaste = false;
      rkP.value = ''; rkN.value = ''; rkTok.delete(rkChat); rkKet('');
      if (rkIsi(REK.baca(rkIn.value)) && tempel) rkCek(false);
    });
    rkIn.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); rkCek(false); } });
    rk.querySelector('form').addEventListener('submit', (e) => { e.preventDefault(); rkCek(false); });
    rk.addEventListener('click', (e) => {
      const b = e.target.closest('[data-r]');
      if (!b) return;
      if (b.dataset.r === 'chat') rkAmbil();
      if (b.dataset.r === 'ulang') rkCek(true);
      if (b.dataset.r === 'balas') b.textContent = keBalas(b.dataset.v) ? 'Sudah masuk' : 'Buka chat yang aktif dulu';
      if (b.dataset.r === 'copy') navigator.clipboard.writeText(b.dataset.v).then(() => { b.textContent = 'Ke-copy'; }, () => { b.textContent = 'Gagal copy'; });
    });

    // ---------- Response manager (kolom kanan & halaman Setting) ----------
    function gambarRs(el) {
      const d = RESP.get(), atur = el.dataset.atur === '1', pos = el.scrollTop;
      const kotak = (k) => d[k].map((x) => atur
        ? `<button type="button" class="dk-chip hapus" data-del="${k}" data-n="${escD(x.name)}" title="Hapus ${escD(x.name)} dari daftar"><b>${escD(x.name)}</b><span>Hapus</span></button>`
        : `<button type="button" class="dk-chip ${x.enabled ? '' : 'mati'}" data-tg="${k}" data-n="${escD(x.name)}" aria-pressed="${x.enabled}"><b>${escD(x.name)}</b><span>${x.enabled ? 'Normal' : 'Gangguan'}</span></button>`).join('') || '<p class="dk-kosong">Kosong</p>';
      el.innerHTML = `<p class="dk-ket">Klik bank yang lagi gangguan. Isi <b>#wal</b> langsung nyesuaiin.</p>
        <h4>Bank</h4><div class="dk-chips">${kotak('banks')}</div><h4>E-wallet</h4><div class="dk-chips">${kotak('wallets')}</div>
        ${atur ? '<form class="dk-add"><select aria-label="Jenis"><option value="banks">Bank</option><option value="wallets">E-wallet</option></select><input maxlength="30" placeholder="Nama, mis. PERMATA" aria-label="Nama"><button class="dk-btn">Tambah</button></form><p class="dk-err" data-note></p>' : ''}
        <button type="button" class="dk-btn2" data-atur>${atur ? 'Selesai atur daftar' : 'Tambah / hapus bank'}</button>
        <h4>Isi #wal sekarang</h4><pre class="dk-prev">${escD(RESP.teks())}</pre>
        ${el === rs ? '<button type="button" class="dk-btn dk-full" data-put>Masukkan ke kotak balasan</button>' : ''}`;
      el.scrollTop = pos;
    }
    function rsKlik(el) {
      el.addEventListener('click', (e) => {
        const b = e.target.closest('button');
        if (!b) return;
        if (b.dataset.tg) RESP.toggle(b.dataset.tg, b.dataset.n);
        else if (b.dataset.del) RESP.hapus(b.dataset.del, b.dataset.n);
        else if ('atur' in b.dataset) el.dataset.atur = el.dataset.atur === '1' ? '' : '1';
        else if ('put' in b.dataset) { masuk(b); return; } else return;
        semuaRs();
      });
      el.addEventListener('submit', (e) => {
        e.preventDefault();
        const f = e.target, er = RESP.tambah(f.querySelector('select').value, f.querySelector('input').value);
        if (er) el.querySelector('[data-note]').textContent = er; else semuaRs();
      });
    }
    function masuk(b) {
      const t = $('tx'), komp = $('comp');
      if (!MG.cur() || !t || !komp || komp.hidden) { b.textContent = 'Buka chat yang aktif dulu'; setTimeout(() => { b.textContent = 'Masukkan ke kotak balasan'; }, 2000); return; }
      t.value = (t.value.trim() ? t.value.replace(/\s+$/, '') + '\n\n' : '') + RESP.teks();
      t.dispatchEvent(new PW.Event('input'));
      if (window.innerWidth <= 1100) main.classList.remove('showinfo');
      t.focus();
    }
    const rsSet = $('dk-set-rs');
    const semuaRs = () => { gambarRs(rs); if (rsSet) gambarRs(rsSet); };
    rsKlik(rs);
    if (rsSet) rsKlik(rsSet);
    semuaRs();

    // ---------- 2.3.0 HALAMAN BO (member) + HALAMAN TRANSAKSI ----------
    // Dibuka -> nggak langsung nyari: kursor di kotak cari, username chat cuma jadi pilihan.
    const hari = (n) => { const d = new Date(Date.now() + n * 864e5); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
    const angka = (v) => { const x = parseFloat(String(v || '').replace(/,/g, '').replace(/[^\d.\-]/g, '')); return isNaN(x) ? 0 : x; };
    const rpF = (v) => angka(v).toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 2 });
    const stTrx = (s) => (/reject|cancel|fail|gagal/i.test(s) ? 'bad' : /progess|progress|pending|process|double|wait/i.test(s) ? 'warn' : /confirm|approv|success|done|berhasil/i.test(s) ? 'ok' : '');
    const ID_L = { 'Username': 'Username', 'Account Name': 'Nama rekening', 'Upline Agent': 'Agent', 'Upline Referral ID': 'Upline referral', 'Date Of Birth': 'Tanggal lahir', 'Created Date': 'Tanggal daftar',
      'Telegram': 'Telegram', 'Home Address': 'Alamat', 'No Cashrebate / Cashback': 'Tanpa cashback', 'Referral Link': 'Link referral', 'No Allow Promotion': 'Tanpa promo', 'No Referral Commission': 'Tanpa komisi referral',
      'Last Login Date': 'Login terakhir', 'Last Withdrawal': 'WD terakhir', 'Last IP Address': 'IP terakhir', 'Last Deposit': 'Depo terakhir', 'Register Domain': 'Domain daftar', 'IP Register': 'IP daftar',
      'Member Level': 'Level', 'Level Validity': 'Masa level', 'Level Start Date': 'Level mulai', 'Level Expired Date': 'Level habis', 'Current Deposit/ Required Deposit': 'Deposit / syarat',
      'Current Turnover/ Required Turnover': 'TO / syarat', 'Auto Mode': 'Mode otomatis', 'Member Level Bank Group': 'Grup bank', 'Game Wallet Withdraw Status': 'Status WD game',
      'Commission Wallet Withdraw Status': 'Status WD komisi', 'Message': 'Pesan WD', 'Last Deposit Date': 'Tanggal depo terakhir', 'Last Deposit Amount': 'Nominal depo terakhir',
      'Total TO after Last Deposit': 'TO sejak depo terakhir', 'TO percentage(%)': 'TO tercapai (%)', 'Formula Target': 'Rumus target', 'Balance': 'Saldo', 'Total Deposit': 'Total deposit',
      'Total Withdrawal': 'Total withdraw', 'Ref Comm': 'Komisi referral', 'Total Promotion': 'Total promo', 'Total SUM': 'Total', 'Status': 'Status', 'Suspend': 'Suspend', 'Latest Update': 'Terakhir diubah' };
    const ID_S = { 'Basic Information': 'Data member', 'Account Information': 'Aktivitas', 'Member Level': 'Level', 'Member Deposit Bank Group': 'Grup bank deposit', 'Member Turnover Withdraw Status': 'Status withdraw',
      'Balance Information': 'Saldo & total', 'Status': 'Status akun' };
    const lab = (k) => ID_L[k.replace(/\s+/g, ' ').trim()] || k;

    function kotak(id, label) {
      const B = document.createElement('div');
      B.id = id; B.className = 'bo-ov'; B.hidden = true;
      B.innerHTML = `<div class="bo-w" role="dialog" aria-label="${label}"></div>`;
      document.body.appendChild(B);
      B.addEventListener('click', (e) => { e.stopPropagation(); if (e.target === B) B.hidden = true; });
      on(window, 'keydown', (e) => { if (e.key === 'Escape' && !B.hidden) { e.stopPropagation(); B.hidden = true; } }, true);
      onStop(() => B.remove());
      return B;
    }
    const userChat = async () => { const c = MG.cur(); if (!c || !MG.bo) return ''; try { return await MG.bo.user(String(c.id)); } catch (e) { return ''; } };

    // =================== BO: member ===================
    const BX = kotak('dk-box-bo', 'BO member'), BW = BX.firstChild;
    BW.innerHTML = `<header class="bo-hd"><b class="bo-judul">BO</b><form class="bo-cari"><input name="u" placeholder="Username atau nomor rekening / e-wallet" aria-label="Username atau nomor rekening / e-wallet" autocomplete="off" spellcheck="false"><button class="dk-btn">Cari</button></form>
        <button type="button" class="bo-saran" data-saran hidden></button><span class="bo-st" role="status"></span><button type="button" class="dk-x" data-tutup aria-label="Tutup">✕</button></header>
      <div class="bo-isi"></div>`;
    const bq = (s) => BW.querySelector(s), bSt = (t, c) => { const e = bq('.bo-st'); e.textContent = t || ''; e.className = 'bo-st ' + (c || ''); };
    let bm = null, bKe = 0, bSibuk = false, bRek = null, bDet = null, bTanya = '', bTab = 'detail', bHasil = null;
    const salin = async (t) => { try { await navigator.clipboard.writeText(t); return true; } catch (e) { const a = document.createElement('textarea'); a.value = t; a.style.cssText = 'position:fixed;opacity:0'; document.body.appendChild(a); a.select(); let ok = false; try { ok = document.execCommand('copy'); } catch (x) {} a.remove(); return ok; } };
    const keBalas = (t) => { const x = $('tx'), k = $('comp'); if (!MG.cur() || !x || !k || k.hidden) return false; x.value = (x.value.trim() ? x.value.replace(/\s+$/, '') + '\n' : '') + t; x.dispatchEvent(new PW.Event('input')); BX.hidden = true; x.focus(); return true; };
    const bLog = (t) => { const L = GM_getValue('boLog', []); L.unshift([Date.now(), t, MG.inbox ? MG.inbox.cfg.name : '']); GM_setValue('boLog', L.slice(0, 100)); };
    const kunci = (m) => /^(suspended|yes|1)$/i.test(m.suspend) || /^off$/i.test(m.status);
    const AKSI = {
      sandi: { t: 'Reset password', f: () => GM_getValue('boSandi', '')
        ? `<input type="hidden" name="v" value="${escD(GM_getValue('boSandi', ''))}"><p class="dk-ket">Pakai password default dari Setting CS. Mau ganti, buka Setting CS → Koneksi BO.</p>`
        : `<label class="dk-f"><span>Password baru</span><input name="v" type="password" autocomplete="new-password" spellcheck="false" required></label><p class="dk-ket">Belum ada password default. Yang lo ketik di sini jadi default berikutnya (bisa diubah di Setting CS → Koneksi BO).</p>` },
      pin: { t: 'Reset PIN', f: () => '<p class="dk-ket">PIN lama nggak bisa dipakai lagi. Member bikin PIN baru waktu masuk.</p>' },
      kunci: { t: 'Kunci akun', f: () => `<label class="dk-f"><span>Alasan</span><input name="v" value="${escD(GM_getValue('boAlasan', 'done'))}" required></label><p class="dk-ket">Status jadi Off dan Suspend jadi Suspended.</p>` },
      buka: { t: 'Buka kunci', f: () => `<label class="dk-f"><span>Alasan</span><input name="v" value="${escD(GM_getValue('boAlasan', 'done'))}" required></label><p class="dk-ket">Status jadi On dan Suspend jadi No.</p>` },
      nama: { t: 'Ganti nama', f: () => `<label class="dk-f"><span>Nama baru (sekarang ${escD(bm.nama)})</span><input name="v" autocomplete="off" required></label>` },
    };
    const cariDet = (re) => { if (!bDet || typeof bDet === 'string') return ''; for (const s of bDet.sek) for (const [k, v] of s.kv) if (re.test(k)) return v; return ''; };
    function bGambar() {
      const e = bq('.bo-isi');
      if (!bm) {
        e.innerHTML = `<div class="bo-kosong"><h3>Cari member</h3><p>Ketik <b>username</b> atau <b>nomor rekening / e-wallet</b>, terus Enter.</p><p class="dk-ket">Angka semua dibaca sebagai nomor. Ada hurufnya dibaca sebagai username.</p></div>`;
        return;
      }
      const sus = /^(suspended|yes|1)$/i.test(bm.suspend), off = /^off$/i.test(bm.status), lv = cariDet(/^member level$/i), log1 = bDet && bDet.log && bDet.log[0];
      const flag = bDet && typeof bDet !== 'string' ? [['No Allow Promotion', 'Tanpa promo'], ['No Cashrebate / Cashback', 'Tanpa cashback'], ['No Referral Commission', 'Tanpa komisi ref']]
        .filter(([k]) => cariDet(new RegExp('^' + k.replace(/[/()]/g, '\\$&') + '$', 'i')) === 'Ya').map(([, t]) => `<span class="bo-b warn">${t}</span>`).join('') : '';
      const kpi = [['Saldo', bm.saldo || cariDet(/^balance$/i)], ['Total deposit', cariDet(/^total deposit$/i)], ['Total withdraw', cariDet(/^total withdrawal$/i)], ['Komisi referral', bm.ref || cariDet(/^ref comm$/i)]];
      const wdG = cariDet(/^game wallet withdraw status$/i);
      const tb = (a, ok) => `<button type="button" class="dk-btn2" data-aksi="${a}" ${ok ? '' : 'disabled title="Akun BO ini nggak punya izinnya"'}>${AKSI[a].t}</button>`;
      const nRek = Array.isArray(bRek) ? bRek.length : '';
      e.innerHTML = `
        <section class="bo-top ${sus || off ? 'kena' : ''}">
          <div class="bo-av" aria-hidden="true">${escD((bm.user[0] || '?').toUpperCase())}</div>
          <div class="bo-nm"><h2>${escD(bm.user)}</h2><p>${escD(bm.nama || '-')}${cariDet(/^upline agent$/i) ? ' · agent ' + escD(cariDet(/^upline agent$/i)) : ''}</p>
            <div class="bo-bs"><span class="bo-b ${off ? 'bad' : 'ok'}">Status ${escD(bm.status || '-')}</span><span class="bo-b ${sus ? 'bad' : 'ok'}">Suspend ${escD(bm.suspend || '-')}</span>
              ${lv ? `<span class="bo-b lv">${escD(lv)}</span>` : ''}${bm.remark ? `<span class="bo-b bad">${escD(bm.remark)}</span>` : ''}${flag}</div></div>
          <div class="bo-ak"><button type="button" class="dk-btn" data-b="trx">Lihat transaksi</button><a href="${escD(WDQ.bo.url(bm))}" target="_blank" rel="noopener">Buka di BO</a></div>
        </section>
        ${sus || off ? `<p class="bo-ban">Akun ini ${sus ? 'di-suspend' : ''}${sus && off ? ' dan ' : ''}${off ? 'statusnya Off' : ''}.${log1 ? ` Terakhir: ${escD(log1[0])} oleh ${escD(log1[2])}, ${escD(log1[1])}${log1[3] ? ', alasan "' + escD(log1[3]) + '"' : ''}.` : ''}</p>` : ''}
        <div class="bo-kpi">${kpi.map(([k, v]) => `<div><span>${k}</span><b>${v ? escD(rpF(v)) : bDet === null ? '…' : '-'}</b></div>`).join('')}
          <div><span>Status WD game</span><b class="${/off|inactive|disable/i.test(wdG) ? 'bad' : wdG ? 'ok' : ''}">${escD(wdG || (bDet === null ? '…' : '-'))}</b></div></div>
        <div class="bo-a">${tb('sandi', bm.bisa.sandi)}${tb('pin', bm.bisa.sandi)}${kunci(bm) ? tb('buka', bm.bisa.edit) : tb('kunci', bm.bisa.edit)}${tb('nama', bm.bisa.nama)}</div>
        ${bHasil ? `<div class="bo-hasil"><div><b>Password ${escD(bHasil.user)} sudah direset</b><span>${bHasil.cp ? 'ID-nya udah ke-copy, tinggal paste.' : 'Gagal copy otomatis, klik Copy.'}</span></div><pre>${escD(bHasil.t)}</pre><div class="dk-row"><button type="button" class="dk-btn" data-b="tx">Taruh di kotak balas</button><button type="button" class="dk-btn2" data-b="cp">Copy</button><button type="button" class="dk-btn2" data-b="tutupH">Tutup</button></div></div>` : ''}
        ${bTanya ? `<form class="bo-y"><h4>${AKSI[bTanya].t} <b>${escD(bm.user)}</b>?</h4>${AKSI[bTanya].f()}<div class="dk-row"><button class="dk-btn">${AKSI[bTanya].t}</button><button type="button" class="dk-btn2" data-b="batal">Batal</button></div></form>` : ''}
        <nav class="bo-tabs" role="tablist">${[['detail', 'Detail'], ['rek', 'Rekening' + (nRek !== '' ? ' (' + nRek + ')' : '')], ['log', 'Riwayat status' + (bDet && bDet.log ? ' (' + bDet.log.length + ')' : '')], ['note', 'Catatan'], ['riw', 'Aksi di sini']]
          .map(([k, t]) => `<button type="button" role="tab" data-tab="${k}" aria-selected="${bTab === k}">${t}</button>`).join('')}</nav>
        <div class="bo-pane">${pane()}</div>`;
    }
    function pane() {
      if (bTab === 'rek') {
        if (bRek === null) return '<p class="dk-kosong">Memuat rekening…</p>';
        if (typeof bRek === 'string') return `<p class="dk-err">${escD(bRek)}</p>`;
        if (!bRek.length) return '<p class="dk-kosong">Belum ada rekening.</p>';
        return `<div class="bo-rk">${bRek.map((r) => `<div class="${/inactive|off|suspend|block/i.test(r.status) ? 'mati' : ''}"><span class="bo-j">${escD(r.jenis)}</span><b>${escD(r.bank)}</b><code>${escD(r.no)}</code><span>${escD(r.nama)}</span>
          <span class="bo-b ${/inactive|off|suspend|block/i.test(r.status) ? 'bad' : 'ok'}">${escD(r.status || '-')}</span><button type="button" class="dk-btn2" data-no="${escD(r.no)}">Copy nomor</button></div>`).join('')}</div>`;
      }
      if (bDet === null) return '<p class="dk-kosong">Memuat detail…</p>';
      if (typeof bDet === 'string') return `<p class="dk-err">${escD(bDet)}</p>` + (bTab === 'detail' ? daftar() : '');
      if (bTab === 'log') return bDet.log.length ? `<table class="bo-tb"><thead><tr><th>Aksi</th><th>Waktu</th><th>Oleh</th><th>Alasan</th></tr></thead><tbody>${bDet.log.map((r) => `<tr>${r.map((x, i) => `<td class="${i === 0 ? stTrx(x) || (/suspend|off|lock/i.test(x) ? 'bad' : /unsuspend|on|unlock/i.test(x) ? 'ok' : '') : ''}">${escD(x)}</td>`).join('')}</tr>`).join('')}</tbody></table>` : '<p class="dk-kosong">Belum pernah diubah.</p>';
      if (bTab === 'note') return bDet.notes ? `<pre class="bo-note">${escD(bDet.notes)}</pre>` : '<p class="dk-kosong">Nggak ada catatan.</p>';
      if (bTab === 'riw') { const L = GM_getValue('boLog', []); return L.length ? `<ul class="bo-riw">${L.map(([t, x, n]) => `<li><span>${new Date(t).toLocaleString('id-ID', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</span>${escD(x)}${n ? ' <i>oleh ' + escD(n) + '</i>' : ''}</li>`).join('')}</ul>` : '<p class="dk-kosong">Belum ada aksi dari komputer ini.</p>'; }
      return bDet.sek.filter((s) => !/^status$/i.test(s.h)).map((s) => `<section class="bo-sek"><h4>${escD(ID_S[s.h] || s.h)}</h4><dl>${s.kv.filter(([k]) => !/^(username|balance|ref comm|status|suspend)$/i.test(k.trim()))
        .map(([k, v]) => `<dt>${escD(lab(k))}</dt><dd class="${v === 'Ya' ? 'warn' : ''}">${escD(v)}</dd>`).join('')}</dl></section>`).join('') + daftar();
    }
    // kolom Account List yang nggak ada di detail
    function daftar() {
      const L = (bm.info || []).filter(([h]) => /bank|e-wallet|telegram|first deposit|last deposit|last login|referral|own ref|bank group|domain|ip register/i.test(h));
      return L.length ? `<section class="bo-sek"><h4>Dari Account List</h4><dl>${L.map(([k, v]) => `<dt>${escD(k)}</dt><dd>${escD(v)}</dd>`).join('')}</dl></section>` : '';
    }
    const muat = (ke, m) => {
      WDQ.bo.rekening(m).then((r) => r, (e) => e.message).then((r) => { if (ke === bKe) { bRek = r; if (!bTanya) bGambar(); } });
      WDQ.bo.detail(m).then((r) => r, (e) => 'Detail nggak kebaca: ' + e.message).then((r) => { if (ke === bKe) { bDet = r; if (!bTanya) bGambar(); } });
    };
    let bCariNow = '';
    async function bCari(user) {
      user = String(user || '').trim();
      if (!user) { bSt('Isi username atau nomor dulu.', 'bad'); bq('[name=u]').focus(); return; }
      if (bSibuk) { bSt('Tunggu, aksi sebelumnya masih jalan.', 'bad'); return; }
      if (bCariNow === user) return;                 // 2.4.4: Cari / Enter diklik berkali-kali -> cukup satu pencarian
      const ke = ++bKe;
      bCariNow = user;
      bm = null; bRek = null; bDet = null; bTanya = ''; bTab = 'detail'; bHasil = null; bq('[name=u]').value = user;
      const cari = user, angka = /^\+?[\d\s.\-]+$/.test(user) && user.replace(/\D/g, '').length >= 5, t0 = Date.now();
      let tahap = 'Mencari ' + cari;
      const tunggu = () => { const n = Math.round((Date.now() - t0) / 1000); if (ke === bKe) bSt(tahap + '…' + (n >= 2 ? ' nunggu BO jawab, ' + n + ' dtk' : '')); };
      bq('.bo-isi').innerHTML = '<div class="bo-kosong"><p>Mencari…</p></div>'; tunggu();
      const jam = setInterval(tunggu, 1000);
      try {
        let lewat = '', siap = null;
        if (/^\+?[\d\s.\-]+$/.test(user) && user.replace(/\D/g, '').length >= 5) {      // angka semua = nomor; ada hurufnya = username
          const P = await WDQ.bo.pemilik(user, () => ke === bKe, () => { tahap = 'Cek No. rekening'; tunggu(); });
          if (ke !== bKe) return;
          if (P.length > 1) {
            bSt(P.length + ' member pakai nomor ini, pilih satu.');
            bq('.bo-isi').innerHTML = `<div class="bo-kosong"><h3>Pilih member</h3><div class="bo-p">${P.slice(0, 30).map((x) => `<button type="button" class="dk-btn2" data-pilih="${escD(x.user)}"><b>${escD(x.user)}</b> ${escD(x.nama)}</button>`).join('')}</div></div>`;
            return;
          }
          if (P.length) { lewat = 'Ketemu dari nomor ' + user + '.'; user = P[0].user; siap = P[0].m; }
        }
        let m;
        if (!siap) { if (angka && !lewat) tahap = 'No. rekening nggak ada, lagi cek username'; m = await WDQ.bo.cari(user); } else m = siap;
        if (ke !== bKe) return;
        bm = m; bSt(lewat, 'ok'); bGambar(); muat(ke, m);
      } catch (e) {
        if (ke !== bKe) return;
        // 2.4.4: "nggak ada" cuma kalau BO beneran jawab kosong. BO nggak respon = ditulis nggak respon, bukan nggak ada.
        bSt(e.kosong ? 'Nggak ada di BO.' : e.message, 'bad');
        bq('.bo-isi').innerHTML = e.kosong
          ? `<div class="bo-kosong"><h3>Nggak ada di BO</h3><p><b>${escD(cari)}</b> sudah dicek${angka ? ' sebagai No. rekening dan username' : ''}. BO jawab: datanya kosong.</p></div>`
          : `<div class="bo-kosong"><h3>Belum dapat jawaban dari BO</h3><p>${escD(e.message)}</p><p class="dk-ket">Ini belum berarti <b>${escD(cari)}</b> nggak ada.</p><button type="button" class="dk-btn" data-saran data-u="${escD(cari)}">Coba lagi</button></div>`;
      }
      finally { window.clearInterval(jam); if (ke === bKe) bCariNow = ''; }
    }
    async function bAksi(a, v) {
      if (!bm || bSibuk) return;
      const m = bm;
      v = String(v || '').trim();
      if (a !== 'pin' && !v) return;
      bSibuk = true; BX.classList.add('sibuk'); bSt(AKSI[a].t + ' ' + m.user + '…');
      try {
        let x = null;
        if (a === 'sandi') {
          await WDQ.bo.sandi(m, v);
          if (!GM_getValue('boSandi', '')) GM_setValue('boSandi', v);
          const t = m.user;
          bHasil = { user: m.user, t, cp: await salin(t) };
        }
        if (a === 'pin') await WDQ.bo.pin(m);
        if (a === 'kunci' || a === 'buka') { GM_setValue('boAlasan', v); x = await WDQ.bo.ubah(m, { kunci: a === 'kunci', alasan: v }); }
        if (a === 'nama') x = await WDQ.bo.ubah(m, { nama: v.toUpperCase() });
        if (x && x.m) { bm = x.m; bDet = null; muat(bKe, bm); }
        bTanya = '';
        bSt(x && x.sama ? m.user + ' memang sudah begitu, nggak ada yang diubah.' : AKSI[a].t + ' ' + m.user + ' berhasil.', 'ok');
        if (!(x && x.sama)) bLog(AKSI[a].t + ' ' + m.user + (a === 'nama' ? ' dari ' + m.nama + ' jadi ' + v.toUpperCase() : ''));
      } catch (e) { bSt(e.message, 'bad'); bLog(AKSI[a].t + ' ' + m.user + ' GAGAL: ' + e.message); }
      bSibuk = false; BX.classList.remove('sibuk'); bGambar();
    }
    async function saran(B, q) {
      const b = B.querySelector('[data-saran]'), u = await userChat();
      b.hidden = !u; if (u) { b.dataset.u = u; b.innerHTML = 'Pakai username chat: <b>' + escD(u) + '</b>'; }
      q.focus(); q.select();
    }
    MG.bukaBo = () => { BX.hidden = false; if (!bm) bGambar(); saran(BX, bq('[name=u]')); };
    BX.addEventListener('click', (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      if ('tutup' in b.dataset) { BX.hidden = true; return; }
      if (bSibuk) return;
      if ('saran' in b.dataset) { bCari(b.dataset.u); return; }
      if (b.dataset.pilih) { bCari(b.dataset.pilih); return; }
      if (b.dataset.b === 'trx' && bm) { MG.bukaTrx({ by: 'user_name', q: bm.user, cari: true }); return; }
      if (b.dataset.b === 'batal') { bTanya = ''; bGambar(); }
      if (b.dataset.tab) { bTab = b.dataset.tab; bq('.bo-pane').innerHTML = pane(); BW.querySelectorAll('[data-tab]').forEach((x) => x.setAttribute('aria-selected', x === b)); }
      if (b.dataset.b === 'cp' && bHasil) salin(bHasil.t).then((ok) => { b.textContent = ok ? 'Ke-copy' : 'Gagal'; });
      if (b.dataset.b === 'tx' && bHasil && !keBalas(bHasil.t)) b.textContent = 'Buka chat yang aktif dulu';
      if (b.dataset.b === 'tutupH') { bHasil = null; bGambar(); }
      if (b.dataset.aksi === 'sandi' && GM_getValue('boSandi', '')) { bTanya = ''; bAksi('sandi', GM_getValue('boSandi', '')); return; }
      if (b.dataset.aksi) { bHasil = null; bTanya = b.dataset.aksi; bSt(''); bGambar(); const i = bq('.bo-y input'); if (i) i.focus(); else bq('.bo-y .dk-btn').focus(); }
      if (b.dataset.no) navigator.clipboard.writeText(b.dataset.no).then(() => { b.textContent = 'Ke-copy'; }, () => { b.textContent = 'Gagal'; });
    });
    BX.addEventListener('submit', (e) => {
      e.preventDefault();
      const f = e.target;
      if (f.matches('.bo-cari')) bCari(f.elements.u.value);
      if (f.matches('.bo-y')) bAksi(bTanya, f.elements.v && f.elements.v.value);
    });

    // =================== TRANSAKSI ===================
    const TX = kotak('dk-box-trx', 'Transaksi'), TW = TX.firstChild;
    TW.innerHTML = `<header class="bo-hd"><b class="bo-judul">Transaksi</b><form class="tx-cari"><select name="by" aria-label="Cari berdasarkan"><option value="user_name">Username</option><option value="transaction_id">ID transaksi</option><option value="acc_num">Nomor rekening</option><option value="Search">Semua member</option></select>
        <input name="q" placeholder="Username, ID transaksi, atau nomor" aria-label="Yang dicari" autocomplete="off" spellcheck="false"><button class="dk-btn">Cari</button></form>
        <button type="button" class="bo-saran" data-saran hidden></button><span class="bo-st" role="status"></span><button type="button" class="dk-x" data-tutup aria-label="Tutup">✕</button></header>
      <div class="tx-f">
        <div class="tx-seg" role="group" aria-label="Tanggal">${[['0', 'Hari ini'], ['1', 'Kemarin'], ['7', '7 hari'], ['30', '30 hari']].map(([k, t]) => `<button type="button" data-hr="${k}">${t}</button>`).join('')}</div>
        <label>Dari <input type="date" name="a"></label><label>sampai <input type="date" name="z"></label>
        <div class="tx-seg" role="group" aria-label="Jenis">${[['', 'Semua'], ['2', 'Deposit'], ['1', 'Withdraw']].map(([k, t]) => `<button type="button" data-jn="${k}">${t}</button>`).join('')}</div>
        <select name="st" aria-label="Status"><option value="all">Semua status</option><option value="1">In progress</option><option value="2">Confirm</option><option value="3">Reject</option><option value="4">Cancelled</option></select>
        <select name="mt" aria-label="Metode"><option value="">Semua metode</option></select>
      </div>
      <div class="bo-isi tx-isi"></div>`;
    const tq = (s) => TW.querySelector(s), tSt = (t, c) => { const e = tq('.bo-st'); e.textContent = t || ''; e.className = 'bo-st ' + (c || ''); };
    let tL = null, tKe = 0, tJn = '', tMax = 200, tSaring = '';
    const tHr = (n) => { tq('[name=a]').value = hari(n === '1' ? -1 : -Math.max(0, +n - 1)); tq('[name=z]').value = hari(n === '1' ? -1 : 0); tTanda(); };
    const tTanda = () => {
      const a = tq('[name=a]').value, z = tq('[name=z]').value;
      TW.querySelectorAll('[data-hr]').forEach((b) => { const n = b.dataset.hr; b.setAttribute('aria-pressed', a === hari(n === '1' ? -1 : -Math.max(0, +n - 1)) && z === hari(n === '1' ? -1 : 0)); });
      TW.querySelectorAll('[data-jn]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.jn === tJn));
    };
    tHr('0');
    const tPh = () => { const by = tq('[name=by]').value, i = tq('[name=q]'); i.disabled = by === 'Search'; i.placeholder = { user_name: 'Username member', transaction_id: 'ID transaksi', acc_num: 'Nomor rekening / HP', Search: 'Semua member (maks 1 hari)' }[by]; };
    tq('[name=by]').addEventListener('change', () => { tPh(); if (!tq('[name=q]').disabled) tq('[name=q]').focus(); });
    function tGambar() {
      const e = tq('.tx-isi');
      if (tL === null) { e.innerHTML = '<div class="bo-kosong"><h3>Cari transaksi</h3><p>Pilih cari pakai apa, ketik, terus Enter. Tanggal, jenis, status, dan metode bisa diatur di atas.</p></div>'; return; }
      if (typeof tL === 'string') { e.innerHTML = `<div class="bo-kosong"><p class="dk-err">${escD(tL)}</p></div>`; return; }
      const s = tSaring.toLowerCase(), L = s ? tL.filter((r) => Object.values(r).join(' ').toLowerCase().includes(s)) : tL;
      const dep = L.reduce((a, r) => a + angka(r.kredit), 0), wd = L.reduce((a, r) => a + angka(r.debit), 0);
      const n = (re) => L.filter((r) => re.test(r.status)).length;
      e.innerHTML = `<div class="tx-sum"><div><span>Transaksi</span><b>${L.length}</b></div><div><span>Deposit</span><b class="ok">${rpF(dep)}</b></div><div><span>Withdraw</span><b class="bad">${rpF(wd)}</b></div>
          <div><span>In progress</span><b class="warn">${n(/progess|progress|pending|process/i)}</b></div><div><span>Reject / cancel</span><b class="bad">${n(/reject|cancel/i)}</b></div>
          <label class="tx-sr"><input name="sr" placeholder="Saring hasil" value="${escD(tSaring)}" aria-label="Saring hasil"></label></div>
        ${L.length ? `<div class="tx-tb"><table class="bo-tb"><thead><tr><th>Waktu</th><th>Username</th><th>ID</th><th>Metode</th><th>Rekening</th><th>Status</th><th class="n">Deposit</th><th class="n">Withdraw</th><th>Diproses</th><th>Catatan</th></tr></thead><tbody>
          ${L.slice(0, tMax).map((r) => `<tr><td class="w">${escD(r.tgl)}</td><td><button type="button" class="tx-u" data-user="${escD(r.user)}" title="Buka member di BO">${escD(r.user)}</button></td>
            <td><button type="button" class="tx-id" data-no="${escD(r.trx)}" title="Copy ID">${escD(r.trx)}</button></td><td>${escD(r.via)}</td><td>${escD(r.bank)}</td><td><span class="bo-b ${stTrx(r.status)}">${escD(r.status)}</span></td>
            <td class="n ok">${angka(r.kredit) ? rpF(r.kredit) : ''}</td><td class="n bad">${angka(r.debit) ? rpF(r.debit) : ''}</td><td>${escD(r.oleh)}${r.waktu ? `<small>${escD(r.waktu)}</small>` : ''}</td><td class="nt">${escD(r.note)}</td></tr>`).join('')}
          </tbody></table></div>${L.length > tMax ? `<button type="button" class="dk-btn2 dk-full" data-lagi>Tampilkan ${Math.min(200, L.length - tMax)} lagi (dari ${L.length})</button>` : ''}` : '<div class="bo-kosong"><p>Nggak ada transaksi yang cocok.</p></div>'}`;
      const sr = tq('[name=sr]');
      sr.addEventListener('input', () => { tSaring = sr.value; tMax = 200; const p = sr.selectionStart; tGambar(); const x = tq('[name=sr]'); x.focus(); x.setSelectionRange(p, p); });
    }
    async function tCari() {
      const by = tq('[name=by]').value, q = tq('[name=q]').value.trim(), a = tq('[name=a]').value, z = tq('[name=z]').value;
      if (by !== 'Search' && !q) { tSt('Isi yang mau dicari dulu.', 'bad'); tq('[name=q]').focus(); return; }
      if (!a || !z || a > z) { tSt('Tanggalnya belum bener.', 'bad'); return; }
      if (by === 'Search' && a !== z) { tSt('Semua member cuma bisa 1 hari (datanya berat). Pilih Hari ini atau Kemarin.', 'bad'); return; }
      const ke = ++tKe;
      tL = null; tMax = 200; tSaring = ''; tq('.tx-isi').innerHTML = '<div class="bo-kosong"><p>Mencari…</p></div>'; tSt('Mencari…');
      const t0 = Date.now();
      try {
        const L = await WDQ.bo.trx({ by, q: by === 'acc_num' ? q.replace(/\D/g, '') : q, dari: a, sampai: z, jenis: tJn, status: tq('[name=st]').value, metode: tq('[name=mt]').value ? [tq('[name=mt]').value] : [] });
        if (ke !== tKe) return;
        tL = L; tSt(L.length + ' transaksi · ' + ((Date.now() - t0) / 1000).toFixed(1) + ' dtk', 'ok');
      } catch (e) { if (ke !== tKe) return; tL = e.message; tSt(''); }
      tGambar();
    }
    MG.bukaTrx = (o) => {
      TX.hidden = false; BX.hidden = true;
      if (o) { tq('[name=by]').value = o.by; tq('[name=q]').value = o.q; tPh(); }
      if (tL === null) tGambar();
      WDQ.bo.opsiTrx().then((x) => {
        const s = tq('[name=mt]');
        if (s.options.length > 1) return;
        s.insertAdjacentHTML('beforeend', x.metode.map(([v, t]) => `<option value="${escD(v)}">${escD(t)}</option>`).join(''));
      }, () => {});
      if (o && o.cari) { tCari(); return; }
      saran(TX, tq('[name=q]'));
    };
    TX.addEventListener('click', (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      if ('tutup' in b.dataset) { TX.hidden = true; return; }
      if ('saran' in b.dataset) { tq('[name=by]').value = 'user_name'; tq('[name=q]').value = b.dataset.u; tPh(); tCari(); return; }
      if (b.dataset.hr != null) { tHr(b.dataset.hr); if (tL !== null) tCari(); }
      if (b.dataset.jn != null) { tJn = b.dataset.jn; tTanda(); if (tL !== null) tCari(); }
      if ('lagi' in b.dataset) { tMax += 200; tGambar(); }
      if (b.dataset.user) { TX.hidden = true; MG.bukaBo(); bCari(b.dataset.user); }
      if (b.dataset.no) { navigator.clipboard.writeText(b.dataset.no).then(() => { tSt('ID ' + b.dataset.no + ' ke-copy.', 'ok'); }, () => {}); }
    });
    TX.addEventListener('submit', (e) => { e.preventDefault(); if (e.target.matches('.tx-cari')) tCari(); });
    TW.querySelectorAll('[name=a],[name=z]').forEach((i) => i.addEventListener('change', () => { tTanda(); if (tL !== null) tCari(); }));
    TW.querySelectorAll('[name=st],[name=mt]').forEach((i) => i.addEventListener('change', () => { if (tL !== null) tCari(); }));
    tPh();

    // tombol di menu atas
    const navB = (id, t, svg, f) => {
      const n = document.createElement('div');
      n.id = id; n.style.cssText = 'display:contents';
      n.innerHTML = `<button type="button" class="ni" title="${t}"><svg viewBox="0 0 24 24" aria-hidden="true">${svg}</svg><span class="lbl">${t}</span></button>`;
      n.firstChild.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); f(); });
      if ($('tabs')) $('tabs').appendChild(n);
      onStop(() => n.remove());
    };
    navB('dk-bo-nav', 'BO', '<path d="M3 9.5 12 4l9 5.5M5 10v8M10 10v8M14 10v8M19 10v8M3 20h18"/>', () => MG.bukaBo());
    navB('dk-trx-nav', 'Transaksi', '<path d="M4 7h13l-3-3M20 17H7l3 3"/>', () => MG.bukaTrx());

    // ---------- halaman Setting: isi yang bukan bagian Auto Reply / Sapaan ----------
    const P = $('csw-ar-panel');
    if (P) {
      const q = (s) => P.querySelector(s);
      const bagian = (k) => {
        P.querySelectorAll('[data-nav]').forEach((b) => b.setAttribute('aria-current', b.dataset.nav === k ? 'true' : 'false'));
        P.querySelectorAll('[data-sec]').forEach((s) => { s.hidden = s.dataset.sec !== k; });
        q('#ar-body').scrollTop = 0;
      };
      MG.setting = (k) => { AR.panel(true); bagian(k || 'sapa'); isi(); };
      P.addEventListener('click', (e) => {
        const n = e.target.closest('[data-nav]');
        if (n) bagian(n.dataset.nav);
        if (e.target === P) AR.panel(false);
        const h = e.target.closest('[data-hash]');
        if (h) {                                      // edit isi sapaan = di menu Hashtag panel
          AR.panel(false);
          document.querySelector('#tabs [data-v="canned"]').click();
          const c = $('cnQ');
          if (c) { c.value = '#' + SAPA.getTag(h.dataset.hash); c.dispatchEvent(new PW.Event('input')); }
        }
      });
      on(window, 'keydown', (e) => { if (e.key === 'Escape' && P.style.display !== 'none') { e.stopPropagation(); AR.panel(false); } }, true);
      bagian('sapa');

      // daftar chat & tampilan, nama CS
      P.querySelectorAll('[data-c]').forEach((el) => el.addEventListener('change', () => {
        const k = el.dataset.c, I = MG.inbox;
        if (k === 'skin') { GM_setValue('skin', el.checked); skinApply(); return; }
        if (!I) return;
        if (el.type === 'checkbox') I.set(k, el.checked);
        else if (k === 'urut') I.set(k, el.value);
        else if (k === 'redMin') { const v = Math.round(+el.value); if (v >= 1 && v <= 120) I.set(k, v); } else { I.set(k, el.value.replace(/\s+/g, ' ').trim().slice(0, 30)); I.nameLog(); }
        isi();
      }));
      q('#dk-sp-off').addEventListener('change', (e) => { GM_setValue('sapaOff', e.target.checked); isi(); });
      q('[data-setor]').addEventListener('click', () => { if (MG.inbox) MG.inbox.upload(true); });

      // koneksi BO
      const ket = q('#dk-bo-st');
      const kata = (t, cls) => { ket.textContent = t; ket.className = cls || ''; };
      q('#dk-bo-url').addEventListener('change', (e) => {
        const v = e.target.value.trim();
        if (!v) { GM_setValue('wdPanelUrl', ''); WDQ.reset(); isi(); return; }
        try { GM_setValue('wdPanelUrl', new URL(/^https?:\/\//i.test(v) ? v : 'https://' + v).origin); WDQ.reset(); kata('Alamat disimpan.'); } catch (x) { kata('Alamatnya nggak valid. Contoh: https://namapanel.com', 'bad'); }
        isi();
      });
      P.querySelectorAll('[name="dk-bo-mode"]').forEach((r) => r.addEventListener('change', () => { WDQ.setMode(r.value); kata(''); isi(); }));
      q('#dk-ck-save').addEventListener('click', () => {
        const i = q('#dk-ck'), er = WDQ.setCookie(i.value);
        i.value = '';
        kata(er || 'Cookies disimpan di browser ini. Klik Tes koneksi.', er ? 'bad' : '');
        isi();
      });
      q('#dk-ck-del').addEventListener('click', () => { WDQ.setCookie(null); kata('Cookies dihapus.'); isi(); });
      q('#dk-bo-tes').addEventListener('click', async () => {
        kata('Mengetes…');
        const t0 = Date.now();
        try { await WDQ.tes(); kata('Tersambung. BO kebaca (' + ((Date.now() - t0) / 1000).toFixed(1) + ' dtk).', 'ok'); } catch (e) { kata(e.message, 'bad'); }
        gambarCepat();
      });
      const gambarCepat = () => { q('#dk-bo-cepat pre').textContent = WDQ.cepat(); };
      q('#dk-bo-cepat').addEventListener('toggle', gambarCepat);

      // password default reset member
      const sd = q('#dk-sandi'), sdK = (t, c) => { const e = q('#dk-sandi-st'); e.textContent = t; e.className = c || ''; };
      q('#dk-sandi-save').addEventListener('click', () => {
        const v = sd.value.trim();
        if (v.length < 6) { sdK('Minimal 6 karakter.', 'bad'); sd.focus(); return; }
        GM_setValue('boSandi', v); sdK('Tersimpan.', 'ok');
      });
      q('#dk-sandi-lihat').addEventListener('click', (e) => { const l = sd.type === 'password'; sd.type = l ? 'text' : 'password'; e.target.textContent = l ? 'Sembunyikan' : 'Lihat'; });
      q('#dk-sandi-del').addEventListener('click', () => { GM_setValue('boSandi', ''); sd.value = ''; sdK('Dihapus.'); });
      sd.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); q('#dk-sandi-save').click(); } });
      sd.value = GM_getValue('boSandi', '');

      function isi() {
        if (P.style.display === 'none') return;
        const I = MG.inbox;
        P.querySelectorAll('[data-c]').forEach((el) => {
          if (document.activeElement === el && el.type !== 'checkbox') return;
          const v = el.dataset.c === 'skin' ? skinOn() : I ? I.cfg[el.dataset.c] : '';
          if (el.type === 'checkbox') el.checked = !!v; else el.value = v == null ? '' : v;
        });
        if (I) q('#dk-setor').textContent = I.info();
        const u = q('#dk-bo-url');
        if (document.activeElement !== u) u.value = GM_getValue('wdPanelUrl', '');
        P.querySelectorAll('[name="dk-bo-mode"]').forEach((r) => { r.checked = r.value === WDQ.mode(); });
        q('#dk-ck-box').hidden = WDQ.mode() !== 'cookie';
        q('#dk-ck-st').textContent = WDQ.cookieInfo();
        for (const k of SAPA.slots) {
          const t = SAPA.isi(k), e = q(`[data-prev="${k}"]`), s = t || 'Hashtag ini belum ada di menu Hashtag. Yang dikirim teks cadangan: ' + (SAPA.getTeks(k) || '(kosong)');
          if (e.textContent !== s) e.textContent = s;
          e.classList.toggle('bad', !t);
          e.closest('.dk-slot').classList.toggle('kini', SAPA.slotNow() === k);
        }
        const off = !MG.S.me.accepting, tetap = GM_getValue('sapaOff', false), st = q('#dk-sp-st');
        q('#dk-sp-off').checked = tetap;
        const s = SAPA.getMode() === 'off' ? 'Sapaan dimatikan di komputer ini.'
          : off && !tetap ? 'Sapaan lagi berhenti karena Terima chat OFF. Nyalakan Terima chat di menu atas, atau centang pilihan di bawah.'
            : 'Sapaan aktif. Sekarang pakai #' + SAPA.getTag(SAPA.slotNow()) + '.';
        if (st.textContent !== s) st.textContent = s;
        st.className = /^Sapaan aktif/.test(s) ? 'ok' : 'bad';
        const ex = q('#ar-exp details');
        if (ex && !ex.open) ex.open = true;
        const dl = q('#dk-tags'), tags = MG.canned().flatMap((x) => x.tags).map((t) => String(t).replace(/^#/, ''));
        if (dl.childElementCount !== tags.length) dl.innerHTML = tags.map((t) => `<option value="${escD(t)}">`).join('');
      }
      setInterval(isi, 1000);
    }

    function tick() {
      const a = !!(MG.S.me && MG.S.me.accepting);
      if (acc.dataset.on !== String(a)) { acc.dataset.on = String(a); acc.textContent = a ? 'Terima chat: ON' : 'Terima chat: OFF'; acc.setAttribute('aria-pressed', String(a)); }
      gambarBo();
      rkGanti();
    }
    MG.dock = buka;
    MG.dockTerlihat = () => info.offsetParent !== null;
    setInterval(tick, 400);
    pilih(tab); tick();
    onStop(() => { [tabs, bo, rk, rs, acc].forEach((e) => e.remove()); delete info.dataset.tab; });
  }

  // #####################################################################
  // BAGIAN B: CS INBOX HELPER (LiveChat & Text)
  // Butuh <body>, jadi dijalankan sesudah halaman siap.
  // #####################################################################
  function initInbox() {
    if (stopped || window.__csInboxHelper) return;
    window.__csInboxHelper = true;
    onStop(() => { window.__csInboxHelper = false; });

    // 1.7.2: bagian ini disamakan dengan "Inbox Helper (LiveChat & Text)" 1.4.10 (pemilik):
    // baca memori aplikasi (LiveChat Redux / Text react-query) buat status dibalas & jam pesan persis, cuma chat di "My chats",
    // timer ga loncat (ageWin), kedip lebih ringan, Alt+↑/↓ pakai hasil pindai terakhir, menu setelan rapi.

    // ===================== PENGATURAN =====================
    const AUTO_JEDA = 800;     // auto-tutup: tunggu sebentar sesudah chat jadi Archived (ms)
    const AUTO_BUKA = true;    // 1.7.3: chat Archived yang LAGI DIBUKA juga ikut di-clear (false = dibiarin)
    const AUTO_JEDA_BUKA = 3000; // 1.7.3: jeda buat chat yang lagi dibuka (ms), biar sempat kebaca
    const SIMPAN_JAM = 24;     // catatan jam masuk per chat disimpan 24 jam
    const SAPA_DOM_MAX = 120;  // 1.4.0: "Transferred - by" di daftar disapa kalau umurnya <= ini (detik)
    const DEBUG = false;

    const KEY = 'csInboxHelper.v1';
    const KEY_AUTO = 'csInboxHelper.auto';
    const KEY_SET = 'csInboxHelper.set';      // 1.1.0 setelan
    const ARCH_RE = /^\s*archived\s*[-–—]/i;          // "Archived - 3 min inactivity"
    // chat selesai: teks "Archived - ..." ATAU (LiveChat) status chat di memori aplikasi = 2 (ditutup)
    const isDone = (it) => it.archived && (ARCH_RE.test(it.text) || it.closed);
    const TRF_RE = /^\s*transferred\s*[-–—]/i;        // "Transferred - by Lily to CS ..."
    const AGE_RE = /^(\d+)\s*(s|m|h|d)$/i;                      // label jam di daftar: 6s / 2m / 1h
    const UNIT = { s: 1, m: 60, h: 3600, d: 86400 };
    const X_PATHS = ['m6 6 12 12m0-12L6 18', 'M18 6L6 18M6 6L18 18', 'M6 18L18 6M6 6L18 18',
      'M18 6L6 18M6 6l12 12', 'M6 18L18 6M6 6l12 12'];
    // memori React cuma kebaca dari dokumen halaman asli (script ini pakai @grant)
    const PD = PW.document || document;

    const log = (...a) => { if (DEBUG) console.log('[CS Inbox]', ...a); };
    const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
    const txt = (el) => ((el && el.textContent) || '').replace(/\s+/g, ' ').trim();

    // ---------- bantuan ----------
    function ageNode(root, skip) {        // elemen label jam "25s" / "2m" / "1h" di item daftar
      if (!root) return null;
      for (const e of root.querySelectorAll('span,div,p')) {
        if (e.children.length || (skip && e.closest(skip))) continue;
        if (AGE_RE.test(e.textContent.trim())) return e;
      }
      return null;
    }
    function ageOf(el) {                  // detik dari label jam (batas bawah: "1m" = 60)
      const m = el && AGE_RE.exec(el.textContent.trim());
      return m ? +m[1] * UNIT[m[2].toLowerCase()] : 0;
    }
    // "1m" = 60..119 dtk dan label bawaan diperbarui telat -> timer hanya disetel ulang kalau keluar dari rentang ini
    const SLACK = { s: 5, m: 60, h: 600, d: 3600 };
    function ageWin(el) {
      const m = el && AGE_RE.exec(el.textContent.trim());
      if (!m) return null;
      const u = m[2].toLowerCase(), lo = +m[1] * UNIT[u];
      return { lo, hi: lo + UNIT[u], slack: SLACK[u] };
    }
    function isX(btn) {
      const lab = [btn.getAttribute('aria-label'), btn.getAttribute('title'), btn.getAttribute('data-testid')].join(' ');
      if (/close|remove|dismiss|hapus|tutup/i.test(lab)) return true;
      return [...btn.querySelectorAll('path')].some((p) => X_PATHS.includes((p.getAttribute('d') || '').trim()));
    }
    function findX(root, skipLabel) {
      for (const b of root.querySelectorAll('button')) {
        if (skipLabel && b.getAttribute('aria-label') === skipLabel) continue;
        if (isX(b)) return b;
      }
      return null;
    }
    function dirFrom(root) {              // 1 = Oldest (lama di atas), -1 = Newest
      if (!root) return 0;
      for (const b of root.querySelectorAll('button')) {
        const t = txt(b);
        if (/^(oldest|terlama)$/i.test(t)) return 1;
        if (/^(newest|terbaru)$/i.test(t)) return -1;
      }
      return 0;
    }
    function fmt(sec) {
      sec = Math.max(0, Math.floor(sec));
      if (sec < 3600) return Math.floor(sec / 60) + ':' + String(sec % 60).padStart(2, '0');
      return Math.floor(sec / 3600) + 'j ' + String(Math.floor((sec % 3600) / 60)).padStart(2, '0') + 'm';
    }
    function setAttr(el, k, v) {
      if (v) { if (el.getAttribute(k) !== v) el.setAttribute(k, v); }
      else if (el.hasAttribute(k)) el.removeAttribute(k);
    }

    // ---------- LiveChat (my.livechatinc.com) ----------
    // data chat dari memori aplikasi LiveChat (Redux: entities.chats.threads[threadId] {status 0 aktif / 2 ditutup,
    // currentAgentId}, entities.chats.events.byIds[threadId] {authorType customer|agent, authorId, type, timestampInMs}).
    // HANYA dibaca. Tidak ketemu -> cara lama (ikon ↰ / teks Archived).
    const LCS = { store: null, miss: 0 };
    const LCI = new Map();                // tid -> {th, evs, r}
    function lcStore() {
      const ok = (s) => { try { return !!s.getState().entities.chats.threads; } catch (e) { return false; } };
      if (LCS.store && ok(LCS.store)) return LCS.store;
      LCS.store = null;
      if (Date.now() - LCS.miss < 5000) return null;
      const li = PD.querySelector('li[data-testid^="chat-item-"]');
      const fk = li && Object.keys(li).find((k) => k.startsWith('__reactFiber$'));
      for (let f = fk && li[fk], i = 0; f && i < 400; f = f.return, i++) {
        for (const o of [f.memoizedProps, f.memoizedProps && f.memoizedProps.value]) {
          const s = o && (o.store || o);
          if (s && typeof s.getState === 'function' && ok(s)) return (LCS.store = s);
        }
      }
      LCS.miss = Date.now();
      return null;
    }
    function lcInfo(tid) {
      const s = lcStore();
      if (!s) return null;
      let C;
      try { C = s.getState().entities.chats; } catch (e) { return null; }
      const th = C && C.threads && C.threads[tid];
      if (!th) return null;
      const evs = (C.events && C.events.byIds && C.events.byIds[tid]) || {};
      const hit = LCI.get(tid);                     // data memori tidak berubah (objek sama) -> hasil lama
      if (hit && hit.th === th && hit.evs === evs) return hit.r;
      let last = null;
      for (const e of Object.values(evs)) {
        // hanya pesan yang terlihat member (customer / agent); Internal note (supervisor) & event sistem / rating dilewati
        if (!e || e.isDeleted || (e.authorType !== 'customer' && e.authorType !== 'agent')) continue;
        if (!/^(message|file|attachment|rich_message)$/.test(e.type)) continue;   // 2.6.0: + attachment (gambar member)
        if (!last || (+e.timestampInMs || 0) > (+last.timestampInMs || 0)) last = e;
      }
      const r = { status: +th.status, cur: th.currentAgentId || '', last };
      if (LCI.size > 500) LCI.clear();
      LCI.set(tid, { th, evs, r });
      return r;
    }
    const LC = {
      items() {
        const out = [];
        const mine = document.querySelector('[data-testid="my-chats"]');
        for (const li of document.querySelectorAll('li[data-testid^="chat-item-"]')) {
          const id = li.getAttribute('data-testid').slice(10);
          const text = txt(li.querySelector('[data-testid="last-message-text"]'));
          const row = li.querySelector('.chat-item') || li;
          const ageEl = ageNode(li, '[data-testid="last-message-text"],[data-testid="visitor-name"]');
          const it = {
            id, wrap: li, el: row, clickEl: row,
            name: txt(li.querySelector('[data-testid="visitor-name"]')), text,
            archived: ARCH_RE.test(text), transfer: TRF_RE.test(text),
            replied: !!li.querySelector('[data-testid="replied"]'),
            // member mengetik -> teks terakhir diganti sneak-peek & ikon replied hilang
            typing: !!li.querySelector('[data-test="typing-indicator"],[data-testid="sneak-peek-text"]'),
            age: ageOf(ageEl), ageEl, nameEl: li.querySelector('[data-testid="visitor-name"]'),
            open: location.pathname.includes('/' + id),
            group: '',
            mine: !mine || mine.contains(li),
          };
          const inf = lcInfo(id);
          if (inf) {
            if (inf.status === 2) { it.archived = true; it.closed = true; }   // 2 = ditutup (This chat has been archived)
            if (inf.last) {
              // sudah dibalas = pesan terakhir dari agent yang memegang chat (pesan bot sebelum transfer TIDAK dihitung)
              it.replied = inf.last.authorType === 'agent' && (!inf.cur || inf.last.authorId === inf.cur);
              it.lastTs = +inf.last.timestampInMs || 0;
              it.fromStore = true;
            }
          }
          out.push(it);
        }
        return out;
      },
      orderBox: () => document.querySelector('[data-testid="my-chats"]'),
      canOrder: () => true,               // daftar LiveChat tidak virtual -> aman diurut ulang
      // bar di baris "My chats (n)"; tidak ada -> di samping judul "Chats"
      header() {
        const t = document.querySelector('[data-testid="my-chats-title"]');
        if (t) return t.closest('button') || t;
        const c = document.getElementById('chats-list-column');
        return c && c.querySelector('h4');
      },
      sortDir: () => dirFrom(document.getElementById('chats-list-column')),
      async close(it) {
        if (!isDone(it)) return false;
        const btn = it.wrap.querySelector('button[data-testid="list-close-chat-button"]') || findX(it.wrap);
        if (!btn) return false;
        btn.click();
        return true;
      },
    };

    // ---------- Text App (www.text.com/app) ----------
    const TX = {
      root: () => document.querySelector('[aria-label="Chat list"]'),
      items() {
        const root = this.root();
        if (!root) return [];
        const out = [];
        const my = this.myGroups(root);
        for (const a of root.querySelectorAll('a[href*="/inbox/chats/"]')) {
          const m = (a.getAttribute('href') || '').match(/\/inbox\/chats\/[^/]+\/([^/?#]+)\/([^/?#]+)/);
          if (!m) continue;
          const card = a.firstElementChild || a;
          const cls = String(card.className || '');
          const text = txt(card.querySelector('[class*="message-list-item-content__text"]'));
          const left = card.querySelector('[class*="message-list-item-content__left-node"]');
          const replied = !!left && [...left.querySelectorAll('path')]
            .some((p) => /^M9 14L5 10/i.test((p.getAttribute('d') || '').trim()));
          const wrap = a.closest('[data-index]') || a;
          const act = card.querySelector('button[aria-label]');
          const ageEl = ageNode(card.querySelector('[class*="message-list-item-header__right-node"]'));
          const it = {
            id: m[2], chatId: m[1], wrap, el: card, clickEl: a,
            name: act ? act.getAttribute('aria-label') : '', text,
            archived: /message-list-item--inactive/.test(cls) || ARCH_RE.test(text),
            transfer: TRF_RE.test(text), replied,
            typing: !!(left && left.querySelector('[class*="typing-indicator"]')),
            age: ageOf(ageEl), ageEl,
            nameEl: card.querySelector('[class*="message-list-item-header__text"] > *')
              || card.querySelector('[class*="message-list-item-header__text"]'),
            open: /message-list-item--active/.test(cls) || a.getAttribute('aria-current') === 'page'
              || location.pathname.includes('/' + m[2]),
            group: wrap.getAttribute('data-item-group-index') || '',
          };
          it.mine = !it.group || !my.known || my.set.has(it.group);
          const inf = txInfo(m[1], m[2]);
          if (inf) { it.replied = inf.replied; it.lastTs = inf.ts; it.fromStore = true; }
          out.push(it);
        }
        return out;
      },
      orderBox() { const r = this.root(); return r && r.querySelector('[data-testid="virtuoso-item-list"]'); },
      // nomor kelompok -> judul "My chats"? (diingat: daftar virtual, judul bisa tergulir keluar layar)
      groups: new Map(),
      myGroups(root) {
        for (const b of root.querySelectorAll('[class*="group-header__button"]')) {
          const w = b.closest('[data-index]');
          if (!w || w.hasAttribute('data-item-group-index') || !w.hasAttribute('data-item-index')) continue;
          this.groups.set(w.getAttribute('data-item-index'), /^\s*my chats\b/i.test(txt(b)));
        }
        const set = new Set([...this.groups].filter(([, v]) => v).map(([k]) => k));
        return { known: set.size > 0, set };
      },
      headerCount() {
        const r = this.root();
        const b = r && (r.querySelector('[class*="chat-list__group-label"]')
          || r.querySelector('[data-testid="virtuoso-top-item-list"] button'));
        const m = b && txt(b).match(/(\d+)\s*$/);
        return m ? +m[1] : null;
      },
      // Daftar Text = daftar virtual: hanya diurut ulang kalau ada di paling atas & semua chat aktif sudah tampil.
      canOrder(box, items) {
        const sc = this.root().querySelector('[data-testid="virtuoso-scroller"]');
        if (sc && sc.scrollTop > 60) return false;
        const ws = [...box.children].filter((w) => w.hasAttribute('data-item-index'));
        if (!ws.length || ws[0].getAttribute('data-item-index') !== '0') return false;
        const g = ws[0].getAttribute('data-item-group-index') || '';
        const g0 = items.filter((it) => it.group === g && it.wrap.parentElement === box);
        const act = g0.filter((it) => !it.archived);
        if (!act.length) return false;
        const idx = (it) => +it.wrap.getAttribute('data-index');
        const last = Math.max(...act.map(idx));
        if (g0.some((it) => it.archived && idx(it) > last)) return true;
        if ((parseFloat(box.style.paddingBottom) || 0) === 0) return true;
        return this.headerCount() === act.length;
      },
      // bar di baris "My chats n ▾" (atau "Chats n"); tidak ada -> di samping judul "All chats"
      header() {
        const r = this.root();
        return (r && (r.querySelector('[class*="group-header__left"] > button')
          || r.querySelector('[class*="chat-list__group-label"]')))
          || document.querySelector('[aria-label="Chat list header"] h5');
      },
      sortDir() { return dirFrom(this.root()); },
      // Text tidak punya tombol ✕. Buang ID chat Archived dari memori react-query daftar chat
      // (hanya di browser ini, TANPA request ke server).
      qc: null,
      findQC() {
        if (this.qc && typeof this.qc.getQueryCache === 'function') return this.qc;
        const root = PD.querySelector('[aria-label="Chat list"]');
        const fk = root && Object.keys(root).find((k) => k.startsWith('__reactFiber$'));
        if (!fk) return null;
        for (let f = root[fk], n = 0; f && n < 800; f = f.return, n++) {
          for (const c of [f.memoizedProps, f.memoizedProps && f.memoizedProps.value]) {
            if (c && typeof c.getQueryCache === 'function') return (this.qc = c);
            if (c && c.client && typeof c.client.getQueryCache === 'function') return (this.qc = c.client);
          }
        }
        return null;
      },
      closeMany(list) {
        const qc = this.findQC();
        if (!qc) return 0;
        const ids = new Set(list.map((it) => it.chatId));
        const idOf = (c) => (typeof c === 'string' ? c : c && (c.id || c.chat_id));
        const gone = new Set();
        try {
          const lists = qc.getQueryCache().getAll().filter((q) => q.queryKey[0] === 'agent-chat-api'
            && q.queryKey[1] === 'chats-summaries' && q.queryKey[2] && typeof q.queryKey[2] === 'object');
          for (const q of lists) {
            qc.setQueryData(q.queryKey, (old) => {
              if (!old || !Array.isArray(old.pages)) return old;
              let changed = false;
              const pages = old.pages.map((pg) => {
                const arr = pg && pg.chats_summary;
                if (!Array.isArray(arr)) return pg;
                const keep = arr.filter((c) => { const id = idOf(c); if (ids.has(id)) { gone.add(id); return false; } return true; });
                if (keep.length === arr.length) return pg;
                changed = true;
                return { ...pg, chats_summary: keep };
              });
              return changed ? { ...old, pages } : old;
            });
          }
        } catch (e) { console.error('[CS Inbox] gagal membersihkan daftar Text', e); }
        return gone.size;
      },
    };

    // Text -> data pesan dari memori aplikasi (HANYA BACA). Kunci: ["agent-chat-api","chats",<chat>,"threads",<sesi>,"events"]
    // = daftar ID pesan, [..,"events",<ID>] = {created_at, visibility all|agents, type, text, author_id, system_message_type},
    // [..,"threads",<sesi>,"users"] = [{id, type customer|agent, name}].
    const TXI = new Map();
    function txInfo(ck, tk) {
      const qc = TX.findQC();
      if (!qc || !ck || !tk) return null;
      const base = ['agent-chat-api', 'chats', ck, 'threads', tk];
      let list;
      try { list = qc.getQueryData([...base, 'events']); } catch (e) { return null; }
      if (!Array.isArray(list) || !list.length) return null;
      const hit = TXI.get(tk);
      if (hit && hit.list === list) return hit.r;            // daftar pesan tidak berubah (objek sama) -> hasil lama
      const typ = {};
      for (const key of [[...base, 'users'], ['agent-chat-api', 'chats', ck, 'users']]) {
        let us = null;
        try { us = qc.getQueryData(key); } catch (e) { /* */ }
        for (const u of Array.isArray(us) ? us : Object.values(us || {})) if (u && u.id && !typ[u.id]) typ[u.id] = u.type;
      }
      const evs = [];
      for (const x of list) {
        let e = x;
        if (typeof x === 'string') { try { e = qc.getQueryData([...base, 'events', x]); } catch (er) { e = null; } }
        if (e && e.created_at) evs.push(e);
      }
      evs.sort((a, b) => String(a.created_at).localeCompare(String(b.created_at)));
      let r = null;
      for (let i = evs.length - 1; i >= 0 && !r; i--) {
        const e = evs[i], ts = Date.parse(e.created_at) || 0;
        if (e.type === 'system_message') {
          if (/transfer/i.test(String(e.system_message_type || '') + ' ' + String(e.text || ''))) r = { replied: false, ts };
          continue;
        }
        if (!/^(message|file|rich_message)$/.test(e.type) || e.visibility === 'agents') continue;   // Internal note dilewati
        const t = typ[e.author_id];
        if (t === 'customer') r = { replied: false, ts };
        else if (t === 'agent') r = { replied: true, ts };
      }
      if (TXI.size > 500) TXI.clear();
      TXI.set(tk, { list, r });
      return r;
    }


    // ---------- MEGA Chat (*.chatmegagroup.com) ----------
    const byId = (id) => document.getElementById(id);
    const MC = {
      items() {
        if (!MG || MG.S.botMode) return [];
        const out = [], cari = !!(byId('q') && byId('q').value.trim());
        for (const el of document.querySelectorAll('#list .it[data-id]')) {
          const c = MG.S.chats.get(+el.dataset.id);
          if (!c || c.ticket) continue;
          const sec = el.closest('.lsec'), w = MG.waitFrom(c), tutup = c.status === 'closed';
          out.push({
            id: MG.tidOf(c), chatId: String(c.id), wrap: el, el, clickEl: el, name: MG.name(c), text: c.last_text || '',
            archived: tutup, closed: tutup && !cari && !!el.querySelector('[data-hide]'),   // lagi nyari / di-pin -> ga dibersihkan
            transfer: false, replied: w == null, lastTs: w ? w * 1000 : 0, fromStore: true, typing: false,
            age: 0, ageEl: null, nameEl: el.querySelector('.nm'), open: MG.S.cur === c.id,
            masuk: c.opened_at || c.created || 0, cid: c.id, group: '', mine: !!sec && !sec.classList.contains('queued'),
          });
        }
        return out;
      },
      orderBox: () => null,
      canOrder: () => false,              // panel MEGA sudah mengurutkan sendiri menurut jam masuk My Chats (Oldest / Newest)
      header: () => byId('gch'),
      sortDir: () => 0,
      async close(it) {
        const b = isDone(it) && it.wrap.querySelector('[data-hide]');
        if (!b) return false;
        b.click();
        return true;
      },
    };

    const A = SITE === 'mega' ? MC : SITE === 'text' ? TX : LC;

    // ---------- simpan jam masuk / mulai menunggu ----------
    function load() { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { return {}; } }
    const st = load();
    let lastSave = 0;
    function save(now) {
      if (now - lastSave < 3000) return;
      lastSave = now;
      const cut = now - SIMPAN_JAM * 3600000;
      for (const k of Object.keys(st)) if (!(st[k].s > cut)) delete st[k];
      try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) { /* penuh / diblok */ }
    }
    // setelan per browser: blue = tandai semua yang belum dibalas, red = merah sesudah redMin menit, auto = bersihkan closed
    const cfg = { blue: true, red: true, redMin: 2, auto: true, urut: 'masuk', name: '', mate: '', log: [] };   // 2.6.0 + nama saya / kawan
    try {
      cfg.auto = localStorage.getItem(KEY_AUTO) !== '0';
      Object.assign(cfg, JSON.parse(localStorage.getItem(KEY_SET)) || {});
    } catch (e) { /* */ }
    function saveCfg() { try { localStorage.setItem(KEY_SET, JSON.stringify(cfg)); } catch (e) { /* */ } }

    // ===================== 2.6.0 NAMA CS YANG MEMBALAS (dari "Inbox Helper" 1.7.2; 2.12.0: LiveChat & Text) =====================
    // Isi SEKALI (sama di semua komputer): link Web app Apps Script + kode rahasia (= KEY di Apps Script).
    const WHO_URL = 'https://script.google.com/macros/s/AKfycbz7yrPzilAT82CWh590kJMp-j2IFUU1hYrmb6QNr1kfKKg-VhIomEubsNKxCvQCtb3bXg/exec';
    const WHO_KEY = 'Tester123';
    const SETOR_MENIT = 10;    // catatan dikumpulkan di browser, disetor ke Google sekali tiap n menit
    // Cara kerja: balasan yang dikirim MANUAL dari komputer ini (Enter / Send / file di kolom balasan) dicatat di browser
    // (IndexedDB): jam, Nama saya, ID member, nama web, akun, isi. Tiap SETOR_MENIT disetor sekaligus ke Google Drive.
    // Sapaan / auto reply / #dc / #wal dari script TIDAK ikut tercatat (bukan lewat kolom balasan).
    // Double-click bubble agent -> popup "Dibalas oleh" (punya sendiri langsung; komputer lain dari Google sesudah disetor;
    // belum disetor -> "Kawan"). Isi pesan TIDAK diubah, member tidak melihat apa pun.
    // 2.12.0: Text ikut (kolom balasan Text = contenteditable di dalam message-box)
    const WHO_SITE = SITE === 'lc' || SITE === 'text' || SITE === 'mega';
    const COMPOSER = MG ? '#tx' : SITE === 'text' ? '[class*="_message-box_"] [contenteditable="true"]' : '[data-testid="chat-feed-text-area-test-id"]';
    // cfg.log = [[jam, Nama saya, Nama kawan], ...] riwayat setelan -> pesan lama tetap diberi nama yang berlaku SAAT itu.
    if (!Array.isArray(cfg.log)) cfg.log = [];
    if (!cfg.log.length && (cfg.name || cfg.mate)) cfg.log.push([Date.now(), cfg.name, cfg.mate]);
    function nameLog() {
      const L = cfg.log[cfg.log.length - 1];
      if (L && L[1] === cfg.name && L[2] === cfg.mate) return;
      cfg.log.push([Date.now(), cfg.name, cfg.mate]);
      if (cfg.log.length > 400) cfg.log = cfg.log.slice(-400);
      saveCfg();
    }
    function namesAt(ts) {                     // setelan yang berlaku pada jam ts (null = sebelum diisi pertama kali)
      let r = null;
      for (const L of cfg.log) { if (L[0] <= ts) r = L; else break; }
      return r;
    }
    // IndexedDB 'csInboxWho2' (sama dengan Inbox Helper 1.7.x -> catatan lama tetap terbaca):
    // {id, t thread, c chat, n nama CS, ts, a akun login, w nama web, m member, x isi, q pesan member yg dibalas, up 0|1}
    const MEM = new Map();
    let db = null;
    const dbReady = new Promise((res) => {
      if (!WHO_SITE) return res();
      try {
        const rq = indexedDB.open('csInboxWho2', 1);
        rq.onupgradeneeded = () => rq.result.createObjectStore('who', { keyPath: 'id' });
        rq.onsuccess = () => {
          if (stopped) { rq.result.close(); return res(); }
          db = rq.result;
          const all = db.transaction('who').objectStore('who').getAll();
          all.onsuccess = () => { for (const r of all.result || []) MEM.set(r.id, r); res(); };
          all.onerror = () => res();
        };
        rq.onerror = () => res();
      } catch (e) { res(); }
    });
    onStop(() => { try { if (db) db.close(); } catch (e) { /* */ } db = null; });
    function putMany(recs) {
      for (const r of recs) MEM.set(r.id, r);
      try { if (db) { const os = db.transaction('who', 'readwrite').objectStore('who'); for (const r of recs) os.put(r); } } catch (e) { /* */ }
    }
    function localClean() {                    // sudah disetor & > 7 hari -> dihapus dari browser (arsip ada di Drive)
      const cut = Date.now() - 7 * 86400000;
      try {
        const os = db.transaction('who', 'readwrite').objectStore('who');
        for (const [id, r] of MEM) if (r.up && r.ts < cut) { os.delete(id); MEM.delete(id); }
      } catch (e) { /* */ }
    }
    const isAgentMsg = (e) => e && e.authorType === 'agent' && !e.isDeleted
      && /^(message|file|attachment|rich_message)$/.test(e.type) && /^[A-Z0-9]+_\d+$/.test(e.id || '');
    // 2.12.0: Text -> data react-query disusun ulang ke bentuk yang sama dengan Redux LiveChat (HANYA BACA),
    // jadi catat nama / Dibalas oleh / setor jalan pakai kode yang sama.
    //   ["agent-chat-api","chats",<chat>,"threads",<thread>,"events",<ID>] = {id, created_at, visibility, type, text, author_id}
    //   ["agent-chat-api","chats",<chat>,"users"] = [{id, type customer|agent, name}]
    //   ["configuration-api","agents",<login>] = {id, name}   ["sso","accounts","me"] = {email}
    const TXS = { s: null, at: 0 };
    function txState() {
      const qc = TX.findQC();
      if (!qc) return null;
      const now = Date.now();
      if (TXS.s && now - TXS.at < 1500) return TXS.s;
      let all;
      try { all = qc.getQueryCache().getAll(); } catch (e) { return null; }
      const byIds = {}, threads = {}, agents = {}, cu = {};
      const addAgent = (a) => { if (a && a.id && a.name && !agents[a.id]) agents[a.id] = { name: a.name }; };
      for (const q of all) {
        const k = q.queryKey, d = q.state && q.state.data;
        if (!Array.isArray(k) || !d) continue;
        if (k[0] === 'agent-chat-api' && k[1] === 'chats' && k.length === 4 && k[3] === 'users') {
          const m = cu[k[2]] = {};
          for (const u of Array.isArray(d) ? d : Object.values(d)) if (u && u.id) m[u.id] = u;
        } else if (k[0] === 'configuration-api' && k[1] === 'agents') {
          if (Array.isArray(d)) d.forEach(addAgent); else addAgent(d);
        }
      }
      for (const q of all) {
        const k = q.queryKey, e = q.state && q.state.data;
        if (!Array.isArray(k) || k.length !== 7 || k[0] !== 'agent-chat-api' || k[1] !== 'chats' || k[3] !== 'threads'
          || k[5] !== 'events' || !e || !e.id || !e.created_at) continue;
        const ck = k[2], tk = k[4], users = cu[ck] || {};
        const u = users[e.author_id];
        const type = (u && u.type) || (/@/.test(String(e.author_id || '')) ? 'agent' : '');
        (byIds[tk] = byIds[tk] || {})[e.id] = {
          id: e.id, type: e.type, text: e.text, name: e.name, elements: e.elements, template: e.template_id,
          authorId: e.author_id, authorType: e.visibility === 'agents' ? 'internal' : type,   // Internal note dilewati
          timestampInMs: Date.parse(e.created_at) || 0, isDeleted: false,
        };
        if (!threads[tk]) {
          const c = Object.values(users).find((x) => x && x.type === 'customer');
          threads[tk] = { chatId: ck, customerName: (c && c.name) || '', currentAgentId: '' };
        }
      }
      let me = '';
      try { const m = qc.getQueryData(['sso', 'accounts', 'me']); me = (m && (m.email || m.id)) || ''; } catch (e) { /* */ }
      TXS.s = { entities: { chats: { events: { byIds }, threads }, agents: { loggedInAgentLogin: me, agents } } };
      TXS.at = now;
      return TXS.s;
    }
    function lcState() {
      if (MG) return MG.state();
      if (SITE === 'text') return txState();
      const s = lcStore(); try { return s && s.getState(); } catch (e) { return null; }
    }
    function myLogin(S, tid) {                // akun LiveChat yang login (dipakai bersama) / pemegang chat
      let a = '';
      try { a = S.entities.agents.loggedInAgentLogin || ''; } catch (e) { /* */ }
      if (!a) { try { a = S.entities.chats.threads[tid].currentAgentId || ''; } catch (e) { /* */ } }
      return a;
    }
    const WEBN = {};                          // login -> nama tampilan (MEGA288)
    function webName(S, login) {
      if (MG) return MG.web();
      if (WEBN[login]) return WEBN[login];
      let n = '';
      try {
        const ag = S.entities.agents.agents || {};
        const list = ag.byIds ? Object.values(ag.byIds) : Array.isArray(ag) ? ag : Object.values(ag);
        const a = ag[login] || (ag.byIds && ag.byIds[login]) || list.find((x) => x && (x.login === login || x.id === login || x.email === login));
        n = (a && (a.name || a.displayName || a.nickname)) || '';
      } catch (e) { /* */ }
      if (!n) {                               // cadangan: nama di atas bubble agent pada chat yang terbuka
        for (const b of document.querySelectorAll('[data-testid="agent-message"],[data-testid="agent-rich_message"]')) {
          const g = b.closest('[class]') && b.parentElement && b.parentElement.parentElement;
          const lab = g && [...g.querySelectorAll('span,div,p')].find((x) => !x.children.length && /^\S.{0,30}$/.test(txt(x))
            && !b.contains(x) && !/^\d{1,2}[:.]\d{2}/.test(txt(x)) && !/^(read|sent|delivered)/i.test(txt(x)));
          if (lab) { n = txt(lab); break; }
        }
      }
      if (n) WEBN[login] = n;
      return n;
    }

    // catat ISI yang dikirim (teks kolom balasan saat Enter / Send) -> nanti dicocokkan dengan pesan yang muncul
    const whoPend = new Map();                // thread -> [{at, text | file}] kiriman dari komputer ini yang belum ketemu pesannya
    const norm = (s) => String(s || '').replace(/\s+/g, ' ').trim().toLowerCase();
    function onSend(x) {
      const tid = MG ? (MG.cur() ? MG.tidOf(MG.cur()) : '') : location.pathname.split('/').filter(Boolean).pop() || '';
      if (!/^[A-Z0-9]{6,}$/.test(tid)) return;
      const text = norm(x && x.text), file = !!(x && x.file);
      if (!text && !file) return;               // Enter di kolom kosong -> bukan kiriman
      const L = whoPend.get(tid) || [];
      if (!file && L.some((p) => p.text === text && Date.now() - p.at < 3000)) return;   // Enter + klik Send yang sama
      L.push({ at: Date.now() - 1500, text, file });
      whoPend.set(tid, L);
    }
    const composerText = () => { const c = document.querySelector(COMPOSER); return !c ? '' : MG ? MG.hashtag(c.value.trim()) : c.innerText || c.textContent || ''; };
    // MEGA: foto di kotak ketik baru terkirim waktu Enter / Kirim
    const megaFiles = () => { if (MG) document.querySelectorAll('#fAtt [data-fax]').forEach(() => onSend({ file: true })); };
    const sendHook = (e) => {
      const t = e.target;
      if (!t || !t.closest) return;
      if (e.type === 'keydown') {
        if (e.key !== 'Enter' || e.shiftKey || e.isComposing || !t.closest(COMPOSER)) return;
        onSend({ text: composerText() }); megaFiles();
      } else if (e.type === 'click') {
        const b = t.closest('button,[role="button"]');
        if (!b) return;
        if (MG) { if (b.id === 'send') { onSend({ text: composerText() }); megaFiles(); } return; }
        const lab = ((b.getAttribute('aria-label') || '') + ' ' + (b.textContent || '') + ' ' + (b.getAttribute('data-testid') || '')).trim();
        if (/(^|\s)send(\s|$)|send-button|kirim/i.test(lab)) onSend({ text: composerText() });
      } else if (MG) { /* paste / pilih file: dicatat waktu dikirim */
      } else if (e.type === 'change') {
        if (t.matches && t.matches('input[type="file"]') && t.files && t.files.length) onSend({ file: true });
      } else if (t.closest(COMPOSER)) {          // paste / drop file ke kolom balasan
        const dt = e.clipboardData || e.dataTransfer;
        if (dt && dt.files && dt.files.length) onSend({ file: true });
      }
    };
    if (WHO_SITE) for (const ev of ['keydown', 'click', 'paste', 'drop', 'change']) on(window, ev, sendHook, true);
    // isi balasan ikut dicatat (maks 1000 huruf) -> tampil & bisa dicari di halaman Search
    const msgText = (e) => {
      if (/^(file|attachment)$/.test(e.type)) return '[file] ' + (e.name || '');
      let t = e.text || '';
      if (!t && e.type === 'rich_message') { try { t = JSON.stringify(e.elements || e.template || '').replace(/[{}"[\]]/g, ' '); } catch (x) { /* */ } }
      return String(t).slice(0, 1000);
    };
    // 2.7.0 (dari Inbox Helper 1.8.0): pesan member yang dibalas = pesan member SESUDAH balasan agent sebelumnya s/d balasan ini
    // (maks 3 pesan). Tidak ada (CS kirim 2x berturut-turut) -> pesan member terakhir sebelum balasan ini. Dipakai untuk cek "balas asal" (AI).
    const memberAsk = (evMap, e) => {
      const ts = +e.timestampInMs || 0;
      const all = Object.values(evMap || {}).filter((x) => x && !x.isDeleted && (+x.timestampInMs || 0) < ts
        && (x.authorType === 'customer' || isAgentMsg(x))).sort((a, b) => a.timestampInMs - b.timestampInMs);
      const out = [];
      for (let i = all.length - 1; i >= 0 && out.length < 3; i--) {
        const x = all[i];
        if (x.authorType !== 'customer') { if (out.length) break; continue; }
        if (x.type === 'message' && x.text) out.unshift(String(x.text));
        else if (/^(file|attachment)$/.test(x.type)) out.unshift('[gambar/file]');
      }
      return out.join(' | ').slice(0, 600);
    };
    const sameText = (ev, want) => {
      const t = norm(ev.text);
      if (!t || !want) return false;
      return t === want || (want.length >= 20 && t.slice(0, 40) === want.slice(0, 40));
    };
    function whoTrack() {
      if (!WHO_SITE || !db || !whoPend.size) return;
      const S = lcState();
      const byIds = S && S.entities.chats.events && S.entities.chats.events.byIds;
      if (!byIds) return;
      const now = Date.now(), out = [];
      for (const [tid, list] of whoPend) {
        const used = new Set();
        const evs = Object.values(byIds[tid] || {})
          .filter((e) => isAgentMsg(e) && (!MEM.has(e.id) || MEM.get(e.id).u))
          .sort((a, b) => a.timestampInMs - b.timestampInMs);
        const left = [];
        for (const p of list) {                // tiap kiriman -> pesan agent pertama sesudahnya dengan ISI yang sama
          const e = evs.find((x) => !used.has(x.id) && (+x.timestampInMs || 0) >= p.at
            && (p.file ? /^(file|attachment)$/.test(x.type) : sameText(x, p.text)));
          if (!e) { if (now - p.at < 60000) left.push(p); continue; }   // belum muncul: tunggu maks 1 menit
          used.add(e.id);
          const ts = +e.timestampInMs, L = namesAt(ts) || [0, cfg.name, cfg.mate];
          let th = {};
          try { th = S.entities.chats.threads[tid] || {}; } catch (x) { /* */ }
          const a = String(e.authorId || myLogin(S, tid) || '');
          out.push({ id: e.id, t: tid, c: th.chatId || '', n: L[1] || cfg.name || '(nama kosong)', ts, a,
            w: webName(S, a), m: th.customerName || '', x: msgText(e), q: memberAsk(byIds[tid], e), up: 0 });
        }
        if (left.length) whoPend.set(tid, left); else whoPend.delete(tid);
      }
      if (out.length) putMany(out);
    }
    if (WHO_SITE) setInterval(() => { try { whoTrack(); } catch (e) { console.error('[CS Inbox]', e); } }, 2000);

    // 2.8.0: SEMUA balasan agent (manusia, login berisi @) di chat yang kebaca browser ini ikut dicatat, bukan cuma kiriman PC ini.
    //  - kiriman manual PC ini  -> Nama saya (whoTrack di atas)
    //  - kiriman script PC ini  -> Nama saya + " (otomatis)"
    //  - lainnya -> ditahan (u 1). Sesudah CEK_LAIN (PC sebelah sudah sempat setor 2x) dicek ke Google:
    //    sudah dicatat PC lain -> pakai nama itu, tidak disetor lagi; tidak ada -> disetor sebagai "Teman lain".
    const TEMAN = 'Teman lain';
    const AUTO_N = ' (otomatis)';
    const CEK_LAIN = (2 * SETOR_MENIT + 2) * 60000;
    const isHuman = (e) => MG ? e.authorType === 'agent' : /@/.test(String(e.authorId || ''));
    function autoMatch(chatId, e) {
      const ts = +e.timestampInMs || 0;
      const i = AUTO_SENT.findIndex((x) => x.c === chatId && ts >= x.at - 5000 && ts <= x.at + 60000 && sameText(e, norm(x.t)));
      if (i < 0) return false;
      AUTO_SENT.splice(i, 1);
      return true;
    }
    function scanAll() {
      if (!WHO_SITE || !db) return;
      const S = lcState();
      const byIds = S && S.entities.chats.events && S.entities.chats.events.byIds;
      if (!byIds) return;
      const now = Date.now(), out = [];
      for (const tid of Object.keys(byIds)) {
        if (whoPend.has(tid)) continue;          // kiriman PC ini di chat ini belum ketemu -> tunggu
        const evs = byIds[tid] || {};
        let th = null;
        for (const e of Object.values(evs)) {
          if (!isAgentMsg(e) || MEM.has(e.id) || !isHuman(e)) continue;
          const ts = +e.timestampInMs || 0;
          if (now - ts < 70000 || now - ts > 86400000) continue;   // terlalu baru (tunggu whoTrack) / lebih dari 24 jam
          if (!th) { try { th = S.entities.chats.threads[tid] || {}; } catch (x) { th = {}; } }
          const a = String(e.authorId || '');
          const auto = autoMatch(th.chatId, e);
          const L = namesAt(ts) || [0, cfg.name, cfg.mate];
          out.push({ id: e.id, t: tid, c: th.chatId || '', n: auto ? (L[1] || cfg.name || '(nama kosong)') + AUTO_N : TEMAN,
            ts, a, w: webName(S, a), m: th.customerName || '', x: msgText(e), q: memberAsk(evs, e), up: 0, u: auto ? 0 : 1 });
        }
      }
      if (out.length) putMany(out);
    }
    if (WHO_SITE) setInterval(() => { try { scanAll(); } catch (e) { console.error('[CS Inbox]', e); } }, 10000);

    // ---------- setor ke Google (sekali tiap SETOR_MENIT, paket berisi banyak catatan) ----------
    function http(method, url, body) {
      return new Promise((res, rej) => {
        GM_xmlhttpRequest({ method, url, data: body, timeout: 60000,
          headers: body ? { 'Content-Type': 'text/plain;charset=utf-8' } : undefined,
          onload: (r) => { try { res(JSON.parse(r.responseText)); } catch (e) { rej(new Error('jawaban bukan JSON')); } },
          onerror: () => rej(new Error('jaringan error')), ontimeout: () => rej(new Error('timeout')) });
      });
    }
    const whoOn = WHO_SITE && !!(WHO_URL && WHO_KEY);
    let upBusy = false, upLast = 0, upErr = '';
    const pending = () => { let n = 0; for (const r of MEM.values()) if (!r.up && !r.u) n++; return n; };
    const waitLain = () => { let n = 0; for (const r of MEM.values()) if (r.u) n++; return n; };
    async function verifyLain() {               // 2.8.0 cek ke Google: balasan ini sudah dicatat PC lain?
      const now = Date.now();                  // (tetap tunggu CEK_LAIN walau "Setor sekarang": PC sebelah harus sempat setor dulu)
      const due = [...MEM.values()].filter((r) => r.u && now - r.ts >= CEK_LAIN);
      const groups = new Map();
      for (const r of due) { const k = r.t + '|' + r.a; if (!groups.has(k)) groups.set(k, []); groups.get(k).push(r); }
      for (const list of groups.values()) {
        list.sort((a, b) => a.ts - b.ts);
        const q = '?a=who&k=' + encodeURIComponent(WHO_KEY) + '&thread=' + encodeURIComponent(list[0].t)
          + '&login=' + encodeURIComponent(list[0].a) + '&ts=' + list[0].ts + '&ts2=' + list[list.length - 1].ts;
        let r;
        try { r = await http('GET', WHO_URL + q); } catch (e) { log('cek teman gagal', e); continue; }
        if (!r || !r.ok) continue;
        const rows = r.rows || {};
        for (const k of Object.keys(rows)) SRV.set(k, rows[k]);
        putMany(list.map((x) => {
          const v = rows[x.id];
          if (v) return Object.assign({}, x, { n: v[0] || x.n, up: 1, u: 0, other: 1 });   // sudah ada di Google -> tidak disetor lagi
          return Object.assign({}, x, { u: 0 });                                          // tidak ada -> disetor sebagai Teman lain
        }));
      }
    }
    async function upload(force) {
      if (!whoOn || upBusy || !db) return;
      const now = Date.now();
      if (!force && now - upLast < SETOR_MENIT * 60000) return;
      upLast = now;
      upBusy = true;
      natFill();
      try {
        await verifyLain();
        const recs = [...MEM.values()].filter((r) => !r.up && !r.u).sort((a, b) => a.ts - b.ts);
        for (let i = 0; i < recs.length; i += 2000) {
          const part = recs.slice(i, i + 2000);
          const r = await http('POST', WHO_URL, JSON.stringify({ k: WHO_KEY,
            rows: part.map((x) => [x.ts, x.id, x.t, x.c, x.n, x.m, x.w, x.a, x.x || '', x.q || '']) }));
          if (!r || !r.ok) throw new Error((r && r.err) || 'ditolak');
          putMany(part.map((x) => Object.assign({}, x, { up: 1 })));
        }
        upErr = '';
        localClean();
      } catch (e) {
        upErr = String((e && e.message) || e || 'gagal');
        upLast = now - SETOR_MENIT * 60000 + 120000;     // gagal -> coba lagi 2 menit lagi
        log('setor gagal', e);
      }
      upBusy = false;
      natFill();
    }
    if (whoOn) setInterval(() => { upload(false); }, 30000);

    // ---------- popup "Dibalas oleh" (double-click pesan agent) ----------
    function msgId(el) {
      if (MG) { const b = el.closest('.msg.agent[data-mid]'); return b ? MG.msgKey(b.dataset.mid) : null; }
      const m = el.closest('[data-testid="agent-message"],[data-testid="agent-rich_message"],[data-testid^="agent-"]');
      if (!m) return null;
      for (let e = m, d = 0; e && d < 4; e = e.parentElement, d++) {
        const r = e.querySelectorAll('[data-testid$="-reaction"]');
        if (r.length === 1) return r[0].getAttribute('data-testid').replace(/-reaction$/, '');
        if (r.length > 1) break;
      }
      return null;
    }
    function findEvent(id) {                  // data pesan di memori LiveChat (chat aktif atau Archive)
      const S = lcState();
      if (!S) return null;
      const tid = id.split('_')[0];
      try { const e = S.entities.chats.events.byIds[tid][id]; if (e) return e; } catch (x) { /* */ }
      const seen = new Set();
      const walk = (o, d) => {
        if (!o || typeof o !== 'object' || d > 6 || seen.has(o)) return null;
        seen.add(o);
        if (o.id === id && o.timestampInMs) return o;
        if (o[id] && o[id].timestampInMs) return o[id];
        for (const v of Array.isArray(o) ? o : Object.values(o)) { const r = walk(v, d + 1); if (r) return r; }
        return null;
      };
      try { return walk(S.entities.chats.chatsHistory, 0) || walk(S.views.archivesView, 0); } catch (x) { return null; }
    }
    const SRV = new Map();                    // id -> [nama, ts] dari Google (cache)
    const asked = new Map();                  // thread -> jam terakhir ditanya
    async function askServer(id, ev) {
      if (SRV.has(id) || !whoOn) return SRV.get(id) || null;
      const tid = id.split('_')[0];
      if (Date.now() - (asked.get(tid) || 0) < 15000) return null;
      asked.set(tid, Date.now());
      const S = lcState();
      const login = String((ev && ev.authorId) || (S && myLogin(S, tid)) || '');
      const q = '?a=who&k=' + encodeURIComponent(WHO_KEY) + '&thread=' + encodeURIComponent(tid)
        + '&login=' + encodeURIComponent(login) + (ev && ev.timestampInMs ? '&ts=' + (+ev.timestampInMs) : '');
      const r = await http('GET', WHO_URL + q);
      if (r && r.ok && r.rows) for (const k of Object.keys(r.rows)) SRV.set(k, r.rows[k]);
      return SRV.get(id) || null;
    }
    let pop = null, popT = 0;
    function showWho(x, y, html) {
      if (stopped) return;
      if (!pop) { pop = document.createElement('div'); pop.id = 'csw-who'; document.body.appendChild(pop); }
      pop.innerHTML = html;
      pop.style.display = '';
      const w = pop.offsetWidth, h = pop.offsetHeight;
      pop.style.left = Math.max(8, Math.min(x - w / 2, innerWidth - w - 8)) + 'px';
      pop.style.top = (y - h - 12 < 8 ? y + 16 : y - h - 12) + 'px';
      window.clearTimeout(popT);
      popT = setTimeout(() => { if (pop) pop.style.display = 'none'; }, 4000);
    }
    onStop(() => { if (pop) pop.remove(); pop = null; });
    const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
    const hhmm = (ms) => { const d = new Date(ms); return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); };
    const okHtml = (n, ts, note) => 'Dibalas oleh <b>' + esc(n) + '</b> <span class="s">· ' + hhmm(ts) + (note ? ' · ' + note : '') + '</span>';
    // 2.12.0: Text -> bubble agent ([data-testid=bubble-core].message-bubble--agent), ID pesan dari props React bubble itu
    function msgIdText(x, y) {
      const el = PD.elementFromPoint(x, y);              // elemen dari dokumen asli (properti React kebaca)
      const b = el && el.closest && el.closest('[data-testid="bubble-core"]');
      if (!b || !/message-bubble--agent/.test(String(b.className))) return null;
      const fk = Object.keys(b).find((k) => k.startsWith('__reactFiber$'));
      const ok = (v) => typeof v === 'string' && /^[A-Z0-9]+_\d+$/.test(v);
      for (let f = fk && b[fk], n = 0; f && n < 40; f = f.return, n++) {
        const p = f.memoizedProps;
        if (!p || typeof p !== 'object') continue;
        for (const v of Object.values(p)) {
          if (ok(v)) return v;
          if (v && typeof v === 'object' && !Array.isArray(v) && ok(v.id)) return v.id;
        }
      }
      return null;
    }
    if (WHO_SITE) {
      on(document, 'dblclick', async (e) => {
        const id = SITE === 'text' ? msgIdText(e.clientX, e.clientY) : e.target && e.target.closest && msgId(e.target);
        if (!id) return;
        const x = e.clientX, y = e.clientY;
        await dbReady;
        const own = MEM.get(id);
        if (own && !own.u && (own.n !== TEMAN || own.up)) { showWho(x, y, okHtml(own.n, own.ts)); return; }
        const ev = findEvent(id);
        if (whoOn) {
          showWho(x, y, '<span class="s">Mencari nama…</span>');
          try {
            const v = await askServer(id, ev);
            if (v) { showWho(x, y, okHtml(v[0], v[1])); return; }
          } catch (er) { log('cari gagal', er); }
        }
        // 2.8.0: tidak ketemu di Google -> "Teman lain" (bukan PC ini & belum / tidak dicatat PC sebelah)
        const ts = (ev && +ev.timestampInMs) || (own && own.ts);
        if (own || (ev && ts && isAgentMsg(ev) && isHuman(ev))) {
          showWho(x, y, okHtml(TEMAN, ts, Date.now() - ts < CEK_LAIN ? 'belum pasti, PC sebelah mungkin belum setor' : '')); return;
        }
        showWho(x, y, 'Nama belum tercatat<br><span class="s">Belum disetor dari komputer lain (tiap ' + SETOR_MENIT
          + ' mnt) / pesan sebelum script / bot.</span>');
      }, true);
      on(document, 'mousedown', () => { if (pop) pop.style.display = 'none'; }, true);
    }

    // ---------- urutan (CSS order, node React tidak dipindah) ----------
    function applyOrder(box, items, dir) {
      const kids = [...box.children];
      const pos = new Map(kids.map((c, i) => [c, i]));
      const set = (el, v) => { if (el.style.order !== String(v)) el.style.order = String(v); };
      if (box.getAttribute('data-csw-flex') !== '1') box.setAttribute('data-csw-flex', '1');
      kids.forEach((c, i) => set(c, i));
      const groups = new Map();
      for (const it of items) {
        if (it.archived || !pos.has(it.wrap)) continue;
        if (!groups.has(it.group)) groups.set(it.group, []);
        groups.get(it.group).push(it);
      }
      for (const list of groups.values()) {   // chat aktif ditukar di antara posisinya sendiri
        const slots = list.map((it) => pos.get(it.wrap)).sort((a, b) => a - b);
        // chat biasa tetap urutan bawaan LiveChat/Text (jam pertama masuk); chat hasil transfer disisipkan menurut JAM TRANSFER.
        const byPos = (a, b) => pos.get(a.wrap) - pos.get(b.wrap);
        const plain = list.filter((it) => !it.trf).sort(byPos);
        const trf = list.filter((it) => it.trf).sort((a, b) => dir * (a.entry - b.entry) || byPos(a, b));
        const out = [];
        let i = 0, j = 0;
        while (i < plain.length || j < trf.length) {
          if (j < trf.length && (i >= plain.length || dir * (trf[j].entry - plain[i].entry) < 0)) out.push(trf[j++]);
          else out.push(plain[i++]);
        }
        out.forEach((it, k) => set(it.wrap, slots[k]));
      }
    }
    function clearOrder(box) {
      if (!box || box.getAttribute('data-csw-flex') !== '1') return;
      box.removeAttribute('data-csw-flex');
      for (const c of box.children) c.style.removeProperty('order');
    }

    // ---------- tampilan ----------
    const css = document.createElement('style');
    css.id = 'csw-style';
    css.textContent = `
#csw-bar{display:inline-flex;align-items:center;gap:4px;margin:0 6px;flex-wrap:wrap;vertical-align:middle;
  font:600 11px/1.2 system-ui,-apple-system,"Segoe UI",sans-serif}
#csw-bar.csw-float{position:fixed;left:72px;bottom:12px;z-index:2147483000;background:#fff;padding:6px;border-radius:10px;
  box-shadow:0 4px 18px rgba(0,0,0,.18)}
#csw-bar button{border:0;border-radius:999px;padding:4px 9px;cursor:pointer;font:inherit;white-space:nowrap;line-height:1.2}
#csw-bar .csw-need{background:#e3edff;color:#1f5fd6}
#csw-bar .csw-need.red{background:#e5484d;color:#fff;position:relative}
#csw-bar .csw-need.red::after{content:"";position:absolute;inset:0;border-radius:inherit;pointer-events:none;
  box-shadow:0 0 0 4px rgba(229,72,77,.25);opacity:0;will-change:opacity;animation:cswPulse 1.6s infinite}
html[data-csw-dark] #csw-bar.csw-float{background:#1f2125;box-shadow:0 4px 18px rgba(0,0,0,.5)}
html[data-csw-dark] #csw-bar .csw-need{background:rgba(92,145,255,.2);color:#9dbdff}
html[data-csw-dark] #csw-bar .csw-need.red{background:#e5484d;color:#fff}
#csw-native{border-top:1px solid rgba(128,128,128,.25);margin-top:4px;padding-top:4px;padding-bottom:4px;cursor:default;
  list-style:none;color:inherit}
html[data-csw-site="text"] #csw-native{min-width:300px}
/* 2.12.1: Text -> centang auto reply sebaris dengan nama (dulu kedorong ke bawah & ketutup) */
html[data-csw-site="text"] :has(> .csw-ar){display:flex !important;align-items:center;min-width:0}
html[data-csw-site="text"] :has(> .csw-ar) > :not(.csw-ar){min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
/* 2.12.2: kartu chat Text ditutup tombol transparan (message-list-item__action) -> centang dinaikin ke atasnya biar bisa diklik */
html[data-csw-site="text"] .csw-ar{position:relative;z-index:5;pointer-events:auto}   /* 2.12.0: menu Text sempit -> tulisan kepotong */
html[data-csw-site="mega"] #csw-native .r{gap:8px;font-size:13px}
html[data-csw-site="mega"] .csw-ar{margin:0 6px 0 0}
html[data-csw-site="mega"] #csw-ar-nav .csw-ar-led{top:3px;right:12px;bottom:auto;box-shadow:0 0 0 2px #fff}
#csw-native .r{min-height:var(--csw-h,32px);padding:0 var(--csw-px,16px);box-sizing:border-box;display:flex;align-items:center;
  justify-content:space-between;gap:24px;cursor:pointer;user-select:none}
#csw-native .r:hover{background:rgba(128,128,128,.08)}
#csw-native .t{display:inline-flex;align-items:center;gap:6px;white-space:nowrap;min-width:0;overflow:hidden}
#csw-native input[type=number]{width:28px;height:20px;box-sizing:border-box;padding:0 2px;border:1px solid rgba(128,128,128,.45);
  border-radius:4px;font:inherit;text-align:center;background:transparent;color:inherit;-moz-appearance:textfield}
#csw-native input[type=number]::-webkit-inner-spin-button{-webkit-appearance:none;margin:0}
#csw-native input[type=text]{width:96px;height:22px;box-sizing:border-box;padding:0 6px;border:1px solid rgba(128,128,128,.45);
  border-radius:4px;font:inherit;background:transparent;color:inherit}
#csw-native input[type=text]:placeholder-shown{border-color:#e5484d}
#csw-native .x .c{opacity:.6;font-size:.9em}
/* 2.6.0 popup "Dibalas oleh" (double-click pesan agent) */
#csw-who{position:fixed;z-index:2147483001;max-width:260px;padding:7px 10px;border-radius:8px;background:#fff;color:#1b1d21;
  box-shadow:0 4px 18px rgba(0,0,0,.22);font:500 12px/1.4 system-ui,-apple-system,"Segoe UI",sans-serif;pointer-events:none}
#csw-who b{font-weight:700}
#csw-who .s{opacity:.65;font-size:11px}
html[data-csw-dark] #csw-who{background:#2b2e34;color:#eceef2;box-shadow:0 4px 18px rgba(0,0,0,.5)}
#csw-native .sw{position:relative;width:32px;height:16px;border-radius:999px;background:#8b8f98;border:0;padding:0;flex:none;
  cursor:pointer;transition:background .15s}
#csw-native .sw::after{content:"";position:absolute;top:2px;left:2px;width:12px;height:12px;border-radius:50%;background:#fff;
  transition:transform .15s}
#csw-native .sw[aria-checked="true"]{background:#00893C}
#csw-native .sw[aria-checked="true"]::after{transform:translateX(16px)}
#csw-native .r.u{cursor:default}
#csw-native .r.u .t{opacity:.8}
#csw-native .r.u button,#csw-native .mode{border:0;border-radius:999px;padding:3px 10px;font:inherit;font-weight:600;cursor:pointer;
  white-space:nowrap;background:rgba(128,128,128,.16);color:inherit}
#csw-native .r.u button:disabled{opacity:.45;cursor:default}
#csw-native .mode{background:#8b8f98;color:#fff}
#csw-native .mode[data-m="utama"]{background:#00893C}
#csw-native .mode[data-m="cadangan"]{background:#d97706}
#csw-native .mode[data-m="profil"]{background:#2f6fed}
#csw-native .mode[data-m="langsung"]{background:#16a34a}
.csw-ar{flex:none;display:inline-flex;align-items:center;justify-content:center;box-sizing:border-box;width:16px;height:16px;
  margin:0 6px;border-radius:4px;border:2px solid #8b8f98;cursor:pointer;vertical-align:middle;
  font:700 11px/1 system-ui,sans-serif;color:#fff;background:transparent}
.csw-ar:hover{border-color:#16a34a}
.csw-ar[aria-checked="true"]{background:#16a34a;border-color:#16a34a}
.csw-ar[aria-checked="true"]::after{content:"✓"}
.csw-ar[aria-checked="true"][data-off]{background:#8b8f98;border-color:#8b8f98}
#csw-ar-nav button{position:relative}
#csw-ar-nav .csw-ar-led{position:absolute;right:6px;bottom:6px;width:8px;height:8px;border-radius:50%;background:#8b8f98;
  box-shadow:0 0 0 2px #000}
#csw-ar-nav button[data-ar="on"] .csw-ar-led{background:#16a34a}
[data-csw="red"]{box-shadow:inset 0 0 0 999px rgba(229,72,77,.06) !important}
[data-csw-row="1"]{display:flex !important;align-items:center;min-width:0}
[data-csw-row="1"] #csw-bar{flex-wrap:nowrap;flex:none}
[data-csw-row="1"] > :not(#csw-bar){white-space:nowrap;flex:none}
[data-csw-row="1"] #csw-bar{gap:3px;margin:0 auto 0 4px}
[data-csw-row="1"] #csw-bar button{padding:3px 7px}
[data-csw-dot]::before{content:"";display:inline-block;width:12px;height:12px;min-width:12px;min-height:12px;flex:none;
  align-self:center;box-sizing:border-box;border-radius:50%;margin-right:6px;vertical-align:-1px;background-clip:padding-box;
  background-color:#2f6fed;border:2px solid rgba(47,111,237,.22)}
[data-csw-dot="red"]::before{background-color:#e5484d;border-color:rgba(229,72,77,.5);will-change:opacity;animation:cswDot 1.6s infinite}
html[data-csw-dark] [data-csw-dot="blue"]::before{background-color:#5c91ff;border-color:rgba(92,145,255,.3)}
[data-csw][data-csw-t]::after{content:attr(data-csw-t);position:absolute;right:var(--csw-r,12px);top:50%;transform:translateY(-50%);
  z-index:3;pointer-events:none;white-space:nowrap;padding:2px 7px;border-radius:999px;
  font:600 var(--csw-fs,12px)/1.25 system-ui,-apple-system,"Segoe UI",sans-serif;background:#e6eefd;color:#1f5fd6}
[data-csw="red"][data-csw-t]::after{background:#e5484d;color:#fff}
html[data-csw-dark] [data-csw][data-csw-t]::after{background:#24324d;color:#9dbdff}
html[data-csw-dark] [data-csw="red"][data-csw-t]::after{background:#e5484d;color:#fff}
[data-csw-hide]{font-size:0 !important}
[data-csw-flex="1"]{display:flex !important;flex-direction:column !important}
@keyframes cswPulse{50%{opacity:1}}
@keyframes cswDot{50%{opacity:.55}}
@media (prefers-reduced-motion:reduce){#csw-bar .csw-need.red::after,[data-csw-dot="red"]::before{animation:none}}`;
    (document.head || document.documentElement).appendChild(css);

    let bar = null, needBtn, nat = null;
    if (MG) MG.inbox = { cfg, set: (k, v) => natSet(k, v), nameLog, upload, info: () => (upBusy ? 'Menyetor…' : upErr ? 'Gagal: ' + upErr : pending() + ' catatan belum disetor') };
    let busy = false, closeMiss = false, archN = 0, needN = 0;
    // setelan masuk ke menu bawaan (ikon slider daftar chat): <li id=csw-native> sendiri di akhir ul[role=menu]
    function natHtml() {
      const sw = (k) => `<button type="button" role="switch" class="sw" data-k="${k}"></button>`;
      return (MG ? '<div class="r" data-row="skin" title="Matikan = balik ke tampilan asli MEGA"><span class="t">Tampilan baru</span>' + sw('skin') + '</div>' : '')
        + '<div class="r" data-row="blue" title="Tandai biru semua chat yang belum dibalas"><span class="t">Belum dibalas</span>'
        + sw('blue') + '</div>'
        + '<div class="r" data-row="red" title="Tandai merah kalau belum dibalas lebih dari n menit"><span class="t">Merah &gt;'
        + '<input type="number" min="1" max="120" step="1" data-k="redMin">mnt</span>' + sw('red') + '</div>'
        + '<div class="r" data-row="auto" title="Otomatis bersihkan chat closed / Archived (termasuk yang lagi dibuka, jeda 3 dtk)">'
        + '<span class="t">Auto clear closed</span>' + sw('auto') + '</div>'
        + (SAPA ? '<div class="r" data-row="sapa" title="Utama = langsung sapa. Cadangan = sapa cuma kalau komputer Utama belum nyapa (±5 dtk). '
          + '1 akun di 2 komputer: pilih Utama di SATU komputer saja."><span class="t">Sapaan otomatis</span>'
          + '<button type="button" class="mode"></button></div>' : '')
        + (SITE === 'lc' || SITE === 'text' ? '<div class="r" data-row="jalur" title="Bridge = panel UG login di profil lain (bridge.py + tab worker 127.0.0.1:8765/worker di profil panel). '
          + '1 Profil = panel UG login di profil Chrome ini, dicek di belakang layar tanpa bridge & tanpa buka panel."><span class="t">Jalur cek WD</span>'
          + '<button type="button" class="mode jalur"></button></div>' : '')
        // 2.6.0 nama CS yang membalas
        + (WHO_SITE ? '<div class="r n" title="Nama saya = nama CS yang memakai komputer ini. Ganti setiap ganti shift / ganti orang.">'
          + '<span class="t">Saya</span><input type="text" maxlength="30" placeholder="isi nama" data-k="name"></div>'
          + '<div class="r x" title="Catatan nama di komputer ini yang belum disetor ke Google. Klik = setor sekarang.">'
          + '<span class="t">Setor sekarang</span><span class="t c"></span></div>' : '')
        + '<div class="r u" title="Update script tanpa refresh halaman"><span class="t v"></span>'
        + '<button type="button" data-act="upd">Cek update</button></div>';
    }
    function natFill() {
      if (!nat || !nat.isConnected) return;
      for (const b of nat.querySelectorAll('.sw')) {
        const v = (b.dataset.k === 'skin' ? skinOn() : cfg[b.dataset.k]) ? 'true' : 'false';
        if (b.getAttribute('aria-checked') !== v) b.setAttribute('aria-checked', v);
      }
      const i = nat.querySelector('input[data-k="redMin"]');
      if (i && document.activeElement !== i && i.value !== String(cfg.redMin)) i.value = cfg.redMin;
      for (const k of ['name', 'mate']) {          // 2.6.0
        const n = nat.querySelector('input[data-k="' + k + '"]');
        if (n && document.activeElement !== n && n.value !== String(cfg[k] || '')) n.value = cfg[k] || '';
      }
      const c = nat.querySelector('.x .c');
      if (c) setText(c, !whoOn ? 'link belum diisi' : upBusy ? 'menyetor…' : upErr ? 'gagal: ' + upErr.slice(0, 30)
        : pending() + ' antre' + (waitLain() ? ' · ' + waitLain() + ' dicek' : ''));
      const mb = nat.querySelector('.mode');
      if (mb && SAPA) {
        const m = SAPA.getMode();
        setText(mb, { utama: '⚡ Utama', cadangan: 'Cadangan', off: 'Off' }[m] || m);
        if (mb.dataset.m !== m) mb.dataset.m = m;
      }
      const jb = nat.querySelector('.jalur');
      if (jb) {
        const j = WDQ.jalur();
        setText(jb, j === 'langsung' ? '1 Profil' : 'Bridge');
        if (jb.dataset.m !== j) jb.dataset.m = j;
      }
      const ub = nat.querySelector('[data-act=upd]');
      setText(nat.querySelector('.v'), env.updLabel());
      setText(ub, env.updBtn());
      ub.disabled = env.updBusy();
      const bg = env.updAvail() ? '#7c3aed' : '';
      if (ub.style.background !== bg) { ub.style.background = bg; ub.style.color = bg ? '#fff' : ''; }
    }
    function natSet(k, v) {
      cfg[k] = v;
      if (k === 'auto') { try { localStorage.setItem(KEY_AUTO, cfg.auto ? '1' : '0'); } catch (x) { /* */ } }
      saveCfg();
      natFill();
      schedule();
    }
    function natInject() {
      if (nat && nat.isConnected) return;
      if (MG) { natInjectMega(); return; }
      const g = document.querySelector('ul[role="menu"] > li > button[data-testid="groups"]');
      const ul = g && g.closest('ul[role="menu"]');
      if (!ul) return;
      nat = document.createElement('li');
      nat.id = 'csw-native';
      nat.setAttribute('role', 'none');
      nat.innerHTML = natHtml();
      const cs = getComputedStyle(g.firstElementChild || g);
      const px = parseFloat(cs.paddingLeft) || parseFloat(getComputedStyle(g).paddingLeft) || 16;
      nat.style.setProperty('--csw-px', px + 'px');
      nat.style.font = getComputedStyle(g).font;
      const gh = Math.round(g.getBoundingClientRect().height);        // tinggi baris = tombol bawaan
      if (gh >= 24 && gh <= 64) nat.style.setProperty('--csw-h', gh + 'px');
      natWire();
      ul.appendChild(nat);
      natFill();
    }
    // MEGA: setelan ditaruh di bawah popup pengaturan daftar chat (ikon slider)
    function natInjectMega() {
      const p = byId('lsP');
      if (!p || p.hidden || !p.children.length || MG.S.botMode) return;
      nat = document.createElement('div');
      nat.id = 'csw-native';
      nat.innerHTML = '<b class="lsh">CS Helper</b>' + natHtml();
      nat.style.setProperty('--csw-px', '0px');
      natWire();
      p.appendChild(nat);
      natFill();
    }
    function natWire() {
      const stop = (e) => { e.stopPropagation(); };
      ['click', 'keydown', 'keyup', 'keypress', 'input'].forEach((t) => nat.addEventListener(t, stop));
      nat.addEventListener('click', (e) => {
        const up = e.target.closest('[data-act=upd]');
        if (up) { e.preventDefault(); if (!up.disabled) { env.updClick(); natFill(); } return; }
        if (e.target.closest('input')) return;
        const r = e.target.closest('.r');
        if (!r || r.classList.contains('u')) return;
        if (r.classList.contains('n')) { const inp = r.querySelector('input'); if (inp) inp.focus(); return; }   // 2.6.0
        e.preventDefault();
        if (r.classList.contains('x')) { upload(true); natFill(); return; }                                     // 2.6.0
        if (r.dataset.row === 'skin') { GM_setValue('skin', !skinOn()); skinApply(); natFill(); return; }
        if (r.dataset.row === 'jalur') {
          const urut = ['bridge', 'langsung'];
          const next = urut[(urut.indexOf(WDQ.jalur()) + 1) % urut.length];
          // Tanpa tab butuh alamat panel: kalau belum kecatat, tanya sekali
          if (next === 'langsung' && !GM_getValue('wdPanelUrl', '') && !askPanelUrl()) { WDQ.setJalur('bridge'); natFill(); return; }
          WDQ.setJalur(next);
          natFill();
          return;
        }
        if (r.dataset.row === 'sapa') {
          const urut = ['utama', 'cadangan', 'off'];
          SAPA.setMode(urut[(urut.indexOf(SAPA.getMode()) + 1) % urut.length]);
          natFill();
          return;
        }
        natSet(r.dataset.row, !cfg[r.dataset.row]);
      });
      nat.addEventListener('change', (e) => {
        const i = e.target;
        if (i.dataset && (i.dataset.k === 'name' || i.dataset.k === 'mate')) {   // 2.6.0
          natSet(i.dataset.k, i.value.replace(/\s+/g, ' ').trim().slice(0, 30));
          nameLog();                        // catat jam ganti nama (pesan sesudahnya pakai nama baru)
          return;
        }
        if (!i.dataset || i.dataset.k !== 'redMin') return;
        const v = Math.round(+i.value);
        if (v >= 1 && v <= 120) natSet('redMin', v); else i.value = cfg.redMin;
      });
    }
    function ensureBar(show) {
      if (!bar) {
        bar = document.createElement('span');
        bar.id = 'csw-bar';
        bar.innerHTML = '<button type="button" class="csw-need"></button>';
        needBtn = bar.querySelector('button');
        const stop = (e) => { e.stopPropagation(); };
        bar.addEventListener('mousedown', stop);
        bar.addEventListener('click', stop);
        needBtn.addEventListener('click', (e) => { e.preventDefault(); openNext(); });
      }
      const h = A.header();
      if (MG) {                          // baris sendiri di atas daftar chat
        if (h && h.nextSibling !== bar) h.after(bar);
        bar.style.cssText = 'align-self:flex-start;margin:2px 12px 6px;';
        show = show && needN > 0;
      } else if (h && h.parentNode) {
        if (bar.parentNode !== h.parentNode || bar.previousSibling !== h) h.parentNode.insertBefore(bar, h.nextSibling);
        if (h.parentNode.getAttribute('data-csw-row') !== '1') h.parentNode.setAttribute('data-csw-row', '1');
        bar.classList.remove('csw-float');
      } else if (bar.parentNode !== document.body) {
        document.body.appendChild(bar);
        bar.classList.add('csw-float');
      }
      const d = show ? '' : 'none';
      if (bar.style.display !== d) bar.style.display = d;
    }
    function setText(el, v) { if (el && el.textContent !== v) el.textContent = v; }
    function updateBar(need, red, arch, ordered, dir) {
      archN = arch;
      const cls = 'csw-need' + (red ? ' red' : '');
      if (needBtn.className !== cls) needBtn.className = cls;
      setText(needBtn, `⚠ ${need} Waiting`);
      const d = need ? '' : 'none';                     // 0 -> disembunyikan
      if (needBtn.style.display !== d) needBtn.style.display = d;
      needBtn.title = `${red} merah (≥ ${cfg.redMin} mnt), ${need - red} biru.\nKlik: buka chat yang paling lama menunggu.`
        + '\nUrutan jam masuk ke CS: ' + (ordered ? (dir > 0 ? 'Oldest (terlama di atas)' : 'Newest (terbaru di atas)')
          : MG ? 'ikut setelan Sort panel MEGA' : 'tidak aktif' + (SITE === 'text' ? ' (daftar sedang digulir / belum semua tampil)' : ''));
      natFill();
    }

    // ---------- aksi ----------
    function openNext() {
      const list = A.items().filter((it) => it.mine !== false && !it.archived && !it.replied && st[it.id] && st[it.id].w)
        .sort((a, b) => st[a.id].w - st[b.id].w);
      if (!list.length) return;
      (list.find((x) => !x.open) || list[0]).clickEl.click();
    }
    let orderOn = false;                 // urutan script sedang dipakai (scan terakhir)
    // Alt+↑/↓: urutan layar dari hasil pindai terakhir; sesudah pindah, pemindai ditahan sebentar supaya aplikasi menggambar dulu
    let lastItems = [], navAt = 0, holdUntil = 0;
    const isOpen = (it) => MG ? MG.S.cur === it.cid : location.pathname.includes('/' + it.id)
      || (SITE === 'text' && (it.clickEl.getAttribute('aria-current') === 'page' || /message-list-item--active/.test(String(it.el.className))));
    altNav = (e) => {
      if (!e.altKey || e.ctrlKey || e.shiftKey || e.metaKey || (e.key !== 'ArrowUp' && e.key !== 'ArrowDown')) return;
      if (!orderOn) return;                // urutan asli -> shortcut bawaan saja
      const live = lastItems.filter((it) => it.wrap.isConnected && it.wrap.style.display !== 'none');
      if (!live.length) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      const now = Date.now();
      if ((!MG || e.repeat) && now - navAt < 120) return;        // tombol ditahan: maks 1 pindah / 120 ms
      const dom = new Map(live.map((it, k) => [it, k]));
      const ord = (it) => { const o = it.wrap.style.order; return o === '' ? dom.get(it) : +o; };
      // 2.2.1 MEGA: urutan = posisi di layar (paling atas ke paling bawah)
      const atas = MG && new Map(live.map((it) => [it, it.wrap.getBoundingClientRect().top]));
      const list = MG ? live.slice().sort((a, b) => atas.get(a) - atas.get(b)) : live.slice().sort((a, b) => (a.wrap.parentElement === b.wrap.parentElement ? ord(a) - ord(b) : 0) || dom.get(a) - dom.get(b));
      const i = list.findIndex(isOpen), up = e.key === 'ArrowUp';
      const j = i < 0 ? (up ? list.length - 1 : 0) : i + (up ? -1 : 1);
      if (j < 0 || j >= list.length || j === i) return;    // ujung daftar: diam (seperti bawaan)
      navAt = now;
      holdUntil = now + 600;
      list[j].clickEl.click();
      try { list[j].wrap.scrollIntoView({ block: 'nearest' }); } catch (x) { /* */ }
    };
    const archSeen = new Map(), tried = new Map();
    async function runClose(ids, manual) {
      if (busy) return;
      let cands = A.items().filter((it) => isDone(it) && (manual || AUTO_BUKA || !it.open));
      if (ids) cands = cands.filter((it) => ids.includes(it.id));
      if (!cands.length) return;
      if (manual && !window.confirm(`Tutup ${cands.length} chat yang sudah Archived dari daftar?`)) return;
      busy = true;
      let ok = 0, miss = 0;
      try {
        const fresh = A.items();                              // baca ulang tepat sebelum menutup
        const sel = cands.map((c) => fresh.find((x) => x.id === c.id))
          .filter((it) => it && isDone(it) && (manual || AUTO_BUKA || !it.open));
        const now = Date.now();
        sel.forEach((it) => tried.set(it.id, now));
        if (A.closeMany) {                                    // Text: sekali buang dari memori daftar
          A.closeMany(sel);
          await sleep(1500);
          const ids = new Set(sel.map((it) => it.id));
          miss = A.items().filter((x) => ids.has(x.id)).length;
          ok = sel.length - miss;
        } else {                                              // LiveChat: klik ✕ per chat
          for (const it of sel) {
            if (await A.close(it)) { ok++; log('ditutup', it.name, it.text); } else miss++;
            await sleep(200);
          }
        }
      } finally { busy = false; }
      if (ok) closeMiss = false;
      if (miss && !ok) closeMiss = true;
      if (miss && manual && !ok) {
        window.alert(SITE === 'text'
          ? 'Chat Archived belum bisa dibersihkan dari daftar Text (tampilan aplikasi mungkin berubah). Kabari admin.'
          : 'Tombol tutup chat belum dikenali di halaman ini.\n'
            + 'Arahkan mouse ke chat Archived, klik kanan > Inspect, lalu kirim HTML-nya supaya bisa ditambahkan.');
      }
      schedule();
    }
    function autoTick(items, now) {
      if (!cfg.auto || busy) return;
      const retry = SITE === 'text' ? 60000 : 5000;
      const due = items.filter((it) => it.mine !== false && isDone(it) && (AUTO_BUKA || !it.open)
        && now - (archSeen.get(it.id) || now) >= (it.open ? AUTO_JEDA_BUKA : AUTO_JEDA) && now - (tried.get(it.id) || 0) > retry)
        .map((it) => it.id);
      if (due.length) runClose(due, false);
    }

    // ---------- penanda (titik sebelum nama + chip timer di samping jam) ----------
    const marked = new Map();                 // id -> [elemen bertanda] (dibersihkan kalau ganti / tidak perlu lagi)
    const posSeen = new WeakSet();
    function mark(it, col, lab) {
      const els = [];
      if (col) {
        if (it.nameEl) { setAttr(it.nameEl, 'data-csw-dot', col); els.push(it.nameEl); }
        const t = it.ageEl;                // tanpa label jam (mouse di atas chat) -> tanpa chip, warna tetap
        if (t) {
          if (!t.hasAttribute('data-csw-hide')) {      // ukuran & posisi kanan = label jam bawaan (diukur sebelum disembunyikan)
            const fs = getComputedStyle(t).fontSize;
            if (parseFloat(fs) > 0) it.el.style.setProperty('--csw-fs', fs);
            const r = Math.round(it.el.getBoundingClientRect().right - t.getBoundingClientRect().right);
            if (r >= 0 && r < 80) it.el.style.setProperty('--csw-r', r + 'px');
            t.setAttribute('data-csw-hide', '1');
          }
          els.push(t);
          if (!posSeen.has(it.el)) {         // dicek sekali per elemen (getComputedStyle tiap detik = berat)
            posSeen.add(it.el);
            if (getComputedStyle(it.el).position === 'static') it.el.style.position = 'relative';
          }
        }
        setAttr(it.el, 'data-csw-t', t ? lab : '');
      } else setAttr(it.el, 'data-csw-t', '');
      for (const e of marked.get(it.id) || []) {
        if (els.includes(e)) continue;
        e.removeAttribute('data-csw-dot'); e.removeAttribute('data-csw-hide');
      }
      if (els.length) marked.set(it.id, els); else marked.delete(it.id);
    }
    function lum(c) {                     // terang warna "rgb(a)" 0..1, null kalau transparan
      const m = (c || '').match(/rgba?\(([\d.]+)[, ]+([\d.]+)[, ]+([\d.]+)(?:[,/ ]+([\d.]+))?/);
      if (!m || (m[4] !== undefined && +m[4] < 0.5)) return null;
      return (0.2126 * m[1] + 0.7152 * m[2] + 0.0722 * m[3]) / 255;
    }
    const DK = { at: 0, v: false };
    function isDark() {                   // warna latar dicek paling cepat tiap 10 dtk (class tema tetap langsung)
      const cl = document.body.className + ' ' + document.documentElement.className;
      if (/\blc-dark-theme\b/.test(cl)) return true;
      if (/\blc-light-theme\b/.test(cl)) return false;
      if (Date.now() - DK.at < 10000) return DK.v;
      DK.at = Date.now();
      DK.v = false;
      for (let e = A.header() || A.orderBox() || document.body; e; e = e.parentElement) {
        const l = lum(getComputedStyle(e).backgroundColor);
        if (l !== null) { DK.v = l < 0.4; break; }
      }
      return DK.v;
    }

    // ---------- 1.5.0: centang auto reply di samping nama chat (LiveChat) ----------
    function arBox(it) {
      if (!AR || !it.nameEl) return;
      let b = MG ? it.nameEl.querySelector('.csw-ar') : it.nameEl.nextElementSibling;
      if (!b || !b.classList.contains('csw-ar')) {
        b = document.createElement('span');
        b.className = 'csw-ar';
        b.setAttribute('role', 'checkbox');
        b.tabIndex = 0;
        const stop = (e) => { e.stopPropagation(); };
        ['mousedown', 'mouseup', 'pointerdown', 'pointerup', 'keydown'].forEach((t) => b.addEventListener(t, stop));
        b.addEventListener('click', (e) => {
          e.preventDefault(); e.stopPropagation();
          AR.toggle(b.dataset.id, b.dataset.name);
          arFill(b);
        });
        if (MG) it.nameEl.prepend(b); else it.nameEl.after(b);
      }
      if (b.dataset.id !== it.id) b.dataset.id = it.id;
      if (b.dataset.name !== it.name) b.dataset.name = it.name;
      arFill(b);
    }
    function arFill(b) {
      const on = AR.isTracked(b.dataset.id, b.dataset.name);
      setAttr(b, 'aria-checked', on ? 'true' : 'false');
      setAttr(b, 'data-off', AR.isOn() ? '' : '1');
      const t = on ? (AR.isOn() ? 'Auto reply AKTIF buat chat ini (klik buat matiin)'
        : 'Dicentang, tapi saklar utama Auto Reply lagi mati (tombol 🤖 di menu kiri)')
        : 'Klik buat aktifin auto reply di chat ini';
      if (b.title !== t) b.title = t;
    }

    // ---------- 1.4.0: sapa chat yang di daftar muncul "Transferred - by ..." ----------
    const trSeen = new Map();             // id -> teks transfer terakhir yang sudah dilihat
    let firstScan = true;                 // scan pertama cuma mencatat (biar chat lama ga ikut disapa)
    function sapaTransfer(it) {
      if (!SAPA || !it.transfer || it.archived) return;
      if (trSeen.get(it.id) === it.text) return;
      trSeen.set(it.id, it.text);
      if (firstScan || it.age > SAPA_DOM_MAX) return;
      SAPA.fromDom(it.id);
    }

    // ---------- inti: baca daftar ----------
    function scan() {
      const now = Date.now();
      const items = A.items();
      const box = A.orderBox();
      setAttr(document.documentElement, 'data-csw-dark', isDark() ? '1' : '');
      setAttr(document.documentElement, 'data-csw-site', SITE);
      const listOn = items.length > 0 || !!box;
      let need = 0, red = 0, arch = 0;
      for (const it of items) {
        const ageMs = it.age * 1000;
        let r = st[it.id];
        if (!r) r = st[it.id] = { e: now - ageMs, w: 0, s: now, t: 0 };
        if (it.typing) {                                   // member sedang mengetik: ikon & teks terakhir tertutup -> catatan
          if (r.tx) { it.text = r.tx; it.transfer = TRF_RE.test(r.tx); if (ARCH_RE.test(r.tx)) it.archived = true; }
          if (!it.fromStore) it.replied = !!r.rp;
        } else { r.tx = it.text; r.rp = it.replied ? 1 : 0; }
        if (it.transfer && !r.t) { r.e = now - ageMs; r.tr = 1; }   // jam transfer = jam masuk ke CS
        sapaTransfer(it);
        r.t = it.transfer ? 1 : 0;
        r.s = now;
        it.entry = r.e;
        it.trf = !!r.tr;
        const needs = it.mine !== false && !it.archived && !it.replied;   // di luar My chats -> tanpa tanda
        let col = '', lab = '';
        if (needs && it.typing) {
          // member lagi ngetik: tanpa tanda, tidak masuk Waiting, catatan timer tidak diubah
        } else if (needs) {
          // waktu tunggu = umur PESAN TERAKHIR. Pesan baru atau label ga cocok lagi dengan hitungan sendiri -> mulai dari label.
          const win = ageWin(it.ageEl), cur = (now - r.w) / 1000;
          const off = win && (cur < win.lo - 5 || cur > win.hi + win.slack);
          if (it.lastTs) r.w = Math.min(now, it.lastTs);   // jam pesan terakhir persis dari memori aplikasi
          else if (!r.w || r.lt !== it.text || off) r.w = now - ageMs;
          r.lt = it.text;
          const sec = (now - r.w) / 1000;
          col = cfg.red && sec >= cfg.redMin * 60 ? 'red' : cfg.blue ? 'blue' : '';
          lab = '⏳ ' + fmt(sec);
          if (col) need++;
          if (col === 'red') red++;
        } else { r.w = 0; r.lt = ''; }
        setAttr(it.el, 'data-csw', col);
        mark(it, col, lab);
        if (!it.archived) arBox(it);
        else if (MG) { const b = it.nameEl && it.nameEl.querySelector('.csw-ar'); if (b) b.remove(); }
        else if (it.nameEl && it.nameEl.nextElementSibling && it.nameEl.nextElementSibling.classList.contains('csw-ar'))
          it.nameEl.nextElementSibling.remove();   // 1.7.3: chat udah Archived -> centang auto reply dibuang
        if (it.mine !== false && isDone(it)) {
          arch++;
          if (!archSeen.has(it.id)) archSeen.set(it.id, now);
        } else archSeen.delete(it.id);
      }
      if (items.length) firstScan = false;
      const dir = A.sortDir();
      let ordered = false;
      if (box && dir && items.length && A.canOrder(box, items)) { applyOrder(box, items, dir); ordered = true; }
      else clearOrder(box);
      if (MG) {                            // 2.0.0: urutan daftar chat, dipilih di Setting CS > Daftar chat
        const L = cfg.urut === 'nunggu' ? items.filter((it) => it.lastTs && !it.archived && !it.replied).sort((a, b) => a.lastTs - b.lastTs)
          : cfg.urut === 'mega' ? [] : items.filter((it) => !it.archived).sort((a, b) => cfg.urut === 'baru' ? b.masuk - a.masuk || b.cid - a.cid : a.masuk - b.masuk || a.cid - b.cid);   // 2.4.2: 'baru' = yang baru masuk di atas   // 2.2.0: urut jam masuk, dibalas pun tetap di tempatnya
        for (const it of items) {
          const i = L.indexOf(it), v = i < 0 ? '' : String(i - 1000);
          if (it.wrap.style.order !== v) it.wrap.style.order = v;
        }
        ordered = L.length > 0;
      }
      orderOn = ordered;
      lastItems = items;
      needN = need;
      ensureBar(listOn);
      if (listOn) updateBar(need, red, arch, ordered, dir);
      save(now);
      autoTick(items, now);
    }

    let tmr = 0;
    function schedule() {
      if (tmr) return;
      const wait = Math.max(300, holdUntil - Date.now());   // sesudah Alt + ↑/↓ tunggu aplikasi selesai menggambar
      tmr = setTimeout(() => { tmr = 0; try { scan(); } catch (e) { console.error('[CS Inbox]', e); } }, wait);
    }
    let natRaf = 0;
    const listRoot = () => (MG ? byId('list') : SITE === 'text' ? TX.root() : document.getElementById('chats-list-column'));
    const mo = new MutationObserver((muts) => {
      for (const m of muts) {
        if (bar && (m.target === bar || bar.contains(m.target))) continue;
        if (nat && (m.target === nat || nat.contains(m.target))) continue;
        if (!natRaf && !(nat && nat.isConnected)) natRaf = requestAnimationFrame(() => { natRaf = 0; try { natInject(); } catch (e) { console.error('[CS Inbox]', e); } });
        // pindai hanya kalau perubahan ada di daftar chat (panel pesan, mengetik, dll. tidak); lainnya cukup tiap 1 dtk
        const lr = listRoot();
        if (!lr || lr.contains(m.target)) { schedule(); return; }
      }
    });
    mo.observe(document.body, { childList: true, subtree: true, characterData: true });
    onStop(() => mo.disconnect());
    setInterval(schedule, 1000);
    schedule();
    log('aktif di', SITE);
  }

  if (SITE === 'ug' || SITE === 'worker') { /* panel UG / worker: daftar chat ga ada */ }
  else if (document.readyState === 'loading') on(document, 'DOMContentLoaded', initInbox, { once: true });
  else { initInbox(); if (MG) { try { initDesk(); } catch (e) { console.error('[CS MEGA] layar baru gagal:', e); } } }
  } // akhir APP

  // file ini dipanggil sama tombol Update cuma buat ngambil APP versi barunya (bagian di bawah ga jalan)
  if (typeof __HOT__ === 'object' && __HOT__) { __HOT__.APP = APP; __HOT__.VERSION = VERSION; return; }

  // #####################################################################
  // UPDATER: tombol Update -> download versi baru -> copot versi lama -> pasang versi baru. Tanpa refresh.
  // #####################################################################
  const K_UPD = 'upd.cache';
  const lg = (...a) => console.log('%c[Update]', 'color:#7c3aed;font-weight:bold', ...a);
  const PWIN = typeof unsafeWindow !== 'undefined' ? unsafeWindow : window;
  const cmpVer = (a, b) => {
    const x = String(a).split('.').map((n) => parseInt(n, 10) || 0), y = String(b).split('.').map((n) => parseInt(n, 10) || 0);
    for (let i = 0; i < Math.max(x.length, y.length); i++) { const d = (x[i] || 0) - (y[i] || 0); if (d) return d > 0 ? 1 : -1; }
    return 0;
  };
  // baca file versi baru TANPA menjalankan isinya, ambil APP-nya aja
  function unpack(code) {
    if (!/==UserScript==/.test(code)) throw new Error('file bukan userscript (link salah?)');
    const ver = (code.match(/@version\s+(\S+)/) || [])[1];
    if (!ver) throw new Error('@version ga ketemu');
    const h = {};
    new Function('GM_getValue', 'GM_setValue', 'GM_listValues', 'GM_deleteValue', 'unsafeWindow', 'GM_xmlhttpRequest', 'GM_registerMenuCommand', 'GM_info', '__HOT__',
      code + '\n//# sourceURL=cs-helper-v' + ver + '.user.js')(
      GM_getValue, GM_setValue, GM_listValues, GM_deleteValue, PWIN, GM_xmlhttpRequest, GM_registerMenuCommand, { script: { version: ver } }, h);
    if (typeof h.APP !== 'function') throw new Error('format file beda (harus versi 1.7.0 ke atas)');
    return h;
  }
  // 2.1.1: dulu lewat GM_xmlhttpRequest ke raw (kadang nyangkut & cache GitHub sampai 5 menit).
  // Klik tombol -> GitHub API dulu (langsung versi terbaru). Cek diam-diam -> raw dulu (API dibatasi 60x / jam per internet).
  const UPDATE_API = 'https://api.github.com/repos/stevenkwok07/cs-helper/contents/cs-helper-mega.user.js?ref=main';
  async function ambil(url, headers, ms) {
    const c = new AbortController(), t = window.setTimeout(() => c.abort(), ms);
    try {
      const r = await window.fetch(url + (url.includes('?') ? '&' : '?') + 't=' + Date.now(), { headers, cache: 'no-store', credentials: 'omit', signal: c.signal });
      if (r.status !== 200) throw new Error('GitHub HTTP ' + r.status);
      return await r.text();
    } catch (e) { throw e.name === 'AbortError' ? new Error('GitHub kelamaan jawab') : e; } finally { window.clearTimeout(t); }
  }
  async function fetchCode(klik) {
    const api = () => ambil(UPDATE_API, { Accept: 'application/vnd.github.raw' }, 8000), raw = () => ambil(UPDATE_URL, {}, 8000);
    const urut = klik ? [api, raw] : [raw, api];
    try { return await urut[0](); } catch (e) { return urut[1](); }
  }

  const env = { tabId: Math.random().toString(36).slice(2), sock: null, version: VERSION, stop: null };
  const U = { st: 'idle', ver: '', msg: '', h: null, code: '' };

  async function check(klik) {
    if (U.st === 'checking' || U.st === 'applying') return;
    U.st = 'checking';
    try {
      const code = await fetchCode(klik);
      const h = unpack(code);
      if (cmpVer(h.VERSION, env.version) > 0) Object.assign(U, { st: 'avail', ver: h.VERSION, h, code });
      else U.st = 'latest';
    } catch (e) {
      Object.assign(U, { st: 'error', msg: e.message });
      lg('Gagal cek update:', e.message);
    }
  }
  function run(fn) {
    env.stop = null;
    try { fn(env); return true; } catch (e) {
      console.error('[Update] script gagal jalan:', e);
      if (env.stop) env.stop();   // copot sisa yang udah sempat kepasang
      return false;
    }
  }
  function apply() {
    if (U.st !== 'avail') return;
    U.st = 'applying';
    const oldFn = curFn, oldVer = env.version;
    if (env.stop) env.stop();                      // 1) copot versi lama sampai bersih
    if (run(U.h.APP)) {                            // 2) pasang versi baru
      curFn = U.h.APP;
      env.version = U.ver;
      GM_setValue(K_UPD, { ver: U.ver, code: U.code });   // dipakai juga waktu halaman dibuka lagi
      lg(`Update ke v${U.ver} tanpa refresh`);
      toast(`✅ Script ke-update ke v${U.ver} (tanpa refresh)`);
      U.st = 'latest';
    } else {                                       // versi baru error -> balik ke versi lama
      run(oldFn);
      env.version = oldVer;
      Object.assign(U, { st: 'error', msg: 'versi baru error, balik ke versi lama' });
      toast(`⚠️ v${U.ver} error, tetap pakai v${oldVer}. Cek Console (F12).`);
    }
  }
  env.updClick = async () => {
    if (U.st !== 'avail') await check(true);
    if (U.st === 'avail') apply();
    else if (U.st === 'latest') toast(`✅ Sudah versi terbaru (v${env.version})`);
    else if (U.st === 'error') toast(`⚠️ Gagal cek update: ${U.msg}`);
  };
  env.updLabel = () => ({
    checking: 'Ngecek update...',
    applying: 'Masang update...',
    avail: `v${env.version} → v${U.ver} tersedia`,
    error: `v${env.version} · gagal cek`,
  }[U.st] || `Versi v${env.version}`);
  env.updBtn = () => (U.st === 'avail' ? `Update ke v${U.ver}` : 'Cek update');
  env.updBusy = () => U.st === 'checking' || U.st === 'applying';
  env.updAvail = () => U.st === 'avail';

  let box = null;
  function toast(msg) {
    if (box) box.remove();
    box = document.createElement('div');
    box.textContent = msg;
    box.style.cssText = 'position:fixed;right:16px;bottom:16px;z-index:2147483647;background:#1f2229;color:#eee;'
      + 'font:600 12px system-ui,sans-serif;padding:10px 14px;border-radius:8px;box-shadow:0 4px 16px #0008;max-width:360px';
    (document.body || document.documentElement).appendChild(box);
    const b = box;
    window.setTimeout(() => { b.remove(); if (box === b) box = null; }, 5000);
  }

  // ---------- mulai ----------
  // 2.0.0: @match "*/transaction*" juga kena web lain -> di luar LiveChat/Text script cuma jalan kalau ini halaman panel UG
  let curFn = APP;
  function boot() {
    // kalau tadi udah pernah update lewat tombol & versinya lebih baru dari yang terpasang -> pakai itu
    const cache = GM_getValue(K_UPD, null);
    if (cache && cache.code && cmpVer(cache.ver, VERSION) > 0) {
      try { curFn = unpack(cache.code).APP; env.version = cache.ver; } catch (e) { lg('Versi simpanan rusak, pakai versi terpasang', e); }
    } else if (cache) GM_setValue(K_UPD, null);
    if (!run(curFn) && curFn !== APP) {
      lg('Versi simpanan error, balik ke versi terpasang');
      GM_setValue(K_UPD, null);
      curFn = APP;
      env.version = VERSION;
      run(APP);
    }
    lg(`v${env.version} jalan`);

    // cek diam-diam berkala; kalau ada versi baru tombol Update jadi ungu (atau langsung dipasang kalau AUTO_UPDATE)
    const autoCheck = async () => { await check(); if (AUTO_UPDATE && U.st === 'avail') apply(); };
    window.setTimeout(autoCheck, 15000);
    window.setInterval(autoCheck, CEK_MENIT * 60000);
    GM_registerMenuCommand('🔄 Update script sekarang', () => env.updClick());
    GM_registerMenuCommand('🔗 Atur alamat panel UG', askPanelUrl);
  }
  if (/(^|\.)chatmegagroup\.com$/i.test(location.hostname)) {
    // MEGA: tunggu panel login & daftar chat pertama diterima, baru jalan. Loader + file lengkap ke-install dua-duanya -> cuma satu yang jalan.
    const siap = () => { try { return new PWIN.Function('try{return !!(S&&S.me&&S.snap1)}catch(e){return false}')(); } catch (e) { return false; } };
    const iv = window.setInterval(() => {
      if (!document.body || !siap()) return;
      window.clearInterval(iv);
      if (PWIN.__csHelperMega) return;
      PWIN.__csHelperMega = true;
      boot();
    }, 300);
  }
  else if (location.hostname === '127.0.0.1') {   // halaman worker bridge.py
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot, { once: true }); else boot();
  }
  else {
    let ok = false;
    const go = () => { if (!ok && document.getElementById('lahanat_member')) { ok = true; boot(); } };
    document.addEventListener('DOMContentLoaded', go, { once: true });
    window.addEventListener('load', () => { go(); window.setTimeout(go, 3000); }, { once: true });
  }
})();
