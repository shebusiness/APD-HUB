/* ============================================================================
 * SHE APD Hub — Frontend SPA Engine (GitHub Pages + GAS Pure REST API)
 * Komunikasi via fetch(GAS_URL) dengan text/plain;charset=utf-8 bebas CORS preflight
 * ============================================================================ */

let DEPARTMENTS = ['Produksi', 'Engineering', 'Plant', 'Purlog', 'Irga', 'SHE', 'Operation'];
const KATEGORI_APD = ['Kepala', 'Mata', 'Telinga', 'Pernapasan', 'Tangan', 'Kaki', 'Tubuh', 'Lain-lain'];
const SATUAN_APD = ['Pcs', 'Pasang', 'Set', 'Box'];
const PERIODE_JATUH_TEMPO = ['14 Hari', '1 Bulan', '2 Bulan', '3 Bulan', '6 Bulan', '1 Tahun', '2 Tahun', '3 Tahun', '5 Tahun', '7 Tahun', '10 Tahun'];

const BACA = {};
'auth.branding auth.boot app.preloadAll dash.data master.list karyawan.list pengajuan.context antrean.list laporan.data users.list settings.get db.usage'
  .split(/\s+/).forEach(a => { BACA[a] = 1; });

const AppState = {
  currentPage: 'dashboard',
  navSeq: 0,
  boot: null,
  searchQuery: '',
  dashChartMode: 'dept', // 'dept' | 'trend'
  antreanFilter: { status: 'Menunggu', dept: 'Semua', source: 'Semua' },
  masterTab: 'katalog',
  masterCat: 'Semua',
  empFilterDept: 'Semua',
  userFilterDept: 'Semua',
  laporanFilter: { from: '', to: '', dept: 'Semua', cat: 'Semua', status: 'Semua', due: 'Semua' },
  draftRequest: null,
  photoPayload: null,
  migrationPreview: null,
  _lastPrintHtml: '',
  _renderedSig: {},
  _scrollPos: {},
  _pendingPeriodOverrides: {},
  _pendingDateOverrides: {}
};

// ============================================================================
// 1. UTILITAS DASAR, ESCAPE HTML, FORMAT, & IKON SVG INLINE
// ============================================================================

function esc(v) {
  return String(v === null || v === undefined ? '' : v)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

function debounce(fn, ms) {
  let t;
  return function () {
    const a = arguments, ctx = this;
    clearTimeout(t);
    t = setTimeout(() => fn.apply(ctx, a), ms);
  };
}

function hashData(d) {
  const s = JSON.stringify(d);
  let h = 5381;
  for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0;
  return h;
}

function initials(name) {
  const parts = String(name || 'U').trim().split(/\s+/);
  return ((parts[0] ? parts[0][0] : '') + (parts[1] ? parts[1][0] : '')).toUpperCase() || 'U';
}

function fmtNum(n) {
  return Number(n || 0).toLocaleString('id-ID');
}

function fmtDateShort(s) {
  if (!s) return '-';
  const d = new Date(String(s).slice(0, 10) + 'T00:00:00');
  if (isNaN(d.getTime())) return String(s).slice(0, 16);
  return d.toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' });
}

function syncDepartments(list) {
  if (!Array.isArray(list) || !list.length) return;
  const seen = {};
  const next = [];
  list.forEach(item => {
    const name = String(item || '').trim();
    if (!name) return;
    const key = name.toLowerCase();
    if (seen[key]) return;
    seen[key] = true;
    next.push(name);
  });
  if (next.length) {
    const changed = next.join('|').toLowerCase() !== DEPARTMENTS.join('|').toLowerCase();
    DEPARTMENTS = next;
    if (changed) AppState._renderedSig = {};
  }
}

function renderDeptSelectOptions(selected) {
  const list = DEPARTMENTS.slice();
  const sel = String(selected || '').trim();
  if (sel && !list.some(d => d.toLowerCase() === sel.toLowerCase())) {
    list.push(sel);
  }
  return list.map(d => `<option value="${esc(d)}" ${d.toLowerCase() === sel.toLowerCase() ? 'selected' : ''}>${esc(d)}</option>`).join('');
}

function renderInlineAddDeptHtml(selectId, isDraftDept) {
  return `
    <div style="margin-top:4px;">
      <button type="button" class="link-mini" onclick="toggleInlineDeptBox('${selectId}')">+ Tambah Department Baru</button>
      <div id="inlineDeptBox-${selectId}" class="d-none" style="display:flex;gap:6px;margin-top:6px;">
        <input type="text" class="form-control" id="inlineDeptInp-${selectId}" style="min-height:36px;padding:6px 10px;font-size:12.5px;" placeholder="Nama department baru..." maxlength="50">
        <button type="button" class="btn btn-sm btn-primary" style="min-height:36px;" onclick="submitInlineAddDept('${selectId}', ${isDraftDept ? 'true' : 'false'})">Simpan</button>
      </div>
    </div>`;
}

function toggleInlineDeptBox(selectId) {
  const box = document.getElementById('inlineDeptBox-' + selectId);
  if (!box) return;
  box.classList.toggle('d-none');
  if (!box.classList.contains('d-none')) {
    document.getElementById('inlineDeptInp-' + selectId)?.focus();
  }
}

function submitInlineAddDept(selectId, isDraftDept) {
  const inp = document.getElementById('inlineDeptInp-' + selectId);
  const name = inp ? inp.value.trim() : '';
  if (!name) return showToast('Masukkan nama department baru.', 'warning');
  if (name.length > 50) return showToast('Nama department maksimal 50 karakter.', 'warning');
  T('dept.add', { name }, {
    sesudah: [['auth.boot', {}], ['settings.get', {}]]
  }).then(res => {
    const savedName = (res && res.name) || name;
    syncDepartments((res && res.departments) || DEPARTMENTS.concat([savedName]));
    if (AppState.boot && AppState.boot.lists) {
      AppState.boot.lists.departments = DEPARTMENTS.slice();
      try { localStorage.setItem('apd_boot_' + Sesi.uid, JSON.stringify(AppState.boot)); } catch (e) {}
    }
    const sel = document.getElementById(selectId);
    if (sel) {
      sel.innerHTML = renderDeptSelectOptions(savedName);
      sel.value = savedName;
    }
    if (isDraftDept && AppState.draftRequest) {
      updateDraftField('department', savedName);
    }
    if (inp) inp.value = '';
    document.getElementById('inlineDeptBox-' + selectId)?.classList.add('d-none');
    const sBox = document.getElementById('settingsDeptBox');
    if (sBox) sBox.innerHTML = renderSettingsDeptChipsHtml();
    showToast(`Department "${savedName}" ditambahkan.`, 'success');
  }).catch(err => showToast(err.message, 'danger'));
}

function parsePeriodClient(periode) {
  const raw = String(periode || '').trim();
  if (!raw) return null;
  const m = raw.match(/^(\d{1,5})\s*(hari|hr|minggu|mgg|bulan|bln|tahun|thn|th)$/i);
  if (!m) return null;
  const num = parseInt(m[1], 10);
  if (!num || num < 1) return null;
  const uRaw = m[2].toLowerCase();
  let unit;
  if (uRaw === 'hari' || uRaw === 'hr') {
    if (num > 36500) return null;
    unit = 'Hari';
  } else if (uRaw === 'minggu' || uRaw === 'mgg') {
    if (num > 5200) return null;
    unit = 'Minggu';
  } else if (uRaw === 'bulan' || uRaw === 'bln') {
    if (num > 1200) return null;
    unit = 'Bulan';
  } else {
    if (num > 100) return null;
    unit = 'Tahun';
  }
  return { num, unit, label: `${num} ${unit}` };
}

function getPeriodPresetList(currentVal) {
  const list = PERIODE_JATUH_TEMPO.slice();
  const cur = String(currentVal || '').trim();
  if (cur && !list.some(p => p.toLowerCase() === cur.toLowerCase())) {
    list.unshift(cur);
  }
  return list;
}

function renderDuePeriodDatalistHtml() {
  return `<datalist id="duePeriodDatalist">${PERIODE_JATUH_TEMPO.map(p => `<option value="${esc(p)}"></option>`).join('')}</datalist>`;
}

function addPeriodClient(baseDateStr, periode) {
  const d = baseDateStr ? new Date(String(baseDateStr).slice(0, 10) + 'T00:00:00') : new Date();
  if (isNaN(d.getTime())) return '-';
  const parsed = parsePeriodClient(periode);
  if (!parsed) d.setFullYear(d.getFullYear() + 1);
  else if (parsed.unit === 'Hari') d.setDate(d.getDate() + parsed.num);
  else if (parsed.unit === 'Minggu') d.setDate(d.getDate() + parsed.num * 7);
  else if (parsed.unit === 'Bulan') d.setMonth(d.getMonth() + parsed.num);
  else d.setFullYear(d.getFullYear() + parsed.num);
  return d.toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' });
}

function todayIso() {
  const d = new Date();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${m}-${day}`;
}

function statusPillHtml(status) {
  if (status === 'Menunggu') return '<span class="badge-pill badge-warn">Menunggu</span>';
  if (status === 'Disetujui') return '<span class="badge-pill badge-mint">Disetujui</span>';
  if (status === 'Selesai') return '<span class="badge-pill badge-dark">Selesai</span>';
  if (status === 'Ditolak') return '<span class="badge-pill badge-danger">Ditolak</span>';
  return `<span class="badge-pill badge-neutral">${esc(status)}</span>`;
}

const ICONS = {
  dashboard: '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
  pengajuan: '<circle cx="9" cy="21" r="1"/><circle cx="20" cy="21" r="1"/><path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6"/>',
  antrean: '<path d="M9 11l3 3L22 4"/><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/>',
  master: '<path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"/><polyline points="3.27 6.96 12 12.01 20.73 6.96"/><line x1="12" y1="22.08" x2="12" y2="12"/>',
  laporan: '<line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/><line x1="6" y1="20" x2="6" y2="14"/>',
  karyawan: '<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="2"/><path d="M15 8h2"/><path d="M15 12h2"/><path d="M6 16c.6-1.5 1.8-2 3-2s2.4.5 3 2"/>',
  pengguna: '<path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
  printer: '<polyline points="6 9 6 2 18 2 18 9"/><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect x="6" y="14" width="12" height="8"/>',
  pengaturan: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/>',
  plus: '<line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/>',
  trash: '<polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>',
  edit: '<path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/>',
  camera: '<path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/><circle cx="12" cy="13" r="4"/>',
  check: '<polyline points="20 6 9 17 4 12"/>',
  x: '<line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>',
  alert: '<path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/>',
  download: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/>',
  file: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/>',
  truck: '<rect x="1" y="3" width="15" height="13"/><polygon points="16 8 20 8 23 11 23 16 16 16 16 8"/><circle cx="5.5" cy="18.5" r="2.5"/><circle cx="18.5" cy="18.5" r="2.5"/>',
  clock: '<circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/>',
  shield: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>',
  upload: '<polyline points="16 16 12 12 8 16"/><line x1="12" y1="12" x2="12" y2="21"/><path d="M20.39 18.39A5 5 0 0 0 18 9h-1.26A8 8 0 1 0 3 16.3"/>'
};

function ico(name, size = 18) {
  const path = ICONS[name] || ICONS.shield;
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${path}</svg>`;
}

// ============================================================================
// 2. TOAST, PROGRESS BAR (>90ms), TEMA & MODAL
// ============================================================================

function showToast(msg, type = 'info') {
  const wrap = document.getElementById('toastContainer');
  if (!wrap) return;
  const el = document.createElement('div');
  el.className = `toast-item toast-${type}`;
  const iconName = type === 'success' ? 'check' : type === 'danger' ? 'alert' : type === 'warning' ? 'clock' : 'shield';
  el.innerHTML = `<span style="margin-top:2px;">${ico(iconName, 16)}</span><div style="flex:1;">${esc(msg)}</div>`;
  wrap.appendChild(el);
  setTimeout(() => {
    el.style.opacity = '0';
    el.style.transform = 'translateY(-6px)';
    el.style.transition = 'all 0.2s ease';
    setTimeout(() => el.remove(), 220);
  }, 3600);
}

const Muat = {
  _count: 0,
  _timer: null,
  mulai() {
    this._count++;
    if (this._count === 1 && !this._timer) {
      this._timer = setTimeout(() => {
        if (this._count > 0) document.getElementById('topProgressBar')?.classList.add('active');
      }, 250);
    }
  },
  selesai() {
    this._count = Math.max(0, this._count - 1);
    if (this._count === 0) {
      clearTimeout(this._timer);
      this._timer = null;
      document.getElementById('topProgressBar')?.classList.remove('active');
    }
  }
};

function applyThemeMeta(theme) {
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', theme === 'dark' ? '#102421' : '#235347');
}

function initTheme() {
  const saved = localStorage.getItem('she_apd_theme') || 'light';
  document.documentElement.setAttribute('data-theme', saved);
  applyThemeMeta(saved);
  updateThemeIcons(saved);
}

function toggleTheme() {
  const cur = document.documentElement.getAttribute('data-theme') || 'light';
  const next = cur === 'light' ? 'dark' : 'light';
  document.documentElement.setAttribute('data-theme', next);
  localStorage.setItem('she_apd_theme', next);
  applyThemeMeta(next);
  updateThemeIcons(next);
}

function updateThemeIcons(theme) {
  const svgMarkup = theme === 'dark'
    ? '<circle cx="12" cy="12" r="5"/><line x1="12" y1="1" x2="12" y2="3"/><line x1="12" y1="21" x2="12" y2="23"/><line x1="4.22" y1="4.22" x2="5.64" y2="5.64"/><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"/><line x1="1" y1="12" x2="3" y2="12"/><line x1="21" y1="12" x2="23" y2="12"/><line x1="4.22" y1="19.78" x2="5.64" y2="18.36"/><line x1="18.36" y1="5.64" x2="19.78" y2="4.22"/>'
    : '<path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/>';
  ['themeIconDesktop', 'themeIconLanding'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.innerHTML = svgMarkup;
  });
  const lbl = document.getElementById('railThemeLabel');
  if (lbl) lbl.textContent = theme === 'dark' ? 'Mode Terang' : 'Mode Gelap';
}

function initSidebarState() {
  try {
    const collapsed = localStorage.getItem('she_apd_sidebar_collapsed') === '1';
    document.body.classList.toggle('sidebar-collapsed', collapsed);
    const btn = document.getElementById('railToggleBtn');
    if (btn) btn.setAttribute('aria-expanded', collapsed ? 'false' : 'true');
  } catch (e) {}
}

function toggleSidebarRail() {
  const next = !document.body.classList.contains('sidebar-collapsed');
  document.body.classList.toggle('sidebar-collapsed', next);
  try { localStorage.setItem('she_apd_sidebar_collapsed', next ? '1' : '0'); } catch (e) {}
  const btn = document.getElementById('railToggleBtn');
  if (btn) btn.setAttribute('aria-expanded', next ? 'false' : 'true');
}

function openModal(id) {
  document.getElementById(id)?.classList.remove('d-none');
}
function closeModal(id) {
  document.getElementById(id)?.classList.add('d-none');
  if (id === 'previewModal' && AppState._pdfBlobUrl) {
    try { URL.revokeObjectURL(AppState._pdfBlobUrl); } catch (e) {}
    AppState._pdfBlobUrl = '';
  }
}

function base64ToUint8Array(b64) {
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes;
}

function openPreviewModal(title, opts = {}) {
  document.getElementById('previewModalTitle').textContent = title || 'Pratinjau Dokumen';
  const body = document.getElementById('previewModalBody');
  const dlBtn = document.getElementById('previewDownloadBtn');
  const prBtn = document.getElementById('previewPrintBtn');
  AppState._lastPrintHtml = '';
  AppState._pdfBytes = null;
  AppState._pdfZoom = 1.35;
  if (AppState._pdfBlobUrl) {
    try { URL.revokeObjectURL(AppState._pdfBlobUrl); } catch (e) {}
    AppState._pdfBlobUrl = '';
  }

  if (opts.type === 'image') {
    body.innerHTML = `<img src="${esc(opts.url)}" alt="${esc(title)}" style="max-width:100%;max-height:70vh;border-radius:14px;box-shadow:var(--shadow-bento);">`;
    dlBtn.href = opts.url;
    dlBtn.setAttribute('download', opts.fileName || 'foto-bukti-apd.jpg');
    dlBtn.classList.remove('d-none');
    prBtn?.classList.add('d-none');
  } else if (opts.type === 'pdf') {
    const bytes = base64ToUint8Array(opts.base64);
    const blob = new Blob([bytes], { type: 'application/pdf' });
    const pdfUrl = URL.createObjectURL(blob);
    AppState._pdfBlobUrl = pdfUrl;
    AppState._pdfBytes = bytes;
    AppState._lastPrintHtml = opts.htmlPreview || '';
    AppState._bastReqId = opts.bastReqId || '';
    const bgMode = opts.bgMode || 'corporate';

    body.innerHTML = `
      <div class="pdf-toolbar">
        <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
          <span class="badge-pill badge-mint">${esc(opts.fileName)}</span>
          <span id="pdfPageInfo" style="font-size:12px;color:var(--text-muted);">Memuat halaman PDF...</span>
        </div>
        <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
          ${opts.bastReqId ? `
            <label style="display:inline-flex;align-items:center;gap:6px;font-size:12px;color:var(--text-secondary);">
              <span>Background Graphic:</span>
              <select class="form-select" style="min-height:32px;padding:3px 8px;width:auto;font-size:12px;" onchange="previewBastPdf('${esc(opts.bastReqId)}', this.value)">
                <option value="corporate" ${bgMode === 'corporate' ? 'selected' : ''}>Corporate + Watermark</option>
                <option value="minimal" ${bgMode === 'minimal' ? 'selected' : ''}>Polos Bersih</option>
                <option value="custom" ${bgMode === 'custom' ? 'selected' : ''}>Gambar Custom</option>
              </select>
            </label>` : ''}
          <div style="display:flex;align-items:center;gap:4px;">
            <button type="button" class="btn btn-sm btn-secondary" onclick="zoomPdfViewer(-0.2)" aria-label="Perkecil PDF">−</button>
            <span id="pdfZoomLabel" class="tabular" style="font-size:12px;font-weight:600;min-width:44px;text-align:center;">100%</span>
            <button type="button" class="btn btn-sm btn-secondary" onclick="zoomPdfViewer(0.2)" aria-label="Perbesar PDF">+</button>
          </div>
        </div>
      </div>
      <div id="pdfCanvasViewport" class="pdf-canvas-viewport">
        <div class="skeleton-box" style="width:100%;max-width:560px;height:420px;"></div>
      </div>
    `;
    dlBtn.href = pdfUrl;
    dlBtn.setAttribute('download', opts.fileName || 'dokumen.pdf');
    dlBtn.classList.remove('d-none');
    prBtn?.classList.remove('d-none');

    renderPdfToCanvasViewer();
  } else if (opts.type === 'html') {
    AppState._lastPrintHtml = opts.html || '';
    body.innerHTML = `<div style="text-align:left;background:#fff;color:#111;padding:18px;border-radius:12px;max-height:68vh;overflow:auto;">${opts.html || ''}</div>`;
    dlBtn.classList.add('d-none');
    prBtn?.classList.remove('d-none');
  }
  openModal('previewModal');
}

function zoomPdfViewer(delta) {
  AppState._pdfZoom = Math.max(0.75, Math.min(2.5, Number(((AppState._pdfZoom || 1.35) + delta).toFixed(2))));
  const pct = Math.round((AppState._pdfZoom / 1.35) * 100);
  const lbl = document.getElementById('pdfZoomLabel');
  if (lbl) lbl.textContent = pct + '%';
  renderPdfToCanvasViewer();
}

function renderPdfToCanvasViewer() {
  const viewportEl = document.getElementById('pdfCanvasViewport');
  const infoEl = document.getElementById('pdfPageInfo');
  if (!viewportEl || !AppState._pdfBytes) return;

  const ensurePdfJs = () => {
    if (window.pdfjsLib) return Promise.resolve(window.pdfjsLib);
    return new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js';
      s.onload = () => window.pdfjsLib ? resolve(window.pdfjsLib) : reject(new Error('PDF.js gagal diinisialisasi.'));
      s.onerror = () => reject(new Error('Gagal memuat penampil PDF.'));
      document.head.appendChild(s);
    });
  };

  ensurePdfJs().then(lib => {
    // Gunakan salinan bytes karena PDF.js dapat men-detach buffer saat parsing
    const dataCopy = new Uint8Array(AppState._pdfBytes);
    return lib.getDocument({ data: dataCopy, disableWorker: true }).promise;
  }).then(pdfDoc => {
    const total = pdfDoc.numPages;
    if (infoEl) infoEl.textContent = `${total} Halaman PDF`;
    viewportEl.innerHTML = '';

    // Gunakan skala render minimal 3.0x agar teks & tabel sangat tajam di layar maupun saat dicetak
    const dpr = Math.max(window.devicePixelRatio || 1, 2.2);
    const cssScale = AppState._pdfZoom || 1.35;
    const renderScale = Math.max(3.0, cssScale * dpr);

    const renderPage = pageNum => {
      return pdfDoc.getPage(pageNum).then(page => {
        const vp = page.getViewport({ scale: cssScale });
        const renderVp = page.getViewport({ scale: renderScale });
        const canvas = document.createElement('canvas');
        canvas.className = 'pdf-page-canvas';
        canvas.width = Math.floor(renderVp.width);
        canvas.height = Math.floor(renderVp.height);
        canvas.style.width = Math.floor(vp.width) + 'px';
        canvas.style.height = Math.floor(vp.height) + 'px';
        viewportEl.appendChild(canvas);

        return page.render({
          canvasContext: canvas.getContext('2d'),
          viewport: renderVp
        }).promise;
      });
    };

    let chain = Promise.resolve();
    for (let p = 1; p <= total; p++) {
      chain = chain.then(() => renderPage(p));
    }
    return chain;
  }).catch(() => {
    // Jaring pengaman jika offline/CDN diblokir jaringan kantor: tetap tampilkan lembar dokumen agar bisa dicetak/unduh
    if (infoEl) infoEl.textContent = 'Pratinjau Dokumen Siap Cetak';
    viewportEl.style.background = '#FFFFFF';
    viewportEl.innerHTML = AppState._lastPrintHtml
      ? `<div style="width:100%;text-align:left;color:#111;">${AppState._lastPrintHtml}</div>`
      : '<p style="color:#fff;margin:20px;">Silakan klik <strong>Unduh PDF</strong> untuk menyimpan berkas.</p>';
  });
}

function printPreviewDocument() {
  const area = document.getElementById('printOnlyArea');
  if (area && window.pdfjsLib && AppState._pdfBytes) {
    showToast('Menyiapkan cetakan resolusi tinggi...', 'info');
    const dataCopy = new Uint8Array(AppState._pdfBytes);
    window.pdfjsLib.getDocument({ data: dataCopy, disableWorker: true }).promise.then(pdfDoc => {
      area.innerHTML = '';
      let chain = Promise.resolve();
      for (let p = 1; p <= pdfDoc.numPages; p++) {
        chain = chain.then(() => pdfDoc.getPage(p).then(page => {
          const vp = page.getViewport({ scale: 3.5 }); // ~300 DPI ultra tajam
          const c = document.createElement('canvas');
          c.width = Math.floor(vp.width);
          c.height = Math.floor(vp.height);
          return page.render({ canvasContext: c.getContext('2d'), viewport: vp }).promise.then(() => {
            const img = document.createElement('img');
            img.className = 'print-pdf-page-img';
            img.src = c.toDataURL('image/png');
            area.appendChild(img);
          });
        }));
      }
      return chain;
    }).then(() => {
      setTimeout(() => {
        window.print();
        setTimeout(() => { area.innerHTML = ''; }, 1200);
      }, 150);
    }).catch(() => {
      if (AppState._lastPrintHtml) {
        area.innerHTML = AppState._lastPrintHtml;
        window.print();
        setTimeout(() => { area.innerHTML = ''; }, 800);
      } else {
        window.print();
      }
    });
    return;
  }
  const canvases = document.querySelectorAll('#pdfCanvasViewport .pdf-page-canvas');
  if (area && canvases.length) {
    area.innerHTML = '';
    canvases.forEach(c => {
      const img = document.createElement('img');
      img.className = 'print-pdf-page-img';
      img.src = c.toDataURL('image/png');
      area.appendChild(img);
    });
    setTimeout(() => {
      window.print();
      setTimeout(() => { area.innerHTML = ''; }, 1000);
    }, 120);
    return;
  }
  if (area && AppState._lastPrintHtml) {
    area.innerHTML = AppState._lastPrintHtml;
    window.print();
    setTimeout(() => { area.innerHTML = ''; }, 800);
    return;
  }
  window.print();
}

// ============================================================================
// 3. TURBO2 SESI, REST API CLIENT (fetch + RETRY + BATCH), & SWR DATA
// ============================================================================

const DEFAULT_SHIELD_SVG = '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="M12 8v8"/><path d="M8 12h8"/></svg>';

function applyBranding(b) {
  if (!b) return;
  try { localStorage.setItem('apd_branding_cache', JSON.stringify(b)); } catch (e) {}
  const appName = b.appName || 'SHE APD Hub';
  const orgName = b.orgName || 'Personal Protective Equipment Management';
  const logoUrl = (b.logoUrl || '').trim();
  const bgUrl = (b.loginBgUrl || '').trim();

  document.title = appName + ' — Sistem Management APD';
  ['loginAppName', 'landingAppName', 'landingFooterBrand'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.textContent = appName;
  });
  ['loginOrgName', 'landingOrgName'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.textContent = orgName;
  });

  ['loginLogoBox', 'landingLogoBox'].forEach(id => {
    const box = document.getElementById(id);
    if (!box) return;
    if (logoUrl) {
      box.classList.add('has-custom-logo');
      box.innerHTML = `<img src="${esc(logoUrl)}" alt="${esc(appName)}" onerror="const p=this.parentElement;if(p){p.classList.remove('has-custom-logo');p.innerHTML=DEFAULT_SHIELD_SVG;}">`;
    } else {
      box.classList.remove('has-custom-logo');
      box.innerHTML = DEFAULT_SHIELD_SVG;
    }
  });

  const railBtn = document.getElementById('railBrandBtn');
  if (railBtn) railBtn.title = appName;
  const railName = document.getElementById('railAppName');
  if (railName) railName.textContent = appName;

  const backdrop = document.getElementById('view-login');
  if (backdrop) {
    if (bgUrl) {
      backdrop.style.backgroundImage = `url("${bgUrl.replace(/"/g, '\\"')}")`;
      backdrop.classList.add('has-custom-bg');
    } else {
      backdrop.style.backgroundImage = '';
      backdrop.classList.remove('has-custom-bg');
    }
  }
}

const Sesi = {
  token: '',
  me: null,
  get uid() { return (this.me && this.me.user_id) || 'anon'; },
  load() {
    try {
      this.token = localStorage.getItem('apd_token') || sessionStorage.getItem('apd_token') || '';
      const rawMe = localStorage.getItem('apd_me') || sessionStorage.getItem('apd_me');
      this.me = rawMe ? JSON.parse(rawMe) : null;
    } catch (e) { this.token = ''; this.me = null; }
  },
  simpan(token, me) {
    this.token = token;
    this.me = me;
    try {
      localStorage.setItem('apd_token', token);
      localStorage.setItem('apd_me', JSON.stringify(me));
    } catch (e) {}
  },
  simpanToken(token) {
    this.token = token;
    try { localStorage.setItem('apd_token', token); } catch (e) {}
  },
  bootTersimpan() {
    try {
      const raw = localStorage.getItem('apd_boot_' + this.uid) || sessionStorage.getItem('apd_boot_' + this.uid);
      return raw ? JSON.parse(raw) : null;
    } catch (e) { return null; }
  },
  terapkanBoot(b) {
    AppState.boot = b;
    if (b && b.me) {
      this.me = b.me;
      try {
        localStorage.setItem('apd_me', JSON.stringify(b.me));
        localStorage.setItem('apd_boot_' + this.uid, JSON.stringify(b));
      } catch (e) {}
    }
    if (b && b.lists && Array.isArray(b.lists.departments)) syncDepartments(b.lists.departments);
    if (b && b.branding) applyBranding(b.branding);
    renderShellHeaderAndNav();
  },
  hapus() {
    const prevUid = this.uid;
    this.token = '';
    this.me = null;
    AppState.boot = null;
    Data.hapusSemua(prevUid);
    try {
      ['apd_token', 'apd_me', 'apd_boot_' + prevUid].forEach(k => {
        localStorage.removeItem(k);
        sessionStorage.removeItem(k);
      });
    } catch (e) {}
  },
  berakhir(msg) {
    this.hapus();
    showLoginView();
    if (msg) showToast(msg, 'warning');
  }
};

function ApiError(code, message, fields) {
  this.code = code || 'SERVER';
  this.message = message || 'Terjadi kesalahan.';
  this.fields = fields || null;
}

