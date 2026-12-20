'use strict';

let currentPageId = null;

// ── NAVIGATION ───────────────────────────────────────────────
async function nav(el, push = true, targetHeading = null) {
  if (!el) return;
  if (!rootHandle && location.protocol !== 'http:' && location.protocol !== 'https:') return;
  const pageId = el.dataset.page;
  const page = PAGES[pageId];
  if (!page) return;

  if (currentPageId !== null && pageId === currentPageId) {
    if (targetHeading) {
      scrollToHeading(targetHeading);
    } else if (push) {
      document.getElementById('scroll').scrollTop = 0;
    }
    return;
  }

  if (push && pageId !== currentPageId) {
    try {
      history.pushState({ pageId }, '', '#' + pageId);
    } catch (_) {
      location.hash = pageId;
    }
  }

  currentPageId = pageId;

  activeBlobUrls.forEach(u => URL.revokeObjectURL(u));
  activeBlobUrls = [];

  document.querySelectorAll('.sb-subitem, .sb-dashboard-item').forEach(i => i.classList.remove('active'));
  document.querySelectorAll('.sb-group-hdr').forEach(h => h.classList.remove('active-parent'));
  el.classList.add('active');

  const parentGroup = el.closest('.sb-group');
  if (parentGroup) {
    parentGroup.classList.remove('collapsed');
    const hdr = parentGroup.querySelector('.sb-group-hdr');
    if (hdr) hdr.classList.add('active-parent');
    if (typeof updateCollapseAllBtnState === 'function') updateCollapseAllBtnState();
  }

  if (typeof el.scrollIntoView === 'function') {
    el.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }
  const isFa = (window.currentLang === 'fa');
  document.getElementById('bc').textContent = (isFa && page.faLabel) ? page.faLabel : page.label;

  const content = document.getElementById('content');
  content.innerHTML = '<div class="loading">' + (isFa ? ('در حال بارگذاری ' + (page.faLabel || page.label) + '…') : ('Loading ' + page.label + '…')) + '</div>';
  const scrollEl = document.getElementById('scroll');
  scrollEl.scrollTop = 0;
  const spyEl = document.getElementById('spy');
  const sepEl = document.getElementById('spy-sep');
  if (spyEl) { spyEl.textContent = ''; spyEl.classList.remove('active'); }
  if (sepEl) sepEl.classList.remove('active');

  // Apply or remove RTL based on whether a Persian translation is active
  const hasFaPath = isFa && !!page.faPath;
  if (hasFaPath) {
    content.setAttribute('dir', 'rtl');
    content.classList.add('rtl');
  } else {
    content.setAttribute('dir', 'ltr');
    content.classList.remove('rtl');
  }

  const effectivePath = hasFaPath ? page.faPath : page.path;

  try {
    const text = await readTextFile(effectivePath);
    content.innerHTML = mdToHtml(text);
    enhanceCodeHighlighting(content);
    await resolveImages(content, page.imgBase, effectivePath);
    const diagrams = content.querySelectorAll('.mermaid');
    if (diagrams.length) {
      await mermaid.run({ nodes: diagrams });
      content.querySelectorAll('.mermaid svg').forEach(svg => {
        const inner = svg.querySelector('.nodes .root') || svg.querySelector('.root') || svg;
        const edgeLabels = inner.querySelector('.edgeLabels') || inner;
        inner.querySelectorAll('.cluster-label').forEach(lbl => {
          edgeLabels.appendChild(lbl);
        });
      });
    }
    if (typeof setupScrollSpy === 'function') setupScrollSpy();
    if (targetHeading) {
      scrollToHeading(targetHeading);
    }
  } catch (e) {
    const isFa = (window.currentLang === 'fa');
    content.innerHTML = '<div class="err-box"><strong>' + 
      (isFa ? 'خطا در بارگذاری فایل' : 'Could not load file') + 
      '</strong><br><code>' + esc(effectivePath) + '</code><br><br>' + esc(e.message) + '</div>';
  }
}

