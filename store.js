// Lapisan data: Firebase (sebenar) atau localStorage (demo). Kedua-duanya mempunyai fungsi yang sama.
(function () {
  const NOW = '__now__';

  function demoStore() {
    const K = 'peperiksaan-demo';
    let mem = {};
    const load = () => { try { return JSON.parse(localStorage.getItem(K)) || {}; } catch (e) { return mem; } };
    const save = d => { mem = d; try { localStorage.setItem(K, JSON.stringify(d)); } catch (e) { throw new Error('Storan demo penuh atau disekat'); } };
    const subs = new Set();
    const emit = () => subs.forEach(f => f());
    window.addEventListener('storage', emit);
    let admin = false;
    const stamp = o => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, v === NOW ? Date.now() : v]));
    const list = (col, field, val) => {
      const d = load(), n = col.split('/').length + 1;
      return Object.keys(d).filter(p => p.startsWith(col + '/') && p.split('/').length === n)
        .map(p => ({ id: p.split('/').pop(), ...d[p] })).filter(x => !field || x[field] === val);
    };
    return {
      demo: true, NOW,
      async init() { let id; try { id = sessionStorage.getItem('demo-uid'); } catch (e) {}
        id = id || 'demo' + Math.random().toString(36).slice(2, 10);
        try { sessionStorage.setItem('demo-uid', id); } catch (e) {} this.uid = id; },
      isAdmin: () => admin,
      async login() { admin = true; },
      async logout() { admin = false; },
      async get(p) { const x = load()[p]; return x ? { ...x } : null; },
      async set(p, data) { const d = load(); d[p] = stamp(data); save(d); emit(); },
      async del(p) { const d = load(); delete d[p]; save(d); emit(); },
      async list(col, field, val) { return list(col, field, val); },
      watch(col, field, val, cb) { const f = () => cb(list(col, field, val)); subs.add(f); setTimeout(f, 0); return () => subs.delete(f); }
    };
  }

  function fireStore(config) {
    let auth, db, admin = false;
    const script = src => new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => no(new Error('Gagal memuatkan Firebase. Semak sambungan internet.')); document.head.appendChild(s); });
    const out = o => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, v && v.toMillis ? v.toMillis() : v]));
    const into = o => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, v === NOW ? firebase.firestore.FieldValue.serverTimestamp() : v]));
    const query = (col, field, val) => field ? db.collection(col).where(field, '==', val) : db.collection(col);
    const rows = s => s.docs.map(d => ({ id: d.id, ...out(d.data()) }));
    return {
      demo: false, NOW,
      async init() {
        const base = 'https://www.gstatic.com/firebasejs/10.12.2/firebase-';
        for (const m of ['app', 'auth', 'firestore']) await script(base + m + '-compat.js');
        firebase.initializeApp(config); auth = firebase.auth(); db = firebase.firestore();
        await new Promise(r => { const off = auth.onAuthStateChanged(() => { off(); r(); }); });
        if (!auth.currentUser) await auth.signInAnonymously();
        this.uid = auth.currentUser.uid;
        admin = !auth.currentUser.isAnonymous && (await db.doc('admins/' + this.uid).get()).exists;
      },
      isAdmin: () => admin,
      async login(email, pw) {
        await auth.signInWithEmailAndPassword(email, pw);
        this.uid = auth.currentUser.uid;
        try { admin = (await db.doc('admins/' + this.uid).get()).exists; }
        catch (e) { throw new Error('Tidak dapat menyemak admin (UID: ' + this.uid + '). Pastikan firestore.rules sudah di-Publish. Butiran: ' + e.message); }
        if (!admin) throw new Error('Akaun ini bukan pentadbir (UID: ' + this.uid + '). Cipta dokumen dengan ID ini dalam koleksi admins.');
      },
      async logout() { admin = false; await auth.signOut(); await auth.signInAnonymously(); this.uid = auth.currentUser.uid; },
      async get(p) { const s = await db.doc(p).get(); return s.exists ? out(s.data()) : null; },
      async set(p, data) {
        // startedAt hanya ditulis semasa mula. Kemas kini tidak menghantarnya semula supaya ketepatan masa pelayan kekal.
        if (typeof data.startedAt === 'number') { const { startedAt, ...rest } = data; await db.doc(p).update(into(rest)); }
        else await db.doc(p).set(into(data));
      },
      async del(p) { await db.doc(p).delete(); },
      async list(col, field, val) { return rows(await query(col, field, val).get()); },
      watch(col, field, val, cb, fail) { return query(col, field, val).onSnapshot(s => cb(rows(s)), fail); }
    };
  }

  const c = window.FIREBASE_CONFIG;
  window.store = c && c.apiKey ? fireStore(c) : demoStore();
})();
