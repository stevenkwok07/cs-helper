// Penampil desain WD Manager: ngisi {{...}}, <template data-if>, dan <template data-for> dari class Component di tiap halaman.
// Cuma buat contoh tampilan. Nggak ada request ke BO.
class DCLogic {
  constructor() { this.props = {}; this.state = {}; }
  setState(o) { Object.assign(this.state, o); gambar(); }
}
let komp = null;
const ambil = (jalur, data) => jalur.split('.').reduce((o, k) => (o == null ? undefined : o[k]), data);
const isi = (teks, data) => teks.replace(/\{\{\s*([\w.]+)\s*\}\}/g, (_, j) => { const v = ambil(j, data); return v == null ? '' : v; });

function proses(akar, data) {
  for (const n of [...akar.childNodes]) {
    if (n.nodeType === 3) { if (n.nodeValue.includes('{{')) n.nodeValue = isi(n.nodeValue, data); continue; }
    if (n.nodeType !== 1) continue;
    if (n.tagName === 'TEMPLATE') {
      const jalur = (s) => s.replace(/[{}\s]/g, '');
      const hasil = document.createDocumentFragment();
      const daftar = n.dataset.for !== undefined ? ambil(jalur(n.dataset.for), data) || [] : ambil(jalur(n.dataset.if), data) ? [null] : [];
      daftar.forEach((x) => {
        const k = n.content.cloneNode(true);
        proses(k, x === null ? data : { ...data, [n.dataset.as]: x });
        hasil.appendChild(k);
      });
      n.replaceWith(hasil);
      continue;
    }
    for (const a of [...n.attributes]) {
      if (!a.value.includes('{{')) continue;
      const satu = a.value.match(/^\{\{\s*([\w.]+)\s*\}\}$/), v = satu ? ambil(satu[1], data) : isi(a.value, data);
      if (a.name.startsWith('on')) {
        n.removeAttribute(a.name);
        if (typeof v === 'function') n.addEventListener(a.name === 'onchange' && n.type !== 'checkbox' ? 'input' : a.name.slice(2), v);
      } else if (a.name === 'checked' || a.name === 'disabled') { if (v) n.setAttribute(a.name, ''); else n.removeAttribute(a.name); }
      else n.setAttribute(a.name, v == null ? '' : v);
    }
    proses(n, data);
  }
}

function gambar() {
  const wadah = document.getElementById('layar'), kunci = 'button,a,input,select,textarea';
  const ke = [...wadah.querySelectorAll(kunci)].indexOf(document.activeElement);
  const pos = ke >= 0 && document.activeElement.type === 'search' ? document.activeElement.selectionStart : null;
  const k = document.getElementById('desain').content.cloneNode(true);
  proses(k, komp.renderVals());
  wadah.replaceChildren(k);
  if (ke >= 0) { const el = wadah.querySelectorAll(kunci)[ke]; if (el) { el.focus({ preventScroll: true }); if (pos !== null) el.setSelectionRange(pos, pos); } }
}
function mulai(Kelas) { komp = new Kelas(); gambar(); }
