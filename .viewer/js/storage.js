'use strict';

// ── STATE ────────────────────────────────────────────────────
let rootHandle = null;
let activeBlobUrls = [];

// ── INDEXEDDB — persist directory handle across sessions ─────
function idbOpen() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open('iotgoat-viewer', 1);
    req.onupgradeneeded = () => req.result.createObjectStore('handles');
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function idbSave(handle) {
  const db = await idbOpen();
  return new Promise((resolve, reject) => {
    const tx = db.transaction('handles', 'readwrite');
    tx.objectStore('handles').put(handle, 'root');
    tx.oncomplete = resolve;
    tx.onerror = () => reject(tx.error);
  });
}

async function idbLoad() {
  const db = await idbOpen();
  return new Promise((resolve, reject) => {
    const tx = db.transaction('handles', 'readonly');
    const req = tx.objectStore('handles').get('root');
    req.onsuccess = () => resolve(req.result || null);
    req.onerror = () => reject(req.error);
  });
}

// ── PERMISSION & PROMPT ──────────────────────────────────────
function showOpenPrompt() {
  document.body.classList.add('locked');
  const isFa = (typeof window.currentLang !== 'undefined' ? window.currentLang : (localStorage.getItem('iotgoat-lang') || 'fa')) === 'fa';
  
  const bc = document.getElementById('bc');
  if (bc) bc.textContent = isFa ? 'اعطای دسترسی به پوشه پروژه' : 'Grant Access';

  const content = document.getElementById('content');
  if (content) {
    content.innerHTML =
      '<div class="open-prompt">' +
        '<h2>' + (isFa ? 'باز کردن پوشه پروژه' : 'Open Project Folder') + '</h2>' +
        '<p>' + (isFa
          ? 'این سامانه فایل‌های گزارش و مستندات <code>.md</code> را مستقیماً از روی دیسک سیستم می‌خواند. لطفاً یک‌بار دسترسی به پوشه پروژه را بدهید — مرورگر این مجوز را برای دفعات بعد ذخیره خواهد کرد.'
          : 'This viewer reads your <code>.md</code> files directly from disk. Grant access once — it will remember for future sessions.') + '</p>' +
        '<button class="open-btn" onclick="openFolder()">' + (isFa ? 'انتخاب پوشه پروژه' : 'Open Project Folder') + '</button>' +
        '<span class="open-note">' + (isFa
          ? 'سازگار با مرورگرهای Chrome / Edge &nbsp;·&nbsp; ذخیره خودکار نشست از طریق IndexedDB'
          : 'Chrome / Edge only &nbsp;·&nbsp; saved across sessions via IndexedDB') + '</span>' +
      '</div>';
  }
}

async function openFolder() {
  try {
    const handle = await window.showDirectoryPicker({ mode: 'read' });
    rootHandle = handle;
    await idbSave(handle);
    document.body.classList.remove('locked');
    const startPage = getInitialPageId();
    try {
      history.replaceState({ pageId: startPage }, '', '#' + startPage);
    } catch (_) {}
    const startItem = document.querySelector('[data-page="' + startPage + '"]') ||
                      document.querySelector('[data-page="overview"]');
    nav(startItem, false);
  } catch (e) {
    if (e.name !== 'AbortError') {
      const isFa = (window.currentLang || 'fa') === 'fa';
      alert((isFa ? 'خطا در باز کردن پوشه پروژه: ' : 'Could not open folder: ') + e.message);
    }
  }
}

// ── FILE SYSTEM HELPERS ──────────────────────────────────────
async function readTextFile(filePath) {
  if (rootHandle) {
    const parts = filePath.split('/');
    let handle = rootHandle;
    for (let i = 0; i < parts.length - 1; i++) {
      handle = await handle.getDirectoryHandle(parts[i]);
    }
    const fh = await handle.getFileHandle(parts[parts.length - 1]);
    return (await fh.getFile()).text();
  }
  const res = await fetch(filePath);
  if (!res.ok) throw new Error('HTTP ' + res.status + ' loading ' + filePath);
  return await res.text();
}

function normalizePath(filePath) {
  const parts = filePath.replace(/\\/g, '/').split('/').filter(Boolean);
  const stack = [];
  for (const part of parts) {
    if (part === '.') continue;
    if (part === '..') {
      if (stack.length > 0) stack.pop();
    } else {
      stack.push(part);
    }
  }
  return stack;
}

async function readImageBlobUrl(filePath) {
  if (rootHandle) {
    const parts = normalizePath(filePath);
    let handle = rootHandle;
    for (let i = 0; i < parts.length - 1; i++) {
      handle = await handle.getDirectoryHandle(parts[i]);
    }
    const fh = await handle.getFileHandle(parts[parts.length - 1]);
    return URL.createObjectURL(await fh.getFile());
  }
  return normalizePath(filePath).join('/');
}

// Window Exports
window.showOpenPrompt = showOpenPrompt;
window.openFolder = openFolder;
window.readTextFile = readTextFile;
window.readImageBlobUrl = readImageBlobUrl;

