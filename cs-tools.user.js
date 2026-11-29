// ==UserScript==
// @name         CS Tools + Bank Helper
// @namespace    http://tampermonkey.net/
// @version      2026.11.30.4
// @description  CS Tools di Account Listing + Bank Helper (Tambah / Ganti / Perbaiki rekening). Panel punya 2 pegangan resize (tengah = lebar tombol, pojok = split view) + tombol Turun (tombol yang ketutup turun ke bawah) + 🧩 pilih tombol yang tampil, di-zoom (A-/A+), dikecilin (mini), dan Update tanpa refresh.
// @author       You
// @include      *account_listing*
// @icon         https://www.google.com/s2/favicons?sz=64&domain=ug-admin4.com
// @grant        GM_xmlhttpRequest
// @grant        GM_getValue
// @grant        GM_setValue
// @grant        GM_registerMenuCommand
// @grant        unsafeWindow
// @connect      raw.githubusercontent.com
// @noframes
// @updateURL    https://raw.githubusercontent.com/stevenkwok07/cs-helper/main/cs-tools.user.js
// @downloadURL  https://raw.githubusercontent.com/stevenkwok07/cs-helper/main/cs-tools.user.js
// ==/UserScript==

// =====================================================================
// CARA REVISI: edit file ini di GitHub, NAIKIN @version di atas (mis. 2026.11.30 -> 2026.11.30.1), commit.
// Semua komputer tinggal klik tombol 🔄 di panel CS Tools. Ga perlu refresh.
// =====================================================================

