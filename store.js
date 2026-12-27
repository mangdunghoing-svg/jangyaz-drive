// Data layer: Firebase Auth + Cloud Firestore. File bytes are split into chunk documents (free Spark plan, no Storage bucket needed).
import { initializeApp } from 'https://www.gstatic.com/firebasejs/13.5.1/firebase-app.js';
import {
  initializeAuth, indexedDBLocalPersistence, browserLocalPersistence, browserPopupRedirectResolver, onAuthStateChanged,
  GoogleAuthProvider, signInWithPopup, createUserWithEmailAndPassword, signInWithEmailAndPassword, sendPasswordResetEmail,
  updateProfile, signOut, connectAuthEmulator
} from 'https://www.gstatic.com/firebasejs/13.5.1/firebase-auth.js';
import {
  initializeFirestore, persistentLocalCache, persistentMultipleTabManager, collection, doc, onSnapshot, writeBatch,
  deleteField, connectFirestoreEmulator, terminate, clearIndexedDbPersistence
} from 'https://www.gstatic.com/firebasejs/13.5.1/firebase-firestore.js';
import * as L from 'https://www.gstatic.com/firebasejs/13.5.1/firebase-firestore-lite.js';

const app = initializeApp({
  apiKey: 'AIzaSyBlIRcF4UykLO0RW7oRmcLjtfBZhiSC7_A',
  authDomain: 'jangyaz-drive.firebaseapp.com',
  projectId: 'jangyaz-drive',
  storageBucket: 'jangyaz-drive.firebasestorage.app',
  messagingSenderId: '805405928722',
  appId: '1:805405928722:web:624d002d34f7add43bd7cb'
});
// Sign-in is kept in this browser until the person signs out.
const auth = initializeAuth(app, {
  persistence: [indexedDBLocalPersistence, browserLocalPersistence],
  popupRedirectResolver: browserPopupRedirectResolver
});
let db;
try { db = initializeFirestore(app, { localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }) }); }
catch { db = initializeFirestore(app, {}); }
const lite = L.getFirestore(app);
if (location.hostname === 'localhost') {
  connectAuthEmulator(auth, 'http://localhost:9099', { disableWarnings: true });
  connectFirestoreEmulator(db, 'localhost', 8080);
  L.connectFirestoreEmulator(lite, 'localhost', 8080);
}

export const CHUNK = 1000000, QUOTA = 1024 ** 3, MAX_FILE = 300 * 1024 ** 2;
export const KNOWN = { desktop: '바탕 화면', downloads: '다운로드', documents: '문서', pictures: '사진', music: '음악', videos: '동영상' };
export const items = new Map();
export let user = null;
export const newId = () => [...crypto.getRandomValues(new Uint8Array(20))].map(b => 'abcdefghijklmnopqrstuvwxyz0123456789'[b % 36]).join('');

/* ---------- auth ---------- */
export const watchUser = cb => onAuthStateChanged(auth, u => { user = u; cb(u); });
export const google = () => signInWithPopup(auth, new GoogleAuthProvider());
export const emailIn = (e, p) => signInWithEmailAndPassword(auth, e, p);
export const emailUp = async (e, p, name) => {
  const c = await createUserWithEmailAndPassword(auth, e, p);
  if (name) await updateProfile(c.user, { displayName: name });
  return c;
};
export const resetPw = e => { auth.languageCode = 'ko'; return sendPasswordResetEmail(auth, e); };
export const logout = async () => {
  await signOut(auth);
  try { await terminate(db); await clearIndexedDbPersistence(db); } catch {}
  location.reload();
};

/* ---------- items ---------- */
const itemRef = id => doc(db, 'users', user.uid, 'items', id);
const blobRef = b => doc(db, 'users', user.uid, 'blobs', b);
const shareRef = s => doc(db, 'shares', s);
const fail = { cb: null };
export const onFail = cb => { fail.cb = cb; };

