# CS Helper

Tampermonkey userscript: CS Inbox Helper + Sapaan + Auto Reply (LiveChat & Text).

**Install:** buka https://raw.githubusercontent.com/stevenkwok07/cs-helper/main/cs-helper.user.js lalu klik Install di Tampermonkey.

**Revisi:** edit `cs-helper.user.js`, naikin `@version`, commit. Semua komputer tinggal klik tombol Update (tanpa refresh).

**📤 Export arsip → Excel (v2.9.0):** panel 🤖 → buka "📤 Export arsip chat → Excel", isi tanggal Dari / s/d, klik Export. Arsip ditarik lewat login LiveChat di tab itu, tiap balasan agent dinilai pakai aturan `apps-script/Kode.gs` (kasar / tidak sopan / balas asal), hasilnya file .xlsx (Ringkasan, Kalimat unik, Ditandai, opsional Semua balasan). Kata tambahan dari "Atur kata" ikut dipakai kalau Kode.gs sudah v3.1. Kalau aturan di Kode.gs diubah, samakan juga salinannya di BAGIAN G `cs-helper.user.js`. **v2.10.0:** hasil tarikan disimpan per hari di browser (IndexedDB): tab hang / refresh / update → klik Export lagi, lanjut dari hari terakhir; "💾 Download dari simpanan" = nilai ulang + Excel tanpa tarik ulang; 🗑 = hapus simpanan. ID member, nomor & nama rekening tidak ikut dinilai (Kode.gs v3.2 `bersih_`).

**Text (v2.11.0):** sapaan, auto reply + panel 🤖 (tombol "Bot" di atas Settings), cek WD / #dc / #wal + tombol Cek WD / Cek TO di header chat, dan Export arsip sekarang jalan juga di text.com (koneksinya sama dengan LiveChat). **v2.12.0:** catat nama CS (isi "Saya" di menu ⚙️ daftar chat, double-click bubble agent = "Dibalas oleh", setor ke Google) sekarang jalan juga di Text, plus baris "Jalur cek WD" ikut muncul di menu Text, dan menu ⚙️ Text dilebarin biar tulisannya nggak kepotong. **v2.12.1:** Text: canned response buat sapaan dibaca dari memori Text (nggak nyangkut "nunggu canned" lagi), centang auto reply sebaris sama nama, auto reply / sapaan nggak ngulang tiap detik pas kena "Too many requests" (jeda 30 dtk, tarik daftar chat min. 3 dtk sekali). **v2.12.2:** centang auto reply di Text bisa diklik (dulu ketutup tombol transparan kartu chat). **v2.12.3:** LiveChat & Text dipisah (tab pengirim, akun agent, setelan sapaan & auto reply), jadi auto reply Text tetap jalan walau LiveChat kebuka; isi balasan cukup ditandai angka `1`, `2`, dst; alasan chat yang dicentang nggak dibalas muncul di log 🤖. **v2.12.4:** auto reply langsung dari notif pesan masuk (nggak nunggu tarik daftar chat), jeda 30 dtk dihapus, tarikan daftar chat jauh lebih sedikit.

**Apps Script (catatan nama CS):** `apps-script/Kode.gs` → salin seluruh isinya ke Kode.gs di Apps Script, lalu Terapkan > Kelola deployment > Edit > Versi baru > Terapkan.

---

# CS Tools + Bank Helper (Account Listing)

Reset Password, Buka Kunci / Kunci, Reset PIN, Ganti Nama, Bank Helper.

**Install:** buka https://raw.githubusercontent.com/stevenkwok07/cs-helper/main/cs-tools.user.js lalu klik Install di Tampermonkey.

**Ukuran panel:** pegangan TENGAH kanan = lebarin / kecilin tombol (semua tetap kelihatan). Pegangan POJOK kanan bawah = split view (tombol tetap ukuran, yang ga muat ketutup sampai dilebarin lagi). `A−` / `A+` = zoom isi panel, `➖` = kecilkan jadi judul aja, tombol `⤵ Turun ke bawah` di bawah panel = tombol yang ketutup (split view) turun ke baris bawah, `🧩 Tombol` di atas = pilih tombol mana yang tampil / disembunyikan, double-click judul = reset. Posisi & ukuran tersimpan.