(function () {
    'use strict';
    // Link RAW file ini di GitHub (samain dengan @updateURL di atas)
    const UPDATE_URL = 'https://raw.githubusercontent.com/stevenkwok07/cs-helper/main/cs-tools.user.js';
    const CEK_MENIT = 10;        // cek diam-diam tiap X menit; kalau ada versi baru, tombol 🔄 nyala ungu
    const AUTO_UPDATE = false;   // true = versi baru langsung dipasang sendiri tanpa klik

    const VERSION = (typeof GM_info !== 'undefined' && GM_info && GM_info.script && GM_info.script.version) || '0';

    // #####################################################################
    // APP = seluruh isi script. Bisa dicopot (stop) & dipasang ulang versi baru tanpa refresh.
    // #####################################################################
    function APP(env) {

    const PW = typeof unsafeWindow !== 'undefined' ? unsafeWindow : window;   // window asli halaman

    // semua yang dipasang dicatat, biar pas update bisa dicopot bersih (ga dobel)
    let stopped = false;
    const CLEAN = [];
    const onStop = (fn) => CLEAN.push(fn);
    const on = (target, type, fn, opt) => { target.addEventListener(type, fn, opt); onStop(() => target.removeEventListener(type, fn, opt)); };
    env.stop = () => {
        if (stopped) return;
        stopped = true;
        for (const f of CLEAN.reverse()) { try { f(); } catch (e) { console.error('[CS Tools] stop:', e); } }
    };


    // =========================
    // CEGAH DUPLIKAT BOX
    // =========================
    if (document.getElementById("autoBox")) return;

    const FOCUS_USERNAME_KEY = "csToolsFocusUsernameAfterAction";

    async function focusUsernameInput() {
        for (let attempt = 0; attempt < 30; attempt++) {
            const selectors = [
                "#user_account_number",
                "input[name*='username' i]",
                "input[id*='username' i]",
                "input[placeholder*='username' i]"
            ];
            let input = selectors
                .flatMap(selector => Array.from(document.querySelectorAll(selector)))
                .find(element => element.getClientRects().length && !element.disabled);

            if (!input) {
                const usernameLabel = Array.from(document.querySelectorAll("label"))
                    .find(label => /username/i.test(label.textContent || ""));
                if (usernameLabel) {
                    input = usernameLabel.control ||
                        (usernameLabel.htmlFor && document.getElementById(usernameLabel.htmlFor)) ||
                        usernameLabel.parentElement?.querySelector("input:not([type='hidden'])");
                }
            }

            if (input?.getClientRects().length && !input.disabled) {
                input.focus();
                const end = input.value.length;
                if (typeof input.setSelectionRange === "function") {
                    input.setSelectionRange(end, end);
                }
                sessionStorage.removeItem(FOCUS_USERNAME_KEY);
                return true;
            }

            await new Promise(resolve => setTimeout(resolve, 250));
        }
        return false;
    }

    if (sessionStorage.getItem(FOCUS_USERNAME_KEY) === "1") {
        setTimeout(() => { focusUsernameInput(); }, 300);
    }

    // =========================
    // AUTO CONFIRM OK
    // =========================
    const origConfirm = PW.confirm;
    PW.confirm = () => true;
    onStop(() => { PW.confirm = origConfirm; });

    // =========================
    // FLOATING BOX
    // =========================
    const box = document.createElement("div");

    box.id = "autoBox";

    box.style = `
        position:fixed;
        top:420px;
        left:20px;
        z-index:99999;
        background:#1e1e1e;
        padding:12px;
        border-radius:8px;
        color:white;
        width:1120px;
        min-width:330px;
        max-width:calc(100vw - 8px);
        box-sizing:border-box;
        font-size:13px;
        box-shadow:0 0 10px rgba(0,0,0,.5);
        font-family:Arial;
        overflow:hidden;
    `;

    // =========================
    // HTML BOX
    // =========================
    box.innerHTML = `
      <div id="autoBoxInner">

        <!-- STYLE (ditaruh di dalam box supaya ikut ke jendela Pop Out) -->
        <style>
            #autoBox .cs-hbtns{display:flex;gap:4px;flex-wrap:nowrap;flex-shrink:0}
            #autoBox .cs-hb{border:none;background:#455a64;color:white;border-radius:4px;cursor:pointer;padding:4px 8px;font-size:12px;white-space:nowrap}
            #autoBox .cs-hb:hover{filter:brightness(1.2)}
            #autoBox .cs-hb.upd-on{background:#7c3aed;font-weight:bold}
            #autoBox .cs-hb:disabled{opacity:.6;cursor:wait}
            #autoBox.mini #autoBoxBody{display:none}
            #autoBox.mini #autoBoxHeader{margin-bottom:0 !important}
            /* ukuran tombol tetap normal: kalau panel dikecilin, yang ga muat ketutup (bukan mengecil / turun baris) */
            #mainMenu{flex-wrap:nowrap;gap:8px;overflow:hidden}
            #mainMenu button{flex:1 1 0;min-width:0;padding:10px 6px;border:none;border-radius:6px;color:white;cursor:pointer;font-weight:bold;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
            /* 2 pegangan resize: tengah kanan = lebar tombol, pojok kanan bawah = potong panel (split view) */
            #autoBox .cs-grip{position:absolute;z-index:2;background:#607d8b;opacity:.55;border-radius:3px;touch-action:none}
            #autoBox .cs-grip:hover,#autoBox .cs-grip.drag{opacity:1;background:#80cbc4}
            #autoBox .cs-grip-mid{right:2px;top:50%;width:6px;height:34px;margin-top:-17px;cursor:ew-resize}
            #autoBox .cs-grip-corner{right:2px;bottom:2px;width:12px;height:12px;cursor:nwse-resize;border-radius:0 0 6px 0;
                background:linear-gradient(135deg,transparent 50%,#607d8b 50%)}
            #autoBox .cs-grip-corner:hover,#autoBox .cs-grip-corner.drag{background:linear-gradient(135deg,transparent 50%,#80cbc4 50%)}
            #autoBox.pip .cs-grip,#autoBox.mini .cs-grip-mid,#autoBox.wrap .cs-grip-mid{display:none}
            /* mode Turun: tombol yang ga muat turun ke baris bawah, ukuran tetap normal */
            #autoBox.wrap #autoBoxBody{width:auto !important}
            #autoBox.wrap #mainMenu{flex-wrap:wrap}
            #autoBox.wrap #mainMenu button{flex:1 0 auto;padding:10px}
            #autoBox.wrap #bankBox .bk-top,#autoBox.wrap #bankBox .bk-sec{flex-wrap:wrap}
            #autoBox.wrap #bankBox .bk-f.wide{min-width:200px}
            #csFoot{display:flex;justify-content:flex-start;margin-top:8px}
            #autoBox.mini #csFoot{display:none}
            #btnWrap{border:1px solid #455a64;background:#263238;color:#cfd8dc;border-radius:4px;cursor:pointer;padding:3px 10px;font-size:11px;white-space:nowrap}
            #btnWrap:hover{filter:brightness(1.3)}
            #pickList label{display:flex;align-items:center;gap:6px;padding:7px 10px;border-radius:6px;background:#263238;cursor:pointer;white-space:nowrap;font-size:12px;user-select:none}
            #pickList label.off{opacity:.45}
            #pickList input{margin:0;cursor:pointer}
            #autoBox.wrap #btnWrap{background:#1e88e5;border-color:#1e88e5;color:#fff;font-weight:bold}
            #bankBox{overflow:hidden}
            #bankBox .bk-top{display:flex;align-items:center;gap:10px;margin-bottom:10px;flex-wrap:nowrap}
            #bk-member{font-weight:bold;color:#80cbc4;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:260px}
            #bankBox .bk-tabs{display:flex;gap:6px;flex:1 0 auto;min-width:300px}
            #bankBox .bk-tabs button{flex:1;padding:8px;border:0;border-radius:6px;background:#37474f;color:#eceff1;cursor:pointer;font-weight:bold;white-space:nowrap}
            #bankBox .bk-tabs button.on{background:#009688;color:#fff}
            #bankBox .bk-reload{background:none;border:0;color:#9e9e9e;cursor:pointer;font-size:12px;white-space:nowrap}
            #bankBox .bk-sec{display:none;gap:8px;align-items:flex-end;flex-wrap:nowrap}
            #bankBox .bk-sec.on{display:flex}
            #bankBox .bk-f{display:flex;flex-direction:column;flex:1 0 0;min-width:150px}
            #bankBox .bk-f.wide{flex:2 0 0;min-width:260px}
            #bankBox .bk-f.type{flex:0 0 auto;min-width:0}
            #bankBox label{font-size:11px;color:#9e9e9e;margin-bottom:3px}
            #bankBox select,#bankBox input{width:100%;height:36px;padding:0 8px;border:1px solid #455a64;border-radius:6px;background:#111;color:#fff;box-sizing:border-box;font-size:13px}
            #bankBox .bk-upper{text-transform:uppercase}
            #bankBox .bk-type{display:flex;gap:4px}
            #bankBox .bk-type button{height:36px;padding:0 10px;border:1px solid #455a64;border-radius:6px;background:#111;color:#cfd8dc;cursor:pointer;font-size:12px;white-space:nowrap}
            #bankBox .bk-type button.on{background:#1e88e5;border-color:#1e88e5;color:#fff;font-weight:bold}
            #bankBox .bk-type button[hidden]{display:none}
            #bankBox .bk-go{flex:0 0 auto;height:36px;padding:0 18px;border:0;border-radius:6px;background:#009688;color:#fff;font-weight:bold;cursor:pointer}
            #bk-status{margin-top:8px;font-size:12px;color:#a5d6a7;min-height:16px}
        </style>

        <!-- HEADER (tarik buat geser, double-click buat reset posisi & ukuran) -->
        <div id="autoBoxHeader" title="Tarik untuk geser · Double-click untuk reset posisi & ukuran" style="
            display:flex;
            justify-content:space-between;
            align-items:center;
            gap:8px;
            margin-bottom:10px;
            cursor:move;
            user-select:none;
        ">

            <div style="font-weight:bold;font-size:14px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;min-width:0;">
                ⚡️ CS Tools <span id="csVer" style="font-size:10px;color:#9e9e9e;font-weight:normal;"></span>
            </div>

            <div class="cs-hbtns">
                <button id="btnCancel" class="cs-hb" style="background:#ff4d4f;display:none;">✖ Cancel</button>
                <button id="btnPick" class="cs-hb" title="Pilih tombol yang ditampilkan">🧩 Tombol</button>
                <button id="btnZoomOut" class="cs-hb" title="Perkecil isi panel">A−</button>
                <button id="btnZoomIn" class="cs-hb" title="Perbesar isi panel">A+</button>
                <button id="btnMini" class="cs-hb" title="Kecilkan / tampilkan panel">➖</button>
                <button id="btnUpdate" class="cs-hb" title="Cek update">🔄</button>
                <button id="btnPopout" class="cs-hb">📤 Pop Out</button>
            </div>

        </div>

        <div id="autoBoxBody" style="max-width:none;">

        <!-- MENU -->
        <div id="mainMenu" style="display:flex;">


            <button id="btnReset">🔐 Reset Password</button>

            <button id="btnSuspend">🔓 Buka Kunci</button>

            <button id="btnSuspendAccount">🔒 Kunci</button>

            <button id="btnSettings">⚙️ Pengaturan</button>

            <button id="btnResetPin">📌 Reset PIN</button>

            <button id="btnGantiNama">📝 Ganti Nama</button>

            <button id="btnBank">🏦 Bank</button>

        </div>

        <!-- PILIH TOMBOL YANG TAMPIL -->
        <div id="pickBox" style="display:none;">
            <div style="font-size:12px;color:#9e9e9e;margin-bottom:8px;">Centang tombol yang mau ditampilkan (langsung tersimpan):</div>
            <div id="pickList" style="display:flex;flex-wrap:wrap;gap:6px;"></div>
        </div>

        <!-- PENGATURAN -->
        <div id="settingsBox" style="display:none; margin-top:10px;">
            <label style="display:block;margin-bottom:4px;">Password reset</label>
            <input id="passwordSetting" type="text" autocomplete="new-password" placeholder="Masukkan password baru"
                style="width:100%;padding:9px;margin-bottom:8px;box-sizing:border-box;border:0;border-radius:5px;" />
            <label style="display:block;margin-bottom:4px;">Alasan Suspend ON</label>
            <input id="suspendNoteSetting" type="text" placeholder="Masukkan alasan suspend"
                style="width:100%;padding:9px;margin-bottom:8px;box-sizing:border-box;border:0;border-radius:5px;" />
            <label style="display:block;margin-bottom:4px;">Alasan Suspend OFF</label>
            <input id="unsuspendNoteSetting" type="text" placeholder="Masukkan alasan unsuspend"
                style="width:100%;padding:9px;margin-bottom:8px;box-sizing:border-box;border:0;border-radius:5px;" />
            <button id="btnSaveSettings" type="button" style="padding:8px 12px;border:0;border-radius:5px;background:#607d8b;color:white;cursor:pointer;">Simpan pengaturan</button>
            <span id="settingsSaved" style="margin-left:8px;color:#8bc34a;"></span>
        </div>

        <!-- FORM GANTI NAMA -->
        <div id="renameBox"
            style="
                display:none;
            ">

            <input
                id="renameInput"
                type="text"
                placeholder="Ketik nama baru lalu ENTER..."
                style="
                    width:100%;
                    padding:10px;
                    border:none;
                    border-radius:6px;
                    outline:none;
                    box-sizing:border-box;
                    font-size:13px;
                    text-transform:uppercase;
                "
            />

        </div>

        <!-- BANK HELPER -->
        <div id="bankBox" style="display:none;">

            <div class="bk-top">
                <div id="bk-member">Member: -</div>
                <div class="bk-tabs">
                    <button type="button" data-t="add" class="on">➕ Tambah</button>
                    <button type="button" data-t="swap">🔁 Ganti</button>
                    <button type="button" data-t="fix">🛠 Perbaiki</button>
                </div>
                <button type="button" id="bk-reload" class="bk-reload" title="Muat ulang data member">⟳ muat ulang</button>
            </div>

            <div class="bk-sec on" data-s="add">
                <div class="bk-f type">
                    <label>Jenis</label>
                    <div class="bk-type" data-for="add">
                        <button type="button" data-m="5" class="on">Bank</button>
                        <button type="button" data-m="7">E-wallet</button>
                        <button type="button" data-m="6">Pulsa</button>
                    </div>
                </div>
                <div class="bk-f"><label id="bk-add-prov-lbl">Bank</label><select id="bk-add-prov"></select></div>
                <div class="bk-f"><label>Nomor rekening</label><input id="bk-add-no" inputmode="numeric" autocomplete="off"></div>
                <div class="bk-f"><label>Nama rekening</label><input id="bk-add-name" class="bk-upper" autocomplete="off"></div>
                <button type="button" class="bk-go" id="bk-add-go">Tambah</button>
            </div>

            <div class="bk-sec" data-s="swap">
                <div class="bk-f wide"><label>Rekening lama (akan di-Inactive)</label><select id="bk-swap-old"></select></div>
                <div class="bk-f type">
                    <label>Jenis baru</label>
                    <div class="bk-type" data-for="swap">
                        <button type="button" data-m="5" class="on">Bank</button>
                        <button type="button" data-m="7">E-wallet</button>
                        <button type="button" data-m="6">Pulsa</button>
                    </div>
                </div>
                <div class="bk-f"><label id="bk-swap-prov-lbl">Bank baru</label><select id="bk-swap-prov"></select></div>
                <div class="bk-f"><label>Nomor rekening baru</label><input id="bk-swap-no" inputmode="numeric" autocomplete="off"></div>
                <div class="bk-f"><label>Nama rekening</label><input id="bk-swap-name" class="bk-upper" autocomplete="off"></div>
                <button type="button" class="bk-go" id="bk-swap-go">Ganti</button>
            </div>

            <div class="bk-sec" data-s="fix">
                <div class="bk-f wide"><label>Rekening yang diperbaiki</label><select id="bk-fix-old"></select></div>
                <div class="bk-f"><label>Nomor rekening yang benar</label><input id="bk-fix-no" inputmode="numeric" autocomplete="off"></div>
                <button type="button" class="bk-go" id="bk-fix-go">Perbaiki</button>
            </div>

            <div id="bk-status"></div>
        </div>

        </div><!-- /autoBoxBody -->

        <!-- FOOTER -->
        <div id="csFoot">
            <button id="btnWrap" type="button" title="Tombol yang ketutup (split view) turun ke baris bawah">⤵ Turun ke bawah</button>
        </div>
      </div><!-- /autoBoxInner -->
      <div class="cs-grip cs-grip-mid" id="gripMid" title="Tarik: lebarin / kecilin tombol (semua tombol tetap kelihatan)"></div>
      <div class="cs-grip cs-grip-corner" id="gripCorner" title="Tarik: potong panel buat split view (tombol tetap ukuran normal, yang ga muat ketutup)"></div>
    `;


    document.body.appendChild(box);
    onStop(() => box.remove());

    const inner = box.querySelector("#autoBoxInner");

    // =========================
    // WARNA BUTTON
    // =========================
    document.getElementById("btnReset").style.background = "#28a745";
    document.getElementById("btnSuspend").style.background = "#ff9800";
    document.getElementById("btnSuspendAccount").style.background = "#e53935";
    document.getElementById("btnSettings").style.background = "#607d8b";
    document.getElementById("btnResetPin").style.background = "#2196f3";
    document.getElementById("btnGantiNama").style.background = "#9c27b0";
    document.getElementById("btnBank").style.background = "#009688";

    // =========================
    // UKURAN & POSISI (disimpan, jadi tetap sama setelah refresh)
    // - pegangan TENGAH kanan  = lebarin / kecilin tombol (Reset PW, Buka Kunci, dst ikut melebar / mengecil)
    // - pegangan POJOK kanan bawah = potong panel buat split view (tombol tetap ukuran, yang ga muat ketutup)
    // - A− / A+ = perkecil / perbesar isi panel
    // - ➖ = kecilkan jadi judul saja
    // - double-click judul = reset
    // =========================
    const LAYOUT_KEY = "csToolsLayoutV1";
    const PAD = 24;                 // padding kiri + kanan panel
    const DEFAULT_BTN = 1096;       // lebar area tombol bawaan
    const BTN_MIN = 280, PANEL_MIN = 200;
    const ZOOM_MIN = 0.6, ZOOM_MAX = 1.3;
    const body = box.querySelector("#autoBoxBody");
    let layout = {};
    try { layout = JSON.parse(localStorage.getItem(LAYOUT_KEY) || "{}") || {}; } catch (e) { layout = {}; }
    if (!layout.zoom) layout.zoom = 1;
    if (!layout.btnWidth) layout.btnWidth = layout.width ? Math.max(BTN_MIN, layout.width - PAD) : DEFAULT_BTN;
    const saveLayout = () => localStorage.setItem(LAYOUT_KEY, JSON.stringify(layout));
    const inPip = () => box.ownerDocument !== document;
    const fullWidth = () => Math.round(layout.btnWidth * layout.zoom + PAD);   // panel pas dengan tombol

    function clampPos() {
        if (inPip()) return;
        const maxLeft = Math.max(0, window.innerWidth - Math.min(box.offsetWidth, window.innerWidth));
        const maxTop = Math.max(0, window.innerHeight - 40);
        const left = Math.min(maxLeft, Math.max(0, parseFloat(box.style.left) || 0));
        const top = Math.min(maxTop, Math.max(0, parseFloat(box.style.top) || 0));
        box.style.left = left + "px";
        box.style.top = top + "px";
    }

    function applyLayout() {
        inner.style.zoom = layout.zoom;
        body.style.width = layout.btnWidth + "px";
        box.classList.toggle("mini", !!layout.mini);
        box.classList.toggle("wrap", !!layout.wrap);
        box.classList.toggle("pip", inPip());
        document.getElementById("btnWrap").textContent = layout.wrap ? "➡ Satu baris" : "⤵ Turun ke bawah";
        document.getElementById("btnMini").textContent = layout.mini ? "➕" : "➖";
        if (!inPip()) {
            box.style.width = Math.max(PANEL_MIN, layout.width || fullWidth()) + "px";
            if (layout.left != null) box.style.left = layout.left + "px";
            if (layout.top != null) box.style.top = layout.top + "px";
            clampPos();
        }
    }

    // posisi awal kalau belum pernah digeser
    if (layout.left == null) {
        const initialPositionTarget = document.querySelector(".content-wrapper, .main-content, .container-fluid, body");
        if (initialPositionTarget) box.style.left = (initialPositionTarget.getBoundingClientRect().left + 100) + "px";
    }
    applyLayout();

    // ---- tarik pegangan ----
    let grip = null;   // { kind, el, x, btn, w }
    function startGrip(kind, el, e) {
        if (inPip()) return;
        e.preventDefault();
        e.stopPropagation();
        grip = { kind, el, x: e.clientX, btn: layout.btnWidth, w: box.offsetWidth, cropped: !!layout.width };
        el.classList.add("drag");
        document.body.style.userSelect = "none";
    }
    const gripMid = box.querySelector("#gripMid");
    const gripCorner = box.querySelector("#gripCorner");
    gripMid.addEventListener("pointerdown", (e) => startGrip("mid", gripMid, e));
    gripCorner.addEventListener("pointerdown", (e) => startGrip("corner", gripCorner, e));

    on(document, "pointermove", (e) => {
        if (!grip) return;
        const dx = e.clientX - grip.x;
        const maxW = window.innerWidth - (parseFloat(box.style.left) || 0);
        if (grip.kind === "mid") {
            // lebar tombol berubah, panel ikut pas dengan tombol
            const maxBtn = (maxW - PAD) / layout.zoom;
            layout.btnWidth = Math.round(Math.min(maxBtn, Math.max(BTN_MIN, grip.btn + dx / layout.zoom)));
            body.style.width = layout.btnWidth + "px";
            // kalau panel lagi dipotong (split view), potongannya dipertahankan
            if (!grip.cropped || fullWidth() <= layout.width) { layout.width = null; box.style.width = fullWidth() + "px"; }
        } else {
            // cuma potong panel, ukuran tombol tetap
            const w = Math.round(Math.min(maxW, Math.max(PANEL_MIN, grip.w + dx)));
            layout.width = w >= fullWidth() - 2 ? null : w;   // dilebarin mentok = balik pas tombol
            box.style.width = (layout.width || fullWidth()) + "px";
        }
    });
    on(document, "pointerup", () => {
        if (!grip) return;
        grip.el.classList.remove("drag");
        grip = null;
        document.body.style.userSelect = "";
        saveLayout();
    });

    on(window, "resize", () => { if (!inPip()) clampPos(); });

    function setZoom(delta) {
        layout.zoom = Math.round(Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, (layout.zoom || 1) + delta)) * 10) / 10;
        saveLayout();
        applyLayout();
    }

    document.getElementById("btnZoomOut").onclick = () => setZoom(-0.1);
    document.getElementById("btnZoomIn").onclick = () => setZoom(0.1);
    // =========================
    // 🧩 PILIH TOMBOL YANG TAMPIL
    // =========================
    const pickBox = document.getElementById("pickBox");
    const pickList = document.getElementById("pickList");
    if (!Array.isArray(layout.hidden)) layout.hidden = [];
    const menuButtons = () => [...document.querySelectorAll("#mainMenu > button")];

    function applyHidden() {
        menuButtons().forEach((b) => { b.style.display = layout.hidden.includes(b.id) ? "none" : ""; });
    }

    function buildPickList() {
        pickList.innerHTML = "";
        menuButtons().forEach((b) => {
            const on = !layout.hidden.includes(b.id);
            const lbl = document.createElement("label");
            lbl.className = on ? "" : "off";
            lbl.style.borderLeft = "4px solid " + b.style.background;
            const cb = document.createElement("input");
            cb.type = "checkbox";
            cb.checked = on;
            cb.onchange = () => {
                layout.hidden = layout.hidden.filter((id) => id !== b.id);
                if (!cb.checked) layout.hidden.push(b.id);
                lbl.className = cb.checked ? "" : "off";
                saveLayout();
                applyHidden();
            };
            lbl.append(cb, document.createTextNode(b.textContent.trim()));
            pickList.appendChild(lbl);
        });
    }

    document.getElementById("btnPick").onclick = () => {
        if (pickBox.style.display === "block") { btnCancel.click(); return; }   // klik lagi = tutup
        if (layout.mini) { layout.mini = false; saveLayout(); applyLayout(); }
        ["renameBox", "settingsBox", "bankBox"].forEach((id) => { document.getElementById(id).style.display = "none"; });
        mainMenu.style.display = "none";
        buildPickList();
        pickBox.style.display = "block";
        btnCancel.style.display = "block";
    };
    applyHidden();

    document.getElementById("btnWrap").onclick = () => { layout.wrap = !layout.wrap; saveLayout(); applyLayout(); };
    document.getElementById("btnMini").onclick = () => { layout.mini = !layout.mini; saveLayout(); applyLayout(); };

    // Geser box dengan menarik bagian header.
    const dragHandle = document.getElementById("autoBoxHeader");
    let dragOffsetX = 0;
    let dragOffsetY = 0;
    let isDragging = false;

    dragHandle.addEventListener("mousedown", event => {
        if (event.target.closest("button")) return;
        if (inPip()) return; // tidak perlu drag saat di jendela Pop Out
        const rect = box.getBoundingClientRect();
        isDragging = true;
        dragOffsetX = event.clientX - rect.left;
        dragOffsetY = event.clientY - rect.top;
        event.preventDefault();
    });

    dragHandle.addEventListener("dblclick", event => {
        if (event.target.closest("button") || inPip()) return;
        layout = { zoom: 1, btnWidth: DEFAULT_BTN, wrap: !!layout.wrap };
        saveLayout();
        box.style.top = "420px";
        box.style.left = "20px";
        applyLayout();
    });

    on(document, "mousemove", event => {
        if (!isDragging) return;
        const maxLeft = Math.max(0, window.innerWidth - box.offsetWidth);
        const maxTop = Math.max(0, window.innerHeight - 40);
        box.style.left = Math.min(maxLeft, Math.max(0, event.clientX - dragOffsetX)) + "px";
        box.style.top = Math.min(maxTop, Math.max(0, event.clientY - dragOffsetY)) + "px";
    });

    on(document, "mouseup", () => {
        if (!isDragging) return;
        isDragging = false;
        layout.left = Math.round(parseFloat(box.style.left) || 0);
        layout.top = Math.round(parseFloat(box.style.top) || 0);
        saveLayout();
    });

    // =========================
    // TOMBOL UPDATE
    // =========================
    const btnUpdate = document.getElementById("btnUpdate");
    const csVer = document.getElementById("csVer");
    function refreshUpd() {
        if (stopped) return;
        csVer.textContent = "v" + (env.version || "?");
        if (!env.updLabel) return;
        btnUpdate.title = env.updLabel();
        btnUpdate.textContent = env.updAvail() ? "🔄 Update" : "🔄";
        btnUpdate.classList.toggle("upd-on", env.updAvail());
        btnUpdate.disabled = env.updBusy();
    }
    env.refreshUpd = refreshUpd;
    onStop(() => { if (env.refreshUpd === refreshUpd) env.refreshUpd = null; });
    btnUpdate.onclick = async () => {
        if (!env.updClick) return;
        const p = env.updClick();
        refreshUpd();
        await p;
        refreshUpd();
    };
    refreshUpd();

    // =========================
    // ELEMENT
    // =========================
    const mainMenu = document.getElementById("mainMenu");

    const renameBox = document.getElementById("renameBox");

    const renameInput = document.getElementById("renameInput");

    const btnCancel = document.getElementById("btnCancel");

    const bankBox = document.getElementById("bankBox");

    // =========================
    // BUTTON EVENT
    // =========================
    document.getElementById("btnReset").onclick = resetPassword;

    document.getElementById("btnSuspend").onclick = bukaSuspend;
    document.getElementById("btnSuspendAccount").onclick = suspendAccount;
    document.getElementById("btnSettings").onclick = bukaPengaturan;
    document.getElementById("btnSaveSettings").onclick = simpanPengaturan;

    document.getElementById("btnResetPin").onclick = resetPin;

    document.getElementById("btnGantiNama").onclick = bukaFormNama;

    document.getElementById("btnBank").onclick = bukaBank;


    document.getElementById("btnPopout").onclick = togglePopout;

    // =========================
    // HOTKEY
    // F1 = Reset Password, F2 = Buka Kunci
    // (Ctrl+Alt+Shift+F1/F2 juga jalan, buat yang pakai AutoHotkey)
    // =========================
    let hotkeyBusy = false;
    async function onHotkey(e) {
        const polos = !e.ctrlKey && !e.altKey && !e.shiftKey && !e.metaKey;
        const ahk = e.ctrlKey && e.altKey && e.shiftKey;
        if (!polos && !ahk) return;
        const aksi = { F1: resetPassword, F2: bukaSuspend }[e.key];
        if (!aksi) return;
        e.preventDefault();
        e.stopPropagation();
        if (e.repeat || hotkeyBusy) return;
        hotkeyBusy = true;
        try { await aksi(); } finally { hotkeyBusy = false; }
    }
    on(document, "keydown", onHotkey, true);

    // =========================
    // POP OUT (Picture-in-Picture)
    // Panel pindah ke jendela kecil yang selalu di atas,
    // bisa digeser ke luar Chrome / monitor lain.
    // =========================
    async function togglePopout() {

        const dpip = PW.documentPictureInPicture;
        if (!dpip) {
            alert("Browser belum support, update Chrome ke versi 116+");
            return;
        }

        // Kalau sudah pop out, klik lagi untuk menutup
        if (dpip.window) {
            dpip.window.close();
            return;
        }

        const pip = await dpip.requestWindow({
            width: Math.max(320, Math.round(box.offsetWidth) + 20),
            height: Math.max(120, Math.round(box.offsetHeight) + 40)
        });

        pip.document.title = "CS Tools";
        pip.document.body.style.margin = "0";
        pip.document.body.style.background = "#1e1e1e";

        box.style.position = "static";
        box.classList.add("pip");
        box.style.width = "100%";
        box.style.maxWidth = "none";
        box.style.borderRadius = "0";
        pip.document.body.append(box);
        pip.document.addEventListener("keydown", onHotkey, true);

        // Saat jendela Pop Out ditutup, kembalikan box ke halaman
        pip.addEventListener("pagehide", () => {
            if (stopped) return;
            box.style.position = "fixed";
            box.style.maxWidth = "calc(100vw - 8px)";
            box.style.borderRadius = "8px";
            document.body.append(box);
            applyLayout();
        });
    }
    onStop(() => { try { if (inPip()) box.ownerDocument.defaultView.close(); } catch (e) {} });


    // =========================
    // PENGATURAN
    // =========================
    const settingsBox = document.getElementById("settingsBox");
    const passwordSetting = document.getElementById("passwordSetting");
    const suspendNoteSetting = document.getElementById("suspendNoteSetting");
    const unsuspendNoteSetting = document.getElementById("unsuspendNoteSetting");
    const settingsSaved = document.getElementById("settingsSaved");
    const SETTINGS_KEY = "csToolsSettingsV1";
    const savedSettings = JSON.parse(localStorage.getItem(SETTINGS_KEY) || "{}");
    passwordSetting.value = savedSettings.password || "Aass@1122";
    suspendNoteSetting.value = savedSettings.suspendNote || savedSettings.note || "done";
    unsuspendNoteSetting.value = savedSettings.unsuspendNote || savedSettings.note || "done";

    function bukaPengaturan() {
        mainMenu.style.display = "none";
        settingsBox.style.display = "block";
        btnCancel.style.display = "block";
    }

    function simpanPengaturan() {
        const password = passwordSetting.value;
        const suspendNote = suspendNoteSetting.value.trim();
        const unsuspendNote = unsuspendNoteSetting.value.trim();
        if (!password) { alert("Password reset tidak boleh kosong"); return; }
        if (!suspendNote || !unsuspendNote) { alert("Alasan Suspend ON dan OFF tidak boleh kosong"); return; }
        localStorage.setItem(SETTINGS_KEY, JSON.stringify({ password, suspendNote, unsuspendNote }));
        settingsSaved.textContent = "Tersimpan";
        setTimeout(() => settingsSaved.textContent = "", 1800);
    }

    // =========================
    // BUKA FORM NAMA
    // =========================
    function bukaFormNama() {

        mainMenu.style.display = "none";

        renameBox.style.display = "block";

        btnCancel.style.display = "block";

        renameInput.value = "";

        setTimeout(() => {
            renameInput.focus();
        }, 100);
    }

    // =========================
    // CANCEL -> KEMBALI MENU
    // =========================
    btnCancel.onclick = () => {

        renameBox.style.display = "none";
        settingsBox.style.display = "none";
        bankBox.style.display = "none";
        pickBox.style.display = "none";

        mainMenu.style.display = "flex";

        btnCancel.style.display = "none";
    };

    // =========================
    // ENTER GANTI NAMA
    // =========================
    renameInput.addEventListener("keydown", async function (e) {

        if (e.key === "Enter") {

            const namaBaru = this.value.trim().toUpperCase();

            if (!namaBaru) {
                alert("Nama tidak boleh kosong");
                return;
            }

            console.log("📝 Memulai ganti nama:", namaBaru);

            // =========================
            // KLIK EDIT
            // =========================
            let editBtn;

            for (let i = 0; i < 40; i++) {

                editBtn = document.querySelector(
                    'a[onclick*="edit_button"]'
                );

                if (editBtn) break;

                await new Promise(r => setTimeout(r, 300));
            }

            if (!editBtn) {
                alert("Tombol edit tidak ditemukan");
                return;
            }

            editBtn.click();

            console.log("✏️ Form edit dibuka");

            // =========================
            // INPUT NAMA
            // =========================
            let firstnameInput;

            for (let i = 0; i < 40; i++) {

                firstnameInput = document.querySelector(
                    'input[id^="firstname_"]'
                );

                if (firstnameInput) break;

                await new Promise(r => setTimeout(r, 300));
            }

            if (!firstnameInput) {
                alert("Input firstname tidak ditemukan");
                return;
            }

            firstnameInput.value = namaBaru;

            firstnameInput.dispatchEvent(
                new Event("input", { bubbles: true })
            );

            console.log("📝 Nama diubah");

            // =========================
            // SUBMIT
            // =========================
            let submitBtn;

            for (let i = 0; i < 20; i++) {

                submitBtn = document.querySelector(
                    'a[onclick*="submit_button"]'
                );

                if (submitBtn) break;

                await new Promise(r => setTimeout(r, 200));
            }

            if (!submitBtn) {
                alert("Tombol submit tidak ditemukan");
                return;
            }

            sessionStorage.setItem(FOCUS_USERNAME_KEY, "1");
            submitBtn.click();

            console.log("✅ Nama berhasil diganti");

            // =========================
            // KEMBALI MENU
            // =========================
            renameBox.style.display = "none";

            mainMenu.style.display = "flex";

            btnCancel.style.display = "none";

            // =========================
            // FOCUS INPUT
            // =========================
            setTimeout(() => { focusUsernameInput(); }, 500);
        }

    });

    // =========================
    // COPY USERNAME (FIX)
    // Ambil username langsung dari tabel lalu copy lewat
    // jendela tempat tombol diklik (halaman / Pop Out),
    // karena copy bawaan web gagal kalau tab tidak fokus.
    // =========================
    function ambilUsernameDariTabel() {
        const copyIcon = document.querySelector('i[onclick*="Copytext"]');
        if (!copyIcon) return "";
        const onclick = copyIcon.getAttribute("onclick") || "";
        const targetId = (onclick.match(/Copytext\s*\(\s*['"]([^'"]+)['"]/) || [])[1];
        const target = targetId ? document.getElementById(targetId) : null;
        if (!target) return "";
        return (target.value || target.innerText || target.textContent || "").trim();
    }

    async function copyKeClipboard(text) {
        const win = box.ownerDocument.defaultView || window;
        const doc = box.ownerDocument;

        // Cara 1: Clipboard API dari jendela yang sedang aktif
        try {
            if (win.navigator.clipboard && win.isSecureContext) {
                await win.navigator.clipboard.writeText(text);
                return true;
            }
        } catch (err) {
            console.warn("Clipboard API gagal, coba cara lain:", err);
        }

        // Cara 2: textarea + execCommand di jendela yang sedang aktif
        try {
            const ta = doc.createElement("textarea");
            ta.value = text;
            ta.setAttribute("readonly", "");
            ta.style.position = "fixed";
            ta.style.top = "-9999px";
            doc.body.appendChild(ta);
            ta.select();
            const ok = doc.execCommand("copy");
            ta.remove();
            return ok;
        } catch (err) {
            console.warn("execCommand copy gagal:", err);
            return false;
        }
    }

    // =========================
    // RESET PASSWORD
    // =========================
    async function resetPassword() {

        // Pakai referensi langsung (bukan document.getElementById)
        // supaya tetap jalan saat panel ada di jendela Pop Out
        const NEW_PASSWORD = passwordSetting.value;
        if (!NEW_PASSWORD) { alert("Atur password reset dulu lewat Pengaturan"); return; }

        // helper delay
        const wait = (ms) => new Promise(r => setTimeout(r, ms));

        // =========================
        // STEP 1: Copy username (langsung, tanpa jeda,
        // supaya izin clipboard dari klik tombol masih berlaku)
        // =========================

        let username = ambilUsernameDariTabel();

        if (!username) {
            for (let i = 0; i < 40 && !username; i++) {
                await wait(300);
                username = ambilUsernameDariTabel();
            }
        }

        if (!username) {
            alert("Username tidak ditemukan di tabel");
            return;
        }

        const copied = await copyKeClipboard(username);

        if (!copied) {
            alert("Gagal copy username: " + username + "\nCopy manual dulu ya.");
            return;
        }

        console.log("📋 Username berhasil dicopy:", username);

        // =========================
        // STEP 2: (dulu klik OK swal) — tidak perlu lagi,
        // karena tidak klik tombol copy bawaan web.
        // Kalau ada swal yang terlanjur muncul, tutup.
        // =========================

        const swalOk = document.querySelector("button.swal2-confirm.swal2-styled");
        if (swalOk && swalOk.offsetParent !== null) {
            swalOk.click();
            await wait(300);
        }

        // =========================
        // STEP 3: Cari tombol edit password
        // =========================

        let editBtn;

        for (let i = 0; i < 40; i++) {

            editBtn = document.querySelector(
                'a[onclick*="account_password_edit"]'
            );

            if (editBtn) break;

            await wait(300);
        }

        if (!editBtn) {
            alert("Edit Password tidak ditemukan");
            return;
        }

        editBtn.click();

        console.log("🔐 Membuka form reset password");

        // =========================
        // STEP 4: Tunggu input password
        // =========================

        let passInput;

        for (let i = 0; i < 40; i++) {

            passInput = document.querySelector(
                'input[id^="chg_password_"]'
            );

            if (passInput) break;

            await wait(300);
        }

        if (!passInput) {
            alert("Input password tidak muncul");
            return;
        }

        // isi password
        passInput.value = NEW_PASSWORD;

        passInput.dispatchEvent(
            new Event("input", { bubbles: true })
        );

        console.log("🔑 Password diisi");

        // =========================
        // STEP 5: Cari tombol submit
        // =========================

        let submitBtn;

        for (let i = 0; i < 20; i++) {

            submitBtn = document.querySelector(
                "button.pass.btn-success"
            );

            if (submitBtn) break;

            await wait(200);
        }

        if (!submitBtn) {
            alert("Submit tidak ditemukan");
            return;
        }

        sessionStorage.setItem(FOCUS_USERNAME_KEY, "1");
        submitBtn.click();

        console.log("✅ Reset password sukses");

        // =========================
        // STEP 6: Fokus kembali ke input nomor
        // =========================

        setTimeout(() => { focusUsernameInput(); }, 500);
    }

    // =========================
    // BUKA SUSPEND
    // =========================
    async function ubahStatusSuspend(suspendValue, logLabel) {

        console.log(logLabel);

        let editBtn;

        for (let i = 0; i < 40; i++) {

            editBtn = document.querySelector(
                'a[onclick*="edit_button"]'
            );

            if (editBtn) break;

            await new Promise(r => setTimeout(r, 300));
        }

        if (!editBtn) {
            alert("Tombol edit tidak ditemukan");
            return;
        }

        editBtn.click();

        console.log("✏️ Edit member dibuka");

        let statusSelect;
        let suspendSelect;

        for (let i = 0; i < 40; i++) {

            statusSelect = document.querySelector(
                'select[id^="status_"]'
            );

            suspendSelect = document.querySelector(
                'select[id^="suspend_"]'
            );

            if (statusSelect && suspendSelect) break;

            await new Promise(r => setTimeout(r, 300));
        }

        if (!statusSelect || !suspendSelect) {
            alert("Status / Suspend tidak ditemukan");
            return;
        }

        statusSelect.value = suspendValue === "0" ? "1" : "0";

        statusSelect.dispatchEvent(
            new Event("change", { bubbles: true })
        );

        suspendSelect.value = suspendValue;

        suspendSelect.dispatchEvent(
            new Event("change", { bubbles: true })
        );

        let saveBtn;

        for (let i = 0; i < 20; i++) {

            saveBtn = document.querySelector(
                'a[onclick*="submit_button"]'
            );

            if (saveBtn) break;

            await new Promise(r => setTimeout(r, 200));
        }

        if (!saveBtn) {
            alert("Tombol submit tidak ditemukan");
            return;
        }

        saveBtn.click();

        let reasonInput;

        for (let i = 0; i < 30; i++) {

            reasonInput = document.querySelector("#reason");

            if (reasonInput) break;

            await new Promise(r => setTimeout(r, 300));
        }

        if (!reasonInput) {
            alert("Input reason tidak ditemukan");
            return;
        }

        const reasonSetting = suspendValue === "1" ? suspendNoteSetting : unsuspendNoteSetting;
        reasonInput.value = reasonSetting.value.trim() || "done";

        reasonInput.dispatchEvent(
            new Event("input", { bubbles: true })
        );

        let finalSubmit;

        for (let i = 0; i < 20; i++) {

            finalSubmit = document.querySelector(
                ".swal2-confirm"
            );

            if (finalSubmit) break;

            await new Promise(r => setTimeout(r, 200));
        }

        if (!finalSubmit) {
            alert("Submit final tidak ditemukan");
            return;
        }

        sessionStorage.setItem(FOCUS_USERNAME_KEY, "1");
        finalSubmit.click();
        setTimeout(() => { focusUsernameInput(); }, 500);
    }

    async function bukaSuspend() {
        await ubahStatusSuspend("0", "🚫 Memulai buka suspend");
    }

    async function suspendAccount() {
        await ubahStatusSuspend("1", "⛔ Memulai suspend akun");
    }

    // =========================
    // RESET PIN
    // =========================
    async function resetPin() {

        console.log("📌 Memulai reset PIN");

        let editBtn;

        for (let i = 0; i < 40; i++) {

            editBtn = document.querySelector(
                'a[onclick*="account_password_edit"]'
            );

            if (editBtn) break;

            await new Promise(r => setTimeout(r, 300));
        }

        if (!editBtn) {
            alert("Edit Password tidak ditemukan");
            return;
        }

        editBtn.click();

        let resetPinBtn;

        for (let i = 0; i < 40; i++) {

            resetPinBtn = document.querySelector(
                'a[onclick*="reset_pin"]'
            );

            if (resetPinBtn) break;

            await new Promise(r => setTimeout(r, 300));
        }

        if (!resetPinBtn) {
            alert("Tombol reset PIN tidak ditemukan");
            return;
        }

        resetPinBtn.click();

        await new Promise(r => setTimeout(r, 700));

        resetPinBtn.click();

        let closeBtn;

        for (let i = 0; i < 20; i++) {

            closeBtn = document.querySelector(
                'button.close[data-dismiss="modal"]'
            );

            if (closeBtn) break;

            await new Promise(r => setTimeout(r, 200));
        }

        if (!closeBtn) {
            alert("Tombol close tidak ditemukan");
            return;
        }

        await new Promise(r => setTimeout(r, 500));
        sessionStorage.setItem(FOCUS_USERNAME_KEY, "1");
        closeBtn.click();
        setTimeout(() => { focusUsernameInput(); }, 500);
    }

    // ==========================================================
    // 🏦 BANK HELPER (Tambah / Ganti / Perbaiki)
    // Halaman member_details dibuka diam-diam di iframe tersembunyi,
    // jadi semua jalan dari Account Listing tanpa pindah halaman.
    // ==========================================================
    const BK_LABEL = { 5: "Bank", 7: "E-wallet", 6: "Pulsa" };
    const BK_METHODS = [5, 7, 6];
    const BK_PKEY = "bh_providers";

    const bkSleep = (ms) => new Promise((r) => setTimeout(r, ms));
    async function bkWaitFor(fn, timeout = 10000) {
        const t = Date.now();
        while (Date.now() - t < timeout) {
            let v = null;
            try { v = fn(); } catch (e) { v = null; }
            if (v) return v;
            await bkSleep(200);
        }
        return null;
    }

    const bq = (s) => bankBox.querySelector(s);
    const bkStatus = (t) => (bq("#bk-status").textContent = t);

    let bkFrame = null;
    let bkMemberId = null;
    let bkProviders = [];
    let bkLoaded = false;
    let bkRunning = false;
    let bkLoading = false;
    let bkLastClicked = null;
    const bkTypeSel = { add: 5, swap: 5 };

    const FW = () => bkFrame && bkFrame.contentWindow;
    const FD = () => { try { return bkFrame && bkFrame.contentDocument; } catch (e) { return null; } };
    const F$ = (...a) => FW().jQuery(...a);

    function bkSetVal(el, v) {
        const E = FW().Event;
        el.value = v;
        el.dispatchEvent(new E("input", { bubbles: true }));
        el.dispatchEvent(new E("change", { bubbles: true }));
    }

    // ---------- Cari member yang sedang aktif di Account Listing ----------
    const MEMBER_SEL = 'a[href*="member_details/"], [onclick*="member_details/"]';

    function bkParseMember(el) {
        const s = (el.getAttribute("href") || "") + " " + (el.getAttribute("onclick") || "");
        const m = s.match(/member_details\/([^'"?#\/\s)]+)/);
        if (!m) return null;
        return { id: decodeURIComponent(m[1]), username: (el.innerText || el.textContent || "").trim() };
    }

    // Username yang terakhir diklik jadi member aktif
    on(document, "click", (e) => {
        const a = e.target.closest && e.target.closest(MEMBER_SEL);
        if (!a) return;
        const m = bkParseMember(a);
        if (m) bkLastClicked = m;
    }, true);


    function bkDetectMember() {
        const list = [...document.querySelectorAll(MEMBER_SEL)].map(bkParseMember).filter(Boolean);
        if (!list.length) return null;
        const m = (bkLastClicked && list.find((x) => x.id === bkLastClicked.id)) || list[0];
        return { id: m.id, username: m.username || ambilUsernameDariTabel() || m.id };
    }

    // ---------- iframe member_details ----------
    function bkOpenFrame(id) {
        if (bkFrame) bkFrame.remove();
        bkFrame = document.createElement("iframe");
        bkFrame.setAttribute("aria-hidden", "true");
        bkFrame.tabIndex = -1;
        bkFrame.style.cssText = "position:fixed;left:-20000px;top:0;width:1280px;height:900px;border:0;opacity:0;pointer-events:none;";
        bkFrame.src = location.origin + "/member_details/" + encodeURIComponent(id);
        document.body.appendChild(bkFrame);
        bkMemberId = id;
        bkLoaded = false;
    }

    function bkFrameReady(timeout = 20000) {
        return bkWaitFor(() => {
            const d = FD();
            const w = FW();
            return d && d.readyState === "complete" && d.body && w && w.jQuery &&
                /member_details/.test(w.location.pathname) ? d : null;
        }, timeout);
    }

    // Tab Bank Listing dimuat lewat ajax, openModal baru ada setelah tab itu terbuka
    const bkBankTabLoaded = () =>
        FD().querySelector('[onclick*="add_bank_listing"]') && typeof FW().openModal === "function";

    async function bkEnsureBankTab() {
        if (!(await bkFrameReady())) return false;
        if (bkBankTabLoaded()) return true;
        const tab = FD().querySelector('a[href="#member_banklisting"]');
        if (tab) tab.click();
        return !!(await bkWaitFor(bkBankTabLoaded, 15000));
    }

    const bkAccName = () => {
        const d = FD();
        const el = d && d.getElementById("account_name");
        return ((el && el.value) || "").trim().toUpperCase();
    };

    function bkGetRows() {
        const d = FD();
        if (!d) return [];
        return [...d.querySelectorAll('[id^="acc_no_"]')]
            .filter((e) => !e.id.startsWith("acc_no_edit_"))
            .map((e) => {
                const id = e.id.slice("acc_no_".length);
                const g = (p) => (d.getElementById(p + id)?.innerText || "").trim();
                return {
                    id,
                    provider: g("acc_code_"),
                    name: g("acc_name_"),
                    no: g("acc_no_"),
                    status: g("acc_status_"),
                    method: d.getElementById("method_" + id)?.value || "",
                };
            });
    }

    async function bkOpenAddModal(method) {
        F$("#addBankDetails select[name=bank_name]").empty();
        FW().openModal("/add_bank_listing", bkMemberId, method);
        return bkWaitFor(() => {
            const m = FD().getElementById("addBankDetails");
            const s = m && m.querySelector("select[name=bank_name]");
            return s && s.options.length && m.classList.contains("show") ? m : null;
        });
    }

    async function bkCloseAddModal() {
        F$("#addBankDetails").modal("hide");
        await bkSleep(500);
        F$(".modal-backdrop").remove();
        F$("body").removeClass("modal-open").css("padding-right", "");
    }

    // Daftar Bank / E-wallet / Pulsa dibaca dari form bawaan
    async function bkHarvest(force) {
        if (!force) {
            try {
                const c = JSON.parse(sessionStorage.getItem(BK_PKEY));
                if (c && c.length) return c;
            } catch (e) {}
        }
        const out = [];
        for (const m of BK_METHODS) {
            const modal = await bkOpenAddModal(m);
            if (modal) {
                [...modal.querySelector("select[name=bank_name]").options].forEach((o) => {
                    if (o.value) out.push({ method: m, value: o.value, text: o.text });
                });
            }
            await bkCloseAddModal();
        }
        if (out.length) sessionStorage.setItem(BK_PKEY, JSON.stringify(out));
        return out;
    }

    // ---------- Aksi ----------
    async function bkStepAdd(s) {
        const modal = await bkOpenAddModal(s.method);
        if (!modal) throw new Error("Form tambah tidak terbuka");
        F$(modal).find("select[name=bank_name]").val(s.provider).trigger("change");
        bkSetVal(modal.querySelector("input[name=acc_no]"), s.no);
        bkSetVal(modal.querySelector("input[name=acc_name]"), String(s.name).toUpperCase());
        await bkSleep(300);
        modal.querySelector("#validateButton2").click();
    }

    async function bkStepEdit(s) {
        const d = FD();
        const editBtn = d.querySelector(`[onclick^="showEdit('${s.id}'"]`);
        if (!editBtn) throw new Error("Rekening tidak ditemukan");
        editBtn.click();
        await bkSleep(300);
        if (s.no != null) bkSetVal(d.getElementById("bank_no_" + s.id), s.no);
        if (s.status != null) F$("#bank_status_" + s.id).val(String(s.status)).trigger("change");
        await bkSleep(300);
        d.querySelector(`[onclick^="submitEdit('${s.id}'"]`).click();
    }

    const bkVisible = (el) => {
        if (!el || !el.getClientRects().length) return false;
        const cs = FW().getComputedStyle(el);
        return cs.display !== "none" && cs.visibility !== "hidden" && cs.opacity !== "0";
    };
    function bkFindSwal() {
        const d = FD();
        if (!d) return null;
        return [...d.querySelectorAll(".swal-overlay--show-modal .swal-modal, .sweet-alert, .swal2-popup")]
            .find(bkVisible) || null;
    }
    async function bkCloseSwal() {
        const b = bkFindSwal();
        if (!b) return;
        const btn = b.querySelector(".swal-button, button.confirm, .swal2-confirm, button");
        if (btn) btn.click();
        else if (FW().swal && FW().swal.close) FW().swal.close();
        await bkWaitFor(() => !bkFindSwal(), 3000);
    }

    // Ganti Account Name di Details member dulu (Save Changes)
    async function bkStepRename(s) {
        const d = FD();
        const form = d.getElementById("editUser");
        const acc = d.getElementById("account_name");
        if (!form || !acc) throw new Error("Form Account Name tidak ditemukan");
        const name = String(s.name).trim().toUpperCase();
        if (acc.value.trim().toUpperCase() === name) return;
        await bkCloseSwal();
        bkSetVal(acc, name);
        const btn = form.querySelector("[name=changename]") || form.querySelector("[type=submit]");
        if (form.requestSubmit) form.requestSubmit(btn || undefined);
        else if (btn) btn.click();
        else F$(form).trigger("submit");
        const b = await bkWaitFor(bkFindSwal, 15000);
        if (!b) throw new Error("Simpan Account Name tidak ada respon");
        const ok = /success|completed/i.test(b.textContent || "");
        await bkCloseSwal();
        if (!ok) throw new Error("Simpan Account Name gagal");
    }

    async function bkRun(steps) {
        bkRunning = true;
        try {
            for (const s of steps) {
                bkStatus(s.label + "...");
                if (s.type === "rename") {
                    if (!(await bkFrameReady())) throw new Error("Halaman member tidak siap");
                    await bkStepRename(s);
                    await bkSleep(1500);
                    continue;
                }
                if (!(await bkEnsureBankTab())) throw new Error("Tab Bank Listing gagal dimuat");
                if (s.type === "add") await bkStepAdd(s);
                else await bkStepEdit(s);
                await bkSleep(3000);
            }
            await bkEnsureBankTab();
            bkRefreshLists();
            const user = bq("#bk-member").dataset.user || "";
            bkStatus("Selesai ✓ (" + user + "), search ulang...");
            bkRunning = false;
            bkSearchUsername(user);
        } catch (e) {
            bkStatus("Gagal: " + e.message);
        } finally {
            bkRunning = false;
        }
    }

    // ---------- Auto search ulang username setelah selesai ----------
    const BK_REOPEN_KEY = "csToolsReopenBank";

    function bkSearchUsername(username) {
        const inp = document.getElementById("user_account_number");
        const btn = document.getElementById("agent_search");
        if (!username || !inp || !btn) return;
        inp.value = username;
        inp.dispatchEvent(new Event("input", { bubbles: true }));
        inp.dispatchEvent(new Event("change", { bubbles: true }));
        // Kalau halaman reload setelah search, panel Bank dibuka lagi otomatis
        sessionStorage.setItem(BK_REOPEN_KEY, "1");
        btn.click();
        setTimeout(() => {
            // Tidak reload (search via ajax): hapus tanda, panel tetap terbuka
            sessionStorage.removeItem(BK_REOPEN_KEY);
            bkStatus("Selesai ✓ (" + username + ")");
        }, 5000);
    }

    // ---------- Tampilan ----------
    function bkProviderOptions(sel, method, selectedValue) {
        sel.innerHTML = "";
        bkProviders
            .filter((p) => p.method == method)
            .forEach((p) => {
                const o = new Option(p.text, method + "|" + p.value);
                if (selectedValue && selectedValue === p.value) o.selected = true;
                sel.appendChild(o);
            });
        if (!sel.options.length) sel.appendChild(new Option("— tidak ada —", ""));
    }

    function bkSetType(which, method, selectedValue) {
        bkTypeSel[which] = +method;
        bankBox.querySelectorAll(`.bk-type[data-for="${which}"] button`).forEach((b) =>
            b.classList.toggle("on", +b.dataset.m === +method));
        bq(`#bk-${which}-prov-lbl`).textContent = BK_LABEL[method] + (which === "swap" ? " baru" : "");
        bkProviderOptions(bq(`#bk-${which}-prov`), method, selectedValue);
    }

    function bkUpdateTypeButtons() {
        if (!bkProviders.length) return;
        bankBox.querySelectorAll(".bk-type button").forEach((b) => {
            b.hidden = !bkProviders.some((p) => p.method == b.dataset.m);
        });
    }

    function bkRowOptions(sel, onlyActive) {
        sel.innerHTML = "";
        bkGetRows()
            .filter((r) => !onlyActive || (/active/i.test(r.status) && !/inactive/i.test(r.status)))
            .forEach((r) => sel.appendChild(new Option(`${r.provider} – ${r.no} (${r.name}) [${r.status}]`, r.id)));
        if (!sel.options.length) sel.appendChild(new Option("— tidak ada rekening —", ""));
    }

    function bkFillName() {
        const first = bkGetRows().find((r) => r.name);
        const def = (bkAccName() || (first ? first.name : "")).toUpperCase();
        for (const id of ["#bk-add-name", "#bk-swap-name"]) {
            const el = bq(id);
            if (!el.value.trim()) el.value = def;
        }
    }

    function bkSyncSwapProvider() {
        const old = bkGetRows().find((r) => r.id === bq("#bk-swap-old").value);
        const m = old && BK_METHODS.includes(+old.method) ? +old.method : bkTypeSel.swap;
        bkSetType("swap", m, old ? old.provider : null);
    }

    function bkRefreshLists() {
        bkUpdateTypeButtons();
        const cur = (bq("#bk-add-prov").value || "").split("|").slice(1).join("|");
        bkSetType("add", bkTypeSel.add, cur);
        bkRowOptions(bq("#bk-swap-old"), true);
        bkRowOptions(bq("#bk-fix-old"), false);
        bkSyncSwapProvider();
        bkFillName();
    }

    function bkFocusNo() {
        const sec = bankBox.querySelector(".bk-sec.on");
        const inp = sec && sec.querySelector('input[id$="-no"]');
        if (inp) inp.focus();
    }

    async function bkLoad(force) {
        if (bkRunning || bkLoading) return false;
        bkLoading = true;
        try {
            const m = bkDetectMember();
            const memberEl = bq("#bk-member");
            if (!m) {
                memberEl.textContent = "Member: -";
                memberEl.dataset.user = "";
                bkStatus("Member tidak ditemukan, cari member dulu");
                return false;
            }
            memberEl.textContent = "Member: " + m.username;
            memberEl.dataset.user = m.username;
            memberEl.title = m.username;

            if (force || !bkFrame || m.id !== bkMemberId) {
                ["#bk-add-no", "#bk-add-name", "#bk-swap-no", "#bk-swap-name", "#bk-fix-no"].forEach((id) => (bq(id).value = ""));
                bkOpenFrame(m.id);
            }

            bkStatus("Memuat data " + m.username + "...");
            if (!(await bkEnsureBankTab())) {
                bkStatus("Halaman member gagal dimuat");
                return false;
            }
            bkProviders = await bkHarvest(force);
            bkLoaded = true;
            bkRefreshLists();
            bkStatus("Siap");
            return true;
        } finally {
            bkLoading = false;
        }
    }

    // Sebelum jalan, pastikan member yang aktif masih sama
    async function bkReady() {
        if (bkRunning) { bkStatus("Masih memproses, tunggu sebentar..."); return false; }
        if (bkLoading) { bkStatus("Masih memuat data..."); return false; }
        const m = bkDetectMember();
        if (!m) { bkStatus("Member tidak ditemukan, cari member dulu"); return false; }
        if (m.id !== bkMemberId || !bkLoaded) {
            if (await bkLoad(false)) bkStatus("Member berubah ke " + m.username + ", cek lagi lalu Enter");
            return false;
        }
        return true;
    }

    function bukaBank() {
        mainMenu.style.display = "none";
        bankBox.style.display = "block";
        btnCancel.style.display = "block";
        bkLoad(false).then((ok) => { if (ok) bkFocusNo(); });
    }

    bq("#bk-reload").onclick = () => bkLoad(true);
    bq("#bk-swap-old").onchange = bkSyncSwapProvider;

    bankBox.querySelectorAll(".bk-tabs button").forEach((b) => {
        b.onclick = () => {
            bankBox.querySelectorAll(".bk-tabs button").forEach((x) => x.classList.toggle("on", x === b));
            bankBox.querySelectorAll(".bk-sec").forEach((s) => s.classList.toggle("on", s.dataset.s === b.dataset.t));
            if (bkLoaded) bkRefreshLists();
            bkFocusNo();
        };
    });

    bankBox.querySelectorAll(".bk-type").forEach((grp) => {
        grp.addEventListener("click", (e) => {
            const b = e.target.closest("button[data-m]");
            if (!b) return;
            bkSetType(grp.dataset.for, +b.dataset.m);
            bq(`#bk-${grp.dataset.for}-prov`).focus();
        });
    });

    ["#bk-add-name", "#bk-swap-name"].forEach((id) => bq(id).addEventListener("input", (e) => {
        const el = e.target;
        const pos = el.selectionStart;
        el.value = el.value.toUpperCase();
        try { el.setSelectionRange(pos, pos); } catch (_) {}
    }));

    const bkRenameStep = (name) =>
        name && name !== bkAccName() ? [{ type: "rename", label: "Mengganti Account Name", name }] : [];
    const bkParseProv = (v) => { const [m, ...rest] = v.split("|"); return { method: +m, value: rest.join("|") }; };
    const bkCleanNo = (v) => v.replace(/[\s-]/g, "");

    // TAMBAH
    bq("#bk-add-go").onclick = async () => {
        if (!(await bkReady())) return;
        if (!bq("#bk-add-prov").value) return bkStatus("Pilih " + BK_LABEL[bkTypeSel.add] + " dulu");
        const p = bkParseProv(bq("#bk-add-prov").value);
        const no = bkCleanNo(bq("#bk-add-no").value);
        const name = (bq("#bk-add-name").value.trim() || bkAccName()).toUpperCase();
        if (!no || !name) return bkStatus("Nomor & nama wajib diisi");
        bq("#bk-add-no").value = "";
        bkRun([
            ...bkRenameStep(name),
            { type: "add", label: "Menambah " + BK_LABEL[p.method], method: p.method, provider: p.value, no, name },
        ]);
    };

    // GANTI: tambah yang baru dulu, baru nonaktifkan yang lama
    bq("#bk-swap-go").onclick = async () => {
        if (!(await bkReady())) return;
        const old = bkGetRows().find((r) => r.id === bq("#bk-swap-old").value);
        if (!old) return bkStatus("Pilih rekening lama");
        if (!bq("#bk-swap-prov").value) return bkStatus("Pilih " + BK_LABEL[bkTypeSel.swap] + " baru dulu");
        const p = bkParseProv(bq("#bk-swap-prov").value);
        const no = bkCleanNo(bq("#bk-swap-no").value);
        if (!no) return bkStatus("Nomor baru wajib diisi");
        const name = (bq("#bk-swap-name").value.trim() || bkAccName() || old.name).toUpperCase();
        bq("#bk-swap-no").value = "";
        bkRun([
            ...bkRenameStep(name),
            { type: "add", label: "Menambah " + BK_LABEL[p.method] + " baru", method: p.method, provider: p.value, no, name },
            { type: "edit", label: "Menonaktifkan rekening lama", id: old.id, status: 0 },
        ]);
    };

    // PERBAIKI
    bq("#bk-fix-go").onclick = async () => {
        if (!(await bkReady())) return;
        const old = bkGetRows().find((r) => r.id === bq("#bk-fix-old").value);
        if (!old) return bkStatus("Pilih rekening");
        const no = bkCleanNo(bq("#bk-fix-no").value);
        if (!no) return bkStatus("Nomor baru wajib diisi");
        bq("#bk-fix-no").value = "";
        bkRun([{ type: "edit", label: "Memperbaiki nomor", id: old.id, no }]);
    };

    // Tekan Enter = jalan
    const BK_ENTER = {
        "bk-add-prov": "#bk-add-go", "bk-add-no": "#bk-add-go", "bk-add-name": "#bk-add-go",
        "bk-swap-old": "#bk-swap-go", "bk-swap-prov": "#bk-swap-go", "bk-swap-no": "#bk-swap-go", "bk-swap-name": "#bk-swap-go",
        "bk-fix-old": "#bk-fix-go", "bk-fix-no": "#bk-fix-go",
    };
    bankBox.addEventListener("keydown", (e) => {
        if (e.key !== "Enter" || e.isComposing || e.repeat) return;
        const target = BK_ENTER[e.target.id];
        if (!target) return;
        e.preventDefault();
        e.stopPropagation();
        bq(target).click();
    });

    // Setelah auto search (halaman reload), buka lagi panel Bank untuk member yang sama
    if (sessionStorage.getItem(BK_REOPEN_KEY) === "1") {
        sessionStorage.removeItem(BK_REOPEN_KEY);
        bkWaitFor(bkDetectMember, 15000).then((m) => { if (m) bukaBank(); });
    }

    onStop(() => { if (bkFrame) bkFrame.remove(); });

    } // akhir APP

    // file ini dipanggil sama tombol Update cuma buat ngambil APP versi barunya (bagian di bawah ga jalan)
    if (typeof __HOT__ === 'object' && __HOT__) { __HOT__.APP = APP; __HOT__.VERSION = VERSION; return; }

    // #####################################################################
    // UPDATER: tombol 🔄 -> download versi baru -> copot versi lama -> pasang versi baru. Tanpa refresh.
    // #####################################################################
    const K_UPD = 'upd.cache';
    const lg = (...a) => console.log('%c[CS Tools Update]', 'color:#7c3aed;font-weight:bold', ...a);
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
        new Function('GM_getValue', 'GM_setValue', 'unsafeWindow', 'GM_xmlhttpRequest', 'GM_registerMenuCommand', 'GM_info', '__HOT__',
            code + '\n//# sourceURL=cs-tools-v' + ver + '.user.js')(
            GM_getValue, GM_setValue, PWIN, GM_xmlhttpRequest, GM_registerMenuCommand, { script: { version: ver } }, h);
        if (typeof h.APP !== 'function') throw new Error('format file beda');
        return h;
    }
    function fetchCode() {
        return new Promise((res, rej) => GM_xmlhttpRequest({
            method: 'GET',
            url: UPDATE_URL + (UPDATE_URL.includes('?') ? '&' : '?') + 't=' + Date.now(),
            nocache: true,
            timeout: 20000,
            onload: (r) => (r.status === 200 ? res(r.responseText) : rej(new Error('HTTP ' + r.status))),
            onerror: () => rej(new Error('jaringan error')),
            ontimeout: () => rej(new Error('timeout')),
        }));
    }

    const env = { version: VERSION, stop: null, refreshUpd: null };
    const U = { st: 'idle', ver: '', msg: '', h: null, code: '' };
    const refresh = () => { try { if (env.refreshUpd) env.refreshUpd(); } catch (e) { /* */ } };

    async function check() {
        if (U.st === 'checking' || U.st === 'applying') return;
        U.st = 'checking';
        refresh();
        try {
            const code = await fetchCode();
            const h = unpack(code);
            if (cmpVer(h.VERSION, env.version) > 0) Object.assign(U, { st: 'avail', ver: h.VERSION, h, code });
            else U.st = 'latest';
        } catch (e) {
            Object.assign(U, { st: 'error', msg: e.message });
            lg('Gagal cek update:', e.message);
        }
        refresh();
    }
    function run(fn) {
        env.stop = null;
        try { fn(env); return true; } catch (e) {
            console.error('[CS Tools Update] script gagal jalan:', e);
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
            toast(`✅ CS Tools ke-update ke v${U.ver} (tanpa refresh)`);
            U.st = 'latest';
        } else {                                       // versi baru error -> balik ke versi lama
            run(oldFn);
            env.version = oldVer;
            Object.assign(U, { st: 'error', msg: 'versi baru error, balik ke versi lama' });
            toast(`⚠️ v${U.ver} error, tetap pakai v${oldVer}. Cek Console (F12).`);
        }
        refresh();
    }
    env.updClick = async () => {
        if (U.st !== 'avail') await check();
        if (U.st === 'avail') apply();
        else if (U.st === 'latest') toast(`✅ Sudah versi terbaru (v${env.version})`);
        else if (U.st === 'error') toast(`⚠️ Gagal cek update: ${U.msg}`);
    };
    env.updLabel = () => ({
        checking: 'Ngecek update...',
        applying: 'Masang update...',
        avail: `v${env.version} → v${U.ver} tersedia, klik untuk update`,
        error: `v${env.version} · gagal cek (${U.msg})`,
    }[U.st] || `Versi v${env.version} · klik untuk cek update`);
    env.updBusy = () => U.st === 'checking' || U.st === 'applying';
    env.updAvail = () => U.st === 'avail';

    let toastBox = null;
    function toast(msg) {
        if (toastBox) toastBox.remove();
        toastBox = document.createElement('div');
        toastBox.textContent = msg;
        toastBox.style.cssText = 'position:fixed;right:16px;bottom:16px;z-index:2147483647;background:#1f2229;color:#eee;'
            + 'font:600 12px system-ui,sans-serif;padding:10px 14px;border-radius:8px;box-shadow:0 4px 16px #0008;max-width:360px';
        (document.body || document.documentElement).appendChild(toastBox);
        const b = toastBox;
        window.setTimeout(() => { b.remove(); if (toastBox === b) toastBox = null; }, 5000);
    }

    // ---------- mulai ----------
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
        refresh();
        lg(`v${env.version} jalan`);

        const autoCheck = async () => { await check(); if (AUTO_UPDATE && U.st === 'avail') apply(); };
        window.setTimeout(autoCheck, 15000);
        window.setInterval(autoCheck, CEK_MENIT * 60000);
        GM_registerMenuCommand('🔄 Update CS Tools sekarang', () => env.updClick());
        GM_registerMenuCommand('↺ Reset posisi & ukuran panel', () => {
            localStorage.removeItem('csToolsLayoutV1');
            if (env.stop) env.stop();
            run(curFn);
            refresh();
        });
    }
    if (document.body) boot();
    else document.addEventListener('DOMContentLoaded', boot, { once: true });

})();
