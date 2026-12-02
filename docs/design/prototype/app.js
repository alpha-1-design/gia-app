const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

const NOTES = [
  { id: 'n1', title: 'Studio setup — v2', tag: 'ideas', meta: 'Today, 18:24', pinned: true, color: '#a855f7', body: '<p>The new desk layout finally works. Monitors at eye level, audio interface within reach, and the cable tray hides everything.</p><h2>Next</h2><ul><li>Mount the second arm</li><li>Measure foam panels</li><li>Test the room with the measurement mic</li></ul><blockquote>Buy less, place better.</blockquote>' },
  { id: 'n2', title: 'Weekend groceries', tag: 'life', meta: 'Today, 09:12', pinned: true, color: '#22d3ee', body: '<p>Oat milk, coffee beans, olive oil, tomatoes, garlic, lemons, pasta, parmesan, basil.</p><ul><li>Refill the water filter</li><li>Pick up the dry cleaning</li></ul>' },
  { id: 'n3', title: 'Album sequencing', tag: 'music', meta: 'Yesterday', pinned: true, color: '#f59e0b', body: '<p>Open with the slow one, then the single at track three. Keep the long ambient piece for the end of side A.</p><p>Try: 01 Drift, 02 Static Bloom, 03 Neon Hours, 04 Undertow.</p>' },
  { id: 'n4', title: 'Reading list', tag: 'life', meta: 'Tue', pinned: false, color: '#34d399', body: '<p>Currently reading: The Creative Act, Project Hail Mary.</p><p>Next: The Design of Everyday Things, and a re-read of Snow Crash.</p>' },
  { id: 'n5', title: 'GIA Library — spec', tag: 'work', meta: 'Mon', pinned: false, color: '#818cf8', body: '<h2>Goal</h2><p>One local-first home for notes, music, movies and documents.</p><h2>Principles</h2><ul><li>Nothing leaves the device</li><li>Search reaches everything</li><li>Work stays calm, media stays immersive</li></ul>' },
  { id: 'n6', title: 'Bike service', tag: 'life', meta: 'Sun', pinned: false, color: '#fb7185', body: '<p>Chain at 0.75 wear. Book the shop for Friday, ask about the rear brake bleed.</p>' },
];

const FILES = [
  { id: 'f1', name: 'Midnight Drive.wav', kind: 'audio', ext: 'WAV', size: '42.8 MB', date: 'Today, 18:02', folder: 'Music' },
  { id: 'f2', name: 'Lofi Study Mix.mp3', kind: 'audio', ext: 'MP3', size: '96.4 MB', date: 'Yesterday', folder: 'Music' },
  { id: 'f3', name: 'Voice memo — intro.m4a', kind: 'audio', ext: 'M4A', size: '3.1 MB', date: 'Mon', folder: 'Music' },
  { id: 'f4', name: 'Dune Part Two.mkv', kind: 'video', ext: 'MKV', size: '8.9 GB', date: 'Today, 17:40', folder: 'Movies' },
  { id: 'f5', name: 'Paris Street 4K.mp4', kind: 'video', ext: 'MP4', size: '1.2 GB', date: 'Tue', folder: 'Movies' },
  { id: 'f6', name: 'Blade Runner 2049.mp4', kind: 'video', ext: 'MP4', size: '4.6 GB', date: 'Last week', folder: 'Movies' },
  { id: 'f7', name: 'Q4 planning.pdf', kind: 'doc', ext: 'PDF', size: '2.4 MB', date: 'Yesterday', folder: 'Documents' },
  { id: 'f8', name: 'Library spec.md', kind: 'doc', ext: 'MD', size: '18 KB', date: 'Mon', folder: 'Documents' },
  { id: 'f9', name: 'Recipe — ramen.txt', kind: 'doc', ext: 'TXT', size: '4 KB', date: 'Sun', folder: 'Documents' },
  { id: 'f10', name: 'Passport scan.pdf', kind: 'doc', ext: 'PDF', size: '1.1 MB', date: 'Oct 2', folder: 'Documents' },
  { id: 'f11', name: 'Budget 2026.xlsx', kind: 'doc', ext: 'XLSX', size: '88 KB', date: 'Oct 1', folder: 'Documents' },
  { id: 'f12', name: 'Studio desk.jpg', kind: 'image', ext: 'JPG', size: '5.2 MB', date: 'Today, 12:10', folder: 'Photos' },
  { id: 'f13', name: 'Album art.png', kind: 'image', ext: 'PNG', size: '12.8 MB', date: 'Last week', folder: 'Photos' },
  { id: 'f14', name: 'Screenshot — prototype.png', kind: 'image', ext: 'PNG', size: '2.2 MB', date: 'Mon', folder: 'Photos' },
];

const FOLDERS = [
  { name: 'Music', count: '1,284 files', filter: 'audio' },
  { name: 'Movies', count: '96 files', filter: 'video' },
  { name: 'Documents', count: '312 files', filter: 'doc' },
  { name: 'Photos', count: '4,806 files', filter: 'image' },
];

