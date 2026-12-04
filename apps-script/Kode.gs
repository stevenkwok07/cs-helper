// Inbox Helper - catatan nama CS (Google Apps Script) - versi 3.2 (simpan di Google Drive, halaman Search)
// v3.2 (userscript 2.10.0): ID member / nomor / nama rekening tidak ikut dinilai kasar / tidak sopan (bersih_).
// v3.1 (userscript 2.9.0): ?a=kata -> kata tambahan dari "Atur kata" ikut dipakai tombol Export Arsip.
// v3 (userscript 2.8.x): ID pesan yang sama TIDAK disimpan dobel. Catatan "Teman lain" diganti otomatis kalau PC lain
//     menyetor nama asli untuk pesan itu. ?a=who bisa cari rentang jam (ts .. ts2).
// Ganti seluruh isi Kode.gs dengan file ini. Lalu: Terapkan > Kelola deployment > Edit > Versi baru > Terapkan.
// Sekali saja: pilih fungsi "pasangJadwal" di atas lalu klik Jalankan (untuk hapus otomatis data > KEEP_DAYS hari).
const KEY = 'Tester123';         // HARUS sama dengan WHO_KEY di userscript (sebaiknya ganti ke kode acak yang panjang)
const TZ = 'Asia/Jakarta';       // zona waktu tanggal & jam (WIB, sama dengan UTC+7)
const KEEP_DAYS = 120;           // ±4 bulan. Lebih lama -> disimpan jadi arsip .zip (berisi CSV untuk Excel), lalu dihapus
const ROOT = 'CS-Nama-Data';     // folder di Google Drive
const REKAP_JAM = 7;             // jam kirim rekap harian Telegram (WIB), berisi data KEMARIN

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
let LISTS = null;
function lists_() {
  if (!LISTS) {
    const p = PropertiesService.getScriptProperties();
    LISTS = { kasar: KASAR.concat(list_(p.getProperty('KASAR_X'))), ketus: KETUS.concat(list_(p.getProperty('KETUS_X'))),
      persis: PERSIS.concat(list_(p.getProperty('PERSIS_X'))) };
  }
  return LISTS;
}
function ambilKata(k) {
  if (k !== KEY) return { ok: false, err: 'Kode salah' };
  const p = PropertiesService.getScriptProperties();
  return { ok: true, kasar: p.getProperty('KASAR_X') || '', ketus: p.getProperty('KETUS_X') || '', persis: p.getProperty('PERSIS_X') || '',
    topik: p.getProperty('TOPIK_X') || '' };
}
function simpanKata(k, kasar, ketus, persis, topik) {
  if (k !== KEY) return { ok: false, err: 'Kode salah' };
  const p = PropertiesService.getScriptProperties();
  p.setProperty('KASAR_X', String(kasar || '').slice(0, 8000));
  p.setProperty('KETUS_X', String(ketus || '').slice(0, 8000));
  if (persis != null) p.setProperty('PERSIS_X', String(persis || '').slice(0, 8000));
  if (topik != null) p.setProperty('TOPIK_X', String(topik || '').slice(0, 8000));
  LISTS = null; TOP = null;
  return { ok: true };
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
  const x = PropertiesService.getScriptProperties().getProperty('TOPIK_X') || '';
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

// Struktur Drive: CS-Nama-Data/data/2026-11-27/07.tsv (1 file per jam), CS-Nama-Data/arsip/2026-11-27.zip
// Isi 1 baris: jam(ms) \t idPesan \t thread \t chat \t namaCS \t member \t web \t akun \t isi \t pesan member
// Hasil cek AI: data/<tanggal>/ai.tsv -> idPesan \t ok|asal|skip \t alasan
const COLS = ['ts', 'id', 'thread', 'chat', 'cs', 'member', 'web', 'akun'];
const TEMAN = 'Teman lain';      // HARUS sama dengan TEMAN di userscript (balasan yang bukan dari PC yang pakai script)

function folder_(parent, name, create) {
  const it = parent.getFoldersByName(name);
  if (it.hasNext()) return it.next();
  return create ? parent.createFolder(name) : null;
}
function root_() { return folder_(DriveApp.getRootFolder(), ROOT, true); }
const day_ = (ms) => Utilities.formatDate(new Date(ms), TZ, 'yyyy-MM-dd');
const hour_ = (ms) => Utilities.formatDate(new Date(ms), TZ, 'HH');
const safe_ = (s, n) => String(s == null ? '' : s).replace(/[\t\r\n]/g, ' ').slice(0, n);
// isi balasan: \ -> \\ , baris baru -> \n (1 catatan tetap 1 baris file)
const enc_ = (s) => String(s == null ? '' : s).slice(0, 1000).replace(/\\/g, '\\\\').replace(/\r?\n/g, '\\n').replace(/[\t\r]/g, ' ');
const dec_ = (s) => String(s == null ? '' : s).replace(/\\(\\|n)/g, (m, c) => (c === 'n' ? '\n' : '\\'));
const json_ = (o) => ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);

function readFile_(dayFolder, hh) {
  if (!dayFolder) return [];
  const it = dayFolder.getFilesByName(hh + '.tsv');
  if (!it.hasNext()) return [];
  return it.next().getBlob().getDataAsString().split('\n').filter(String).map((l) => l.split('\t'));
}

// ---------- userscript menyetor: {k, rows: [[ts, id, thread, chat, cs, member, web, akun], ...]} ----------
function doPost(e) {
  let b;
  try { b = JSON.parse(e.postData.contents); } catch (x) { return json_({ ok: false, err: 'format' }); }
  if (!b || b.k !== KEY) return json_({ ok: false, err: 'kode salah' });
  const groups = {}, flagged = [];
  for (const r of (Array.isArray(b.rows) ? b.rows : []).slice(0, 5000)) {
    if (!Array.isArray(r) || !/^[A-Z0-9]+_\d+$/.test(String(r[1])) || !(+r[0] > 0)) continue;
    const ts = +r[0];
    const line = [ts, r[1], safe_(r[2], 20), safe_(r[3], 20), safe_(r[4], 30), safe_(r[5], 60), safe_(r[6], 40), safe_(r[7], 80), enc_(r[8]), enc_(r[9])].join('\t');
    const g = day_(ts) + '/' + hour_(ts);
    (groups[g] = groups[g] || []).push({ id: String(r[1]), cs: safe_(r[4], 30), line, r, ts });
  }
  const keys = Object.keys(groups);
  if (!keys.length) return json_({ ok: true, n: 0 });
  let n = 0;
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(60000)) return json_({ ok: false, err: 'sibuk' });
  try {
    const data = folder_(root_(), 'data', true);
    for (const g of keys) {
      const [d, hh] = g.split('/');
      const df = folder_(data, d, true);
      const it = df.getFilesByName(hh + '.tsv');
      const f = it.hasNext() ? it.next() : null;
      const lines = f ? f.getBlob().getDataAsString().split('\n').filter(String) : [];
      const at = {};                                    // v3: idPesan -> nomor baris (cegah dobel)
      lines.forEach((l, i) => { at[l.split('\t')[1]] = i; });
      let changed = false;
      for (const x of groups[g]) {
        const i = at[x.id];
        if (i == null) {                                // baru
          at[x.id] = lines.length; lines.push(x.line); changed = true; n++;
          const nd = nada_(x.r[8], x.r[5], x.r[9]);   // Telegram: hanya tidak sopan / kasar (balas asal cukup difilter di halaman Search)
          if (nd) flagged.push({ ts: x.ts, cs: x.cs, member: safe_(x.r[5], 60), web: safe_(x.r[6], 40), sesi: safe_(x.r[2], 20),
            isi: String(x.r[8] || '').slice(0, 300), tanya: '', nd, as: '' });
        } else if (lines[i].split('\t')[4] === TEMAN && x.cs !== TEMAN) {   // "Teman lain" -> nama asli
          lines[i] = x.line; changed = true; n++;
        }                                               // selain itu: sudah ada -> dilewati
      }
      if (!changed) continue;
      const body = lines.join('\n') + '\n';
      if (f) f.setContent(body); else df.createFile(hh + '.tsv', body, MimeType.PLAIN_TEXT);
    }
  } finally { lock.releaseLock(); }
  if (flagged.length) { try { notifNada_(flagged); } catch (x) { console.error('Telegram gagal', x); } }
  return json_({ ok: true, n });
}