// Runs [op, ref, data] writes in batches. The local snapshot updates at once, so the screen never waits for the server.
function write(ops) {
  const all = [];
  for (let i = 0; i < ops.length; i += 400) {
    const b = writeBatch(db);
    for (const [op, ref, data] of ops.slice(i, i + 400)) op === 'set' ? b.set(ref, data) : op === 'upd' ? b.update(ref, data) : b.delete(ref);
    all.push(b.commit());
  }
  const p = Promise.all(all);
  p.catch(e => fail.cb && fail.cb(e));
  return p;
}

let stop = null;
export function open(cb) {
  stop && stop();
  items.clear();
  let first = true;
  stop = onSnapshot(collection(db, 'users', user.uid, 'items'), { includeMetadataChanges: true }, s => {
    s.docChanges().forEach(c => c.type === 'removed' ? items.delete(c.doc.id) : items.set(c.doc.id, { id: c.doc.id, ...c.doc.data() }));
    if (!s.metadata.fromCache && first) {
      first = false;
      const now = Date.now(), miss = Object.keys(KNOWN).filter(k => !items.has(k));
      if (miss.length) write(miss.map(k => ['set', itemRef(k), { name: KNOWN[k], parent: 'root', type: 'folder', created: now, modified: now }]));
      sweep();
    }
    cb(!s.metadata.fromCache || items.size > 0);
  }, e => fail.cb && fail.cb(e));
}

export const kids = p => [...items.values()].filter(i => i.parent === p && !i.trashed);
export const alive = i => { for (let n = 0; i && n < 60; n++) { if (i.trashed) return false; if (i.parent === 'root') return true; i = items.get(i.parent); } return false; };
export function chain(id) { const r = []; for (let i = items.get(id), n = 0; i && n < 60; i = items.get(i.parent), n++) r.unshift(i); return r; }
export function under(id) { const r = []; for (const i of items.values()) if (i.parent === id) r.push(i, ...(i.type === 'folder' ? under(i.id) : [])); return r; }
export const inside = (id, anc) => id === anc || chain(id).some(i => i.id === anc);
export const used = () => { const m = new Map(); for (const i of items.values()) if (i.blob) m.set(i.blob, i.size); let t = 0; m.forEach(v => t += v); return t; };
export function freeName(name, parent, type = 'file', except) {
  const taken = new Set(kids(parent).filter(i => i.id !== except).map(i => i.name.toLowerCase()));
  if (!taken.has(name.toLowerCase())) return name;
  const d = type === 'file' ? name.lastIndexOf('.') : -1, a = d > 0 ? name.slice(0, d) : name, x = d > 0 ? name.slice(d) : '';
  for (let n = 2; ; n++) { const c = `${a} (${n})${x}`; if (!taken.has(c.toLowerCase())) return c; }
}
export function folder(name, parent) {
  const id = newId(), t = Date.now(), v = { name, parent, type: 'folder', created: t, modified: t };
  items.set(id, { id, ...v });
  write([['set', itemRef(id), v]]);
  return id;
}
// changes: [[id, {field: value | null}]]; returns the previous values in the same shape, so undo is patch(previous).
export function patch(changes) {
  const back = [], ops = [];
  for (const [id, f] of changes) {
    const i = items.get(id); if (!i) continue;
    const old = {}, up = {};
    for (const k in f) { old[k] = i[k] ?? null; up[k] = f[k] === null ? deleteField() : f[k]; }
    back.push([id, old]); ops.push(['upd', itemRef(id), up]);
    if (i.share && f.name) ops.push(['upd', shareRef(i.share), { name: f.name }]);
  }
  write(ops);
  return back;
}
export function copyTo(ids, parent) {
  const ops = [], t = Date.now(), made = [];
  const dup = (i, p, name) => {
    const id = newId(), { id: _, share, pin, fav, trashed, ...v } = i;
    Object.assign(v, { parent: p, name, created: t });
    ops.push(['set', itemRef(id), v]);
    if (i.type === 'folder') kids(i.id).forEach(k => dup(k, id, k.name));
    return id;
  };
  for (const id of ids) {
    const i = items.get(id); if (!i || (i.type === 'folder' && inside(parent, id))) continue;
    let name = i.name;
    if (i.parent === parent) { const d = i.type === 'file' ? name.lastIndexOf('.') : -1; name = d > 0 ? `${name.slice(0, d)} - 복사본${name.slice(d)}` : `${name} - 복사본`; }
    made.push(dup(i, parent, freeName(name, parent, i.type)));
  }
  write(ops);
  return made;
}
async function dropBlob(b, n) {
  for (let i = 0; i < n; i += 400) {
    const w = L.writeBatch(lite);
    for (let k = i; k < Math.min(n, i + 400); k++) w.delete(L.doc(lite, 'users', user.uid, 'blobs', b, 'chunks', String(k)));
    await w.commit();
  }
  await L.deleteDoc(L.doc(lite, 'users', user.uid, 'blobs', b));
}
export async function purge(ids) {
  const all = new Map();
  for (const id of ids) { const i = items.get(id); if (i) { all.set(id, i); under(id).forEach(k => all.set(k.id, k)); } }
  const ops = [], blobs = new Map();
  for (const i of all.values()) { ops.push(['del', itemRef(i.id)]); if (i.share) ops.push(['del', shareRef(i.share)]); if (i.blob) blobs.set(i.blob, i.n); }
  for (const i of items.values()) if (i.blob && !all.has(i.id)) blobs.delete(i.blob);
  await write(ops);
  for (const [b, n] of blobs) await dropBlob(b, n);
}
// Removes the leftovers of uploads that were cut off more than a day ago.
async function sweep() {
  try {
    const s = await L.getDocs(L.query(L.collection(lite, 'users', user.uid, 'blobs'), L.where('done', '==', false)));
    for (const d of s.docs) if (Date.now() - d.data().t > 864e5) await dropBlob(d.id, d.data().n);
  } catch {}
}