**Revisi:** edit `cs-tools.user.js`, naikin `@version` (mis. `2026.11.30.4` → `2026.11.30.5`), commit. Semua komputer tinggal klik 🔄 di panel (tanpa refresh).

---

# WD Auto Manager (Dashboard)

**v3.3.8 + Loader 1.4.0:** Akun & rekening: form Tambah / Ganti / Perbaiki diganti kotak **Cek rekening** (nomor + bank, bebas urutan, tempel langsung dicek). Hasil diambil dari API cekrekmega. Loader **wajib di-install ulang sekali** karena ada izin domain baru.

**v3.3.7:** Akun & rekening: search jauh lebih cepat (di GIGA dulu nunggu 8 detik buat kolom yang nggak ada), Account Name kebaca lagi, dan ada tombol **Cek rekening** (cekrekmega) di Ubah rekening + tiap baris rekening.

**v3.3.6:** begitu cek WB100% kelar, WD yang lolos langsung di-confirm. Sebelumnya nunggu Search berikutnya (± 5 detik). Aturan confirm / reject nggak berubah.

**v3.3.5:** klik Confirm / Reject langsung kelihatan di baris (Mengirim…) dan tombolnya dikunci selama diproses. Refresh tabel sesudahnya jalan di belakang, jadi WD berikutnya bisa langsung diklik. WD yang lagi di PG ada tulisan kenapa Reject dikunci. Aturan confirm / reject nggak berubah.

**v3.3.4:** di tabel WD Beranda, baris WD 2 juta ke atas berwarna biru. Baris lain (pending, refund, dll) tanpa warna.

**v3.3.3:** Settlement › Deposit per sesi: angka pakai koma (224,302,107), kolom Bersih sekarang sebelum Fee.

**v3.3.2:** kolom Status nampilin status qrishoki (PENDING / PREPROCESSING / SUCCESS / REFUND dll) buat WD yang udah dikirim ke PG, bukan tulisan Double confirm. Confirm buat double confirm tetap dikunci. Cek WD sekarang ada turnover & win/lose per provider (dari WD Checker), per hari, dan link tiket di BO. GIGA cuma nama provider.

**Tampilan baru (v3.3.1):** susunannya ngikutin `design/wd-manager`. **Beranda** = status JALAN / BERHENTI, tabel WD pending (salin username, nomor rekening, dan CEK WD / CUT SALDO dari kolom Status; Confirm / Reject per baris), aktivitas. **Cek WD** = turnover dan win/lose per jenis taruhan (WD 2 juta ke atas), risky level, INVALID WB100%. **Pengaturan** = aksi per bank, batas nominal, aturan otomatis, refund, alasan reject. Tombol **Tampilan lama** balikin tampilan sebelumnya (Adjust saldo cuma ada di situ). Logika confirm / reject nggak berubah.

**GAGAL PG v3.2.2:** DOUBLE CONFIRM abu-abu yang status BO-nya `processing to qrishoki` (tulisan BO, huruf kecil) tapi TID-nya nggak ada di qrishoki (dicek ulang semua status) ikut di-reject. Status qrishoki asli tampil kapital (PENDING / PROCESSING) → nggak disentuh.

**📒 Buku vs BO, kiri kanan (v3.2.1):** baris yang kiri (UP / CUT CREDIT) = total kanan (kolom bank), mis. kiri +10.000 & kanan +10.000 = coin 0 → kanan plus **nggak dihitung deposit bank** (walau ada USER ID), cuma masuk info. Kiri: + nambah coin agent, − kurang. Kanan kebalikannya: + kurang coin agent, − nambah.

**🚫 Auto reject GAGAL PG (v3.2.0):** saklar baru di panel Auto Reject (default OFF, ada konfirmasi pas dinyalain). WD yang udah dikirim ke Payment Gateway dari dashboard, tapi barisnya balik **abu-abu / putih** (nggak oren, nggak In Progress) dan TID-nya **nggak ada sama sekali di qrishoki** (status apa pun) → di-reject pakai **Alasan Reject GAGAL PG** (dropdown, bisa diatur). Sebelum reject, qrishoki dicek ulang detik itu; ada → nggak di-reject. Pengaman 20 detik setelah dikirim ke PG. DOUBLE CONFIRM nggak ikut. Ikut saklar Auto Reject. Catatan kirim PG disimpan per web, per browser (1 hari).