const API = {
  lastMs: 0,
  versiServer: '',
  panggil(action, payload, o = {}) {
    const req = { action, token: Sesi.token, payload: Object.assign({}, payload || {}) };
    if (o.sesudah) req.payload._sesudah = o.sesudah;
    if (!o.diam) Muat.mulai();

    return this._kirim(req, o, 0).then(res => {
      if (!o.diam) Muat.selesai();
      if (res.tokenBaru) Sesi.simpanToken(res.tokenBaru);
      if (res.ms != null) this.lastMs = res.ms;
      if (res.v) this.versiServer = res.v;
      if (res.nq > 0) kurasNotif();

      if (!res.ok) {
        const er = res.error || {};
        if (er.code === 'AUTH_REQUIRED' && action !== 'auth.login') {
          Sesi.berakhir(er.message);
        }
        throw new ApiError(er.code, er.message, er.fields);
      }
      if (!BACA[action] && action !== 'batch') {
        Data.setelahTulis(o.sesudah, res.sesudah);
      }
      return o.lengkap ? res : res.data;
    }, err => {
      if (!o.diam) Muat.selesai();
      throw err instanceof ApiError ? err : new ApiError('JARINGAN', (err && err.message) || 'Koneksi server gagal.');
    });
  },
  _kirim(req, o, coba) {
    const bolehUlang = BACA[req.action] || req.action === 'batch';
    return this._invoke(req).then(res => {
      if (!res.ok && res.error && res.error.code === 'SERVER_BUSY' && coba < 2) {
        return new Promise(ok => setTimeout(ok, 650 * (coba + 1))).then(() => this._kirim(req, o, coba + 1));
      }
      return res;
    }, err => {
      if (bolehUlang && coba < 2) {
        return new Promise(ok => setTimeout(ok, 550 * (coba + 1))).then(() => this._kirim(req, o, coba + 1));
      }
      throw err;
    });
  },
  _invoke(req) {
    const gasUrl = (window.APP_CONFIG && window.APP_CONFIG.GAS_URL || '').trim();
    if (!gasUrl || gasUrl.indexOf('PASTE_DEPLOYMENT_ID_ANDA') !== -1 || !/^https:\/\//i.test(gasUrl)) {
      if (typeof window.__MOCK_BRIDGE === 'function') {
        return Promise.resolve(window.__MOCK_BRIDGE(req));
      }
      return Promise.reject(new ApiError('CONFIG', 'URL Backend GAS belum dikonfigurasi pada file js/config.js.'));
    }
    return fetch(gasUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(req),
      redirect: 'follow'
    }).then(res => res.text()).then(text => {
      try {
        return JSON.parse(text);
      } catch (e) {
        throw new ApiError('SERVER', 'Respons server GAS bukan JSON valid. Pastikan Deployment Web App berakses "Anyone".');
      }
    });
  }
};

const kurasNotif = debounce(() => {
  API.panggil('notif.kuras', {}, { diam: true }).catch(() => {});
}, 600);

const Data = {
  c: {},
  inflight: {},
  epoch: 0,
  dipakai: {},
  antre: null,
  SEGAR: 120000,
  kunci(a, p) { return `${a}|${JSON.stringify(p || {})}`; },
  ambilSync(a, p = {}) {
    const k = this.kunci(a, p);
    const e = this.c[k];
    if (e && !e.tulis) {
      this.dipakai[k] = 1;
      if (e.basi || (Date.now() - e.t > this.SEGAR)) {
        this._jaringan(a, p, k, true);
      }
      return { hit: true, d: e.d, h: e.h };
    }
    return { hit: false };
  },
  ambil(a, p = {}, o = {}) {
    const k = this.kunci(a, p);
    const e = this.c[k];
    const segar = o.ttl == null ? this.SEGAR : o.ttl;
    this.dipakai[k] = 1;
    if (e && !o.paksa && !e.tulis) {
      if (e.basi || (Date.now() - e.t > segar)) {
        this._jaringan(a, p, k, true);
      }
      return Promise.resolve(e.d);
    }
    return this._jaringan(a, p, k, false, o.paksa);
  },
  _jaringan(a, p, k, latar, paksa = false) {
    const ep = this.epoch;
    if (this.inflight[k] && !paksa) return this.inflight[k];
    const reqP = paksa ? Object.assign({}, p, { _fresh: true }) : p;
    const pr = this._antre(a, reqP, latar).then(d => {
      delete this.inflight[k];
      if (ep !== this.epoch && latar) return d;
      const lama = this.c[k];
      const h = hashData(d);
      this.c[k] = { d, t: Date.now(), h };
      this.simpanSesi();
      if (latar && lama && lama.h !== h && this.dipakai[k]) {
        segarkanDiam();
      }
      return d;
    }, err => {
      delete this.inflight[k];
      if (latar) return null;
      throw err;
    });
    this.inflight[k] = pr;
    return pr;
  },
  _antre(a, p, diam) {
    return new Promise((ok, gagal) => {
      if (!this.antre) {
        this.antre = [];
        setTimeout(() => this._kirimAntre(), 0);
      }
      this.antre.push({ a, p, ok, gagal, diam });
    });
  },
  _kirimAntre() {
    const q = this.antre;
    this.antre = null;
    while (q && q.length) {
      const paket = q.splice(0, 10);
      if (paket.length === 1) {
        const j = paket[0];
        API.panggil(j.a, j.p, { diam: j.diam }).then(j.ok, j.gagal);
        continue;
      }
      API.panggil('batch', {
        calls: paket.map(j => ({ action: j.a, payload: j.p }))
      }, { diam: paket.every(j => j.diam) }).then(hasil => {
        paket.forEach((j, i) => {
          const r = hasil[i] || {};
          if (r.tokenBaru) Sesi.simpanToken(r.tokenBaru);
          if (r.ok) j.ok(r.data);
          else {
            if (r.error && r.error.code === 'AUTH_REQUIRED') Sesi.berakhir(r.error.message);
            j.gagal(new ApiError((r.error || {}).code, (r.error || {}).message));
          }
        });
      }, err => paket.forEach(j => j.gagal(err)));
    }
  },
  setelahTulis(minta, hasil) {
    this.epoch++;
    Object.keys(this.c).forEach(k => {
      this.c[k].basi = true;
    });
    (hasil || []).forEach((r, i) => {
      const q = minta && minta[i];
      if (r && r.ok && q) {
        const k = this.kunci(q[0], q[1]);
        this.c[k] = { d: r.data, t: Date.now(), h: hashData(r.data), basi: false, tulis: false };
        if (q[0] === 'auth.boot') Sesi.terapkanBoot(r.data);
      }
    });
    this.simpanSesi();
  },
  hapusSemua(uid) {
    this.c = {};
    this.inflight = {};
    this.epoch++;
    AppState._renderedSig = {};
    AppState._scrollPos = {};
    try {
      localStorage.removeItem('swr_' + (uid || Sesi.uid));
      sessionStorage.removeItem('swr_' + (uid || Sesi.uid));
    } catch (e) {}
  },
  terapkanPreload(preloadRes) {
    const map = preloadRes && preloadRes.map;
    if (!map || typeof map !== 'object') return;
    const now = Date.now();
    Object.keys(map).forEach(act => {
      const k = this.kunci(act, {});
      this.c[k] = { d: map[act], t: now, h: hashData(map[act]), basi: false, tulis: false };
    });
    this.simpanSesi();
  },
  prefetch(daftar, segera = false) {
    const f = () => {
      daftar.forEach(x => {
        const k = this.kunci(x[0], x[1] || {});
        if (!this.c[k] && !this.inflight[k]) this._jaringan(x[0], x[1] || {}, k, true);
      });
    };
    if (segera) f();
    else if (window.requestIdleCallback) requestIdleCallback(f, { timeout: 2000 });
    else setTimeout(f, 700);
  },
  simpanSesi: debounce(() => {
    const tulisStorage = () => {
      try {
        const o = {};
        Object.keys(Data.c)
          .sort((a, b) => Data.c[b].t - Data.c[a].t)
          .slice(0, 24)
          .forEach(k => { o[k] = Data.c[k]; });
        localStorage.setItem('swr_' + Sesi.uid, JSON.stringify(o));
      } catch (e) {}
    };
    if (window.requestIdleCallback) requestIdleCallback(tulisStorage, { timeout: 1500 });
    else tulisStorage();
  }, 600),
  pulihkanSesi() {
    try {
      const raw = localStorage.getItem('swr_' + Sesi.uid) || sessionStorage.getItem('swr_' + Sesi.uid) || '{}';
      const o = JSON.parse(raw);
      Object.keys(o).forEach(k => {
        o[k].basi = true;
        Data.c[k] = o[k];
      });
    } catch (e) {}
  }
};

function Q(a, p, o) { return Data.ambil(a, p, o); }
function T(a, p, o) { return API.panggil(a, p, o); }

// ============================================================================
// 4. ROUTER INSTAN (0ms NAVIGASI SPA) + PREFETCH NIAT
// ============================================================================

const PAGE_LOADERS = {
  dashboard: () => [['dash.data', {}]],
  pengajuan: () => [['pengajuan.context', {}]],
  antrean: () => [['antrean.list', {}]],
  master: () => [['master.list', {}]],
  laporan: () => AppState.boot?.me?.role === 'Admin SHE' ? [['laporan.data', {}]] : [],
  karyawan: () => AppState.boot?.me?.role === 'Admin SHE' ? [['karyawan.list', {}]] : [],
  pengguna: () => AppState.boot?.me?.role === 'Admin SHE' ? [['users.list', {}]] : [],
  pengaturan: () => AppState.boot?.me?.role === 'Admin SHE' ? [['settings.get', {}]] : []
};

const segarkanDiam = debounce(() => {
  renderSection(AppState.currentPage, { silent: true, fromSwr: true });
}, 120);

function getSectionSignature_(pageId, hashes) {
  const hPart = (hashes || []).join(',');
  if (pageId === 'dashboard') return `${hPart}|${AppState.dashChartMode}`;
  if (pageId === 'pengajuan') return `${hPart}|${AppState.draftRequest ? AppState.draftRequest.jenis_pengajuan : ''}`;
  if (pageId === 'antrean') return `${hPart}|${AppState.antreanFilter.status}|${AppState.antreanFilter.dept}|${AppState.antreanFilter.source || 'Semua'}|${AppState.searchQuery}`;
  if (pageId === 'master') return `${hPart}|${AppState.masterTab}|${AppState.masterCat}|${AppState.searchQuery}`;
  if (pageId === 'laporan') return `${hPart}|${JSON.stringify(AppState.laporanFilter)}|${AppState.searchQuery}`;
  if (pageId === 'karyawan') return `${hPart}|${AppState.empFilterDept}|${AppState.searchQuery}`;
  if (pageId === 'pengguna') return `${hPart}|${AppState.userFilterDept}|${AppState.searchQuery}`;
  if (pageId === 'pengaturan') return `${hPart}|${AppState.migrationPreview ? '1' : '0'}`;
  return hPart;
}

function navigateTo(pageId, opts = {}) {
  if (!Sesi.token) return showLoginView();
  if (['laporan', 'karyawan', 'pengguna', 'pengaturan'].includes(pageId) && AppState.boot?.me?.role !== 'Admin SHE') {
    pageId = 'dashboard';
  }
  const prevPage = AppState.currentPage;
  if (prevPage && prevPage !== pageId) {
    AppState._scrollPos[prevPage] = window.scrollY || 0;
  }
  AppState.currentPage = pageId;

  const target = document.getElementById('sec-' + pageId);
  if (prevPage !== pageId || (target && target.classList.contains('d-none'))) {
    document.querySelectorAll('.spa-section').forEach(s => {
      if (s !== target) s.classList.add('d-none');
    });
    if (target) target.classList.remove('d-none');
    document.querySelectorAll('[data-nav]').forEach(el => {
      el.classList.toggle('active', el.dataset.nav === pageId);
    });
    const activeRailBtn = document.querySelector(`#railNavContainer [data-nav="${pageId}"]`);
    if (activeRailBtn && activeRailBtn.scrollIntoView) {
      activeRailBtn.scrollIntoView({ block: 'nearest' });
    }
    const savedY = AppState._scrollPos[pageId] || 0;
    if (window.scrollY !== savedY) window.scrollTo(0, savedY);
  }

  renderSection(pageId, Object.assign({ fromNav: true }, opts));
}

function forceRefreshCurrent() {
  // Tandai seluruh cache lokal basi & paksa sinkronisasi data terbaru (termasuk Database Karyawan dari Spreadsheet)
  Object.keys(Data.c).forEach(k => { Data.c[k].basi = true; Data.c[k].tulis = true; });
  AppState._renderedSig = {};
  renderSection(AppState.currentPage, { paksa: true });
  if (AppState.currentPage !== 'pengajuan') {
    Q('pengajuan.context', {}, { paksa: true }).catch(() => {});
  }
  if (AppState.boot?.me?.role === 'Admin SHE' && AppState.currentPage !== 'karyawan') {
    Q('karyawan.list', {}, { paksa: true }).catch(() => {});
  }
  showToast('Menyegarkan seluruh data terbaru dari Spreadsheet...', 'info');
}

function renderSection(pageId, opts = {}) {
  const seq = ++AppState.navSeq;
  const el = document.getElementById('sec-' + pageId);
  if (!el) return;

  const queries = (PAGE_LOADERS[pageId] ? PAGE_LOADERS[pageId]() : []);
  if (!queries.length) {
    drawSectionContent(pageId, el, []);
    return;
  }

  // Fast-path sinkron 0ms apabila seluruh query tersedia di cache RAM
  if (!opts.paksa) {
    const syncHits = queries.map(q => Data.ambilSync(q[0], q[1]));
    if (syncHits.every(h => h.hit)) {
      el.classList.remove('is-reloading');
      const sig = getSectionSignature_(pageId, syncHits.map(h => h.h));
      const canSkipRedraw = (opts.fromNav || opts.fromSwr) && el.innerHTML.trim() && AppState._renderedSig[pageId] === sig;
      if (!canSkipRedraw) {
        drawSectionContent(pageId, el, syncHits.map(h => h.d));
        AppState._renderedSig[pageId] = sig;
      }
      return;
    }
  }

  let skelTimer = null;
  if (!opts.silent && opts.paksa) {
    if (el.innerHTML.trim()) el.classList.add('is-reloading');
    else {
      skelTimer = setTimeout(() => {
        if (seq === AppState.navSeq) el.innerHTML = buildSkeletonHtml();
      }, 180);
    }
  } else if (!opts.silent && !el.innerHTML.trim()) {
    skelTimer = setTimeout(() => {
      if (seq === AppState.navSeq) el.innerHTML = buildSkeletonHtml();
    }, 180);
  }

  Promise.all(queries.map(q => Q(q[0], q[1], { paksa: !!opts.paksa })))
    .then(results => {
      clearTimeout(skelTimer);
      el.classList.remove('is-reloading');
      if (seq !== AppState.navSeq) return;
      const sig = getSectionSignature_(pageId, results.map(r => hashData(r)));
      if ((opts.fromNav || opts.fromSwr) && el.innerHTML.trim() && AppState._renderedSig[pageId] === sig) {
        return;
      }
      drawSectionContent(pageId, el, results);
      AppState._renderedSig[pageId] = sig;
    })
    .catch(err => {
      clearTimeout(skelTimer);
      el.classList.remove('is-reloading');
      if (seq !== AppState.navSeq) return;
      el.innerHTML = `<div class="bento-card"><p style="color:var(--color-danger);margin:0;">${esc(err.message)}</p></div>`;
    });
}

function drawSectionContent(pageId, el, results) {
  if (pageId === 'dashboard') renderDashboard(el, results[0]);
  else if (pageId === 'pengajuan') renderPengajuan(el, results[0]);
  else if (pageId === 'antrean') renderAntrean(el, results[0]);
  else if (pageId === 'master') renderMaster(el, results[0]);
  else if (pageId === 'laporan') renderLaporan(el, results[0]);
  else if (pageId === 'karyawan') renderKaryawan(el, results[0]);
  else if (pageId === 'pengguna') renderPengguna(el, results[0]);
  else if (pageId === 'pengaturan') renderPengaturan(el, results[0]);
}

function buildSkeletonHtml() {
  return `
    <div class="bento-grid">
      <div class="col-3 skeleton-box" style="height:140px;"></div>
      <div class="col-3 skeleton-box" style="height:140px;"></div>
      <div class="col-3 skeleton-box" style="height:140px;"></div>
      <div class="col-3 skeleton-box" style="height:140px;"></div>
      <div class="col-8 skeleton-box" style="height:260px;"></div>
      <div class="col-4 skeleton-box" style="height:260px;"></div>
    </div>`;
}

// Prefetch Niat (Hover / Touch / Focus pada tombol navigasi)
const _lastIntent = {};
['mouseover', 'touchstart', 'focusin'].forEach(ev => {
  document.addEventListener(ev, e => {
    const btn = e.target.closest && e.target.closest('[data-nav]');
    if (!btn) return;
    const id = btn.dataset.nav;
    const loader = PAGE_LOADERS[id];
    if (!loader || Date.now() - (_lastIntent[id] || 0) < 25000) return;
    _lastIntent[id] = Date.now();
    const qs = loader();
    if (qs.length) Data.prefetch(qs, true);
  }, { passive: true });
});

// ============================================================================
// 5. AUTENTIKASI, LOGIN, LOGOUT & SHELL HEADER/NAV
// ============================================================================

function showLandingView() {
  document.body.classList.remove('pwa-in-app');
  document.getElementById('view-landing')?.classList.remove('d-none');
  document.getElementById('view-login')?.classList.add('d-none');
  document.getElementById('view-app')?.classList.add('d-none');
  window.scrollTo(0, 0);
}