/* ---------- file bytes ---------- */
const wait = ms => new Promise(r => setTimeout(r, ms));
async function retry(fn, job) {
  for (let n = 0; ; n++) {
    try { return await fn(); }
    catch (e) { if (n > 4 || job?.cancel || /permission|exhausted|not-found/.test(e.code || '')) throw e; await wait(600 * 2 ** n); }
  }
}
async function pool(n, size, fn) {
  let i = 0, dead = null;
  await Promise.all(Array.from({ length: Math.min(size, n) }, async () => {
    while (i < n && !dead) { const k = i++; try { await fn(k); } catch (e) { dead = e; } }
  }));
  if (dead) throw dead;
}
async function putBlob(file, job) {
  const b = newId(), n = Math.ceil(file.size / CHUNK), base = ['users', user.uid, 'blobs', b];
  await retry(() => L.setDoc(L.doc(lite, ...base), { size: file.size, n, pub: false, done: false, t: Date.now() }), job);
  try {
    await pool(n, 4, async k => {
      while (job.paused && !job.cancel) await wait(200);
      if (job.cancel) throw new Error('cancel');
      const u = new Uint8Array(await file.slice(k * CHUNK, (k + 1) * CHUNK).arrayBuffer());
      await retry(() => L.setDoc(L.doc(lite, ...base, 'chunks', String(k)), { d: L.Bytes.fromUint8Array(u) }), job);
      job.done += u.length;
    });
    if (job.cancel) throw new Error('cancel');
    await retry(() => L.updateDoc(L.doc(lite, ...base), { done: true }), job);
  } catch (e) { dropBlob(b, n).catch(() => {}); throw e; }
  return { blob: b, n, size: file.size, mime: file.type || '' };
}
const cache = new Map();
function remember(b, data) {
  if (data.size > 6e7) return;
  cache.set(b, data);
  let t = 0; for (const v of cache.values()) t += v.size;
  for (const [k, v] of cache) { if (t < 1.5e8) break; cache.delete(k); t -= v.size; }
}
export async function getBlob(it, job = {}) {
  if (cache.has(it.blob)) { job.done = (job.done || 0) + it.size; return cache.get(it.blob); }
  const parts = new Array(it.n), uid = it.uid || user.uid;
  await pool(it.n, 6, async k => {
    if (job.cancel) throw new Error('cancel');
    const s = await retry(() => L.getDoc(L.doc(lite, 'users', uid, 'blobs', it.blob, 'chunks', String(k))), job);
    if (!s.exists()) throw new Error('missing');
    parts[k] = s.data().d.toUint8Array();
    job.done = (job.done || 0) + parts[k].length;
  });
  const data = new Blob(parts, { type: it.mime || 'application/octet-stream' });
  remember(it.blob, data);
  return data;
}

