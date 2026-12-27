// Original icon set. Line icons use a 20x20 grid; "b" marks the blue accent strokes.
const P = {
  back: 'M17 10H3.5M9 4.5 3.5 10 9 15.5', fwd: 'M3 10h13.5M11 4.5l5.500 5.500-5.500 5.500', up: 'M10 17V3.500M4.500 9 10 3.500 15.500 9',
  refresh: 'M16.500 10a6.500 6.500 0 1 1-2-4.700M16.500 2.800v3.400h-3.400', search: 'M8.500 14a5.500 5.500 0 1 0 0-11 5.500 5.500 0 0 0 0 11ZM12.600 12.600 17 17',
  right: 'M8 5l5 5-5 5', down: 'M5 8l5 5 5-5', x: 'M5 5l10 10M15 5 5 15', plus: 'M10 4v12M4 10h12', min: 'M4.500 10h11', max: 'M5 5h10v10H5z',
  restore: 'M4.500 7h8.500v8.500H4.500zM7 7V4.500h8.500V13H13', menu: 'M3 5.500h14M3 10h14M3 14.500h14', check: 'M4 10.500l4 4 8-9', dot: 'M10 8a2 2 0 1 0 0 4 2 2 0 0 0 0-4Z',
  home: 'M4 9.500 10 4l6 5.500V16h-4v-4H8v4H4z', filter: 'M3 4.500h14l-5.500 6.500v5.500l-3-1.700V11z', more: 'M5 10h.01M10 10h.01M15 10h.01',
  clock: 'M10 17.500a7.500 7.500 0 1 0 0-15 7.500 7.500 0 0 0 0 15ZM10 5.500V10h3.500', star: 'm10 2.800 2.200 4.600 5 .7-3.600 3.500.9 5-4.500-2.400-4.500 2.400.9-5L2.800 8.100l5-.7z',
  people: 'M7.500 9.500a3 3 0 1 0 0-6 3 3 0 0 0 0 6ZM2.500 16c0-2.800 2-4.500 5-4.500s5 1.700 5 4.500zM12.500 9.300a2.600 2.600 0 1 0 0-5M14 11.600c2.200.3 3.500 1.900 3.500 4.400h-2.500',
  pin: 'M12.500 3 17 7.500l-3.500 1.700-2.800 4.500-4.400-4.400 4.500-2.800zM8 12l-4.500 4.500', link: 'M8.500 11.500a3 3 0 0 0 4.200 0l3-3a3 3 0 0 0-4.200-4.200l-1 1M11.500 8.500a3 3 0 0 0-4.200 0l-3 3a3 3 0 0 0 4.200 4.200l1-1',
  info: 'M10 17.500a7.500 7.500 0 1 0 0-15 7.500 7.500 0 0 0 0 15ZM10 9v5M10 6.300v.01', list: 'M3 5h14M3 8.300h14M3 11.700h14M3 15h14', grid: 'M3.500 3.500h5.500V9H3.500zM11 3.500h5.500V9H11zM3.500 11h5.500v5.500H3.500zM11 11h5.500v5.500H11z',
  tiles: 'M3 4.500h4v4H3zM9.500 5.500H17M9.500 7.800H14M3 11.500h4v4H3zM9.500 12.500H17M9.500 14.800H14', screen: 'M3 4h14v9.500H3zM7 16.500h6M10 13.500v3', photo: 'M3 4.500h14v11H3zM3.500 14l4-4.500 3 3 2-1.800 4 3.300M13 7.500h.01', moon: 'M16.500 12A7 7 0 0 1 8 3.500a7 7 0 1 0 8.500 8.500Z', exit: 'M8 3.500H4v13h4M8.500 10H17M13.500 6.500 17 10l-3.500 3.500',
  undo: 'M4 8h8a4 4 0 0 1 0 8H7M7.500 4.500 4 8l3.500 3.500', open: 'M9 4H4v12h12v-5M11.500 3.500h5v5M16.500 3.500 9.500 10.500', pause: 'M7 5v10M13 5v10', play: 'M6.500 4.500v11l9-5.500z', wrench: 'M12 3a4.500 4.500 0 0 0-3.500 6.500L3 15l2 2 5.500-5.500A4.500 4.500 0 0 0 17 8l-3 1.500L10.500 6z'
};
const Q = {
  new: '<circle cx="10" cy="10" r="7.500"/><path class="b" d="M10 6.500v7M6.500 10h7"/>',
  cut: '<path d="M6 2.500l6.500 11M14 2.500l-6.500 11"/><circle class="b" cx="6" cy="15.200" r="2.300"/><circle class="b" cx="14" cy="15.200" r="2.300"/>',
  copy: '<rect class="b" x="7" y="2.500" width="9.500" height="12" rx="2"/><path d="M13 14.500V15a2 2 0 0 1-2 2H5.500a2 2 0 0 1-2-2V7.500a2 2 0 0 1 2-2H7"/>',
  paste: '<path d="M7 4H5a1.500 1.500 0 0 0-1.500 1.500V16A1.500 1.500 0 0 0 5 17.500h3M13 4h2A1.500 1.500 0 0 1 16.500 5.500V7M7 2.500h6V5H7z"/><rect class="b" x="9.500" y="8" width="7.500" height="9.500" rx="1.500"/>',
  rename: '<path d="M9 4H4.500A1.500 1.500 0 0 0 3 5.500v9A1.500 1.500 0 0 0 4.500 16H9M14 4h1.500A1.500 1.500 0 0 1 17 5.500v9a1.500 1.500 0 0 1-1.500 1.500H14M5.500 12.500 7.500 7l2 5.500M6.200 10.800h2.600"/><path class="b" d="M11.500 2.500v15M10 2.500h3M10 17.500h3"/>',
  share: '<path d="M10 4H5.500A1.500 1.500 0 0 0 4 5.500V15a1.500 1.500 0 0 0 1.500 1.500H15a1.500 1.500 0 0 0 1.500-1.500v-2"/><path class="b" d="M13 3l4.500 4L13 11V8.700c-2.500 0-4.200.8-5.500 2.600.2-3.500 2-5.800 5.500-6z"/>',
  del: '<path d="M3.500 5h13M7.500 5a2.500 2.500 0 0 1 5 0M5 5l.8 11a1.500 1.500 0 0 0 1.500 1.500h5.400a1.500 1.500 0 0 0 1.500-1.500L15 5M8.300 8.500v5.500M11.700 8.500v5.500"/>',
  sort: '<path d="M6 16.500v-13M2.800 6.700 6 3.500l3.200 3.200"/><path class="b" d="M14 3.500v13M10.800 13.300l3.200 3.200 3.200-3.200"/>',
  view: '<path d="M3 3.500h4v4H3zM3 12.500h4v4H3z"/><path class="b" d="M10 5.500h7M10 14.500h7"/>',
  pane: '<rect x="2.500" y="4" width="15" height="12" rx="2"/><path class="b" d="M12 4v12M14 7.500h1.700M14 10h1.700M14 12.500h1.700"/>',
  upload: '<path class="b" d="M10 13V3M6 7l4-4 4 4"/><path d="M3.500 12.500V15A1.500 1.500 0 0 0 5 16.500h10a1.500 1.500 0 0 0 1.500-1.500v-2.500"/>',
  download: '<path class="b" d="M10 3v10M6 9l4 4 4-4"/><path d="M3.500 12.500V15A1.500 1.500 0 0 0 5 16.500h10a1.500 1.500 0 0 0 1.500-1.500v-2.500"/>'
};
export const ic = (n, c = '') => `<svg class="i ${c}" viewBox="0 0 20 20">${Q[n] || `<path d="${P[n]}"/>`}</svg>`;

