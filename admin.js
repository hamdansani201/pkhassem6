const SAMPLE = `BAHAGIAN A
Jawab SEMUA soalan.
SOALAN 1
Memahami cara penulisan jawi baharu penting.
a) Nyatakan cara penulisan hukum ejaan a-ha. (4 markah)
b) Jawikan perkataan berikut:
i. malaikat
ii. kitab (5 markah)

BAHAGIAN B
Pilih DUA soalan sahaja.
SOALAN 1
a) Nyatakan EMPAT (4) pengecualian. (4 markah)
b) Terangkan konsep serapan. (5 markah)
SOALAN 2
a) Nyatakan konsep kaedah. (4 markah)`;
const blank = () => ({ code: '', title: '', minutes: '', info: '', cam: false, raw: '' });
let bank = [], form = blank(), cur = '', tab = 'set', subs = [], marks = [], cams = [], offs = [], codeOffs = [], pdf = null, notice = '';
const shown = {};

function openAdmin() {
  view = 'admin';
  if (store.isAdmin()) return watchAdmin();
  app.innerHTML = `<h1>Log masuk Admin</h1>${demoNote()}<form class="card" id="lf">
  ${store.demo ? '<p class="mut">Dalam mod demo, tekan Masuk tanpa kata laluan.</p>' : '<label for="em">E-mel</label><input id="em" type="email" autocomplete="username"><label for="pw">Kata laluan</label><input id="pw" type="password" autocomplete="current-password">'}
  <div class="bad" id="lerr"></div><div class="row"><button class="p">Masuk</button><button type="button" id="bk">Batal</button></div></form>`;
  $('#bk').onclick = toStudent;
  $('#lf').onsubmit = async e => {
    e.preventDefault();
    // Hentikan pendengar semasa akaun bertukar
    stopOpen();
    try { await store.login($('#em') && $('#em').value, $('#pw') && $('#pw').value); watchOpen(); watchAdmin(); }
    catch (x) {
      try { await store.logout(); } catch (y) {}
      watchOpen(); $('#lerr').textContent = x.message;
    }
  };
}
function toStudent() { view = 'student'; offs.concat(codeOffs).forEach(f => f()); offs = []; codeOffs = []; pick(code); }
const fail = e => { notice = e.message; renderAdmin(); };
function watchAdmin() {
  offs.forEach(f => f());
  offs = [store.watch('bank', null, null, r => { bank = r; if (!cur && !form.code && !form.raw && bank[0]) return select(bank[0].id); renderAdmin(); }, fail)];
  if (cur) select(cur);
  renderAdmin();
}
function select(c) {
  cur = c; pdf = null; notice = '';
  const b = bank.find(x => x.id === c); form = b ? { ...blank(), ...b, code: c } : blank();
  codeOffs.forEach(f => f()); codeOffs = []; subs = []; marks = []; cams = [];
  if (c) codeOffs = [
    store.watch('subs', 'code', c, r => { subs = r; if (tab === 'res') renderAdmin(); }, fail),
    store.watch('marks', 'code', c, r => { marks = r; if (tab === 'res') renderAdmin(); }, fail),
    store.watch('cam', 'code', c, r => { cams = r; if (tab === 'cam') renderAdmin(); }, fail)];
  renderAdmin();
}
const current = () => bank.find(x => x.id === cur);
const isOpen = c => openExams.some(e => e.id === c);
const publicDoc = b => ({ title: b.title, info: b.info, minutes: b.minutes, cam: b.cam, sections: b.sections, open: true });