async function thumb(file) {
  const draw = (src, w, h) => {
    const s = Math.min(1, 192 / Math.max(w, h)), c = document.createElement('canvas');
    c.width = Math.max(1, w * s | 0); c.height = Math.max(1, h * s | 0);
    c.getContext('2d').drawImage(src, 0, 0, c.width, c.height);
    const u = c.toDataURL('image/webp', .75); return u.length < 60000 ? u : null;
  };
  try {
    if (/^image\/(?!svg)/.test(file.type) && file.size < 6e7) { const b = await createImageBitmap(file); const u = draw(b, b.width, b.height); b.close(); return u; }
    if (file.type.startsWith('video/')) {
      const v = document.createElement('video'), url = URL.createObjectURL(file);
      v.muted = true; v.preload = 'auto'; v.playsInline = true;
      try {
        return await Promise.race([wait(5000).then(() => null), new Promise(r => {
          v.onloadeddata = () => { v.currentTime = Math.min(1, (v.duration || 0) / 3); };
          v.onseeked = () => r(draw(v, v.videoWidth, v.videoHeight)); v.onerror = () => r(null); v.src = url;
        })]);
      } finally { v.src = ''; URL.revokeObjectURL(url); }
    }
  } catch {}
  return null;
}
// Uploads one file. With `over` (an existing item) its contents are replaced and links to it keep working.
export async function upload(file, parent, name, job, over) {
  const [b, th] = await Promise.all([putBlob(file, job), thumb(file)]), t = Date.now();
  if (over) {
    const old = items.get(over), v = { ...b, modified: t, accessed: t, thumb: th || deleteField() }, ops = [['upd', itemRef(over), v]];
    if (old.share) ops.push(['upd', blobRef(b.blob), { pub: true }], ['upd', shareRef(old.share), { blob: b.blob, n: b.n, size: b.size, mime: b.mime }]);
    await write(ops);
    if (old.blob && ![...items.values()].some(i => i.id !== over && i.blob === old.blob)) dropBlob(old.blob, old.n).catch(() => {});
    return over;
  }
  const id = newId(), v = { name: freeName(name, parent), parent, type: 'file', ...b, created: t, modified: file.lastModified || t, accessed: t };
  if (th) v.thumb = th;
  items.set(id, { id, ...v });
  await write([['set', itemRef(id), v]]);
  return id;
}

/* ---------- share links ---------- */
export const shareUrl = s => `${location.origin}${location.pathname}?s=${s}`;
export function share(id) {
  const i = items.get(id); if (i.share) return i.share;
  const s = newId();
  write([['upd', blobRef(i.blob), { pub: true }],
    ['set', shareRef(s), { uid: user.uid, name: i.name, size: i.size, mime: i.mime || '', blob: i.blob, n: i.n, by: user.displayName || user.email.split('@')[0], t: Date.now() }],
    ['upd', itemRef(id), { share: s, shared: Date.now() }]]);
  return s;
}
export function unshare(ids) {
  const list = ids.map(i => items.get(i)).filter(i => i?.share), gone = new Set(list.map(i => i.id)), ops = [];
  for (const i of list) {
    ops.push(['del', shareRef(i.share)], ['upd', itemRef(i.id), { share: deleteField(), shared: deleteField() }]);
    if (![...items.values()].some(k => k.blob === i.blob && k.share && !gone.has(k.id))) ops.push(['upd', blobRef(i.blob), { pub: false }]);
  }
  if (ops.length) write(ops);
}
export async function getShare(s) {
  const d = await L.getDoc(L.doc(lite, 'shares', s));
  return d.exists() ? { id: s, ...d.data() } : null;
}
