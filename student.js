const app = $('#app');
const NEG = ['Johor','Kedah','Kelantan','Melaka','Negeri Sembilan','Pahang','Perak','Perlis','Pulau Pinang','Sabah','Sarawak','Selangor','Terengganu','W.P. Kuala Lumpur','W.P. Labuan','W.P. Putrajaya'];
let view = 'student', openExams = [], loaded = false, err = '';
// Keadaan pelajar
let code = '', mine = null, st = null, timers = [], stream = null, video = null;

const demoNote = () => store.demo ? '<div class="msg">Mod demo: data disimpan dalam pelayar ini sahaja. Sambungkan Firebase sebelum digunakan oleh pelajar.</div>' : '';
const subPath = () => 'subs/' + code + '_' + store.uid;
const examNow = () => openExams.find(e => e.id === code);
const fmtTime = ms => new Date(ms).toLocaleTimeString('ms-MY', { hour: '2-digit', minute: '2-digit' });

async function pick(c) {
  code = c; mine = null; err = '';
  if (c) { try { mine = await store.get(subPath()); } catch (e) { err = e.message; } }
  renderStudent();
}

function renderStudent() {
  if (view !== 'student' || st) return;
  const cfg = examNow();
  let h = '<div class="row between"><span></span><button class="sm" id="adm">Admin</button></div>' + demoNote();
  if (!cfg) {
    h += '<h1>Peperiksaan Online</h1>' + (openExams.length
      ? '<div class="card"><b>Pilih kod kertas</b>' + openExams.map(e => `<button class="p wide" data-c="${esc(e.id)}"><b>${esc(e.id)}</b><br>${esc(e.title)}</button>`).join('') + '</div>'
      : '<div class="msg">Tiada peperiksaan dibuka buat masa ini.</div>');
  } else {
    h += `<button class="sm" data-c="">&larr; Senarai kertas</button><h1>${esc(cfg.title)}</h1><div class="mut pre">${esc(cfg.info)}</div>`;
    if (mine) {
      const end = mine.startedAt + cfg.minutes * 60000;
      h += Date.now() < end
        ? `<div class="msg">${mine.sent ? 'Jawapan telah dihantar. Anda boleh membaikinya' : 'Anda sudah mula. Anda boleh menyambung'} sehingga ${fmtTime(end)}.</div><button class="p" id="res">${mine.sent ? 'Baiki jawapan' : 'Sambung menjawab'}</button>`
        : '<div class="msg ok">Masa menjawab telah tamat. Jawapan terakhir anda telah direkodkan.</div>';
    } else {
      h += `<div class="card"><label for="nm">Nama penuh</label><input id="nm" maxlength="120">
      <label for="ng">Negeri</label><select id="ng"><option value="">Pilih negeri</option>${NEG.map(n => `<option>${n}</option>`).join('')}</select>
      <label for="ic">No. kad pengenalan</label><input id="ic" inputmode="numeric" placeholder="cth: 900101-01-1234">
      <label for="mt">No. matrik (tidak wajib)</label><input id="mt">
      <label for="cl">Kelas (tidak wajib)</label><input id="cl">
      ${cfg.cam ? '<label class="chk"><input type="checkbox" id="cc"><span>Saya bersetuju kamera saya dipantau oleh pentadbir semasa peperiksaan.</span></label>' : ''}
      <p class="mut">${cfg.minutes} minit dikira dari anda menekan Mula.</p><button class="p" id="go">Mula</button></div>`;
    }
    h += `<div class="bad" id="ferr">${esc(err)}</div>`;
  }
  // Kekalkan isian borang apabila senarai dikemas kini
  const keep = {}; $$('#app input[id], #app select[id]').forEach(i => keep[i.id] = i.type === 'checkbox' ? i.checked : i.value);
  app.innerHTML = h;
  Object.entries(keep).forEach(([k, v]) => { const i = document.getElementById(k); if (i) i[i.type === 'checkbox' ? 'checked' : 'value'] = v; });
  $$('[data-c]').forEach(b => b.onclick = () => pick(b.dataset.c));
  $('#adm').onclick = openAdmin;
  if ($('#go')) $('#go').onclick = start;
  if ($('#res')) $('#res').onclick = resume;
}