// ---------- popup userscript (?a=who) / halaman Search (tanpa parameter) ----------
function doGet(e) {
  const p = (e && e.parameter) || {};
  if (p.a === 'kata') return json_(ambilKata(p.k));   // v3.1: daftar kata tambahan (Atur kata) untuk Export Arsip di userscript
  if (p.a === 'who') {
    if (p.k !== KEY) return json_({ ok: false });
    const tid = String(p.thread || '');
    if (!/^[A-Z0-9]{6,}$/.test(tid)) return json_({ ok: false });
    const data = folder_(root_(), 'data', false);
    const rows = {};
    if (data) {
      const ts = +p.ts || 0, ts2 = Math.min(+p.ts2 || 0, ts + 26 * 3600000);
      const spots = ts && ts2 > ts                     // v3: rentang jam ts .. ts2 (maks 26 jam)
        ? (() => { const o = [], seen = {};
          for (let t = ts - (ts % 3600000); t <= ts2; t += 3600000) { const k = day_(t) + hour_(t); if (!seen[k]) { seen[k] = 1; o.push([day_(t), hour_(t)]); } }
          return o; })()
        : ts ? [[day_(ts), hour_(ts)]]
        : [0, 1].flatMap((d) => { const day = day_(Date.now() - d * 86400000);
          return Array.from({ length: 24 }, (_, h) => [day, String(h).padStart(2, '0')]); });
      for (const [d, hh] of spots) {
        for (const c of readFile_(folder_(data, d, false), hh)) if (c[2] === tid) rows[c[1]] = [c[4], +c[0]];
      }
    }
    return json_({ ok: true, rows });
  }
  return HtmlService.createHtmlOutput(PAGE).setTitle('Cari Nama CS')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1');
}

// dipanggil dari halaman Search (google.script.run)
function aiMap_(df) {
  const m = {};
  const it = df && df.getFilesByName('ai.tsv');
  if (it && it.hasNext()) for (const l of it.next().getBlob().getDataAsString().split('\n')) {
    const c = l.split('\t');
    if (c[0]) m[c[0]] = c[1] + '|' + (c[2] || '');
  }
  return m;
}
function cari(k, tanggal, member, web, hanyaKetus, kata, hanyaAsal) {
  const q = String(kata || '').trim().toLowerCase();
  if (k !== KEY) return { ok: false, err: 'Kode salah' };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(tanggal))) return { ok: false, err: 'Tanggal belum diisi' };
  const data = folder_(root_(), 'data', false);
  const df = data && folder_(data, tanggal, false);
  if (!df) return { ok: true, rows: [], total: 0 };
  const m = String(member || '').trim().toLowerCase(), w = String(web || '').trim().toLowerCase();
  const out = [], AI = aiMap_(df);
  let total = 0;
  const files = [];
  const it = df.getFiles();
  while (it.hasNext()) { const f = it.next(); if (/^\d{2}\.tsv$/.test(f.getName())) files.push(f); }
  files.sort((a, b) => a.getName().localeCompare(b.getName()));
  for (const f of files) {
    for (const l of f.getBlob().getDataAsString().split('\n')) {
      if (!l) continue;
      const c = l.split('\t');
      if (m && String(c[5]).toLowerCase().indexOf(m) < 0) continue;
      if (w && String(c[6]).toLowerCase().indexOf(w) < 0) continue;
      const isi = dec_(c[8]), nd = nada_(isi, c[5], dec_(c[9]));
      if (hanyaKetus && !nd) continue;
      if (q && isi.toLowerCase().indexOf(q) < 0) continue;
      const ai = AI[c[1]] || '', tanya = dec_(c[9]), rr = cocok_(tanya, isi);
      if (hanyaAsal && !(/^asal/.test(ai) || (!ai && /^asal/.test(rr)))) continue;   // AI (kalau ada) menang atas aturan
      total++;
      if (out.length < 30000) out.push([Utilities.formatDate(new Date(+c[0]), TZ, 'HH:mm:ss'), c[4], c[5], c[6], isi, c[2], c[1], c[7], nd, tanya, ai, rr]);   // c[2] = sesi (thread): link Archive LiveChat pakai ID sesi, bukan ID chat
    }
  }
  out.sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0));   // urut jam (data masuk per setoran, bukan per jam)
  return { ok: true, rows: out, total };
}