function scrollToLandingSection(id) {
  const target = document.getElementById(id);
  if (target) target.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function showLoginView() {
  document.body.classList.remove('pwa-in-app');
  document.getElementById('view-landing')?.classList.add('d-none');
  document.getElementById('view-login')?.classList.remove('d-none');
  document.getElementById('view-app')?.classList.add('d-none');
  window.scrollTo(0, 0);
}

function showAppView() {
  document.body.classList.add('pwa-in-app');
  document.getElementById('view-landing')?.classList.add('d-none');
  document.getElementById('view-login')?.classList.add('d-none');
  document.getElementById('view-app')?.classList.remove('d-none');
}

function togglePasswordVisibility(inputId, btn) {
  const inp = document.getElementById(inputId);
  if (!inp) return;
  const isPass = inp.type === 'password';
  inp.type = isPass ? 'text' : 'password';
  btn.setAttribute('aria-label', isPass ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi');
}

function openHelpLoginModal() {
  document.getElementById('formModalTitle').textContent = 'Bantuan Akses Login';
  document.getElementById('formModalBody').innerHTML = `
    <p style="margin-top:0;">Untuk mendapatkan akun baru atau mengatur ulang kata sandi:</p>
    <ul style="padding-left:18px;margin-bottom:16px;">
      <li>Hubungi <strong>Admin SHE</strong> di departemen Anda untuk pembuatan atau reset akun pada menu Manajemen Pengguna.</li>
      <li>Pastikan username/email dan kata sandi dimasukkan dengan benar sesuai yang diberikan oleh Admin SHE.</li>
    </ul>
    <div style="text-align:right;">
      <button type="button" class="btn btn-primary" onclick="closeModal('formModal')">Mengerti</button>
    </div>`;
  openModal('formModal');
}

function handleLoginSubmit(e) {
  e.preventDefault();
  const uname = document.getElementById('loginUsername').value.trim();
  const pass = document.getElementById('loginPassword').value;
  const errBox = document.getElementById('loginErrorBox');
  const btn = document.getElementById('btnLoginSubmit');
  errBox.classList.add('d-none');

  if (!uname || !pass) {
    errBox.textContent = 'Username/Email dan kata sandi wajib diisi.';
    errBox.classList.remove('d-none');
    return;
  }

  btn.disabled = true;
  btn.innerHTML = '<span>Memverifikasi...</span>';

  Data.hapusSemua();
  // Login + Boot + Dashboard + Preload Seluruh Menu dalam 1 panggilan tunggal (Instant UX)
  T('auth.login', { username: uname, password: pass }, {
    lengkap: true,
    sesudah: [['auth.boot', {}], ['dash.data', {}], ['app.preloadAll', {}]]
  }).then(res => {
    btn.disabled = false;
    btn.innerHTML = `<span>Masuk ke Sistem</span>${ico('shield', 18)}`;
    Sesi.simpan(res.data.token, res.data.me);

    const bootRes = res.sesudah && res.sesudah[0];
    const dashRes = res.sesudah && res.sesudah[1];
    const preloadRes = res.sesudah && res.sesudah[2];
    if (dashRes && dashRes.ok) {
      Data.c[Data.kunci('dash.data', {})] = { d: dashRes.data, t: Date.now(), h: hashData(dashRes.data), basi: false, tulis: false };
    }
    if (preloadRes && preloadRes.ok) {
      Data.terapkanPreload(preloadRes.data);
    }
    if (bootRes && bootRes.ok) {
      Sesi.terapkanBoot(bootRes.data);
      enterWorkspace();
    } else {
      Q('auth.boot', {}).then(b => { Sesi.terapkanBoot(b); enterWorkspace(); });
    }
  }).catch(err => {
    btn.disabled = false;
    btn.innerHTML = `<span>Masuk ke Sistem</span><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M5 12h14"/><path d="m12 5 7 7-7 7"/></svg>`;
    errBox.textContent = err.message || 'Gagal masuk.';
    errBox.classList.remove('d-none');
  });
}

function schedulePreRenderSections() {
  const roleMenus = (AppState.boot?.me?.role === 'Admin SHE')
    ? ['pengajuan', 'antrean', 'master', 'laporan', 'karyawan', 'pengguna', 'pengaturan']
    : ['pengajuan', 'antrean', 'master'];
  const queue = roleMenus.filter(id => {
    if (id === AppState.currentPage) return false;
    const sec = document.getElementById('sec-' + id);
    const qs = PAGE_LOADERS[id] ? PAGE_LOADERS[id]() : [];
    return sec && !sec.innerHTML.trim() && qs.length && qs.every(q => Data.c[Data.kunci(q[0], q[1])]);
  });
  const step = () => {
    if (!queue.length || !Sesi.token) return;
    const nextId = queue.shift();
    const el = document.getElementById('sec-' + nextId);
    const qs = PAGE_LOADERS[nextId] ? PAGE_LOADERS[nextId]() : [];
    if (el && !el.innerHTML.trim() && qs.every(q => Data.c[Data.kunci(q[0], q[1])])) {
      const results = qs.map(q => Data.c[Data.kunci(q[0], q[1])].d);
      const hashes = qs.map(q => Data.c[Data.kunci(q[0], q[1])].h);
      drawSectionContent(nextId, el, results);
      AppState._renderedSig[nextId] = getSectionSignature_(nextId, hashes);
    }
    if (queue.length) {
      if (window.requestIdleCallback) requestIdleCallback(step, { timeout: 600 });
      else setTimeout(step, 28);
    }
  };
  if (queue.length) {
    if (window.requestIdleCallback) requestIdleCallback(step, { timeout: 400 });
    else setTimeout(step, 35);
  }
}

function enterWorkspace() {
  showAppView();
  document.getElementById('loginPassword').value = '';
  navigateTo('dashboard');

  const roleMenus = (AppState.boot?.me?.role === 'Admin SHE')
    ? ['pengajuan', 'antrean', 'master', 'laporan', 'karyawan', 'pengguna', 'pengaturan']
    : ['pengajuan', 'antrean', 'master'];
  const missingQueries = roleMenus.reduce((acc, id) => {
    return PAGE_LOADERS[id] ? acc.concat(PAGE_LOADERS[id]()) : acc;
  }, []).filter(x => !Data.c[Data.kunci(x[0], x[1] || {})]);

  if (missingQueries.length) {
    API.panggil('app.preloadAll', {}, { diam: true }).then(res => {
      Data.terapkanPreload(res);
      schedulePreRenderSections();
    }).catch(() => {});
  } else {
    schedulePreRenderSections();
  }
}

function handleLogout() {
  Sesi.hapus();
  showLoginView();
  showToast('Anda telah keluar dari sistem.', 'info');
}

function renderShellHeaderAndNav() {
  const b = AppState.boot;
  if (!b || !b.me) return;
  const me = b.me;
  const isAdmin = me.role === 'Admin SHE';

  document.getElementById('headerGreeting').textContent = `Hello, ${me.nama_lengkap.split(' ')[0]}!`;
  const roleBadge = document.getElementById('headerRoleBadge');
  roleBadge.textContent = isAdmin ? 'Admin SHE' : `${me.department}`;
  document.getElementById('headerSubtitle').textContent = isAdmin
    ? 'Pantau ketersediaan, distribusi, dan kepatuhan APD seluruh plant secara real-time.'
    : `Portal pengajuan & pemantauan APD Department ${me.department}.`;
  document.getElementById('headerAvatarInitials').textContent = initials(me.nama_lengkap);

  const badges = b.badges || {};
  const hasNotif = (badges.lowStock || 0) > 0 || (badges.menunggu || 0) > 0 || (badges.disetujui || 0) > 0;
  document.getElementById('headerNotifDot').classList.toggle('d-none', !hasNotif);

  // Desktop Rail Nav (dengan label menu & scrollable jika daftar panjang)
  const rail = document.getElementById('railNavContainer');
  rail.innerHTML = (b.menu || []).map(m => {
    const activeCls = AppState.currentPage === m.id ? 'active' : '';
    const dot = m.badge > 0 ? `<span class="rail-badge-dot">${m.badge > 99 ? '99+' : m.badge}</span>` : '';
    return `<button type="button" class="rail-btn ${activeCls}" data-nav="${m.id}" onclick="navigateTo('${m.id}')" aria-label="${esc(m.label)}" title="${esc(m.label)}">${ico(m.id, 20)}<span class="rail-label">${esc(m.label)}</span>${dot}</button>`;
  }).join('');

  document.getElementById('railSettingsBtn')?.classList.toggle('d-none', !isAdmin);

  // Mobile Bottom Nav (maks 5 menu utama agar ergonomis)
  const mobNav = document.getElementById('mobileBottomNav');
  const mobMenus = (b.menu || []).slice(0, 5);
  mobNav.innerHTML = mobMenus.map(m => {
    const activeCls = AppState.currentPage === m.id ? 'active' : '';
    const dot = m.badge > 0 ? `<span class="mob-nav-badge"></span>` : '';
    return `<button type="button" class="mob-nav-btn ${activeCls}" data-nav="${m.id}" onclick="navigateTo('${m.id}')" aria-label="${esc(m.label)}">${ico(m.id, 20)}<span>${esc(m.mobileLabel)}</span>${dot}</button>`;
  }).join('');
}

function handleAvatarClick() {
  const me = AppState.boot?.me;
  if (!me) return;
  if (me.role === 'Admin SHE') {
    navigateTo('pengaturan');
    return;
  }
  document.getElementById('formModalTitle').textContent = 'Informasi Akun Aktif';
  document.getElementById('formModalBody').innerHTML = `
    <div style="display:flex;align-items:center;gap:14px;padding:12px 14px;border-radius:14px;background:var(--bg-surface-alt);margin-bottom:16px;">
      <div class="avatar-btn" style="width:48px;height:48px;font-size:16px;">${esc(initials(me.nama_lengkap))}</div>
      <div>
        <div style="font-weight:700;font-size:15px;">${esc(me.nama_lengkap)}</div>
        <div style="font-size:12.5px;color:var(--text-muted);">NIK: ${esc(me.nik || '-')} • ${esc(me.jabatan || '-')}</div>
        <div style="font-size:12px;color:var(--color-primary);font-weight:600;">Department ${esc(me.department)}</div>
      </div>
    </div>
    <div style="display:flex;justify-content:flex-end;gap:10px;">
      <button type="button" class="btn btn-secondary" onclick="closeModal('formModal')">Tutup</button>
      <button type="button" class="btn btn-danger" onclick="closeModal('formModal');handleLogout()">Keluar</button>
    </div>`;
  openModal('formModal');
}

function handleGlobalSearch(e) {
  e.preventDefault();
  AppState.searchQuery = document.getElementById('globalSearchInput').value.trim();
  const page = AppState.currentPage;
  const isAdmin = AppState.boot?.me?.role === 'Admin SHE';
  if (['antrean', 'master', 'laporan', 'karyawan', 'pengguna'].includes(page)) {
    renderSection(page, { silent: true });
  } else {
    navigateTo(isAdmin ? 'laporan' : 'antrean');
  }
}

// ============================================================================
// 6. MODUL 1: DASHBOARD BENTO-GRID & GRAFIK SVG INTERAKTIF
// ============================================================================

function renderDashboard(el, d) {
  if (!d) return;
  const k = d.kpi || {};
  const isAdmin = AppState.boot?.me?.role === 'Admin SHE';
  const mode = AppState.dashChartMode;

  el.innerHTML = `
    <div class="bento-grid">
      <!-- 4 KPI Cards -->
      <div class="col-3 bento-card kpi-card">
        <div class="kpi-top">
          <div>
            <div class="kpi-label">Total Stok APD</div>
            <div class="kpi-val-row"><span class="kpi-value tabular">${fmtNum(k.totalStok)}</span><span class="kpi-unit">Unit</span></div>
          </div>
          <div class="kpi-icon-circle">${ico('master', 20)}</div>
        </div>
        <div class="kpi-bottom">
          <span class="badge-pill badge-mint">${k.safePct}% Stok Aman</span>
          ${renderMiniSparkBars([35, 55, 45, 78, 65, 92])}
        </div>
      </div>

      <div class="col-3 bento-card kpi-card" style="cursor:pointer;" onclick="AppState.antreanFilter.status='Menunggu';navigateTo('antrean');">
        <div class="kpi-top">
          <div>
            <div class="kpi-label">Menunggu Persetujuan</div>
            <div class="kpi-val-row"><span class="kpi-value tabular">${fmtNum(k.menunggu)}</span><span class="kpi-unit">Pengajuan</span></div>
          </div>
          <div class="kpi-icon-circle">${ico('clock', 20)}</div>
        </div>
        <div class="kpi-bottom">
          <span class="badge-pill ${k.menunggu > 0 ? 'badge-warn' : 'badge-mint'}">${k.menunggu > 0 ? 'Perlu Tinjauan' : 'Antrean Bersih'}</span>
          ${renderMiniSparkLine([20, 38, 32, 56, 48, 66])}
        </div>
      </div>

      <div class="col-3 bento-card kpi-card" style="cursor:pointer;" onclick="navigateTo('master')">
        <div class="kpi-top">
          <div>
            <div class="kpi-label">Stok Menipis (Alert)</div>
            <div class="kpi-val-row"><span class="kpi-value tabular ${k.lowStockCount > 0 ? 'danger' : ''}">${fmtNum(k.lowStockCount)}</span><span class="kpi-unit">Item</span></div>
          </div>
          <div class="kpi-icon-circle ${k.lowStockCount > 0 ? 'danger' : ''}">${ico('alert', 20)}</div>
        </div>
        <div class="kpi-bottom">
          <span class="badge-pill ${k.lowStockCount > 0 ? 'badge-danger' : 'badge-mint'}">${k.lowStockCount > 0 ? 'Di Bawah Min. Stok' : 'Semua Aman'}</span>
          <span style="font-size:12px;font-weight:600;color:var(--color-primary);">Kelola →</span>
        </div>
      </div>

      <div class="col-3 bento-card bento-card-highlight kpi-card">
        <div class="kpi-top">
          <div>
            <div class="kpi-label">Terdistribusi Bulan Ini</div>
            <div class="kpi-val-row"><span class="kpi-value tabular">${fmtNum(k.terdistribusiBulanIni)}</span><span class="kpi-unit">Unit</span></div>
          </div>
          <div class="kpi-icon-circle glass">${ico('truck', 20)}</div>
        </div>
        <div class="kpi-bottom">
          <span class="badge-pill badge-glass">${isAdmin ? 'Seluruh Plant' : esc(AppState.boot?.me?.department)}</span>
          ${renderMiniSparkLine([25, 42, 38, 64, 58, 86], '#FFFFFF')}
        </div>
      </div>

      <!-- Main Chart (8 col) + Gauge (4 col) -->
      <div class="col-8 bento-card">
        <div class="card-header-flex">
          <div>
            <h2 class="card-title">Pemakaian APD per Department &amp; Tren Bulanan</h2>
            <p class="card-subtitle">Distribusi unit APD tersalurkan berdasarkan departemen &amp; periode</p>
          </div>
          <div class="pill-tabs">
            <button type="button" class="pill-tab-btn ${mode === 'dept' ? 'active' : ''}" onclick="switchDashChart('dept')">Per Department</button>
            <button type="button" class="pill-tab-btn ${mode === 'trend' ? 'active' : ''}" onclick="switchDashChart('trend')">Tren Bulanan</button>
          </div>
        </div>
        <div id="dashMainChart" class="svg-chart-wrap">
          ${mode === 'dept' ? buildDeptBarSvg(d.deptChart || []) : buildTrendAreaSvg(d.trendChart || [])}
        </div>
      </div>

      <div class="col-4 bento-card" style="display:flex;flex-direction:column;justify-content:space-between;">
        <div class="card-header-flex" style="margin-bottom:8px;">
          <div>
            <h2 class="card-title">Ketersediaan Stok Aman</h2>
            <p class="card-subtitle">Rasio SKU di atas batas minimum</p>
          </div>
          <span class="badge-pill ${k.safePct >= 80 ? 'badge-mint' : 'badge-warn'}">${k.safePct >= 80 ? 'Optimal' : 'Perlu Restock'}</span>
        </div>
        <div style="display:flex;justify-content:center;padding:8px 0;">
          ${buildSemiGaugeSvg(k.safePct || 0)}
        </div>
        <div class="alert-tile" style="margin-bottom:0;cursor:pointer;" onclick="${isAdmin ? "AppState.laporanFilter.due='soon';navigateTo('laporan');" : "AppState.antreanFilter.status='Selesai';navigateTo('antrean');"}">
          <div style="display:flex;align-items:center;gap:10px;">
            <span class="kpi-icon-circle" style="width:36px;height:36px;">${ico('clock', 17)}</span>
            <div>
              <div style="font-size:13px;font-weight:600;">Jatuh Tempo Penggantian</div>
              <div style="font-size:12px;color:var(--text-muted);">Dalam 14 hari ke depan</div>
            </div>
          </div>
          <strong class="tabular" style="font-size:15px;">${fmtNum(k.dueSoonCount)} Unit</strong>
        </div>
      </div>

      <!-- Recent Activities (7 col) + Priority Alerts (5 col) -->
      <div class="col-7 bento-card">
        <div class="card-header-flex">
          <div>
            <h2 class="card-title">Aktivitas Pengajuan Terbaru</h2>
            <p class="card-subtitle">Permintaan APD terbaru &amp; status persetujuan</p>
          </div>
          <button type="button" class="btn btn-sm btn-secondary" onclick="navigateTo('antrean')">Lihat Semua</button>
        </div>
        <div>
          ${(d.recentActivities || []).length ? d.recentActivities.map(a => `
            <div class="activity-row">
              <div style="display:flex;align-items:center;gap:12px;min-width:0;">
                <div class="avatar-sm">${esc(initials(a.nama_pemohon))}</div>
                <div style="min-width:0;">
                  <div style="font-weight:600;font-size:14px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${esc(a.nama_pemohon)}</div>
                  <div style="font-size:12px;color:var(--text-muted);">${esc(a.department)} • <span class="badge-pill badge-neutral" style="padding:2px 8px;">${a.total_jenis_apd} Item (${a.total_qty} Unit)</span></div>
                </div>
              </div>
              <div style="display:flex;align-items:center;gap:8px;">
                ${statusPillHtml(a.status)}
              </div>
            </div>
          `).join('') : '<p style="color:var(--text-muted);margin:12px 0;">Belum ada aktivitas pengajuan.</p>'}
        </div>
      </div>

      <div class="col-5 bento-card" style="display:flex;flex-direction:column;justify-content:space-between;">
        <div>
          <div class="card-header-flex">
            <div>
              <h2 class="card-title">Peringatan Stok &amp; Jatuh Tempo</h2>
              <p class="card-subtitle">Item prioritas yang memerlukan tindak lanjut</p>
            </div>
            <span style="color:var(--color-danger);">${ico('alert', 20)}</span>
          </div>
          <div>
            ${(d.priorityAlerts || []).length ? d.priorityAlerts.map(al => `
              <div class="alert-tile">
                <div style="min-width:0;">
                  <div style="font-weight:600;font-size:13.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${esc(al.title)}</div>
                  <div style="font-size:12px;color:var(--text-muted);">${esc(al.subtitle)}</div>
                </div>
                <span class="badge-pill ${al.severity === 'Kritis' || al.severity === 'Lewat Tempo' ? 'badge-danger' : 'badge-warn'}">${esc(al.severity)}</span>
              </div>
            `).join('') : '<div class="alert-tile"><span>Semua stok &amp; masa pakai APD dalam kondisi aman.</span><span class="badge-pill badge-mint">Aman</span></div>'}
          </div>
        </div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-top:14px;">
          <button type="button" class="btn btn-primary" onclick="navigateTo('pengajuan')">${ico('plus', 17)} Ajukan APD</button>
          <button type="button" class="btn btn-secondary" onclick="navigateTo('antrean')">${isAdmin ? 'Lihat Antrean' : 'Cek Riwayat'}</button>
        </div>
      </div>
    </div>`;
}

function switchDashChart(mode) {
  AppState.dashChartMode = mode;
  renderSection('dashboard', { silent: true });
}

function renderMiniSparkBars(vals) {
  const bars = vals.map((v, i) => {
    const h = Math.max(6, Math.round((v / 100) * 26));
    const fill = i % 2 === 0 ? 'var(--color-primary)' : 'var(--color-secondary)';
    return `<rect x="${i * 9}" y="${28 - h}" width="5" height="${h}" rx="2.5" fill="${fill}"/>`;
  }).join('');
  return `<svg width="52" height="28" viewBox="0 0 52 28" aria-hidden="true">${bars}</svg>`;
}

function renderMiniSparkLine(vals, stroke = 'var(--color-primary)') {
  const pts = vals.map((v, i) => `${i * 11},${26 - Math.round((v / 100) * 22)}`).join(' ');
  return `<svg width="58" height="28" viewBox="0 0 58 28" aria-hidden="true"><polyline fill="none" stroke="${stroke}" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" points="${pts}"/></svg>`;
}

function buildDeptBarSvg(items) {
  const maxVal = Math.max(10, ...items.map(x => Number(x.value || 0)));
  const w = 620, h = 210, padL = 24, padB = 34, chartH = 148;
  const colW = (w - padL * 2) / Math.max(1, items.length);
  const bars = items.map((it, idx) => {
    const val = Number(it.value || 0);
    const barH = Math.max(8, Math.round((val / maxVal) * chartH));
    const x = padL + idx * colW + (colW - 34) / 2;
    const y = 20 + (chartH - barH);
    const fill = idx % 2 === 0 ? 'var(--color-primary)' : 'var(--color-secondary)';
    return `
      <g class="chart-bar-grp" onmousemove="showChartTip(event, '${esc(it.label)}: ${val} Unit')" onmouseleave="hideChartTip(event)">
        <rect x="${x}" y="${y}" width="34" height="${barH}" rx="10" fill="${fill}" style="cursor:pointer;transition:opacity 0.15s;"/>
        <text x="${x + 17}" y="${y - 6}" text-anchor="middle" font-size="11" font-weight="600" fill="var(--text-muted)">${val}</text>
        <text x="${x + 17}" y="${h - 10}" text-anchor="middle" font-size="11.5" font-weight="600" fill="var(--text-secondary)">${esc(it.label)}</text>
      </g>`;
  }).join('');
  return `
    <div class="chart-tooltip"></div>
    <svg viewBox="0 0 ${w} ${h}" style="width:100%;height:auto;max-height:240px;" role="img" aria-label="Grafik pemakaian APD per department">
      <line x1="${padL}" y1="168" x2="${w - padL}" y2="168" stroke="var(--border-color)" stroke-width="1"/>
      ${bars}
    </svg>`;
}

function buildTrendAreaSvg(items) {
  if (!items.length) return '';
  const maxVal = Math.max(10, ...items.map(x => Number(x.qty || 0)));
  const w = 620, h = 210, padL = 32, padR = 32, topY = 26, baseY = 168;
  const step = (w - padL - padR) / Math.max(1, items.length - 1);
  const pts = items.map((it, i) => {
    const x = padL + i * step;
    const y = baseY - Math.round((Number(it.qty || 0) / maxVal) * (baseY - topY));
    return { x, y, it };
  });
  const lineD = pts.map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x},${p.y}`).join(' ');
  const areaD = `${lineD} L${pts[pts.length - 1].x},${baseY} L${pts[0].x},${baseY} Z`;
  const dots = pts.map(p => `
    <g onmousemove="showChartTip(event, '${esc(p.it.label)}: ${p.it.qty} Unit (${p.it.req} Pengajuan)')" onmouseleave="hideChartTip(event)">
      <circle cx="${p.x}" cy="${p.y}" r="5.5" fill="var(--bg-surface)" stroke="var(--color-primary)" stroke-width="3" style="cursor:pointer;"/>
      <text x="${p.x}" y="${h - 10}" text-anchor="middle" font-size="11.5" font-weight="600" fill="var(--text-secondary)">${esc(p.it.label)}</text>
    </g>`).join('');

  return `
    <div class="chart-tooltip"></div>
    <svg viewBox="0 0 ${w} ${h}" style="width:100%;height:auto;max-height:240px;" role="img" aria-label="Grafik tren bulanan distribusi APD">
      <defs>
        <linearGradient id="areaMintGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#8EB69B" stop-opacity="0.42"/>
          <stop offset="100%" stop-color="#8EB69B" stop-opacity="0.02"/>
        </linearGradient>
      </defs>
      <path d="${areaD}" fill="url(#areaMintGrad)"/>
      <path d="${lineD}" fill="none" stroke="var(--color-primary)" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>
      <line x1="${padL}" y1="${baseY}" x2="${w - padR}" y2="${baseY}" stroke="var(--border-color)" stroke-width="1"/>
      ${dots}
    </svg>`;
}

function buildSemiGaugeSvg(pct) {
  const clamped = Math.max(0, Math.min(100, Number(pct || 0)));
  const r = 74, cx = 100, cy = 94;
  const circ = Math.PI * r;
  const dash = (clamped / 100) * circ;
  return `
    <svg width="200" height="122" viewBox="0 0 200 122" role="img" aria-label="Ketersediaan stok aman ${clamped} persen">
      <path d="M ${cx - r} ${cy} A ${r} ${r} 0 0 1 ${cx + r} ${cy}" fill="none" stroke="var(--bg-muted-pill)" stroke-width="16" stroke-linecap="round"/>
      <path d="M ${cx - r} ${cy} A ${r} ${r} 0 0 1 ${cx + r} ${cy}" fill="none" stroke="var(--color-primary)" stroke-width="16" stroke-linecap="round" stroke-dasharray="${dash} ${circ}"/>
      <text x="${cx}" y="${cy - 14}" text-anchor="middle" font-family="Plus Jakarta Sans, sans-serif" font-size="28" font-weight="700" fill="var(--text-primary)">${clamped}%</text>
      <text x="${cx}" y="${cy + 6}" text-anchor="middle" font-size="12" font-weight="500" fill="var(--text-muted)">Stok Aman</text>
    </svg>`;
}

function showChartTip(e, text) {
  const wrap = e.currentTarget.closest('.svg-chart-wrap');
  const tip = wrap && wrap.querySelector('.chart-tooltip');
  if (!tip) return;
  const rect = wrap.getBoundingClientRect();
  tip.textContent = text;
  tip.style.left = (e.clientX - rect.left) + 'px';
  tip.style.top = (e.clientY - rect.top - 10) + 'px';
  tip.style.opacity = '1';
}

function hideChartTip(e) {
  const wrap = e.currentTarget.closest('.svg-chart-wrap');
  const tip = wrap && wrap.querySelector('.chart-tooltip');
  if (tip) tip.style.opacity = '0';
}

// ============================================================================
// 7. MODUL 2: FORM PENGAJUAN APD MULTI-ITEM, FOTO KOMPRESI & CEK JATUH TEMPO
// ============================================================================

function initDraftRequest(ctxData) {
  const me = AppState.boot?.me || {};
  const isAdmin = me.role === 'Admin SHE';
  const draftKey = 'apd_draft_' + Sesi.uid;
  if (!AppState.draftRequest) {
    try {
      const saved = localStorage.getItem(draftKey);
      if (saved) AppState.draftRequest = JSON.parse(saved);
    } catch (e) {}
  }
  if (!AppState.draftRequest) {
    const firstMaster = (ctxData.master || []).find(m => Number(m.stok_tersedia || 0) > 0) || (ctxData.master || [])[0];
    AppState.draftRequest = {
      nik_karyawan: me.nik || '',
      nama_pemohon: me.nama_lengkap || '',
      jabatan: me.jabatan || '',
      department: me.department || 'Produksi',
      jenis_pengajuan: 'Baru',
      alasan: '',
      items: [{
        kategori: firstMaster ? firstMaster.kategori : 'Kepala',
        kode_apd: firstMaster ? firstMaster.kode_apd : '',
        jumlah: 1
      }]
    };
  }
  if (!isAdmin && me.department) {
    AppState.draftRequest.department = me.department;
  }
  AppState._pengajuanCtx = ctxData;
}

const saveDraftLocal = debounce(function () {
  try { localStorage.setItem('apd_draft_' + Sesi.uid, JSON.stringify(AppState.draftRequest)); } catch (e) {}
}, 250);

function selectEmployeeFromDb(nikOrQuery) {
  const emps = AppState._pengajuanCtx?.employees || [];
  const q = String(nikOrQuery || '').trim();
  const found = emps.find(e => String(e.nik) === q || `${e.nik} — ${e.nama_lengkap}` === q);
  if (!found) return;
  if (AppState._lastAutoNik === String(found.nik) && document.getElementById('reqNama')?.value === found.nama_lengkap) return;
  AppState._lastAutoNik = String(found.nik);
  const isAdmin = AppState.boot?.me?.role === 'Admin SHE';
  AppState.draftRequest.nik_karyawan = String(found.nik);
  AppState.draftRequest.nama_pemohon = found.nama_lengkap;
  AppState.draftRequest.jabatan = found.jabatan;
  if (isAdmin && found.department) AppState.draftRequest.department = found.department;
  saveDraftLocal();

  const elNik = document.getElementById('reqNik');
  const elNama = document.getElementById('reqNama');
  const elJbt = document.getElementById('reqJabatan');
  const elDept = document.getElementById('reqDept');
  if (elNik) elNik.value = found.nik;
  if (elNama) elNama.value = found.nama_lengkap;
  if (elJbt) elJbt.value = found.jabatan;
  if (elDept && isAdmin) elDept.value = found.department;
  refreshDueWarnings();
  showToast(`Data ${found.nama_lengkap} (${found.nik}) terisi otomatis.`, 'info');
}

function renderPengajuan(el, ctxData) {
  initDraftRequest(ctxData);
  const d = AppState.draftRequest;
  const me = AppState.boot?.me || {};
  const isAdmin = me.role === 'Admin SHE';
  const master = ctxData.master || [];
  const employees = ctxData.employees || [];

  el.innerHTML = `
    <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;margin-bottom:16px;">
      <div>
        <h2 class="card-title" style="font-size:20px;">Form Pengajuan APD Multi-Item</h2>
        <p class="card-subtitle">${isAdmin ? 'Pilih karyawan atau isi data pengambil untuk mengajukan permintaan APD.' : `Pengajuan APD resmi untuk Department ${esc(me.department)}.`}</p>
      </div>
      <span class="badge-pill badge-mint">${ico('shield', 14)} Standar K3 &amp; Compliance</span>
    </div>

    <form onsubmit="submitPengajuanForm(event)" class="bento-grid">
      <!-- Kolom Kiri: Data Pengambil & Bukti Foto -->
      <div class="col-5 bento-card">
        <div class="card-header-flex">
          <h3 class="card-title">Data Pengambil &amp; Jenis Pengajuan</h3>
        </div>

        <div class="form-group" style="margin-bottom:14px;padding:12px;border-radius:14px;background:var(--bg-surface-alt);border:1px solid var(--border-color);">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:6px;">
            <label class="form-label" for="reqEmpPicker" style="margin:0;">Pilih Cepat dari Database Karyawan (${employees.length})</label>
            <button type="button" class="btn btn-sm btn-secondary" style="min-height:30px;padding:3px 10px;font-size:11.5px;" onclick="syncEmployeesNow()">Segarkan Karyawan</button>
          </div>
          <input class="form-control" id="reqEmpPicker" list="karyawanDatalist" placeholder="Ketik NIK atau nama karyawan untuk isi otomatis..." onchange="selectEmployeeFromDb(this.value)" oninput="selectEmployeeFromDb(this.value)">
          <datalist id="karyawanDatalist">
            ${employees.map(emp => `<option value="${esc(emp.nik)}">${esc(emp.nama_lengkap)} • ${esc(emp.jabatan)} (${esc(emp.department || '-')})</option>`).join('')}
          </datalist>
        </div>

        <div class="form-grid form-grid-2">
          <div class="form-group">
            <label class="form-label" for="reqNik">NIK Karyawan</label>
            <input class="form-control" id="reqNik" value="${esc(d.nik_karyawan)}" oninput="updateDraftField('nik_karyawan', this.value);selectEmployeeFromDb(this.value);debouncedRefreshDueWarnings();" required>
          </div>
          <div class="form-group">
            <label class="form-label" for="reqNama">Nama Pengambil APD</label>
            <input class="form-control" id="reqNama" value="${esc(d.nama_pemohon)}" oninput="updateDraftField('nama_pemohon', this.value)" required>
          </div>
          <div class="form-group">
            <label class="form-label" for="reqJabatan">Jabatan Pengambil</label>
            <input class="form-control" id="reqJabatan" placeholder="Mis. Mekanik, Operator" value="${esc(d.jabatan)}" oninput="updateDraftField('jabatan', this.value)" required>
          </div>
          <div class="form-group">
            <label class="form-label" for="reqDept">Department</label>
            <select class="form-select" id="reqDept" ${isAdmin ? '' : 'disabled'} onchange="updateDraftField('department', this.value)">
              ${renderDeptSelectOptions(d.department)}
            </select>
            ${isAdmin ? renderInlineAddDeptHtml('reqDept', true) : ''}
          </div>
        </div>

        <div class="form-group" style="margin-top:14px;">
          <span class="form-label">Jenis Pengajuan</span>
          <div class="segmented-3">
            ${['Baru', 'Penggantian Rusak', 'Habis Masa Pakai'].map(j => `
              <button type="button" class="seg-btn ${d.jenis_pengajuan === j ? 'active' : ''}" onclick="setJenisPengajuan('${j}')">${j}</button>
            `).join('')}
          </div>
        </div>

        <div class="form-group" style="margin-top:14px;">
          <label class="form-label" for="reqAlasan">Alasan Pengajuan</label>
          <textarea class="form-control" id="reqAlasan" placeholder="Jelaskan kebutuhan atau kondisi kerusakan APD..." oninput="updateDraftField('alasan', this.value)" required>${esc(d.alasan)}</textarea>
        </div>

        <div class="form-group" style="margin-top:14px;">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;">
            <label class="form-label" for="reqPhotoInput">Foto Bukti APD</label>
            <span id="photoRequiredLabel" style="font-size:11.5px;font-weight:600;color:${d.jenis_pengajuan === 'Penggantian Rusak' ? 'var(--color-danger)' : 'var(--text-muted)'};">
              ${d.jenis_pengajuan === 'Penggantian Rusak' ? 'Wajib unggah foto bukti APD rusak' : 'Opsional (kompresi otomatis)'}
            </span>
          </div>
          <div class="dropzone-box" onclick="document.getElementById('reqPhotoInput').click()" ondragover="event.preventDefault();this.classList.add('dragover')" ondragleave="this.classList.remove('dragover')" ondrop="handlePhotoDrop(event)">
            <input type="file" id="reqPhotoInput" accept="image/*" class="d-none" onchange="handlePhotoFileSelect(this.files[0])">
            <div style="color:var(--color-primary);margin-bottom:6px;">${ico('camera', 26)}</div>
            <div style="font-size:13px;font-weight:600;">Klik untuk unggah atau seret foto ke sini</div>
            <div style="font-size:11.5px;color:var(--text-muted);">PNG/JPG — otomatis dikompresi maks. 1024px</div>
            <div id="photoPreviewWrap">
              ${AppState.photoPayload ? `<img src="${AppState.photoPayload.base64}" class="upload-thumb-preview" alt="Pratinjau foto bukti">` : ''}
            </div>
          </div>
        </div>
      </div>

      <!-- Kolom Kanan: Daftar Item APD Multi-Item -->
      <div class="col-7 bento-card" style="display:flex;flex-direction:column;justify-content:space-between;">
        <div>
          <div class="card-header-flex">
            <div>
              <h3 class="card-title">Daftar APD yang Diajukan</h3>
              <p class="card-subtitle">Tambahkan satu atau lebih item APD sesuai kebutuhan pekerjaan.</p>
            </div>
            <button type="button" class="btn btn-sm btn-mint" onclick="addRequestItemRow()">${ico('plus', 16)} Tambah Item APD</button>
          </div>
          <div id="requestItemsContainer">
            ${renderRequestItemRowsHtml(d, master)}
          </div>
        </div>

        <div style="display:flex;justify-content:flex-end;gap:10px;padding-top:16px;border-top:1px solid var(--border-color);margin-top:12px;">
          <button type="button" class="btn btn-secondary" onclick="resetDraftForm()">Reset Form</button>
          <button type="submit" id="btnSubmitPengajuan" class="btn btn-primary">${ico('check', 17)} Kirim Pengajuan</button>
        </div>
      </div>
    </form>`;
}

function renderRequestItemRowsHtml(d, master) {
  const dueMap = AppState._pengajuanCtx?.dueMap || {};
  const today = todayIso();

  return (d.items || []).map((row, idx) => {
    const filteredMaster = master.filter(m => !row.kategori || row.kategori === 'Semua' || m.kategori === row.kategori);
    const listToShow = filteredMaster.length ? filteredMaster : master;
    const selectedItem = listToShow.find(m => m.kode_apd === row.kode_apd) || listToShow[0];
    if (selectedItem && row.kode_apd !== selectedItem.kode_apd) {
      row.kode_apd = selectedItem.kode_apd;
    }
    const stok = selectedItem ? Number(selectedItem.stok_tersedia || 0) : 0;
    const dueKey = `${String(d.nik_karyawan || '').trim()}|${selectedItem ? selectedItem.kode_apd : ''}`;
    const dueInfo = dueMap[dueKey];
    const isBeforeDue = dueInfo && dueInfo.due && dueInfo.due > today;

    return `
      <div class="request-item-card" data-row-idx="${idx}">
        <div class="request-item-grid">
          <div class="form-group">
            <label class="form-label">Kategori</label>
            <select class="form-select" onchange="changeRequestRowCat(${idx}, this.value)">
              <option value="Semua" ${row.kategori === 'Semua' ? 'selected' : ''}>Semua Kategori</option>
              ${KATEGORI_APD.map(c => `<option value="${c}" ${row.kategori === c ? 'selected' : ''}>${c}</option>`).join('')}
            </select>
          </div>
          <div class="form-group">
            <label class="form-label">Item APD</label>
            <select class="form-select" onchange="changeRequestRowItem(${idx}, this.value)">
              ${listToShow.map(m => `<option value="${esc(m.kode_apd)}" ${m.kode_apd === (selectedItem && selectedItem.kode_apd) ? 'selected' : ''}>${esc(m.nama_apd)} (Stok: ${m.stok_tersedia} ${m.satuan})</option>`).join('')}
            </select>
          </div>
          <div style="display:flex;align-items:center;justify-content:flex-end;">
            ${d.items.length > 1 ? `<button type="button" class="btn-ghost-danger" onclick="removeRequestRow(${idx})" aria-label="Hapus baris item">${ico('trash', 18)}</button>` : ''}
          </div>
        </div>

        <div class="request-item-meta">
          <div style="display:flex;flex-wrap:wrap;gap:6px;">
            <span class="badge-pill ${stok > 0 ? 'badge-mint' : 'badge-danger'}">Stok: ${stok} ${esc(selectedItem?.satuan || 'Unit')}</span>
            <span class="badge-pill badge-neutral">Masa Pakai: ${esc(selectedItem?.masa_pakai_standar || '-')}</span>
          </div>
          <div class="qty-stepper">
            <button type="button" class="qty-btn" onclick="stepRequestQty(${idx}, -1)" aria-label="Kurangi jumlah">−</button>
            <input type="number" class="qty-val tabular" min="1" max="${Math.max(1, stok)}" value="${row.jumlah}" onchange="setRequestQty(${idx}, this.value)" aria-label="Jumlah item">
            <button type="button" class="qty-btn" onclick="stepRequestQty(${idx}, 1)" aria-label="Tambah jumlah">+</button>
          </div>
        </div>

        ${isBeforeDue ? `
          <div class="due-warning-box">
            <span style="flex-shrink:0;">${ico('alert', 17)}</span>
            <div>
              <strong>Perhatian Masa Pakai:</strong> NIK ini menerima <strong>${esc(dueInfo.nama_apd)}</strong> pada ${fmtDateShort(dueInfo.lastHandover)} (jatuh tempo berikutnya: <strong>${fmtDateShort(dueInfo.due)}</strong>). Pengajuan sebelum jatuh tempo tetap dapat diproses untuk <em>Penggantian Rusak</em> dengan bukti foto.
            </div>
          </div>` : ''}
      </div>`;
  }).join('');
}

function syncEmployeesNow() {
  renderSection('pengajuan', { paksa: true });
  showToast('Menyinkronkan daftar karyawan dari Spreadsheet...', 'info');
}

function updateDraftField(k, v) {
  if (!AppState.draftRequest) return;
  AppState.draftRequest[k] = v;
  saveDraftLocal();
}

function setJenisPengajuan(j) {
  AppState.draftRequest.jenis_pengajuan = j;
  saveDraftLocal();
  renderSection('pengajuan', { silent: true });
}

function refreshDueWarnings() {
  const box = document.getElementById('requestItemsContainer');
  if (box && AppState._pengajuanCtx) {
    box.innerHTML = renderRequestItemRowsHtml(AppState.draftRequest, AppState._pengajuanCtx.master || []);
  }
}

const debouncedRefreshDueWarnings = debounce(refreshDueWarnings, 220);

function addRequestItemRow() {
  const master = AppState._pengajuanCtx?.master || [];
  const used = new Set(AppState.draftRequest.items.map(i => i.kode_apd));
  const next = master.find(m => !used.has(m.kode_apd)) || master[0];
  if (!next) return showToast('Belum ada item Master APD aktif.', 'warning');
  AppState.draftRequest.items.push({ kategori: next.kategori, kode_apd: next.kode_apd, jumlah: 1 });
  saveDraftLocal();
  refreshDueWarnings();
}

function removeRequestRow(idx) {
  AppState.draftRequest.items.splice(idx, 1);
  saveDraftLocal();
  refreshDueWarnings();
}

function changeRequestRowCat(idx, cat) {
  const master = AppState._pengajuanCtx?.master || [];
  const match = master.find(m => cat === 'Semua' || m.kategori === cat);
  AppState.draftRequest.items[idx].kategori = cat;
  if (match) AppState.draftRequest.items[idx].kode_apd = match.kode_apd;
  saveDraftLocal();
  refreshDueWarnings();
}

function changeRequestRowItem(idx, kode) {
  AppState.draftRequest.items[idx].kode_apd = kode;
  saveDraftLocal();
  refreshDueWarnings();
}

function stepRequestQty(idx, delta) {
  const cur = Number(AppState.draftRequest.items[idx].jumlah || 1);
  setRequestQty(idx, cur + delta);
}

function setRequestQty(idx, val) {
  const row = AppState.draftRequest.items[idx];
  const m = (AppState._pengajuanCtx?.master || []).find(x => x.kode_apd === row.kode_apd);
  const maxStok = m ? Number(m.stok_tersedia || 0) : 999;
  let num = Math.max(1, parseInt(val, 10) || 1);
  if (maxStok > 0 && num > maxStok) {
    num = maxStok;
    showToast(`Maksimal stok tersedia: ${maxStok}`, 'warning');
  }
  row.jumlah = num;
  saveDraftLocal();
  refreshDueWarnings();
}

function handlePhotoDrop(e) {
  e.preventDefault();
  e.currentTarget.classList.remove('dragover');
  if (e.dataTransfer.files && e.dataTransfer.files[0]) handlePhotoFileSelect(e.dataTransfer.files[0]);
}

function handlePhotoFileSelect(file) {
  if (!file || !file.type.startsWith('image/')) {
    return showToast('Pilih berkas gambar JPG/PNG yang valid.', 'warning');
  }
  const reader = new FileReader();
  reader.onload = ev => {
    const img = new Image();
    img.onload = () => {
      const maxW = 1024;
      let w = img.width, h = img.height;
      if (w > maxW) {
        h = Math.round((h * maxW) / w);
        w = maxW;
      }
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      canvas.getContext('2d').drawImage(img, 0, 0, w, h);
      const compressed = canvas.toDataURL('image/jpeg', 0.75);
      AppState.photoPayload = { base64: compressed, name: file.name.replace(/\.[^.]+$/, '.jpg') };
      const wrap = document.getElementById('photoPreviewWrap');
      if (wrap) wrap.innerHTML = `<img src="${compressed}" class="upload-thumb-preview" alt="Pratinjau foto bukti">`;
      showToast('Foto bukti siap & dikompresi otomatis.', 'success');
    };
    img.src = ev.target.result;
  };
  reader.readAsDataURL(file);
}

function resetDraftForm() {
  localStorage.removeItem('apd_draft_' + Sesi.uid);
  AppState.draftRequest = null;
  AppState.photoPayload = null;
  AppState._lastAutoNik = '';
  renderSection('pengajuan', { silent: true });
}

function submitPengajuanForm(e) {
  e.preventDefault();
  const d = AppState.draftRequest;
  const master = AppState._pengajuanCtx?.master || [];
  const seen = new Set();
  for (const it of d.items) {
    if (!it.kode_apd) return showToast('Pilih item APD pada semua baris.', 'warning');
    if (seen.has(it.kode_apd)) return showToast('Terdapat item APD duplikat. Cukup ubah jumlahnya.', 'warning');
    seen.add(it.kode_apd);
    const m = master.find(x => x.kode_apd === it.kode_apd);
    const stok = m ? Number(m.stok_tersedia || 0) : 0;
    if (stok <= 0 || Number(it.jumlah) > stok) {
      return showToast(`Stok ${m ? m.nama_apd : it.kode_apd} tidak mencukupi (tersisa ${stok}).`, 'danger');
    }
  }
  if (d.jenis_pengajuan === 'Penggantian Rusak' && !AppState.photoPayload) {
    return showToast('Penggantian APD rusak wajib mengunggah foto bukti.', 'danger');
  }

  const btn = document.getElementById('btnSubmitPengajuan');
  btn.disabled = true;
  btn.innerHTML = '<span>Mengirim Pengajuan...</span>';

  const payload = Object.assign({}, d, {
    photoBase64: AppState.photoPayload ? AppState.photoPayload.base64 : '',
    photoName: AppState.photoPayload ? AppState.photoPayload.name : ''
  });

  T('pengajuan.submit', payload, {
    sesudah: [['auth.boot', {}], ['dash.data', {}], ['antrean.list', {}]]
  }).then(res => {
    showToast(`Pengajuan ${res.id_pengajuan} berhasil dikirim!`, 'success');
    localStorage.removeItem('apd_draft_' + Sesi.uid);
    AppState.draftRequest = null;
    AppState.photoPayload = null;
    AppState.antreanFilter.status = 'Menunggu';
    navigateTo('antrean');
  }).catch(err => {
    btn.disabled = false;
    btn.innerHTML = `${ico('check', 17)} Kirim Pengajuan`;
    showToast(err.message, 'danger');
  });
}

// ============================================================================
// 8. MODUL 3: ANTREAN PERSETUJUAN, SERAH TERIMA & JATUH TEMPO APD
// ============================================================================

function renderAntrean(el, data) {
  const allReqs = (data && data.requests) || [];
  const isAdmin = AppState.boot?.me?.role === 'Admin SHE';
  const f = AppState.antreanFilter;
  const q = AppState.searchQuery.toLowerCase();
  AppState._antreanRequests = allReqs;

  const counts = { Menunggu: 0, Disetujui: 0, Selesai: 0, Ditolak: 0 };
  let hasArchive = false;
  allReqs.forEach(r => {
    if (counts[r.status] !== undefined) counts[r.status]++;
    if (r._isArchive) hasArchive = true;
  });
  if (f.status === 'Disetujui' && counts.Disetujui === 0) f.status = 'Selesai';
  if (!hasArchive) f.source = 'Semua';

  const filtered = allReqs.filter(r => {
    if (f.status && r.status !== f.status) return false;
    if (f.dept !== 'Semua' && r.department !== f.dept) return false;
    if (f.source === 'Aktif' && r._isArchive) return false;
    if (f.source === 'Arsip' && !r._isArchive) return false;
    if (q) {
      const hay = `${r.id_pengajuan} ${r.nama_pemohon} ${r.nik_karyawan} ${r.jabatan} ${r._archiveName || ''} ${(r.items || []).map(i => i.nama_apd).join(' ')}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  const tabs = [
    { k: 'Menunggu', lbl: `Menunggu (${counts.Menunggu})` },
    { k: 'Selesai', lbl: `Selesai / Diambil (${counts.Selesai})` },
    { k: 'Ditolak', lbl: `Ditolak (${counts.Ditolak})` }
  ];
  if (counts.Disetujui > 0) {
    tabs.splice(1, 0, { k: 'Disetujui', lbl: `Siap Ambil (${counts.Disetujui})` });
  }

  el.innerHTML = `
    <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:12px;margin-bottom:16px;">
      <div>
        <h2 class="card-title" style="font-size:20px;">${isAdmin ? 'Antrean Persetujuan &amp; Riwayat Permintaan APD' : 'Riwayat &amp; Status Pengajuan APD'}</h2>
        <p class="card-subtitle">${isAdmin ? 'Verifikasi pengajuan langsung menyelesaikan serah terima, memotong stok, dan menghitung jatuh tempo.' : 'Lacak status pengajuan, ubah/hapus pengajuan Menunggu, dan cetak tanda terima PDF.'}</p>
      </div>
      <span class="badge-pill badge-mint">${ico('clock', 14)} Auto-kalkulasi jatuh tempo aktif</span>
    </div>

    <div class="bento-card" style="margin-bottom:16px;padding:16px 20px;">
      <div class="pill-tabs" style="margin-bottom:${isAdmin ? '12px' : '0'};">
        ${tabs.map(t => `<button type="button" class="pill-tab-btn ${f.status === t.k ? 'active' : ''}" onclick="setAntreanFilter('status','${t.k}')">${t.lbl}</button>`).join('')}
      </div>
      ${isAdmin ? `
        <div class="chip-filter-row" style="margin-bottom:${hasArchive ? '8px' : '0'};">
          <span class="chip-filter-label">Departemen:</span>
          ${['Semua'].concat(DEPARTMENTS).map(dep => `<button type="button" class="chip-btn ${f.dept === dep ? 'active' : ''}" onclick="setAntreanFilter('dept','${dep}')">${dep}</button>`).join('')}
        </div>` : ''}
      ${hasArchive ? `
        <div class="chip-filter-row" style="margin-bottom:0;">
          <span class="chip-filter-label">Sumber DB:</span>
          ${['Semua', 'Aktif', 'Arsip'].map(src => `<button type="button" class="chip-btn ${(f.source || 'Semua') === src ? 'active' : ''}" onclick="setAntreanFilter('source','${src}')">${src === 'Aktif' ? 'Database Aktif' : src === 'Arsip' ? 'Arsip Lama' : 'Semua Sumber'}</button>`).join('')}
        </div>` : ''}
    </div>

    <div style="display:flex;flex-direction:column;gap:16px;">
      ${filtered.length ? filtered.map(r => buildRequestCardHtml(r, isAdmin)).join('') : `
        <div class="bento-card" style="text-align:center;padding:36px 20px;color:var(--text-muted);">
          Tidak ada pengajuan dengan status <strong>${esc(f.status)}</strong>.
        </div>`}
    </div>`;
}

function buildRequestCardHtml(r, isAdmin) {
  const baseDate = (r.tanggal_serah_terima || todayIso()).slice(0, 10);
  const isArch = !!r._isArchive;
  const canEditDue = !isArch && isAdmin && (r.status === 'Menunggu' || r.status === 'Disetujui' || r.status === 'Selesai');
  const canModifyReq = !isArch && (isAdmin || r.status === 'Menunggu');

  const rowsHtml = (r.items || []).map(it => {
    const curPeriod = AppState._pendingPeriodOverrides[it.id_detail] || it.periode_jatuh_tempo || '1 Tahun';
    const curCustomDate = AppState._pendingDateOverrides[it.id_detail] || '';
    const rawDueIso = curCustomDate || (it.tanggal_jatuh_tempo_berikutnya ? String(it.tanggal_jatuh_tempo_berikutnya).slice(0, 10) : '');
    const estDate = rawDueIso
      ? fmtDateShort(rawDueIso)
      : addPeriodClient(baseDate, curPeriod);

    const periodOptions = getPeriodPresetList(curPeriod);
    const periodControl = canEditDue
      ? `<div class="due-inline-wrap">
          <select class="form-select" style="min-height:36px;padding:4px 10px;width:auto;font-size:12.5px;" data-req-period="${esc(r.id_pengajuan)}" data-detail-id="${esc(it.id_detail)}" onchange="handleDuePeriodChange('${esc(r.id_pengajuan)}','${esc(it.id_detail)}',this.value,'${esc(r.status)}')">
            ${periodOptions.map(p => `<option value="${esc(p)}" ${curPeriod === p ? 'selected' : ''}>${esc(p)}</option>`).join('')}
            <option value="__CUSTOM__">Ubah Manual...</option>
          </select>
          <button type="button" class="link-mini" onclick="openCustomDueModal('${esc(r.id_pengajuan)}','${esc(it.id_detail)}','${esc(curPeriod)}','${esc(rawDueIso)}','${esc(r.status)}')" title="Atur masa pakai atau tanggal jatuh tempo manual">Manual</button>
        </div>`
      : `<span class="badge-pill badge-neutral">${esc(curPeriod || '-')}</span>`;

    return `
      <tr>
        <td><strong>${esc(it.nama_apd)}</strong><br><span style="font-size:11.5px;color:var(--text-muted);">${esc(it.kode_apd)} • ${esc(it.kategori)}</span></td>
        <td class="tabular"><strong>${it.jumlah}</strong> ${esc(it.satuan)}</td>
        <td>${periodControl}</td>
        <td><span id="estDue-${esc(it.id_detail)}" class="badge-pill badge-mint">${esc(estDate)}</span></td>
      </tr>`;
  }).join('');

  let actionsHtml = '';
  if (canModifyReq) {
    actionsHtml += `
      <button type="button" class="btn btn-sm btn-secondary" onclick="openEditRequestModal('${esc(r.id_pengajuan)}')">${ico('edit', 15)} Edit</button>
      <button type="button" class="btn btn-sm btn-ghost-danger" onclick="openDeleteRequestModal('${esc(r.id_pengajuan)}')">${ico('trash', 15)} Hapus</button>`;
  }
  if (r.status === 'Disetujui' || r.status === 'Selesai') {
    actionsHtml += `<button type="button" class="btn btn-sm btn-mint" onclick="previewBastPdf('${esc(r.id_pengajuan)}')">${ico('printer', 15)} Cetak Tanda Terima (PDF)</button>`;
  }
  if (!isArch && isAdmin && r.status === 'Menunggu') {
    actionsHtml += `
      <button type="button" class="btn btn-sm btn-danger" onclick="openRejectModal('${esc(r.id_pengajuan)}')">${ico('x', 15)} Tolak</button>
      <button type="button" class="btn btn-sm btn-primary" onclick="approveRequest('${esc(r.id_pengajuan)}')">${ico('check', 15)} Setujui &amp; Selesai Diambil</button>`;
  } else if (!isArch && isAdmin && r.status === 'Disetujui') {
    actionsHtml += `<button type="button" class="btn btn-sm btn-primary" onclick="confirmHandover('${esc(r.id_pengajuan)}')">${ico('truck', 15)} Konfirmasi Serah Terima</button>`;
  }

  return `
    <div class="bento-card">
      <div class="card-header-flex" style="margin-bottom:12px;">
        <div style="display:flex;align-items:center;flex-wrap:wrap;gap:8px;">
          <strong class="tabular" style="font-family:var(--font-display);font-size:15px;">${esc(r.id_pengajuan)}</strong>
          <span style="font-size:12px;color:var(--text-muted);">${esc(r.tanggal_pengajuan)}</span>
          <span class="badge-pill badge-mint">${esc(r.department)}</span>
          <span class="badge-pill badge-neutral">${esc(r.jenis_pengajuan)}</span>
          ${statusPillHtml(r.status)}
          ${isArch ? `<span class="badge-pill badge-archive" title="Riwayat dari database lama (baca-saja)">Arsip • ${esc(r._archiveName || 'DB Lama')}</span>` : ''}
        </div>
        ${r.url_foto_bukti ? `<button type="button" class="btn btn-sm btn-secondary" onclick="openPreviewModal('Foto Bukti ${esc(r.id_pengajuan)}',{type:'image',url:'${esc(r.url_foto_bukti)}',fileName:'bukti-${esc(r.id_pengajuan)}.jpg'})">${ico('camera', 15)} Lihat Foto Bukti</button>` : ''}
      </div>

      <div style="display:flex;flex-wrap:wrap;gap:20px;margin-bottom:14px;padding:10px 14px;border-radius:14px;background:var(--bg-surface-alt);">
        <div>
          <div style="font-size:11px;font-weight:700;color:var(--text-muted);text-transform:uppercase;">Penerima APD</div>
          <div style="font-weight:700;font-size:15px;">${esc(r.nama_pemohon)} <span style="font-weight:500;font-size:12.5px;color:var(--text-muted);">(${esc(r.nik_karyawan)})</span></div>
        </div>
        <div>
          <div style="font-size:11px;font-weight:700;color:var(--text-muted);text-transform:uppercase;">Jabatan</div>
          <div style="font-weight:600;font-size:14px;">${esc(r.jabatan || '-')}</div>
        </div>
        <div style="flex:1;min-width:180px;">
          <div style="font-size:11px;font-weight:700;color:var(--text-muted);text-transform:uppercase;">Alasan / Catatan</div>
          <div style="font-size:13px;">${esc(r.alasan || '-')} ${r.catatan_admin ? `<br><span style="color:var(--color-primary);font-weight:600;">Admin: ${esc(r.catatan_admin)}</span>` : ''}</div>
        </div>
      </div>

      <div class="table-responsive">
        <table class="data-table">
          <thead>
            <tr>
              <th>Item APD</th>
              <th>Qty</th>
              <th>Periode Jatuh Tempo</th>
              <th>Estimasi Jatuh Tempo Berikutnya</th>
            </tr>
          </thead>
          <tbody>${rowsHtml}</tbody>
        </table>
      </div>

      ${actionsHtml ? `<div style="display:flex;justify-content:flex-end;flex-wrap:wrap;gap:8px;margin-top:14px;padding-top:12px;border-top:1px solid var(--border-color);">${actionsHtml}</div>` : ''}
    </div>`;
}

function setAntreanFilter(key, val) {
  AppState.antreanFilter[key] = val;
  renderSection('antrean', { silent: true });
}

function collectPeriodOverrides(idPengajuan) {
  const map = {};
  document.querySelectorAll(`[data-req-period="${idPengajuan}"]`).forEach(sel => {
    const val = sel.value;
    if (val && val !== '__CUSTOM__') map[sel.dataset.detailId] = val;
    else if (AppState._pendingPeriodOverrides[sel.dataset.detailId]) {
      map[sel.dataset.detailId] = AppState._pendingPeriodOverrides[sel.dataset.detailId];
    }
  });
  return map;
}

function collectDateOverrides(idPengajuan) {
  const map = {};
  document.querySelectorAll(`[data-req-period="${idPengajuan}"]`).forEach(sel => {
    const idDtl = sel.dataset.detailId;
    if (AppState._pendingDateOverrides[idDtl]) map[idDtl] = AppState._pendingDateOverrides[idDtl];
  });
  return map;
}

function handleDuePeriodChange(idPengajuan, idDetail, periode, status) {
  if (periode === '__CUSTOM__') {
    const req = (AppState._antreanRequests || []).find(r => r.id_pengajuan === idPengajuan);
    const it = req && (req.items || []).find(x => x.id_detail === idDetail);
    openCustomDueModal(
      idPengajuan,
      idDetail,
      AppState._pendingPeriodOverrides[idDetail] || (it && it.periode_jatuh_tempo) || '1 Tahun',
      AppState._pendingDateOverrides[idDetail] || (it && it.tanggal_jatuh_tempo_berikutnya ? String(it.tanggal_jatuh_tempo_berikutnya).slice(0, 10) : ''),
      status
    );
    return;
  }

  delete AppState._pendingDateOverrides[idDetail];
  AppState._pendingPeriodOverrides[idDetail] = periode;
  const estBadge = document.getElementById('estDue-' + idDetail);
  const req = (AppState._antreanRequests || []).find(r => r.id_pengajuan === idPengajuan);
  const baseDate = (req && req.tanggal_serah_terima ? String(req.tanggal_serah_terima).slice(0, 10) : todayIso());
  if (estBadge) estBadge.textContent = addPeriodClient(baseDate, periode);

  if (status === 'Selesai') {
    T('antrean.updateDueDate', { id_detail: idDetail, periode_jatuh_tempo: periode }, {
      sesudah: [['antrean.list', {}], ['laporan.data', {}], ['dash.data', {}]]
    }).then(res => {
      delete AppState._pendingPeriodOverrides[idDetail];
      if (estBadge && res.tanggal_jatuh_tempo_berikutnya) {
        estBadge.textContent = fmtDateShort(res.tanggal_jatuh_tempo_berikutnya);
      }
      showToast(`Jatuh tempo diperbarui menjadi ${res.periode_jatuh_tempo || periode}`, 'success');
    }).catch(err => showToast(err.message, 'danger'));
  }
}

function openCustomDueModal(idPengajuan, idDetail, currentPeriode, currentDueIso, status) {
  const parsed = parsePeriodClient(currentPeriode) || { num: 1, unit: 'Bulan' };
  const dateVal = /^\d{4}-\d{2}-\d{2}$/.test(String(currentDueIso || '').slice(0, 10))
    ? String(currentDueIso).slice(0, 10)
    : todayIso();
  document.getElementById('formModalTitle').textContent = 'Atur Masa Pakai / Jatuh Tempo Manual';
  document.getElementById('formModalBody').innerHTML = `
    <form onsubmit="submitCustomDueModal(event, '${esc(idPengajuan)}', '${esc(idDetail)}', '${esc(status)}')">
      <p style="font-size:12.5px;color:var(--text-muted);margin-top:0;">Bebas menentukan durasi kurang dari 3 bulan (contoh: <strong>7 Hari</strong>, <strong>1 Bulan</strong>) atau lebih dari 5 tahun (contoh: <strong>7 Tahun</strong>, <strong>10 Tahun</strong>), atau pilih tanggal jatuh tempo langsung.</p>
      <div class="form-group" style="margin-bottom:12px;">
        <label style="display:flex;align-items:center;gap:8px;font-weight:700;font-size:13px;cursor:pointer;">
          <input type="radio" name="cdMode" value="duration" checked onchange="toggleCustomDueMode()">
          <span>Berdasarkan Durasi Masa Pakai</span>
        </label>
        <div id="cdDurationFields" style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:8px;">
          <input type="number" min="1" max="36500" class="form-control" id="cdNum" value="${parsed.num}" placeholder="Angka">
          <select class="form-select" id="cdUnit">
            ${['Hari', 'Minggu', 'Bulan', 'Tahun'].map(u => `<option value="${u}" ${parsed.unit === u ? 'selected' : ''}>${u}</option>`).join('')}
          </select>
        </div>
      </div>
      <div class="form-group" style="margin-bottom:14px;">
        <label style="display:flex;align-items:center;gap:8px;font-weight:700;font-size:13px;cursor:pointer;">
          <input type="radio" name="cdMode" value="date" onchange="toggleCustomDueMode()">
          <span>Pilih Tanggal Jatuh Tempo Langsung</span>
        </label>
        <div id="cdDateFields" class="d-none" style="margin-top:8px;">
          <input type="date" class="form-control" id="cdDate" value="${esc(dateVal)}">
        </div>
      </div>
      <div style="display:flex;justify-content:flex-end;gap:10px;">
        <button type="button" class="btn btn-secondary" onclick="closeModal('formModal');renderSection('antrean',{silent:true})">Batal</button>
        <button type="submit" class="btn btn-primary">Terapkan</button>
      </div>
    </form>`;
  openModal('formModal');
}

function toggleCustomDueMode() {
  const mode = document.querySelector('input[name="cdMode"]:checked')?.value || 'duration';
  document.getElementById('cdDurationFields')?.classList.toggle('d-none', mode !== 'duration');
  document.getElementById('cdDateFields')?.classList.toggle('d-none', mode !== 'date');
}

function submitCustomDueModal(e, idPengajuan, idDetail, status) {
  e.preventDefault();
  const mode = document.querySelector('input[name="cdMode"]:checked')?.value || 'duration';
  let payload = { id_detail: idDetail };
  let labelPreview = '';
  if (mode === 'date') {
    const dt = document.getElementById('cdDate').value;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dt)) return showToast('Pilih tanggal jatuh tempo yang valid.', 'warning');
    payload.custom_date = dt;
    labelPreview = `Manual (${dt})`;
  } else {
    const num = parseInt(document.getElementById('cdNum').value, 10);
    const unit = document.getElementById('cdUnit').value;
    const parsed = parsePeriodClient(`${num} ${unit}`);
    if (!parsed) return showToast('Masukkan angka durasi yang valid.', 'warning');
    payload.periode_jatuh_tempo = parsed.label;
    labelPreview = parsed.label;
  }
  closeModal('formModal');

  if (status === 'Selesai') {
    T('antrean.updateDueDate', payload, {
      sesudah: [['antrean.list', {}], ['laporan.data', {}], ['dash.data', {}]]
    }).then(res => {
      delete AppState._pendingPeriodOverrides[idDetail];
      delete AppState._pendingDateOverrides[idDetail];
      showToast(`Jatuh tempo diperbarui: ${res.periode_jatuh_tempo} (${fmtDateShort(res.tanggal_jatuh_tempo_berikutnya)})`, 'success');
      renderSection('antrean', { silent: true });
    }).catch(err => showToast(err.message, 'danger'));
  } else {
    if (payload.custom_date) {
      AppState._pendingDateOverrides[idDetail] = payload.custom_date;
      AppState._pendingPeriodOverrides[idDetail] = labelPreview;
    } else {
      delete AppState._pendingDateOverrides[idDetail];
      AppState._pendingPeriodOverrides[idDetail] = labelPreview;
    }
    showToast(`Masa pakai ${labelPreview} disiapkan. Akan disimpan saat disetujui.`, 'info');
    renderSection('antrean', { silent: true });
  }
}