async function start() {
  const cfg = examNow(), fe = $('#ferr'), v = id => $('#' + id).value.trim();
  const ic = v('ic').replace(/\D/g, '');
  if (!v('nm')) return fe.textContent = 'Sila isi nama penuh.';
  if (!v('ng')) return fe.textContent = 'Sila pilih negeri.';
  if (ic.length !== 12) return fe.textContent = 'No. kad pengenalan mesti 12 digit.';
  if (cfg.cam && !$('#cc').checked) return fe.textContent = 'Sila tanda persetujuan pemantauan kamera.';
  const data = { code, uid: store.uid, name: v('nm'), ng: v('ng'), ic: ic.replace(/^(\d{6})(\d{2})(\d{4})$/, '$1-$2-$3'), mt: v('mt'), cls: v('cl'), answers: {}, sent: false };
  $('#go').disabled = true;
  try {
    if (cfg.cam) await startCam();
    await store.set(subPath(), { ...data, startedAt: store.NOW, updatedAt: store.NOW });
    mine = await store.get(subPath());
    await enter(cfg, mine.updatedAt - Date.now());
  } catch (e) { stopCam(); fe.textContent = 'Gagal memulakan: ' + e.message; $('#go').disabled = false; }
}

async function resume() {
  const cfg = examNow();
  try {
    if (cfg.cam) await startCam();
    await store.set(subPath(), { ...mine, updatedAt: store.NOW });
    mine = await store.get(subPath());
    await enter(cfg, mine.updatedAt - Date.now());
  } catch (e) { stopCam(); $('#ferr').textContent = 'Tidak dapat menyambung: ' + e.message; }
}

// skew = beza antara jam pelayan dan jam peranti
async function enter(cfg, skew) {
  const imgs = await store.list(subPath() + '/imgs');
  st = { cfg: JSON.parse(JSON.stringify(cfg)), data: { ...mine, answers: { ...mine.answers } }, imgs, skew, end: mine.startedAt + cfg.minutes * 60000, dirty: false, busy: 0, saving: Promise.resolve(), submitting: false };
  delete st.data.id;
  renderExam();
  timers = [setInterval(tick, 1000), setInterval(() => { if (st && st.dirty) save(false).catch(e => note('Draf belum disimpan: ' + e.message)); }, 20000)];
  if (st.cfg.cam) timers.push(setInterval(frame, 30000), setTimeout(frame, 1500));
  tick();
}

const note = t => { const x = $('#serr'); if (x) x.textContent = t; };

function renderExam() {
  const c = st.cfg;
  let h = `<div class="bar row between"><span class="row">${c.cam ? '<video id="cv" muted playsinline autoplay width="56"></video>' : ''}<span class="mut">${esc(st.data.name)}</span></span><span class="timer" id="tm"></span></div><h1>${esc(c.title)}</h1><div class="mut pre">${esc(c.info)}</div>`;
  c.sections.forEach(s => {
    h += `<h2>${esc(s.title)}</h2><div class="mut pre">${esc(s.info)}</div>`;
    s.questions.forEach(q => {
      h += `<div class="card"><b>SOALAN ${q.no}</b><div class="pre">${esc(q.stem)}</div>` + q.parts.map(p => `<div><label class="pre" for="a${p.id}">${p.l ? p.l + ') ' : ''}${esc(p.text)}${p.marks ? `<span class="tag">${p.marks} markah</span>` : ''}</label>
        <textarea id="a${p.id}" data-e="${p.id}" placeholder="Taip jawapan di sini">${esc(st.data.answers[p.id] || '')}</textarea>
        <label class="btn">📷 Ambil / pilih gambar<input type="file" accept="image/*" multiple hidden data-f="${p.id}"></label><div data-im="${p.id}"></div></div>`).join('') + '</div>';
    });
  });
  h += '<div class="card"><button class="p" id="sb">Hantar jawapan</button><div class="bad" id="serr"></div></div>';
  app.innerHTML = h;
  if (stream && $('#cv')) $('#cv').srcObject = stream;
  $$('[data-e]').forEach(t => t.oninput = () => { st.data.answers[t.dataset.e] = t.value; st.dirty = true; });
  $$('[data-f]').forEach(i => i.onchange = () => { addPhotos(i.dataset.f, [...i.files]); i.value = ''; });
  allParts(c).forEach(p => drawImgs(p.id));
  let sure = false;
  $('#sb').onclick = () => {
    if (st.busy) return note('Sila tunggu gambar selesai dimuat naik.');
    if (!sure) { sure = true; $('#sb').textContent = 'Tekan sekali lagi untuk sahkan hantar'; setTimeout(() => { sure = false; if ($('#sb')) $('#sb').textContent = 'Hantar jawapan'; }, 5000); return; }
    submit();
  };
}

