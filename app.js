// The explorer window: tabs, address bar, command bar, tree, listings, drag and drop, uploads.
import * as S from './store.js';
import { ic, folderIcon, fileIcon, big, kindOf, extOf } from './icons.js';
import { $, h, icon, pic, itemPic, size, day, when, typeName, touch, small, toast, menu, menuAt, menuOpen, closeMenus, dialog, topDialog, ask, alertBox, jobBox, why, download, viewer, shareBox, sharePage, gate } from './ui.js';

const K = S.KNOWN, KID = Object.keys(K);
const col = new Intl.Collator('ko', { numeric: true });
const load = (k, d) => { try { return JSON.parse(localStorage.getItem('jd.' + k)) ?? d; } catch { return d; } };
const keep = (k, v) => { try { localStorage.setItem('jd.' + k, JSON.stringify(v)); } catch {} };
const pref = load('pref', {}); pref.view ||= {}; pref.sort ||= {}; pref.open ||= { pc: 1 }; pref.cols ||= [290, 160, 130, 90];
const savePref = () => keep('pref', pref);
const theme = () => document.documentElement.classList.toggle('dark', pref.dark ?? matchMedia('(prefers-color-scheme:dark)').matches);
theme(); matchMedia('(prefers-color-scheme:dark)').addEventListener('change', theme);

const newTab = loc => ({ hist: [loc], at: 0, sel: new Set(), q: '', anchor: null });
let tabs = [newTab('home')], act = 0, ready = false, clip = null, undo = [], shown = [], editing = false, pill = 'recent', filt = 'all', shut = {}, picking = false, side = false;
const tab = () => tabs[act], loc = () => tab().hist[tab().at];
const SPECIAL = { home: '홈', gallery: '갤러리', pc: '내 PC', root: '로컬 디스크 (C:)', net: '네트워크', trash: '휴지통' };
const who = () => S.user.displayName || (S.user.email || '').split('@')[0] || '사용자';
const nameOf = l => l === 'cloud' ? who() + ' - 개인' : SPECIAL[l] || S.items.get(l)?.name || '폴더';
const iconOf = l => ({ home: big.home, gallery: big.gallery, cloud: big.cloud, pc: big.pc, root: big.drive, net: big.net, trash: () => big.trash(trashed().length) }[l] || (() => folderIcon(l)))();
const isDir = l => l === 'root' || l === 'cloud' || S.items.get(l)?.type === 'folder';
const dirOf = l => l === 'cloud' ? 'root' : l;
const here = () => isDir(loc()) ? dirOf(loc()) : loc() === 'pc' ? 'root' : loc() === 'gallery' ? 'pictures' : 'downloads';
const trashed = () => [...S.items.values()].filter(i => i.trashed);
const files = () => [...S.items.values()].filter(i => i.type === 'file' && S.alive(i));
const pathOf = i => ['C:', ...S.chain(i.id).slice(0, -1).map(x => x.name)].join('\\');
const sel = () => [...tab().sel].filter(i => S.items.has(i));
const push = (label, back) => { if (back.length) { undo.push({ label, back }); if (undo.length > 40) undo.shift(); } };
const viewOf = l => pref.view[l] || (l === 'pictures' || l === 'videos' ? 'l' : 'd');
const sortOf = l => pref.sort[l] || (l === 'downloads' ? { k: 'modified', d: -1 } : { k: 'name', d: 1 });

/* ---------- navigation ---------- */
function go(l) {
  const t = tab(); if (loc() !== l) { t.hist.splice(t.at + 1); t.hist.push(l); t.at++; }
  t.sel.clear(); t.q = ''; side = false; render(); $('#main').scrollTop = 0;
}
const step = d => { const t = tab(); if (!t.hist[t.at + d]) return false; t.at += d; t.sel.clear(); t.q = ''; render(); return true; };
const upLoc = () => { const l = loc(), i = S.items.get(l); return i ? (i.parent === 'root' ? 'root' : i.parent) : l === 'root' ? 'pc' : l === 'cloud' ? 'home' : null; };
function openItem(id) {
  const i = S.items.get(id); if (!i) return;
  if (loc() === 'trash') return props([id]);
  if (i.type === 'folder') return go(id);
  if (Date.now() - (i.accessed || 0) > 6e4) S.patch([[id, { accessed: Date.now() }]]);
  viewer(i, shown.filter(k => S.items.get(k)?.type === 'file'));
}