function approveRequest(id) {
  const periodOverrides = collectPeriodOverrides(id);
  const dateOverrides = collectDateOverrides(id);
  const antKey = Data.kunci('antrean.list', {});
  const antCache = Data.c[antKey];
  if (antCache && antCache.d && antCache.d.requests) {
    const req = antCache.d.requests.find(x => x.id_pengajuan === id);
    if (req) {
      req.status = 'Selesai';
      req.tanggal_serah_terima = todayIso();
      req.catatan_admin = req.catatan_admin || 'Disetujui & APD telah selesai diambil.';
    }
    antCache.t = Date.now();
    renderSection('antrean', { silent: true });
  }
  showToast(`Pengajuan ${id} disetujui — APD selesai diambil!`, 'success');
  T('antrean.approve', { id_pengajuan: id, periodOverrides, dateOverrides }, {
    diam: true,
    sesudah: [['antrean.list', {}], ['master.list', {}], ['dash.data', {}], ['auth.boot', {}]]
  }).then(() => {
    Object.keys(periodOverrides).forEach(k => delete AppState._pendingPeriodOverrides[k]);
    Object.keys(dateOverrides).forEach(k => delete AppState._pendingDateOverrides[k]);
    if (AppState.currentPage === 'antrean') renderSection('antrean', { silent: true });
  }).catch(err => {
    showToast(err.message, 'danger');
    renderSection('antrean', { silent: true, paksa: true });
  });
}