function drawImgs(pid) {
  const el = $(`[data-im="${pid}"]`); if (!el) return;
  el.innerHTML = st.imgs.filter(i => i.part === pid).map(i => `<span class="th"><img class="zm" alt="Jawapan bergambar" src="${safeImg(i.data)}"><b data-rm="${esc(i.id)}" title="Buang">&times;</b></span>`).join('');
  el.querySelectorAll('[data-rm]').forEach(b => b.onclick = async () => {
    try { await store.del(subPath() + '/imgs/' + b.dataset.rm); st.imgs = st.imgs.filter(i => i.id !== b.dataset.rm); drawImgs(pid); }
    catch (e) { note('Gagal membuang gambar: ' + e.message); }
  });
}

async function shrink(file) {
  const b = await createImageBitmap(file);
  for (const [max, q] of [[1400, .75], [1100, .65], [900, .55]]) {
    const k = Math.min(1, max / Math.max(b.width, b.height)), c = document.createElement('canvas');
    c.width = Math.round(b.width * k); c.height = Math.round(b.height * k);
    c.getContext('2d').drawImage(b, 0, 0, c.width, c.height);
    const u = c.toDataURL('image/jpeg', q); if (u.length < 850000) return u;
  }
  throw new Error('Gambar terlalu besar');
}
async function addPhotos(pid, files) {
  const s = st;
  for (const f of files) {
    s.busy++; note('Memuat naik gambar…');
    try {
      const id = Date.now().toString(36) + Math.random().toString(36).slice(2, 7), data = await shrink(f);
      await store.set(subPath() + '/imgs/' + id, { part: pid, data });
      s.imgs.push({ id, part: pid, data }); if (st === s) drawImgs(pid); note('');
    } catch (e) { note('Gagal muat naik gambar: ' + e.message); }
    s.busy--;
  }
}

// Simpanan dibuat satu demi satu supaya draf tidak menimpa status "dihantar"
function save(sent) {
  const s = st;
  const run = async () => {
    if (sent) s.data.sent = true;
    s.dirty = false;
    try { await store.set(subPath(), { ...s.data, answers: { ...s.data.answers }, updatedAt: store.NOW }); }
    catch (e) { s.dirty = true; if (sent) s.data.sent = mine.sent; throw e; }
    mine = { ...s.data };
  };
  return (s.saving = s.saving.catch(() => {}).then(run));
}

function leave() { timers.forEach(clearInterval); timers = []; stopCam(); st = null; }
async function submit() {
  if (!st || st.submitting) return;
  st.submitting = true;
  try { await save(true); leave(); renderStudent(); }
  catch (e) { st.submitting = false; note('Gagal menghantar: ' + e.message + '. Cuba lagi.'); }
}
function tick() {
  if (!st) return;
  const s = Math.max(0, Math.round((st.end - (Date.now() + st.skew)) / 1000));
  if ($('#tm')) $('#tm').textContent = Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
  // Cuba hantar automatik, dan ulang setiap 15 saat jika gagal
  if (s === 0 && Date.now() - (st.tried || 0) > 15000) { st.tried = Date.now(); submit(); }
}

async function startCam() {
  try { stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user', width: { ideal: 320 } }, audio: false }); }
  catch (e) { throw new Error('Kamera tidak dapat dibuka. Benarkan akses kamera dan cuba lagi.'); }
  video = document.createElement('video'); video.muted = true; video.playsInline = true; video.srcObject = stream; await video.play();
}
function stopCam() {
  if (!stream) return;
  stream.getTracks().forEach(t => t.stop()); stream = video = null;
  store.del('cam/' + code + '_' + store.uid).catch(() => {});
}
function frame() {
  if (!st || !video || !video.videoWidth) return;
  const c = document.createElement('canvas'); c.width = 320; c.height = Math.round(320 * video.videoHeight / video.videoWidth);
  c.getContext('2d').drawImage(video, 0, 0, c.width, c.height);
  store.set('cam/' + code + '_' + store.uid, { code, name: st.data.name, ts: Date.now(), img: c.toDataURL('image/jpeg', .5) }).catch(() => {});
}
window.addEventListener('beforeunload', e => { if (st) { e.preventDefault(); e.returnValue = ''; } });