// ── SCROLL TO HEADING HELPER ──────────────────────────────────
function scrollToHeading(rawHash) {
  if (!rawHash) return;
  const decoded = decodeURIComponent(rawHash).trim().replace(/^#/, '');
  if (!decoded) return;

  const tryScroll = (attemptsLeft = 8) => {
    const scrollContainer = document.getElementById('scroll');
    const content = document.getElementById('content');
    if (!content) return;

    let targetEl = null;

    // 1. Direct ID match
    try {
      targetEl = document.getElementById(decoded) || content.querySelector('#' + CSS.escape(decoded));
    } catch (_) {
      targetEl = document.getElementById(decoded);
    }

    // 2. data-section match (numbers like 2.2, 3.1, or Persian numerals)
    if (!targetEl) {
      const cleanNum = decoded.replace(/^sec-?/i, '').replace(/[۰-۹]/g, d => String.fromCharCode(d.charCodeAt(0) - 0x06F0));
      targetEl = content.querySelector('[data-section="' + cleanNum + '"]') ||
                 content.querySelector('[data-section-raw="' + decoded + '"]');
    }

    // 3. Search headings by content
    if (!targetEl) {
      const headings = content.querySelectorAll('h1, h2, h3, h4, h5, h6');
      const searchNeedle = decoded.replace(/-/g, ' ').toLowerCase();
      
      for (const h of headings) {
        const hText = h.textContent.trim().toLowerCase();
        if (hText.includes(searchNeedle) || searchNeedle.includes(hText)) {
          targetEl = h;
          break;
        }
      }
    }

    // 4. Fuzzy token match
    if (!targetEl) {
      const headings = content.querySelectorAll('h1, h2, h3, h4, h5, h6');
      const tokens = decoded.split(/[-_.\s]+/).filter(t => t.length > 0);
      if (tokens.length > 0) {
        for (const h of headings) {
          const hText = h.textContent.trim();
          if (tokens.every(tok => hText.includes(tok))) {
            targetEl = h;
            break;
          }
        }
      }
    }

    if (targetEl) {
      if (scrollContainer) {
        const scrollRect = scrollContainer.getBoundingClientRect();
        const targetRect = targetEl.getBoundingClientRect();
        const topOffset = (targetRect.top - scrollRect.top + scrollContainer.scrollTop) - 32;
        scrollContainer.scrollTo({ top: Math.max(0, Math.round(topOffset)), behavior: 'smooth' });
      } else {
        targetEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }

      targetEl.classList.remove('heading-target-highlight');
      void targetEl.offsetWidth;
      targetEl.classList.add('heading-target-highlight');
    } else if (attemptsLeft > 0) {
      setTimeout(() => tryScroll(attemptsLeft - 1), 80);
    }
  };

  setTimeout(() => tryScroll(), 50);
}

// ── INTERNAL LINK HANDLER ─────────────────────────────────────
function handleInternalLink(href) {
  if (!href) return;

  // 0. Handle bare anchor on current page or direct page key
  if (href.startsWith('#')) {
    const id = href.slice(1);
    if (PAGES[id]) {
      const targetItem = document.querySelector('[data-page="' + id + '"]');
      if (targetItem) { nav(targetItem, true); return; }
    }
    scrollToHeading(id);
    return;
  }

  const [rawTarget, hash] = href.split('#');
  let cleanTarget = rawTarget.replace(/\\/g, '/').trim();

  // Strip file protocol
  cleanTarget = cleanTarget.replace(/^file:\/\/\/?([a-zA-Z]:)?/i, '');

  // Strip absolute workspace prefix if present
  const wsIdx = cleanTarget.toLowerCase().indexOf('owasp-iotgoat-firmware-security-assessment');
  if (wsIdx !== -1) {
    cleanTarget = cleanTarget.slice(wsIdx + 'owasp-iotgoat-firmware-security-assessment'.length);
  }
  if (cleanTarget.startsWith('/')) cleanTarget = cleanTarget.slice(1);

  // Resolve relative links (./ or ../) against the active page's directory
  if (cleanTarget.startsWith('./') || cleanTarget.startsWith('../')) {
    const basePage = PAGES[currentPageId];
    const basePath = (basePage && (window.currentLang === 'fa' && basePage.faPath ? basePage.faPath : basePage.path)) || '';
    const stack = basePath.split('/').slice(0, -1);
    for (const part of cleanTarget.split('/')) {
      if (!part || part === '.') continue;
      if (part === '..') {
        if (stack.length > 0) stack.pop();
      } else {
        stack.push(part);
      }
    }
    cleanTarget = stack.join('/');
  }

  const cleanLower = cleanTarget.toLowerCase();

  // 1. Direct page ID match (e.g. task-a, task-b, overview)
  if (PAGES[cleanLower]) {
    const targetItem = document.querySelector('[data-page="' + cleanLower + '"]');
    if (targetItem) {
      nav(targetItem, true, hash);
      return;
    }
  }

  // 2. Match against PAGES (checking both .path and .faPath, exact and endsWith)
  let matchedKey = null;
  for (const [key, p] of Object.entries(PAGES)) {
    const pPath = (p.path || '').toLowerCase();
    const pFaPath = (p.faPath || '').toLowerCase();
    if (pPath === cleanLower || pFaPath === cleanLower ||
        (cleanLower && pPath.endsWith(cleanLower)) ||
        (cleanLower && pFaPath.endsWith(cleanLower)) ||
        (cleanLower && cleanLower.endsWith(pPath)) ||
        (cleanLower && cleanLower.endsWith(pFaPath))) {
      matchedKey = key;
      break;
    }
  }

  // 3. Match by base filename without .fa.md or .md extension
  if (!matchedKey) {
    const baseName = cleanLower.split('/').pop().replace(/\.fa\.md$/, '').replace(/\.md$/, '');
    if (baseName) {
      for (const [key, p] of Object.entries(PAGES)) {
        const pBase = (p.path || '').split('/').pop().toLowerCase().replace(/\.fa\.md$/, '').replace(/\.md$/, '');
        const pFaBase = (p.faPath || '').split('/').pop().toLowerCase().replace(/\.fa\.md$/, '').replace(/\.md$/, '');
        if (pBase === baseName || pFaBase === baseName) {
          matchedKey = key;
          break;
        }
      }
    }
  }

  if (matchedKey) {
    const targetItem = document.querySelector('[data-page="' + matchedKey + '"]');
    if (targetItem) {
      nav(targetItem, true, hash);
      return;
    }
  }

  // 4. Fallback for non-PAGES arbitrary files (avoid double directory nesting)
  let finalPath = cleanTarget;
  const currentPath = (PAGES[currentPageId] && PAGES[currentPageId].path) || 'README.md';
  const currentDir = currentPath.split('/').slice(0, -1).join('/');

  if (currentDir && !cleanTarget.toLowerCase().startsWith('task-') && !cleanTarget.toLowerCase().startsWith('final-report-')) {
    finalPath = currentDir + '/' + cleanTarget;
  }

  if (finalPath.toLowerCase().endsWith('.md')) {
    loadArbitraryMarkdown(finalPath, hash, true);
  }
}

async function loadArbitraryMarkdown(filePath, hash, push = true) {
  if (!rootHandle && location.protocol !== 'http:' && location.protocol !== 'https:') return;

  if (push) {
    const targetHash = 'file=' + encodeURIComponent(filePath) + (hash ? '#' + hash : '');
    try {
      history.pushState({ type: 'arbitrary', filePath, hash }, '', '#' + targetHash);
    } catch (_) {
      location.hash = targetHash;
    }
  }

  activeBlobUrls.forEach(u => URL.revokeObjectURL(u));
  activeBlobUrls = [];

  document.querySelectorAll('.sb-subitem, .sb-dashboard-item').forEach(i => i.classList.remove('active'));
  document.querySelectorAll('.sb-group-hdr').forEach(h => h.classList.remove('active-parent'));
  const fileName = filePath.split('/').pop();
  document.getElementById('bc').textContent = fileName;

  const content = document.getElementById('content');
  const isFa = (window.currentLang === 'fa');
  content.innerHTML = '<div class="loading">' + (isFa ? ('در حال بارگذاری ' + esc(fileName) + '…') : ('Loading ' + esc(fileName) + '…')) + '</div>';
  document.getElementById('scroll').scrollTop = 0;

  try {
    const text = await readTextFile(filePath);
    content.innerHTML = mdToHtml(text);
    enhanceCodeHighlighting(content);
    const parts = filePath.split('/');
    parts.pop();
    const imgBase = parts.join('/') || null;
    await resolveImages(content, imgBase, filePath);
    const diagrams = content.querySelectorAll('.mermaid');
    if (diagrams.length) {
      await mermaid.run({ nodes: diagrams });
      content.querySelectorAll('.mermaid svg').forEach(svg => {
        const inner = svg.querySelector('.nodes .root') || svg.querySelector('.root') || svg;
        const edgeLabels = inner.querySelector('.edgeLabels') || inner;
        inner.querySelectorAll('.cluster-label').forEach(lbl => {
          edgeLabels.appendChild(lbl);
        });
      });
    }
    if (hash) {
      scrollToHeading(hash);
    }
  } catch (e) {
    content.innerHTML = '<div class="err-box"><strong>' + 
      (isFa ? 'خطا در بارگذاری فایل' : 'Could not load file') + 
      '</strong><br><code>' + esc(filePath) + '</code><br><br>' + esc(e.message) + '</div>';
  }
}

// ── BROWSER HISTORY (BACK / FORWARD) ──────────────────────────
function restoreNavigationState(state) {
  if (!rootHandle && location.protocol !== 'http:' && location.protocol !== 'https:') return;

  // 1. From history state object
  if (state && state.pageId && PAGES[state.pageId]) {
    const targetItem = document.querySelector('[data-page="' + state.pageId + '"]');
    if (targetItem) {
      nav(targetItem, false);
      return;
    }
  }
  if (state && state.type === 'arbitrary' && state.filePath) {
    loadArbitraryMarkdown(state.filePath, state.hash, false);
    return;
  }

  // 2. From URL hash
  const hash = location.hash.replace(/^#/, '');
  if (hash) {
    if (hash.startsWith('file=')) {
      const [fPath, subHash] = hash.slice(5).split('#');
      loadArbitraryMarkdown(decodeURIComponent(fPath), subHash, false);
      return;
    }
    const cleanHash = hash.split('#')[0];
    if (PAGES[cleanHash]) {
      const targetItem = document.querySelector('[data-page="' + cleanHash + '"]');
      if (targetItem) {
        nav(targetItem, false);
        return;
      }
    }
  }

  // Default fallback to overview
  const overviewItem = document.querySelector('[data-page="overview"]');
  if (overviewItem) nav(overviewItem, false);
}

window.addEventListener('popstate', (e) => {
  restoreNavigationState(e.state);
});

window.addEventListener('hashchange', () => {
  const hash = location.hash.replace(/^#/, '');
  if (!hash) return;
  if (hash.startsWith('file=')) {
    const fPath = decodeURIComponent(hash.slice(5).split('#')[0]);
    if (currentPageId !== fPath) restoreNavigationState(null);
  } else if (hash !== currentPageId && PAGES[hash]) {
    restoreNavigationState(null);
  }
});

// Called by toggleLang() to reload the current page in the new language
function forceReloadCurrentPage() {
  if (currentPageId === null) return;
  const savedId = currentPageId;
  currentPageId = null;
  const item = document.querySelector('[data-page="' + savedId + '"]');
  if (item) nav(item, false);
}

// Event delegation for link interception inside the content pane
document.getElementById('content').addEventListener('click', (e) => {
  const link = e.target.closest('a');
  if (!link) return;
  const href = link.getAttribute('href');
  if (!href) return;

  // If external protocol, let browser open in new tab
  if (/^(https?:|\/\/|mailto:)/i.test(href)) {
    return;
  }

  // Internal link - prevent default navigation/new tab and navigate in SPA
  e.preventDefault();
  handleInternalLink(href);
});

