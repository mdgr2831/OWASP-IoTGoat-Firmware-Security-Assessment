'use strict';

// ── HTML ESCAPING ────────────────────────────────────────────
function esc(s) {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

// ── INLINE FORMATTING ────────────────────────────────────────
function inlineProcess(text, allowLogPill = true) {
  // Only convert bare log file paths to backticks if log pills are enabled
  if (allowLogPill) {
    text = text.replace(/(^|[\s|(])((?:Task-[A-Za-z0-9_-]+\/)?logs\/[a-zA-Z0-9_.-]+\.log)(?=[.,):;\s|]|$)/g, '$1`$2`');
  }

  const codes = [];
  text = text.replace(/`([^`\n]+)`/g, (_, c) => {
    codes.push(c);
    return '\x01' + (codes.length - 1) + '\x01';
  });

  text = text.replace(/!\[([^\]]*)\]\(((?:[^)(]|\([^)]*\))+)\)/g, '<img src="$2" alt="$1">');

  text = text.replace(/\[([^\]]+)\]\(((?:[^)(]|\([^)]*\))+)\)/g, (_, label, href) => {
    const isExt = /^(https?:|\/\/|mailto:)/i.test(href);
    const targetAttr = isExt ? ' target="_blank" rel="noopener noreferrer"' : '';
    return '<a href="' + href + '"' + targetAttr + '>' + label + '</a>';
  });

  text = text.replace(/\*\*\*(.+?)\*\*\*/g, '<strong><em>$1</em></strong>');
  text = text.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
  text = text.replace(/(^|[^*])\*([^*\n]+?)\*(?!\*)/g, '$1<em>$2</em>');
  text = text.replace(/\x01(\d+)\x01/g, (_, i) => {
    const c = codes[+i];
    const clean = c.trim();
    if (/\.py$/i.test(clean) && !clean.includes(' ')) {
      const displayName = clean.split('/').pop().split('\\').pop();
      return '<span class="log-pill" dir="ltr" onclick="openLogModal(\'' + esc(clean) + '\')" title="مشاهده سورس‌کد اسکریپت / View script source: ' + esc(clean) + '">' +
        '<code dir="ltr">' + esc(displayName) + '</code>' +
        '<span class="log-open-icon" aria-hidden="true">' +
          '<svg viewBox="0 0 24 24" width="13" height="13" stroke="currentColor" stroke-width="2.2" fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>' +
        '</span>' +
      '</span>';
    }
    if (allowLogPill && (/\.log$/i.test(clean) || /(?:^|\/|\b)logs\/[^\s`]+\.log$/i.test(clean))) {
      return '<span class="log-pill" dir="ltr" onclick="openLogModal(\'' + esc(clean) + '\')" title="مشاهده محتوای لاگ / View log">' +
        '<code dir="ltr">' + esc(clean) + '</code>' +
        '<span class="log-open-icon" aria-hidden="true">' +
          '<svg viewBox="0 0 24 24" width="13" height="13" stroke="currentColor" stroke-width="2.2" fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>' +
        '</span>' +
      '</span>';
    }
    return '<code dir="ltr">' + esc(c) + '</code>';
  });

  return text;
}

// ── TABLES ───────────────────────────────────────────────────
function buildTable(rows) {
  const parsed = rows.map(r => r.replace(/^\||\|$/g, '').split('|').map(c => c.trim()));
  if (parsed.length < 2) return '';
  const colCount = parsed[0].length;
  const regClass = (colCount === 9) ? ' table-register' : '';
  const thead = '<thead><tr>' + parsed[0].map(h => '<th>' + inlineProcess(h) + '</th>').join('') + '</tr></thead>';
  const tbody = '<tbody>' + parsed.slice(2).map(row =>
    '<tr>' + row.map(c => '<td>' + inlineProcess(c) + '</td>').join('') + '</tr>'
  ).join('') + '</tbody>';
  return '<div class="table-wrap' + regClass + '"><table class="' + (regClass ? 'table-register' : '') + '">' + thead + tbody + '</table></div>';
}

