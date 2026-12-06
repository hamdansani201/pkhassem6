const $ = s => document.querySelector(s), $$ = s => document.querySelectorAll(s);
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const cleanCode = c => String(c || '').toUpperCase().replace(/[^A-Z0-9-]/g, '').slice(0, 24);
const safeImg = u => /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(u || '') ? u : '';
const JUNK = /^(SULIT(\s.*)?|\d{1,3}|.*Hak Cipta.*)$/i, MK = /\(\s*\d+\s*markah\s*\)|\[\s*\d+\s*\]/ig;

function parseQ(t) {
  const secs = []; let sec = null, q = null, p = null;
  const add = (o, k, s) => { o[k] = o[k] ? o[k] + (/^[ivx]+[.)]\s/i.test(s) ? '\n' : ' ') + s : s; };
  const mkSec = L => { sec = { id: L + (secs.length || ''), title: 'BAHAGIAN ' + L, info: '', questions: [] }; secs.push(sec); q = p = null; };
  t.replace(/\r/g, '').split('\n').map(l => l.trim()).filter(l => l && !JUNK.test(l)).forEach(l => {
    let m; const mm = l.match(/\(\s*(\d+)\s*markah\s*\)|\[\s*(\d+)\s*\]/i), mk = mm ? +(mm[1] || mm[2]) : null;
    l = l.replace(MK, '').trim();
    if ((m = l.match(/^BAHAGIAN\s+([A-Z])\b/i))) { mkSec(m[1].toUpperCase()); return; }
    if ((m = l.match(/^SOALAN\s+(\d+)\s*[:.\-]?\s*(.*)$/i))) {
      if (!sec) mkSec('A');
      q = { id: sec.id + '-' + sec.questions.length, no: +m[1], stem: m[2] || '', parts: [], marks: 0 }; sec.questions.push(q); p = null;
    } else if (q && (m = l.match(/^\(?([a-h])[.)]\s*(.*)$/i)) && m[1].toLowerCase() === String.fromCharCode(97 + q.parts.length)) {
      p = { id: q.id + m[1].toLowerCase(), l: m[1].toLowerCase(), text: m[2], marks: 0 }; q.parts.push(p);
    } else if (l) {
      if (p) add(p, 'text', l); else if (q) add(q, 'stem', l); else if (sec) add(sec, 'info', l);
    }
    if (mk != null) { if (p) p.marks = mk; else if (q) q.marks = mk; }
  });
  secs.forEach(s => s.questions.forEach(q => { if (!q.parts.length) { q.parts.push({ id: q.id, l: '', text: q.stem, marks: q.marks || 10 }); q.stem = ''; } }));
  return secs;
}
const allParts = c => ((c && c.sections) || []).flatMap(s => s.questions.flatMap(q => q.parts.map(p => ({ ...p, s, q }))));

function splitHead(t) {
  const L = t.split('\n'), i = L.findIndex(l => /^(BAHAGIAN|SOALAN)\s+\S/i.test(l.trim()));
  if (i <= 0) return { body: t, info: '', title: '', min: '' };
  const head = L.slice(0, i).map(l => l.trim()).filter(l => l && !JUNK.test(l)), hs = head.join(' ');
  let min = '', m = hs.match(/(\d+)\s*(½|1\/2)?\s*jam(?:\s*(?:dan\s*)?(\d+)\s*minit)?/i);
  if (m) min = (+m[1]) * 60 + (m[2] ? 30 : 0) + (+m[3] || 0); else if ((m = hs.match(/(\d+)\s*minit/i))) min = +m[1];
  const title = head.filter(l => !/jam|minit|masa|arahan|nama\s*:|kelas\s*:/i.test(l)).slice(0, 2).join(' - ') || head[0] || '';
  return { body: L.slice(i).join('\n'), info: head.join('\n'), title, min };
}

async function openPdf(file) {
  const lib = window.pdfjsLib; if (!lib) throw new Error('Pustaka PDF tidak dapat dimuatkan');
  lib.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
  return lib.getDocument({ data: await file.arrayBuffer() }).promise;
}
async function readPages(doc, a, b) {
  const out = [];
  for (let n = a; n <= b; n++) {
    const c = await (await doc.getPage(n)).getTextContent(), rows = [];
    c.items.forEach(it => { if (!it.str.trim()) return; const y = Math.round(it.transform[5]); let r = rows.find(r => Math.abs(r.y - y) < 3); if (!r) rows.push(r = { y, t: [] }); r.t.push({ x: it.transform[4], s: it.str }); });
    rows.sort((a, b) => b.y - a.y).forEach(r => out.push(r.t.sort((a, b) => a.x - b.x).map(i => i.s).join(' ').replace(/\s+/g, ' ').trim()));
  }
  return out.join('\n');
}

document.addEventListener('click', e => {
  const z = e.target.closest('#zoom'); if (z) return z.remove();
  if (e.target.matches('img.zm')) { const d = document.createElement('div'); d.id = 'zoom'; const i = document.createElement('img'); i.src = e.target.src; d.append(i); document.body.append(d); }
});