// ---------- Cek "balas asal" pakai Google Gemini (API key disimpan lewat tombol "Gemini" di halaman Search) ----------
// Penyedia AI: 'gemini' (Google) atau 'claude' (Anthropic). Key & model disimpan terpisah per penyedia.
function aiCfg_() {
  const p = PropertiesService.getScriptProperties();
  const prov = p.getProperty('AI_PROV') === 'claude' ? 'claude' : 'gemini';
  return prov === 'claude'
    ? { prov, key: p.getProperty('AI_KEY_CLAUDE') || '', model: p.getProperty('AI_MODEL_CLAUDE') || 'claude-haiku-5-5' }
    : { prov, key: p.getProperty('AI_KEY') || '', model: p.getProperty('AI_MODEL') || 'gemini-2.5-flash-lite' };
}
const parseArr_ = (txt) => {
  const t = String(txt || '').replace(/```(?:json)?/g, '').trim();
  const a = t.indexOf('['), b = t.lastIndexOf(']');
  const v = JSON.parse(a >= 0 && b > a ? t.slice(a, b + 1) : t);
  return Array.isArray(v) ? v : (v.items || v.hasil || []);
};
function claude_(cfg, items) {
  const r = UrlFetchApp.fetch('https://api.anthropic.com/v1/messages', {
    method: 'post', contentType: 'application/json', muteHttpExceptions: true,
    headers: { 'x-api-key': cfg.key, 'anthropic-version': '2023-06-01' },
    payload: JSON.stringify({ model: cfg.model, max_tokens: 4096, temperature: 0, system: AI_PROMPT,
      messages: [{ role: 'user', content: 'Item:\n' + JSON.stringify(items) }] }) });
  let j = {};
  try { j = JSON.parse(r.getContentText()); } catch (x) { /* */ }
  if (j.error) throw new Error(j.error.message || j.error.type || ('HTTP ' + r.getResponseCode()));
  const txt = (j.content || []).filter((x) => x.type === 'text').map((x) => x.text).join('');
  if (!txt) throw new Error('Jawaban AI kosong (HTTP ' + r.getResponseCode() + ')');
  return parseArr_(txt);
}
const ai_ = (cfg, items) => (cfg.prov === 'claude' ? claude_(cfg, items) : gemini_(cfg, items));
const AI_PROMPT = 'Kamu QA live chat customer service situs game online di Indonesia. Untuk SETIAP item, nilai apakah BALASAN CS (c) '
  + 'menanggapi PESAN MEMBER (m).\n'
  + 'v="asal" kalau balasan tidak nyambung / tidak menjawab maksud member: topik beda, template yang tidak relevan, '
  + 'mengabaikan pertanyaan, atau menjawab hal lain.\n'
  + 'v="ok" kalau balasan menanggapi: menjawab, minta data yang relevan, minta menunggu karena sedang dicek/diproses, '
  + 'sapaan pembuka/penutup yang wajar, ucapan terima kasih, atau kelanjutan wajar dari percakapan.\n'
  + 'v="skip" kalau pesan member kosong, hanya [gambar/file], atau terlalu tidak jelas untuk dinilai.\n'
  + 'a = alasan singkat bahasa Indonesia maks 12 kata (kosong kalau ok).\n'
  + 'Balas HANYA JSON array berisi semua item: [{"i":0,"v":"ok","a":""}]';
function gemini_(cfg, items) {
  const url = 'https://generativelanguage.googleapis.com/v1beta/models/' + encodeURIComponent(cfg.model) + ':generateContent';
  const body = { contents: [{ role: 'user', parts: [{ text: AI_PROMPT + '\n\nItem:\n' + JSON.stringify(items) }] }],
    generationConfig: { temperature: 0, responseMimeType: 'application/json' } };
  const r = UrlFetchApp.fetch(url, { method: 'post', contentType: 'application/json', muteHttpExceptions: true,
    headers: { 'x-goog-api-key': cfg.key }, payload: JSON.stringify(body) });
  let j = {};
  try { j = JSON.parse(r.getContentText()); } catch (x) { /* */ }
  if (j.error) throw new Error(j.error.message || ('HTTP ' + r.getResponseCode()));
  const txt = j.candidates && j.candidates[0] && j.candidates[0].content && j.candidates[0].content.parts
    && j.candidates[0].content.parts.map((x) => x.text || '').join('');
  if (!txt) throw new Error('Jawaban AI kosong');
  return parseArr_(txt);
}
// dipanggil dari halaman Search: items = [{id, m: pesan member, c: balasan CS}] (maks 200 per klik)
function cekAI(k, tanggal, items) {
  if (k !== KEY) return { ok: false, err: 'Kode salah' };
  const cfg = aiCfg_();
  if (!cfg.key) return { ok: false, err: 'API key ' + (cfg.prov === 'claude' ? 'Claude' : 'Gemini') + ' belum diisi (tombol Pengaturan AI)' };
  const list = (Array.isArray(items) ? items : []).filter((x) => x && /^[A-Z0-9]+_\d+$/.test(String(x.id))).slice(0, 200);
  const res = {}, lines = [];
  let err = '';
  for (let s0 = 0; s0 < list.length; s0 += 40) {
    const part = list.slice(s0, s0 + 40);
    let out;
    try { out = ai_(cfg, part.map((x, i) => ({ i, m: String(x.m || '').slice(0, 600), c: String(x.c || '').slice(0, 600) }))); }
    catch (e) { err = String(e.message || e); break; }
    for (const o of out) {
      const x = part[+o.i];
      if (!x) continue;
      const v = /^(ok|asal|skip)$/.test(o.v) ? o.v : 'skip';
      const a = safe_(o.a, 120);
      res[x.id] = v + '|' + a;
      lines.push(x.id + '\t' + v + '\t' + a);
    }
  }
  if (lines.length && /^\d{4}-\d{2}-\d{2}$/.test(String(tanggal))) {
    const lock = LockService.getScriptLock();
    if (lock.tryLock(30000)) {
      try {
        const df = folder_(folder_(root_(), 'data', true), tanggal, true);
        const it = df.getFilesByName('ai.tsv');
        const add = lines.join('\n') + '\n';
        if (it.hasNext()) { const f = it.next(); f.setContent(f.getBlob().getDataAsString() + add); }
        else df.createFile('ai.tsv', add, MimeType.PLAIN_TEXT);
      } finally { lock.releaseLock(); }
    }
  }
  return { ok: !err || lines.length > 0, res, n: lines.length, err };
}
function ambilAI(k) {
  if (k !== KEY) return { ok: false, err: 'Kode salah' };
  const p = PropertiesService.getScriptProperties();
  return { ok: true, prov: aiCfg_().prov,
    gemini: { adaKey: !!p.getProperty('AI_KEY'), model: p.getProperty('AI_MODEL') || 'gemini-2.5-flash-lite' },
    claude: { adaKey: !!p.getProperty('AI_KEY_CLAUDE'), model: p.getProperty('AI_MODEL_CLAUDE') || 'claude-haiku-5-5' } };
}
function simpanAI(k, key, model, prov) {
  if (k !== KEY) return { ok: false, err: 'Kode salah' };
  const p = PropertiesService.getScriptProperties();
  const c = prov === 'claude';
  p.setProperty('AI_PROV', c ? 'claude' : 'gemini');
  if (String(key || '').trim()) p.setProperty(c ? 'AI_KEY_CLAUDE' : 'AI_KEY', String(key).trim());
  if (/^[a-z0-9.\-]+$/i.test(String(model || ''))) p.setProperty(c ? 'AI_MODEL_CLAUDE' : 'AI_MODEL', String(model));
  return { ok: true };
}
function tesAI(k) {
  if (k !== KEY) return { ok: false, err: 'Kode salah' };
  const cfg = aiCfg_();
  if (!cfg.key) return { ok: false, err: 'API key belum diisi' };
  try {
    const o = ai_(cfg, [{ i: 0, m: 'wd saya belum masuk min', c: 'Silahkan login ya bosku' },
      { i: 1, m: 'wd saya belum masuk min', c: 'Mohon ditunggu, WD bosku sedang kami proses ya' }]);
    return { ok: true, hasil: cfg.model + ': ' + o.map((x) => x.v + (x.a ? ' (' + x.a + ')' : '')).join(' / ') };
  } catch (e) { return { ok: false, err: String(e.message || e) }; }
}

// ---------- hapus otomatis (jadwal harian) ----------
// ---------- Telegram (token & chat ID disimpan di Script Properties lewat tombol "Telegram" di halaman Search) ----------
function tgCfg_() {
  const p = PropertiesService.getScriptProperties();
  return { token: p.getProperty('TG_TOKEN') || '', chat: p.getProperty('TG_CHAT') || '',
    on: p.getProperty('TG_ON') !== '0', rekap: p.getProperty('TG_REKAP') !== '0' };
}
const h_ = (s) => String(s == null ? '' : s).replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
function tg_(text, cfg) {
  const c = cfg || tgCfg_();
  if (!c.token || !c.chat) return { ok: false, err: 'Token bot / chat ID belum diisi' };
  const r = UrlFetchApp.fetch('https://api.telegram.org/bot' + c.token + '/sendMessage', {
    method: 'post', contentType: 'application/json', muteHttpExceptions: true,
    payload: JSON.stringify({ chat_id: c.chat, text: text.slice(0, 4000), parse_mode: 'HTML', disable_web_page_preview: true }) });
  let j = {};
  try { j = JSON.parse(r.getContentText()); } catch (x) { /* */ }
  return j.ok ? { ok: true } : { ok: false, err: j.description || ('HTTP ' + r.getResponseCode()) };
}
// notif langsung: balasan tidak sopan / kasar dari 1 setoran digabung jadi 1 pesan
// (link LiveChat sengaja TIDAK bisa diklik: tab LiveChat baru = sesi baru -> akun bersama kena "Access blocked")
function notifNada_(list) {
  const c = tgCfg_();
  if (!c.on || !c.token || !c.chat) return;
  const kasar = list.filter((x) => /^kasar/.test(x.nd)).length, sopan = list.filter((x) => x.nd && !/^kasar/.test(x.nd)).length,
    asal = list.filter((x) => x.as).length;
  let t = '⚠️ <b>' + [kasar ? kasar + ' kasar' : '', sopan ? sopan + ' tidak sopan' : '', asal ? asal + ' balas asal' : '']
    .filter(String).join(' · ') + '</b>\n';
  let n = 0;
  for (const x of list) {
    const lab = [/^kasar/.test(x.nd) ? '🔴 <b>Kasar</b>' : x.nd ? '🟠 <b>Tidak sopan</b>' : '', x.as ? '🔎 <b>Balas asal</b>' : '']
      .filter(String).join(' + ');
    const blok = '\n' + lab + ' · <b>' + h_(x.cs) + '</b> · ' + h_(x.web)
      + '\nMember: ' + h_(x.member) + ' · ' + Utilities.formatDate(new Date(x.ts), TZ, 'dd/MM HH:mm')
      + (x.as && x.tanya ? '\nPesan member: «' + h_(x.tanya) + '»' : '')
      + '\nBalasan CS: «' + h_(x.isi) + '»\n<i>' + h_([x.nd, x.as].filter(String).join(' · ')) + '</i>\nSesi: <code>' + h_(x.sesi) + '</code>\n';
    if (t.length + blok.length > 3800) break;
    t += blok; n++;
  }
  if (n < list.length) t += '\n…dan ' + (list.length - n) + ' lainnya. Cek halaman Search.';
  tg_(t, c);
}
// rekap harian (jadwal REKAP_JAM): data kemarin per CS
function rekapHarian(tanggal) {
  const c = tgCfg_();
  if (!c.rekap || !c.token || !c.chat) return;
  const d = /^\d{4}-\d{2}-\d{2}$/.test(String(tanggal)) ? tanggal : day_(Date.now() - 86400000);
  const data = folder_(root_(), 'data', false), df = data && folder_(data, d, false);
  const per = {};
  let total = 0, bad = 0;
  if (df) {
    const it = df.getFiles();
    while (it.hasNext()) {
      const f = it.next();
      if (!/^\d{2}\.tsv$/.test(f.getName())) continue;
      for (const l of f.getBlob().getDataAsString().split('\n')) {
        if (!l) continue;
        const x = l.split('\t'), k = x[4] + ' · ' + x[6];
        const o = per[k] = per[k] || { n: 0, kasar: 0, sopan: 0, asal: 0 };
        o.n++; total++;
        const nd = nada_(dec_(x[8]), x[5], dec_(x[9]));
        if (nd) { bad++; if (/^kasar/.test(nd)) o.kasar++; else o.sopan++; }
      }
    }
  }
  let t = '📊 <b>Rekap balasan CS ' + h_(d) + '</b>\nTotal: <b>' + total + '</b> balasan · bermasalah: <b>' + bad + '</b>\n';
  Object.keys(per).sort((a, b) => per[b].n - per[a].n).forEach((k) => {
    const o = per[k];
    t += '\n• <b>' + h_(k) + '</b>: ' + o.n + (o.kasar ? ' · 🔴 ' + o.kasar + ' kasar' : '') + (o.sopan ? ' · 🟠 ' + o.sopan + ' tidak sopan' : '');
  });
  if (!total) t += '\n(Tidak ada data.)';
  tg_(t, c);
}
// dipanggil dari halaman Search
function ambilTele(k) {
  if (k !== KEY) return { ok: false, err: 'Kode salah' };
  const c = tgCfg_();
  return { ok: true, adaToken: !!c.token, chat: c.chat, on: c.on, rekap: c.rekap, jam: REKAP_JAM };
}
function simpanTele(k, token, chat, on, rekap) {
  if (k !== KEY) return { ok: false, err: 'Kode salah' };
  const p = PropertiesService.getScriptProperties();
  if (String(token || '').trim()) p.setProperty('TG_TOKEN', String(token).trim());
  p.setProperty('TG_CHAT', String(chat || '').trim());
  p.setProperty('TG_ON', on ? '1' : '0');
  p.setProperty('TG_REKAP', rekap ? '1' : '0');
  return { ok: true };
}
function tesTele(k) {
  if (k !== KEY) return { ok: false, err: 'Kode salah' };
  return tg_('✅ <b>Cari Nama CS</b>: notifikasi Telegram sudah tersambung.');
}
function cariChat(k, token) {
  if (k !== KEY) return { ok: false, err: 'Kode salah' };
  const tk = String(token || '').trim() || tgCfg_().token;
  if (!tk) return { ok: false, err: 'Isi token bot dulu' };
  const r = UrlFetchApp.fetch('https://api.telegram.org/bot' + tk + '/getUpdates', { muteHttpExceptions: true });
  let j = {};
  try { j = JSON.parse(r.getContentText()); } catch (x) { /* */ }
  if (!j.ok) return { ok: false, err: j.description || 'Token salah?' };
  const seen = {};
  for (const u of j.result || []) {
    const m = u.message || u.channel_post || u.my_chat_member || u.edited_message;
    const ch = m && m.chat;
    if (ch && !seen[ch.id]) seen[ch.id] = { id: String(ch.id), nama: ch.title || [ch.first_name, ch.last_name].filter(Boolean).join(' ') || ch.username || '', tipe: ch.type };
  }
  return { ok: true, chats: Object.keys(seen).map((x) => seen[x]) };
}

function pasangJadwal() {
  for (const t of ScriptApp.getProjectTriggers()) {
    if (['bersihkan', 'rekapHarian'].indexOf(t.getHandlerFunction()) >= 0) ScriptApp.deleteTrigger(t);
  }
  ScriptApp.newTrigger('bersihkan').timeBased().everyDays(1).atHour(3).inTimezone(TZ).create();
  ScriptApp.newTrigger('rekapHarian').timeBased().everyDays(1).atHour(REKAP_JAM).inTimezone(TZ).create();
}
function bersihkan() {
  const r = root_(), data = folder_(r, 'data', false);
  if (!data) return;
  const arsip = folder_(r, 'arsip', true);
  const batas = day_(Date.now() - KEEP_DAYS * 86400000);
  const it = data.getFolders();
  const t0 = Date.now();
  while (it.hasNext() && Date.now() - t0 < 4.5 * 60000) {
    const df = it.next(), d = df.getName();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(d) || d >= batas) continue;
    // arsip: 1 file CSV per hari (dibuka langsung di Excel), dikompres .zip
    const lines = ['﻿Tanggal;Jam;Nama CS;ID member;Nama web;Pertanyaan member;Isi balasan;Nada;Cek AI;Cek aturan;Sesi chat;ID pesan;Akun'];
    const AI = aiMap_(df);
    const fi = df.getFiles();
    const files = [];
    while (fi.hasNext()) { const f = fi.next(); if (/^\d{2}\.tsv$/.test(f.getName())) files.push(f); }
    files.sort((a, b) => a.getName().localeCompare(b.getName()));
    for (const f of files) {
      for (const l of f.getBlob().getDataAsString().split('\n')) {
        if (!l) continue;
        const c = l.split('\t');
        const q = (s) => '"' + String(s == null ? '' : s).replace(/"/g, '""') + '"';
        lines.push([d, Utilities.formatDate(new Date(+c[0]), TZ, 'HH:mm:ss'), c[4], c[5], c[6], dec_(c[9]), dec_(c[8]), nada_(dec_(c[8]), c[5], dec_(c[9])),
          (AI[c[1]] || '').replace('|', ': '), cocok_(dec_(c[9]), dec_(c[8])).replace('|', ': '), c[2], c[1], c[7]].map(q).join(';'));
      }
    }
    const csv = Utilities.newBlob(lines.join('\r\n'), 'text/csv', 'nama-cs_' + d + '.csv');
    arsip.createFile(Utilities.zip([csv], d + '.zip'));
    df.setTrashed(true);
  }
}

// ---------- halaman Search ----------
const PAGE = `<!DOCTYPE html><html><head><base target="_top"><meta charset="utf-8">
<style>
*{box-sizing:border-box}body{margin:0;font:14px/1.4 system-ui,-apple-system,"Segoe UI",sans-serif;background:#f4f5f7;color:#1b1d21}
.wrap{max-width:1100px;margin:0 auto;padding:20px}
h1{font-size:20px;margin:0 0 14px}
form{display:flex;flex-wrap:wrap;gap:10px;align-items:flex-end;background:#fff;padding:14px;border-radius:10px;box-shadow:0 1px 3px rgba(0,0,0,.08)}
label{display:flex;flex-direction:column;gap:4px;font-size:12px;font-weight:600;color:#555}
input{height:36px;padding:0 10px;border:1px solid #cfd3da;border-radius:6px;font:inherit;min-width:160px}
button{height:36px;padding:0 16px;border:0;border-radius:6px;font:600 14px system-ui,sans-serif;cursor:pointer;background:#1a73e8;color:#fff}
button.sec{background:#e8eaed;color:#1b1d21}button:disabled{opacity:.5;cursor:default}
#info{margin:14px 2px 8px;color:#555}#sum{display:flex;flex-wrap:wrap;gap:6px;margin-bottom:10px}
.chip{background:#e3edff;color:#1f5fd6;border-radius:999px;padding:3px 10px;font-size:12px;font-weight:600}
table{width:100%;border-collapse:collapse;background:#fff;border-radius:10px;overflow:hidden;box-shadow:0 1px 3px rgba(0,0,0,.08)}
th,td{text-align:left;padding:7px 10px;border-bottom:1px solid #eef0f3;font-size:13px;white-space:nowrap}
th{background:#fafbfc;font-size:12px;color:#555;position:sticky;top:0}
a{color:#1a73e8}
button.cp{height:22px;padding:0 8px;font-size:11px;background:#e8eaed;color:#1b1d21;margin-left:6px}
td.tx{max-width:320px;overflow:hidden;text-overflow:ellipsis;cursor:pointer;color:#1a3d7c}td.tx:hover{background:#f0f5ff}
.dim{color:#aaa}#flt{margin:0 2px 10px;font-size:13px}
.pg{display:flex;align-items:center;gap:8px;margin:8px 2px;font-size:13px;flex-wrap:wrap}.pg:empty{display:none}
.pg button{height:28px;padding:0 10px;font-size:12px}.pg select{height:28px;border:1px solid #cfd3da;border-radius:6px;font:inherit}
mark{background:#fff2a8;padding:0 1px;border-radius:2px}
textarea{width:100%;border:1px solid #cfd3da;border-radius:6px;padding:8px;font:13px/1.4 system-ui,sans-serif;resize:vertical}
.hint{font-size:12px;color:#666;margin:6px 0 10px}#m2 label{margin-bottom:8px}#m2 .act{align-items:center}#kwInfo{margin:0 auto 0 0}
.mdl,#modal{display:none;position:fixed;inset:0;background:rgba(0,0,0,.35);align-items:center;justify-content:center;z-index:9;padding:20px}
.mdl .box,#modal .box{background:#fff;border-radius:12px;max-width:560px;width:100%;padding:18px;box-shadow:0 10px 40px rgba(0,0,0,.25)}
#mMeta{font-size:12px;color:#555;margin-bottom:10px}
select.sl{height:36px;border:1px solid #cfd3da;border-radius:6px;padding:0 8px;font:inherit;background:#fff}
#mAsk{white-space:pre-wrap;word-break:break-word;background:#f2f3f5;border-radius:8px;padding:10px 12px;margin-bottom:8px;font-size:13px}
#mAsk:empty{display:none}#mAsk b{display:block;font-size:11px;color:#666;margin-bottom:2px}
.bd.asal{background:#fde2e2;color:#b42318}.bd.mung{background:#ffe9d6;color:#a4400a}.bd.ok{background:#dcf5e6;color:#137333}.bd.skip{background:#eceff3;color:#6b7280}
tr.r-asal td{background:#fff5f5}td.tq{max-width:240px;overflow:hidden;text-overflow:ellipsis;color:#555;cursor:pointer}
#mText{white-space:pre-wrap;word-break:break-word;background:#f4f7ff;border-radius:8px;padding:12px;max-height:50vh;overflow:auto;font-size:14px}
.mdl .act,#modal .act{display:flex;flex-wrap:wrap;gap:8px;margin-top:14px;justify-content:flex-end}
label.ck{flex-direction:row;align-items:center;gap:6px;height:36px;font-size:13px;color:#1b1d21}label.ck input{min-width:0;height:auto}
.bd{display:inline-block;border-radius:999px;padding:1px 8px;font-size:11px;font-weight:700;white-space:nowrap}
.bd.kasar{background:#fde2e2;color:#b42318}.bd.sopan{background:#fff1d6;color:#9a5b00}
tr.r-kasar td{background:#fff7f7}tr.r-sopan td{background:#fffcf3}
.chip.k{background:#fde2e2;color:#b42318}#mNada{margin:-4px 0 10px}
</style></head><body><div class="wrap">
<h1>Cari nama CS yang membalas</h1>
<form id="f">
<label>Tanggal<input type="date" id="tgl" required></label>
<label>ID member<input id="mem" placeholder="mis. Awalhasbi24"></label>
<label>Nama web<input id="web" placeholder="mis. MEGA288"></label>
<label>Cari kata (isi balasan)<input id="q" placeholder="mis. bantu"></label>
<label>Kode<input id="kode" type="password" placeholder="kode rahasia" required></label>
<label class="ck" title="Kasar = kata kasar / makian. Tidak sopan = ketus, menyindir, menyalahkan, menuduh, cuek, panggilan lu/gue, wkwk, HURUF BESAR / !!! di balasan pendek tanpa sapaan."><input type="checkbox" id="kt"> Hanya tidak sopan / kasar</label>
<label class="ck" title="Balasan yang tidak nyambung dengan pesan member (cek otomatis berdasarkan topik & kata kunci)"><input type="checkbox" id="as"> Hanya balas asal</label>
<button id="go">Search</button>
<button type="button" class="sec" id="xl" disabled>Download Excel</button>
<button type="button" class="sec" id="kw">Atur kata &amp; topik</button>
<button type="button" class="sec" id="tgb">Telegram</button>
</form>
<div id="info"></div><div id="sum"></div><div id="flt"></div>
<div class="pg" id="pg1"></div>
<div style="overflow:auto;max-height:70vh"><table id="tb"></table></div>
<div class="pg" id="pg2"></div>
</div>
<div id="modal"><div class="box"><div id="mMeta"></div><div id="mNada"></div><div id="mAsk"></div><div id="mText"></div><div class="act">
<button type="button" class="sec" id="mCopy">Salin teks</button><button type="button" class="sec" id="mLink">Salin link chat</button>
<button type="button" id="mSesi">Tampilkan sesi ini saja</button><button type="button" class="sec" id="mClose">Tutup</button></div></div></div>
<div id="m3" class="mdl"><div class="box"><b>Notifikasi Telegram</b>
<div class="hint">1) Di Telegram buka <b>@BotFather</b> → /newbot → salin <b>token</b>. 2) Masukkan bot ke grup (atau kirim /start ke bot),
lalu kirim 1 pesan apa saja di sana. 3) Isi token → klik <b>Cari chat ID</b> → pilih grup → Simpan → Kirim tes.</div>
<label>Token bot<input id="tgTok" type="password" placeholder="123456:ABC..."></label>
<label>Chat ID<span style="display:flex;gap:6px"><input id="tgChat" placeholder="mis. -1001234567890" style="flex:1">
<button type="button" class="sec" id="tgFind">Cari chat ID</button></span></label>
<div id="tgList" class="hint"></div>
<label class="ck"><input type="checkbox" id="tgOn"> Notif langsung tiap ada balasan tidak sopan / kasar</label>
<label class="ck"><input type="checkbox" id="tgRek"><span id="tgJam">Rekap harian per CS (jam 07.00, data kemarin)</span></label>
<div class="act"><span id="tgInfo" class="hint"></span><button type="button" class="sec" id="tgTest">Kirim tes</button>
<button type="button" class="sec" id="tgClose">Tutup</button><button type="button" id="tgSave">Simpan</button></div></div></div>
<div id="m2" class="mdl"><div class="box"><b>Kata / kalimat tambahan</b>
<div class="hint">Satu per baris (atau pisah koma), huruf kecil. Berlaku langsung untuk Search berikutnya, tanpa deploy ulang.
Kata bawaan di Kode.gs tetap dipakai.</div>
<label>Tidak sopan<textarea id="kwKetus" rows="6" placeholder="mis.&#10;kalo bisa baca&#10;jangan ngeyel"></textarea></label>
<label>Topik balas asal — 1 baris: <i>nama | kata di pesan member | kata yang wajar di balasan</i><textarea id="kwTopik" rows="4" placeholder="mis.&#10;WD | wd macet, wd pending | pending, proses&#10;Rekening | rek salah | data, nomor"></textarea></label>
<label>Persis — balasan yang isinya CUMA ini (bos / ya / kak tidak dihitung)<textarea id="kwPersis" rows="4" placeholder="mis.&#10;dibaca&#10;ga ada"></textarea></label>
<label>Kasar<textarea id="kwKasar" rows="4" placeholder="mis.&#10;dasar bodoh"></textarea></label>
<div class="act"><span id="kwInfo" class="hint"></span><button type="button" class="sec" id="kwClose">Tutup</button><button type="button" id="kwSave">Simpan</button></div></div></div>
<script>
var HEAD=['Jam','Nama CS','ID member','Nama web','Isi balasan','Sesi chat','ID pesan','Akun','Nada','Pertanyaan member','Cek AI','Cek aturan'], last=[], view=[], lastQ='';
var $=function(i){return document.getElementById(i)};
var esc=function(s){return String(s==null?'':s).replace(/[&<>"]/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]})};
$('tgl').value=new Date(Date.now()+7*3600000).toISOString().slice(0,10);
try{$('kode').value=sessionStorage.getItem('k')||''}catch(e){}
$('f').onsubmit=function(ev){ev.preventDefault();
  try{sessionStorage.setItem('k',$('kode').value)}catch(e){}
  $('go').disabled=true;$('info').textContent='Mencari…';$('sum').innerHTML='';$('flt').innerHTML='';$('tb').innerHTML='';$('xl').disabled=true;
  lastQ=$('tgl').value+($('mem').value?'_'+$('mem').value:'')+($('web').value?'_'+$('web').value:'')+($('kt').checked?'_tidak-sopan':'')+($('q').value?'_'+$('q').value:'');
  google.script.run.withSuccessHandler(show).withFailureHandler(function(e){$('go').disabled=false;$('info').textContent='Gagal: '+e.message})
    .cari($('kode').value,$('tgl').value,$('mem').value,$('web').value,$('kt').checked,$('q').value,$('as').checked);
};
function show(r){$('go').disabled=false;
  if(!r||!r.ok){$('info').textContent=(r&&r.err)||'Gagal';return}
  last=r.rows;
  $('info').textContent=r.total+' balasan'+($('kt').checked?' tidak sopan / kasar':'')+' ditemukan'+(r.total>r.rows.length?' (ditampilkan '+r.rows.length+' pertama)':'')+'.';
  render(last,'');
}
var PER=100,PAGE=0,SESI='';
try{PER=+localStorage.getItem('per')||100}catch(e){}
function pager(){var n=view.length,pages=Math.max(1,Math.ceil(n/PER));if(PAGE>=pages)PAGE=pages-1;
  if(!n)return '';
  var a=PAGE*PER+1,b=Math.min(n,(PAGE+1)*PER);
  return '<button type="button" class="sec pv"'+(PAGE?'':' disabled')+'>‹ Sebelumnya</button>'
    +'<span>Hal <b>'+(PAGE+1)+'</b> / '+pages+' · baris '+a+'–'+b+' dari '+n+'</span>'
    +'<button type="button" class="sec nx"'+(PAGE<pages-1?'':' disabled')+'>Berikutnya ›</button>'
    +'<span style="margin-left:auto">Per halaman <select class="per">'+[20,100,500,1000,10000].map(function(v){return '<option'+(v===PER?' selected':'')+'>'+v+'</option>'}).join('')+'</select></span>'}
function hl(s){var q=$('q').value.trim();var e=esc(s);if(!q)return e;
  var i=s.toLowerCase().indexOf(q.toLowerCase());if(i<0)return e;
  return esc(s.slice(0,i))+'<mark>'+esc(s.slice(i,i+q.length))+'</mark>'+esc(s.slice(i+q.length))}
function render(list,sesi,keep){
  view=list;SESI=sesi;if(!keep)PAGE=0;
  var per={},bad={},asal={};list.forEach(function(x){per[x[1]]=(per[x[1]]||0)+1;if(x[8])bad[x[1]]=(bad[x[1]]||0)+1;if(/^asal/.test(x[10]||'')||(!x[10]&&/^asal/.test(x[11]||'')))asal[x[1]]=(asal[x[1]]||0)+1});
  $('sum').innerHTML=Object.keys(per).sort(function(a,b){return per[b]-per[a]}).map(function(k){return '<span class="chip">'+esc(k)+': '+per[k]+'</span>'}).join('')
    +Object.keys(bad).sort(function(a,b){return bad[b]-bad[a]}).map(function(k){return '<span class="chip k">⚠ '+esc(k)+': '+bad[k]+' tidak sopan/kasar</span>'}).join('')
    +Object.keys(asal).sort(function(a,b){return asal[b]-asal[a]}).map(function(k){return '<span class="chip k">🔎 '+esc(k)+': '+asal[k]+' balas asal</span>'}).join('');
  $('flt').innerHTML=sesi?'Hanya sesi <b>'+esc(sesi)+'</b> ('+list.length+' balasan) · <a href="#" id="all">Tampilkan semua</a>':'';
  var COLS=['Jam','Nama CS','ID member','Nama web','Nada','Pertanyaan member','Isi balasan','Balas asal?','Sesi chat','ID pesan','Akun'];
  var h='<tr>'+COLS.map(function(x){return '<th>'+x+'</th>'}).join('')+'</tr>';
  var start=PAGE*PER;
  list.slice(start,start+PER).forEach(function(x,j){var i=start+j;
    var t=String(x[4]||''),q=$('q').value.trim().toLowerCase(),k=q?t.toLowerCase().indexOf(q):-1,
      from=k>35?k-20:0,short=(from?'…':'')+t.slice(from,from+50)+(t.length>from+50?'…':''),lv=x[8]?(/^kasar/.test(x[8])?'kasar':'sopan'):'',
      ai=String(x[10]||''),av=ai.split('|')[0],aa=ai.split('|').slice(1).join('|'),qq=String(x[9]||''),
      rr=String(x[11]||''),ra=rr.split('|').slice(1).join('|');
    if(!av&&rr)av='mung',aa=ra;
    h+='<tr'+(av==='asal'||av==='mung'?' class="r-asal"':lv?' class="r-'+lv+'"':'')+'><td>'+esc(x[0])+'</td><td><b>'+esc(x[1])+'</b></td><td>'+esc(x[2])+'</td><td>'+esc(x[3])+'</td><td>'+(lv?'<span class="bd '+lv+'" title="'+esc(x[8])+'">'+(lv==='kasar'?'Kasar':'Tidak sopan')+'</span>':'')
    +'</td><td class="tq tx" data-i="'+i+'" title="'+esc(qq)+'">'+(qq?esc(qq.length>40?qq.slice(0,40)+'…':qq):'<span class="dim">-</span>')
    +'</td><td class="tx" data-i="'+i+'" title="Klik untuk lihat lengkap">'+(t?hl(short):'<span class="dim">-</span>')
    +'</td><td>'+(av==='mung'?'<span class="bd mung" title="'+esc(aa)+'">Mungkin asal</span>':av==='asal'?'<span class="bd asal" title="'+esc(aa)+'">Balas asal (AI)</span>':av==='ok'?'<span class="bd ok">✓</span>':av==='skip'?'<span class="bd skip" title="'+esc(aa)+'">–</span>':'')
    +'</td><td>'+(x[5]?esc(x[5])+' <button type="button" class="cp" data-u="https://my.livechatinc.com/archives/'+encodeURIComponent(x[5])+'">Salin link</button>':'')
    +'</td><td>'+esc(x[6])+'</td><td>'+esc(x[7])+'</td></tr>'});
  $('tb').innerHTML=h;$('xl').disabled=!list.length;
  $('pg1').innerHTML=$('pg2').innerHTML=pager();
}
function copy(u,b,label){var done=function(){if(b){b.textContent='Tersalin ✓';setTimeout(function(){b.textContent=label},1500)}};
  if(navigator.clipboard&&navigator.clipboard.writeText)navigator.clipboard.writeText(u).then(done,function(){prompt('Salin ini:',u)});
  else prompt('Salin ini:',u)}
// Link chat TIDAK dibuka di tab baru: tab LiveChat baru = sesi baru -> akun bersama kena "Access blocked" (batas sesi aktif).
// Salin link -> tempel di address bar tab LiveChat yang SUDAH terbuka.
$('tb').onclick=function(ev){
  var b=ev.target.closest&&ev.target.closest('button.cp');
  if(b){copy(b.getAttribute('data-u'),b,'Salin link');return}
  var td=ev.target.closest&&ev.target.closest('td.tx');
  if(td)openMsg(view[+td.getAttribute('data-i')]);
};
var cur=null;
function openMsg(x){if(!x)return;cur=x;
  $('mText').textContent=x[4]||'(tanpa teks)';
  $('mAsk').innerHTML=x[9]?'<b>Pesan member</b>'+esc(x[9]):'';
  var ai=String(x[10]||''),av=ai.split('|')[0],aa=ai.split('|').slice(1).join('|');
  if(!av&&x[11]){av='mung';aa=String(x[11]).split('|').slice(1).join('|')}
  var lv=x[8]?(/^kasar/.test(x[8])?'kasar':'sopan'):'';
  $('mNada').innerHTML=(lv?'<span class="bd '+lv+'">'+esc(x[8])+'</span> ':'')
    +(av==='mung'?'<span class="bd mung">🔎 Mungkin balas asal: '+esc(aa)+'</span>':av==='asal'?'<span class="bd asal">🤖 Balas asal: '+esc(aa)+'</span>':av==='ok'?'<span class="bd ok">🤖 Nyambung</span>':'');
  $('mMeta').innerHTML='<b>'+esc(x[1])+'</b> · '+esc(x[0])+' · member <b>'+esc(x[2])+'</b> · '+esc(x[3])+'<br>Sesi '+esc(x[5]);
  $('modal').style.display='flex'}
$('mClose').onclick=$('modal').onclick=function(ev){if(ev.target===this)$('modal').style.display='none'};
$('mCopy').onclick=function(){copy(cur[4]||'',this,'Salin teks')};
$('mLink').onclick=function(){copy('https://my.livechatinc.com/archives/'+encodeURIComponent(cur[5]),this,'Salin link chat')};
$('mSesi').onclick=function(){$('modal').style.display='none';
  render(last.filter(function(x){return x[5]===cur[5]}),cur[5]);window.scrollTo(0,0)};
document.addEventListener('click',function(ev){if(ev.target&&ev.target.id==='all'){ev.preventDefault();render(last,'')}});
document.addEventListener('click',function(ev){var b=ev.target.closest&&ev.target.closest('.pg button');if(!b||b.disabled)return;
  PAGE+=b.classList.contains('nx')?1:-1;render(view,SESI,true);$('tb').parentNode.scrollTop=0});
document.addEventListener('change',function(ev){if(!ev.target.classList||!ev.target.classList.contains('per'))return;
  PER=+ev.target.value;try{localStorage.setItem('per',PER)}catch(e){}PAGE=0;render(view,SESI,true)});
document.addEventListener('keydown',function(ev){if(ev.key==='Escape'){$('modal').style.display='none';$('m2').style.display='none';$('m3').style.display='none'}});
$('kw').onclick=function(){if(!$('kode').value){$('info').textContent='Isi Kode dulu.';return}
  $('kwInfo').textContent='Memuat…';$('m2').style.display='flex';
  google.script.run.withSuccessHandler(function(r){if(!r.ok){$('kwInfo').textContent=r.err;return}
    $('kwKetus').value=r.ketus;$('kwKasar').value=r.kasar;$('kwPersis').value=r.persis||'';$('kwTopik').value=r.topik||'';$('kwInfo').textContent=''}).ambilKata($('kode').value)};
function run(fn,args,ok){var r=google.script.run.withSuccessHandler(function(x){if(!x||!x.ok){$('tgInfo').textContent=(x&&x.err)||'Gagal';return}ok(x)})
  .withFailureHandler(function(e){$('tgInfo').textContent='Gagal: '+e.message});r[fn].apply(r,args)}
$('tgb').onclick=function(){if(!$('kode').value){$('info').textContent='Isi Kode dulu.';return}
  $('m3').style.display='flex';$('tgInfo').textContent='Memuat…';$('tgList').innerHTML='';
  run('ambilTele',[$('kode').value],function(x){$('tgTok').value='';$('tgTok').placeholder=x.adaToken?'(sudah tersimpan — kosongkan kalau tidak diganti)':'123456:ABC...';
    $('tgChat').value=x.chat;$('tgOn').checked=x.on;$('tgRek').checked=x.rekap;$('tgJam').textContent='Rekap harian per CS (jam '+(x.jam<10?'0':'')+x.jam+'.00, data kemarin)';$('tgInfo').textContent=''})};
$('tgFind').onclick=function(){$('tgInfo').textContent='Mencari…';
  run('cariChat',[$('kode').value,$('tgTok').value],function(x){$('tgInfo').textContent='';
    $('tgList').innerHTML=x.chats.length?'Klik untuk pilih: '+x.chats.map(function(c){return '<a href="#" class="pick" data-id="'+esc(c.id)+'">'+esc(c.nama||c.id)+' ('+esc(c.tipe)+')</a>'}).join(' · ')
      :'Belum ada chat. Kirim 1 pesan ke bot / di grup yang ada botnya, lalu klik lagi.'})};
$('tgList').onclick=function(ev){var a=ev.target.closest&&ev.target.closest('a.pick');if(!a)return;ev.preventDefault();$('tgChat').value=a.getAttribute('data-id')};
$('tgSave').onclick=function(){$('tgInfo').textContent='Menyimpan…';
  run('simpanTele',[$('kode').value,$('tgTok').value,$('tgChat').value,$('tgOn').checked,$('tgRek').checked],function(){$('tgInfo').textContent='Tersimpan ✓';$('tgTok').value=''})};
$('tgTest').onclick=function(){$('tgInfo').textContent='Mengirim…';run('tesTele',[$('kode').value],function(){$('tgInfo').textContent='Terkirim ✓ cek Telegram'})};
$('tgClose').onclick=$('m3').onclick=function(ev){if(ev.target===this)$('m3').style.display='none'};
$('kwClose').onclick=$('m2').onclick=function(ev){if(ev.target===this)$('m2').style.display='none'};
$('kwSave').onclick=function(){$('kwInfo').textContent='Menyimpan…';
  google.script.run.withSuccessHandler(function(r){$('kwInfo').textContent=r.ok?'Tersimpan ✓ — klik Search lagi':r.err})
    .withFailureHandler(function(e){$('kwInfo').textContent='Gagal: '+e.message})
    .simpanKata($('kode').value,$('kwKasar').value,$('kwKetus').value,$('kwPersis').value,$('kwTopik').value)};
// ---- Excel (.xlsx) tanpa library ----
var CRC=(function(){var t=[];for(var n=0;n<256;n++){var c=n;for(var k=0;k<8;k++)c=c&1?0xEDB88320^(c>>>1):c>>>1;t[n]=c>>>0}return t})();
function crc32(b){var c=0xFFFFFFFF;for(var i=0;i<b.length;i++)c=CRC[(c^b[i])&255]^(c>>>8);return (c^0xFFFFFFFF)>>>0}
function zip(files){var enc=new TextEncoder(),parts=[],cen=[],off=0;
  files.forEach(function(f){var nb=enc.encode(f[0]),data=enc.encode(f[1]),crc=crc32(data);
    var h=new DataView(new ArrayBuffer(30));h.setUint32(0,0x04034b50,true);h.setUint16(4,20,true);h.setUint16(6,0x0800,true);
    h.setUint32(14,crc,true);h.setUint32(18,data.length,true);h.setUint32(22,data.length,true);h.setUint16(26,nb.length,true);
    parts.push(new Uint8Array(h.buffer),nb,data);
    var c=new DataView(new ArrayBuffer(46));c.setUint32(0,0x02014b50,true);c.setUint16(4,20,true);c.setUint16(6,20,true);c.setUint16(8,0x0800,true);
    c.setUint32(16,crc,true);c.setUint32(20,data.length,true);c.setUint32(24,data.length,true);c.setUint16(28,nb.length,true);c.setUint32(42,off,true);
    cen.push(new Uint8Array(c.buffer),nb);off+=30+nb.length+data.length});
  var csz=cen.reduce(function(s,x){return s+x.length},0),e=new DataView(new ArrayBuffer(22));
  e.setUint32(0,0x06054b50,true);e.setUint16(8,files.length,true);e.setUint16(10,files.length,true);e.setUint32(12,csz,true);e.setUint32(16,off,true);
  return new Blob(parts.concat(cen,[new Uint8Array(e.buffer)]),{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'})}
function xe(s){return String(s==null?'':s).replace(/[&<>"]/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]}).replace(/[\\u0000-\\u0008\\u000B\\u000C\\u000E-\\u001F]/g,'')}
$('xl').onclick=function(){
  var rows=[['Tanggal'].concat(HEAD)].concat(view.map(function(x){return [$('tgl').value].concat(x)}));
  var col=function(i){return String.fromCharCode(65+i)};
  var sd=rows.map(function(r,i){return '<row r="'+(i+1)+'">'+r.map(function(v,j){return '<c r="'+col(j)+(i+1)+'" t="inlineStr"'+(i?'':' s="1"')+'><is><t>'+xe(v)+'</t></is></c>'}).join('')+'</row>'}).join('');
  var X='<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
  var blob=zip([
    ['[Content_Types].xml',X+'<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>'],
    ['_rels/.rels',X+'<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>'],
    ['xl/workbook.xml',X+'<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="Nama CS" sheetId="1" r:id="rId1"/></sheets></workbook>'],
    ['xl/_rels/workbook.xml.rels',X+'<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>'],
    ['xl/styles.xml',X+'<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="2"><xf/><xf fontId="1" applyFont="1"/></cellXfs></styleSheet>'],
    ['xl/worksheets/sheet1.xml',X+'<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols><col min="1" max="2" width="12" customWidth="1"/><col min="3" max="5" width="18" customWidth="1"/><col min="6" max="6" width="60" customWidth="1"/><col min="7" max="8" width="18" customWidth="1"/><col min="9" max="9" width="28" customWidth="1"/><col min="10" max="10" width="30" customWidth="1"/><col min="11" max="11" width="45" customWidth="1"/><col min="12" max="13" width="30" customWidth="1"/></cols><sheetData>'+sd+'</sheetData><autoFilter ref="A1:M'+rows.length+'"/></worksheet>']]);
  var a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='nama-cs_'+lastQ.replace(/[^\\w.-]+/g,'_')+'.xlsx';
  document.body.appendChild(a);a.click();a.remove();
};
</script></body></html>`;