**Selisih Withdraw (v3.1.1):** sisi BO sekarang ngitung WD yang diproses Payment Gateway (tanda `-:` di jam) **plus** WD yang di-approve akun qrishoki (kolom *Comfirmed/Rejected by* = `xxx@qrishoki`, mis. `mega777@qrishoki`), yang nggak ada tanda `-:`.

**Jenis bank / e-wallet per web (v2.44.0):** daftar gateway Auto Confirm / Reject dibaca dari dropdown filter **Bank** (`#bank_id`) di halaman Instant Transaction, jadi ngikutin web masing-masing (UG: value angka / `_e`, GIGA: `Bank / X`, `E-wallet / X`). Pulsa, Payment Gateway, QRIS, dan bank yang namanya sama dengan PG (mis. NETZPAY) dibuang. Hasilnya disimpan per domain; kalau dropdown nggak kebaca, pakai simpanan / daftar cadangan.

Auto Confirm / Reject WD di Instant Transaction (UG & GIGA) + cek refund & status qrishoki + auto suspend + Account Management + Adjust Deposit / Withdrawal.

**✋ WD Manual (v3.1.0):** menu baru di dashboard, tampilan tabel biasa: **ID · NOMINAL · STATUS (J)** + keterangan. WD tetap tampil sampai J = **SUCCESS** (walau udah keluar dari tabel pending BO).
- **🏦 Bank MANUAL** (per web): centang bank / e-wallet yang ditransfer manual. Bank yang lagi **Auto Confirm PG** (tanda **⚡ PG**, mis. SEABANK) tetap diproses Payment Gateway, **nggak dimanualin** walau dicentang. Yang masuk manual = bank MANUAL, bukan DOUBLE CONFIRM / REFUND / INVALID WB100%, nggak oren di BO.
- **Kolom:** yang ditulis / di-copy cuma **K–U** = baris tabel BO apa adanya (No. · Transaction Date · Transaction ID · Account Name · Username · Ref No · Fund Method · Bank Details · Status · Receipt · Debit). **B (ID)**, **G (NOMINAL)**, **J (STATUS: SUCCESS / note)** = kolom sheet sendiri, cuma **dibaca** dari baris yang sama & ditampilin di panel. `⧉ Copy` = dipisah TAB.
- **🔗 Auto kirim ke sheet** (per web, **tanpa Apps Script**): paste link sheet → 💾 Simpan link → centang. WD manual otomatis ditulis ke tab dari `#gid` link (nggak ada gid = tab pertama), mulai **kolom K** di bawah baris terakhir yang ada isinya di kolom K. TID yang udah ada di kolom M nggak dikirim ulang (aman beberapa PC). **Jalur cepat:** WD baru langsung ditempel (cuma baca K:M buat cari baris terakhir) → warna dicek → BOT + confirm langsung nyusul. B / G / J + warna dibaca ulang tiap ±5 detik. Kena limit Google → jeda 30 detik. J cuma diisi BOT kalau masih kosong (udah BOT / SUCCESS → langsung confirm, isi lain → dibiarin). Nulisnya lewat Google Sheets API pakai **🤖 Akun robot** (Selisih → 📒 Buku vs BO); sheet harus di-Bagikan ke email robot sebagai **Editor**.
- **✅ Auto confirm MANUAL** (per web, default OFF, minta konfirmasi waktu dinyalain): WD < 2 juta → tempel K–U → warna langsung dicek → **nggak merah**: J diisi **BOT** → confirm di BO **di belakang layar** pakai Payment Type **Manual** (`payment=0`). **Merah**: dibiarin (nggak BOT, nggak di-approve), ditandai 🔴 MERAH. WD **≥ 2 juta** nggak ditempel dulu: baru ditempel & diproses setelah diklik **✓ Proses** (per baris) / **✓ Confirm ≥ 2jt**. Gagal → nggak dicoba ulang 10 menit. Habis confirm baris malah jadi oren (diproses PG) → saklar otomatis dimatiin + catatan di Log.
- **📦 Pindah ke buku coin (E-wallet):** isi **Batas baris** (default 400) + centang **Auto pindah**. Baris terakhir AUTOWD sampai batas → WD baru stop ditempel, dashboard nampilin **⏸ LAGI DIPINDAH MOHON TUNGGU** → nunggu semua ROBOT COMMAND (J) AUTOWD SUCCESS (ada FAILED: tunggu 5 menit, lewat itu peringatan) → **Sumber** (pilih dari daftar sheet di sheet bot, default COPY E-WALLET) disalin ke **Tujuan** (link buku, default buku 📒 Buku vs BO, + pilih sheet; ada link 🔗 buka tujuan). Kolom dicari dari judul: USERID → USER ID, TIME (jam) → TIME, BCA WD xx → BCA WD xx (cuma sel yang ada nominalnya), NAME → BANK NAME, RECEIPT → RECEIPT, mulai sesudah USER ID terakhir; USER ID + jam yang udah ada dilewati → saldo AUTOWD (BCA WD 01–07 di A1:B9) dicocokin sama buku coin baris 4 (beda: cek lagi 5 menit → peringatan). `📦 Pindah sekarang` = jalanin manual. Ngosongin AUTOWD belum otomatis: habis pindah kosongin dulu, terus klik **▶ Lanjut auto**. Buku coin harus di-share ke email robot sebagai **Editor**. WD bank (COPY BANK) belum.
- **Pengaman:** WD yang udah masuk sheet manual **nggak pernah di-confirm lewat PG** (auto, Confirm ≥ 2jt, Confirm Terpilih). Disimpan per web 3 hari.