function openEditRequestModal(id) {
  const req = (AppState._antreanRequests || []).find(r => r.id_pengajuan === id);
  if (!req) return showToast('Data pengajuan tidak ditemukan.', 'warning');
  const isAdmin = AppState.boot?.me?.role === 'Admin SHE';
  const masterSync = Data.ambilSync('master.list', {});
  const openWithMaster = mData => {
    const master = (mData && mData.items) || [];
    AppState._editReqMaster = master;
    AppState._editReqDraft = {
      id_pengajuan: req.id_pengajuan,
      status: req.status,
      nik_karyawan: req.nik_karyawan,
      nama_pemohon: req.nama_pemohon,
      jabatan: req.jabatan,
      department: req.department,
      jenis_pengajuan: req.jenis_pengajuan,
      alasan: req.alasan,
      catatan_admin: req.catatan_admin || '',
      items: (req.items || []).map(it => ({
        kode_apd: it.kode_apd,
        jumlah: Number(it.jumlah || 1),
        periode_jatuh_tempo: it.periode_jatuh_tempo || '1 Tahun'
      }))
    };

    document.getElementById('formModalTitle').textContent = `Edit Permintaan ${req.id_pengajuan}`;
    document.getElementById('formModalBody').innerHTML = `
      <form onsubmit="saveEditRequestModal(event)">
        <div class="form-grid form-grid-2">
          <div class="form-group">
            <label class="form-label" for="erNik">NIK</label>
            <input class="form-control" id="erNik" value="${esc(req.nik_karyawan)}" required>
          </div>
          <div class="form-group">
            <label class="form-label" for="erNama">Nama Penerima</label>
            <input class="form-control" id="erNama" value="${esc(req.nama_pemohon)}" required>
          </div>
          <div class="form-group">
            <label class="form-label" for="erJbt">Jabatan</label>
            <input class="form-control" id="erJbt" value="${esc(req.jabatan)}" required>
          </div>
          <div class="form-group">
            <label class="form-label" for="erDept">Department</label>
            <select class="form-select" id="erDept" ${isAdmin ? '' : 'disabled'}>
              ${renderDeptSelectOptions(req.department)}
            </select>
            ${isAdmin ? renderInlineAddDeptHtml('erDept', false) : ''}
          </div>
          <div class="form-group">
            <label class="form-label" for="erJenis">Jenis Pengajuan</label>
            <select class="form-select" id="erJenis">
              ${['Baru', 'Penggantian Rusak', 'Habis Masa Pakai'].map(j => `<option value="${j}" ${req.jenis_pengajuan === j ? 'selected' : ''}>${j}</option>`).join('')}
            </select>
          </div>
          <div class="form-group">
            <label class="form-label" for="erAlasan">Alasan</label>
            <input class="form-control" id="erAlasan" value="${esc(req.alasan)}" required>
          </div>
          ${isAdmin ? `
            <div class="form-group" style="grid-column:span 2;">
              <label class="form-label" for="erCatatan">Catatan Admin SHE</label>
              <input class="form-control" id="erCatatan" value="${esc(req.catatan_admin || '')}">
            </div>` : ''}
        </div>
        <div style="display:flex;justify-content:space-between;align-items:center;margin:14px 0 8px;">
          <strong style="font-size:13px;">Daftar Item APD</strong>
          <button type="button" class="btn btn-sm btn-mint" onclick="addEditReqItemRow()">${ico('plus', 14)} Tambah Item</button>
        </div>
        <div id="editReqItemsBox">${renderEditReqItemsHtml()}</div>
        <div style="display:flex;justify-content:flex-end;gap:10px;margin-top:16px;">
          <button type="button" class="btn btn-secondary" onclick="closeModal('formModal')">Batal</button>
          <button type="submit" class="btn btn-primary">Simpan Perubahan</button>
        </div>
      </form>`;
    openModal('formModal');
  };
  if (masterSync.hit) openWithMaster(masterSync.d);
  else Q('master.list', {}).then(openWithMaster).catch(err => showToast(err.message, 'danger'));
}

function renderEditReqItemsHtml() {
  const d = AppState._editReqDraft;
  const master = AppState._editReqMaster || [];
  const isAdmin = AppState.boot?.me?.role === 'Admin SHE';
  return (isAdmin ? renderDuePeriodDatalistHtml() : '') + (d.items || []).map((it, idx) => `
    <div style="display:grid;grid-template-columns:${isAdmin ? '1.3fr 68px 110px auto' : '1.5fr 80px auto'};gap:8px;align-items:center;margin-bottom:8px;">
      <select class="form-select" style="min-height:38px;" onchange="AppState._editReqDraft.items[${idx}].kode_apd=this.value">
        ${master.map(m => `<option value="${esc(m.kode_apd)}" ${m.kode_apd === it.kode_apd ? 'selected' : ''}>${esc(m.nama_apd)} (Stok: ${m.stok_tersedia})</option>`).join('')}
      </select>
      <input type="number" min="1" class="form-control" style="min-height:38px;text-align:center;" value="${it.jumlah}" onchange="AppState._editReqDraft.items[${idx}].jumlah=Math.max(1,Number(this.value||1))">
      ${isAdmin ? `<input type="text" list="duePeriodDatalist" class="form-control" style="min-height:38px;font-size:12px;" value="${esc(it.periode_jatuh_tempo || '1 Tahun')}" placeholder="Mis. 14 Hari" onchange="AppState._editReqDraft.items[${idx}].periode_jatuh_tempo=this.value.trim()">` : ''}
      ${d.items.length > 1 ? `<button type="button" class="btn-ghost-danger" onclick="AppState._editReqDraft.items.splice(${idx},1);document.getElementById('editReqItemsBox').innerHTML=renderEditReqItemsHtml();">${ico('trash', 16)}</button>` : '<span></span>'}
    </div>`).join('');
}

function addEditReqItemRow() {
  const master = AppState._editReqMaster || [];
  const used = new Set(AppState._editReqDraft.items.map(i => i.kode_apd));
  const next = master.find(m => !used.has(m.kode_apd)) || master[0];
  if (!next) return;
  AppState._editReqDraft.items.push({ kode_apd: next.kode_apd, jumlah: 1, periode_jatuh_tempo: next.masa_pakai_standar || '1 Tahun' });
  document.getElementById('editReqItemsBox').innerHTML = renderEditReqItemsHtml();
}

function saveEditRequestModal(e) {
  e.preventDefault();
  const d = AppState._editReqDraft;
  const payload = {
    id_pengajuan: d.id_pengajuan,
    nik_karyawan: document.getElementById('erNik').value.trim(),
    nama_pemohon: document.getElementById('erNama').value.trim(),
    jabatan: document.getElementById('erJbt').value.trim(),
    department: document.getElementById('erDept').value,
    jenis_pengajuan: document.getElementById('erJenis').value,
    alasan: document.getElementById('erAlasan').value.trim(),
    catatan_admin: document.getElementById('erCatatan') ? document.getElementById('erCatatan').value.trim() : undefined,
    items: d.items
  };
  closeModal('formModal');
  const antKey = Data.kunci('antrean.list', {});
  const antCache = Data.c[antKey];
  if (antCache && antCache.d && antCache.d.requests) {
    const req = antCache.d.requests.find(x => x.id_pengajuan === d.id_pengajuan);
    if (req) {
      req.nik_karyawan = payload.nik_karyawan;
      req.nama_pemohon = payload.nama_pemohon;
      req.jabatan = payload.jabatan;
      req.department = payload.department;
      req.jenis_pengajuan = payload.jenis_pengajuan;
      req.alasan = payload.alasan;
      if (payload.catatan_admin !== undefined) req.catatan_admin = payload.catatan_admin;
    }
    renderSection('antrean', { silent: true });
  }
  showToast(`Permintaan ${d.id_pengajuan} diperbarui.`, 'success');
  T('antrean.update', payload, {
    diam: true,
    sesudah: [['antrean.list', {}], ['master.list', {}], ['dash.data', {}], ['auth.boot', {}]]
  }).then(() => {
    if (AppState.currentPage === 'antrean') renderSection('antrean', { silent: true });
  }).catch(err => {
    showToast(err.message, 'danger');
    renderSection('antrean', { silent: true, paksa: true });
  });
}

function openDeleteRequestModal(id) {
  const req = (AppState._antreanRequests || []).find(r => r.id_pengajuan === id);
  const infoStok = req && req.status === 'Selesai'
    ? '<p style="color:var(--color-primary);font-weight:600;">Catatan: Karena statusnya Selesai, stok seluruh item APD pada transaksi ini akan dikembalikan otomatis ke Master APD.</p>'
    : '';
  document.getElementById('formModalTitle').textContent = `Hapus Permintaan ${id}?`;
  document.getElementById('formModalBody').innerHTML = `
    <p>Yakin ingin menghapus riwayat permintaan APD milik <strong>${esc(req ? req.nama_pemohon : id)}</strong>? Tindakan ini tidak dapat dibatalkan.</p>
    ${infoStok}
    <div style="display:flex;justify-content:flex-end;gap:10px;margin-top:16px;">
      <button type="button" class="btn btn-secondary" onclick="closeModal('formModal')">Batal</button>
      <button type="button" class="btn btn-danger" onclick="confirmDeleteRequest('${esc(id)}')">Ya, Hapus Permintaan</button>
    </div>`;
  openModal('formModal');
}

function confirmDeleteRequest(id) {
  closeModal('formModal');
  const antKey = Data.kunci('antrean.list', {});
  const antCache = Data.c[antKey];
  if (antCache && antCache.d && antCache.d.requests) {
    antCache.d.requests = antCache.d.requests.filter(x => x.id_pengajuan !== id);
    renderSection('antrean', { silent: true });
  }
  showToast(`Riwayat permintaan ${id} dihapus.`, 'info');
  T('antrean.delete', { id_pengajuan: id }, {
    diam: true,
    sesudah: [['antrean.list', {}], ['master.list', {}], ['dash.data', {}], ['auth.boot', {}]]
  }).catch(err => {
    showToast(err.message, 'danger');
    renderSection('antrean', { silent: true, paksa: true });
  });
}

function openRejectModal(id) {
  document.getElementById('formModalTitle').textContent = `Tolak Pengajuan ${id}`;
  document.getElementById('formModalBody').innerHTML = `
    <form onsubmit="submitRejectRequest(event, '${esc(id)}')">
      <div class="form-group">
        <label class="form-label" for="rejectReasonInput">Alasan Penolakan (Wajib)</label>
        <textarea class="form-control" id="rejectReasonInput" placeholder="Mis. Stok sedang habis atau foto bukti kurang jelas..." required></textarea>
      </div>
      <div style="display:flex;justify-content:flex-end;gap:10px;margin-top:16px;">
        <button type="button" class="btn btn-secondary" onclick="closeModal('formModal')">Batal</button>
        <button type="submit" class="btn btn-danger">Tolak Pengajuan</button>
      </div>
    </form>`;
  openModal('formModal');
}

function submitRejectRequest(e, id) {
  e.preventDefault();
  const catatan = document.getElementById('rejectReasonInput').value.trim();
  closeModal('formModal');
  const antKey = Data.kunci('antrean.list', {});
  const antCache = Data.c[antKey];
  if (antCache && antCache.d && antCache.d.requests) {
    const req = antCache.d.requests.find(x => x.id_pengajuan === id);
    if (req) { req.status = 'Ditolak'; req.catatan_admin = catatan; }
    renderSection('antrean', { silent: true });
  }
  showToast(`Pengajuan ${id} ditolak.`, 'warning');
  T('antrean.reject', { id_pengajuan: id, catatan_admin: catatan }, {
    diam: true,
    sesudah: [['antrean.list', {}], ['dash.data', {}], ['auth.boot', {}]]
  }).catch(err => {
    showToast(err.message, 'danger');
    renderSection('antrean', { silent: true, paksa: true });
  });
}

function confirmHandover(id) {
  const periodOverrides = collectPeriodOverrides(id);
  const dateOverrides = collectDateOverrides(id);
  const antKey = Data.kunci('antrean.list', {});
  const antCache = Data.c[antKey];
  if (antCache && antCache.d && antCache.d.requests) {
    const req = antCache.d.requests.find(x => x.id_pengajuan === id);
    if (req) { req.status = 'Selesai'; req.tanggal_serah_terima = todayIso(); }
    renderSection('antrean', { silent: true });
  }
  showToast(`Serah terima ${id} selesai!`, 'success');
  T('antrean.handover', { id_pengajuan: id, periodOverrides, dateOverrides }, {
    diam: true,
    sesudah: [['antrean.list', {}], ['master.list', {}], ['dash.data', {}], ['auth.boot', {}]]
  }).then(() => {
    Object.keys(periodOverrides).forEach(k => delete AppState._pendingPeriodOverrides[k]);
    Object.keys(dateOverrides).forEach(k => delete AppState._pendingDateOverrides[k]);
    if (AppState.currentPage === 'antrean') renderSection('antrean', { silent: true });
  }).catch(err => {
    showToast(err.message, 'danger');
    renderSection('antrean', { silent: true, paksa: true });
  });
}

function previewBastPdf(id, bgMode) {
  const payload = { id_pengajuan: id };
  if (bgMode) payload.bgMode = bgMode;
  T('laporan.bastPdf', payload).then(res => {
    openPreviewModal(`Bukti Serah Terima (BAST) — ${id}`, {
      type: 'pdf',
      base64: res.base64,
      fileName: res.fileName,
      htmlPreview: res.htmlPreview,
      bastReqId: id,
      bgMode: res.bgMode || 'corporate'
    });
  }).catch(err => showToast(err.message, 'danger'));
}

// ============================================================================
// 9. MODUL 4: MASTER APD & RIWAYAT STOK MASUK
// ============================================================================

