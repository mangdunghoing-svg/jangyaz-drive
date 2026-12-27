// Shared pieces: DOM helper, menus, dialogs, progress windows, viewer, downloads, sign-in screen.
import * as S from './store.js';
import { ic, folderIcon, fileIcon, big, kindOf, extOf } from './icons.js';

export const $ = s => document.querySelector(s);
export function h(tag, p, ...c) {
  const e = document.createElement(tag);
  for (const k in p || {}) {
    const v = p[k];
    if (v == null || v === false) continue;
    if (k === 'html') e.innerHTML = v; // only ever constant icon markup
    else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else if (k === 'value') e.value = v;
    else e.setAttribute(k, v === true ? '' : v);
  }
  e.append(...c.flat(9).filter(x => x != null && x !== false));
  return e;
}
export const icon = (n, c) => h('span', { style: 'display:contents', html: ic(n, c) });
export const pic = (html, c = 'pic') => h('span', { class: c, html });
export const touch = () => matchMedia('(pointer:coarse)').matches;
export const small = () => matchMedia('(max-width:720px)').matches;
export const size = n => n < 1000 ? `${n}바이트` : n < 1024 ** 2 ? `${Math.ceil(n / 1024).toLocaleString()}KB` : n < 1024 ** 3 ? `${(n / 1024 ** 2).toFixed(n < 1e7 ? 2 : 1)}MB` : `${(n / 1024 ** 3).toFixed(2)}GB`;
export const day = t => { const d = new Date(t), p = x => String(x).padStart(2, '0'); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`; };
export const when = t => { if (!t) return ''; const d = new Date(t), H = d.getHours(); return `${day(t)} ${H < 12 ? '오전' : '오후'} ${H % 12 || 12}:${String(d.getMinutes()).padStart(2, '0')}`; };
const TYPES = { txt: '텍스트 문서', zip: '압축(ZIP) 폴더', pdf: 'PDF 문서', html: 'HTML 문서', mp3: 'MP3 오디오', mp4: 'MP4 비디오', exe: '응용 프로그램', docx: 'Word 문서', xlsx: 'Excel 워크시트', pptx: 'PowerPoint 프레젠테이션', hwp: '한글 문서', hwpx: '한글 문서' };
export const typeName = i => i.type === 'folder' ? '파일 폴더' : TYPES[extOf(i.name)] || (extOf(i.name) ? extOf(i.name).toUpperCase() + ' 파일' : '파일');
export function itemPic(i, thumb = true, cls) {
  const s = pic(i.type === 'folder' ? folderIcon(i.id) : thumb && i.thumb ? '' : fileIcon(i), cls);
  if (i.type !== 'folder' && thumb && i.thumb) s.append(h('img', { src: i.thumb, alt: '', draggable: 'false' }));
  if (i.share) s.append(icon('link', 'lk'));
  return s;
}

/* ---------- toast ---------- */
let tt;
export function toast(m) { $('#toast')?.remove(); clearTimeout(tt); document.body.append(h('div', { id: 'toast', role: 'status' }, m)); tt = setTimeout(() => $('#toast')?.remove(), 3200); }

/* ---------- menus ---------- */
let menus = [];
export const menuOpen = () => menus.length > 0;
export function closeMenus(from = 0) { menus.splice(from).forEach(m => m.remove()); }
addEventListener('pointerdown', e => { if (menus.length && !e.target.closest('.menu')) closeMenus(); }, true);
addEventListener('blur', () => closeMenus());
// rows: '-', {t, i, k, f, off, on, sub, row:[...]}
export function menu(rows, x, y, level = 0, box) {
  closeMenus(level);
  const m = h('div', { class: 'menu', role: 'menu' }), hasOn = rows.some(r => r?.t && 'on' in r);
  for (const r of rows) {
    if (!r) continue;
    if (r === '-') { if (m.lastChild && m.lastChild.tagName !== 'HR') m.append(h('hr')); continue; }
    if (r.node) { m.append(r.node); continue; }
    if (r.row) { m.append(h('div', { class: 'ir' }, r.row.map(q => h('button', { disabled: q.off, onclick: () => { closeMenus(); q.f(); } }, icon(q.i), q.t)))); continue; }
    const b = h('button', { class: 'mi', role: 'menuitem', disabled: r.off },
      hasOn && h('span', { class: 'ck', html: r.on ? ic(r.on === 'dot' ? 'dot' : 'check') : '' }), r.i && icon(r.i), r.p && pic(r.p, 'ck'), h('span', { class: 'sp ell' }, r.t), r.k && h('kbd', {}, r.k), r.sub && icon('right'));
    const sub = () => { m.querySelector('.op')?.classList.remove('op'); b.classList.add('op'); const q = b.getBoundingClientRect(); menu(r.sub, q.right - 2, q.top - 5, level + 1, q); };
    b.onclick = () => r.sub ? sub() : (closeMenus(), r.f());
    b.onpointerenter = e => { if (e.pointerType !== 'mouse') return; if (r.sub) sub(); else { closeMenus(level + 1); m.querySelector('.op')?.classList.remove('op'); } };
    m.append(b);
  }
  if (m.lastChild?.tagName === 'HR') m.lastChild.remove();
  document.body.append(m); menus.push(m);
  const w = m.offsetWidth, H = m.offsetHeight;
  if (x + w > innerWidth - 6) x = box ? box.left - w + 2 : innerWidth - w - 6;
  if (y + H > innerHeight - 6) y = Math.max(6, innerHeight - H - 6);
  m.style.left = Math.max(6, x) + 'px'; m.style.top = y + 'px';
}
export const menuAt = (el, rows) => { const r = el.getBoundingClientRect(); menu(rows, r.left, r.bottom + 4); };

/* ---------- dialogs ---------- */
export function dialog({ title, pi, body, foot, cls = '', done }) {
  const prev = document.activeElement;
  const close = v => { if (!shade.isConnected) return; shade.remove(); prev?.focus?.(); done && done(v); };
  const shade = h('div', { class: 'shade' }, h('div', { class: 'dlg ' + cls, role: 'dialog', 'aria-label': title },
    h('header', {}, pi && pic(pi), h('span', { class: 'sp ell' }, title), h('button', { class: 'wb close', 'aria-label': '닫기', style: 'display:grid', onclick: () => close() }, icon('x'))),
    body(close), foot && h('footer', {}, foot(close))));
  shade.close = close;
  shade.addEventListener('keydown', e => { if (e.key === 'Escape') { e.stopPropagation(); close(); } });
  document.body.append(shade);
  (shade.querySelector('[autofocus]') || shade.querySelector('.pri') || shade.querySelector('header button')).focus();
  return shade;
}
export const topDialog = () => [...document.querySelectorAll('.shade')].pop();
// Escape still closes the front window after its focused button was redrawn.
addEventListener('keydown', e => { const d = topDialog(); if (e.key === 'Escape' && d?.close && !d.contains(e.target)) d.close(); });
export const ask = (title, head, text, buttons) => new Promise(r => dialog({
  title, done: r, body: () => h('div', { class: 'ct' }, h('h2', {}, head), [].concat(text).map(t => h('p', {}, t))),
  foot: c => buttons.map(([t, v, pri]) => h('button', { class: 'b1' + (pri ? ' pri' : ''), onclick: () => c(v) }, t))
}));
export const alertBox = (head, text) => ask('파일 탐색기', head, text, [['확인', true, true]]);

/* ---------- progress window ---------- */
export function jobBox(job) {
  const bar = h('i'), pct = h('b'), l1 = h('small'), l2 = h('small'), t = h('span', { class: 'ell' });
  const pb = h('button', { 'aria-label': '일시 중지', onclick: () => { job.paused = !job.paused; pb.replaceChildren(icon(job.paused ? 'play' : 'pause')); box.classList.toggle('wait', job.paused); } }, icon('pause'));
  const box = h('div', { class: 'job' }, h('div', { class: 'hd' }, t, job.pausable && pb, h('button', { 'aria-label': '취소', onclick: () => { job.cancel = true; job.paused = false; } }, icon('x'))),
    h('div', { class: 'in' }, l1, pct, h('div', { class: 'pg' }, bar), l2));
  $('#jobs').append(box);
  let last = job.done, at = Date.now(), speed = 0;
  const tick = () => {
    const now = Date.now(), v = (job.done - last) / Math.max(.2, (now - at) / 1000); last = job.done; at = now; speed = speed ? speed * .7 + v * .3 : v;
    const p = job.total ? Math.min(100, Math.floor(job.done / job.total * 100)) : 0;
    t.textContent = `${p}% 완료`; pct.textContent = job.cancel ? '취소하는 중' : job.paused ? '일시 중지됨' : `${p}% 완료`; bar.style.width = p + '%'; l1.textContent = job.label;
    const s = speed > 1 ? (job.total - job.done) / speed : 0;
    l2.textContent = `${size(Math.min(job.done, job.total))} / ${size(job.total)} · 속도 ${size(Math.round(speed))}/초${s ? ` · 남은 시간 약 ${s < 60 ? Math.ceil(s) + '초' : Math.ceil(s / 60) + '분'}` : ''}`;
  };
  tick(); const iv = setInterval(tick, 500);
  return () => { clearInterval(iv); box.remove(); };
}
export const why = e => /exhausted/.test(e?.code) ? '오늘의 무료 저장소 사용량을 모두 썼습니다. 내일 다시 시도해 주세요.' : /permission/.test(e?.code) ? '권한이 없습니다. 다시 로그인해 주세요.' : e?.message === 'missing' ? '파일 내용 일부를 찾을 수 없습니다.' : '인터넷 연결을 확인하고 다시 시도해 주세요.';

/* ---------- downloads ---------- */
function save(blob, name) { const u = URL.createObjectURL(blob), a = h('a', { href: u, download: name }); document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 60000); }
const T = Uint32Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n; });
const crc = u => { let c = -1; for (let i = 0; i < u.length; i++) c = T[(c ^ u[i]) & 255] ^ (c >>> 8); return ~c >>> 0; };
export async function zip(list) {
  const out = [], dir = []; let off = 0;
  for (const { path, blob, t } of list) {
    const u = blob ? new Uint8Array(await blob.arrayBuffer()) : new Uint8Array(), n = new TextEncoder().encode(path), d = new Date(t || Date.now());
    const v = new DataView(new ArrayBuffer(46)), c = crc(u);
    v.setUint32(0, 0x504b0102); v.setUint16(4, 20, true); v.setUint16(6, 20, true); v.setUint16(8, 0x800, true);
    v.setUint16(12, d.getHours() << 11 | d.getMinutes() << 5 | d.getSeconds() >> 1, true); v.setUint16(14, Math.max(0, d.getFullYear() - 1980) << 9 | d.getMonth() + 1 << 5 | d.getDate(), true);
    v.setUint32(16, c, true); v.setUint32(20, u.length, true); v.setUint32(24, u.length, true); v.setUint16(28, n.length, true); v.setUint32(42, off, true);
    const l = new Uint8Array(30); l.set([80, 75, 3, 4]); l.set(new Uint8Array(v.buffer, 6, 24), 4); l[28] = l[29] = 0;
    out.push(l, n, u); dir.push(new Uint8Array(v.buffer), n); off += 30 + n.length + u.length;
  }
  const ds = dir.reduce((a, b) => a + b.length, 0), e = new DataView(new ArrayBuffer(22));
  e.setUint32(0, 0x504b0506); e.setUint16(8, list.length, true); e.setUint16(10, list.length, true); e.setUint32(12, ds, true); e.setUint32(16, off, true);
  return new Blob([...out, ...dir, e.buffer], { type: 'application/zip' });
}
export async function download(ids) {
  const list = [], add = (i, p) => { if (i.type === 'folder') { list.push({ path: p + i.name + '/', t: i.modified }); S.kids(i.id).forEach(k => add(k, p + i.name + '/')); } else list.push({ i, path: p + i.name, t: i.modified }); };
  const its = ids.map(i => i.id ? i : S.items.get(i)).filter(Boolean); its.forEach(i => add(i, ''));
  if (!its.length) return;
  const job = { done: 0, total: list.reduce((a, l) => a + (l.i?.size || 0), 0), label: `${its.length === 1 ? its[0].name : its.length + '개 항목'} 다운로드 중` }, end = jobBox(job);
  try {
    for (const l of list) if (l.i) l.blob = await S.getBlob(l.i, job);
    if (its.length === 1 && its[0].type !== 'folder') save(new Blob([list[0].blob], { type: 'application/octet-stream' }), its[0].name);
    else save(await zip(list), (its.length === 1 ? its[0].name : '다운로드_' + day(Date.now())) + '.zip');
  } catch (e) { if (!job.cancel) alertBox('다운로드하지 못했습니다', why(e)); }
  end();
}

/* ---------- viewer ---------- */
const decode = b => { try { return new TextDecoder('utf-8', { fatal: true }).decode(b); } catch { return new TextDecoder('euc-kr').decode(b); } };
export function preview(it, box, job) {
  const k = kindOf(it), mid = (...c) => box.replaceChildren(h('div', { class: 'mid' }, pic(fileIcon(it), ''), ...c));
  const can = ['image', 'video', 'audio', 'pdf'].includes(k) || (k === 'text' && it.size < 3e6);
  if (!can) { mid(h('p', {}, '이 형식은 미리 볼 수 없습니다. 다운로드해서 열어 주세요.'), h('button', { class: 'b1 pri', onclick: () => download([it]) }, '다운로드')); return Promise.resolve(); }
  const p = h('p', {}, '여는 중'); mid(p);
  const iv = setInterval(() => { p.textContent = `여는 중 ${Math.floor((job.done || 0) / (it.size || 1) * 100)}%`; }, 200);
  return S.getBlob(it, job).then(async b => {
    if (job.cancel) return;
    if (k === 'text') return decode(await b.arrayBuffer());
    // The type is fixed by kind, so an uploaded page can never run as part of this site.
    const mime = { image: extOf(it.name) === 'svg' ? 'image/svg+xml' : it.mime.startsWith('image/') ? it.mime : 'image/png', video: extOf(it.name) === 'webm' ? 'video/webm' : 'video/mp4', audio: it.mime.startsWith('audio/') ? it.mime : 'audio/mpeg', pdf: 'application/pdf' }[k];
    const u = job.url = URL.createObjectURL(new Blob([b], { type: mime })), bad = () => mid(h('p', {}, '이 브라우저에서는 열 수 없는 파일입니다. 다운로드해서 열어 주세요.'));
    if (k === 'image') box.replaceChildren(h('img', { src: u, alt: it.name, onerror: bad }));
    if (k === 'video') box.replaceChildren(h('video', { src: u, controls: true, autoplay: true, playsinline: true, onerror: bad }));
    if (k === 'audio') mid(h('p', {}, it.name), h('audio', { src: u, controls: true, autoplay: true, onerror: bad }));
    if (k === 'pdf') touch() ? mid(h('p', {}, 'PDF가 준비되었습니다.'), h('button', { class: 'b1 pri', onclick: () => open(u) }, 'PDF 열기')) : box.replaceChildren(h('iframe', { src: u, title: it.name }));
  }).catch(e => { if (!job.cancel) mid(h('p', {}, '파일을 열지 못했습니다. ' + why(e))); }).finally(() => clearInterval(iv));
}
export function viewer(it, sibs = []) {
  let job = {}, cur = it, dirty = false, area = null, busy = false;
  const vb = h('div', { class: 'vb' }), tb = h('div', { class: 'tb' });
  const end = () => { job.cancel = true; if (job.url) URL.revokeObjectURL(job.url); };
  const store = async () => {
    if (!area || busy) return; busy = true;
    try { await S.upload(new File([area.value], cur.name, { type: 'text/plain' }), cur.parent, cur.name, { done: 0 }, cur.id); dirty = false; toast('저장했습니다.'); }
    catch (e) { alertBox('저장하지 못했습니다', why(e)); } busy = false;
  };
  const show = i => {
    end(); job = {}; cur = i; dirty = false; area = null;
    d.querySelector('header .ell').textContent = i.name; d.querySelector('header .pic').innerHTML = fileIcon(i);
    const text = kindOf(i) === 'text' && i.size < 3e6;
    tb.replaceChildren(...[text && h('button', { class: 'cb', onclick: store }, icon('check'), h('span', {}, '저장')), h('button', { class: 'cb', onclick: () => download([i.id]) }, icon('download'), h('span', {}, '다운로드')),
      h('button', { class: 'cb', onclick: () => shareBox(i.id) }, icon('share'), h('span', {}, '공유')), h('span', { class: 'sp' }), h('span', { style: 'color:var(--tx2);padding:0 8px' }, size(i.size))].filter(Boolean));
    preview(i, vb, job).then(t => {
      if (t != null && cur === i) { area = h('textarea', { value: t, spellcheck: 'false', 'aria-label': i.name, oninput: () => { dirty = true; } }); vb.replaceChildren(area); area.focus(); area.setSelectionRange(0, 0); }
      nav();
    });
    const nav = () => { const n = sibs.indexOf(i.id); if (sibs.length > 1 && n >= 0) for (const [c, q, l] of [['l', -1, 'back'], ['r', 1, 'fwd']]) if (S.items.get(sibs[n + q])) vb.append(h('button', { class: 'vn ' + c, 'aria-label': q < 0 ? '이전' : '다음', onclick: () => show(S.items.get(sibs[n + q])) }, icon(l))); };
  };
  const d = dialog({ title: it.name, pi: fileIcon(it), cls: 'view', done: end, body: () => h('div', { style: 'display:contents' }, tb, vb) });
  const shut = d.close;
  d.close = async v => { if (dirty) { const a = await ask('메모장', `${cur.name}의 변경 내용을 저장할까요?`, [], [['저장', 1, true], ['저장 안 함', 2], ['취소', 0]]); if (!a) return; if (a === 1) await store(); } shut(v); };
  d.querySelector('header button').replaceWith(h('button', { class: 'wb close', 'aria-label': '닫기', style: 'display:grid', onclick: () => d.close() }, icon('x')));
  d.addEventListener('keydown', e => {
    if (e.key === 'Escape') { e.stopImmediatePropagation(); d.close(); }
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') { e.preventDefault(); store(); }
    if (!area && /^Arrow(Left|Right)$/.test(e.key) && !/VIDEO|AUDIO/.test(e.target.tagName)) d.querySelector(e.key === 'ArrowLeft' ? '.vn.l' : '.vn.r')?.click();
  }, true);
  show(it);
}

/* ---------- share ---------- */
export function shareBox(id) {
  const i = S.items.get(id); if (!i || i.type === 'folder') return;
  const ct = h('div', { class: 'ct' });
  const draw = () => {
    const k = S.items.get(id), url = k.share && S.shareUrl(k.share);
    if (!url) { ct.replaceChildren(h('p', {}, '링크를 만들면 링크를 아는 사람은 로그인 없이 이 파일을 보고 다운로드할 수 있습니다.'), h('button', { class: 'b1 pri', onclick: () => { const s = S.share(id); S.items.set(id, { ...S.items.get(id), share: s }); draw(); } }, '링크 만들기')); return; }
    const f = h('input', { class: 'tf', readonly: true, value: url, 'aria-label': '공유 링크', onclick: e => e.target.select() });
    ct.replaceChildren(h('p', {}, '링크를 아는 사람은 로그인 없이 이 파일을 보고 다운로드할 수 있습니다.'), f, h('div', { style: 'display:flex;gap:8px;margin-top:12px;flex-wrap:wrap' },
      h('button', { class: 'b1 pri', onclick: async () => { try { await navigator.clipboard.writeText(url); } catch { f.select(); document.execCommand('copy'); } toast('링크를 복사했습니다.'); } }, '링크 복사'),
      navigator.share && h('button', { class: 'b1', onclick: () => navigator.share({ title: k.name, url }).catch(() => {}) }, '앱으로 보내기'),
      h('button', { class: 'b1', onclick: () => { S.unshare([id]); const { share, shared, ...v } = S.items.get(id); S.items.set(id, v); draw(); toast('공유를 중지했습니다.'); } }, '공유 중지')));
  };
  draw(); dialog({ title: `${i.name} 공유`, pi: fileIcon(i), body: () => ct });
}
export async function sharePage(id) {
  document.title = '공유된 파일 - 장야즈 드라이브';
  const card = h('div', { class: 'dlg view' }, h('div', { class: 'vb' }, '여는 중'));
  document.body.append(h('div', { class: 'shade', style: 'background:none' }, card)); $('#boot')?.remove();
  let s; try { s = await S.getShare(id); } catch {}
  const go = h('a', { class: 'b1', href: location.pathname, style: 'display:grid;place-items:center;text-decoration:none;color:inherit' }, '장야즈 드라이브 열기');
  if (!s) { card.replaceChildren(h('header', {}, '공유된 파일'), h('div', { class: 'vb' }, h('div', { class: 'mid' }, h('p', {}, '파일을 찾을 수 없습니다. 공유가 중지되었거나 링크가 잘못되었습니다.'), go))); return; }
  const it = { ...s, type: 'file' }, vb = h('div', { class: 'vb' });
  card.replaceChildren(h('header', {}, pic(fileIcon(it)), h('span', { class: 'ell sp' }, it.name)), h('div', { class: 'tb' }, h('button', { class: 'cb', onclick: () => download([it]) }, icon('download'), h('span', {}, '다운로드')), h('span', { class: 'sp ell', style: 'color:var(--tx2);padding:0 8px' }, `${size(it.size)} · ${it.by || ''} 님이 공유함`), go), vb);
  const t = await preview(it, vb, {}); if (t != null) vb.replaceChildren(h('textarea', { readonly: true, value: t }));
}

/* ---------- sign-in ---------- */
const AE = {
  'invalid-credential': '이메일 또는 비밀번호가 올바르지 않습니다.', 'wrong-password': '이메일 또는 비밀번호가 올바르지 않습니다.', 'user-not-found': '이메일 또는 비밀번호가 올바르지 않습니다.', 'invalid-email': '이메일 주소를 확인해 주세요.', 'missing-password': '비밀번호를 입력해 주세요.', 'missing-email': '이메일을 입력해 주세요.',
  'email-already-in-use': '이미 가입된 이메일입니다. 로그인해 주세요.', 'weak-password': '비밀번호는 6자 이상으로 정해 주세요.', 'password-does-not-meet-requirements': '비밀번호를 더 길고 복잡하게 정해 주세요.', 'popup-blocked': '팝업이 차단되었습니다. 주소창에서 팝업을 허용한 뒤 다시 눌러 주세요.',
  'too-many-requests': '시도가 너무 많습니다. 잠시 후 다시 시도해 주세요.', 'network-request-failed': '인터넷 연결을 확인해 주세요.', 'unauthorized-domain': '이 주소는 로그인이 허용되지 않았습니다.', 'user-disabled': '사용이 중지된 계정입니다.'
};
const GG = '<svg width="18" height="18" viewBox="0 0 48 48"><path fill="#EA4335" d="M24 9.500c3.500 0 6.700 1.200 9.200 3.600l6.900-6.900C35.900 2.400 30.500 0 24 0 14.600 0 6.500 5.400 2.600 13.200l8 6.200C12.400 13.700 17.700 9.500 24 9.500z"/><path fill="#4285F4" d="M47 24.500c0-1.600-.1-3.100-.4-4.500H24v9h12.900c-.6 3-2.200 5.500-4.800 7.200l7.700 6C44.400 38 47 31.800 47 24.500z"/><path fill="#FBBC05" d="M10.500 28.600a14.500 14.500 0 0 1 0-9.200l-8-6.200a24 24 0 0 0 0 21.600z"/><path fill="#34A853" d="M24 48c6.500 0 11.900-2.100 15.900-5.800l-7.700-6c-2.200 1.500-4.900 2.300-8.200 2.300-6.300 0-11.600-4.200-13.500-9.900l-8 6.200C6.500 42.600 14.600 48 24 48z"/></svg>';
export function gate() {
  $('#gate')?.remove();
  let up = false;
  const inapp = /KAKAOTALK|Instagram|FBAN|FBAV|NAVER\(inapp|Line\//i.test(navigator.userAgent), box = h('div', { class: 'in' });
  const draw = () => {
    const er = h('div', { class: 'er', role: 'alert', hidden: true }), say = (m, ok) => { er.textContent = m; er.hidden = !m; er.classList.toggle('ok', !!ok); };
    const run = async (b, f) => { say(''); b.disabled = true; try { await f(); } catch (e) { const c = (e.code || '').replace('auth/', ''); if (!/popup-closed|cancelled/.test(c)) say(AE[c] || '로그인하지 못했습니다. 다시 시도해 주세요.' + (c ? ` (${c})` : '')); } b.disabled = false; };
    const nm = h('input', { class: 'tf', placeholder: '이름', autocomplete: 'name', maxlength: 30, 'aria-label': '이름' }), em = h('input', { class: 'tf', type: 'email', placeholder: '이메일', autocomplete: 'email', required: true, 'aria-label': '이메일' });
    const pw = h('input', { class: 'tf', type: 'password', placeholder: up ? '비밀번호 (6자 이상)' : '비밀번호', autocomplete: up ? 'new-password' : 'current-password', required: true, 'aria-label': '비밀번호' });
    const go = h('button', { class: 'b1 pri' }, up ? '가입하고 시작' : '로그인'), gb = h('button', { class: 'b1' }, h('span', { style: 'display:grid', html: GG }), 'Google 계정으로 로그인');
    gb.onclick = () => run(gb, S.google);
    box.replaceChildren(pic(big.logo(), 'lg'), h('h1', {}, '장야즈 드라이브'), h('p', {}, up ? '이메일로 새 계정을 만듭니다.' : '로그인하면 이 기기에서는 다음부터 자동으로 열립니다.'),
      inapp ? h('p', { class: 'er' }, '이 앱 안의 브라우저에서는 Google 로그인이 막힙니다. Chrome이나 Safari에서 열어 주세요.', /KAKAO/i.test(navigator.userAgent) && h('button', { class: 'b1', style: 'margin-top:8px', onclick: () => { location.href = 'kakaotalk://web/openExternal?url=' + encodeURIComponent(location.href); } }, '기본 브라우저로 열기')) : '',
      gb, h('div', { class: 'or' }, '또는'), h('form', { onsubmit: e => { e.preventDefault(); run(go, () => up ? S.emailUp(em.value.trim(), pw.value, nm.value.trim()) : S.emailIn(em.value.trim(), pw.value)); } }, up && nm, em, pw, er, go),
      h('div', { class: 'ln' }, h('button', { onclick: () => { up = !up; draw(); } }, up ? '이미 계정이 있습니다' : '이메일로 가입'), !up && h('button', { onclick: () => { if (!em.value.trim()) { say(AE['missing-email']); em.focus(); return; } S.resetPw(em.value.trim()).then(() => say('비밀번호 재설정 메일을 보냈습니다. 메일이 안 보이면 스팸함을 확인해 주세요.', true), e => say(AE[(e.code || '').replace('auth/', '')] || '메일을 보내지 못했습니다.')); } }, '비밀번호 찾기')));
  };
  draw();
  document.body.append(h('div', { id: 'gate' }, h('div', { class: 'card' }, h('header', {}, pic(big.logo(), 'pic'), '로그인'), box)));
}