**Cek INVALID WB100% (v2.92.0):** logika script *CEK PROMO WB100% INVALID* masuk ke WD Auto Manager. Tiap WD pending dicek (member ambil **WELCOME BONUS 100%** klaim mulai 2026-12-05 + bank daftar E-wallet / SEABANK / JENIUS / BTPN / JAGO / ALLO):
- **INVALID WB100%** (WD duluan setelah klaim / redepo tapi saldo WB kebawa / WB masih jalan) → WD **nggak di-confirm** (auto, Confirm ≥ 2jt, maupun Confirm Terpilih), muncul di panel 🎁 dengan format:
```
CUT SALDO

username
1.250.000
PELANGGARAN WB100%
```
  Potongan = saldo sekarang + WD pending − modal (deposit waktu klaim WB). Rinciannya ditampilin di bawah format.
- **CANCEL PROMO WB100%** (WB belum dimainkan) → WD ditahan juga.
- Lolos (nggak ambil WB / bank aman / saldo WB udah hangus / udah dicut) → diproses kayak biasa. Selama masih dicek, WD ditahan dulu (beberapa detik).
- Saklar **Cek INVALID WB100%** ada di panel Auto Confirm (bawah NEW MEMBER). Aturan (bank terlarang, tanggal mulai) di konstanta `WB_*` di `wd-auto-manager.user.js`.

**Copy WD REFUND (v2.87.0):** di Withdraw Report qrishoki, baris status **Refund** yang di BO udah **CONFIRMED** dapet tombol `⧉ Copy WD REFUND` di kolom Status. ID dicari tab BO dari Transaction New Record pakai TID. Isi yang disalin:
```
ID : username
NOMINAL : 1,250,000
WD REFUND
TID : BACADAFZ2ED
```
Kalau udah ada Adjustment kredit (Confirmed, notes ada TID-nya / ada "REFUND" + nominal sama) → badge **✓ DONE ADJUST**. Tab BO web-nya harus kebuka.

**Install (pakai loader, ~100 baris):** buka https://raw.githubusercontent.com/stevenkwok07/cs-helper/main/wd-auto-manager.loader.user.js lalu klik Install di Tampermonkey. Script lengkap yang lama (`wd-auto-manager.user.js`) **matikan / uninstall** dari Tampermonkey.

Loader cuma isi header + pengambil kode. Kode lengkapnya tetap di `wd-auto-manager.user.js` di repo ini: diambil sekali, disimpan di browser, lalu dijalankan tiap halaman dibuka (nggak nunggu GitHub).