const ALBUMS = [
  { id: 'a1', title: 'After Hours', artist: 'The Weeknd', year: 2020, art: 'art-3', tracks: [['Alone Again', 244], ['Too Late', 179], ['Hardest to Love', 211], ['Scared to Live', 231], ['Blinding Lights', 200], ['Save Your Tears', 215]] },
  { id: 'a2', title: 'Discovery', artist: 'Daft Punk', year: 2001, art: 'art-2', tracks: [['One More Time', 320], ['Aerodynamic', 212], ['Digital Love', 301], ['Harder, Better, Faster, Stronger', 224], ['Crescendolls', 211], ['Nightvision', 105]] },
  { id: 'a3', title: 'Random Access Memories', artist: 'Daft Punk', year: 2013, art: 'art-11', tracks: [['Give Life Back to Music', 274], ['Instant Crush', 337], ['Lose Yourself to Dance', 353], ['Get Lucky', 369], ['Doin’ It Right', 251]] },
  { id: 'a4', title: 'Blonde', artist: 'Frank Ocean', year: 2016, art: 'art-8', tracks: [['Nikes', 314], ['Ivy', 249], ['Pink + White', 184], ['Self Control', 249]] },
  { id: 'a5', title: 'The Dark Side of the Moon', artist: 'Pink Floyd', year: 1973, art: 'art-5', tracks: [['Speak to Me', 90], ['Breathe', 163], ['Time', 413], ['Money', 382], ['Us and Them', 449]] },
  { id: 'a6', title: 'Currents', artist: 'Tame Impala', year: 2015, art: 'art-9', tracks: [['Let It Happen', 467], ['Nangs', 108], ['Eventually', 322], ['Yes I’m Changing', 270], ['New Person, Same Old Mistakes', 363]] },
];

const PLAYLISTS = [
  { title: 'Late night drive', sub: '24 tracks · 1h 42m', art: 'art-10' },
  { title: 'Focus / no lyrics', sub: '38 tracks · 2h 18m', art: 'art-4' },
  { title: 'Sunday morning', sub: '16 tracks · 58m', art: 'art-6' },
];

const MOVIES = [
  { id: 'm1', title: 'Dune: Part Two', year: 2024, genres: ['Sci-Fi', 'Adventure'], dur: 9960, progress: .58, art: 'art-6', desc: 'Paul Atreides unites with Chani and the Fremen while seeking revenge against the conspirators who destroyed his family.' },
  { id: 'm2', title: 'Blade Runner 2049', year: 2017, genres: ['Sci-Fi', 'Drama'], dur: 9840, progress: .2, art: 'art-7', desc: 'A young blade runner unearths a long-buried secret that has the potential to plunge what is left of society into chaos.' },
  { id: 'm3', title: 'Interstellar', year: 2014, genres: ['Sci-Fi', 'Drama'], dur: 10140, progress: 0, art: 'art-2', desc: 'With Earth becoming uninhabitable, a team of explorers travels through a wormhole in search of a new home for humanity.' },
  { id: 'm4', title: 'The Batman', year: 2022, genres: ['Crime', 'Mystery'], dur: 10560, progress: 0, art: 'art-10', desc: 'In his second year of fighting crime, Batman uncovers corruption in Gotham City while pursuing the Riddler.' },
  { id: 'm5', title: 'Spirited Away', year: 2001, genres: ['Animation', 'Fantasy'], dur: 7500, progress: .75, art: 'art-4', desc: 'A ten-year-old girl wanders into a world ruled by gods, witches and monsters, where humans are changed into beasts.' },
  { id: 'm6', title: 'Everything Everywhere All at Once', year: 2022, genres: ['Action', 'Comedy'], dur: 8340, progress: 0, art: 'art-8', desc: 'An exhausted Chinese-American laundromat owner finds herself swept up in an insane adventure across the multiverse.' },
];

const FOLDER_ICON = '#i-folder';
const KIND_ICON = { audio: '#i-music', video: '#i-film', doc: '#i-doc', image: '#i-image' };

const state = {
  section: 'home',
  noteId: 'n1',
  noteQuery: '',
  fileFilter: 'all',
  fileView: 'grid',
  fileId: 'f1',
  albumId: null,
  sheetMovie: null,
  queue: [],
  queueIndex: 0,
  current: null,
  playing: false,
  elapsed: 0,
};

const app = $('#app');
const view = $('#view');
const notesLayout = $('#notesLayout');