let uid = 0;
const art = (body, defs = '') => { const k = 'g' + ++uid; return `<svg class="art" viewBox="0 0 48 48"><defs>${defs.replaceAll('#K', k)}</defs>${body.replaceAll('#K', k)}</svg>`; };
const lin = (a, b, x = 0) => `<linearGradient id="#K${x || ''}" x1="0" y1="0" x2=".3" y2="1"><stop stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient>`;
const F = {
  folder: ['#e8a317', '#ffe08a', '#fcc332', ''],
  desktop: ['#0f5c9e', '#37c2ea', '#1579cf', '<path d="M9 22h3v3H9zM9 28h3v3H9z" fill="#fff" opacity=".9"/><path d="M36 36h6" stroke="#fff" stroke-width="1.600"/>'],
  downloads: ['#0b7a55', '#3fd39a', '#139e6e', '<path d="M24 20v11m-5-5 5 5 5-5M18 35h12" fill="none" stroke="#fff" stroke-width="2.400" stroke-linecap="round" stroke-linejoin="round"/>'],
  documents: ['#53677d', '#a9bccf', '#6f88a3', '<path d="M15 22h10M15 27h18M15 32h18" stroke="#fff" stroke-width="2.200" stroke-linecap="round"/><path d="M29 20h5v4h-5z" fill="#fff"/>'],
  pictures: ['#0e5fae', '#4bb8f5', '#1c78d2', '<path d="M8 38 21 24.500c1-1 2.300-1 3.300 0L38 38z" fill="#fff"/><circle cx="34" cy="21.500" r="2.300" fill="#fff"/>'],
  music: ['#b4531d', '#f7a45c', '#b85f9d', '<path d="M22 32V20l9-2v11" fill="none" stroke="#fff" stroke-width="2.200"/><circle cx="19.500" cy="32" r="3" fill="#fff"/><circle cx="28.500" cy="29.500" r="3" fill="#fff"/>'],
  videos: ['#5d3a9e', '#a97be0', '#7446b8', '<path d="M20 20v12l11-6z" fill="#fff"/><path d="M8 20h3v3H8zM8 26h3v3H8zM8 32h3v3H8zM37 20h3v3h-3zM37 26h3v3h-3zM37 32h3v3h-3z" fill="#3c2272"/>']
};
export const folderIcon = (k = 'folder') => {
  const [bk, a, b, g] = F[k] || F.folder;
  return art(`<path d="M4 11.500A2.500 2.500 0 0 1 6.500 9h10.200c.8 0 1.500.3 2.100.9l2.700 2.600h20A2.500 2.500 0 0 1 44 15v10H4z" fill="${bk}"/><path d="M4 18.500a2 2 0 0 1 2-2h12.500c.7 0 1.300-.2 1.800-.7l1.700-1.600c.5-.5 1.100-.7 1.800-.7H42a2 2 0 0 1 2 2V37a2.500 2.500 0 0 1-2.500 2.500h-35A2.500 2.500 0 0 1 4 37z" fill="url(##K)"/>${g}`, lin(a, b));
};
export const EXT = {
  image: 'png jpg jpeg gif webp bmp svg ico avif heic', video: 'mp4 webm mov mkv avi m4v', audio: 'mp3 wav ogg m4a flac aac', pdf: 'pdf',
  text: 'txt md log csv json js mjs ts css html htm xml yml yaml ini py java c cpp h cs kt sh bat srt svgz', zip: 'zip 7z rar tar gz', doc: 'doc docx hwp hwpx odt rtf', xls: 'xls xlsx ods', ppt: 'ppt pptx odp', app: 'exe msi apk', font: 'ttf otf woff woff2', model: 'glb gltf obj stl fbx blend'
};
const COL = { image: '#1c86d8', video: '#7b4cc2', audio: '#d9622b', pdf: '#d13438', text: '#5b7189', zip: '#1f74e0', doc: '#2b5fc0', xls: '#1a7f45', ppt: '#c8481f', app: '#4b5563', font: '#0f7b83', model: '#a45a12' };
export const extOf = n => { const d = n.lastIndexOf('.'); return d > 0 ? n.slice(d + 1).toLowerCase() : ''; };
export const kindOf = i => {
  const x = extOf(i.name || ''); for (const k in EXT) if (EXT[k].split(' ').includes(x)) return k;
  const m = (i.mime || '').split('/')[0]; return ['image', 'video', 'audio', 'text'].includes(m) ? m : 'file';
};
const G = {
  image: '<path d="m13 31 7-8 5 5 3-3 7 6z" fill="#C"/><circle cx="30" cy="18.500" r="2" fill="#C"/>', video: '<path d="M20 17v12l10-6z" fill="#C"/>',
  audio: '<path d="M21 28v-9l8-2v9" fill="none" stroke="#C" stroke-width="2"/><circle cx="19" cy="28" r="2.500" fill="#C"/><circle cx="27" cy="26" r="2.500" fill="#C"/>',
  text: '<path d="M16 17h12M16 21.500h16M16 26h16M16 30.500h10" stroke="#C" stroke-width="1.700"/>', zip: '<path d="M24 5v3m0 3v3m0 3v3" stroke="#C" stroke-width="3"/><rect x="20.500" y="22" width="7" height="9" rx="1.500" fill="#C"/>'
};
export function fileIcon(i) {
  const k = kindOf(i), c = COL[k] || '#8a8f98', x = extOf(i.name || '').slice(0, 4).toUpperCase().replace(/[^A-Z0-9]/g, '');
  return art(`<path d="M10 5.500A1.500 1.500 0 0 1 11.500 4H29l9 9v29.500a1.500 1.500 0 0 1-1.500 1.500h-25a1.500 1.500 0 0 1-1.500-1.500z" fill="#fdfdfd" stroke="#a9adb4" stroke-width="1.200"/><path d="M29 4v7.500a1.500 1.500 0 0 0 1.500 1.500H38z" fill="#e3e5e9" stroke="#a9adb4" stroke-width="1.200" stroke-linejoin="round"/>${(G[k] || '').replaceAll('#C', c)}${x ? `<rect x="6" y="33" width="${Math.max(18, x.length * 6.500 + 7)}" height="11" rx="2" fill="${c}"/><text x="${6 + Math.max(18, x.length * 6.500 + 7) / 2}" y="41.500" font-size="8.500" font-weight="700" fill="#fff" text-anchor="middle" font-family="Segoe UI,Arial,sans-serif">${x}</text>` : ''}`);
}
export const big = {
  home: () => art('<path d="M10 22v18.500a1.500 1.500 0 0 0 1.500 1.500H20V31h8v11h8.500a1.500 1.500 0 0 0 1.500-1.500V22L24 9z" fill="url(##K)"/><path d="M5 24.500 24 7l19 17.500" fill="none" stroke="#e0662b" stroke-width="4.500" stroke-linecap="round" stroke-linejoin="round"/>', lin('#f4f1ee', '#b9b4b0')),
  gallery: () => art('<rect x="10" y="6" width="34" height="30" rx="4" fill="#0f5fae"/><rect x="4" y="11" width="35" height="31" rx="4" fill="url(##K)"/><path d="m7 38 11-12c1-1 2-1 3 0l11 12z" fill="#fff"/><circle cx="30" cy="20" r="3" fill="#fff"/>', lin('#54c0fa', '#1b78d3')),
  cloud: () => art('<path d="M14 39a10 10 0 0 1-1.500-19.900A13 13 0 0 1 37 21.500 9 9 0 0 1 36 39z" fill="url(##K)"/>', lin('#4db7ff', '#1757c9')),
  pc: () => art('<rect x="4" y="7" width="40" height="28" rx="2.500" fill="#4a5563"/><rect x="6.500" y="9.500" width="35" height="23" rx="1" fill="url(##K)"/><path d="M20 35h8v5h-8z" fill="#7d8896"/><path d="M14 40h20v2.500H14z" fill="#5d6875"/>', lin('#4fd0f0', '#1573c9')),
  drive: () => art('<path d="M9 22h30l5 9H4z" fill="#d5d9de"/><path d="M4 31h40v8a1.500 1.500 0 0 1-1.500 1.500h-37A1.500 1.500 0 0 1 4 39z" fill="#59626d"/><circle cx="38" cy="35.800" r="1.700" fill="#4ade80"/><path d="M8 35.800h14" stroke="#8b95a1" stroke-width="1.500"/>'),
  net: () => art('<rect x="14" y="16" width="30" height="21" rx="2" fill="#4a5563"/><rect x="16.500" y="18.500" width="25" height="16" fill="url(##K)"/><path d="M25 37h8v3.500h4V43H21v-2.500h4z" fill="#6b7683"/><circle cx="14" cy="14" r="10" fill="#2f9be8"/><path d="M4 14h20M14 4c-6 6-6 14 0 20M14 4c6 6 6 14 0 20" fill="none" stroke="#d8f0ff" stroke-width="1.500"/>', lin('#59d3f2', '#1573c9')),
  trash: full => art(`${full ? '<path d="m14 15 5-8 7 4 6-5 4 9z" fill="#fff" stroke="#9fb4c6" stroke-width="1.200"/>' : ''}<path d="M10 13h28l-3 29a2 2 0 0 1-2 1.800H15a2 2 0 0 1-2-1.800z" fill="url(##K)" stroke="#7f9db5" stroke-width="1.200"/><path d="M19 24h10l-3-3m3 3-3 3M29 33H19l3 3m-3-3 3-3" fill="none" stroke="#1b78d3" stroke-width="2"/>`, lin('#eef6fc', '#b7d1e4')),
  logo: () => art('<path d="M4 11.500A2.500 2.500 0 0 1 6.500 9h10.200c.8 0 1.500.3 2.100.9l2.700 2.600h20A2.500 2.500 0 0 1 44 15v10H4z" fill="#e39a12"/><circle cx="24" cy="20" r="8.500" fill="#fff6d6"/><circle cx="21" cy="18" r="1.300" fill="#333"/><circle cx="27" cy="18" r="1.300" fill="#333"/><path d="M20 21.500q4-2.500 8 0-4 4-8 0z" fill="#f07c1f"/><path d="M4 25.500h40V37a2.500 2.500 0 0 1-2.500 2.500h-35A2.500 2.500 0 0 1 4 37z" fill="url(##K)"/>', lin('#ffe08a', '#fcc332'))
};