**Revisi:** edit `wd-auto-manager.user.js`, naikin `@version` (mis. `2.32.0` → `2.32.1`), commit. Semua komputer: klik `⬆ Update` di dashboard (langsung kepasang **tanpa refresh**), atau otomatis kepakai waktu halaman dibuka lagi.
Loader (`wd-auto-manager.loader.user.js`) cuma perlu diubah & di-install ulang kalau ada domain / izin baru (`@include`, `@match`, `@grant`, `@connect`).

---

# Coin Log vs BO per TID (script terpisah, sementara)

> **Udah masuk WD Auto Manager v2.89.0:** menu Selisih → **📒 Buku vs BO**. Link buku & akun robot otomatis ikut setelan 📒 Cek Buku. Script terpisah ini boleh di-uninstall (kalau masih ke-install, tampilannya otomatis disembunyiin sama WD Manager).

Dipisah dari WD Auto Manager biar revisinya nggak numpuk. Tombol **🪙 Coin Log vs BO** di kiri bawah halaman Instant Transaction.

**Install:** buka https://raw.githubusercontent.com/stevenkwok07/cs-helper/main/coin-log-vs-bo.user.js lalu klik Install di Tampermonkey. Jalan bareng WD Auto Manager (nggak bentrok).

- Coin Log: cara narik sama kayak menu 🪙 Coin Log (D 01:00:00 – D+1 00:59:59, jam Coin Log = jam BO + 1 jam).
- BO: Transaction New Record · Confirm · Fund Method ALL, jam **confirm** D 00:00 – 23:59 WIB (ditarik tgl D + kemarin jam 20–23).
- Dicocokin per TID, arah harus **kebalik**: BO Credit = Coin Log Debit, BO Debit = Coin Log Credit.
- Hasil: Cocok · Arah nggak kebalik · Nominal beda / dobel · Coin Log saja (dicari lagi per TID di BO 7 hari) · BO saja · BO confirm besok (info). Salin tabel / Excel.

**📒 Buku (v0.2.0):** paste link Google Sheet buku web itu → 💾 Simpan (per web). Dibaca pakai login Google Chrome ini, atau 🤖 Akun robot (kunci .json service account, buku di-share Viewer ke email robot).
- COIN buku s/d tanggal (rumus COIN HISTORY!A3) vs saldo akhir Coin Log → target selisih **0**. Ada selisih kemarin + selisih baru.
- Buku vs BO (BO = yang confirm di periode Coin Log): **QRISHOKI Deposit & Withdraw total aja** (nggak per ID), Promotion / Rebate / Reff total.
- Sisanya **per USER ID** kayak PAGE CARI SELISIH: BO (Username, Nominal) · USER ID · Selisih · Buku (UP / CUT, Date, Time, CS, User ID, Nominal). Salin / Excel.
- "Selisih baru dari mana" = semua selisih di atas dijumlah (+ top up & Coin Log tanpa pasangan BO), harus sama dengan selisih coin hari itu.

**Revisi:** edit `coin-log-vs-bo.user.js`, naikin `@version`, commit. Tampermonkey update otomatis (atau Utilities → Check for updates).

---

# Kunci Member (UG & GIGA)

Kunci / buka kunci sampai 20 member sekaligus dari halaman Account Listing, lewat GET/POST langsung (tanpa klik tabel, tanpa iframe). Kotaknya di kanan bawah.

**Install:** buka https://raw.githubusercontent.com/stevenkwok07/cs-helper/main/kunci-member.user.js lalu klik Install di Tampermonkey.

- **Cek** = cuma baca status. **Kunci** = Status Off + Suspended. **Buka** = Status On + Suspend No.
- Username harus persis sama. Yang statusnya udah sesuai dilewati. Sesudah simpan, member dicek ulang.
- UG: `POST /_account_listing/<ID>` · GIGA: `POST /update_account_listing`. Isian lain dikirim apa adanya.
- Pencarian udah dicoba di BO UG asli. Kunci / Buka baru dites di BO tiruan, jadi coba pakai akun tes dulu.

---

# Desain baru WD Manager (contoh tampilan)

Folder `design/wd-manager/`: buka `index.html` di browser. Semua data di situ contoh, dan tombolnya nggak ngirim apa-apa ke BO. Dasar tampilan WD Auto Manager v3.3.1 ke atas.