function esc(value) {
  return String(value).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

function fmt(sec) {
  const s = Math.max(0, Math.floor(sec));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const r = s % 60;
  return h ? `${h}:${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}` : `${m}:${String(r).padStart(2, '0')}`;
}

function snippet(html) {
  const div = document.createElement('div');
  div.innerHTML = html;
  return div.textContent.replace(/\s+/g, ' ').trim().slice(0, 130);
}

function icon(name) {
  return `<svg class="ic" aria-hidden="true"><use href="${name}"/></svg>`;
}

function noteById(id) {
  return NOTES.find((n) => n.id === id);
}

function fileById(id) {
  return FILES.find((f) => f.id === id);
}

function albumById(id) {
  return ALBUMS.find((a) => a.id === id);
}

function movieById(id) {
  return MOVIES.find((m) => m.id === id);
}

function renderHome() {
  const continueItems = [
    { kind: 'album', title: 'Discovery', sub: 'Daft Punk · 6 of 14', art: 'art-2', progress: 42, album: 'a2' },
    { kind: 'movie', title: 'Dune: Part Two', sub: '1h 09m left', art: 'art-6', progress: 58, movie: 'm1' },
    { kind: 'note', title: 'Studio setup — v2', sub: 'Edited 18:24', note: 'n1' },
    { kind: 'file', title: 'Q4 planning.pdf', sub: 'Documents · 2.4 MB', file: 'f7' },
  ];
  $('#continueRow').innerHTML = continueItems.map((item) => {
    const art = item.art
      ? `<div class="continue-art ${item.art}">${item.kind === 'movie' ? icon('#i-play') : icon('#i-music')}</div>`
      : `<div class="continue-art" style="background:var(--surface-2);color:var(--accent-ink)">${icon(item.kind === 'note' ? '#i-notes' : '#i-doc')}</div>`;
    const data = item.album ? `data-home-album="${item.album}"` : item.movie ? `data-home-movie="${item.movie}"` : item.note ? `data-home-note="${item.note}"` : `data-home-file="${item.file}"`;
    return `<button class="continue-card" ${data}>
      ${art}
      <div class="continue-meta">
        <strong>${esc(item.title)}</strong>
        <span>${esc(item.sub)}</span>
        ${item.progress != null ? `<div class="mini-bar"><i style="width:${item.progress}%"></i></div>` : ''}
      </div>
    </button>`;
  }).join('');

  $('#pinGrid').innerHTML = NOTES.filter((n) => n.pinned).slice(0, 3).map((n) => `
    <button class="note-card" style="--note-color:${n.color}" data-home-note="${n.id}">
      <strong>${esc(n.title)}</strong>
      <p>${esc(snippet(n.body))}</p>
      <footer><span class="tag">${esc(n.tag)}</span><span>${esc(n.meta)}</span></footer>
    </button>`).join('');

  $('#recentFiles').innerHTML = FILES.slice(0, 4).map((f) => `
    <button class="file-row" data-home-file="${f.id}">
      <span class="file-ico is-${f.kind}">${icon(KIND_ICON[f.kind])}</span>
      <span class="name"><strong>${esc(f.name)}</strong><span>${esc(f.folder)} · ${esc(f.date)}</span></span>
      <span class="size">${esc(f.size)}</span>
    </button>`).join('');
}

function renderNoteList() {
  const q = state.noteQuery.toLowerCase();
  const list = NOTES.filter((n) => !q || n.title.toLowerCase().includes(q) || snippet(n.body).toLowerCase().includes(q) || n.tag.includes(q));
  $('#noteCount').textContent = NOTES.length;
  $('#railNoteCount').textContent = NOTES.length;
  $('#noteList').innerHTML = list.length ? list.map((n) => `
    <button class="note-item ${n.id === state.noteId ? 'selected' : ''}" data-note="${n.id}">
      <strong>${esc(n.title || 'Untitled')}</strong>
      <p>${esc(snippet(n.body) || 'Empty note')}</p>
      <div class="meta"><span class="tag">${esc(n.tag)}</span><span>${esc(n.meta)}</span></div>
    </button>`).join('') : '<div class="empty">No notes match that search.</div>';
  $$('#noteList .note-item').forEach((btn) => btn.addEventListener('click', () => selectNote(btn.dataset.note, true)));
}

function wordCount(html) {
  const div = document.createElement('div');
  div.innerHTML = html;
  return ((div.textContent || '').trim().match(/\S+/g) || []).length;
}

function renderEditor() {
  const note = noteById(state.noteId) || NOTES[0];
  $('#noteTitle').value = note.title;
  $('#noteMeta').innerHTML = `<span>${esc(note.meta)}</span><span>Markdown</span><span>${note.body ? 'Saved locally' : 'Not saved yet'}</span>`;
  $('#noteBody').innerHTML = note.body;
  $('#noteTags').innerHTML = `${icon('#i-notes')} ${esc(note.tag)}`;
  $('#noteWords').textContent = `${wordCount(note.body)} words`;
  $('#pinNote').style.color = note.pinned ? 'var(--accent-ink)' : '';
  $('#pinNote').setAttribute('aria-pressed', String(note.pinned));
}

function selectNote(id, openEditor) {
  state.noteId = id;
  renderNoteList();
  renderEditor();
  if (openEditor && app.classList.contains('is-mobile')) notesLayout.classList.add('open');
  view.scrollTop = 0;
}

function saveNoteField(field, value) {
  const note = noteById(state.noteId);
  if (!note) return;
  note[field] = value;
  note.meta = 'Just now';
}

function renderFiles() {
  const list = FILES.filter((f) => state.fileFilter === 'all' || f.kind === state.fileFilter);
  const grid = $('#fileGrid');
  grid.className = state.fileView === 'grid' ? 'file-grid' : 'file-list';
  if (!list.length) {
    grid.innerHTML = '<div class="empty">Nothing here yet. Upload a file to get started.</div>';
  } else if (state.fileView === 'grid') {
    grid.innerHTML = list.map((f) => `
      <button class="file-card" data-file="${f.id}">
        <div class="file-thumb is-${f.kind}">${icon(KIND_ICON[f.kind])}</div>
        <strong>${esc(f.name)}</strong>
        <span>${esc(f.size)} · ${esc(f.ext)}</span>
      </button>`).join('');
  } else {
    grid.innerHTML = list.map((f) => `
      <button class="file-row" data-file="${f.id}">
        <span class="file-ico is-${f.kind}">${icon(KIND_ICON[f.kind])}</span>
        <span class="name"><strong>${esc(f.name)}</strong><span>${esc(f.folder)} · ${esc(f.date)}</span></span>
        <span class="size">${esc(f.size)}</span>
      </button>`).join('');
  }
  $$('#fileGrid [data-file]').forEach((btn) => btn.addEventListener('click', () => inspectFile(btn.dataset.file)));
}

function renderFolders() {
  $('#folderRow').innerHTML = FOLDERS.map((f) => `
    <button class="folder" data-folder="${f.filter}">
      <span class="file-ico">${icon(FOLDER_ICON)}</span>
      <span><strong>${esc(f.name)}</strong><span>${esc(f.count)}</span></span>
    </button>`).join('');
  $$('#folderRow .folder').forEach((btn) => btn.addEventListener('click', () => {
    setFileFilter(btn.dataset.folder);
    view.scrollTop = 0;
  }));
}

function renderInspector() {
  const f = fileById(state.fileId);
  const body = $('#inspectorBody');
  if (!f) {
    body.innerHTML = '<div class="empty">Select a file to see its details.</div>';
    return;
  }
  body.innerHTML = `
    <div class="big-thumb is-${f.kind}" style="background:var(--surface-2)">${icon(KIND_ICON[f.kind])}</div>
    <h3>${esc(f.name)}</h3>
    <p class="muted">${esc(f.folder)} · ${esc(f.ext)}</p>
    <dl class="kv">
      <dt>Size</dt><dd>${esc(f.size)}</dd>
      <dt>Modified</dt><dd>${esc(f.date)}</dd>
      <dt>Location</dt><dd>${esc(f.folder)}</dd>
      <dt>Storage</dt><dd>On this device</dd>
    </dl>
    <div class="inspector-actions">
      <button class="btn" data-file-open>Open</button>
      <button class="btn" data-file-share>Share</button>
    </div>`;
  body.querySelector('[data-file-open]')?.addEventListener('click', () => {
    if (f.kind === 'audio') {
      go('music');
      openAlbum('a2');
    } else if (f.kind === 'video') {
      go('movies');
      openMovie('m1');
    }
  });
  body.querySelector('[data-file-share]')?.addEventListener('click', () => {
    body.querySelector('[data-file-share]').textContent = 'Shared ✓';
  });
}

function inspectFile(id) {
  state.fileId = id;
  renderInspector();
  $('#inspector').classList.add('open');
}

function setFileFilter(filter) {
  state.fileFilter = filter;
  $$('#fileFilters .chip').forEach((c) => c.setAttribute('aria-pressed', String(c.dataset.filter === filter)));
  renderFiles();
}

function renderMusic() {
  $('#albumGrid').innerHTML = ALBUMS.map((a) => `
    <button class="album" data-album="${a.id}">
      <div class="album-art ${a.art}"><span>${esc(a.artist)}</span></div>
      <strong>${esc(a.title)}</strong>
      <small>${a.year} · ${a.tracks.length} tracks</small>
    </button>`).join('');
  $$('#albumGrid .album').forEach((btn) => btn.addEventListener('click', () => openAlbum(btn.dataset.album)));

  $('#playlistRow').innerHTML = PLAYLISTS.map((p, i) => `
    <button class="playlist" data-playlist="${i}">
      <div class="pl-art ${p.art}"></div>
      <span><strong>${esc(p.title)}</strong><span>${esc(p.sub)}</span></span>
    </button>`).join('');
  $$('#playlistRow .playlist').forEach((btn) => btn.addEventListener('click', () => {
    const album = ALBUMS[Number(btn.dataset.playlist) % ALBUMS.length];
    openAlbum(album.id);
  }));
}

function openAlbum(id) {
  const album = albumById(id);
  if (!album) return;
  state.albumId = id;
  $('#musicHome').hidden = true;
  const detail = $('#albumDetail');
  detail.classList.add('open');
  detail.innerHTML = `
    <button class="btn btn-ghost" id="albumBack" style="margin-bottom:18px">${icon('#i-arrow-left')} Music</button>
    <div class="album-head">
      <div class="big ${album.art}"></div>
      <div>
        <p class="eyebrow">Album · ${album.year}</p>
        <h1>${esc(album.title)}</h1>
        <p>${esc(album.artist)} · ${album.tracks.length} tracks · ${fmt(album.tracks.reduce((sum, t) => sum + t[1], 0))}</p>
        <button class="btn btn-accent" id="albumPlayAll">${icon('#i-play')}Play all</button>
      </div>
    </div>
    <div class="track-list">
      ${album.tracks.map((t, i) => `
        <button class="track ${state.current && state.current.albumId === album.id && state.current.index === i ? 'playing' : ''}" data-track="${i}">
          <span class="num">${String(i + 1).padStart(2, '0')}</span>
          <span>${esc(t[0])}</span>
          <span class="dur">${fmt(t[1])}</span>
        </button>`).join('')}
    </div>`;
  $('#albumBack').addEventListener('click', closeAlbum);
  $('#albumPlayAll').addEventListener('click', () => playTrack(album, 0));
  $$('#albumDetail .track').forEach((btn) => btn.addEventListener('click', () => playTrack(album, Number(btn.dataset.track))));
  view.scrollTop = 0;
}

function closeAlbum() {
  state.albumId = null;
  $('#albumDetail').classList.remove('open');
  $('#musicHome').hidden = false;
}

function renderMovies() {
  $('#movieGrid').innerHTML = MOVIES.map((m) => `
    <button class="poster" data-movie="${m.id}">
      <div class="poster-art ${m.art}"><span class="poster-title">${esc(m.title)}</span></div>
      <small>${m.year} · ${esc(m.genres[0])}</small>
      ${m.progress ? `<div class="progress"><i style="width:${m.progress * 100}%"></i></div>` : ''}
    </button>`).join('');
  $$('#movieGrid .poster').forEach((btn) => btn.addEventListener('click', () => openMovie(btn.dataset.movie)));
}

function openMovie(id) {
  const movie = movieById(id);
  if (!movie) return;
  state.sheetMovie = id;
  $('#sheetArt').className = `sheet-art ${movie.art}`;
  $('#sheetArt').textContent = movie.title;
  $('#sheetTitle').textContent = movie.title;
  $('#sheetMeta').textContent = `${movie.year} · ${fmt(movie.dur)} · ${movie.progress ? `${Math.round(movie.progress * 100)}% watched` : 'Not started'}`;
  $('#sheetGenres').innerHTML = movie.genres.map((g) => `<span class="genre">${esc(g)}</span>`).join('');
  $('#sheetDesc').textContent = movie.desc;
  $('#sheetPlay').innerHTML = `${icon('#i-play')}${movie.progress ? 'Resume' : 'Play movie'}`;
  $('#sheet').classList.add('open');
  $('#sheet').setAttribute('aria-hidden', 'false');
  $('#scrim').hidden = false;
}

function closeMovie() {
  $('#sheet').classList.remove('open');
  $('#sheet').setAttribute('aria-hidden', 'true');
  $('#scrim').hidden = true;
}

function renderDock() {
  const dock = $('#dock');
  const current = state.current;
  if (!current) {
    dock.hidden = true;
    return;
  }
  dock.hidden = false;
  $('#dockArt').className = `dock-art ${current.art}`;
  $('#dockTitle').textContent = current.title;
  $('#dockSub').textContent = current.sub;
  $('#dockPlay').innerHTML = icon(state.playing ? '#i-pause' : '#i-play');
  $('#dockPlay').setAttribute('aria-label', state.playing ? 'Pause' : 'Play');
  $('#dockDuration').textContent = fmt(current.duration);
  $('#dockFill').style.width = `${Math.min(100, (state.elapsed / current.duration) * 100)}%`;
  $('#dockElapsed').textContent = fmt(state.elapsed);
  $('#dock').style.setProperty('--dock-accent', current.kind === 'movie' ? '#f59e0b' : '#22d3ee');
}

function renderNowPlaying() {
  if ($('#nowplaying').hidden || !state.current) return;
  const current = state.current;
  $('#npArt').className = `np-art ${current.art}`;
  $('#npTitle').textContent = current.title;
  $('#npArtist').textContent = current.sub;
  $('#npFill').style.width = `${Math.min(100, (state.elapsed / current.duration) * 100)}%`;
  $('#npElapsed').textContent = fmt(state.elapsed);
  $('#npDuration').textContent = fmt(current.duration);
  $('#npPlay').innerHTML = icon(state.playing ? '#i-pause' : '#i-play');
  $('#npQueue').innerHTML = state.queue.map((t, i) => `
    <button class="q-item ${i === state.queueIndex ? 'current' : ''}" data-q="${i}">
      <span>${String(i + 1).padStart(2, '0')}</span>
      <span>${esc(t.title)}</span>
      <span class="dur">${fmt(t.duration)}</span>
    </button>`).join('') || '<div class="empty">Nothing queued.</div>';
  $$('#npQueue .q-item').forEach((btn) => btn.addEventListener('click', () => playQueue(Number(btn.dataset.q))));
}

function updateProgressUI() {
  if (!state.current) return;
  const pct = Math.min(100, (state.elapsed / state.current.duration) * 100);
  $('#dockFill').style.width = `${pct}%`;
  $('#dockElapsed').textContent = fmt(state.elapsed);
  if (!$('#nowplaying').hidden) {
    $('#npFill').style.width = `${pct}%`;
    $('#npElapsed').textContent = fmt(state.elapsed);
  }
}

function startItem(item) {
  state.current = item;
  state.elapsed = 0;
  state.playing = true;
  renderDock();
  renderNowPlaying();
}

function playTrack(album, index) {
  state.queue = album.tracks.map((t, i) => ({ title: t[0], duration: t[1], index: i, albumId: album.id }));
  state.queueIndex = index;
  state.playing = true;
  startItem({ kind: 'track', title: album.tracks[index][0], sub: `${album.title} · ${album.artist}`, art: album.art, duration: album.tracks[index][1], albumId: album.id, index });
  $$('#albumDetail .track').forEach((el) => el.classList.toggle('playing', Number(el.dataset.track) === index));
}

function playQueue(index) {
  const t = state.queue[index];
  if (!t) return;
  const album = albumById(t.albumId);
  state.queueIndex = index;
  state.playing = true;
  startItem({ kind: 'track', title: t.title, sub: `${album.title} · ${album.artist}`, art: album.art, duration: t.duration, albumId: album.id, index });
  $$('#albumDetail .track').forEach((el) => el.classList.toggle('playing', Number(el.dataset.track) === index));
}

function playMovie(id) {
  const movie = movieById(id);
  if (!movie) return;
  state.queue = [];
  state.queueIndex = 0;
  state.playing = true;
  startItem({ kind: 'movie', title: movie.title, sub: `${movie.year} · ${movie.genres.join(', ')}`, art: movie.art, duration: movie.dur });
  state.elapsed = movie.progress * movie.dur;
  updateProgressUI();
  closeMovie();
}

function togglePlay() {
  if (!state.current) return;
  state.playing = !state.playing;
  $('#dockPlay').innerHTML = icon(state.playing ? '#i-pause' : '#i-play');
  if (!$('#nowplaying').hidden) $('#npPlay').innerHTML = icon(state.playing ? '#i-pause' : '#i-play');
}

function nextTrack() {
  if (!state.queue.length) return;
  playQueue((state.queueIndex + 1) % state.queue.length);
}

function prevTrack() {
  if (!state.queue.length) return;
  if (state.elapsed > 4) {
    state.elapsed = 0;
    updateProgressUI();
    return;
  }
  playQueue((state.queueIndex - 1 + state.queue.length) % state.queue.length);
}

function seek(bar, event) {
  if (!state.current) return;
  const rect = bar.getBoundingClientRect();
  const ratio = Math.min(1, Math.max(0, (event.clientX - rect.left) / rect.width));
  state.elapsed = ratio * state.current.duration;
  updateProgressUI();
}

function openNowPlaying() {
  if (!state.current) return;
  $('#nowplaying').hidden = false;
  renderNowPlaying();
}

function closeNowPlaying() {
  $('#nowplaying').hidden = true;
}

function go(section) {
  if (!['home', 'notes', 'files', 'music', 'movies'].includes(section)) return;
  state.section = section;
  app.dataset.section = section;
  app.dataset.mode = section === 'music' || section === 'movies' ? 'play' : 'work';
  $$('.section').forEach((el) => el.classList.toggle('active', el.dataset.section === section));
  $$('[data-nav]').forEach((el) => {
    if (el.dataset.nav === section) el.setAttribute('aria-current', 'page');
    else el.removeAttribute('aria-current');
  });
  const labels = { home: 'Home', notes: 'Notes', files: 'Files', music: 'Music', movies: 'Movies' };
  $('#crumbCurrent').textContent = labels[section];
  if (section !== 'notes') notesLayout.classList.remove('open');
  if (section !== 'music') closeAlbum();
  if (section !== 'files') $('#inspector').classList.remove('open');
  view.scrollTop = 0;
}

function renderSearch(query) {
  const q = query.trim().toLowerCase();
  const group = (label, items) => items.length ? `<div class="sr-group">${label}</div>${items.join('')}` : '';
  const item = (iconName, title, sub, attrs) => `
    <button class="sr-item" ${attrs}>
      <span class="sr-ico">${icon(iconName)}</span>
      <span>${esc(title)}</span>
      <span class="sr-sub">${esc(sub)}</span>
    </button>`;

  const notes = NOTES.filter((n) => !q || n.title.toLowerCase().includes(q) || snippet(n.body).toLowerCase().includes(q) || n.tag.includes(q))
    .slice(0, q ? 5 : 2)
    .map((n) => item('#i-notes', n.title, 'Note', `data-result="note" data-id="${n.id}"`));

  const files = FILES.filter((f) => !q || f.name.toLowerCase().includes(q) || f.kind.includes(q) || f.folder.toLowerCase().includes(q))
    .slice(0, q ? 5 : 2)
    .map((f) => item(KIND_ICON[f.kind], f.name, 'File', `data-result="file" data-id="${f.id}"`));

  const albums = ALBUMS.filter((a) => !q || a.title.toLowerCase().includes(q) || a.artist.toLowerCase().includes(q))
    .slice(0, q ? 4 : 1)
    .map((a) => item('#i-music', `${a.title} — ${a.artist}`, 'Album', `data-result="album" data-id="${a.id}"`));

  const movies = MOVIES.filter((m) => !q || m.title.toLowerCase().includes(q) || m.genres.join(' ').toLowerCase().includes(q))
    .slice(0, q ? 4 : 1)
    .map((m) => item('#i-film', m.title, 'Movie', `data-result="movie" data-id="${m.id}"`));

  const results = group(q ? 'Notes' : 'Suggested notes', notes) + group(q ? 'Files' : 'Recent files', files) + group('Music', albums) + group('Movies', movies);
  $('#searchResults').innerHTML = results || `<div class="empty">No results for “${esc(query)}”.</div>`;

  $$('#searchResults .sr-item').forEach((btn) => btn.addEventListener('click', () => {
    const { result, id } = btn.dataset;
    closeSearch();
    if (result === 'note') {
      go('notes');
      selectNote(id, true);
    } else if (result === 'file') {
      go('files');
      inspectFile(id);
    } else if (result === 'album') {
      go('music');
      openAlbum(id);
    } else if (result === 'movie') {
      go('movies');
      openMovie(id);
    }
  }));
}

function openSearch() {
  $('#search').hidden = false;
  $('#searchInput').value = '';
  renderSearch('');
  requestAnimationFrame(() => $('#searchInput').focus());
}

function closeSearch() {
  $('#search').hidden = true;
}

function updateMobile() {
  app.classList.toggle('is-mobile', app.clientWidth < 800);
}

function clock() {
  const now = new Date();
  $('#clock').textContent = now.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  const date = now.toLocaleDateString([], { weekday: 'long', day: 'numeric', month: 'long' });
  $('#todayLabel').textContent = date.replace(',', ' ·');
}

function bind() {
  $$('[data-nav]').forEach((btn) => btn.addEventListener('click', () => go(btn.dataset.nav)));

  $('#searchTrigger').addEventListener('click', openSearch);
  $('#search').addEventListener('click', (e) => { if (e.target === $('#search')) closeSearch(); });
  $('#searchInput').addEventListener('input', (e) => renderSearch(e.target.value));

  $('#newNote').addEventListener('click', () => {
    const id = `n${Date.now()}`;
    NOTES.unshift({ id, title: '', tag: 'draft', meta: 'Just now', pinned: false, color: '#a855f7', body: '' });
    go('notes');
    selectNote(id, true);
    renderHome();
    setTimeout(() => $('#noteTitle').focus(), 30);
  });

  $('#noteSearch').addEventListener('input', (e) => {
    state.noteQuery = e.target.value;
    renderNoteList();
  });

  $('#noteTitle').addEventListener('input', (e) => {
    saveNoteField('title', e.target.value);
    renderNoteList();
  });

  $('#noteBody').addEventListener('input', () => {
    saveNoteField('body', $('#noteBody').innerHTML);
    $('#noteWords').textContent = `${wordCount($('#noteBody').innerHTML)} words`;
    renderNoteList();
    renderHome();
  });

  $('#pinNote').addEventListener('click', () => {
    const note = noteById(state.noteId);
    if (!note) return;
    note.pinned = !note.pinned;
    renderNoteList();
    renderEditor();
    renderHome();
  });

  $('#notesBack').addEventListener('click', () => notesLayout.classList.remove('open'));

  $$('.editor-toolbar .tool').forEach((btn) => btn.addEventListener('click', () => {
    $('#noteBody').focus();
    document.execCommand(btn.dataset.cmd, false, btn.dataset.value || null);
    saveNoteField('body', $('#noteBody').innerHTML);
    $('#noteWords').textContent = `${wordCount($('#noteBody').innerHTML)} words`;
    renderNoteList();
  }));

  $$('[data-filter]').forEach((chip) => chip.addEventListener('click', () => setFileFilter(chip.dataset.filter)));

  $$('[data-view]').forEach((btn) => btn.addEventListener('click', () => {
    state.fileView = btn.dataset.view;
    $$('[data-view]').forEach((b) => b.setAttribute('aria-pressed', String(b === btn)));
    renderFiles();
  }));

  $('#uploadBtn').addEventListener('click', () => $('#fileInput').click());
  $('#fileInput').addEventListener('change', (e) => {
    const added = [...e.target.files].map((file, i) => {
      const kind = file.type.startsWith('audio') ? 'audio' : file.type.startsWith('video') ? 'video' : file.type.startsWith('image') ? 'image' : 'doc';
      return {
        id: `f${Date.now()}${i}`,
        name: file.name,
        kind,
        ext: (file.name.split('.').pop() || 'FILE').toUpperCase(),
        size: `${(file.size / 1048576).toFixed(1)} MB`,
        date: 'Just now',
        folder: 'Uploads',
      };
    });
    FILES.unshift(...added);
    renderFiles();
    renderHome();
    if (added[0]) inspectFile(added[0].id);
    e.target.value = '';
  });

  $('#inspectorClose').addEventListener('click', () => $('#inspector').classList.remove('open'));

  $('#albumGrid').addEventListener('click', () => {});
  $('#musicHeroPlay').addEventListener('click', () => { openAlbum('a2'); playTrack(albumById('a2'), 0); });
  $('#movieHeroPlay').addEventListener('click', () => playMovie('m1'));
  $('#movieHeroDetails').addEventListener('click', () => openMovie('m1'));

  $('#sheetClose').addEventListener('click', closeMovie);
  $('#scrim').addEventListener('click', closeMovie);
  $('#sheetPlay').addEventListener('click', () => { if (state.sheetMovie) playMovie(state.sheetMovie); });

  $('#dockPlay').addEventListener('click', togglePlay);
  $('#dockNext').addEventListener('click', nextTrack);
  $('#dockPrev').addEventListener('click', prevTrack);
  $('#dockBar').addEventListener('click', (e) => seek(e.currentTarget, e));
  $('#dockExpand').addEventListener('click', openNowPlaying);
  $('#dock').addEventListener('click', (e) => {
    if (e.target.closest('button') || !app.classList.contains('is-mobile')) return;
    openNowPlaying();
  });

  $('#npClose').addEventListener('click', closeNowPlaying);
  $('#npPlay').addEventListener('click', togglePlay);
  $('#npNext').addEventListener('click', nextTrack);
  $('#npPrev').addEventListener('click', prevTrack);
  $('#npBar').addEventListener('click', (e) => seek(e.currentTarget, e));

  $('#continueRow').addEventListener('click', (e) => {
    const btn = e.target.closest('[data-home-album], [data-home-movie], [data-home-note], [data-home-file]');
    if (!btn) return;
    if (btn.dataset.homeAlbum) { go('music'); openAlbum(btn.dataset.homeAlbum); }
    else if (btn.dataset.homeMovie) { go('movies'); openMovie(btn.dataset.homeMovie); }
    else if (btn.dataset.homeNote) { go('notes'); selectNote(btn.dataset.homeNote, true); }
    else if (btn.dataset.homeFile) { go('files'); inspectFile(btn.dataset.homeFile); }
  });

  $('#pinGrid').addEventListener('click', (e) => {
    const btn = e.target.closest('[data-home-note]');
    if (!btn) return;
    go('notes');
    selectNote(btn.dataset.homeNote, true);
  });

  $('#recentFiles').addEventListener('click', (e) => {
    const btn = e.target.closest('[data-home-file]');
    if (!btn) return;
    go('files');
    inspectFile(btn.dataset.homeFile);
  });

  $$('[data-go]').forEach((btn) => btn.addEventListener('click', () => go(btn.dataset.go)));

  $$('.quick-actions [data-action]').forEach((btn) => btn.addEventListener('click', () => {
    if (btn.dataset.action === 'new-note') $('#newNote').click();
    if (btn.dataset.action === 'import') { go('files'); $('#uploadBtn').click(); }
    if (btn.dataset.action === 'search') openSearch();
  }));

  $$('[data-device]').forEach((btn) => btn.addEventListener('click', () => {
    const phone = btn.dataset.device === 'phone';
    document.body.classList.toggle('preview-phone', phone);
    $$('[data-device]').forEach((b) => b.setAttribute('aria-pressed', String(b === btn)));
    updateMobile();
    requestAnimationFrame(updateMobile);
  }));

  document.addEventListener('keydown', (e) => {
    const typing = /^(INPUT|TEXTAREA)$/.test(document.activeElement.tagName) || document.activeElement.isContentEditable;
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      if ($('#search').hidden) openSearch(); else closeSearch();
      return;
    }
    if (e.key === 'Escape') {
      if (!$('#nowplaying').hidden) closeNowPlaying();
      else if (!$('#search').hidden) closeSearch();
      else if ($('#sheet').classList.contains('open')) closeMovie();
      else if (notesLayout.classList.contains('open')) notesLayout.classList.remove('open');
      return;
    }
    if (e.code === 'Space' && !typing && state.current) {
      e.preventDefault();
      togglePlay();
    }
  });

  const observer = new ResizeObserver(updateMobile);
  observer.observe(app);
}

function init() {
  renderHome();
  renderNoteList();
  renderEditor();
  renderFolders();
  renderFiles();
  renderInspector();
  renderMusic();
  renderMovies();
  clock();
  setInterval(clock, 30000);
  setInterval(() => {
    if (!state.playing || !state.current) return;
    state.elapsed += state.current.kind === 'movie' ? 12 : 1;
    if (state.elapsed >= state.current.duration) {
      if (state.queue.length) nextTrack();
      else { state.elapsed = state.current.duration; state.playing = false; renderDock(); }
    }
    updateProgressUI();
  }, 1000);
  bind();
  go('home');
  updateMobile();
}

init();