function renderAdmin() {
  if (view !== 'admin' || !store.isAdmin()) return;
  if (document.activeElement && document.activeElement.classList.contains('mk')) return;
  const b = current(), focus = document.activeElement && document.activeElement.id;
  let h = `<div class="row between"><h1>Panel Admin</h1><button class="sm" id="out">Log keluar</button></div>${demoNote()}
  <div class="card"><label for="exs">Peperiksaan</label><select id="exs">${bank.map(x => `<option value="${esc(x.id)}" ${x.id === cur ? 'selected' : ''}>${esc(x.id)} - ${esc(x.title)}${isOpen(x.id) ? ' (dibuka)' : ''}</option>`).join('')}<option value="" ${b ? '' : 'selected'}>+ Peperiksaan baharu</option></select></div>
  <div class="row tabs">${[['set', 'Soalan'], ['res', 'Jawapan pelajar'], ['cam', 'Kamera']].map(([k, n]) => `<button class="${tab === k ? 'on' : ''}" data-t="${k}">${n}</button>`).join('')}</div>
  <div class="bad">${esc(notice)}</div>`;
  h += tab === 'set' ? setupHTML(b) : tab === 'res' ? resultsHTML(b) : camHTML();
  app.innerHTML = h;
  $('#out').onclick = async () => { toStudent(); stopOpen(); await store.logout(); watchOpen(); };
  $('#exs').onchange = e => select(e.target.value);
  $$('[data-t]').forEach(x => x.onclick = () => { tab = x.dataset.t; renderAdmin(); });
  if (tab === 'set') bindSetup(b);
  if (tab === 'res') bindResults(b);
  if (focus && document.getElementById(focus)) document.getElementById(focus).focus();
}

function setupHTML(b) {
  return `<div class="card"><label for="code">Kod peperiksaan</label><input id="code" placeholder="cth: WIL501" value="${esc(form.code)}" ${b ? 'readonly' : ''}>
  <label for="pf">Muat naik PDF soalan (pilihan)</label><input id="pf" type="file" accept="application/pdf">
  <div class="row" id="pages" ${pdf ? '' : 'hidden'}>Halaman <input id="p1" class="mk" type="number" min="1" value="1"> hingga <input id="p2" class="mk" type="number" min="1" value="${pdf ? pdf.numPages : 1}"><button id="pe">Ekstrak</button></div>
  <div class="mut" id="pinfo">PDF imbasan (gambar) tidak dapat dibaca.</div>
  <label for="title">Tajuk</label><input id="title" value="${esc(form.title)}">
  <label for="minutes">Masa menjawab (minit, kosong = 120)</label><input id="minutes" type="number" min="1" value="${esc(form.minutes)}">
  <label class="chk"><input type="checkbox" id="cam" ${form.cam ? 'checked' : ''}><span>Pantau kamera pelajar</span></label>
  <label for="info">Arahan kertas</label><textarea id="info">${esc(form.info)}</textarea>
  <label for="raw">Soalan</label><div class="mut">Format: BAHAGIAN A, SOALAN 1, a) b) c), markah ditulis (4 markah).</div><textarea id="raw" class="code">${esc(form.raw)}</textarea>
  <div class="row"><button class="p" id="sv">Simpan</button><button id="sm">Muat contoh</button></div><div id="sinfo" class="mut">${esc(shown.saved || '')}</div></div>
  ${b ? `<div class="card"><h2>Status: <span class="${isOpen(cur) ? 'ok' : 'bad'}">${isOpen(cur) ? 'DIBUKA' : 'DITUTUP'}</span></h2><p class="mut">${allParts(b).length} ruang jawapan. Soalan hanya boleh dilihat pelajar apabila dibuka.</p>
  <div class="row"><button class="p" id="op">${isOpen(cur) ? 'Tutup peperiksaan' : 'Buka peperiksaan'}</button><button id="rs" class="bad">Padam kertas dan jawapan</button></div></div>` : ''}`;
}
function bindSetup(b) {
  shown.saved = '';
  ['code', 'title', 'minutes', 'info', 'raw'].forEach(k => $('#' + k).oninput = e => form[k] = e.target.value);
  $('#cam').onchange = e => form.cam = e.target.checked;
  $('#pf').onchange = async e => { const f = e.target.files[0]; if (!f) return; try { pdf = await openPdf(f); $('#pages').hidden = false; $('#p2').value = pdf.numPages; $('#pinfo').textContent = pdf.numPages + ' halaman. Pilih halaman, kemudian tekan Ekstrak.'; } catch (x) { $('#pinfo').textContent = 'Gagal: ' + x.message; } };
  $('#pe').onclick = async () => {
    try {
      const a = Math.max(1, +$('#p1').value || 1), z = Math.min(pdf.numPages, +$('#p2').value || pdf.numPages), t = await readPages(pdf, a, z);
      if (!t.trim()) throw new Error('Tiada teks ditemui.');
      const h = splitHead(t); form.raw = h.body; form.info = h.info || form.info; form.title = h.title || form.title; form.minutes = h.min || form.minutes; renderAdmin();
    } catch (x) { $('#pinfo').textContent = 'Gagal: ' + x.message; }
  };
  $('#sm').onclick = () => { form.raw = SAMPLE; form.title = form.title || 'Contoh Peperiksaan'; form.code = form.code || 'CONTOH'; renderAdmin(); };
  $('#sv').onclick = async () => {
    const c = cleanCode(form.code), sections = parseQ(form.raw), n = allParts({ sections }).length;
    const say = t => $('#sinfo').textContent = t;
    if (!c) return say('Sila isi kod peperiksaan.');
    if (!n) return say('Tiada soalan dikenal pasti. Pastikan ada tajuk SOALAN 1.');
    if (!b && bank.some(x => x.id === c)) return say('Kod ini sudah digunakan.');
    if (b && subs.length && form.raw !== b.raw) return say('Sudah ada jawapan pelajar. Soalan tidak boleh diubah; gunakan kod baharu.');
    const data = { title: form.title || 'Peperiksaan', info: form.info, minutes: Math.max(1, Math.round(+form.minutes || 120)), cam: !!form.cam, raw: form.raw, sections };
    try {
      await store.set('bank/' + c, data);
      if (isOpen(c)) await store.set('exams/' + c, publicDoc(data));
      shown.saved = `Disimpan: ${n} ruang jawapan.`; cur = c;
      if (!bank.some(x => x.id === c)) bank.push({ id: c, ...data }); else Object.assign(bank.find(x => x.id === c), data);
      select(c);
    } catch (x) { say('Gagal simpan: ' + x.message); }
  };
  if (!b) return;
  $('#op').onclick = async () => { try { if (isOpen(cur)) await store.del('exams/' + cur); else await store.set('exams/' + cur, publicDoc(b)); } catch (x) { fail(x); } };
  let sure = false;
  $('#rs').onclick = async () => {
    if (!sure) { sure = true; $('#rs').textContent = 'Tekan sekali lagi: padam ' + cur; return; }
    const c = cur;
    try {
      await store.del('exams/' + c);
      for (const s of await store.list('subs', 'code', c)) {
        for (const i of await store.list('subs/' + s.id + '/imgs')) await store.del('subs/' + s.id + '/imgs/' + i.id);
        await store.del('subs/' + s.id); await store.del('marks/' + s.id); await store.del('cam/' + s.id);
      }
      await store.del('bank/' + c); bank = bank.filter(x => x.id !== c); select(bank[0] ? bank[0].id : '');
    } catch (x) { fail(x); }
  };
}