// ── MARKDOWN TO HTML COMPILER ────────────────────────────────
function mdToHtml(text) {
  const blocks = [];

  // Fenced Code Blocks (Mermaid & Languages) - supports optional leading spaces on code fences
  text = text.replace(/^[ \t]*```(\w*)\r?\n([\s\S]*?)^[ \t]*```[ \t]*$/gm, (_, lang, rawCode) => {
    // Dedent common leading indentation if code block was indented
    const codeLines = rawCode.split('\n');
    let minIndent = Infinity;
    for (const l of codeLines) {
      if (l.trim().length > 0) {
        const m = l.match(/^[ \t]*/);
        const len = m ? m[0].length : 0;
        if (len < minIndent) minIndent = len;
      }
    }
    const code = (minIndent > 0 && minIndent !== Infinity)
      ? codeLines.map(l => (l.startsWith(' ') || l.startsWith('\t')) ? l.slice(minIndent) : l).join('\n')
      : rawCode;

    const i = blocks.length;
    if (lang === 'mermaid') {
      blocks.push('<div class="mermaid-card"><div class="mermaid-card-hdr"><div class="mermaid-card-title"><svg viewBox="0 0 24 24" width="13" height="13" stroke="currentColor" stroke-width="2.2" fill="none" stroke-linecap="round" stroke-linejoin="round" style="margin-right:6px;"><rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/></svg><span>Architecture Flow</span></div></div><div class="mermaid">' + code.trim() + '</div></div>');
    } else {
      const LANG_MAP = {
        'assembly': 'x86asm',
        'asm': 'x86asm',
        'x86asm': 'x86asm',
        'sh': 'bash',
        'shell': 'bash',
        'bash': 'bash',
        'console': 'bash',
        'powershell': 'powershell',
        'pwsh': 'powershell',
        'ps': 'powershell',
        'ps1': 'powershell',
        'cmd': 'bash',
        'c': 'c',
        'cpp': 'cpp',
        'python': 'python',
        'py': 'python',
        'lua': 'lua',
        'html': 'xml',
        'htm': 'xml',
        'xml': 'xml',
        'ini': 'ini',
        'conf': 'ini',
        'cfg': 'ini',
        'uci': 'ini',
        'text': 'plaintext',
        'log': 'plaintext'
      };
      const DISPLAY_LABELS = {
        'bash': 'Bash',
        'powershell': 'PowerShell',
        'sh': 'Shell',
        'shell': 'Shell',
        'lua': 'Lua',
        'python': 'Python',
        'py': 'Python',
        'html': 'HTML',
        'htm': 'HTML',
        'xml': 'XML',
        'ini': 'Config',
        'conf': 'Config',
        'cfg': 'Config',
        'uci': 'Config',
        'x86asm': 'x86 Assembly',
        'assembly': 'x86 Assembly',
        'asm': 'x86 Assembly',
        'c': 'C',
        'cpp': 'C++',
        'json': 'JSON',
        'text': 'Text',
        'plaintext': 'Text',
        'log': 'Text'
      };
      const hlLang = LANG_MAP[lang] || lang;
      const codeClass = hlLang ? ' class="language-' + esc(hlLang) + '"' : '';
      const isTerminal = lang === 'bash' || lang === 'powershell' || lang === 'console' || lang === 'cmd';
      const hdrClass = isTerminal ? 'code-hdr code-hdr-terminal' : 'code-hdr';
      const preClass = isTerminal ? ' class="pre-terminal"' : '';
      const fallbackLabel = lang ? (lang.charAt(0).toUpperCase() + lang.slice(1)) : '';
      const displayLabel = DISPLAY_LABELS[lang] || (isTerminal ? 'Bash' : esc(fallbackLabel));
      
      const isFa = (typeof window !== 'undefined' && window.currentLang === 'fa');
      const copyTitle = isFa ? 'کپی در حافظه' : 'Copy to clipboard';
      const copyText = isFa ? 'کپی' : 'Copy';
      const copyBtn = '<button class="copy-code-btn" onclick="copyCode(this)" title="' + copyTitle + '">' +
        '<svg viewBox="0 0 24 24" width="12" height="12" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="13" height="13" rx="2" ry="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg><span>' + copyText + '</span></button>';

      const terminalIcon = '<svg viewBox="0 0 24 24" width="13" height="13" stroke="currentColor" stroke-width="2.2" fill="none" stroke-linecap="round" stroke-linejoin="round" style="margin-right:6px;"><polyline points="4 17 10 11 4 5"/><line x1="12" y1="19" x2="20" y2="19"/></svg>';

      const hdrHtml = lang ? '<div class="' + hdrClass + '"><div class="code-hdr-title">' + (isTerminal ? terminalIcon : '') + '<span>' + displayLabel + '</span></div>' + copyBtn + '</div>' : '';

      blocks.push(hdrHtml + '<pre' + preClass + '><code' + codeClass + '>' + esc(code) + '</code></pre>');
    }
    return '\x00B' + i + '\x00';
  });

  // KaTeX Display Math Blocks ($$...$$)
  text = text.replace(/\$\$([^$]+)\$\$/gs, (_, math) => {
    const i = blocks.length;
    let rendered = '';
    if (typeof katex !== 'undefined') {
      try {
        rendered = katex.renderToString(math.trim(), { displayMode: true, throwOnError: false });
      } catch (_) {
        rendered = esc(math.trim());
      }
    } else {
      rendered = esc(math.trim());
    }
    blocks.push('<div class="math-card">' + rendered + '</div>');
    return '\x00B' + i + '\x00';
  });

  const lines = text.split('\n');
  const out = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];
    const t = line.trim();

    if (/^\x00B\d+\x00$/.test(t)) {
      out.push(t);
      i++;
      continue;
    }

    const hm = t.match(/^(#{1,6})\s+(.+)$/);
    if (hm) {
      let nextIsCode = false;
      for (let j = i + 1; j < lines.length; j++) {
        const jt = lines[j].trim();
        if (!jt) continue;
        if (/^\x00B\d+\x00$/.test(jt)) nextIsCode = true;
        break;
      }
      const rawTitle = hm[2].trim();
      const cleanTitle = rawTitle.replace(/\*\*|__|\*|_|`|\[([^\]]*)\]\([^\)]*\)/g, '$1').trim();
      let slug = cleanTitle.toLowerCase()
        .replace(/[^\p{L}\p{N}\s\-._]/gu, '')
        .trim()
        .replace(/\s+/g, '-')
        .replace(/-+/g, '-');
      
      let secAttr = '';
      const secMatch = cleanTitle.match(/^([۰-۹0-9]+(?:\.[۰-۹0-9]+)*)/);
      if (secMatch) {
        const normSec = secMatch[1].replace(/[۰-۹]/g, d => String.fromCharCode(d.charCodeAt(0) - 0x06F0));
        secAttr = ' data-section="' + normSec + '" data-section-raw="' + secMatch[1] + '"';
      }

      const idAttr = slug ? ' id="' + slug + '"' : '';
      out.push('<h' + hm[1].length + idAttr + secAttr + '>' + inlineProcess(hm[2], !nextIsCode) + '</h' + hm[1].length + '>');
      i++;
      continue;
    }

    if (/^[-*_]{3,}$/.test(t)) {
      out.push('<hr>');
      i++;
      continue;
    }

    if (t.startsWith('>')) {
      const bq = [];
      while (i < lines.length && lines[i].trim().startsWith('>')) {
        const raw = lines[i].trim().replace(/^>\s?/, '');
        if (!/^\[!(IMPORTANT|NOTE|WARNING|TIP|CAUTION)\]/i.test(raw.trim())) {
          bq.push(raw);
        }
        i++;
      }
      out.push('<blockquote><p>' + bq.map(l => inlineProcess(l)).join('<br>') + '</p></blockquote>');
      continue;
    }

    if (t.startsWith('|') && i + 1 < lines.length && lines[i + 1].trim().match(/^\|[\s\-:|]+\|$/)) {
      const tr = [];
      while (i < lines.length && lines[i].trim().startsWith('|')) {
        tr.push(lines[i].trim());
        i++;
      }
      out.push(buildTable(tr));
      continue;
    }

    if (/^\s*[-*+]\s+/.test(line)) {
      const ul = [];
      while (i < lines.length && /^\s*[-*+]\s+/.test(lines[i])) {
        let nextIsCode = false;
        for (let j = i + 1; j < lines.length; j++) {
          const jt = lines[j].trim();
          if (!jt) continue;
          if (/^\x00B\d+\x00$/.test(jt)) nextIsCode = true;
          break;
        }
        let liText = inlineProcess(lines[i].replace(/^\s*[-*+]\s+/, ''), !nextIsCode);
        i++;

        // Check if subsequent lines are indented sub-bullets
        if (i < lines.length && /^\s{2,}[-*+]\s+/.test(lines[i])) {
          const subUl = [];
          while (i < lines.length && /^\s{2,}[-*+]\s+/.test(lines[i])) {
            subUl.push('<li>' + inlineProcess(lines[i].replace(/^\s{2,}[-*+]\s+/, ''), true) + '</li>');
            i++;
          }
          liText += '<ul>' + subUl.join('') + '</ul>';
        }
        ul.push('<li>' + liText + '</li>');
      }
      out.push('<ul>' + ul.join('') + '</ul>');
      continue;
    }

    if (/^\s*[\d\u06F0-\u06F9]+\.\s+/.test(t)) {
      const match = line.match(/^(\s*)([\d\u06F0-\u06F9]+)\.\s+/);
      const parentIndent = match ? match[1].length : 0;
      let rawNum = match ? match[2] : '1';
      rawNum = rawNum.replace(/[\u06F0-\u06F9]/g, d => d.charCodeAt(0) - 0x06F0);
      const startNum = parseInt(rawNum, 10) || 1;
      const startAttr = startNum > 1 ? ' start="' + startNum + '"' : '';

      const ol = [];
      while (i < lines.length) {
        const curLine = lines[i];
        const curTrim = curLine.trim();

        const itemMatch = curLine.match(/^(\s*)([\d\u06F0-\u06F9]+)\.\s+/);
        if (itemMatch && Math.abs(itemMatch[1].length - parentIndent) <= 1) {
          let nextIsCode = false;
          for (let j = i + 1; j < lines.length; j++) {
            const jt = lines[j].trim();
            if (!jt) continue;
            if (/^\x00B\d+\x00$/.test(jt)) nextIsCode = true;
            break;
          }
          let liText = inlineProcess(curTrim.replace(/^[\d\u06F0-\u06F9]+\.\s+/, ''), !nextIsCode);
          i++;

          // Check if subsequent lines are indented sub-items or continuation text
          while (i < lines.length) {
            const nextL = lines[i];
            const nextTrim = nextL.trim();
            if (!nextTrim) {
              let stillIndented = false;
              for (let k = i + 1; k < lines.length; k++) {
                if (!lines[k].trim()) continue;
                const ind = (lines[k].match(/^(\s*)/) || ['', ''])[1].length;
                if (ind > parentIndent + 1) stillIndented = true;
                break;
              }
              if (stillIndented) { i++; continue; }
              break;
            }
            const nextIndent = (nextL.match(/^(\s*)/) || ['', ''])[1].length;
            if (nextIndent <= parentIndent + 1) break;

            const bm = nextL.match(/^(\s*)([-*+]|[\d\u06F0-\u06F9]+\.)\s+/);
            if (bm) {
              const isSubUl = /^[-*+]/.test(bm[2]);
              const subList = [];
              const subIndent = bm[1].length;
              while (i < lines.length) {
                const subBm = lines[i].match(/^(\s*)([-*+]|[\d\u06F0-\u06F9]+\.)\s+/);
                if (subBm && subBm[1].length >= subIndent) {
                  const subTrim = lines[i].trim();
                  subList.push('<li>' + inlineProcess(subTrim.replace(/^([-*+]|[\d\u06F0-\u06F9]+\.)\s+/, ''), true) + '</li>');
                  i++;
                } else {
                  break;
                }
              }
              const tag = isSubUl ? 'ul' : 'ol';
              liText += '<' + tag + '>' + subList.join('') + '</' + tag + '>';
            } else {
              liText += '<div class="li-desc">' + inlineProcess(nextTrim, true) + '</div>';
              i++;
            }
          }
          ol.push('<li>' + liText + '</li>');
        } else {
          break;
        }
      }
      out.push('<ol' + startAttr + '>' + ol.join('') + '</ol>');
      continue;
    }

    if (!t) {
      i++;
      continue;
    }

    const para = [];
    while (i < lines.length) {
      const l = lines[i];
      const lt = l.trim();
      if (!lt || /^#{1,6}\s/.test(lt) || /^[-*_]{3,}$/.test(lt) || lt.startsWith('|') ||
          /^\s*[-*+]\s/.test(l) || /^\s*[\d\u06F0-\u06F9]+\.\s/.test(l) || lt.startsWith('>') || /^\x00B\d+\x00/.test(lt)) {
        break;
      }
      para.push(l);
      i++;
    }
    if (para.length) {
      let nextIsCode = false;
      for (let j = i; j < lines.length; j++) {
        const jt = lines[j].trim();
        if (!jt) continue;
        if (/^\x00B\d+\x00$/.test(jt)) nextIsCode = true;
        break;
      }
      out.push('<p>' + inlineProcess(para.join(' '), !nextIsCode) + '</p>');
    }
  }

  let html = out.join('\n');
  html = html.replace(/\x00B(\d+)\x00/g, (_, idx) => blocks[+idx]);
  return html;
}

// ── IMAGE RESOLUTION ─────────────────────────────────────────
async function resolveImages(containerEl, imgBase, mdPath = null) {
  const mdDir = mdPath ? mdPath.replace(/\\/g, '/').split('/').slice(0, -1).join('/') : null;
  for (const img of containerEl.querySelectorAll('img[src]')) {
    const src = img.getAttribute('src');
    if (!src || /^(https?:|blob:|data:|\/)/.test(src)) continue;
    try {
      const base = (/^(\.\/|\.\.\/)/.test(src) && mdDir) ? mdDir : imgBase;
      let resolvedPath = (base ? base + '/' : '') + src;
      resolvedPath = resolvedPath.replace(/\\/g, '/').replace(/\/+/g, '/');
      const blobUrl = await readImageBlobUrl(resolvedPath);
      activeBlobUrls.push(blobUrl);
      img.src = blobUrl;
    } catch {
      if (imgBase) {
        try {
          const directPath = src.replace(/\\/g, '/').replace(/\/+/g, '/');
          const blobUrl = await readImageBlobUrl(directPath);
          activeBlobUrls.push(blobUrl);
          img.src = blobUrl;
          continue;
        } catch (_) {}
      }
      img.outerHTML = '<div class="err-box">Image not found: <code>' + esc(src) + '</code></div>';
    }
  }
}

// ── COPY CODE UTILITY ─────────────────────────────────────────
function copyCode(btn) {
  const hdr = btn.closest('.code-hdr');
  const pre = hdr ? hdr.nextElementSibling : null;
  if (!pre) return;
  const codeEl = pre.querySelector('code');
  let text = '';
  if (codeEl) {
    text = codeEl.innerText.replace(/^\n+|\n+$/g, '');
  } else {
    text = pre.innerText.replace(/^\n+|\n+$/g, '');
  }
  navigator.clipboard.writeText(text).then(() => {
    const span = btn.querySelector('span');
    if (span) {
      const orig = span.textContent;
      const isFa = (typeof window !== 'undefined' && window.currentLang === 'fa');
      span.textContent = isFa ? 'کپی شد' : 'Copied!';
      btn.classList.add('copied');
      setTimeout(() => {
        span.textContent = orig;
        btn.classList.remove('copied');
      }, 1800);
    }
  }).catch(() => {});
}
if (typeof window !== 'undefined') window.copyCode = copyCode;

// ── VS CODE HIGHLIGHTING ENHANCER ────────────────────────────
function enhanceCodeHighlighting(container) {
  const KEYWORDS = new Set(['if', 'while', 'for', 'switch', 'sizeof', 'return', 'elif', 'catch', 'def', 'class', 'function', 'case', 'else']);
  container.querySelectorAll('pre code[class]').forEach(el => {
    const isTerminal = !!(el.parentElement && (el.parentElement.classList.contains('pre-terminal') || el.parentElement.classList.contains('pre-powershell')));
    hljs.highlightElement(el);

    if (isTerminal) {
      const rawHtml = el.innerHTML;
      const lines = rawHtml.split(/\r?\n/);
      while (lines.length > 0 && lines[lines.length - 1].trim() === '') {
        lines.pop();
      }
      const formatted = lines.map(line => {
        const trimmed = line.trim();
        if (!trimmed) return '';
        if (/^\s*(<span class="hljs-comment">|#)/.test(line)) {
          return '<span class="term-line term-comment-line">' + line + '</span>';
        }
        let cmdLine = line.replace(/^(\s*)([a-zA-Z0-9_\.\-]+)(\s+|$)/, (m, sp, cmd, after) => {
          if (cmd.startsWith('<')) return m;
          return sp + '<span class="term-cmd">' + cmd + '</span>' + after;
        });
        cmdLine = cmdLine.replace(/([|;&]\s*)([a-zA-Z0-9_\.\-]+)(\s+|$)/g, (m, sep, cmd, after) => {
          if (cmd.startsWith('<')) return m;
          return sep + '<span class="term-cmd">' + cmd + '</span>' + after;
        });
        return '<span class="term-line">' + cmdLine + '</span>';
      });
      el.innerHTML = formatted.join('\n');
      return;
    }

    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT, null, false);
    const textNodes = [];
    let n;
    while ((n = walker.nextNode())) {
      const p = n.parentElement;
      if (p && !p.classList.contains('hljs-title') &&
               !p.classList.contains('hljs-keyword') &&
               !p.classList.contains('hljs-string') &&
               !p.classList.contains('hljs-comment')) {
        textNodes.push(n);
      }
    }
    textNodes.forEach(node => {
      const val = node.nodeValue;
      if (/\b[a-zA-Z_]\w*\s*\(/.test(val)) {
        const span = document.createElement('span');
        span.innerHTML = val.replace(/\b([a-zA-Z_]\w*)\s*(?=\()/g, (m, fn) => {
          if (KEYWORDS.has(fn)) return m;
          return '<span class="hljs-title function_">' + fn + '</span>';
        });
        node.replaceWith(span);
      }
    });
  });
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { mdToHtml, esc, enhanceCodeHighlighting };
}