function renderMaster(el, data) {
  const items = (data && data.items) || [];
  const stockIn = (data && data.stockIn) || [];
  const isAdmin = AppState.boot?.me?.role === 'Admin SHE';
  const q = AppState.searchQuery.toLowerCase();

  AppState._masterItems = items;
  AppState._stockInList = stockIn;

  let aman = 0, menipis = 0, kritis = 0;
  items.forEach(it => {
    const s = Number(it.stok_tersedia || 0), m = Number(it.stok_minimum || 0);
    if (s <= Math.floor(m * 0.5)) kritis++;
    else if (s <= m) menipis++;
    else aman++;
  });

  const filteredItems = items.filter(it => {
    if (AppState.masterCat !== 'Semua' && it.kategori !== AppState.masterCat) return false;
    if (q) {
      const hay = `${it.kode_apd} ${it.nama_apd} ${it.kategori}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  el.innerHTML = `
    <div class="bento-grid">
      <div class="col-3 bento-card kpi-card">
        <div class="kpi-top">
          <div><div class="kpi-label">Total Item Master</div><div class="kpi-value tabular">${items.length}</div></div>
          <div class="kpi-icon-circle">${ico('master', 20)}</div>
        </div>
        <div class="kpi-unit">8 Kategori Aktif</div>
      </div>
      <div class="col-3 bento-card kpi-card">
        <div class="kpi-top">
          <div><div class="kpi-label">Stok Aman</div><div class="kpi-value tabular">${aman}</div></div>
          <div class="kpi-icon-circle">${ico('shield', 20)}</div>
        </div>
        <div class="kpi-unit">Di atas stok minimum</div>
      </div>
      <div class="col-3 bento-card kpi-card">
        <div class="kpi-top">
          <div><div class="kpi-label">Stok Menipis</div><div class="kpi-value tabular">${menipis}</div></div>
          <div class="kpi-icon-circle">${ico('alert', 20)}</div>
        </div>
        <div class="kpi-unit">Perlu restock segera</div>
      </div>
      <div class="col-3 bento-card kpi-card">
        <div class="kpi-top">
          <div><div class="kpi-label">Stok Kritis</div><div class="kpi-value tabular danger">${kritis}</div></div>
          <div class="kpi-icon-circle danger">${ico('alert', 20)}</div>
        </div>
        <div class="kpi-unit" style="color:var(--color-danger);">Di bawah 50% batas min.</div>
      </div>

      <div class="col-12 bento-card">
        <div class="card-header-flex">
          <div class="pill-tabs">
            <button type="button" class="pill-tab-btn ${AppState.masterTab === 'katalog' ? 'active' : ''}" onclick="AppState.masterTab='katalog';renderSection('master',{silent:true})">Katalog Master APD</button>
            ${isAdmin ? `<button type="button" class="pill-tab-btn ${AppState.masterTab === 'stokmasuk' ? 'active' : ''}" onclick="AppState.masterTab='stokmasuk';renderSection('master',{silent:true})">Riwayat Stok Masuk</button>` : ''}
          </div>
          ${isAdmin ? `
            <div style="display:flex;gap:8px;flex-wrap:wrap;">
              <button type="button" class="btn btn-sm btn-mint" onclick="openStokMasukModal()">${ico('plus', 16)} Catat Stok Masuk</button>
              <button type="button" class="btn btn-sm btn-primary" onclick="openMasterModal()">${ico('plus', 16)} Tambah Item APD</button>
            </div>` : ''}
        </div>

        ${AppState.masterTab === 'katalog' ? `
          <div class="chip-filter-row">
            ${['Semua'].concat(KATEGORI_APD).map(c => `<button type="button" class="chip-btn ${AppState.masterCat === c ? 'active' : ''}" onclick="AppState.masterCat='${c}';renderSection('master',{silent:true})">${c}</button>`).join('')}
          </div>
          <div class="table-responsive">
            <table class="data-table">
              <thead>
                <tr>
                  <th>Kode APD</th><th>Nama APD</th><th>Kategori</th><th>Satuan</th><th>Stok Tersedia</th><th>Stok Min</th><th>Masa Pakai Standar</th><th>Status</th>
                  ${isAdmin ? '<th>Aksi</th>' : ''}
                </tr>
              </thead>
              <tbody>
                ${filteredItems.map(it => {
                  const s = Number(it.stok_tersedia || 0), m = Number(it.stok_minimum || 0);
                  const stokBadge = s <= Math.floor(m * 0.5) ? `<span class="badge-pill badge-danger tabular">${s} (Kritis)</span>` : s <= m ? `<span class="badge-pill badge-warn tabular">${s} (Menipis)</span>` : `<span class="badge-pill badge-mint tabular">${s}</span>`;
                  return `
                    <tr>
                      <td class="tabular"><strong>${esc(it.kode_apd)}</strong></td>
                      <td><strong>${esc(it.nama_apd)}</strong></td>
                      <td><span class="badge-pill badge-neutral">${esc(it.kategori)}</span></td>
                      <td>${esc(it.satuan)}</td>
                      <td>${stokBadge}</td>
                      <td class="tabular">${m}</td>
                      <td><span class="badge-pill badge-neutral">${esc(it.masa_pakai_standar)}</span></td>
                      <td><span class="badge-pill ${it.status_aktif === 'Aktif' ? 'badge-mint' : 'badge-neutral'}">${esc(it.status_aktif)}</span></td>
                      ${isAdmin ? `
                        <td style="white-space:nowrap;">
                          <button type="button" class="btn btn-sm btn-secondary" onclick="openMasterModal('${esc(it.kode_apd)}')" aria-label="Edit ${esc(it.nama_apd)}">${ico('edit', 14)}</button>
                          <button type="button" class="btn btn-sm btn-secondary" onclick="toggleMasterStatus('${esc(it.kode_apd)}')" aria-label="Ubah status ${esc(it.nama_apd)}">${it.status_aktif === 'Aktif' ? 'Nonaktifkan' : 'Aktifkan'}</button>
                        </td>` : ''}
                    </tr>`;
                }).join('')}
              </tbody>
            </table>
          </div>
        ` : `
          <div class="table-responsive">
            <table class="data-table">
              <thead><tr><th>ID Masuk</th><th>Tanggal</th><th>Kode / Nama APD</th><th>Jumlah Masuk</th><th>Sumber / Vendor</th><th>No. PO</th><th>Dicatat Oleh</th><th>Aksi</th></tr></thead>
              <tbody>
                ${stockIn.length ? stockIn.map(si => `
                  <tr>
                    <td class="tabular"><strong>${esc(si.id_masuk)}</strong>${si._isArchive ? `<br><span class="badge-pill badge-archive" style="font-size:10px;padding:2px 7px;margin-top:3px;">Arsip</span>` : ''}</td>
                    <td>${fmtDateShort(si.tanggal_masuk)}</td>
                    <td><strong>${esc(si.nama_apd)}</strong><br><small style="color:var(--text-muted);">${esc(si.kode_apd)}</small></td>
                    <td><span class="badge-pill badge-mint tabular">+${si.jumlah_masuk}</span></td>
                    <td>${esc(si.sumber_pengadaan)}</td>
                    <td class="tabular">${esc(si.no_referensi_po || '-')}</td>
                    <td>${esc(si.dicatat_oleh)}</td>
                    <td style="white-space:nowrap;">
                      ${si._isArchive
                        ? `<span style="font-size:11.5px;color:var(--text-muted);" title="${esc(si._archiveName || 'Arsip DB Lama')}">Baca-saja</span>`
                        : `<button type="button" class="btn btn-sm btn-secondary" onclick="openStokMasukModal('${esc(si.id_masuk)}')" aria-label="Edit stok masuk ${esc(si.id_masuk)}">${ico('edit', 14)}</button>
                           <button type="button" class="btn btn-sm btn-ghost-danger" onclick="openDeleteStokMasukModal('${esc(si.id_masuk)}')" aria-label="Hapus stok masuk ${esc(si.id_masuk)}">${ico('trash', 14)}</button>`}
                    </td>
                  </tr>
                `).join('') : '<tr><td colspan="8" style="text-align:center;color:var(--text-muted);">Belum ada riwayat stok masuk.</td></tr>'}
              </tbody>
            </table>
          </div>
        `}
      </div>
    </div>`;
}

function openMasterModal(kode) {
  const item = kode ? (AppState._masterItems || []).find(i => i.kode_apd === kode) : null;
  document.getElementById('formModalTitle').textContent = item ? `Edit APD ${item.kode_apd}` : 'Tambah Item Master APD';
  document.getElementById('formModalBody').innerHTML = `
    <form onsubmit="saveMasterItem(event)">
      <input type="hidden" id="mKode" value="${esc(item?.kode_apd || '')}">
      <div class="form-grid form-grid-2">
        <div class="form-group" style="grid-column:span 2;">
          <label class="form-label" for="mNama">Nama APD</label>
          <input class="form-control" id="mNama" value="${esc(item?.nama_apd || '')}" required>
        </div>
        <div class="form-group">
          <label class="form-label" for="mKat">Kategori</label>
          <select class="form-select" id="mKat">
            ${KATEGORI_APD.map(c => `<option value="${c}" ${item?.kategori === c ? 'selected' : ''}>${c}</option>`).join('')}
          </select>
        </div>
        <div class="form-group">
          <label class="form-label" for="mSatuan">Satuan</label>
          <select class="form-select" id="mSatuan">
            ${SATUAN_APD.map(s => `<option value="${s}" ${item?.satuan === s ? 'selected' : ''}>${s}</option>`).join('')}
          </select>
        </div>
        <div class="form-group">
          <label class="form-label" for="mStok">Stok Tersedia</label>
          <input type="number" min="0" class="form-control" id="mStok" value="${item ? item.stok_tersedia : 0}" required>
        </div>
        <div class="form-group">
          <label class="form-label" for="mMin">Stok Minimum (Alert)</label>
          <input type="number" min="0" class="form-control" id="mMin" value="${item ? item.stok_minimum : 10}" required>
        </div>
        <div class="form-group" style="grid-column:span 2;">
          <label class="form-label" for="mMasa">Masa Pakai Standar (Ketik Manual atau Pilih Preset)</label>
          <input class="form-control" id="mMasa" list="duePeriodDatalist" value="${esc(item?.masa_pakai_standar || '1 Tahun')}" placeholder="Contoh: 14 Hari, 2 Bulan, 7 Tahun" required>
          ${renderDuePeriodDatalistHtml()}
          <div style="display:flex;flex-wrap:wrap;gap:5px;margin-top:6px;">
            ${['14 Hari', '1 Bulan', '2 Bulan', '3 Bulan', '6 Bulan', '1 Tahun', '3 Tahun', '5 Tahun', '7 Tahun', '10 Tahun'].map(p => `<button type="button" class="chip-btn" style="min-height:28px;padding:3px 9px;font-size:11.5px;" onclick="document.getElementById('mMasa').value='${p}'">${p}</button>`).join('')}
          </div>
          <small style="color:var(--text-muted);font-size:11.5px;">Format bebas: angka + satuan <strong>Hari</strong>, <strong>Minggu</strong>, <strong>Bulan</strong>, atau <strong>Tahun</strong> (bisa &lt; 3 bulan maupun &gt; 5 tahun).</small>
        </div>
      </div>
      <div style="display:flex;justify-content:flex-end;gap:10px;margin-top:18px;">
        <button type="button" class="btn btn-secondary" onclick="closeModal('formModal')">Batal</button>
        <button type="submit" class="btn btn-primary">Simpan Master APD</button>
      </div>
    </form>`;
  openModal('formModal');
}

function saveMasterItem(e) {
  e.preventDefault();
  const parsedMasa = parsePeriodClient(document.getElementById('mMasa').value);
  if (!parsedMasa) {
    return showToast('Format masa pakai tidak valid. Contoh: 14 Hari, 2 Bulan, 7 Tahun.', 'warning');
  }
  const payload = {
    kode_apd: document.getElementById('mKode').value,
    nama_apd: document.getElementById('mNama').value.trim(),
    kategori: document.getElementById('mKat').value,
    satuan: document.getElementById('mSatuan').value,
    stok_tersedia: Number(document.getElementById('mStok').value),
    stok_minimum: Number(document.getElementById('mMin').value),
    masa_pakai_standar: parsedMasa.label
  };
  closeModal('formModal');
  const mKey = Data.kunci('master.list', {});
  const mCache = Data.c[mKey];
  if (mCache && mCache.d && mCache.d.items) {
    if (payload.kode_apd) {
      const idx = mCache.d.items.findIndex(x => x.kode_apd === payload.kode_apd);
      if (idx > -1) Object.assign(mCache.d.items[idx], payload);
    } else {
      mCache.d.items.unshift(Object.assign({ kode_apd: 'BARU', status_aktif: 'Aktif' }, payload));
    }
    renderSection('master', { silent: true });
  }
  showToast('Data Master APD disimpan.', 'success');
  T('master.save', payload, {
    diam: true,
    sesudah: [['master.list', {}], ['dash.data', {}], ['pengajuan.context', {}]]
  }).then(() => {
    if (AppState.currentPage === 'master') renderSection('master', { silent: true });
  }).catch(err => {
    showToast(err.message, 'danger');
    renderSection('master', { silent: true, paksa: true });
  });
}

function toggleMasterStatus(kode) {
  // Optimistic UI langsung di cache lokal
  const key = Data.kunci('master.list', {});
  const cached = Data.c[key];
  if (cached && cached.d && cached.d.items) {
    const it = cached.d.items.find(x => x.kode_apd === kode);
    if (it) it.status_aktif = it.status_aktif === 'Aktif' ? 'Nonaktif' : 'Aktif';
    renderSection('master', { silent: true });
  }
  T('master.toggleStatus', { kode_apd: kode }, {
    sesudah: [['master.list', {}], ['dash.data', {}]]
  }).then(r => showToast(`Status ${kode} diubah ke ${r.status_aktif}`, 'info'))
    .catch(err => showToast(err.message, 'danger'));
}

function openStokMasukModal(idMasuk) {
  const active = (AppState._masterItems || []).filter(i => i.status_aktif === 'Aktif');
  const rec = idMasuk ? (AppState._stockInList || []).find(s => s.id_masuk === idMasuk) : null;
  document.getElementById('formModalTitle').textContent = rec ? `Edit Riwayat Stok Masuk ${rec.id_masuk}` : 'Catat Stok Masuk (Restock Gudang SHE)';
  document.getElementById('formModalBody').innerHTML = `
    <form onsubmit="submitStokMasuk(event)">
      <input type="hidden" id="smId" value="${esc(rec?.id_masuk || '')}">
      <div class="form-grid form-grid-2">
        <div class="form-group" style="grid-column:span 2;">
          <label class="form-label" for="smKode">Item APD</label>
          <select class="form-select" id="smKode" required>
            ${active.map(i => `<option value="${esc(i.kode_apd)}" ${rec && rec.kode_apd === i.kode_apd ? 'selected' : ''}>${esc(i.kode_apd)} — ${esc(i.nama_apd)} (Stok: ${i.stok_tersedia})</option>`).join('')}
          </select>
        </div>
        <div class="form-group">
          <label class="form-label" for="smQty">Jumlah Masuk</label>
          <input type="number" min="1" class="form-control" id="smQty" value="${rec ? rec.jumlah_masuk : 10}" required>
        </div>
        <div class="form-group">
          <label class="form-label" for="smTgl">Tanggal Masuk</label>
          <input type="date" class="form-control" id="smTgl" value="${rec ? String(rec.tanggal_masuk).slice(0, 10) : todayIso()}" required>
        </div>
        <div class="form-group">
          <label class="form-label" for="smSumber">Sumber Pengadaan / Vendor</label>
          <input class="form-control" id="smSumber" value="${esc(rec?.sumber_pengadaan || '')}" placeholder="Mis. Purlog / PT Safety Jaya" required>
        </div>
        <div class="form-group">
          <label class="form-label" for="smPo">No. Referensi PO (Opsional)</label>
          <input class="form-control" id="smPo" value="${esc(rec?.no_referensi_po || '')}" placeholder="Mis. PO-2026-091">
        </div>
        <div class="form-group" style="grid-column:span 2;">
          <label class="form-label" for="smKet">Keterangan</label>
          <input class="form-control" id="smKet" value="${esc(rec?.keterangan || '')}" placeholder="Catatan penerimaan barang">
        </div>
      </div>
      <div style="display:flex;justify-content:flex-end;gap:10px;margin-top:18px;">
        <button type="button" class="btn btn-secondary" onclick="closeModal('formModal')">Batal</button>
        <button type="submit" class="btn btn-primary">${rec ? 'Simpan Perubahan' : 'Simpan &amp; Tambah Stok'}</button>
      </div>
    </form>`;
  openModal('formModal');
}

function submitStokMasuk(e) {
  e.preventDefault();
  const idMasuk = document.getElementById('smId').value;
  const payload = {
    id_masuk: idMasuk,
    kode_apd: document.getElementById('smKode').value,
    jumlah_masuk: Number(document.getElementById('smQty').value),
    tanggal_masuk: document.getElementById('smTgl').value,
    sumber_pengadaan: document.getElementById('smSumber').value.trim(),
    no_referensi_po: document.getElementById('smPo').value.trim(),
    keterangan: document.getElementById('smKet').value.trim()
  };
  closeModal('formModal');
  const mKey = Data.kunci('master.list', {});
  const mCache = Data.c[mKey];
  if (mCache && mCache.d) {
    const it = (mCache.d.items || []).find(x => x.kode_apd === payload.kode_apd);
    if (!idMasuk && it) {
      it.stok_tersedia = Number(it.stok_tersedia || 0) + payload.jumlah_masuk;
      if (mCache.d.stockIn) {
        mCache.d.stockIn.unshift(Object.assign({ id_masuk: 'PROSES...', nama_apd: it.nama_apd }, payload));
      }
    } else if (idMasuk && mCache.d.stockIn) {
      const rec = mCache.d.stockIn.find(s => s.id_masuk === idMasuk);
      if (rec) Object.assign(rec, payload);
    }
    renderSection('master', { silent: true });
  }
  showToast(idMasuk ? `Riwayat stok masuk ${idMasuk} diperbarui.` : 'Stok masuk dicatat & saldo diperbarui.', 'success');
  const action = idMasuk ? 'stok.update' : 'stok.masuk';
  T(action, payload, {
    diam: true,
    sesudah: [['master.list', {}], ['dash.data', {}], ['auth.boot', {}]]
  }).then(() => {
    if (AppState.currentPage === 'master') renderSection('master', { silent: true });
  }).catch(err => {
    showToast(err.message, 'danger');
    renderSection('master', { silent: true, paksa: true });
  });
}

function openDeleteStokMasukModal(idMasuk) {
  const rec = (AppState._stockInList || []).find(s => s.id_masuk === idMasuk);
  document.getElementById('formModalTitle').textContent = `Hapus Riwayat Stok Masuk ${idMasuk}?`;
  document.getElementById('formModalBody').innerHTML = `
    <p>Menghapus transaksi stok masuk <strong>${esc(rec ? rec.nama_apd : idMasuk)} (+${rec ? rec.jumlah_masuk : 0})</strong> akan otomatis mengurangi saldo stok pada Master APD.</p>
    <div style="display:flex;justify-content:flex-end;gap:10px;margin-top:16px;">
      <button type="button" class="btn btn-secondary" onclick="closeModal('formModal')">Batal</button>
      <button type="button" class="btn btn-danger" onclick="confirmDeleteStokMasuk('${esc(idMasuk)}')">Ya, Hapus</button>
    </div>`;
  openModal('formModal');
}

function confirmDeleteStokMasuk(idMasuk) {
  closeModal('formModal');
  const mKey = Data.kunci('master.list', {});
  const mCache = Data.c[mKey];
  if (mCache && mCache.d && mCache.d.stockIn) {
    const rec = mCache.d.stockIn.find(s => s.id_masuk === idMasuk);
    if (rec && mCache.d.items) {
      const it = mCache.d.items.find(x => x.kode_apd === rec.kode_apd);
      if (it) it.stok_tersedia = Math.max(0, Number(it.stok_tersedia || 0) - Number(rec.jumlah_masuk || 0));
    }
    mCache.d.stockIn = mCache.d.stockIn.filter(s => s.id_masuk !== idMasuk);
    renderSection('master', { silent: true });
  }
  showToast(`Riwayat stok masuk ${idMasuk} dihapus.`, 'info');
  T('stok.delete', { id_masuk: idMasuk }, {
    diam: true,
    sesudah: [['master.list', {}], ['dash.data', {}], ['auth.boot', {}]]
  }).catch(err => {
    showToast(err.message, 'danger');
    renderSection('master', { silent: true, paksa: true });
  });
}

// ============================================================================
// 10. MODUL 5: ANALITIK, MONITORING JATUH TEMPO & EKSPOR EXCEL / PDF
// ============================================================================

function renderLaporan(el, data) {
  const allRows = (data && data.rows) || [];
  const f = AppState.laporanFilter;
  const q = AppState.searchQuery.toLowerCase();
  const isAdmin = AppState.boot?.me?.role === 'Admin SHE';
  const today = todayIso();
  const plus30 = new Date();
  plus30.setDate(plus30.getDate() + 30);
  const plus30Str = plus30.toISOString().slice(0, 10);

  let dueSoonCount = 0;
  allRows.forEach(r => {
    if (r.status === 'Selesai' && r.tanggal_jatuh_tempo_berikutnya && r.tanggal_jatuh_tempo_berikutnya <= plus30Str) {
      dueSoonCount++;
    }
  });

  const filtered = allRows.filter(r => {
    const tgl = String(r.tanggal_pengajuan || '').slice(0, 10);
    if (f.from && tgl < f.from) return false;
    if (f.to && tgl > f.to) return false;
    if (f.dept !== 'Semua' && r.department !== f.dept) return false;
    if (f.cat !== 'Semua' && r.kategori !== f.cat) return false;
    if (f.status !== 'Semua' && r.status !== f.status) return false;
    if (f.due === 'soon') {
      if (r.status !== 'Selesai' || !r.tanggal_jatuh_tempo_berikutnya || r.tanggal_jatuh_tempo_berikutnya > plus30Str) return false;
    } else if (f.due === 'overdue') {
      if (r.status !== 'Selesai' || !r.tanggal_jatuh_tempo_berikutnya || r.tanggal_jatuh_tempo_berikutnya >= today) return false;
    }
    if (q) {
      const hay = `${r.id_pengajuan} ${r.nama_pemohon} ${r.nik_karyawan} ${r.jabatan} ${r.nama_apd} ${r.kode_apd}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  AppState._filteredReportRows = filtered;

  el.innerHTML = `
    <div class="bento-grid">
      <div class="col-7 bento-card">
        <div class="card-header-flex">
          <div>
            <h2 class="card-title">Distribusi Pemakaian per Department</h2>
            <p class="card-subtitle">Total unit APD tersalurkan across 7 departemen operasional</p>
          </div>
          <span class="badge-pill badge-mint">Aktif &amp; Selesai</span>
        </div>
        <div class="svg-chart-wrap">${buildDeptBarSvg(data?.deptCounts || [])}</div>
      </div>

      <div class="col-5 bento-card" style="display:flex;flex-direction:column;justify-content:space-between;">
        <div>
          <div class="card-header-flex">
            <div>
              <h2 class="card-title">Pemakaian per Kategori APD</h2>
              <p class="card-subtitle">Komposisi distribusi (termasuk Lain-lain)</p>
            </div>
          </div>
          ${buildCategoryDonutHtml(data?.catCounts || [])}
        </div>
        <div class="alert-tile" style="background:var(--color-mint-bg);border-color:transparent;margin-bottom:0;margin-top:12px;">
          <div>
            <div style="font-size:11px;font-weight:700;color:var(--color-mint-text);text-transform:uppercase;">Due-Date Monitoring</div>
            <div style="font-size:14px;font-weight:700;color:var(--text-primary);">Jatuh Tempo ≤ 30 Hari: ${dueSoonCount} Item</div>
          </div>
          <button type="button" class="btn btn-sm btn-secondary" onclick="AppState.laporanFilter.due='soon';renderSection('laporan',{silent:true})">Lihat Daftar</button>
        </div>
      </div>

      <div class="col-12 bento-card">
        <div style="display:flex;flex-wrap:wrap;gap:10px;align-items:end;justify-content:space-between;margin-bottom:16px;">
          <div style="display:flex;flex-wrap:wrap;gap:10px;flex:1;">
            <div class="form-group" style="min-width:130px;">
              <label class="form-label" for="lfFrom">Dari Tanggal</label>
              <input type="date" class="form-control" id="lfFrom" value="${esc(f.from)}" onchange="setLapFilter('from',this.value)">
            </div>
            <div class="form-group" style="min-width:130px;">
              <label class="form-label" for="lfTo">Sampai Tanggal</label>
              <input type="date" class="form-control" id="lfTo" value="${esc(f.to)}" onchange="setLapFilter('to',this.value)">
            </div>
            ${isAdmin ? `
              <div class="form-group" style="min-width:140px;">
                <label class="form-label" for="lfDept">Department</label>
                <select class="form-select" id="lfDept" onchange="setLapFilter('dept',this.value)">
                  <option value="Semua">Semua Dept</option>
                  ${DEPARTMENTS.map(d => `<option value="${d}" ${f.dept === d ? 'selected' : ''}>${d}</option>`).join('')}
                </select>
              </div>` : ''}
            <div class="form-group" style="min-width:140px;">
              <label class="form-label" for="lfCat">Kategori APD</label>
              <select class="form-select" id="lfCat" onchange="setLapFilter('cat',this.value)">
                <option value="Semua">Semua Kategori</option>
                ${KATEGORI_APD.map(c => `<option value="${c}" ${f.cat === c ? 'selected' : ''}>${c}</option>`).join('')}
              </select>
            </div>
            <div class="form-group" style="min-width:130px;">
              <label class="form-label" for="lfStatus">Status</label>
              <select class="form-select" id="lfStatus" onchange="setLapFilter('status',this.value)">
                ${['Semua', 'Menunggu', 'Disetujui', 'Selesai', 'Ditolak'].map(s => `<option value="${s}" ${f.status === s ? 'selected' : ''}>${s}</option>`).join('')}
              </select>
            </div>
            <div class="form-group" style="min-width:165px;">
              <label class="form-label" for="lfDue">Status Jatuh Tempo</label>
              <select class="form-select" id="lfDue" onchange="setLapFilter('due',this.value)">
                <option value="Semua" ${f.due === 'Semua' ? 'selected' : ''}>Semua Periode</option>
                <option value="soon" ${f.due === 'soon' ? 'selected' : ''}>Mendekati (≤ 30 Hari)</option>
                <option value="overdue" ${f.due === 'overdue' ? 'selected' : ''}>Sudah Jatuh Tempo</option>
              </select>
            </div>
          </div>

          <div style="display:flex;gap:8px;flex-wrap:wrap;">
            <button type="button" class="btn btn-primary" onclick="exportExcelReport()">${ico('download', 16)} Unduh Excel (.xls)</button>
            <button type="button" class="btn btn-secondary" onclick="exportPdfReport()">${ico('file', 16)} Unduh PDF</button>
          </div>
        </div>

        <div class="card-header-flex" style="margin-bottom:10px;">
          <div>
            <h3 class="card-title">Laporan Distribusi &amp; Jatuh Tempo APD</h3>
            <p class="card-subtitle">Menampilkan ${filtered.length} dari ${allRows.length} entri item</p>
          </div>
          <button type="button" class="btn btn-sm btn-secondary" onclick="resetLapFilter()">Reset Filter</button>
        </div>

        <div class="table-responsive">
          <table class="data-table">
            <thead>
              <tr><th>ID Pengajuan</th><th>Tanggal</th><th>Pemohon &amp; Jabatan</th><th>Dept</th><th>Item APD</th><th>Qty</th><th>Status</th><th>Jatuh Tempo</th><th>BAST</th></tr>
            </thead>
            <tbody>
              ${filtered.length ? filtered.slice(0, 100).map(r => `
                <tr>
                  <td class="tabular"><strong>${esc(r.id_pengajuan)}</strong>${r._isArchive ? `<br><span class="badge-pill badge-archive" style="font-size:10px;padding:2px 7px;margin-top:3px;">Arsip</span>` : ''}</td>
                  <td>${fmtDateShort(r.tanggal_pengajuan)}</td>
                  <td><strong>${esc(r.nama_pemohon)}</strong><br><small style="color:var(--text-muted);">${esc(r.nik_karyawan)} • ${esc(r.jabatan)}</small></td>
                  <td><span class="badge-pill badge-neutral">${esc(r.department)}</span></td>
                  <td><strong>${esc(r.nama_apd)}</strong><br><small style="color:var(--text-muted);">${esc(r.kategori)}</small></td>
                  <td class="tabular">${r.jumlah} ${esc(r.satuan)}</td>
                  <td>${statusPillHtml(r.status)}</td>
                  <td>${r.tanggal_jatuh_tempo_berikutnya ? `<span class="badge-pill ${r.tanggal_jatuh_tempo_berikutnya < today ? 'badge-danger' : 'badge-mint'}">${fmtDateShort(r.tanggal_jatuh_tempo_berikutnya)}</span>` : '-'}</td>
                  <td>${(r.status === 'Disetujui' || r.status === 'Selesai') ? `<button type="button" class="btn btn-sm btn-secondary" onclick="previewBastPdf('${esc(r.id_pengajuan)}')">BAST</button>` : '-'}</td>
                </tr>
              `).join('') : '<tr><td colspan="9" style="text-align:center;color:var(--text-muted);">Tidak ada data sesuai filter.</td></tr>'}
            </tbody>
          </table>
        </div>
      </div>
    </div>`;
}

function buildCategoryDonutHtml(cats) {
  const total = cats.reduce((s, c) => s + Number(c.value || 0), 0);
  const palette = ['#051F20', '#163832', '#235347', '#3B8270', '#8EB69B', '#B8D8C2', '#5C6F68', '#9CA3AF'];
  const r = 42, cx = 56, cy = 56, circ = 2 * Math.PI * r;
  let offset = 0;

  const segs = total === 0
    ? `<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="var(--bg-muted-pill)" stroke-width="16"/>`
    : cats.map((c, idx) => {
        const val = Number(c.value || 0);
        if (!val) return '';
        const len = (val / total) * circ;
        const svg = `<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${palette[idx % palette.length]}" stroke-width="16" stroke-dasharray="${len} ${circ}" stroke-dashoffset="${-offset}" transform="rotate(-90 ${cx} ${cy})"/>`;
        offset += len;
        return svg;
      }).join('');

  const legend = cats.filter(c => c.value > 0 || c.label === 'Lain-lain').slice(0, 6).map((c, idx) => `
    <div style="display:flex;justify-content:space-between;align-items:center;font-size:12.5px;gap:8px;">
      <span style="display:flex;align-items:center;gap:6px;">
        <span style="width:9px;height:9px;border-radius:50%;background:${palette[idx % palette.length]};display:inline-block;"></span>
        ${esc(c.label)}
      </span>
      <strong class="tabular">${total ? Math.round((c.value / total) * 100) : 0}%</strong>
    </div>`).join('');

  return `
    <div style="display:flex;align-items:center;gap:18px;flex-wrap:wrap;">
      <svg width="112" height="112" viewBox="0 0 112 112" style="flex-shrink:0;" aria-label="Diagram donat kategori APD">
        ${segs}
        <text x="${cx}" y="${cy + 2}" text-anchor="middle" font-family="Plus Jakarta Sans, sans-serif" font-size="18" font-weight="700" fill="var(--text-primary)">${total}</text>
        <text x="${cx}" y="${cy + 16}" text-anchor="middle" font-size="10" fill="var(--text-muted)">Unit</text>
      </svg>
      <div style="flex:1;min-width:160px;display:flex;flex-direction:column;gap:5px;">
        ${legend || '<span style="color:var(--text-muted);font-size:12px;">Belum ada pemakaian selesai.</span>'}
      </div>
    </div>`;
}

function setLapFilter(k, v) {
  AppState.laporanFilter[k] = v;
  renderSection('laporan', { silent: true });
}
function resetLapFilter() {
  AppState.laporanFilter = { from: '', to: '', dept: 'Semua', cat: 'Semua', status: 'Semua', due: 'Semua' };
  AppState.searchQuery = '';
  document.getElementById('globalSearchInput').value = '';
  renderSection('laporan', { silent: true });
}

function exportExcelReport() {
  const rows = AppState._filteredReportRows || [];
  if (!rows.length) return showToast('Tidak ada data untuk diekspor.', 'warning');

  const cols = ['ID Pengajuan', 'Tanggal Pengajuan', 'Tanggal Serah Terima', 'NIK', 'Nama Pemohon', 'Jabatan', 'Department', 'Jenis Pengajuan', 'Kode APD', 'Nama APD', 'Kategori', 'Jumlah', 'Satuan', 'Status', 'Periode Jatuh Tempo', 'Jatuh Tempo Berikutnya'];
  const headerXml = cols.map(c => `<Cell><Data ss:Type="String">${esc(c)}</Data></Cell>`).join('');
  const bodyXml = rows.map(r => {
    const vals = [r.id_pengajuan, r.tanggal_pengajuan, r.tanggal_serah_terima || '-', r.nik_karyawan, r.nama_pemohon, r.jabatan, r.department, r.jenis_pengajuan, r.kode_apd, r.nama_apd, r.kategori, r.jumlah, r.satuan, r.status, r.periode_jatuh_tempo || '-', r.tanggal_jatuh_tempo_berikutnya || '-'];
    return '<Row>' + vals.map((v, idx) => `<Cell><Data ss:Type="${idx === 11 ? 'Number' : 'String'}">${esc(v)}</Data></Cell>`).join('') + '</Row>';
  }).join('');

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<?mso-application progid="Excel.Sheet"?>
<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet" xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">
  <Worksheet ss:Name="Laporan APD">
    <Table><Row>${headerXml}</Row>${bodyXml}</Table>
  </Worksheet>
</Workbook>`;

  const blob = new Blob([xml], { type: 'application/vnd.ms-excel;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `Laporan-APD-${todayIso()}.xls`;
  document.body.appendChild(a);
  a.click();
  setTimeout(() => { URL.revokeObjectURL(url); a.remove(); }, 500);
  showToast('File Excel (.xls) berhasil diunduh.', 'success');
}

function exportPdfReport() {
  const rows = AppState._filteredReportRows || [];
  if (!rows.length) return showToast('Tidak ada data untuk diekspor.', 'warning');
  const f = AppState.laporanFilter;
  const filterDesc = `Dept: ${f.dept}, Kategori: ${f.cat}, Status: ${f.status}`;
  T('laporan.reportPdf', { rows, filterDesc }).then(res => {
    openPreviewModal('Pratinjau Laporan PDF', {
      type: 'pdf',
      base64: res.base64,
      fileName: res.fileName,
      htmlPreview: res.htmlPreview
    });
  }).catch(err => showToast(err.message, 'danger'));
}

// ============================================================================
// 11. MODUL 6A: DATABASE KARYAWAN (ADMIN SHE)
// ============================================================================

function renderKaryawan(el, data) {
  const emps = (data && data.employees) || [];
  AppState._employeesList = emps;
  const q = AppState.searchQuery.toLowerCase();

  let activeCount = 0;
  emps.forEach(k => { if (k.status_aktif === 'Aktif') activeCount++; });

  const filtered = emps.filter(k => {
    if (AppState.empFilterDept !== 'Semua' && k.department !== AppState.empFilterDept) return false;
    if (q) {
      const hay = `${k.nik} ${k.nama_lengkap} ${k.jabatan} ${k.department} ${k.no_hp}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  el.innerHTML = `
    <div class="bento-grid">
      <div class="col-4 bento-card kpi-card">
        <div class="kpi-top"><div><div class="kpi-label">Total Karyawan Terdaftar</div><div class="kpi-value tabular">${emps.length}</div></div><div class="kpi-icon-circle">${ico('karyawan', 20)}</div></div>
        <div class="kpi-unit">Tersedia di form pengajuan APD</div>
      </div>
      <div class="col-4 bento-card kpi-card">
        <div class="kpi-top"><div><div class="kpi-label">Karyawan Aktif</div><div class="kpi-value tabular">${activeCount}</div></div><div class="kpi-icon-circle">${ico('check', 20)}</div></div>
        <div class="kpi-unit">Dapat dipilih untuk pengajuan</div>
      </div>
      <div class="col-4 bento-card bento-card-highlight kpi-card">
        <div class="kpi-top"><div><div class="kpi-label">Departemen Tercakup</div><div class="kpi-value tabular">7</div></div><div class="kpi-icon-circle glass">${ico('shield', 20)}</div></div>
        <div class="kpi-unit">Produksi s/d Operation</div>
      </div>

      <div class="col-12 bento-card">
        <div class="card-header-flex">
          <div>
            <h2 class="card-title">Database Karyawan</h2>
            <p class="card-subtitle">Kelola master data karyawan agar proses pengajuan APD lebih cepat dan akurat (auto-fill NIK, Nama, Jabatan).</p>
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;">
            <button type="button" class="btn btn-mint" onclick="openImportKaryawanModal()">${ico('upload', 16)} Impor Massal (CSV/Excel)</button>
            <button type="button" class="btn btn-primary" onclick="openKaryawanModal()">${ico('plus', 17)} Tambah Karyawan</button>
          </div>
        </div>

        <div class="chip-filter-row">
          ${['Semua'].concat(DEPARTMENTS).map(d => `<button type="button" class="chip-btn ${AppState.empFilterDept === d ? 'active' : ''}" onclick="AppState.empFilterDept='${d}';renderSection('karyawan',{silent:true})">${d}</button>`).join('')}
        </div>

        <div class="table-responsive">
          <table class="data-table">
            <thead><tr><th>NIK</th><th>Nama Lengkap</th><th>Jabatan</th><th>Department</th><th>No. HP</th><th>Status</th><th>Aksi</th></tr></thead>
            <tbody>
              ${filtered.length ? filtered.map(k => `
                <tr>
                  <td class="tabular"><strong>${esc(k.nik)}</strong></td>
                  <td><strong>${esc(k.nama_lengkap)}</strong></td>
                  <td>${esc(k.jabatan)}</td>
                  <td><span class="badge-pill badge-neutral">${esc(k.department)}</span></td>
                  <td class="tabular">${esc(k.no_hp || '-')}</td>
                  <td><span class="badge-pill ${k.status_aktif === 'Aktif' ? 'badge-mint' : 'badge-danger'}">${esc(k.status_aktif)}</span></td>
                  <td style="white-space:nowrap;">
                    <button type="button" class="btn btn-sm btn-secondary" onclick="openKaryawanModal('${esc(k.nik)}')">${ico('edit', 14)} Edit</button>
                    <button type="button" class="btn btn-sm btn-ghost-danger" onclick="openDeleteKaryawanModal('${esc(k.nik)}')">${ico('trash', 14)} Hapus</button>
                  </td>
                </tr>
              `).join('') : '<tr><td colspan="7" style="text-align:center;color:var(--text-muted);">Belum ada data karyawan sesuai filter.</td></tr>'}
            </tbody>
          </table>
        </div>
      </div>
    </div>`;
}

function openKaryawanModal(nik) {
  const emp = nik ? (AppState._employeesList || []).find(x => String(x.nik) === String(nik)) : null;
  document.getElementById('formModalTitle').textContent = emp ? `Edit Karyawan (${emp.nik})` : 'Tambah Karyawan Baru';
  document.getElementById('formModalBody').innerHTML = `
    <form onsubmit="saveKaryawanForm(event)">
      <div class="form-grid form-grid-2">
        <div class="form-group">
          <label class="form-label" for="kNik">NIK Karyawan</label>
          <input class="form-control" id="kNik" value="${esc(emp?.nik || '')}" ${emp ? 'readonly' : ''} required>
        </div>
        <div class="form-group">
          <label class="form-label" for="kNama">Nama Lengkap</label>
          <input class="form-control" id="kNama" value="${esc(emp?.nama_lengkap || '')}" required>
        </div>
        <div class="form-group">
          <label class="form-label" for="kJabatan">Jabatan</label>
          <input class="form-control" id="kJabatan" value="${esc(emp?.jabatan || '')}" placeholder="Mis. Operator, Mekanik" required>
        </div>
        <div class="form-group">
          <label class="form-label" for="kDept">Department</label>
          <select class="form-select" id="kDept">
            ${renderDeptSelectOptions(emp?.department)}
          </select>
          ${renderInlineAddDeptHtml('kDept', false)}
        </div>
        <div class="form-group">
          <label class="form-label" for="kHp">No. HP / WhatsApp (Opsional)</label>
          <input class="form-control" id="kHp" value="${esc(emp?.no_hp || '')}" placeholder="08xxxxxxxxxx">
        </div>
        <div class="form-group">
          <label class="form-label" for="kStatus">Status</label>
          <select class="form-select" id="kStatus">
            <option value="Aktif" ${emp?.status_aktif !== 'Nonaktif' ? 'selected' : ''}>Aktif</option>
            <option value="Nonaktif" ${emp?.status_aktif === 'Nonaktif' ? 'selected' : ''}>Nonaktif</option>
          </select>
        </div>
      </div>
      <div style="display:flex;justify-content:flex-end;gap:10px;margin-top:18px;">
        <button type="button" class="btn btn-secondary" onclick="closeModal('formModal')">Batal</button>
        <button type="submit" class="btn btn-primary">Simpan Karyawan</button>
      </div>
    </form>`;
  openModal('formModal');
}

function saveKaryawanForm(e) {
  e.preventDefault();
  const payload = {
    nik: document.getElementById('kNik').value.trim(),
    nama_lengkap: document.getElementById('kNama').value.trim(),
    jabatan: document.getElementById('kJabatan').value.trim(),
    department: document.getElementById('kDept').value,
    no_hp: document.getElementById('kHp').value.trim(),
    status_aktif: document.getElementById('kStatus').value
  };
  closeModal('formModal');
  const kKey = Data.kunci('karyawan.list', {});
  const kCache = Data.c[kKey];
  if (kCache && kCache.d && kCache.d.employees) {
    const idx = kCache.d.employees.findIndex(x => String(x.nik) === String(payload.nik));
    if (idx > -1) Object.assign(kCache.d.employees[idx], payload);
    else kCache.d.employees.unshift(payload);
    renderSection('karyawan', { silent: true });
  }
  showToast(`Data karyawan ${payload.nama_lengkap} disimpan.`, 'success');
  T('karyawan.save', payload, {
    diam: true,
    sesudah: [['karyawan.list', {}], ['pengajuan.context', {}]]
  }).then(() => {
    if (AppState.currentPage === 'karyawan') renderSection('karyawan', { silent: true });
  }).catch(err => {
    showToast(err.message, 'danger');
    renderSection('karyawan', { silent: true, paksa: true });
  });
}

function openDeleteKaryawanModal(nik) {
  const emp = (AppState._employeesList || []).find(x => String(x.nik) === String(nik));
  document.getElementById('formModalTitle').textContent = `Hapus Karyawan ${nik}?`;
  document.getElementById('formModalBody').innerHTML = `
    <p>Hapus data karyawan <strong>${esc(emp ? emp.nama_lengkap : nik)}</strong> dari Database Karyawan?</p>
    <div style="display:flex;justify-content:flex-end;gap:10px;margin-top:16px;">
      <button type="button" class="btn btn-secondary" onclick="closeModal('formModal')">Batal</button>
      <button type="button" class="btn btn-danger" onclick="confirmDeleteKaryawan('${esc(nik)}')">Ya, Hapus</button>
    </div>`;
  openModal('formModal');
}

function confirmDeleteKaryawan(nik) {
  closeModal('formModal');
  const kKey = Data.kunci('karyawan.list', {});
  const kCache = Data.c[kKey];
  if (kCache && kCache.d && kCache.d.employees) {
    kCache.d.employees = kCache.d.employees.filter(x => String(x.nik) !== String(nik));
    renderSection('karyawan', { silent: true });
  }
  showToast(`Karyawan ${nik} dihapus.`, 'info');
  T('karyawan.delete', { nik }, {
    diam: true,
    sesudah: [['karyawan.list', {}], ['pengajuan.context', {}]]
  }).catch(err => {
    showToast(err.message, 'danger');
    renderSection('karyawan', { silent: true, paksa: true });
  });
}

function openImportKaryawanModal() {
  document.getElementById('formModalTitle').textContent = 'Impor Massal Database Karyawan';
  document.getElementById('formModalBody').innerHTML = `
    <form onsubmit="submitImportKaryawan(event)">
      <p style="font-size:12.5px;color:var(--text-muted);margin-top:0;">Tempel baris data dari Excel / CSV dengan urutan kolom dipisah koma (<code>,</code>) atau tab:<br><strong>NIK, Nama Lengkap, Jabatan, Department, No HP</strong></p>
      <div class="form-group">
        <label class="form-label" for="impKaryawanText">Data Karyawan</label>
        <textarea class="form-control" id="impKaryawanText" style="min-height:140px;font-family:monospace;font-size:12.5px;" placeholder="2024001, Andi Saputra, Operator Produksi, Produksi, 08123456789&#10;2024002, Siska Amelia, Mekanik, Plant, 08129876543" required></textarea>
      </div>
      <div style="display:flex;justify-content:flex-end;gap:10px;margin-top:16px;">
        <button type="button" class="btn btn-secondary" onclick="closeModal('formModal')">Batal</button>
        <button type="submit" class="btn btn-primary">Impor Sekarang</button>
      </div>
    </form>`;
  openModal('formModal');
}

function submitImportKaryawan(e) {
  e.preventDefault();
  const raw = document.getElementById('impKaryawanText').value.trim();
  const lines = raw.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
  const rows = lines.map(line => {
    const parts = line.includes('\t') ? line.split('\t') : line.split(',');
    return {
      nik: (parts[0] || '').trim(),
      nama_lengkap: (parts[1] || '').trim(),
      jabatan: (parts[2] || 'Staff').trim(),
      department: (parts[3] || '').trim(),
      no_hp: (parts[4] || '').trim()
    };
  });
  closeModal('formModal');
  T('karyawan.importBatch', { rows }, {
    sesudah: [['karyawan.list', {}], ['pengajuan.context', {}]]
  }).then(r => {
    showToast(`Impor selesai: +${r.inserted} baru, ${r.updated} diperbarui, ${r.skipped} dilewati.`, 'success');
    renderSection('karyawan', { silent: true });
  }).catch(err => showToast(err.message, 'danger'));
}

// ============================================================================
// 11B. MODUL 6B: MANAJEMEN PENGGUNA & HAK AKSES (ADMIN SHE)
// ============================================================================

function renderPengguna(el, data) {
  const users = (data && data.users) || [];
  AppState._usersList = users;
  const q = AppState.searchQuery.toLowerCase();

  let admins = 0, active = 0;
  users.forEach(u => {
    if (u.role === 'Admin SHE') admins++;
    if (u.status_aktif === 'Aktif') active++;
  });

  const filtered = users.filter(u => {
    if (AppState.userFilterDept !== 'Semua' && u.department !== AppState.userFilterDept) return false;
    if (q) {
      const hay = `${u.user_id} ${u.nama_lengkap} ${u.email_atau_username} ${u.nik} ${u.jabatan}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  el.innerHTML = `
    <div class="bento-grid">
      <div class="col-3 bento-card kpi-card">
        <div class="kpi-top"><div><div class="kpi-label">Total Pengguna</div><div class="kpi-value tabular">${users.length}</div></div><div class="kpi-icon-circle">${ico('pengguna', 20)}</div></div>
        <div class="kpi-unit">Terdaftar di sistem</div>
      </div>
      <div class="col-3 bento-card kpi-card">
        <div class="kpi-top"><div><div class="kpi-label">Admin SHE</div><div class="kpi-value tabular">${admins}</div></div><div class="kpi-icon-circle">${ico('shield', 20)}</div></div>
        <div class="kpi-unit">Akses penuh sistem</div>
      </div>
      <div class="col-3 bento-card kpi-card">
        <div class="kpi-top"><div><div class="kpi-label">Departemen Aktif</div><div class="kpi-value tabular">7</div></div><div class="kpi-icon-circle">${ico('master', 20)}</div></div>
        <div class="kpi-unit">Unit operasional</div>
      </div>
      <div class="col-3 bento-card bento-card-highlight kpi-card">
        <div class="kpi-top"><div><div class="kpi-label">Akun Aktif</div><div class="kpi-value tabular">${active}</div></div><div class="kpi-icon-circle glass">${ico('check', 20)}</div></div>
        <div class="kpi-unit">Status terverifikasi</div>
      </div>

      <div class="col-12 bento-card">
        <div class="card-header-flex">
          <div>
            <h2 class="card-title">Manajemen Pengguna &amp; Hak Akses</h2>
            <p class="card-subtitle">Kelola akun pengguna, penugasan departemen, dan peran akses SHE APD Hub.</p>
          </div>
          <button type="button" class="btn btn-primary" onclick="openUserModal()">${ico('plus', 17)} Tambah Pengguna</button>
        </div>

        <div class="chip-filter-row">
          ${['Semua'].concat(DEPARTMENTS).map(d => `<button type="button" class="chip-btn ${AppState.userFilterDept === d ? 'active' : ''}" onclick="AppState.userFilterDept='${d}';renderSection('pengguna',{silent:true})">${d}</button>`).join('')}
        </div>

        <div class="table-responsive">
          <table class="data-table">
            <thead><tr><th>User ID</th><th>Nama Lengkap</th><th>NIK</th><th>Jabatan</th><th>Department</th><th>Role</th><th>Status Aktif</th><th>Aksi</th></tr></thead>
            <tbody>
              ${filtered.map(u => `
                <tr>
                  <td class="tabular"><strong>${esc(u.user_id)}</strong></td>
                  <td>
                    <div style="display:flex;align-items:center;gap:10px;">
                      <div class="avatar-sm">${esc(initials(u.nama_lengkap))}</div>
                      <div><strong>${esc(u.nama_lengkap)}</strong><br><small style="color:var(--text-muted);">${esc(u.email_atau_username)}</small></div>
                    </div>
                  </td>
                  <td class="tabular">${esc(u.nik)}</td>
                  <td>${esc(u.jabatan || '-')}</td>
                  <td><span class="badge-pill badge-neutral">${esc(u.department)}</span></td>
                  <td><span class="badge-pill ${u.role === 'Admin SHE' ? 'badge-dark' : 'badge-mint'}">${u.role === 'Admin SHE' ? 'Admin SHE' : 'User Department'}</span></td>
                  <td>
                    <label class="switch-toggle" aria-label="Status aktif ${esc(u.nama_lengkap)}">
                      <input type="checkbox" ${u.status_aktif === 'Aktif' ? 'checked' : ''} onchange="toggleUserStatus('${esc(u.user_id)}')">
                      <span class="switch-slider"></span>
                    </label>
                  </td>
                  <td>
                    <button type="button" class="btn btn-sm btn-secondary" onclick="openUserModal('${esc(u.user_id)}')">${ico('edit', 14)} Edit</button>
                  </td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      </div>
    </div>`;
}

function openUserModal(uid) {
  const u = uid ? (AppState._usersList || []).find(x => x.user_id === uid) : null;
  document.getElementById('formModalTitle').textContent = u ? `Edit Pengguna ${u.user_id}` : 'Tambah Pengguna Baru';
  document.getElementById('formModalBody').innerHTML = `
    <form onsubmit="saveUserForm(event)">
      <input type="hidden" id="uId" value="${esc(u?.user_id || '')}">
      <div class="form-grid form-grid-2">
        <div class="form-group">
          <label class="form-label" for="uName">Username atau Email</label>
          <input class="form-control" id="uName" value="${esc(u?.email_atau_username || '')}" required>
        </div>
        <div class="form-group">
          <label class="form-label" for="uFull">Nama Lengkap</label>
          <input class="form-control" id="uFull" value="${esc(u?.nama_lengkap || '')}" required>
        </div>
        <div class="form-group">
          <label class="form-label" for="uNik">NIK Karyawan</label>
          <input class="form-control" id="uNik" value="${esc(u?.nik || '')}" required>
        </div>
        <div class="form-group">
          <label class="form-label" for="uJbt">Jabatan</label>
          <input class="form-control" id="uJbt" value="${esc(u?.jabatan || '')}" required>
        </div>
        <div class="form-group">
          <label class="form-label" for="uDept">Department</label>
          <select class="form-select" id="uDept">
            ${renderDeptSelectOptions(u?.department)}
          </select>
          ${renderInlineAddDeptHtml('uDept', false)}
        </div>
        <div class="form-group">
          <label class="form-label" for="uRole">Role Akses</label>
          <select class="form-select" id="uRole">
            <option value="User" ${u?.role !== 'Admin SHE' ? 'selected' : ''}>User Department</option>
            <option value="Admin SHE" ${u?.role === 'Admin SHE' ? 'selected' : ''}>Admin SHE</option>
          </select>
        </div>
        <div class="form-group" style="grid-column:span 2;">
          <label class="form-label" for="uPass">${u ? 'Kata Sandi Baru (Kosongkan jika tidak diubah)' : 'Kata Sandi (Kosongkan untuk generate otomatis)'}</label>
          <input type="password" class="form-control" id="uPass" placeholder="Minimal 6 karakter">
        </div>
      </div>
      <div style="display:flex;justify-content:flex-end;gap:10px;margin-top:18px;">
        <button type="button" class="btn btn-secondary" onclick="closeModal('formModal')">Batal</button>
        <button type="submit" class="btn btn-primary">Simpan Pengguna</button>
      </div>
    </form>`;
  openModal('formModal');
}

function saveUserForm(e) {
  e.preventDefault();
  const payload = {
    user_id: document.getElementById('uId').value,
    email_atau_username: document.getElementById('uName').value.trim(),
    nama_lengkap: document.getElementById('uFull').value.trim(),
    nik: document.getElementById('uNik').value.trim(),
    jabatan: document.getElementById('uJbt').value.trim(),
    department: document.getElementById('uDept').value,
    role: document.getElementById('uRole').value,
    password: document.getElementById('uPass').value
  };
  closeModal('formModal');
  T('users.save', payload, {
    sesudah: [['users.list', {}]]
  }).then(res => {
    if (res.generatedPassword) {
      document.getElementById('formModalTitle').textContent = 'Akun Pengguna Berhasil Dibuat';
      document.getElementById('formModalBody').innerHTML = `
        <p>Catat kata sandi sementara untuk <strong>${esc(payload.email_atau_username)}</strong> (hanya tampil satu kali):</p>
        <div class="alert-tile">
          <code style="font-size:16px;font-weight:700;">${esc(res.generatedPassword)}</code>
          <button type="button" class="btn btn-sm btn-primary" onclick="navigator.clipboard?.writeText('${esc(res.generatedPassword)}');showToast('Sandi disalin!','success')">Salin</button>
        </div>
        <div style="text-align:right;margin-top:14px;"><button type="button" class="btn btn-secondary" onclick="closeModal('formModal')">Tutup</button></div>`;
      openModal('formModal');
    } else {
      showToast('Data pengguna berhasil disimpan.', 'success');
    }
    renderSection('pengguna', { silent: true });
  }).catch(err => showToast(err.message, 'danger'));
}

function toggleUserStatus(uid) {
  T('users.toggleStatus', { user_id: uid }, {
    sesudah: [['users.list', {}]]
  }).then(r => showToast(`Status ${uid} diubah ke ${r.status_aktif}`, 'info'))
    .catch(err => {
      showToast(err.message, 'danger');
      renderSection('pengguna', { paksa: true });
    });
}

// ============================================================================
// 12. MODUL 7: PENGATURAN, PROFIL, MIGRASI DATABASE & LOG AKTIVITAS
// ============================================================================

function renderPengaturan(el, data) {
  const me = AppState.boot?.me || {};
  const isAdmin = me.role === 'Admin SHE';
  if (!isAdmin) {
    navigateTo('dashboard');
    return;
  }
  const cfg = (data && data.config) || {};
  const res = (data && data.resources) || {};
  const logs = (data && data.logs) || [];
  if (data && Array.isArray(data.departments)) syncDepartments(data.departments);

  el.innerHTML = `
    <div class="bento-grid">
      <!-- Profil Akun (Admin SHE) -->
      <div class="col-6 bento-card">
        <div class="card-header-flex">
          <div>
            <h2 class="card-title">Profil Akun &amp; Keamanan</h2>
            <p class="card-subtitle">Informasi akun aktif &amp; ganti kata sandi Admin SHE</p>
          </div>
          <span class="badge-pill badge-mint">${esc(me.role)}</span>
        </div>
        <div style="display:flex;align-items:center;gap:14px;padding:12px 14px;border-radius:14px;background:var(--bg-surface-alt);margin-bottom:16px;">
          <div class="avatar-btn" style="width:52px;height:52px;font-size:17px;">${esc(initials(me.nama_lengkap))}</div>
          <div>
            <div style="font-weight:700;font-size:16px;">${esc(me.nama_lengkap)}</div>
            <div style="font-size:12.5px;color:var(--text-muted);">NIK: ${esc(me.nik || '-')} • ${esc(me.jabatan || '-')} • Dept ${esc(me.department)}</div>
          </div>
        </div>

        <form onsubmit="submitChangePassword(event)" class="form-grid">
          <div class="form-group">
            <label class="form-label" for="oldPwd">Kata Sandi Lama</label>
            <input type="password" class="form-control" id="oldPwd" required>
          </div>
          <div class="form-group">
            <label class="form-label" for="newPwd">Kata Sandi Baru (Min. 6 karakter)</label>
            <input type="password" class="form-control" id="newPwd" minlength="6" required>
          </div>
          <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;margin-top:4px;">
            <div style="display:flex;gap:8px;flex-wrap:wrap;">
              <button type="button" class="btn btn-secondary" onclick="toggleTheme()">Ganti Tema</button>
              <button type="button" class="btn btn-mint" onclick="navigateTo('pengguna')">${ico('pengguna', 16)} Kelola Pengguna</button>
              <button type="button" class="btn btn-ghost-danger" onclick="handleLogout()">Keluar</button>
            </div>
            <button type="submit" class="btn btn-primary">Perbarui Kata Sandi</button>
          </div>
        </form>
      </div>

      ${isAdmin ? `
        <!-- Identitas Perusahaan, Logo & Background Login (Admin SHE) -->
        <div class="col-6 bento-card">
          <div class="card-header-flex">
            <div>
              <h2 class="card-title">Identitas Perusahaan, Logo &amp; Tampilan</h2>
              <p class="card-subtitle">Kustomisasi nama perusahaan, logo halaman login, dan background login</p>
            </div>
          </div>
          <form onsubmit="submitSettingsSave(event)" class="form-grid">
            <div class="form-grid form-grid-2">
              <div class="form-group">
                <label class="form-label" for="cfgAppName">Nama Aplikasi</label>
                <input class="form-control" id="cfgAppName" value="${esc(cfg.APP_NAME || 'SHE APD Hub')}" required>
              </div>
              <div class="form-group">
                <label class="form-label" for="cfgOrgName">Nama Perusahaan / Sub-Judul</label>
                <input class="form-control" id="cfgOrgName" value="${esc(cfg.ORG_NAME || 'Personal Protective Equipment Management')}">
              </div>
            </div>

            <div class="form-group">
              <label class="form-label" for="cfgLogoUrl">Logo Perusahaan (Halaman Login &amp; Tanda Terima PDF)</label>
              <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;">
                <input class="form-control" style="flex:1;min-width:180px;" id="cfgLogoUrl" value="${esc(cfg.LOGO_URL || '')}" placeholder="URL gambar logo atau unggah file di samping">
                <input type="file" id="uploadLogoInput" accept="image/*" class="d-none" onchange="handleBrandingUpload(this.files[0], 'LOGO_URL')">
                <button type="button" class="btn btn-sm btn-mint" onclick="document.getElementById('uploadLogoInput').click()">${ico('upload', 15)} Unggah Logo</button>
                ${cfg.LOGO_URL ? `<button type="button" class="btn btn-sm btn-secondary" onclick="resetBrandingAsset('LOGO_URL')">Reset</button>` : ''}
              </div>
            </div>

            <div class="form-group">
              <label class="form-label" for="cfgLoginBgUrl">Background Halaman Login (Gambar Apapun)</label>
              <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;">
                <input class="form-control" style="flex:1;min-width:180px;" id="cfgLoginBgUrl" value="${esc(cfg.LOGIN_BG_URL || '')}" placeholder="URL gambar background atau unggah file di samping">
                <input type="file" id="uploadBgInput" accept="image/*" class="d-none" onchange="handleBrandingUpload(this.files[0], 'LOGIN_BG_URL')">
                <button type="button" class="btn btn-sm btn-mint" onclick="document.getElementById('uploadBgInput').click()">${ico('camera', 15)} Unggah Background</button>
                ${cfg.LOGIN_BG_URL ? `<button type="button" class="btn btn-sm btn-secondary" onclick="resetBrandingAsset('LOGIN_BG_URL')">Reset</button>` : ''}
              </div>
            </div>

            <div class="form-grid form-grid-2">
              <div class="form-group">
                <label class="form-label" for="cfgBastBgMode">Background Graphic Tanda Terima (BAST)</label>
                <select class="form-select" id="cfgBastBgMode">
                  <option value="corporate" ${(cfg.BAST_BG_MODE || 'corporate') === 'corporate' ? 'selected' : ''}>Corporate + Watermark Logo</option>
                  <option value="minimal" ${cfg.BAST_BG_MODE === 'minimal' ? 'selected' : ''}>Polos Bersih</option>
                  <option value="custom" ${cfg.BAST_BG_MODE === 'custom' ? 'selected' : ''}>Gambar Background Custom</option>
                </select>
              </div>
              <div class="form-group">
                <label class="form-label" for="cfgBastColor">Warna Aksen Tanda Terima (HEX)</label>
                <div style="display:flex;gap:8px;align-items:center;">
                  <input type="color" id="cfgBastColorPicker" value="${esc(cfg.BAST_ACCENT_COLOR || '#235347')}" style="width:44px;height:44px;border:1px solid var(--border-color);border-radius:10px;background:transparent;cursor:pointer;" oninput="document.getElementById('cfgBastColor').value=this.value">
                  <input class="form-control" id="cfgBastColor" value="${esc(cfg.BAST_ACCENT_COLOR || '#235347')}" pattern="^#[0-9A-Fa-f]{6}$">
                </div>
              </div>
            </div>

            <div class="form-group">
              <label class="form-label" for="cfgBastBgUrl">Gambar Background Graphic Tanda Terima Custom</label>
              <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;">
                <input class="form-control" style="flex:1;min-width:180px;" id="cfgBastBgUrl" value="${esc(cfg.BAST_BG_URL || '')}" placeholder="URL gambar watermark/background BAST atau unggah di samping">
                <input type="file" id="uploadBastBgInput" accept="image/*" class="d-none" onchange="handleBrandingUpload(this.files[0], 'BAST_BG_URL')">
                <button type="button" class="btn btn-sm btn-mint" onclick="document.getElementById('uploadBastBgInput').click()">${ico('camera', 15)} Unggah BG BAST</button>
                ${cfg.BAST_BG_URL ? `<button type="button" class="btn btn-sm btn-secondary" onclick="resetBrandingAsset('BAST_BG_URL')">Reset</button>` : ''}
              </div>
            </div>

            <div class="form-group">
              <label class="form-label" for="cfgEmails">Email Penerima Alert Admin SHE (pisahkan koma)</label>
              <input class="form-control" id="cfgEmails" value="${esc(cfg.ADMIN_SHE_EMAILS || '')}" placeholder="she1@company.co.id, she2@company.co.id">
            </div>
            <div class="form-group" style="flex-direction:row;align-items:center;justify-content:space-between;">
              <label class="form-label" for="cfgNotifAktif">Aktifkan Antrean Notifikasi Email</label>
              <label class="switch-toggle">
                <input type="checkbox" id="cfgNotifAktif" ${cfg.EMAIL_NOTIF_AKTIF === 'true' ? 'checked' : ''}>
                <span class="switch-slider"></span>
              </label>
            </div>
            <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
              <span style="font-size:12px;color:var(--text-muted);">Latensi API terakhir: <strong>${API.lastMs} ms</strong></span>
              <button type="submit" class="btn btn-primary">Simpan Pengaturan</button>
            </div>
          </form>
        </div>

        <!-- Migrasi Database Antar-Spreadsheet (gas-migrasi-database) + Persentase Pemakaian & Arsip -->
        <div class="col-7 bento-card">
          <div class="card-header-flex">
            <div>
              <h2 class="card-title">Migrasi &amp; Delta-Sync Database Spreadsheet</h2>
              <p class="card-subtitle">Pantau kapasitas database, impor idempoten, serta pindah database tanpa kehilangan riwayat lama</p>
            </div>
            <span class="badge-pill badge-mint">Dry-Run Aman</span>
          </div>

          <div id="dbUsageBox">
            ${renderDbUsageHtml(data?.dbUsage)}
          </div>

          <div class="form-group">
            <label class="form-label" for="migSourceId">ID atau URL Google Spreadsheet Lama</label>
            <div style="display:flex;gap:8px;flex-wrap:wrap;">
              <input class="form-control" style="flex:1;min-width:220px;" id="migSourceId" placeholder="https://docs.google.com/spreadsheets/d/...">
              <button type="button" class="btn btn-secondary" onclick="runMigration(true)">Pindai (Dry-Run)</button>
              <button type="button" class="btn btn-primary" onclick="runMigration(false)">Jalankan Delta-Sync</button>
              <button type="button" class="btn btn-mint" onclick="linkArchiveManual()" title="Tautkan tanpa menyalin baris agar riwayat tetap terbaca">Tautkan Arsip</button>
            </div>
            <label style="display:inline-flex;align-items:center;gap:8px;font-size:12px;color:var(--text-secondary);margin-top:8px;cursor:pointer;">
              <input type="checkbox" id="migLinkArchive" checked>
              <span>Tautkan juga spreadsheet lama sebagai <strong>Arsip Riwayat</strong> agar transaksi lama tetap terbaca otomatis</span>
            </label>
          </div>
          <div id="migrationResultBox" style="margin-top:14px;">
            ${renderMigrationReportHtml(AppState.migrationPreview)}
          </div>

          <div class="db-archive-panel">
            <div class="card-header-flex" style="margin-bottom:6px;">
              <div>
                <h3 class="card-title" style="font-size:14.5px;">Perpindahan Database &amp; Arsip Riwayat Terhubung</h3>
                <p class="card-subtitle">Riwayat transaksi &amp; stok masuk dari database lama tetap terbaca (baca-saja) di Antrean, Laporan, Dashboard, dan BAST PDF</p>
              </div>
              <button type="button" class="btn btn-sm btn-primary" onclick="openRotateDbModal()">${ico('upload', 15)} Pindah Database Baru</button>
            </div>
            <div id="dbArchivesBox">
              ${renderArchivesListHtml(data?.archives)}
            </div>
          </div>
        </div>

        <!-- Utilitas Server & Referensi Penyimpanan -->
        <div class="col-5 bento-card">
          <div class="card-header-flex">
            <div>
              <h2 class="card-title">Utilitas Cache &amp; Storage ID</h2>
              <p class="card-subtitle">Diagnostik Turbo2 &amp; ID Workspace (Baca-Saja)</p>
            </div>
          </div>
          <div style="display:flex;flex-direction:column;gap:8px;font-size:12.5px;margin-bottom:14px;">
            <div class="alert-tile" style="margin:0;"><span>Spreadsheet ID</span><code style="font-size:11px;">${esc((res.spreadsheetId || '-').slice(0, 22))}...</code></div>
            <div class="alert-tile" style="margin:0;"><span>Drive Folder ID</span><code style="font-size:11px;">${esc((res.uploadFolderId || '-').slice(0, 22))}...</code></div>
            <div class="alert-tile" style="margin:0;"><span>Antrean Email Tertunda</span><strong>${data?.queuePending || 0} pesan</strong></div>
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:18px;">
            <button type="button" class="btn btn-sm btn-secondary" onclick="clearServerCache()">Bersihkan Cache Server</button>
            <button type="button" class="btn btn-sm btn-mint" onclick="flushEmailQueue()">Proses Antrean Email</button>
          </div>

          <div style="padding-top:14px;border-top:1px solid var(--border-color);">
            <h3 class="card-title" style="font-size:14.5px;margin-bottom:4px;">Kelola Daftar Department</h3>
            <p class="card-subtitle" style="margin-bottom:10px;">Tambahkan department baru agar tampil di seluruh dropdown pengajuan, karyawan, pengguna &amp; filter.</p>
            <form onsubmit="addDepartmentFromSettings(event)" style="display:flex;gap:8px;flex-wrap:wrap;">
              <input class="form-control" style="flex:1;min-width:160px;min-height:40px;" id="newDeptInput" placeholder="Contoh: HSE, Logistik, GA..." maxlength="50" required>
              <button type="submit" class="btn btn-sm btn-primary" style="min-height:40px;">${ico('plus', 15)} Tambah</button>
            </form>
            <div id="settingsDeptBox">
              ${renderSettingsDeptChipsHtml()}
            </div>
          </div>
        </div>

        <!-- Log Aktivitas -->
        <div class="col-12 bento-card">
          <h3 class="card-title" style="margin-bottom:12px;">Log Aktivitas Sistem Terbaru</h3>
          <div class="table-responsive">
            <table class="data-table">
              <thead><tr><th>Waktu</th><th>Aktor</th><th>Aksi</th><th>Detail</th><th>Ref</th></tr></thead>
              <tbody>
                ${logs.map(l => `
                  <tr>
                    <td class="tabular" style="white-space:nowrap;">${esc(l.timestamp)}</td>
                    <td><strong>${esc(l.actor)}</strong></td>
                    <td><span class="badge-pill badge-neutral">${esc(l.aksi)}</span></td>
                    <td>${esc(l.detail)}</td>
                    <td class="tabular">${esc(l.id_referensi || '-')}</td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>
        </div>
      ` : ''}
    </div>`;
}

function submitChangePassword(e) {
  e.preventDefault();
  const oldPassword = document.getElementById('oldPwd').value;
  const newPassword = document.getElementById('newPwd').value;
  T('auth.changePassword', { oldPassword, newPassword }).then(() => {
    document.getElementById('oldPwd').value = '';
    document.getElementById('newPwd').value = '';
    showToast('Kata sandi berhasil diperbarui.', 'success');
  }).catch(err => showToast(err.message, 'danger'));
}

function submitSettingsSave(e) {
  e.preventDefault();
  const payload = {
    APP_NAME: document.getElementById('cfgAppName').value.trim(),
    ORG_NAME: document.getElementById('cfgOrgName').value.trim(),
    LOGO_URL: document.getElementById('cfgLogoUrl').value.trim(),
    LOGIN_BG_URL: document.getElementById('cfgLoginBgUrl').value.trim(),
    BAST_BG_MODE: document.getElementById('cfgBastBgMode').value,
    BAST_BG_URL: document.getElementById('cfgBastBgUrl').value.trim(),
    BAST_ACCENT_COLOR: document.getElementById('cfgBastColor').value.trim(),
    ADMIN_SHE_EMAILS: document.getElementById('cfgEmails').value.trim(),
    EMAIL_NOTIF_AKTIF: document.getElementById('cfgNotifAktif').checked ? 'true' : 'false'
  };
  T('settings.save', payload, {
    sesudah: [['settings.get', {}], ['auth.boot', {}]]
  }).then(() => {
    showToast('Pengaturan & branding aplikasi berhasil disimpan.', 'success');
    renderSection('pengaturan', { silent: true });
  }).catch(err => showToast(err.message, 'danger'));
}

function handleBrandingUpload(file, key) {
  if (!file || !file.type.startsWith('image/')) {
    return showToast('Pilih berkas gambar JPG/PNG/WebP yang valid.', 'warning');
  }
  const reader = new FileReader();
  reader.onload = ev => {
    const img = new Image();
    img.onload = () => {
      const maxW = (key === 'LOGIN_BG_URL' || key === 'BAST_BG_URL') ? 1600 : 512;
      let w = img.width, h = img.height;
      if (w > maxW) {
        h = Math.round((h * maxW) / w);
        w = maxW;
      }
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      canvas.getContext('2d').drawImage(img, 0, 0, w, h);
      const isPng = file.type === 'image/png' && key === 'LOGO_URL';
      const base64 = canvas.toDataURL(isPng ? 'image/png' : 'image/jpeg', 0.82);

      showToast('Mengunggah gambar ke Google Drive...', 'info');
      T('settings.uploadBrandingAsset', {
        key,
        base64,
        fileName: (key === 'LOGO_URL' ? 'company-logo' : key === 'BAST_BG_URL' ? 'bast-bg' : 'login-bg') + (isPng ? '.png' : '.jpg')
      }, {
        sesudah: [['settings.get', {}], ['auth.boot', {}]]
      }).then(res => {
        showToast(key === 'LOGO_URL' ? 'Logo perusahaan berhasil diperbarui!' : key === 'BAST_BG_URL' ? 'Background graphic BAST berhasil diperbarui!' : 'Background login berhasil diperbarui!', 'success');
        renderSection('pengaturan', { silent: true });
      }).catch(err => showToast(err.message, 'danger'));
    };
    img.src = ev.target.result;
  };
  reader.readAsDataURL(file);
}

function resetBrandingAsset(key) {
  T('settings.save', { [key]: '' }, {
    sesudah: [['settings.get', {}], ['auth.boot', {}]]
  }).then(() => {
    showToast('Gambar dikembalikan ke tampilan default.', 'info');
    renderSection('pengaturan', { silent: true });
  }).catch(err => showToast(err.message, 'danger'));
}

function renderDbUsageHtml(u) {
  if (!u || typeof u.usagePct !== 'number') {
    return `
      <div class="db-usage-panel">
        <div class="db-usage-head">
          <div>
            <div class="db-usage-title">Pemakaian Database Aktif</div>
            <div class="db-usage-sub">Klik Hitung Ulang untuk melihat persentase kapasitas Google Sheets.</div>
          </div>
          <button type="button" class="btn btn-sm btn-secondary" onclick="refreshDbUsage()">Hitung Ulang</button>
        </div>
      </div>`;
  }
  const pct = Number(u.usagePct || 0);
  const dataPct = Number(u.dataPct || 0);
  const barWidth = pct > 0 ? Math.min(100, Math.max(1.5, pct)) : 0;
  const status = u.status || (pct >= 80 ? 'danger' : pct >= 60 ? 'warning' : 'safe');
  const badgeCls = status === 'danger' ? 'badge-danger' : status === 'warning' ? 'badge-warn' : 'badge-mint';
  const statusLbl = status === 'danger' ? 'Kritis' : status === 'warning' ? 'Perlu Perhatian' : 'Aman';
  const sheets = Array.isArray(u.sheets) ? u.sheets : [];

  return `
    <div class="db-usage-panel">
      <div class="db-usage-head">
        <div style="min-width:0;">
          <div class="db-usage-title">Pemakaian Kapasitas Database Aktif</div>
          <div class="db-usage-sub">${esc(u.spreadsheetName || 'Spreadsheet Aktif')} • Batas Google Sheets ${fmtNum(u.maxCells || 10000000)} sel</div>
        </div>
        <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
          <span class="badge-pill ${badgeCls}">${statusLbl}</span>
          <button type="button" class="btn btn-sm btn-secondary" style="min-height:32px;padding:4px 10px;font-size:11.5px;" onclick="refreshDbUsage()">Hitung Ulang</button>
        </div>
      </div>

      <div class="db-usage-bar-row" role="progressbar" aria-valuenow="${pct}" aria-valuemin="0" aria-valuemax="100" aria-label="Persentase pemakaian database">
        <div class="db-usage-track">
          <span class="db-usage-fill ${status}" style="width:${barWidth}%;"></span>
        </div>
        <span class="db-usage-pct tabular">${pct.toFixed(2)}%</span>
      </div>

      <div class="db-usage-stats">
        <div class="db-stat-chip">
          <span>Sel Dialokasikan (Grid)</span>
          <strong class="tabular">${fmtNum(u.totalAllocatedCells)} / ${fmtNum(u.maxCells || 10000000)}</strong>
        </div>
        <div class="db-stat-chip">
          <span>Sel Data Aktif</span>
          <strong class="tabular">${fmtNum(u.totalDataCells)} (${dataPct.toFixed(2)}%)</strong>
        </div>
        <div class="db-stat-chip">
          <span>Transaksi / Stok Masuk</span>
          <strong class="tabular">${fmtNum(u.totalTransaksi)} / ${fmtNum(u.totalStokMasuk)} baris</strong>
        </div>
      </div>

      ${pct >= 75 ? `
        <div class="db-usage-alert ${pct >= 85 ? 'danger' : ''}">
          Kapasitas database telah mencapai ${pct.toFixed(2)}%. Disarankan menekan <strong>Pindah Database Baru</strong> agar kinerja aplikasi tetap cepat; riwayat database lama otomatis tetap terbaca sebagai arsip.
        </div>` : ''}

      ${sheets.length ? `
        <details class="db-usage-details">
          <summary>Lihat rincian pemakaian per sheet (${sheets.length} sheet)</summary>
          <div class="table-responsive" style="margin-top:8px;">
            <table class="data-table">
              <thead><tr><th>Sheet</th><th>Baris Data</th><th>Sel Data</th><th>Sel Grid</th><th>% Kuota</th></tr></thead>
              <tbody>
                ${sheets.map(s => `
                  <tr>
                    <td><strong>${esc(s.sheet)}</strong></td>
                    <td class="tabular">${fmtNum(s.dataRows)}</td>
                    <td class="tabular">${fmtNum(s.dataCells)}</td>
                    <td class="tabular">${fmtNum(s.allocatedCells)}</td>
                    <td class="tabular">${Number(s.gridPct || 0).toFixed(2)}%</td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>
        </details>` : ''}
    </div>`;
}

function renderArchivesListHtml(archives) {
  const list = Array.isArray(archives) ? archives : [];
  if (!list.length) {
    return '<div class="db-archive-empty">Belum ada database lama yang ditautkan. Saat Anda melakukan <strong>Pindah Database Baru</strong> atau <strong>Tautkan Arsip</strong>, riwayat transaksi lama akan muncul di sini dan tetap terbaca otomatis di aplikasi.</div>';
  }
  return `
    <div class="db-archive-list">
      ${list.map(a => `
        <div class="db-archive-item">
          <div style="min-width:0;flex:1;">
            <div>
              <strong>${esc(a.name || 'Spreadsheet Arsip')}</strong>
              <span class="badge-pill badge-archive" style="margin-left:6px;">Arsip Aktif</span>
            </div>
            <div class="db-archive-meta">
              ${fmtNum(a.totalTransaksi || 0)} transaksi • ${fmtNum(a.totalStokMasuk || 0)} stok masuk • Diarsipkan ${esc(a.archivedAt || '-')} • ID: <code>${esc(String(a.id || '').slice(0, 16))}...</code>
            </div>
          </div>
          <button type="button" class="btn btn-sm btn-ghost-danger" onclick="confirmUnlinkArchive('${esc(a.id)}', '${esc(a.name || 'Arsip')}')">Lepas Tautan</button>
        </div>
      `).join('')}
    </div>`;
}

function refreshDbUsage() {
  showToast('Menghitung pemakaian database aktif...', 'info');
  Q('db.usage', {}, { paksa: true }).then(usage => {
    const box = document.getElementById('dbUsageBox');
    if (box) box.innerHTML = renderDbUsageHtml(usage);
    const sKey = Data.kunci('settings.get', {});
    if (Data.c[sKey] && Data.c[sKey].d) {
      Data.c[sKey].d.dbUsage = usage;
    }
    showToast(`Pemakaian database aktif: ${Number(usage.usagePct || 0).toFixed(2)}%`, 'success');
  }).catch(err => showToast(err.message, 'danger'));
}

function linkArchiveManual() {
  const sourceId = document.getElementById('migSourceId').value.trim();
  if (!sourceId) return showToast('Masukkan ID atau URL Spreadsheet lama yang ingin ditautkan.', 'warning');
  T('db.linkArchive', { sourceId, note: 'Ditautkan manual dari menu Pengaturan' }, {
    sesudah: [['settings.get', {}], ['dash.data', {}], ['antrean.list', {}], ['master.list', {}], ['laporan.data', {}], ['auth.boot', {}]]
  }).then(res => {
    const box = document.getElementById('dbArchivesBox');
    if (box) box.innerHTML = renderArchivesListHtml(res.archives);
    showToast(`Database lama "${res.archive.name}" berhasil ditautkan. Riwayat transaksi kini terbaca di aplikasi.`, 'success');
    renderSection('pengaturan', { silent: true });
  }).catch(err => showToast(err.message, 'danger'));
}

function confirmUnlinkArchive(archiveId, name) {
  document.getElementById('formModalTitle').textContent = 'Lepas Tautan Arsip Database?';
  document.getElementById('formModalBody').innerHTML = `
    <p>Lepas tautan <strong>${esc(name)}</strong> dari daftar arsip yang dibaca aplikasi?</p>
    <p style="font-size:12.5px;color:var(--text-muted);">File Google Spreadsheet asli di Google Drive <strong>tidak akan dihapus atau diubah</strong> dan dapat ditautkan kembali kapan saja.</p>
    <div style="display:flex;justify-content:flex-end;gap:10px;margin-top:16px;">
      <button type="button" class="btn btn-secondary" onclick="closeModal('formModal')">Batal</button>
      <button type="button" class="btn btn-danger" onclick="unlinkArchiveExec('${esc(archiveId)}')">Ya, Lepas Tautan</button>
    </div>`;
  openModal('formModal');
}

function unlinkArchiveExec(archiveId) {
  closeModal('formModal');
  T('db.unlinkArchive', { archiveId }, {
    sesudah: [['settings.get', {}], ['dash.data', {}], ['antrean.list', {}], ['master.list', {}], ['laporan.data', {}], ['auth.boot', {}]]
  }).then(() => {
    showToast('Tautan arsip dilepas. Spreadsheet asli tetap aman di Drive.', 'info');
    renderSection('pengaturan', { silent: true });
  }).catch(err => showToast(err.message, 'danger'));
}

function openRotateDbModal() {
  const defaultName = `Database — SHE APD Hub (${todayIso()})`;
  document.getElementById('formModalTitle').textContent = 'Pindah ke Database Spreadsheet Baru';
  document.getElementById('formModalBody').innerHTML = `
    <form onsubmit="submitRotateDatabase(event)">
      <p style="font-size:13px;margin-top:0;color:var(--text-secondary);">
        Database aktif saat ini akan otomatis disimpan ke <strong>Arsip Riwayat</strong> (tidak dihapus/diubah), sehingga seluruh riwayat transaksi &amp; stok masuk lama <strong>tetap terbaca di aplikasi</strong>.
      </p>
      <div class="form-group" style="margin-bottom:12px;">
        <label class="form-label">Pilih Metode Perpindahan</label>
        <div style="display:flex;flex-direction:column;gap:8px;font-size:13px;">
          <label style="display:flex;align-items:flex-start;gap:8px;cursor:pointer;padding:10px 12px;border:1px solid var(--border-color);border-radius:12px;background:var(--bg-surface-alt);">
            <input type="radio" name="rotMode" value="create_new" checked onchange="toggleRotateModeFields()">
            <div>
              <strong>Buat Spreadsheet Baru Otomatis (Disarankan)</strong><br>
              <small style="color:var(--text-muted);">Membuat spreadsheet baru di folder Drive yang sama dengan skema lengkap.</small>
            </div>
          </label>
          <label style="display:flex;align-items:flex-start;gap:8px;cursor:pointer;padding:10px 12px;border:1px solid var(--border-color);border-radius:12px;background:var(--bg-surface-alt);">
            <input type="radio" name="rotMode" value="existing" onchange="toggleRotateModeFields()">
            <div>
              <strong>Pindah ke Spreadsheet yang Sudah Ada</strong><br>
              <small style="color:var(--text-muted);">Gunakan ID atau URL spreadsheet tujuan yang sudah Anda siapkan.</small>
            </div>
          </label>
        </div>
      </div>

      <div id="rotNewFields" class="form-group" style="margin-bottom:12px;">
        <label class="form-label" for="rotNewName">Nama Spreadsheet Baru</label>
        <input class="form-control" id="rotNewName" value="${esc(defaultName)}" required>
        <label style="display:flex;align-items:center;gap:8px;font-size:12.5px;margin-top:8px;cursor:pointer;">
          <input type="checkbox" id="rotCarryMaster" checked>
          <span>Salin Master APD (beserta saldo stok terakhir), Database Karyawan, Pengaturan &amp; Akun Pengguna</span>
        </label>
      </div>

      <div id="rotExistingFields" class="form-group d-none" style="margin-bottom:12px;">
        <label class="form-label" for="rotTargetId">ID atau URL Spreadsheet Tujuan</label>
        <input class="form-control" id="rotTargetId" placeholder="https://docs.google.com/spreadsheets/d/...">
      </div>

      <div style="display:flex;justify-content:flex-end;gap:10px;margin-top:16px;">
        <button type="button" class="btn btn-secondary" onclick="closeModal('formModal')">Batal</button>
        <button type="submit" id="btnSubmitRotateDb" class="btn btn-primary">Pindahkan Database Sekarang</button>
      </div>
    </form>`;
  openModal('formModal');
}

function toggleRotateModeFields() {
  const mode = document.querySelector('input[name="rotMode"]:checked')?.value || 'create_new';
  document.getElementById('rotNewFields')?.classList.toggle('d-none', mode !== 'create_new');
  document.getElementById('rotExistingFields')?.classList.toggle('d-none', mode !== 'existing');
  const nameInp = document.getElementById('rotNewName');
  const tgtInp = document.getElementById('rotTargetId');
  if (nameInp) nameInp.required = mode === 'create_new';
  if (tgtInp) tgtInp.required = mode === 'existing';
}

function submitRotateDatabase(e) {
  e.preventDefault();
  const mode = document.querySelector('input[name="rotMode"]:checked')?.value || 'create_new';
  const payload = {
    mode,
    newName: document.getElementById('rotNewName')?.value.trim() || '',
    targetId: document.getElementById('rotTargetId')?.value.trim() || '',
    carryMaster: !!document.getElementById('rotCarryMaster')?.checked
  };
  if (mode === 'existing' && !payload.targetId) {
    return showToast('Masukkan ID atau URL Spreadsheet tujuan.', 'warning');
  }
  const btn = document.getElementById('btnSubmitRotateDb');
  if (btn) { btn.disabled = true; btn.textContent = 'Memindahkan Database...'; }
  showToast('Menyiapkan database baru & mengarsipkan database lama...', 'info');

  T('db.rotateDatabase', payload, {
    sesudah: [['settings.get', {}], ['dash.data', {}], ['antrean.list', {}], ['master.list', {}], ['laporan.data', {}], ['auth.boot', {}]]
  }).then(res => {
    closeModal('formModal');
    showToast(`Berhasil pindah ke "${res.newDb.name}"! Riwayat "${res.oldDb.name}" tetap terbaca sebagai arsip.`, 'success');
    renderSection('pengaturan', { silent: true });
  }).catch(err => {
    if (btn) { btn.disabled = false; btn.textContent = 'Pindahkan Database Sekarang'; }
    showToast(err.message, 'danger');
  });
}

function runMigration(dryRun) {
  const sourceId = document.getElementById('migSourceId').value.trim();
  if (!sourceId) return showToast('Masukkan ID atau URL Spreadsheet lama terlebih dahulu.', 'warning');
  const linkAsArchive = !!document.getElementById('migLinkArchive')?.checked;
  const action = dryRun ? 'migrasi.scan' : 'migrasi.run';
  T(action, dryRun ? { sourceId } : { sourceId, linkAsArchive }, dryRun ? {} : {
    sesudah: [['dash.data', {}], ['master.list', {}], ['antrean.list', {}], ['laporan.data', {}], ['settings.get', {}]]
  }).then(res => {
    AppState.migrationPreview = res;
    document.getElementById('migrationResultBox').innerHTML = renderMigrationReportHtml(res);
    showToast(
      dryRun
        ? 'Pemindaian Dry-Run selesai.'
        : (res.linkedArchive ? 'Delta-Sync berhasil & spreadsheet lama ditautkan sebagai arsip!' : 'Migrasi Delta-Sync berhasil dijalankan!'),
      'success'
    );
    if (!dryRun) renderSection('pengaturan', { silent: true });
  }).catch(err => showToast(err.message, 'danger'));
}

function renderMigrationReportHtml(res) {
  if (!res || !res.report) {
    return '<p style="font-size:12.5px;color:var(--text-muted);margin:0;">Masukkan ID spreadsheet versi sebelumnya lalu klik <strong>Pindai (Dry-Run)</strong> untuk melihat simulasi baris yang akan ditambahkan/diperbarui.</p>';
  }
  return `
    <div style="font-size:12.5px;margin-bottom:8px;">
      Sumber: <strong>${esc(res.sourceName)}</strong> (${res.dryRun ? '<span style="color:var(--color-warning-text);">Mode Simulasi Dry-Run</span>' : '<span style="color:var(--color-primary);">Selesai Diterapkan</span>'})
    </div>
    <div class="table-responsive">
      <table class="data-table">
        <thead><tr><th>Sheet</th><th>Ditemukan</th><th>Ditambah</th><th>Diperbarui</th><th>Dilewati</th></tr></thead>
        <tbody>
          ${res.report.map(r => `
            <tr>
              <td><strong>${esc(r.sheet)}</strong>${r.note ? `<br><small style="color:var(--text-muted);">${esc(r.note)}</small>` : ''}</td>
              <td class="tabular">${r.found}</td>
              <td class="tabular"><span class="badge-pill badge-mint">+${r.inserted}</span></td>
              <td class="tabular"><span class="badge-pill badge-warn">${r.updated}</span></td>
              <td class="tabular">${r.skipped}</td>
            </tr>
          `).join('')}
        </tbody>
      </table>
    </div>`;
}

function renderSettingsDeptChipsHtml() {
  return `
    <div class="dept-chips-manage">
      ${DEPARTMENTS.map(d => `
        <span class="dept-chip-item">
          <span>${esc(d)}</span>
          <button type="button" class="dept-chip-del" onclick="removeDepartmentFromSettings('${esc(d)}')" aria-label="Hapus department ${esc(d)}" title="Hapus dari daftar pilihan">&times;</button>
        </span>
      `).join('')}
    </div>`;
}

function addDepartmentFromSettings(e) {
  e.preventDefault();
  const inp = document.getElementById('newDeptInput');
  const name = inp ? inp.value.trim() : '';
  if (!name) return showToast('Masukkan nama department baru.', 'warning');
  T('dept.add', { name }, {
    sesudah: [['settings.get', {}], ['auth.boot', {}]]
  }).then(res => {
    if (res && Array.isArray(res.departments)) syncDepartments(res.departments);
    if (AppState.boot && AppState.boot.lists) {
      AppState.boot.lists.departments = DEPARTMENTS.slice();
      try { localStorage.setItem('apd_boot_' + Sesi.uid, JSON.stringify(AppState.boot)); } catch (e) {}
    }
    if (inp) inp.value = '';
    const box = document.getElementById('settingsDeptBox');
    if (box) box.innerHTML = renderSettingsDeptChipsHtml();
    showToast(`Department "${res.name || name}" berhasil ditambahkan.`, 'success');
  }).catch(err => showToast(err.message, 'danger'));
}

function removeDepartmentFromSettings(name) {
  if (DEPARTMENTS.length <= 1) return showToast('Minimal harus ada satu department aktif.', 'warning');
  T('dept.remove', { name }, {
    sesudah: [['settings.get', {}], ['auth.boot', {}]]
  }).then(res => {
    if (res && Array.isArray(res.departments)) syncDepartments(res.departments);
    if (AppState.boot && AppState.boot.lists) {
      AppState.boot.lists.departments = DEPARTMENTS.slice();
      try { localStorage.setItem('apd_boot_' + Sesi.uid, JSON.stringify(AppState.boot)); } catch (e) {}
    }
    const box = document.getElementById('settingsDeptBox');
    if (box) box.innerHTML = renderSettingsDeptChipsHtml();
    if (res && res.stillUsed) {
      showToast(`"${name}" dihapus dari daftar master, namun masih muncul di filter karena dipakai pada ${res.refCount} data karyawan/pengguna/transaksi.`, 'warning');
    } else {
      showToast(`Department "${name}" dihapus dari daftar pilihan.`, 'info');
    }
  }).catch(err => showToast(err.message, 'danger'));
}

function clearServerCache() {
  T('cache.clear', {}).then(() => {
    Data.hapusSemua();
    showToast('Cache server & lokal berhasil dibersihkan.', 'success');
  }).catch(err => showToast(err.message, 'danger'));
}

function flushEmailQueue() {
  T('notif.kuras', {}).then(r => {
    showToast(`Memproses ${r.processed || 0} antrean notifikasi email.`, 'info');
    renderSection('pengaturan', { paksa: true });
  }).catch(err => showToast(err.message, 'danger'));
}

function openNotificationModal() {
  const b = AppState.boot?.badges || {};
  document.getElementById('formModalTitle').textContent = 'Pusat Notifikasi & Peringatan';
  document.getElementById('formModalBody').innerHTML = `
    <div style="display:flex;flex-direction:column;gap:10px;">
      <div class="alert-tile" style="cursor:pointer;" onclick="closeModal('formModal');AppState.antreanFilter.status='Menunggu';navigateTo('antrean');">
        <div><strong>Pengajuan Menunggu Verifikasi</strong><br><small style="color:var(--text-muted);">Klik untuk membuka antrean persetujuan</small></div>
        <span class="badge-pill badge-warn tabular">${b.menunggu || 0}</span>
      </div>
      ${(b.disetujui || 0) > 0 ? `
        <div class="alert-tile" style="cursor:pointer;" onclick="closeModal('formModal');AppState.antreanFilter.status='Disetujui';navigateTo('antrean');">
          <div><strong>Siap Diambil (Menunggu Serah Terima)</strong><br><small style="color:var(--text-muted);">Konfirmasi serah terima untuk memotong stok</small></div>
          <span class="badge-pill badge-mint tabular">${b.disetujui}</span>
        </div>` : ''}
      <div class="alert-tile" style="cursor:pointer;" onclick="closeModal('formModal');navigateTo('master');">
        <div><strong>Item Stok Menipis / Kritis</strong><br><small style="color:var(--text-muted);">Item di bawah atau sama dengan batas minimum</small></div>
        <span class="badge-pill badge-danger tabular">${b.lowStock || 0}</span>
      </div>
    </div>`;
  openModal('formModal');
}

// ============================================================================
// 13. BOOTSTRAP APLIKASI (F5 TANPA MENUNGGU — TURBO2 §4.3)
// ============================================================================

document.addEventListener('DOMContentLoaded', () => {
  initTheme();
  initSidebarState();
  const searchEl = document.getElementById('globalSearchInput');
  if (searchEl) {
    searchEl.addEventListener('input', debounce(() => {
      AppState.searchQuery = searchEl.value.trim();
      const page = AppState.currentPage;
      if (['antrean', 'master', 'laporan', 'karyawan', 'pengguna'].includes(page)) {
        renderSection(page, { silent: true });
      }
    }, 260));
  }
  try {
    const cachedBrand = localStorage.getItem('apd_branding_cache');
    if (cachedBrand) applyBranding(JSON.parse(cachedBrand));
  } catch (e) {}
  const _gasUrlBoot = (window.APP_CONFIG && window.APP_CONFIG.GAS_URL || '').trim();
  if (_gasUrlBoot && _gasUrlBoot.indexOf('PASTE_DEPLOYMENT_ID_ANDA') === -1 && /^https:\/\//i.test(_gasUrlBoot)) {
    fetch(_gasUrlBoot + (_gasUrlBoot.indexOf('?') === -1 ? '?' : '&') + 'action=branding', { redirect: 'follow' })
      .then(r => r.json())
      .then(res => { if (res && res.ok && res.data) applyBranding(res.data); })
      .catch(() => {});
  } else {
    const errBox = document.getElementById('loginErrorBox');
    if (errBox) {
      errBox.textContent = 'Perhatian: Isi GAS_URL di file js/config.js dengan URL Deployment Web App Google Apps Script Anda.';
      errBox.classList.remove('d-none');
    }
  }
  Sesi.load();

  if (Sesi.token) {
    const bootLama = Sesi.bootTersimpan();
    if (bootLama) {
      Sesi.terapkanBoot(bootLama);
      Data.pulihkanSesi();
      enterWorkspace(); // 0ms boot instan dari localStorage!
      API.panggil('auth.boot', {}, {
        diam: true,
        lengkap: true,
        sesudah: [['dash.data', {}], ['app.preloadAll', {}]]
      }).then(res => {
        const b = res.data;
        if (hashData(b) !== hashData(bootLama)) {
          Sesi.terapkanBoot(b);
        }
        const dashRes = res.sesudah && res.sesudah[0];
        const preRes = res.sesudah && res.sesudah[1];
        if (dashRes && dashRes.ok) {
          Data.c[Data.kunci('dash.data', {})] = { d: dashRes.data, t: Date.now(), h: hashData(dashRes.data), basi: false, tulis: false };
        }
        if (preRes && preRes.ok) Data.terapkanPreload(preRes.data);
        segarkanDiam();
        schedulePreRenderSections();
      }).catch(er => {
        if (er.code === 'AUTH_REQUIRED') Sesi.berakhir(er.message);
      });
    } else {
      showAppView();
      API.panggil('auth.boot', {}, {
        lengkap: true,
        sesudah: [['dash.data', {}], ['app.preloadAll', {}]]
      }).then(res => {
        const dashRes = res.sesudah && res.sesudah[0];
        const preRes = res.sesudah && res.sesudah[1];
        if (dashRes && dashRes.ok) {
          Data.c[Data.kunci('dash.data', {})] = { d: dashRes.data, t: Date.now(), h: hashData(dashRes.data), basi: false, tulis: false };
        }
        if (preRes && preRes.ok) Data.terapkanPreload(preRes.data);
        Sesi.terapkanBoot(res.data);
        enterWorkspace();
      }).catch(() => Sesi.berakhir());
    }
  } else {
    showLandingView();
  }
});

// ============================================================================
// 14. PROGRESSIVE WEB APP (SERVICE WORKER & INSTALASI ANDROID / iOS)
// ============================================================================

let _deferredInstallPrompt = null;

function isPwaStandalone() {
  return window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
}

function isIosDevice() {
  const ua = window.navigator.userAgent || '';
  return /iphone|ipad|ipod/i.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
}

function isIosSafari() {
  const ua = window.navigator.userAgent || '';
  return isIosDevice() && /safari/i.test(ua) && !/crios|fxios|edgios|opios/i.test(ua);
}

function isPwaBannerDismissed() {
  try {
    const until = Number(localStorage.getItem('pwa_banner_dismissed_until') || 0);
    return Date.now() < until;
  } catch (e) {
    return false;
  }
}

function syncPwaInstallUi(showBanner) {
  const installed = isPwaStandalone();
  const canInstallAndroid = !!_deferredInstallPrompt && !installed;
  const canInstallIos = isIosSafari() && !installed;
  const showButtons = canInstallAndroid || canInstallIos;

  ['btnInstallPwaLanding', 'btnInstallPwaLogin', 'btnInstallPwaApp'].forEach(id => {
    document.getElementById(id)?.classList.toggle('d-none', !showButtons);
  });

  const banner = document.getElementById('pwaInstallBanner');
  if (banner) {
    const sub = document.getElementById('pwaBannerSub');
    if (sub) {
      sub.textContent = canInstallIos
        ? 'Ketuk Bagikan lalu "Tambah ke Layar Utama"'
        : 'Akses lebih cepat langsung dari layar utama HP';
    }
    const shouldShow = !!showBanner && showButtons && !isPwaBannerDismissed();
    banner.classList.toggle('d-none', !shouldShow);
  }
}

function dismissPwaBanner() {
  try {
    // Sembunyikan banner selama 7 hari; tombol Pasang di header tetap tersedia
    localStorage.setItem('pwa_banner_dismissed_until', String(Date.now() + 7 * 24 * 3600 * 1000));
  } catch (e) {}
  document.getElementById('pwaInstallBanner')?.classList.add('d-none');
}

function openIosInstallModal() {
  document.getElementById('formModalTitle').textContent = 'Pasang SHE APD Hub di iPhone / iPad';
  document.getElementById('formModalBody').innerHTML = `
    <div style="display:flex;align-items:center;gap:12px;margin-bottom:14px;">
      <img src="./icons/icon-192.png" alt="Ikon SHE APD Hub" width="48" height="48" style="border-radius:12px;">
      <div>
        <strong>SHE APD Hub</strong>
        <div style="font-size:12.5px;color:var(--text-muted);">Instalasi langsung dari Safari tanpa App Store</div>
      </div>
    </div>
    <ol style="padding-left:20px;margin:0 0 16px;display:flex;flex-direction:column;gap:8px;font-size:14px;">
      <li>Ketuk tombol <strong>Bagikan (Share)</strong> di bagian bawah layar Safari (ikon kotak dengan panah ke atas).</li>
      <li>Gulir ke bawah lalu pilih <strong>Tambah ke Layar Utama (Add to Home Screen)</strong>.</li>
      <li>Ketuk <strong>Tambah (Add)</strong> di pojok kanan atas. Ikon <strong>APD Hub</strong> akan langsung muncul di layar utama HP Anda.</li>
    </ol>
    <div style="text-align:right;">
      <button type="button" class="btn btn-primary" onclick="closeModal('formModal')">Mengerti</button>
    </div>`;
  openModal('formModal');
}

function installPwaApp() {
  if (_deferredInstallPrompt) {
    _deferredInstallPrompt.prompt();
    _deferredInstallPrompt.userChoice.then(choice => {
      if (choice && choice.outcome === 'accepted') {
        _deferredInstallPrompt = null;
        syncPwaInstallUi(false);
        showToast('Memasang SHE APD Hub ke layar utama...', 'success');
      } else {
        _deferredInstallPrompt = null;
        syncPwaInstallUi(false);
      }
    }).catch(() => {});
    return;
  }
  if (isIosDevice() && !isPwaStandalone()) {
    openIosInstallModal();
    return;
  }
  showToast('Buka menu browser (⋮) lalu pilih "Install app" / "Tambahkan ke layar utama".', 'info');
}

window.addEventListener('beforeinstallprompt', event => {
  event.preventDefault();
  _deferredInstallPrompt = event;
  syncPwaInstallUi(true);
});

window.addEventListener('appinstalled', () => {
  _deferredInstallPrompt = null;
  document.getElementById('pwaInstallBanner')?.classList.add('d-none');
  ['btnInstallPwaLanding', 'btnInstallPwaLogin', 'btnInstallPwaApp'].forEach(id => {
    document.getElementById(id)?.classList.add('d-none');
  });
  showToast('SHE APD Hub berhasil dipasang di perangkat Anda!', 'success');
});

if ('serviceWorker' in navigator && (window.location.protocol === 'https:' || window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1')) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js', { scope: './' })
      .then(() => {
        if (isIosSafari() && !isPwaStandalone()) syncPwaInstallUi(true);
      })
      .catch(err => console.warn('Service Worker gagal didaftarkan:', err));
  });
}