const essayOf = id => (marks.find(m => m.id === id) || {}).essay || {};
const total = id => Object.values(essayOf(id)).reduce((a, b) => a + (+b || 0), 0);
function resultsHTML(b) {
  if (!b || !subs.length) return '<div class="card mut">Belum ada jawapan untuk peperiksaan ini.</div>';
  const ps = allParts(b), sent = subs.filter(s => s.sent).length;
  return `<div class="row between"><span class="mut">${sent} dihantar, ${subs.length - sent} draf</span><button id="ex">Muat turun CSV</button></div>` +
    [...subs].sort((a, c) => a.name.localeCompare(c.name)).map(s => `<div class="card"><div class="row between"><b>${esc(s.name)}</b><span class="mut">${esc(s.ng)}</span></div>
    <div class="mut">No. KP: ${esc(s.ic)}${s.mt ? ' · Matrik: ' + esc(s.mt) : ''}${s.cls ? ' · Kelas: ' + esc(s.cls) : ''}</div>
    <div>Jumlah: <b>${total(s.id)}</b> / ${ps.reduce((a, p) => a + p.marks, 0)} · <span class="${s.sent ? 'ok' : 'bad'}">${s.sent ? 'Dihantar' : 'Draf'}</span></div>
    <details data-s="${esc(s.id)}" ${shown[s.id] ? 'open' : ''}><summary>Semak jawapan</summary>${ps.map(p => `<div class="ans"><p><b>${esc(p.s.title)} Soalan ${p.q.no}${p.l ? ' (' + p.l + ')' : ''}</b></p><div class="mut pre">${esc(p.text)}</div>
    <div class="pre">${esc((s.answers || {})[p.id] || '(tiada teks)')}</div><div data-g="${p.id}"></div>
    <label>Markah / ${p.marks}<br><input class="mk" type="number" min="0" max="${p.marks || 100}" data-id="${esc(s.id)}" data-p="${p.id}" value="${esc(essayOf(s.id)[p.id] ?? '')}"></label></div>`).join('')}</details></div>`).join('');
}
async function loadImgs(d) {
  try {
    const imgs = await store.list('subs/' + d.dataset.s + '/imgs');
    d.querySelectorAll('[data-g]').forEach(g => g.innerHTML = imgs.filter(i => i.part === g.dataset.g).map(i => `<img class="zm" alt="Jawapan bergambar" src="${safeImg(i.data)}">`).join(''));
  } catch (e) { notice = e.message; }
}
function bindResults(b) {
  $$('details[data-s]').forEach(d => { d.ontoggle = () => { shown[d.dataset.s] = d.open; if (d.open) loadImgs(d); }; if (d.open) loadImgs(d); });
  $$('input[data-p]').forEach(i => i.onchange = async () => {
    const id = i.dataset.id, v = i.value === '' ? '' : Math.max(0, Math.min(+i.value || 0, +i.max));
    const essay = { ...essayOf(id), [i.dataset.p]: v };
    marks = marks.filter(m => m.id !== id).concat({ id, code: cur, essay });
    i.value = v;
    try { await store.set('marks/' + id, { code: cur, essay }); } catch (x) { fail(x); }
  });
  if ($('#ex')) $('#ex').onclick = () => {
    const ps = allParts(b);
    // Nilai bermula = + - @ diberi tanda ' supaya tidak dijalankan sebagai formula
    const q = v => { let s = String(v == null ? '' : v); if (/^[=+\-@]/.test(s)) s = "'" + s; return '"' + s.replace(/"/g, '""') + '"'; };
    const lines = [['Nama', 'Negeri', 'No KP', 'No Matrik', 'Kelas', 'Status', ...ps.map(p => p.s.title + ' S' + p.q.no + p.l), 'Jumlah']]
      .concat(subs.map(s => [s.name, s.ng, s.ic, s.mt, s.cls, s.sent ? 'Dihantar' : 'Draf', ...ps.map(p => essayOf(s.id)[p.id]), total(s.id)])).map(r => r.map(q).join(','));
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['﻿' + lines.join('\n')], { type: 'text/csv' })); a.download = 'keputusan-' + cur + '.csv'; a.click();
  };
}
function camHTML() {
  if (!cams.length) return '<div class="card mut">Tiada pelajar sedang dipantau.</div>';
  return '<div class="card"><p class="mut">Gambar dikemas kini setiap 30 saat.</p><div class="cg">' + cams.map(c => { const ago = Math.max(0, Math.round((Date.now() - c.ts) / 1000)); return `<div><img class="zm" alt="" src="${safeImg(c.img)}"><b>${esc(c.name)}</b><div class="${ago < 90 ? 'ok' : 'bad'}">${ago} saat lalu</div></div>`; }).join('') + '</div></div>';
}
setInterval(() => { if (view === 'admin' && tab === 'cam') renderAdmin(); }, 10000);

let openOff = null;
function stopOpen() { if (openOff) openOff(); openOff = null; }
function watchOpen() {
  stopOpen();
  openOff = store.watch('exams', null, null, r => { openExams = r; loaded = true; view === 'admin' ? renderAdmin() : renderStudent(); }, e => { app.innerHTML = '<div class="msg bad">' + esc(e.message) + '</div>'; });
}
store.init().then(() => { watchOpen(); const h = cleanCode(location.hash.slice(1)); if (h) pick(h); })
  .catch(e => { app.innerHTML = '<h1>Peperiksaan Online</h1><div class="msg bad">Gagal memulakan: ' + esc(e.message) + '</div>'; });
