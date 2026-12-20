'use strict';

// ── LANGUAGE STATE ───────────────────────────────────────────
const _urlLang = new URLSearchParams(window.location.search).get('lang');
window.currentLang = (_urlLang === 'en' || _urlLang === 'fa')
  ? _urlLang
  : (localStorage.getItem('iotgoat-lang') || 'fa');
if (_urlLang === 'en' || _urlLang === 'fa') {
  localStorage.setItem('iotgoat-lang', window.currentLang);
}

function applyLangToUI() {
  const lang = window.currentLang;
  const isFa = lang === 'fa';
  document.querySelectorAll('[data-en][data-fa]').forEach(el => {
    el.textContent = isFa ? el.dataset.fa : el.dataset.en;
  });
  // Update element title tooltips
  document.querySelectorAll('[data-title-en][data-title-fa]').forEach(el => {
    el.title = isFa ? el.dataset.titleFa : el.dataset.titleEn;
  });
  // Update the collapse-label override states handled by toggleSidebarCollapse
  const label = document.getElementById('collapse-label');
  if (label) {
    const isCollapsed = document.body.classList.contains('sb-collapsed');
    if (isFa) {
      label.textContent = isCollapsed ? 'باز کردن نوار کناری' : 'جمع کردن نوار کناری';
    } else {
      label.textContent = isCollapsed ? 'Expand Sidebar' : 'Collapse Sidebar';
    }
  }
  // Re-apply the breadcrumb if a page is loaded
  if (typeof currentPageId !== 'undefined' && currentPageId && window.PAGES && window.PAGES[currentPageId]) {
    const page = window.PAGES[currentPageId];
    const bc = document.getElementById('bc');
    if (bc) bc.textContent = (isFa && page.faLabel) ? page.faLabel : page.label;
  }
}

function applyLangState() {
  const isFa = window.currentLang === 'fa';
  const btn = document.getElementById('lang-toggle-btn');
  const content = document.getElementById('content');
  if (isFa) {
    document.documentElement.setAttribute('dir', 'rtl');
    document.documentElement.setAttribute('lang', 'fa');
    if (btn) { btn.textContent = 'EN'; btn.title = 'تغییر به انگلیسی (Switch to English)'; }
    if (content) { content.setAttribute('dir', 'rtl'); content.classList.add('rtl'); }
    document.title = 'ارزیابی امنیتی فریم‌ور IoTGoat';
  } else {
    document.documentElement.removeAttribute('dir');
    document.documentElement.setAttribute('lang', 'en');
    if (btn) { btn.textContent = 'فا'; btn.title = 'تغییر به فارسی'; }
    if (content) { content.removeAttribute('dir'); content.classList.remove('rtl'); }
    document.title = 'IoTGoat Firmware Security Assessment';
  }
  applyLangToUI();
  updateCollapseAllBtnState();

  // If locked prompt is visible, re-render it in the selected language
  if (document.body.classList.contains('locked')) {
    if (typeof showOpenPrompt === 'function') {
      if (typeof showOpenPrompt === 'function') {
    showOpenPrompt();
  } else if (window.showOpenPrompt) {
    window.showOpenPrompt();
  }
    } else if (window.showOpenPrompt) {
      window.showOpenPrompt();
    }
  }
}

function toggleLang() {
  window.currentLang = window.currentLang === 'en' ? 'fa' : 'en';
  localStorage.setItem('iotgoat-lang', window.currentLang);
  const url = new URL(window.location.href);
  if (url.searchParams.has('lang')) {
    url.searchParams.set('lang', window.currentLang);
    try { history.replaceState(history.state, '', url.toString()); } catch (_) {}
  }
  applyLangState();

  if (document.body.classList.contains('locked')) {
    return;
  }

  if (window.currentLang === 'fa') {
    // If the current page has no FA translation, jump to the first page that does
    const pid = (typeof currentPageId !== 'undefined') ? currentPageId : null;
    const hasFa = pid && PAGES[pid] && PAGES[pid].faPath;
    if (!hasFa) {
      // Find first PAGES entry that has a faPath
      const firstFaKey = Object.keys(PAGES).find(k => PAGES[k].faPath);
      const target = firstFaKey
        ? document.querySelector('[data-page="' + firstFaKey + '"]')
        : null;
      if (target) { nav(target, true); return; }
    }
  }

  forceReloadCurrentPage();
}