/* ---------- commands ---------- */
const locked = ids => ids.some(i => K[i]);
const cmd = {
  folder() { const id = S.folder(S.freeName('새 폴더', here(), 'folder'), here()); after(id); },
  async text() { const n = S.freeName('새 텍스트 문서.txt', here()); try { after(await S.upload(new File([''], n, { type: 'text/plain' }), here(), n, { done: 0 })); } catch (e) { alertBox('만들지 못했습니다', why(e)); } },
  files: () => $('#pickf').click(), dir: () => $('#pickd').click(),
  cut(ids = sel()) { if (!ids.length || locked(ids)) return; clip = { ids, cut: true }; render(); },
  copy(ids = sel()) { if (!ids.length) return; clip = { ids }; render(); toast(`${ids.length}개 항목을 복사했습니다. 붙여넣을 폴더로 이동하세요.`); },
  paste(to = here()) { if (!clip) return; if (clip.cut) { move(clip.ids, to); clip = null; } else pick(S.copyTo(clip.ids, to)); render(); },
  rename(id = sel()[0]) { if (id && !K[id]) rename(id); },
  share: (id = sel()[0]) => shareBox(id),
  del(ids = sel()) {
    ids = ids.filter(i => !K[i]); if (!ids.length) return;
    if (loc() === 'trash') return purge(ids);
    const sh = ids.flatMap(i => [i, ...S.under(i).map(k => k.id)]); S.unshare(sh);
    push('삭제', S.patch(ids.map(i => [i, { trashed: Date.now(), pin: null }]))); tab().sel.clear(); render(); toast(`${ids.length}개 항목을 휴지통으로 옮겼습니다.`);
  },
  restore(ids = sel()) {
    S.patch(ids.map(i => { const it = S.items.get(i), p = it.parent !== 'root' && !(S.items.get(it.parent) && S.alive(S.items.get(it.parent))) ? 'root' : it.parent; return [i, { trashed: null, parent: p, name: S.freeName(it.name, p, it.type, i) }]; }));
    tab().sel.clear(); render(); toast(`${ids.length}개 항목을 복원했습니다.`);
  },
  empty: () => purge(trashed().map(i => i.id)),
  down: (ids = sel()) => download(ids),
  all() { shown.forEach(i => tab().sel.add(i)); render(); }, none() { tab().sel.clear(); render(); },
  flip() { const s = tab().sel; shown.forEach(i => s.has(i) ? s.delete(i) : s.add(i)); render(); },
  undo() { const u = undo.pop(); if (u) { S.patch(u.back); render(); toast(`${u.label}을(를) 취소했습니다.`); } },
  pane() { pref.pane = !pref.pane; savePref(); render(); }, props: (ids = sel()) => props(ids),
  flag(k, ids, v) { S.patch(ids.map(i => [i, { [k]: v || null }])); render(); }
};
async function purge(ids) {
  if (!ids.length) return;
  if (!await ask('삭제', '완전히 삭제할까요?', ids.length === 1 ? `"${S.items.get(ids[0]).name}"을(를) 완전히 삭제합니다. 되돌릴 수 없습니다.` : `항목 ${ids.length}개를 완전히 삭제합니다. 되돌릴 수 없습니다.`, [['예', true, true], ['아니요', false]])) return;
  tab().sel.clear(); undo = [];
  S.purge(ids).then(() => toast('완전히 삭제했습니다.'), e => alertBox('삭제하지 못했습니다', why(e)));
}
function move(ids, to) {
  const bad = ids.filter(i => S.items.get(i)?.type === 'folder' && S.inside(to, i)); if (bad.length) { alertBox('이동할 수 없습니다', '대상 폴더가 이동하려는 폴더 안에 있습니다.'); return; }
  ids = ids.filter(i => S.items.get(i) && !K[i] && S.items.get(i).parent !== to); if (!ids.length) return;
  push('이동', S.patch(ids.map(i => { const it = S.items.get(i); return [i, { parent: to, name: S.freeName(it.name, to, it.type) }]; })));
  tab().sel.clear(); render(); toast(`${ids.length}개 항목을 ${nameOf(to)}(으)로 이동했습니다.`);
}
const pick = ids => { tab().sel = new Set(ids); };
function after(id) { if (!isDir(loc())) go(here()); pick([id]); render(); rename(id); }
function rename(id) {
  render();
  const row = $(`#main .it[data-id="${id}"]`), el = row?.querySelector('[data-nm]'), i = S.items.get(id); if (!el) return;
  const f = h('input', { class: 'rn', value: i.name, maxlength: 200, 'aria-label': '새 이름' }); let done = false;
  const end = ok => {
    if (done) return; done = true; editing = false; const v = f.value.trim().replace(/[. ]+$/, '');
    if (ok && v && v !== i.name) { if (/[\\/:*?"<>|]/.test(v)) toast('이름에는 \\ / : * ? " < > | 를 쓸 수 없습니다.'); else push('이름 바꾸기', S.patch([[id, { name: S.freeName(v, i.parent, i.type, id), modified: i.modified }]])); }
    render(); $('#main').focus({ preventScroll: true });
  };
  editing = true; row.draggable = false; el.replaceWith(f); row.scrollIntoView({ block: 'nearest' }); f.focus();
  const d = i.type === 'file' ? i.name.lastIndexOf('.') : -1; f.setSelectionRange(0, d > 0 ? d : i.name.length);
  f.onblur = () => end(true); f.onkeydown = e => { e.stopPropagation(); if (e.key === 'Enter' && !e.isComposing) end(true); if (e.key === 'Escape') end(false); };
}
function props(ids) {
  const l = ids.map(i => S.items.get(i)).filter(Boolean); if (!l.length) return; const i = l[0], one = l.length === 1;
  const all = l.flatMap(x => x.type === 'folder' ? S.under(x.id) : [x]), fs = all.filter(x => x.type === 'file'), ds = all.length - fs.length;
  dialog({
    title: (one ? i.name : `${l.length}개 항목`) + ' 속성', pi: one ? (i.type === 'folder' ? folderIcon(i.id) : fileIcon(i)) : folderIcon(),
    body: () => h('div', { class: 'ct' }, h('div', { style: 'display:flex;gap:16px;align-items:center;margin-bottom:16px' }, h('div', { style: 'width:44px;height:44px;flex:none;display:grid;place-items:center' }, i.thumb && one ? h('img', { src: i.thumb, alt: '', style: 'max-width:44px;max-height:44px' }) : pic(i.type === 'folder' ? folderIcon(i.id) : fileIcon(i), '')), h('b', { style: 'font-size:14px;overflow-wrap:anywhere' }, one ? i.name : `${l.length}개 항목`)),
      rows([['종류', one ? typeName(i) : '여러 종류'], ['위치', one ? pathOf(i) : ''], ['크기', size(fs.reduce((a, x) => a + (x.size || 0), 0))], (!one || i.type === 'folder') && ['내용', `파일 ${fs.length}, 폴더 ${ds}`], one && ['만든 날짜', when(i.created)], one && ['수정한 날짜', when(i.modified)], one && i.accessed && ['액세스한 날짜', when(i.accessed)], one && i.share && ['공유', '링크로 공유 중']])),
    foot: c => h('button', { class: 'b1 pri', onclick: () => c() }, '확인')
  });
}
const rows = l => h('dl', {}, l.filter(x => x && x[1]).map(([a, b]) => [h('dt', {}, a), h('dd', {}, b)]));

/* ---------- uploads ---------- */
async function uploadAll(list, to) {
  if (!list.length) return;
  const huge = list.filter(e => e.file.size > S.MAX_FILE); list = list.filter(e => e.file.size <= S.MAX_FILE);
  if (huge.length) await alertBox('너무 큰 파일이 있습니다', [`파일 하나는 ${size(S.MAX_FILE)}까지 올릴 수 있습니다. 아래 파일은 건너뜁니다.`, huge.slice(0, 5).map(e => `${e.file.name} (${size(e.file.size)})`).join(', ') + (huge.length > 5 ? ` 외 ${huge.length - 5}개` : '')]);
  if (!list.length) return;
  const total = list.reduce((a, e) => a + e.file.size, 0), left = S.QUOTA - S.used();
  if (total > left) return alertBox('공간이 부족합니다', `남은 공간은 ${size(Math.max(0, left))}인데 올리려는 파일은 ${size(total)}입니다. 휴지통을 비우거나 파일을 정리해 주세요.`);
  const dirs = new Map([['', to]]);
  for (const e of list) {
    let p = '', at = to;
    for (const s of (e.dir || '').split('/').filter(Boolean)) { p += '/' + s; if (!dirs.has(p)) dirs.set(p, S.kids(at).find(k => k.type === 'folder' && k.name.toLowerCase() === s.toLowerCase())?.id || S.folder(S.freeName(s, at, 'folder'), at)); at = dirs.get(p); }
    e.to = at; e.over = S.kids(at).find(k => k.type === 'file' && k.name.toLowerCase() === e.file.name.toLowerCase())?.id;
  }
  const dup = list.filter(e => e.over);
  if (dup.length) {
    const v = await new Promise(r => dialog({
      title: '파일 바꾸기 또는 건너뛰기', done: r, body: c => h('div', { class: 'ct' }, h('p', {}, dup.length === 1 ? `대상에 이름이 "${dup[0].file.name}"인 파일이 이미 있습니다.` : `대상에 이름이 같은 파일이 ${dup.length}개 있습니다.`),
        [['over', 'check', '대상 폴더의 파일 바꾸기'], ['skip', 'undo', '이 파일 건너뛰기'], ['both', 'copy', '두 파일 모두 유지']].map(([v, i, t]) => h('button', { class: 'opt', onclick: () => c(v) }, icon(i), t)))
    }));
    if (!v) return; if (v === 'skip') list = list.filter(e => !e.over); if (v === 'both') list.forEach(e => { e.over = null; }); if (!list.length) return;
  }
  const job = { done: 0, total: list.reduce((a, e) => a + e.file.size, 0), pausable: true, paused: false }, end = jobBox(job), bad = [], made = []; let i = 0, n = 0, err;
  const label = () => { job.label = `${list.length}개 항목을 ${nameOf(to)}(으)로 업로드 중 (남은 항목 ${list.length - n}개)`; }; label(); busy++;
  await Promise.all([0, 1].map(async () => {
    while (i < list.length && !job.cancel) {
      const e = list[i++];
      try { const id = await S.upload(e.file, e.to, e.file.name, job, e.over); if (e.to === to) made.push(id); } catch (x) { if (!job.cancel) { bad.push(e.file.name); err = x; if (/exhausted|permission/.test(x.code || '')) i = list.length; } }
      n++; label();
    }
  }));
  busy--; end();
  if (here() === to) { pick(made); render(); }
  if (job.cancel) toast('업로드를 취소했습니다.'); else if (bad.length) alertBox(`${bad.length}개 파일을 올리지 못했습니다`, [bad.slice(0, 6).join(', '), why(err)]); else toast(`${list.length}개 파일을 ${nameOf(to)}에 올렸습니다.`);
}
let busy = 0;
addEventListener('beforeunload', e => { if (busy) e.preventDefault(); });
const readAll = async (en, dir, out) => {
  if (en.isFile) out.push({ file: await new Promise((r, x) => en.file(r, x)), dir });
  else { const rd = en.createReader(); for (;;) { const l = await new Promise((r, x) => rd.readEntries(r, x)); if (!l.length) break; for (const k of l) await readAll(k, dir + '/' + en.name, out); } }
};
async function dropped(dt, to) {
  const en = [...dt.items].filter(i => i.kind === 'file').map(i => [i.webkitGetAsEntry?.(), i.getAsFile()]), out = [];
  for (const [e, f] of en) try { if (e) await readAll(e, '', out); else if (f) out.push({ file: f, dir: '' }); } catch {}
  uploadAll(out, to);
}

/* ---------- menus ---------- */
const VIEWS = [['xl', '아주 큰 아이콘'], ['l', '큰 아이콘'], ['m', '보통 아이콘'], ['s', '작은 아이콘'], ['list', '목록'], ['d', '자세히'], ['t', '타일']];
const SORTS = [['name', '이름'], ['modified', '수정한 날짜'], ['type', '유형'], ['size', '크기']];
const setView = v => { pref.view[loc()] = v; savePref(); render(); };
const setSort = (k, d) => { pref.sort[loc()] = { k, d }; savePref(); render(); };
const viewMenu = () => VIEWS.map(([v, t]) => ({ t, on: viewOf(loc()) === v && 'dot', f: () => setView(v) }));
const sortMenu = () => { const s = sortOf(loc()); return [...SORTS.map(([k, t]) => ({ t, on: s.k === k && 'dot', f: () => setSort(k, k === s.k ? s.d : 1) })), '-', { t: '오름차순', on: s.d > 0 && 'dot', f: () => setSort(s.k, 1) }, { t: '내림차순', on: s.d < 0 && 'dot', f: () => setSort(s.k, -1) }]; };
const newMenu = () => [{ t: '폴더', p: folderIcon(), f: cmd.folder }, { t: '텍스트 문서', p: fileIcon({ name: 'a.txt' }), f: cmd.text }];
const upMenu = () => [{ t: '파일 업로드', i: 'upload', f: cmd.files }, !touch() && { t: '폴더 업로드', i: 'open', f: cmd.dir }];
const tabMenu = l => ({ t: '새 탭에서 열기', i: 'open', f: () => { tabs.push(newTab(l)); act = tabs.length - 1; render(); } });
function itemMenu() {
  const s = sel(), one = s.length === 1, i = S.items.get(s[0]), lk = locked(s), dir = i.type === 'folder';
  if (loc() === 'trash') return [{ t: '복원', i: 'undo', f: cmd.restore }, { t: '완전히 삭제', i: 'del', k: 'Delete', f: cmd.del }, '-', { t: '속성', i: 'wrench', f: cmd.props }];
  return [{ row: [{ i: 'cut', t: '잘라내기', off: lk, f: cmd.cut }, { i: 'copy', t: '복사', f: cmd.copy }, { i: 'rename', t: '이름', off: !one || lk, f: cmd.rename }, { i: 'share', t: '공유', off: !one || dir, f: cmd.share }, { i: 'del', t: '삭제', off: lk, f: cmd.del }] },
    one && { t: '열기', i: dir ? 'open' : 'play', k: 'Enter', f: () => openItem(s[0]) }, one && dir && tabMenu(s[0]),
    { t: one && !dir ? '다운로드' : 'ZIP으로 다운로드', i: 'download', f: cmd.down }, one && dir && clip && { t: '이 폴더에 붙여넣기', i: 'paste', f: () => cmd.paste(s[0]) },
    one && !dir && !(isDir(loc()) && !tab().q) && { t: '파일 위치 열기', i: 'open', f: () => { go(i.parent); pick([i.id]); render(); } }, '-',
    one && dir && !K[s[0]] && { t: i.pin ? '즐겨찾기에서 제거' : '즐겨찾기에 고정', i: 'pin', f: () => cmd.flag('pin', s, !i.pin) }, !dir && { t: i.fav ? '즐겨찾기에서 제거' : '즐겨찾기에 추가', i: 'star', f: () => cmd.flag('fav', s, !i.fav) }, '-', { t: '속성', i: 'wrench', f: cmd.props }];
}
const blankMenu = () => loc() === 'trash' ? [{ t: '휴지통 비우기', i: 'del', off: !trashed().length, f: cmd.empty }, { t: '보기', i: 'view', sub: viewMenu() }] : [
  { t: '파일 업로드', i: 'upload', f: cmd.files }, !touch() && { t: '폴더 업로드', i: 'open', f: cmd.dir }, '-', isDir(loc()) && { t: '보기', i: 'view', sub: viewMenu() }, isDir(loc()) && { t: '정렬 기준', i: 'sort', sub: sortMenu() }, { t: '새로 고침', i: 'refresh', k: 'F5', f: render }, '-',
  { t: '붙여넣기', i: 'paste', k: 'Ctrl+V', off: !clip, f: () => cmd.paste() }, undo.length > 0 && { t: undo.at(-1).label + ' 취소', i: 'undo', k: 'Ctrl+Z', f: cmd.undo }, '-', { t: '새 폴더', i: 'new', f: cmd.folder }, { t: '새 텍스트 문서', i: 'new', f: cmd.text }];
const moreMenu = () => [{ t: '모두 선택', k: 'Ctrl+A', i: 'check', f: cmd.all }, { t: '선택 안 함', i: 'x', f: cmd.none }, { t: '선택 영역 반전', i: 'restore', f: cmd.flip }, '-', { t: '실행 취소', k: 'Ctrl+Z', i: 'undo', off: !undo.length, f: cmd.undo }, { t: '속성', i: 'wrench', off: !sel().length, f: cmd.props }, small() && { t: '세부 정보', i: 'pane', f: cmd.pane }];
const meMenu = () => [{ node: h('div', { class: 'who' }, h('b', {}, who()), h('span', {}, S.user.email || ''), usage()) }, '-', { t: '어두운 테마', i: 'moon', on: document.documentElement.classList.contains('dark'), f: () => { pref.dark = !document.documentElement.classList.contains('dark'); savePref(); theme(); } }, { t: '로그아웃', i: 'exit', on: false, f: async () => { if (busy && !await ask('로그아웃', '업로드 중입니다', '로그아웃하면 진행 중인 업로드가 중단됩니다.', [['로그아웃', true, true], ['취소', false]])) return; busy = 0; S.logout(); } }];
const usage = () => { const u = S.used(), p = Math.min(100, u / S.QUOTA * 100); return h('div', {}, h('div', { class: 'bar' + (p > 90 ? ' full' : '') }, h('i', { style: `width:${p}%` })), h('span', {}, `${size(S.QUOTA)} 중 ${size(Math.max(0, S.QUOTA - u))} 사용 가능`)); };

/* ---------- drawing ---------- */
let queued = false;
const later = () => { if (!queued) { queued = true; requestAnimationFrame(() => { queued = false; render(); }); } };
function render() {
  if (!ready || editing) return;
  for (const t of tabs) while (t.at > 0 && !SPECIAL[t.hist[t.at]] && t.hist[t.at] !== 'cloud' && !(S.items.get(t.hist[t.at]) && S.alive(S.items.get(t.hist[t.at])))) { t.hist.splice(t.at, 1); t.at--; }
  for (const i of [...tab().sel]) if (!S.items.has(i)) tab().sel.delete(i);
  if (!S.user.photoURL) $('#me').textContent = who()[0].toUpperCase();
  drawTabs(); drawNav(); drawMain(); drawCmd(); drawSide(); drawPane(); drawStat();
}
// Selection changes only touch classes, so a double click never loses its target.
function reselect() { const s = tab().sel; document.querySelectorAll('#main .it').forEach(e => e.classList.toggle('s', s.has(e.dataset.id))); drawCmd(); drawPane(); drawStat(); }
function drawTabs() {
  $('#tabs').replaceChildren(...tabs.map((t, n) => {
    const l = t.hist[t.at];
    return h('div', { class: 'tab' + (n === act ? ' on' : ''), role: 'tab', 'aria-selected': n === act ? 'true' : 'false', title: nameOf(l), 'data-drop': isDir(l) && dirOf(l), onpointerdown: e => { if (e.button === 1) closeTab(n); else if (!e.target.closest('.cl') && act !== n) { act = n; render(); } } },
      pic(iconOf(l)), h('span', { class: 'ell' }, t.q ? `${nameOf(l)}의 검색 결과` : nameOf(l)), h('button', { class: 'cl', 'aria-label': '탭 닫기', onclick: () => closeTab(n) }, icon('x')));
  }));
  document.title = nameOf(loc()) + ' - 장야즈 드라이브';
}
function closeTab(n) { if (tabs.length === 1) { tabs = [newTab('home')]; act = 0; win('gone'); } else { tabs.splice(n, 1); if (act >= n && act > 0) act--; } render(); }
const crumbs = () => { const l = loc(); return l === 'root' ? ['pc', 'root'] : SPECIAL[l] || l === 'cloud' ? [l] : ['pc', 'root', ...S.chain(l).map(i => i.id)]; };
const subs = l => l === 'pc' ? ['root'] : l === 'root' || l === 'cloud' ? S.kids('root').filter(i => i.type === 'folder').sort(byName).map(i => i.id) : SPECIAL[l] ? [] : S.kids(l).filter(i => i.type === 'folder').sort(byName).map(i => i.id);
const byName = (a, b) => col.compare(a.name, b.name);
const locMenu = ls => ls.map(l => ({ t: nameOf(l), p: iconOf(l), f: () => go(l) }));
function drawNav() {
  const t = tab(); $('[data-n=back]').disabled = !t.at; $('[data-n=fwd]').disabled = !t.hist[t.at + 1]; $('[data-n=up]').disabled = !upLoc();
  const a = $('#addr'), c = crumbs(); a.classList.remove('edit');
  let vis = small() ? c.slice(-1) : c; const cut = innerWidth < 1100 && vis.length > 4 ? vis.length - 3 : 0; vis = vis.slice(cut);
  a.replaceChildren(h('button', { class: 'cr', 'aria-label': '위치', onclick: e => menuAt(e.currentTarget, locMenu(['home', 'pc', 'root', ...KID])) }, icon({ home: 'home', trash: 'del', gallery: 'photo' }[c[0]] || 'screen')),
    ...vis.flatMap((l, n) => [h('button', { class: 'ch', 'aria-label': '하위 폴더', onclick: e => { const p = n || cut ? c[c.indexOf(l) - 1] : null, s = p ? subs(p) : ['home', 'gallery', 'cloud', 'pc', 'net', 'trash']; menuAt(e.currentTarget, locMenu(s)); } }, icon('right')), h('button', { class: 'cr', 'data-drop': isDir(l) && dirOf(l), onclick: () => go(l) }, h('span', { class: 'ell' }, nameOf(l)))]),
    subs(loc()).length && !small() ? h('button', { class: 'ch', 'aria-label': '하위 폴더', onclick: e => menuAt(e.currentTarget, locMenu(subs(loc()))) }, icon('right')) : '');
  const f = $('#find input'); f.placeholder = nameOf(loc()) + ' 검색'; f.setAttribute('aria-label', f.placeholder); if (document.activeElement !== f) f.value = t.q; $('#find button').innerHTML = ic(t.q ? 'x' : 'search');
}
const pathText = () => loc() === 'root' ? 'C:\\' : SPECIAL[loc()] || loc() === 'cloud' ? nameOf(loc()) : ['C:', ...S.chain(loc()).map(i => i.name)].join('\\');
function editAddr() {
  const a = $('#addr'), f = h('input', { value: pathText(), 'aria-label': '주소' }); a.classList.add('edit'); a.replaceChildren(f); f.focus(); f.select(); f.onblur = drawNav;
  f.onkeydown = e => {
    e.stopPropagation(); if (e.key === 'Escape') drawNav(); if (e.key !== 'Enter' || e.isComposing) return;
    const v = f.value.trim().replace(/[\\/]+$/, ''), sp = Object.keys(SPECIAL).find(k => SPECIAL[k] === v); if (sp) return go(sp);
    const p = v.split(/[\\/]/).filter(Boolean); if (/^c:$/i.test(p[0] || '')) p.shift(); let at = 'root';
    for (const s of p) { const k = S.kids(at).find(i => i.name.toLowerCase() === s.toLowerCase()); if (!k) { f.onblur = null; drawNav(); return alertBox('찾을 수 없습니다', `"${v}"을(를) 찾을 수 없습니다. 철자를 확인하고 다시 시도해 주세요.`); } at = k.id; if (k.type === 'file') return openItem(k.id); }
    go(at);
  };
}
function drawCmd() {
  const s = sel(), n = s.length, lk = locked(s), tr = loc() === 'trash', file1 = n === 1 && S.items.get(s[0]).type === 'file', dir = isDir(loc());
  const b = (i, t, f, off) => h('button', { class: 'cb sq', title: t, 'aria-label': t, disabled: off, onclick: f }, icon(i)), d = (i, t, m, off) => h('button', { class: 'cb', disabled: off, onclick: e => menuAt(e.currentTarget, m()) }, icon(i), h('span', {}, t), icon('down')), v = () => h('span', { class: 'vs' });
  const tail = [dir || tr ? d('sort', '정렬', sortMenu, !dir) : '', dir || tr ? d('view', '보기', viewMenu) : '', loc() === 'home' ? d('filter', '필터', filterMenu) : '', dir || tr || loc() === 'home' ? v() : '', b('more', '자세히 보기', e => menuAt(e.currentTarget, moreMenu())), h('span', { class: 'sp' }), h('button', { class: 'cb' + (pref.pane ? ' on' : ''), onclick: cmd.pane }, icon('pane'), h('span', {}, '세부 정보'))];
  const x = $('#cmd').scrollLeft;
  $('#cmd').replaceChildren(...(tr ? [h('button', { class: 'cb', disabled: !trashed().length, onclick: cmd.empty }, icon('del'), h('span', {}, '휴지통 비우기')), h('button', { class: 'cb', disabled: !trashed().length, onclick: () => cmd.restore(n ? s : trashed().map(i => i.id)) }, icon('undo'), h('span', {}, n ? '선택한 항목 복원' : '모든 항목 복원')), v()]
    : [d('new', '새로 만들기', newMenu), d('upload', '업로드', upMenu), v(), b('cut', '잘라내기 (Ctrl+X)', () => cmd.cut(), !n || lk), b('copy', '복사 (Ctrl+C)', () => cmd.copy(), !n), b('paste', '붙여넣기 (Ctrl+V)', () => cmd.paste(), !clip), b('rename', '이름 바꾸기 (F2)', () => cmd.rename(), n !== 1 || lk), b('share', '공유', () => cmd.share(), !file1), b('download', '다운로드', () => cmd.down(), !n), b('del', '삭제 (Delete)', () => cmd.del(), !n || lk), v()]), ...tail);
  $('#cmd').scrollLeft = x;
}
const FK = [['all', '모두'], ['image', '사진'], ['video', '동영상'], ['audio', '음악'], ['doc', '문서']];
const filterMenu = () => FK.map(([k, t]) => ({ t, on: filt === k && 'dot', f: () => { filt = k; render(); } }));
const fits = i => { const k = kindOf(i); return filt === 'all' || (filt === 'doc' ? ['doc', 'xls', 'ppt', 'pdf', 'text'].includes(k) : k === filt); };
function drawSide() {
  const el = $('#side'), top = el.scrollTop; el.classList.toggle('in', side); $('#veil').hidden = !side; el.style.width = (pref.side || 178) + 'px';
  const si = (l, o = {}) => h('button', { class: 'si' + (loc() === l && !o.quiet ? ' on' : ''), 'data-loc': l, 'data-drop': (isDir(l) && dirOf(l)) || (l === 'trash' && 'trash'), style: o.lv ? `padding-left:${o.lv * 8}px` : null, onclick: e => { if (e.target.closest('[data-tw]')) { pref.open[l] = !pref.open[l]; savePref(); drawSide(); } else go(l); } },
    h('span', { class: 'tw', 'data-tw': o.tree && subs(l).length ? '' : null, html: o.tree && subs(l).length ? ic(pref.open[l] ? 'down' : 'right') : '' }), pic(iconOf(l)), h('span', { class: 'ell' }, nameOf(l)), o.pin && icon('pin'));
  const tree = (l, lv) => [si(l, { tree: true, lv, quiet: K[l] }), pref.open[l] ? subs(l).map(k => tree(k, lv + 1)) : []];
  el.replaceChildren(...[si('home'), si('gallery'), tree('cloud', 0), h('hr'), KID.map(k => si(k, { pin: true })), pins().map(i => si(i.id)), h('hr'), tree('pc', 0), si('net'), si('trash')].flat(9)); el.scrollTop = top;
}
const pins = () => [...S.items.values()].filter(i => i.pin && S.alive(i)).sort((a, b) => a.pin - b.pin || byName(a, b));
function sorted(l, list) {
  const s = sortOf(l), v = { name: byName, modified: (a, b) => (a.modified || 0) - (b.modified || 0), type: (a, b) => col.compare(typeName(a), typeName(b)), size: (a, b) => (a.size || 0) - (b.size || 0) }[s.k];
  return list.sort((a, b) => (a.type === 'folder' ? 0 : 1) - (b.type === 'folder' ? 0 : 1) || v(a, b) * s.d || byName(a, b));
}
const cell = (i, cls, ...c) => { const e = h('div', { class: 'it ' + cls + (tab().sel.has(i.id) ? ' s' : '') + (clip?.cut && clip.ids.includes(i.id) ? ' cutd' : ''), 'data-id': i.id, 'data-drop': i.type === 'folder' && !i.trashed && i.id }, c); e.draggable = !touch() && !i.trashed; return e; };
const nm = (i, c = 'ell') => h('span', { class: c, 'data-nm': '', title: i.name }, i.name);
function listing(list, l) {
  shown = list.map(i => i.id); const v = viewOf(l), q = tab().q;
  if (v === 'd') {
    const g = `grid-template-columns:${pref.cols.map(c => c + 'px').join(' ')}`, s = sortOf(l), tr = l === 'trash';
    const head = h('div', { class: 'dhead', style: g }, SORTS.map(([k, t], n) => h('button', { onclick: e => { if (e.target.tagName !== 'I') setSort(k, s.k === k ? -s.d : k === 'name' || k === 'type' ? 1 : -1); } }, s.k === k && h('span', { html: `<svg class="i ar" viewBox="0 0 20 20" style="${s.d > 0 ? 'transform:rotate(180deg)' : ''}"><path d="M4 7l6 6 6-6"/></svg>` }), k === 'modified' && tr ? '삭제한 날짜' : k === 'type' && q ? '폴더 경로' : t, h('i', { onpointerdown: e => grab(e, pref.cols[n], w => { pref.cols[n] = Math.max(60, w); document.querySelectorAll('.dhead,.drow').forEach(x => { x.style.gridTemplateColumns = pref.cols.map((c, m) => (m === 0 && x.className.includes('drow') ? c - 10 : c) + 'px').join(' '); }); }) }))));
    const g2 = `grid-template-columns:${pref.cols.map((c, n) => (n ? c : c - 10) + 'px').join(' ')}`;
    return [head, ...list.map(i => { const r = cell(i, 'drow', h('div', { class: 'nm' }, itemPic(i), nm(i)), h('span', { class: 'ell m' }, when(tr ? i.trashed : i.modified)), h('span', { class: 'ell' }, q ? pathOf(i) : typeName(i)), h('span', { class: 'ell sz' }, i.type === 'file' ? size(i.size) : '')); r.style.cssText = g2; return r; })];
  }
  if (v === 't') return [h('div', { class: 'tls' }, list.map(i => cell(i, '', itemPic(i), h('div', { class: 'tt' }, h('div', { class: 'ell' }, nm(i)), h('small', { class: 'ell' }, typeName(i)), i.type === 'file' && h('small', {}, size(i.size))))))];
  if (v === 'list' || v === 's') return [h('div', { class: v === 's' ? 'tls sm' : 'lst' }, list.map(i => { const c = cell(i, '', itemPic(i), nm(i)); if (v === 's') c.style.height = '26px'; c.querySelector('.pic').style.cssText = 'width:17px;height:17px'; if (v === 's') c.style.gap = '6px'; return c; }))];
  const w = { xl: 190, l: 100, m: 60 }[v];
  return [h('div', { class: 'icons', style: `grid-template-columns:repeat(auto-fill,minmax(${w + (small() ? 6 : 24)}px,1fr))` }, list.map(i => { const p = itemPic(i); p.style.cssText = `width:${w}px;height:${w * .86}px;max-width:100%`; return cell(i, '', p, nm(i, 'nm')); }))];
}
const sec = (k, ...c) => h('div', { class: 'sec' + (shut[k] ? ' shut' : '') }, h('button', { class: 'tg', 'aria-label': '접기/펼치기', onclick: () => { shut[k] = !shut[k]; render(); } }, icon('down')), c);
const tile = (l, sub, known) => { const e = h('div', { class: 'it', 'data-id': l, 'data-drop': isDir(l) && dirOf(l) }, pic(iconOf(l)), h('div', { class: 'tt' }, h('div', { class: 'ell' }, nameOf(l)), h('small', { class: 'ell' }, sub), known && h('small', {}, icon('pin')))); if (tab().sel.has(l)) e.classList.add('s'); shown.push(l); return e; };
const empty = (t, up) => h('div', { class: 'empty' }, t, up && h('div', {}, h('button', { class: 'cb', onclick: cmd.files }, icon('upload'), '파일 업로드'), !touch() && h('button', { class: 'cb', onclick: cmd.dir }, icon('open'), '폴더 업로드')));
function drawMain() {
  const m = $('#main'), l = loc(), t = tab(), top = m.scrollTop, lx = m.scrollLeft; shown = []; let out;
  if (t.q) {
    const q = t.q.toLowerCase(), base = isDir(l) ? S.under(dirOf(l)) : l === 'trash' ? trashed() : [...S.items.values()], r = sorted(l, base.filter(i => i.name.toLowerCase().includes(q) && (l === 'trash' || S.alive(i))));
    out = r.length ? listing(r, l) : [empty('검색 조건과 일치하는 항목이 없습니다.')];
  } else if (l === 'home') {
    const fv = [sec('a', '즐겨찾기'), !shut.a && h('div', { class: 'tls' }, KID.map(k => tile(k, '온라인에 저장됨', true)), pins().map(i => tile(i.id, i.parent === 'root' ? '로컬 디스크 (C:)' : nameOf(i.parent))))];
    const fl = files().filter(fits), r = { recent: () => fl.filter(i => i.accessed).sort((a, b) => b.accessed - a.accessed).slice(0, 60), fav: () => fl.filter(i => i.fav).sort(byName), shared: () => fl.filter(i => i.share).sort((a, b) => b.shared - a.shared) }[pill]();
    const pl = (k, i, n) => h('button', { class: 'pill' + (pill === k ? ' on' : ''), onclick: () => { pill = k; t.sel.clear(); render(); } }, icon(i), n);
    out = [h('div', { class: 'home' }, fv, sec('b', pl('recent', 'clock', '최근 항목'), pl('fav', 'star', '즐겨찾기'), pl('shared', 'people', '공유됨')),
      !shut.b && (r.length ? h('div', { class: 'rec' }, h('div', { class: 'rh' }, h('span', {}, '이름'), h('span', {}, pill === 'shared' ? '공유한 날짜' : '액세스한 날짜'), h('span', {}, '활동')), r.map(i => { shown.push(i.id); return cell(i, 'rr', h('div', { class: 'nm' }, itemPic(i), h('div', {}, h('b', { class: 'ell', 'data-nm': '' }, i.name), h('span', { class: 'ell', style: 'display:block' }, S.chain(i.id).slice(0, -1).map(x => x.name).join('\\') || '로컬 디스크 (C:)'))), h('span', {}, when(pill === 'shared' ? i.shared : i.accessed)), h('span', {}, i.share ? '링크로 공유 중' : '')); }))
        : empty({ recent: '아직 파일이 없습니다. 이 창으로 파일을 끌어다 놓으면 다운로드 폴더에 올라갑니다.', fav: '즐겨찾기에 추가한 파일이 여기에 표시됩니다.', shared: '링크로 공유한 파일이 여기에 표시됩니다.' }[pill], pill === 'recent')))];
  } else if (l === 'gallery') {
    const g = new Map(); files().filter(i => ['image', 'video'].includes(kindOf(i))).sort((a, b) => b.modified - a.modified).forEach(i => { const k = day(i.modified); g.has(k) || g.set(k, []); g.get(k).push(i); });
    out = g.size ? [h('div', { class: 'gal' }, [...g].map(([d, a]) => [h('h4', {}, d), h('div', { class: 'g' }, a.map(i => { shown.push(i.id); return cell(i, '', itemPic(i), kindOf(i) === 'video' && h('span', { class: 'vd' }, icon('play'))); }))]))] : [empty('사진이나 동영상을 올리면 날짜별로 모아서 보여 줍니다.', true)];
  } else if (l === 'pc') {
    out = [h('div', { class: 'home' }, sec('p', '폴더'), !shut.p && h('div', { class: 'tls' }, KID.map(k => tile(k, '', false))), sec('d', '장치 및 드라이브'), !shut.d && h('div', { class: 'drv it', 'data-id': 'root', 'data-drop': 'root' }, pic(big.drive()), h('div', { class: 'sp' }, '로컬 디스크 (C:)', usage())))]; shown.push('root');
  } else {
    const list = sorted(l, l === 'net' ? files().filter(i => i.share) : l === 'trash' ? trashed().filter(i => !S.items.get(i.parent)?.trashed) : S.kids(dirOf(l)));
    if (l === 'trash' && sortOf(l).k === 'modified') list.sort((a, b) => (a.trashed - b.trashed) * sortOf(l).d);
    out = list.length ? listing(list, l) : [empty({ net: '링크로 공유한 파일이 여기에 모입니다.', trash: '휴지통이 비어 있습니다.' }[l] || '이 폴더는 비어 있습니다.', isDir(l))];
  }
  m.replaceChildren(...out.flat(9).filter(Boolean)); m.scrollTop = top; m.scrollLeft = lx;
}
function drawPane() {
  const p = $('#pane'), s = sel(); p.hidden = !pref.pane; if (!pref.pane) return;
  const i = S.items.get(s.length === 1 ? s[0] : isDir(loc()) ? loc() : null);
  if (s.length > 1) { const z = s.reduce((a, k) => a + (S.items.get(k).size || 0), 0); return p.replaceChildren(h('div', { class: 'pv' }, pic(fileIcon({ name: '' }), '')), h('h3', {}, `${s.length}개 항목 선택함`), rows([['크기', size(z)]])); }
  if (!i) return p.replaceChildren(h('div', { class: 'pv' }, pic(iconOf(loc()), '')), h('h3', {}, nameOf(loc())), h('p', { style: 'color:var(--tx2)' }, '파일을 하나 선택하면 자세한 정보가 표시됩니다.'));
  p.replaceChildren(...[h('div', { class: 'pv' }, i.thumb ? h('img', { src: i.thumb, alt: '' }) : pic(i.type === 'folder' ? folderIcon(i.id) : fileIcon(i), '')), h('h3', {}, i.name),
    i.type === 'file' && !i.trashed && h('div', { class: 'pb' }, h('button', { class: 'b1', onclick: () => shareBox(i.id) }, i.share ? '링크 관리' : '공유'), h('button', { class: 'b1', onclick: () => download([i.id]) }, '다운로드')),
    rows([['종류', typeName(i)], i.type === 'file' ? ['크기', size(i.size)] : ['항목', S.kids(i.id).length + '개'], ['파일 위치', pathOf(i)], ['만든 날짜', when(i.created)], ['수정한 날짜', when(i.modified)], i.share && ['공유', '링크로 공유 중']])].filter(Boolean));
}
function drawStat() {
  const s = sel(), z = s.reduce((a, i) => a + (S.items.get(i).size || 0), 0), v = viewOf(loc()), ok = isDir(loc()) || loc() === 'trash' || loc() === 'net';
  $('#stat').replaceChildren(h('span', {}, `${shown.length}개 항목`), s.length ? h('span', {}, `${s.length}개 항목 선택함${z ? '  ' + size(z) : ''}`) : '', h('span', { class: 'sp' }), ...(ok ? [h('button', { class: 'vt' + (v === 'd' ? ' on' : ''), title: '자세히', 'aria-label': '자세히', style: 'margin-right:-12px', onclick: () => setView('d') }, icon('list')), h('button', { class: 'vt' + (v === 'l' ? ' on' : ''), title: '큰 아이콘', 'aria-label': '큰 아이콘', onclick: () => setView('l') }, icon('grid'))] : []));
}
function grab(e, from, f) {
  e.preventDefault(); e.stopPropagation(); const x = e.clientX, mv = q => f(from + q.clientX - x), end = () => { removeEventListener('pointermove', mv); removeEventListener('pointerup', end); savePref(); };
  addEventListener('pointermove', mv); addEventListener('pointerup', end);
}

/* ---------- window ---------- */
function win(mode) { const w = $('#win'); w.classList.toggle('gone', mode === 'gone'); if (mode === 'max') { w.classList.toggle('float'); const f = w.classList.contains('float'); w.style.cssText = f ? `inset:auto;left:${innerWidth * .08}px;top:${innerHeight * .07}px;width:${innerWidth * .8}px;height:${innerHeight * .8}px` : ''; $('[data-w=max]').innerHTML = ic(f ? 'max' : 'restore'); } }
function build() {
  document.body.prepend(h('div', { id: 'desk' }, h('button', { onclick: () => win() }, pic(big.logo(), ''), '파일 탐색기')), h('div', { id: 'win' },
    h('div', { id: 'title' }, h('div', { id: 'tabs', role: 'tablist' }), h('button', { id: 'newtab', 'aria-label': '새 탭', title: '새 탭', onclick: () => { tabs.push(newTab('home')); act = tabs.length - 1; render(); } }, icon('plus')), h('div', { class: 'drag' }),
      h('button', { id: 'me', 'aria-label': '계정', title: S.user.email, onclick: e => menuAt(e.currentTarget, meMenu()) }, S.user.photoURL ? h('img', { src: S.user.photoURL, alt: '', referrerpolicy: 'no-referrer' }) : who()[0].toUpperCase()),
      h('button', { class: 'wb', 'aria-label': '최소화', onclick: () => win('gone') }, icon('min')), h('button', { class: 'wb', 'data-w': 'max', 'aria-label': '창 크기 바꾸기', onclick: () => win('max'), html: ic('restore') }), h('button', { class: 'wb close', 'aria-label': '닫기', onclick: () => { tabs = [newTab('home')]; act = 0; render(); win('gone'); } }, icon('x'))),
    h('div', { id: 'nav' }, h('button', { class: 'nb', id: 'burger', 'aria-label': '폴더 목록', onclick: () => { side = !side; drawSide(); } }, icon('menu')),
      [['back', '뒤로', () => step(-1)], ['fwd', '앞으로', () => step(1)], ['up', '위로', () => go(upLoc())], ['refresh', '새로 고침', () => { render(); toast('최신 상태입니다.'); }]].map(([n, t, f]) => h('button', { class: 'nb', 'data-n': n, title: t, 'aria-label': t, onclick: f }, icon(n))),
      h('div', { id: 'addr', onclick: e => { if (e.target.id === 'addr') editAddr(); } }), h('div', { id: 'find' }, h('input', { type: 'text', autocomplete: 'off', enterkeyhint: 'search', oninput: e => { tab().q = e.target.value.trim(); tab().sel.clear(); drawTabs(); drawMain(); drawCmd(); drawStat(); $('#find button').innerHTML = ic(tab().q ? 'x' : 'search'); }, onkeydown: e => { e.stopPropagation(); if (e.key === 'Escape') { tab().q = ''; e.target.blur(); render(); } } }), h('button', { 'aria-label': '검색', style: 'display:grid', onclick: () => { if (tab().q) { tab().q = ''; render(); } $('#find input').focus(); } }))),
    h('div', { id: 'cmd', role: 'toolbar' }), h('div', { id: 'body' }, h('nav', { id: 'side', 'aria-label': '폴더 목록' }), h('div', { id: 'veil', hidden: true, onclick: () => { side = false; drawSide(); } }), h('div', { id: 'grip', onpointerdown: e => grab(e, pref.side || 178, w => { pref.side = Math.min(420, Math.max(110, w)); $('#side').style.width = pref.side + 'px'; }) }), h('div', { id: 'main', tabindex: '0', 'aria-label': '파일 목록' }), h('aside', { id: 'pane', hidden: true })), h('div', { id: 'stat' })),
    h('div', { id: 'jobs' }), h('input', { type: 'file', id: 'pickf', multiple: true, hidden: true }), h('input', { type: 'file', id: 'pickd', webkitdirectory: true, hidden: true }));
  $('#pickf').onchange = e => { const l = [...e.target.files].map(file => ({ file, dir: '' })); e.target.value = ''; uploadAll(l, here()); };
  $('#pickd').onchange = e => { const l = [...e.target.files].map(file => ({ file, dir: file.webkitRelativePath.split('/').slice(0, -1).join('/') })); e.target.value = ''; uploadAll(l, here()); };
  const tb = $('#title'); tb.addEventListener('dblclick', e => { if (e.target.closest('button,.tab')) return; win('max'); });
  tb.addEventListener('pointerdown', e => { const w = $('#win'); if (e.target.closest('button,.tab') || !w.classList.contains('float')) return; const x = w.offsetLeft - e.clientX, y = w.offsetTop - e.clientY, mv = q => { w.style.left = q.clientX + x + 'px'; w.style.top = Math.max(0, q.clientY + y) + 'px'; }, up = () => { removeEventListener('pointermove', mv); removeEventListener('pointerup', up); }; addEventListener('pointermove', mv); addEventListener('pointerup', up); });
  mouse(); keys();
}

/* ---------- pointer ---------- */
function mouse() {
  const m = $('#main'); let hold, held = false, last = 'mouse', px = 0, py = 0;
  const idAt = e => e.target.closest('.it')?.dataset.id;
  const choose = (id, e) => {
    const t = tab(), s = t.sel;
    if (e.shiftKey && t.anchor && shown.includes(t.anchor)) { const [a, b] = [shown.indexOf(t.anchor), shown.indexOf(id)].sort((x, y) => x - y); if (!e.ctrlKey) s.clear(); shown.slice(a, b + 1).forEach(i => s.add(i)); }
    else { if (e.ctrlKey || e.metaKey || picking) s.has(id) ? s.delete(id) : s.add(id); else { s.clear(); s.add(id); } t.anchor = id; }
    if (!s.size) picking = false; reselect();
  };
  const enter = id => id === 'root' ? go('root') : openItem(id);
  m.addEventListener('pointerdown', e => {
    last = e.pointerType; held = false; if (e.target.closest('.rn')) return;
    if (last !== 'mouse') { const id = idAt(e); px = e.clientX; py = e.clientY; clearTimeout(hold); if (id && id !== 'root') hold = setTimeout(() => { held = true; navigator.vibrate?.(15); if (!tab().sel.has(id)) { if (!picking) tab().sel.clear(); tab().sel.add(id); } picking = true; reselect(); menu(itemMenu(), px, py); }, 480); return; }
    if (e.button || idAt(e) || e.target.closest('button,input') || e.clientX > m.getBoundingClientRect().left + m.clientWidth) return;
    // Rubber-band selection from empty space.
    const r = m.getBoundingClientRect(), x0 = e.clientX - r.left + m.scrollLeft, y0 = e.clientY - r.top + m.scrollTop, base = e.ctrlKey ? new Set(tab().sel) : new Set(); let box;
    if (!e.ctrlKey && tab().sel.size) { tab().sel.clear(); reselect(); }
    const mv = q => {
      const x = Math.max(0, q.clientX - r.left + m.scrollLeft), y = Math.max(0, q.clientY - r.top + m.scrollTop); if (!box) { if (Math.hypot(x - x0, y - y0) < 5) return; box = h('div', { id: 'mq' }); m.append(box); }
      const L = Math.min(x, x0), Y = Math.min(y, y0), R = Math.max(x, x0), B = Math.max(y, y0); box.style.cssText = `left:${L}px;top:${Y}px;width:${R - L}px;height:${B - Y}px`;
      if (q.clientY > r.bottom - 20) m.scrollTop += 12; if (q.clientY < r.top + 20) m.scrollTop -= 12;
      const s = tab().sel = new Set(base); m.querySelectorAll('.it').forEach(el => { const b = el.getBoundingClientRect(), l = b.left - r.left + m.scrollLeft, t = b.top - r.top + m.scrollTop, on = l < R && l + b.width > L && t < B && t + b.height > Y; if (on && el.dataset.id !== 'root') s.add(el.dataset.id); el.classList.toggle('s', s.has(el.dataset.id)); });
    };
    const up = () => { removeEventListener('pointermove', mv); removeEventListener('pointerup', up); if (box) { box.remove(); reselect(); } }; addEventListener('pointermove', mv); addEventListener('pointerup', up);
  });
  m.addEventListener('pointermove', e => { if (Math.hypot(e.clientX - px, e.clientY - py) > 10) clearTimeout(hold); });
  ['pointerup', 'pointercancel'].forEach(n => m.addEventListener(n, () => clearTimeout(hold)));
  m.addEventListener('click', e => {
    if (held) { held = false; return; } const id = idAt(e); if (!id || e.target.closest('.rn')) { if (last !== 'mouse' && !e.target.closest('button') && tab().sel.size) { picking = false; tab().sel.clear(); reselect(); } return; }
    if (last !== 'mouse' && !picking) return enter(id); if (id !== 'root') choose(id, e); else { tab().sel.clear(); reselect(); }
  });
  m.addEventListener('dblclick', e => { const id = idAt(e); if (id && last === 'mouse' && !e.target.closest('.rn')) enter(id); });
  m.addEventListener('auxclick', e => { const id = idAt(e); if (e.button === 1 && isDir(id)) { tabs.push(newTab(id)); drawTabs(); } });
  m.addEventListener('contextmenu', e => {
    if (e.target.closest('.rn')) return; e.preventDefault(); if (last !== 'mouse') { if (!idAt(e) && !held) menu(blankMenu(), e.clientX, e.clientY); return; }
    const id = idAt(e); if (id && id !== 'root') { if (!tab().sel.has(id)) { tab().sel = new Set([id]); tab().anchor = id; reselect(); } menu(itemMenu(), e.clientX, e.clientY); } else { tab().sel.clear(); reselect(); menu(blankMenu(), e.clientX, e.clientY); }
  });
  $('#side').addEventListener('contextmenu', e => {
    e.preventDefault(); const l = e.target.closest('.si')?.dataset.loc; if (!l) return; const i = S.items.get(l);
    menu([{ t: '열기', i: 'open', f: () => go(l) }, tabMenu(l), l === 'trash' && { t: '휴지통 비우기', i: 'del', off: !trashed().length, f: cmd.empty }, isDir(l) && clip && { t: '붙여넣기', i: 'paste', f: () => cmd.paste(dirOf(l)) }, i && !K[l] && { t: i.pin ? '즐겨찾기에서 제거' : '즐겨찾기에 고정', i: 'pin', f: () => cmd.flag('pin', [l], !i.pin) }, i && '-', i && { t: '속성', i: 'wrench', f: () => props([l]) }], e.clientX, e.clientY);
  });
  // Drag and drop: items between folders, and files or folders from the computer.
  let drag = null, mark = null, hint = null, off;
  const clean = () => { mark?.classList.remove('drop'); mark = null; hint?.remove(); hint = null; };
  const target = e => { const el = e.target.closest?.('[data-drop]'); return el ? [el, el.dataset.drop] : [null, null]; };
  document.addEventListener('dragstart', e => { const id = e.target.closest?.('.it')?.dataset.id; if (!id || !S.items.has(id)) return; if (!tab().sel.has(id)) { tab().sel = new Set([id]); reselect(); } drag = sel(); e.dataTransfer.setData('text/plain', drag.map(i => S.items.get(i).name).join('\n')); e.dataTransfer.effectAllowed = 'copyMove'; });
  document.addEventListener('dragend', () => { drag = null; clean(); });
  document.addEventListener('dragover', e => {
    const os = !drag && [...e.dataTransfer.types].includes('Files'); if (!drag && !os) return; e.preventDefault(); let [el, to] = target(e);
    if (topDialog() || (drag && (!to || drag.includes(to))) || (os && to === 'trash')) { clean(); e.dataTransfer.dropEffect = 'none'; if (!os || topDialog()) return; el = null; to = null; }
    e.dataTransfer.dropEffect = os || e.ctrlKey ? 'copy' : 'move'; if (mark !== el) { mark?.classList.remove('drop'); mark = el; el?.classList.add('drop'); }
    const t = `${nameOf(to || here())}(으)로 ${os ? '업로드' : e.ctrlKey ? '복사' : '이동'}`; if (!hint) { hint = h('div', { id: 'hint' }, h('span')); $('#body').append(hint); } hint.style.borderColor = os && !to ? '' : 'transparent'; hint.style.background = os && !to ? '' : 'none'; hint.firstChild.textContent = t; clearTimeout(off); off = setTimeout(clean, 400);
  });
  document.addEventListener('drop', e => {
    if (!drag && ![...e.dataTransfer.types].includes('Files')) return; e.preventDefault(); if (topDialog()) return clean(); const [, to] = target(e); clean();
    if (drag) { const d = drag; drag = null; if (!to || d.includes(to)) return; if (to === 'trash') cmd.del(d); else if (e.ctrlKey) { S.copyTo(d, to); render(); } else move(d, to); } else dropped(e.dataTransfer, to && to !== 'trash' ? to : here());
  });
}

/* ---------- keyboard ---------- */
function keys() {
  let wantPaste = 0, typed = '', tt;
  const typing = e => /INPUT|TEXTAREA/.test(e.target.tagName) || topDialog();
  document.addEventListener('paste', e => { if (typing(e)) return; clearTimeout(wantPaste); const f = [...e.clipboardData.files]; if (f.length) uploadAll(f.map(x => ({ file: x.name === 'image.png' ? new File([x], `스크린샷 ${when(Date.now()).replace(/:/g, '')}.png`, { type: x.type }) : x, dir: '' })), here()); else cmd.paste(); });
  document.addEventListener('keydown', e => {
    if (typing(e) || $('#win').classList.contains('gone')) return; const c = e.ctrlKey || e.metaKey, k = e.key.toLowerCase(), s = sel();
    if (k === 'escape') { if (menuOpen()) return closeMenus(); clip = clip?.cut ? null : clip; picking = false; tab().sel.clear(); return render(); }
    const run = f => { e.preventDefault(); f(); };
    if (c && k === 'a') return run(cmd.all); if (c && k === 'c') return run(() => cmd.copy()); if (c && k === 'x') return run(() => cmd.cut()); if (c && k === 'z') return run(cmd.undo);
    if (c && k === 'v') { wantPaste = setTimeout(() => cmd.paste(), 120); return; } if (c && (k === 'f' || k === 'e')) return run(() => $('#find input').focus()); if (c && e.shiftKey && k === 'n') return run(cmd.folder);
    if (k === 'delete') return run(() => e.shiftKey ? purge(s.filter(i => !K[i])) : cmd.del()); if (k === 'f2') return run(() => cmd.rename()); if (k === 'f5') return run(render); if (e.altKey && k === 'd' || k === 'f4') return run(editAddr);
    if (e.altKey && k === 'arrowleft' || k === 'backspace') return run(() => step(-1)); if (e.altKey && k === 'arrowright') return run(() => step(1)); if (e.altKey && k === 'arrowup') return run(() => upLoc() && go(upLoc())); if (e.altKey && k === 'enter') return run(() => cmd.props());
    if (/BUTTON/.test(e.target.tagName) && (k === 'enter' || k === ' ')) return; if (k === 'enter' && s.length) return run(() => openItem(s[0]));
    const at = shown.indexOf(tab().cur ?? s.at(-1)), jump = n => { n = Math.max(0, Math.min(shown.length - 1, n)); const id = shown[n]; if (!id) return; const t = tab(); if (e.shiftKey && t.anchor) { const [a, b] = [shown.indexOf(t.anchor), n].sort((x, y) => x - y); t.sel = new Set(shown.slice(a, b + 1)); } else { t.sel = new Set([id]); t.anchor = id; } t.cur = id; reselect(); $(`#main .it[data-id="${id}"]`)?.scrollIntoView({ block: 'nearest' }); };
    const per = () => { const els = [...document.querySelectorAll('#main .it')], y = els[Math.max(0, at)]?.offsetTop; return els.filter(x => x.offsetTop === y).length || 1; };
    if (/^arrow|^home$|^end$/.test(k)) return run(() => jump(at < 0 ? 0 : k === 'home' ? 0 : k === 'end' ? shown.length - 1 : k === 'arrowdown' ? at + per() : k === 'arrowup' ? at - per() : k === 'arrowright' ? at + 1 : at - 1));
    if (!c && !e.altKey && e.key.length === 1 && e.key !== ' ') { typed += k; clearTimeout(tt); tt = setTimeout(() => { typed = ''; }, 800); const n = shown.findIndex(i => S.items.get(i)?.name.toLowerCase().startsWith(typed)); if (n >= 0) jump(n); }
  });
  // The phone's back button closes what is open, then walks back through folders.
  history.replaceState({ b: 0 }, ''); history.pushState({ b: 1 }, '');
  addEventListener('popstate', e => { if (e.state?.b !== 0) return; const d = topDialog(); if (d) d.close(); else if (menuOpen()) closeMenus(); else if (side) { side = false; drawSide(); } else if (picking) { picking = false; tab().sel.clear(); reselect(); } else if (!step(-1)) return history.back(); history.pushState({ b: 1 }, ''); });
  let w = innerWidth; addEventListener('resize', () => { if (w !== innerWidth) { w = innerWidth; later(); } });
}

/* ---------- start ---------- */
const shareId = new URLSearchParams(location.search).get('s');
if (shareId) sharePage(shareId);
else {
  let on = false;
  S.onFail(e => { console.error(e); toast(why(e)); });
  S.watchUser(u => {
    if (!u) { $('#boot')?.remove(); if (!on) gate(); return; }
    if (on) return; on = true; $('#gate')?.remove(); build();
    S.open(ok => { if (!ok) return; $('#boot')?.remove(); ready = true; later(); });
  });
}