// ── SCROLL SPY ───────────────────────────────────────────────
function setupScrollSpy() {
  const scrollEl = document.getElementById('scroll');
  const spy = document.getElementById('spy');
  const sep = document.getElementById('spy-sep');
  if (!scrollEl || !spy || !sep) return;

  scrollEl.onscroll = function () {
    const content = document.getElementById('content');
    if (!content) return;
    const headings = content.querySelectorAll('h2');
    const scrollTop = scrollEl.scrollTop;
    let current = null;
    headings.forEach(h => { if (h.offsetTop <= scrollTop + 64) current = h; });
    if (current && scrollTop > 30) {
      spy.textContent = current.textContent.trim();
      spy.classList.add('active');
      sep.classList.add('active');
    } else {
      spy.textContent = '';
      spy.classList.remove('active');
      sep.classList.remove('active');
    }
  };
}

// ── INITIAL PAGE RESOLVER ────────────────────────────────────
function getInitialPageId() {
  const hash = location.hash.replace(/^#/, '');
  if (hash && PAGES[hash]) return hash;
  return 'overview';
}

// ── ACCORDION TOGGLE ─────────────────────────────────────────
function toggleGroup(groupId) {
  const group = document.querySelector('.sb-group[data-group="' + groupId + '"]');
  if (!group) return;
  const isCollapsing = !group.classList.contains('collapsed');
  group.classList.toggle('collapsed');
  if (!isCollapsing) {
    const activeSub = group.querySelector('.sb-subitem.active');
    if (!activeSub) {
      const firstSub = group.querySelector('.sb-subitem');
      if (firstSub) nav(firstSub, true);
    }
  }
  updateCollapseAllBtnState();
}

function toggleAllGroups() {
  const groups = document.querySelectorAll('.sb-group');
  const hasOpen = Array.from(groups).some(g => !g.classList.contains('collapsed'));

  groups.forEach(g => {
    if (hasOpen) {
      g.classList.add('collapsed');
    } else {
      g.classList.remove('collapsed');
    }
  });

  updateCollapseAllBtnState();
}

function updateCollapseAllBtnState() {
  const btn = document.getElementById('sb-collapse-all-btn');
  if (!btn) return;
  const groups = document.querySelectorAll('.sb-group');
  const hasOpen = Array.from(groups).some(g => !g.classList.contains('collapsed'));
  const isFa = (window.currentLang === 'fa');

  if (hasOpen) {
    btn.classList.remove('all-collapsed');
    const tip = isFa ? 'بستن همه بخش‌ها (Collapse All)' : 'Collapse All Sections';
    btn.title = tip;
    btn.dataset.titleFa = 'بستن همه بخش‌ها (Collapse All)';
    btn.dataset.titleEn = 'Collapse All Sections';
  } else {
    btn.classList.add('all-collapsed');
    const tip = isFa ? 'باز کردن همه بخش‌ها (Expand All)' : 'Expand All Sections';
    btn.title = tip;
    btn.dataset.titleFa = 'باز کردن همه بخش‌ها (Expand All)';
    btn.dataset.titleEn = 'Expand All Sections';
  }
}

// ── SIDEBAR COLLAPSE TOGGLE ──────────────────────────────────
function toggleSidebarCollapse() {
  const isCollapsed = document.body.classList.toggle('sb-collapsed');
  localStorage.setItem('iotgoat-sb-collapsed', isCollapsed ? '1' : '0');
  const label = document.getElementById('collapse-label');
  const icon = document.querySelector('.sb-foot-item .foot-icon');
  if (label) {
    if (window.currentLang === 'fa') {
      label.textContent = isCollapsed ? 'باز کردن نوار کناری' : 'جمع کردن نوار کناری';
    } else {
      label.textContent = isCollapsed ? 'Expand Sidebar' : 'Collapse Sidebar';
    }
  }
  if (icon) icon.textContent = isCollapsed ? '›' : '‹';
}

// ── SIDEBAR RESIZE HANDLER ───────────────────────────────────
function setupResizer() {
  const resizer = document.getElementById('resizer');
  if (!resizer) return;

  const savedW = localStorage.getItem('iotgoat-sb-width');
  if (savedW) {
    document.documentElement.style.setProperty('--sw', savedW + 'px');
  }

  let isDragging = false;

  resizer.addEventListener('mousedown', (e) => {
    isDragging = true;
    resizer.classList.add('resizing');
    document.body.classList.add('resizing-active');
    e.preventDefault();
  });

  window.addEventListener('mousemove', (e) => {
    if (!isDragging) return;
    const minW = 220;
    const maxW = Math.min(650, window.innerWidth - 300);
    const isRtl = document.documentElement.getAttribute('dir') === 'rtl';
    const rawW = isRtl ? window.innerWidth - e.clientX : e.clientX;
    const newW = Math.max(minW, Math.min(maxW, rawW));
    document.documentElement.style.setProperty('--sw', newW + 'px');
    localStorage.setItem('iotgoat-sb-width', newW);
  });

  window.addEventListener('mouseup', () => {
    if (!isDragging) return;
    isDragging = false;
    resizer.classList.remove('resizing');
    document.body.classList.remove('resizing-active');
  });

  resizer.addEventListener('dblclick', () => {
    document.documentElement.style.setProperty('--sw', '290px');
    localStorage.removeItem('iotgoat-sb-width');
  });
}

// ── INITIALIZE MERMAID ───────────────────────────────────────
mermaid.initialize({
  startOnLoad: false,
  theme: 'base',
  themeVariables: {
    darkMode: true,
    fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Helvetica, Arial, sans-serif',
    fontSize: '14px',
    primaryColor: '#21262d',
    primaryTextColor: '#e6edf3',
    primaryBorderColor: '#388bfd',
    lineColor: '#58a6ff',
    secondaryColor: '#161b22',
    tertiaryColor: '#0d1117',
    clusterBkg: 'rgba(22, 27, 34, 0.65)',
    clusterBorder: '#30363d',
    edgeLabelBackground: '#161b22',
    nodeBorder: '#388bfd',
    mainBkg: '#21262d',
    titleColor: '#58a6ff'
  },
  flowchart: {
    curve: 'basis',
    htmlLabels: true,
    useMaxWidth: false,
    nodeSpacing: 45,
    rankSpacing: 45,
    padding: 20
  }
});

// ── AUTO-INIT ────────────────────────────────────────────────
async function init() {
  setupResizer();
  applyLangState();

  const savedCollapsed = localStorage.getItem('iotgoat-sb-collapsed');
  if (savedCollapsed === '1') {
    document.body.classList.add('sb-collapsed');
    const label = document.getElementById('collapse-label');
    const icon = document.querySelector('.sb-foot-item .foot-icon');
    if (label) label.textContent = window.currentLang === 'fa' ? 'باز کردن نوار کناری' : 'Expand Sidebar';
    if (icon) icon.textContent = '›';
  }

  const startPage = getInitialPageId();
  if (location.protocol === 'http:' || location.protocol === 'https:') {
    document.body.classList.remove('locked');
    try {
      history.replaceState({ pageId: startPage }, '', '#' + startPage);
    } catch (_) {}
    const startItem = document.querySelector('[data-page="' + startPage + '"]') ||
                      document.querySelector('[data-page="overview"]');
    nav(startItem, false);
    return;
  }
  try {
    const stored = await idbLoad();
    if (stored) {
      const perm = await stored.queryPermission({ mode: 'read' });
      if (perm === 'granted') {
        rootHandle = stored;
        document.body.classList.remove('locked');
        try {
          history.replaceState({ pageId: startPage }, '', '#' + startPage);
        } catch (_) {}
        const startItem = document.querySelector('[data-page="' + startPage + '"]') ||
                          document.querySelector('[data-page="overview"]');
        nav(startItem, false);
        return;
      }
    }
  } catch (_) { /* fall through */ }
  if (typeof showOpenPrompt === 'function') {
    showOpenPrompt();
  } else if (window.showOpenPrompt) {
    window.showOpenPrompt();
  }
}

// Window Exports
window.applyLangState = applyLangState;
window.applyLangToUI = applyLangToUI;
window.toggleLang = toggleLang;
window.toggleSidebarCollapse = toggleSidebarCollapse;
window.toggleAllGroups = toggleAllGroups;
window.updateCollapseAllBtnState = updateCollapseAllBtnState;

// Start application
init();

