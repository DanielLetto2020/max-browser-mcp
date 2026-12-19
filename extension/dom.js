// Self-contained: Chrome serializes this function into the selected frame, or injects it once per frame.
async function pageOperation(operation, a = {}) {
 try {
  const state = globalThis.__maxBrowserState ||= {
    nodes: new Map(),
    ids: new WeakMap(),
    fps: new Map(),
    healLog: [],
    lastHealed: null,
    next: 1,
    prefix: Math.random().toString(36).slice(2, 5),
    lastPrune: 0,
    shadowRootsCache: null,
    shadowObserver: null,
  };
  state.fps ||= new Map();
  state.healLog ||= [];
  const MAX_HINT_BYTES = 400;
  const MAX_FPS = 1200;
  const SIMILO_TOP_M = 16;
  const NON_IDEMPOTENT_RE = /\b(pay|place order|delete|remove|discard|destroy|erase|wipe|confirm|submit|buy|checkout|transfer|charge|send|publish|revoke|unsubscribe|approve|reject|archive|reset|drop)\b|(оплат|оформ|удал|убрат|стерет|очист|подтверд|отправ|куп|перевест|перевод|спис|опублик|отозв|отпис|архивир|утверд|отклон|заблокир|сброс)/i;
  const POLAR_POS_RE = /\b(save|publish|keep|confirm|accept|approve|enable|subscribe|restore|create|add|apply|allow|start|open|login|sign in|continue|checkout|buy|pay|send|unlock|pin|star)\b|(сохран|опублик|остав|подтверд|приня|одобр|включ|подпис|восстанов|созда|добав|примен|разреш|начат|запуст|откры|войт|вход|продолж|куп|оплат|отправ|разблокир|закреп)/i;
  const POLAR_NEG_RE = /\b(delete|remove|discard|destroy|erase|wipe|cancel|reject|decline|deny|disable|unsubscribe|revoke|archive|clear|reset|drop|close|logout|sign out|abort|stop|lock|block|unpin|unstar)\b|(удал|убрат|стерет|очист|отмен|отклон|отказ|выключ|отключ|отпис|отозв|архив|сброс|закры|выйт|выход|прерв|останов|заблокир|откреп)/i;
  const ANCHOR_TAGS = new Set(['tr', 'li', 'article', 'dialog', 'fieldset', 'form', 'section']);
  const SIMILO_INTERACTIVE_SEL = 'a,button,input,select,textarea,summary,[role],[onclick],[tabindex],[contenteditable]';
  const SIMILO_W = { role: 0.13, tag: 0.04, name: 0.17, text: 0.12, testId: 0.16, id: 0.06, attrName: 0.05, placeholder: 0.05, anchor: 0.15, rect: 0.07 };
  const now = Date.now();
  if (state.nodes.size > 200 && now - (state.lastPrune || 0) > 5000) {
    state.lastPrune = now;
    for (const [id, refObj] of state.nodes) {
      const node = typeof refObj?.deref === 'function' ? refObj.deref() : refObj;
      if (!node?.isConnected) state.nodes.delete(id);
    }
    while (state.fps.size > MAX_FPS) {
      const oldest = state.fps.keys().next().value;
      if (oldest === undefined) break;
      state.fps.delete(oldest);
    }
  }
  if (typeof MutationObserver !== 'undefined' && !state.shadowObserver && document.documentElement) {
    try {
      state.shadowObserver = new MutationObserver(() => { state.shadowRootsCache = null; });
      state.shadowObserver.observe(document.documentElement, { childList: true, subtree: true });
    } catch {}
  }

  const resolveRef = id => {
    const refObj = state.nodes.get(id);
    const node = typeof refObj?.deref === 'function' ? refObj.deref() : refObj;
    if (!node?.isConnected) {
      state.nodes.delete(id);
      return null;
    }
    return node;
  };
  const normalize = value => String(value ?? '').replace(/\s+/g, ' ').trim();
  const isOverlay = el => !!el && (
    el.id === 'max-browser-control-indicator' ||
    el.id === 'max-som-overlay' ||
    el.id === 'max-highlight-overlay' ||
    el.id === 'max-grid-overlay' ||
    el.id === 'max-rw-root' ||
    el.getAttribute?.('data-max-browser-overlay') === '1' ||
    !!el.closest?.('#max-browser-control-indicator, #max-som-overlay, #max-highlight-overlay, #max-grid-overlay, #max-rw-root')
  );
  const SKIP_TAGS = new Set(['script', 'style', 'meta', 'link', 'title', 'noscript', 'template']);
  const PHRASING_TAGS = new Set(['span', 'strong', 'em', 'b', 'i', 'small', 'code', 'u', 's', 'sub', 'sup', 'mark', 'abbr', 'time']);

  let callRootsCache = null;
  function collectShadowRoots(root, out) {
    for (const el of root.querySelectorAll('*')) {
      if (el.shadowRoot) {
        out.push(el.shadowRoot);
        collectShadowRoots(el.shadowRoot, out);
      }
    }
  }
  function roots(root = document) {
    if (root === document) {
      if (callRootsCache) return callRootsCache;
      if (state.shadowRootsCache) {
        callRootsCache = state.shadowRootsCache;
        return callRootsCache;
      }
      const list = [document];
      collectShadowRoots(document, list);
      state.shadowRootsCache = list;
      callRootsCache = list;
      return list;
    }
    const list = [root];
    collectShadowRoots(root, list);
    return list;
  }
  function all(selector = '*') {
    const r = roots();
    if (r.length === 1) return Array.from(document.querySelectorAll(selector));
    return r.flatMap(root => Array.from(root.querySelectorAll(selector)));
  }

  function styleOf(el) {
    const win = el?.ownerDocument?.defaultView;
    return (win && typeof win.getComputedStyle === 'function' ? win.getComputedStyle : getComputedStyle)(el);
  }

  function isSensitive(el, preStyle) {
    const attrType = (el.getAttribute('type') || '').toLowerCase();
    if (attrType === 'password' || attrType === 'hidden') return true;
    if (el[Symbol.for('max.sensitiveField')]) return true;
    const propType = String(el.type || '').toLowerCase();
    if (propType === 'password' || propType === 'hidden') return true;
    const tag = el.tagName.toLowerCase();
    if (tag === 'textarea' || ['text', 'search', 'email', 'tel', 'url', 'number'].includes(propType)) {
      const style = preStyle || styleOf(el);
      const sec = style.webkitTextSecurity;
      const font = String(style.fontFamily || '').toLowerCase();
      if ((sec && sec !== 'none') || font.includes('text-security')) return true;
    }
    const ac = (el.getAttribute('autocomplete') || '').toLowerCase();
    return ['current-password', 'new-password', 'one-time-code', 'cc-number', 'cc-csc', 'cc-exp', 'cc-exp-month', 'cc-exp-year'].some(k => ac.includes(k));
  }

  function role(el) {
    if (el.hasAttribute('role')) return el.getAttribute('role').split(/\s+/)[0];
    const tag = el.tagName.toLowerCase();
    if (tag === 'a' && el.hasAttribute('href')) return 'link';
    if (tag === 'input') return ({checkbox:'checkbox',radio:'radio',range:'slider',button:'button',submit:'button',reset:'button',file:'button',number:'spinbutton',search:'searchbox',hidden:'none'})[el.type] || 'textbox';
    if (tag === 'select') return el.multiple ? 'listbox' : 'combobox';
    if (tag === 'textarea' || el.isContentEditable) return 'textbox';
    if (/^h[1-6]$/.test(tag)) return 'heading';
    return ({button:'button',img:'img',nav:'navigation',main:'main',header:'banner',footer:'contentinfo',section:'region',article:'article',aside:'complementary',form:'form',table:'table',ul:'list',ol:'list',li:'listitem',summary:'button',progress:'progressbar'})[tag] || null;
  }

  function name(el) {
    const labelled = el.getAttribute('aria-labelledby');
    if (labelled) {
      const root = el.getRootNode();
      const label = labelled.split(/\s+/).map(id => root.getElementById?.(id)?.textContent || document.getElementById?.(id)?.textContent || '').join(' ');
      if (normalize(label)) return normalize(label);
    }
    if (el.hasAttribute('aria-label')) return normalize(el.getAttribute('aria-label'));
    if (el.labels?.length) return normalize(Array.from(el.labels).map(label => {
      const copy = label.cloneNode(true);
      for (const control of copy.querySelectorAll('input,select,textarea,button')) control.remove();
      return copy.textContent;
    }).join(' '));
    if (el.tagName === 'IMG') return normalize(el.alt);
    if (el.tagName === 'INPUT' && ['button', 'submit', 'reset'].includes(el.type)) return normalize(el.value);
    if (el.tagName === 'SELECT' && !isSensitive(el)) {
      const opt = el.options?.[el.selectedIndex] || el.querySelector('option[selected]');
      if (opt?.textContent?.trim()) return normalize(opt.textContent);
    }
    if (['INPUT', 'TEXTAREA'].includes(el.tagName)) {
      const ph = el.getAttribute('placeholder') || el.getAttribute('title');
      if (ph && normalize(ph)) return normalize(ph);
      if (!isSensitive(el) && el.value && el.value.length < 50 && normalize(el.value)) return normalize(el.value);
      return '';
    }
    const tag = el.tagName.toLowerCase();
    const r = el.getAttribute('role');
    if (['button', 'a', 'summary'].includes(tag) || /^h[1-6]$/.test(tag) || ['button', 'link', 'menuitem', 'tab', 'option', 'heading'].includes(r)) {
      return normalize(el.innerText || el.textContent || el.title || el.getAttribute('placeholder'));
    }
    let direct = '';
    for (const n of el.childNodes) if (n.nodeType === Node.TEXT_NODE) direct += n.textContent;
    const trimmed = normalize(direct);
    if (trimmed.length >= 3) return trimmed.slice(0, 120);
    return normalize(el.title || el.getAttribute('placeholder'));
  }

  const parentVisCache = new WeakMap();
  function parentChainVisible(node) {
    let cur = node;
    const chain = [];
    while (cur && cur.nodeType === 1) {
      if (parentVisCache.has(cur)) {
        const cached = parentVisCache.get(cur);
        for (const c of chain) parentVisCache.set(c, cached);
        return cached;
      }
      chain.push(cur);
      if (cur.hasAttribute('inert')) {
        for (const c of chain) parentVisCache.set(c, false);
        return false;
      }
      const st = styleOf(cur);
      if (st.display === 'none' || st.opacity === '0') {
        for (const c of chain) parentVisCache.set(c, false);
        return false;
      }
      cur = cur.parentElement || cur.getRootNode?.()?.host || null;
    }
    for (const c of chain) parentVisCache.set(c, true);
    return true;
  }

  function visible(el, preStyle, preRect) {
    if (!el || !el.isConnected) return false;
    const style = preStyle || styleOf(el);
    if (style.visibility === 'hidden' || style.visibility === 'collapse' || style.display === 'none' || style.opacity === '0') return false;
    if (el.hasAttribute('inert')) return false;
    if (style.display !== 'contents') {
      const rects = el.getClientRects();
      if (!rects || !rects.length) return false;
      const r = preRect || el.getBoundingClientRect();
      if (r.width <= 0 && r.height <= 0) return false;
    } else {
      const r = preRect || el.getBoundingClientRect();
      if (r.width <= 0 && r.height <= 0) return false;
    }
    const parent = el.parentElement || el.getRootNode?.()?.host || null;
    if (parent && !parentChainVisible(parent)) return false;
    return true;
  }

  function inViewport(el, preRect) {
    const r = preRect || el.getBoundingClientRect();
    return r.width > 0 && r.height > 0 && r.top < window.innerHeight && r.bottom > 0 && r.left < window.innerWidth && r.right > 0;
  }

  const utf8ByteLen = str => {
    try {
      if (typeof TextEncoder === 'function') return new TextEncoder().encode(str).length;
    } catch {}
    try { return unescape(encodeURIComponent(str)).length; } catch { return str.length; }
  };
  const makeActionHint = payload => {
    const out = {
      reason: String(payload.reason || 'action_failed'),
      blockerRef: payload.blockerRef ?? null,
      ...(payload.blockerType ? { blockerType: String(payload.blockerType) } : {}),
      suggestedAction: String(payload.suggestedAction || 'Take a fresh page_snapshot.').slice(0, 140),
      ...(Array.isArray(payload.candidates) && payload.candidates.length ? { candidates: payload.candidates.slice(0, 3) } : {}),
    };
    if (utf8ByteLen(JSON.stringify(out)) <= MAX_HINT_BYTES) return out;
    if (out.candidates) {
      out.candidates = out.candidates.slice(0, 2).map(c => ({
        ref: c.ref, role: c.role || '', name: normalize(c.name || '').slice(0, 20), score: c.score,
      }));
    }
    out.suggestedAction = out.suggestedAction.slice(0, 80);
    if (utf8ByteLen(JSON.stringify(out)) <= MAX_HINT_BYTES) return out;
    delete out.candidates;
    out.suggestedAction = out.suggestedAction.slice(0, 48);
    if (utf8ByteLen(JSON.stringify(out)) <= MAX_HINT_BYTES) return out;
    out.suggestedAction = out.suggestedAction.slice(0, 16);
    return out;
  };
  const actionError = (message, hintPayload) => {
    const err = Error(message);
    if (hintPayload) err.__maxHint = makeActionHint(hintPayload);
    return err;
  };
  const isStableId = id => {
    const s = String(id || '').trim();
    if (!s || s.length > 80) return false;
    if (/^:r[a-z0-9]+:$/i.test(s)) return false;
    if (/^\d+$/.test(s)) return false;
    if (/^[a-f0-9]{16,}$/i.test(s) || /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(s)) return false;
    return true;
  };
  const tokSimilo = v => new Set(normalize(v).toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(Boolean));
  const jaccard = (a, b) => {
    const A = tokSimilo(a), B = tokSimilo(b);
    if (!A.size && !B.size) return 1;
    if (!A.size || !B.size) return 0;
    let inter = 0;
    for (const x of A) if (B.has(x)) inter++;
    return inter / (A.size + B.size - inter);
  };
  const strSim = (a, b) => {
    const s1 = normalize(a).toLowerCase(), s2 = normalize(b).toLowerCase();
    if (!s1 && !s2) return 1;
    if (!s1 || !s2) return 0;
    if (s1 === s2) return 1;
    return Math.max(jaccard(s1, s2), (s1.includes(s2) || s2.includes(s1)) ? 0.75 : 0);
  };
  const eqSim = (a, b) => (!a && !b) ? 0.5 : (a === b ? 1 : 0);
  const rectSim = (a, b) => {
    if (!a || !b) return 0.5;
    const dist = Math.hypot((a.x + a.w / 2) - (b.x + b.w / 2), (a.y + a.h / 2) - (b.y + b.h / 2));
    const dScore = Math.max(0, 1 - dist / 400);
    const sScore = 1 - Math.min(1, (Math.abs(a.w - b.w) + Math.abs(a.h - b.h)) / Math.max(40, a.w + a.h));
    return 0.65 * dScore + 0.35 * sScore;
  };
  const hasPolarConflict = (a, b) => {
    const sa = normalize(a), sb = normalize(b);
    if (!sa || !sb) return false;
    const aPos = POLAR_POS_RE.test(sa), aNeg = POLAR_NEG_RE.test(sa);
    const bPos = POLAR_POS_RE.test(sb), bNeg = POLAR_NEG_RE.test(sb);
    if ((aPos && !aNeg && bNeg && !bPos) || (aNeg && !aPos && bPos && !bNeg)) return true;
    if (NON_IDEMPOTENT_RE.test(sa) && NON_IDEMPOTENT_RE.test(sb)) {
      const na = (sa.match(/\d+(?:[.,]\d+)?/g) || []).join(',');
      const nb = (sb.match(/\d+(?:[.,]\d+)?/g) || []).join(',');
      if (na && nb && na !== nb) return true;
    }
    return false;
  };
  function findInertAncestor(el) {
    let cur = el;
    let guard = 0;
    while (cur && cur.nodeType === 1 && guard++ < 64) {
      if (cur.hasAttribute?.('inert')) return cur;
      cur = cur.parentElement || cur.getRootNode?.()?.host || null;
    }
    return null;
  }
  function findDisabledBlocker(el) {
    if (!el) return null;
    if (el.disabled) return { el, type: 'self-disabled' };
    if (el.getAttribute?.('aria-disabled') === 'true') return { el, type: 'aria-disabled' };
    let prev = el;
    let cur = el.parentElement;
    let guard = 0;
    while (cur && cur.nodeType === 1 && guard++ < 64) {
      const tag = cur.tagName?.toLowerCase();
      if (tag === 'fieldset' && (cur.disabled || cur.hasAttribute?.('disabled'))) {
        const children = cur.children || [];
        let firstLegend = null;
        for (let i = 0; i < children.length; i++) {
          if (children[i]?.tagName?.toLowerCase() === 'legend') { firstLegend = children[i]; break; }
        }
        if (!(firstLegend && prev === firstLegend)) {
          return { el: cur, type: 'fieldset-disabled' };
        }
      }
      prev = cur;
      cur = cur.parentElement;
    }
    return null;
  }
  function getAnchorInfo(el, ownLabel) {
    let cur = el.parentElement || el.getRootNode?.()?.host || null;
    let depth = 0;
    while (cur && cur.nodeType === 1 && depth++ < 8) {
      const tag = cur.tagName?.toLowerCase() || '';
      const r = cur.getAttribute?.('role') || '';
      const rowId = cur.getAttribute?.('data-row-id') || cur.getAttribute?.('data-item-id') || cur.getAttribute?.('data-id') || cur.getAttribute?.('data-testid') || '';
      if (rowId || ANCHOR_TAGS.has(tag) || r === 'row' || r === 'listitem' || r === 'article') {
        const anchorId = rowId || (isStableId(cur.id) ? cur.id : '');
        let anchorText = normalize(cur.getAttribute?.('aria-label') || cur.textContent || '').slice(0, 120);
        if (ownLabel && anchorText) {
          const idx = anchorText.toLowerCase().indexOf(ownLabel.toLowerCase());
          if (idx >= 0) {
            const stripped = normalize(anchorText.slice(0, idx) + ' ' + anchorText.slice(idx + ownLabel.length));
            if (stripped) anchorText = stripped;
          }
        }
        return { anchorId, anchorText: anchorText.slice(0, 80) };
      }
      cur = cur.parentElement || cur.getRootNode?.()?.host || null;
    }
    return { anchorId: '', anchorText: '' };
  }
  function isSensitiveNoLayout(el) {
    const attrType = (el.getAttribute?.('type') || '').toLowerCase();
    if (attrType === 'password' || attrType === 'hidden') return true;
    if (el[Symbol.for('max.sensitiveField')]) return true;
    const propType = String(el.type || '').toLowerCase();
    if (propType === 'password' || propType === 'hidden') return true;
    const ac = (el.getAttribute?.('autocomplete') || '').toLowerCase();
    return ['current-password', 'new-password', 'one-time-code', 'cc-number', 'cc-csc', 'cc-exp', 'cc-exp-month', 'cc-exp-year'].some(k => ac.includes(k));
  }
  function fpName(el, preText = null) {
    const labelled = el.getAttribute?.('aria-labelledby');
    if (labelled) {
      const root = el.getRootNode?.() || document;
      const label = labelled.split(/\s+/).map(id => root.getElementById?.(id)?.textContent || document.getElementById?.(id)?.textContent || '').join(' ');
      if (normalize(label)) return normalize(label);
    }
    if (el.hasAttribute?.('aria-label')) return normalize(el.getAttribute('aria-label'));
    if (el.labels?.length) return normalize(Array.from(el.labels).map(label => {
      const copy = label.cloneNode(true);
      for (const control of copy.querySelectorAll('input,select,textarea,button')) control.remove();
      return copy.textContent;
    }).join(' '));
    if (el.tagName === 'IMG') return normalize(el.alt);
    if (el.tagName === 'INPUT' && ['button', 'submit', 'reset'].includes(el.type)) return normalize(el.value);
    if (el.tagName === 'SELECT' && !isSensitiveNoLayout(el)) {
      const opt = el.options?.[el.selectedIndex] || el.querySelector?.('option[selected]');
      if (opt?.textContent?.trim()) return normalize(opt.textContent);
    }
    if (['INPUT', 'TEXTAREA'].includes(el.tagName)) {
      const ph = el.getAttribute?.('placeholder') || el.getAttribute?.('title');
      if (ph && normalize(ph)) return normalize(ph);
      if (!isSensitiveNoLayout(el) && el.value && el.value.length < 50 && normalize(el.value)) return normalize(el.value);
      return '';
    }
    const tag = el.tagName?.toLowerCase() || '';
    const r = el.getAttribute?.('role');
    if (['button', 'a', 'summary'].includes(tag) || /^h[1-6]$/.test(tag) || ['button', 'link', 'menuitem', 'tab', 'option', 'heading'].includes(r)) {
      const txt = preText !== null ? preText : normalize(el.textContent || '');
      return txt || normalize(el.title || el.getAttribute?.('placeholder'));
    }
    let direct = '';
    for (const n of el.childNodes || []) if (n.nodeType === Node.TEXT_NODE) direct += n.textContent;
    const trimmed = normalize(direct);
    if (trimmed.length >= 3) return trimmed.slice(0, 120);
    return normalize(el.title || el.getAttribute?.('placeholder'));
  }
  function captureFp(el, preRect = null) {
    const tag = el.tagName?.toLowerCase() || '';
    const elRole = role(el) || tag;
    const isPwd = isSensitiveNoLayout(el);
    const text = isPwd ? '' : normalize(el.textContent || '').slice(0, 120);
    const rawName = normalize(fpName(el, isPwd ? null : text)).slice(0, 120);
    const testId = el.getAttribute?.('data-testid') || el.getAttribute?.('data-test') || '';
    const id = isStableId(el.id) ? el.id : '';
    const attrName = el.getAttribute?.('name') || '';
    const placeholder = el.getAttribute?.('placeholder') || '';
    const { anchorId, anchorText } = getAnchorInfo(el, rawName || text);
    const rect = preRect && (preRect.width > 0 || preRect.height > 0)
      ? { x: preRect.x ?? preRect.left ?? 0, y: preRect.y ?? preRect.top ?? 0, w: preRect.width, h: preRect.height }
      : null;
    return { tag, role: elRole, name: rawName, text, testId, id, attrName, placeholder, anchorId, anchorText, rect };
  }
  function anchorScore(t, c) {
    if (!t.anchorId && !c.anchorId && !t.anchorText && !c.anchorText) return 0.5;
    if (t.anchorId && c.anchorId) return t.anchorId === c.anchorId ? 1 : 0;
    if (t.anchorText && c.anchorText) return strSim(t.anchorText, c.anchorText);
    return 0.25;
  }
  function similoScore(t, c, includeRect) {
    let num = 0, den = 0;
    const add = (w, v) => { num += w * v; den += w; };
    add(SIMILO_W.role, eqSim(t.role, c.role));
    add(SIMILO_W.tag, eqSim(t.tag, c.tag));
    add(SIMILO_W.name, strSim(t.name, c.name));
    add(SIMILO_W.text, strSim(t.text, c.text));
    if (t.testId || c.testId) add(SIMILO_W.testId, t.testId && t.testId === c.testId ? 1 : 0);
    if (t.id || c.id) add(SIMILO_W.id, t.id && t.id === c.id ? 1 : 0);
    if (t.attrName || c.attrName) add(SIMILO_W.attrName, t.attrName && t.attrName === c.attrName ? 1 : 0);
    if (t.placeholder || c.placeholder) add(SIMILO_W.placeholder, strSim(t.placeholder, c.placeholder));
    if (t.anchorId || c.anchorId || t.anchorText || c.anchorText) add(SIMILO_W.anchor, anchorScore(t, c));
    if (includeRect && t.rect && c.rect) add(SIMILO_W.rect, rectSim(t.rect, c.rect));
    return den ? num / den : 0;
  }
  function strSimPre(s1, t1, s2Raw) {
    const s2 = normalize(s2Raw).toLowerCase();
    if (!s1 && !s2) return 1;
    if (!s1 || !s2) return 0;
    if (s1 === s2) return 1;
    const t2 = tokSimilo(s2);
    let j = 0;
    if (t1.size && t2.size) {
      let inter = 0;
      for (const x of t1) if (t2.has(x)) inter++;
      j = inter / (t1.size + t2.size - inter);
    }
    return Math.max(j, (s1.includes(s2) || s2.includes(s1)) ? 0.75 : 0);
  }
  function relocalizeCascade(savedFp) {
    const t0Name = savedFp.name || savedFp.text;
    const tNameLow = normalize(savedFp.name).toLowerCase();
    const tTextLow = normalize(savedFp.text).toLowerCase();
    const tNameToks = tokSimilo(tNameLow);
    const tTextToks = tokSimilo(tTextLow);
    const tAnchorLow = normalize(savedFp.anchorText).toLowerCase();
    const tAnchorToks = tokSimilo(tAnchorLow);
    const hasAnchor = !!(savedFp.anchorId || savedFp.anchorText);
    const hasText = !!(tNameLow || tTextLow);
    const isTargetInteractive = INTERACTIVE_ROLES.has(savedFp.role) || ['a', 'button', 'input', 'select', 'textarea', 'summary'].includes(savedFp.tag);
    let pool = isTargetInteractive ? all(SIMILO_INTERACTIVE_SEL) : [];
    if (!pool.length) pool = savedFp.tag ? all(savedFp.tag) : all('*');
    const stage1 = [];
    let scannedCount = 0;
    for (const el of pool) {
      if (isOverlay(el)) continue;
      if (el.hidden || el.getAttribute?.('aria-hidden') === 'true' || findInertAncestor(el)) continue;
      if (findDisabledBlocker(el)) continue;
      scannedCount++;
      const tag = el.tagName?.toLowerCase() || '';
      const elRole = role(el) || tag;
      const testId = el.getAttribute?.('data-testid') || el.getAttribute?.('data-test') || '';
      const id = isStableId(el.id) ? el.id : '';
      const attrName = el.getAttribute?.('name') || '';
      const placeholder = el.getAttribute?.('placeholder') || '';
      const isPwd = isSensitiveNoLayout(el);
      const text = isPwd ? '' : normalize(el.textContent || '').slice(0, 120);
      const rawName = normalize(fpName(el, isPwd ? null : text)).slice(0, 120);

      let num = 0, den = 0;
      const add = (w, v) => { num += w * v; den += w; };
      add(SIMILO_W.role, eqSim(savedFp.role, elRole));
      add(SIMILO_W.tag, eqSim(savedFp.tag, tag));
      const nSim = strSimPre(tNameLow, tNameToks, rawName);
      const xSim = strSimPre(tTextLow, tTextToks, text);
      add(SIMILO_W.name, nSim);
      add(SIMILO_W.text, xSim);
      const testIdHit = !!(savedFp.testId && testId && savedFp.testId === testId);
      if (savedFp.testId || testId) add(SIMILO_W.testId, testIdHit ? 1 : 0);
      if (savedFp.id || id) add(SIMILO_W.id, savedFp.id && savedFp.id === id ? 1 : 0);
      if (savedFp.attrName || attrName) add(SIMILO_W.attrName, savedFp.attrName && savedFp.attrName === attrName ? 1 : 0);
      if (savedFp.placeholder || placeholder) add(SIMILO_W.placeholder, strSim(savedFp.placeholder, placeholder));
      const maxPossibleWithAnchor = den ? (num + (hasAnchor ? SIMILO_W.anchor : 0)) / (den + (hasAnchor ? SIMILO_W.anchor : 0)) : 0;
      if (maxPossibleWithAnchor < 0.40) continue;
      let anchorId = '', anchorText = '';
      if (hasAnchor || testIdHit || (hasText && (nSim >= 0.5 || xSim >= 0.5))) {
        const aInfo = getAnchorInfo(el, rawName || text);
        anchorId = aInfo.anchorId;
        anchorText = aInfo.anchorText;
        if (hasAnchor || anchorId || anchorText) {
          let aScore = 0.25;
          if (savedFp.anchorId && anchorId) aScore = savedFp.anchorId === anchorId ? 1 : 0;
          else if (tAnchorLow && anchorText) aScore = strSimPre(tAnchorLow, tAnchorToks, anchorText);
          add(SIMILO_W.anchor, aScore);
        }
      }
      const cheap = den ? num / den : 0;
      if (cheap >= 0.40) {
        stage1.push({ el, cfp: { tag, role: elRole, name: rawName, text, testId, id, attrName, placeholder, anchorId, anchorText, rect: null }, cheap });
      }
    }
    stage1.sort((x, y) => y.cheap - x.cheap);
    const shortList = stage1.slice(0, SIMILO_TOP_M);
    const stage2 = [];
    let layoutCount = 0;
    for (const item of shortList) {
      layoutCount++;
      const r = item.el.getBoundingClientRect?.();
      if (!visible(item.el, null, r)) continue;
      const fullFp = r && (r.width > 0 || r.height > 0)
        ? { ...item.cfp, rect: { x: r.x ?? r.left ?? 0, y: r.y ?? r.top ?? 0, w: r.width, h: r.height } }
        : item.cfp;
      const score = Number(similoScore(savedFp, fullFp, !!savedFp.rect).toFixed(3));
      stage2.push({ el: item.el, fp: fullFp, score });
    }
    stage2.sort((x, y) => y.score - x.score);
    const top1 = stage2[0] || null;
    const top2 = stage2[1] || null;
    const margin = top1 ? Number((top1.score - (top2 ? top2.score : 0)).toFixed(3)) : 0;
    const top1Name = top1 ? (top1.fp.name || top1.fp.text) : '';
    const polar = !!top1 && hasPolarConflict(t0Name, top1Name);
    const isNonIdem = NON_IDEMPOTENT_RE.test(t0Name) || NON_IDEMPOTENT_RE.test(top1Name);
    let anchorMismatch = false;
    if (top1) {
      if (savedFp.anchorId && top1.fp.anchorId && savedFp.anchorId !== top1.fp.anchorId) anchorMismatch = true;
      else if (savedFp.anchorText && top1.fp.anchorText && strSim(savedFp.anchorText, top1.fp.anchorText) < 0.35) anchorMismatch = true;
      else if (isNonIdem && savedFp.anchorId && !top1.fp.anchorId) anchorMismatch = true;
    }
    const minScore = isNonIdem ? 0.85 : 0.72;
    const minMargin = isNonIdem ? 0.15 : 0.12;
    const safe = !!top1 && top1.score >= minScore && margin >= minMargin && !polar && !anchorMismatch;
    const topK = stage2.slice(0, 3).map(c => ({
      ref: ref(c.el), role: c.fp.role, name: normalize(c.fp.name || c.fp.text).slice(0, 24), score: c.score,
    }));
    return { safe, top1, margin, polar, anchorMismatch, isNonIdem, scannedCount, layoutCount, topK };
  }

  function ref(el, preRect = null) {
    let id = state.ids.get(el);
    if (id && resolveRef(id) !== el) id = null;
    if (!id) {
      id = state.prefix + '-' + state.next++;
      state.ids.set(el, id);
      state.nodes.set(id, typeof WeakRef === 'function' ? new WeakRef(el) : el);
    }
    if (!state.fps.has(id) || preRect) {
      state.fps.set(id, captureFp(el, preRect));
      if (state.fps.size > MAX_FPS) {
        const oldest = state.fps.keys().next().value;
        if (oldest !== undefined) state.fps.delete(oldest);
      }
    }
    return id;
  }

  function describe(el, preStyle, preRect) {
    const style = preStyle || styleOf(el);
    const rect = preRect || el.getBoundingClientRect();
    const sensitive = isSensitive(el, style);
    return {
      ref: ref(el, rect),
      tag: el.tagName.toLowerCase(),
      role: role(el),
      name: name(el).slice(0, 500),
      text: sensitive ? '[redacted]' : normalize(el.innerText || el.textContent).slice(0, 1000),
      visible: visible(el, style, rect),
      inViewport: inViewport(el, rect),
      disabled: !!el.disabled || el.getAttribute('aria-disabled') === 'true',
      value: sensitive ? '[redacted]' : ('value' in el ? el.value : undefined),
      checked: 'checked' in el ? el.checked : undefined,
      href: el.href,
      rect: { x: rect.x, y: rect.y, width: rect.width, height: rect.height },
    };
  }

  const INTERACTIVE_ROLES = new Set(['button', 'file-input', 'link', 'textbox', 'searchbox', 'combobox', 'listbox', 'checkbox', 'radio', 'switch', 'tab', 'menuitem', 'option', 'slider', 'spinbutton']);
  function isInteractive(el) {
    const tag = el.tagName.toLowerCase();
    return ['a', 'button', 'input', 'select', 'textarea', 'details', 'summary'].includes(tag) ||
      el.hasAttribute('onclick') || el.hasAttribute('tabindex') || el.isContentEditable ||
      INTERACTIVE_ROLES.has(role(el));
  }
  function isLandmarkOrHeading(el) {
    const tag = el.tagName.toLowerCase();
    return ['h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'nav', 'main', 'header', 'footer', 'section', 'article', 'aside'].includes(tag) || el.hasAttribute('role');
  }

  function buildTree(opts) {
    const maxDepth = opts.depth ?? 15;
    const maxChars = opts.maxChars ?? 50000;
    const maxEls = opts.limit ?? 5000;
    const filter = opts.filter ?? 'all';
    const includeHidden = !!opts.includeHidden;
    const viewportOnly = !!opts.viewportOnly;
    const skipLandmarks = new Set(Array.isArray(opts.skipLandmarks) ? opts.skipLandmarks.map(s => String(s).toLowerCase()) : []);
    const vpBandTop = -300;
    const vpBandBottom = (window.innerHeight || 900) + 300;
    const lines = [];
    const visitedDocs = new Set([document]);
    let count = 0;
    let offscreenAbove = 0;
    let offscreenBelow = 0;
    let foldedGroups = 0;
    let mdlSavedBytes = 0;

    function directText(el) {
      let s = '';
      for (const n of el.childNodes) if (n.nodeType === Node.TEXT_NODE) s += n.textContent;
      return normalize(s);
    }

    function computedStyleFor(el) {
      return styleOf(el);
    }

    function inViewportBand(rect, offsetY = 0) {
      if (!viewportOnly || !rect) return true;
      if (rect.width === 0 && rect.height === 0) return false;
      const top = rect.top + offsetY;
      const bottom = rect.bottom + offsetY;
      return bottom >= vpBandTop && top <= vpBandBottom;
    }

    function recordOffscreen(el, rect, offsetY, style) {
      if (!viewportOnly || !rect || (rect.width === 0 && rect.height === 0)) return;
      if (!includeHidden && !visible(el, style, rect)) return;
      if (!(isInteractive(el) || isLandmarkOrHeading(el) || name(el) || directText(el).length >= 3)) return;
      if (rect.bottom + offsetY < vpBandTop) offscreenAbove++;
      else if (rect.top + offsetY > vpBandBottom) offscreenBelow++;
    }

    function rowByteEstimate(el) {
      const t = (el.tagName || '').toLowerCase();
      const r = role(el) || t;
      const lbl = name(el) || directText(el) || normalize(el.textContent || '');
      const href = el.getAttribute?.('href') || '';
      const val = (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA') && el.value ? el.value : '';
      // Approximate serialized bytes: role + "label" + [ref] + attrs + newline
      return r.length + Math.min(120, lbl.length) + 12 + (href ? Math.min(80, href.length) + 8 : 0) + (val ? Math.min(80, val.length) + 9 : 0);
    }

    function inspectSubtreeForFold(el) {
      // Single bounded iterative pass: detects iframes/shadowRoots (never fold) and
      // summarizes interactive/stateful structure so unique/anomalous items stay intact.
      const stack = [el];
      let visited = 0;
      let iCount = 0;
      let stateFlags = 0;
      const iTags = [];
      while (stack.length) {
        const cur = stack.pop();
        if (!cur || !cur.tagName) continue;
        if (++visited > 64) return { blocked: true, sig: '' };
        const t = cur.tagName.toLowerCase();
        if (t === 'iframe' || cur.shadowRoot) return { blocked: true, sig: '' };
        if (cur !== el && (isInteractive(cur) || cur.tagName === 'SELECT')) {
          iCount++;
          if (iTags.length < 6) iTags.push(role(cur) || t);
        }
        if (cur.disabled || cur.getAttribute?.('aria-disabled') === 'true') stateFlags |= 1;
        if (cur.checked || cur.getAttribute?.('aria-checked') === 'true') stateFlags |= 2;
        if (cur.selected || cur.getAttribute?.('aria-selected') === 'true') stateFlags |= 4;
        if (cur.getAttribute?.('aria-expanded') === 'true') stateFlags |= 8;
        const chs = cur.children;
        if (chs) {
          for (let i = chs.length - 1; i >= 0; i--) stack.push(chs[i]);
        }
      }
      return { blocked: false, sig: `${iCount}|${stateFlags}|${iTags.join(',')}` };
    }

    function shouldInclude(el, isRootSubtree, style, rect, offsetY) {
      if (isRootSubtree) return true;
      if (!includeHidden && !visible(el, style, rect)) return false;
      if (viewportOnly && !inViewportBand(rect, offsetY)) {
        if (el.childElementCount === 0) recordOffscreen(el, rect, offsetY, style);
        return false;
      }
      if (filter === 'interactive') return isInteractive(el);
      if (isInteractive(el) || isLandmarkOrHeading(el)) return true;
      if (name(el) || directText(el).length >= 3) return true;
      const r = role(el);
      return !!r && r !== 'img';
    }

    function walk(el, depth, isSubtreeRoot, offsetY = 0) {
      if (count >= maxEls || depth > maxDepth || !el || !el.tagName) return;
      const tag = el.tagName.toLowerCase();
      if (SKIP_TAGS.has(tag) || isOverlay(el)) return;
      let style = null;
      if (!isSubtreeRoot && !includeHidden) {
        if (el.getAttribute('aria-hidden') === 'true' || el.hasAttribute('inert')) return;
        style = computedStyleFor(el);
        if (style.display === 'none' || style.opacity === '0') return;
      }
      const elRole = role(el);
      if (!isSubtreeRoot && skipLandmarks.size && (skipLandmarks.has(tag) || (elRole && skipLandmarks.has(elRole.toLowerCase())))) {
        lines.push(' '.repeat(depth) + `[skipped ${elRole || tag}]`);
        return;
      }
      const rect = viewportOnly ? el.getBoundingClientRect() : null;
      if (viewportOnly && !isSubtreeRoot && tag !== 'iframe' && el.childElementCount === 0 && !el.shadowRoot && !inViewportBand(rect, offsetY)) {
        recordOffscreen(el, rect, offsetY, style);
        return;
      }
      const include = shouldInclude(el, isSubtreeRoot, style, rect, offsetY);
      if (include) {
        count++;
        const r = role(el) || tag;
        const label = (name(el) || directText(el)).slice(0, 120).replace(/"/g, '\\"');
        const id = ref(el);
        let line = ' '.repeat(depth) + r;
        if (label) line += ` "${label}"`;
        line += ` [${id}]`;
        const href = el.getAttribute('href');
        if (href) line += ` href="${href.slice(0, 160)}"`;
        const type = el.getAttribute('type');
        if (type) line += ` type="${type}"`;
        const ph = el.getAttribute('placeholder');
        if (ph && ph !== label) line += ` placeholder="${normalize(ph).slice(0, 80).replace(/"/g, '\\"')}"`;
        if (el.disabled || el.getAttribute('aria-disabled') === 'true') line += ' (disabled)';
        if ('checked' in el && ['checkbox', 'radio'].includes(el.type)) line += el.indeterminate ? ' (mixed)' : (el.checked ? ' (checked)' : '');
        if ((el.tagName === 'INPUT' || el.tagName === 'TEXTAREA') && !['checkbox', 'radio', 'button', 'submit', 'reset'].includes(el.type)) {
          if (isSensitive(el, style) && el.value) line += ' value="[redacted]"';
          else if (el.value && normalize(el.value) !== label) line += ` value="${normalize(el.value).slice(0, 80).replace(/"/g, '\\"')}"`;
        }
        lines.push(line);
        if (el.tagName === 'SELECT' && !isSensitive(el, style)) {
          for (const opt of Array.from(el.options || []).slice(0, 100)) {
            const oText = normalize(opt.textContent).slice(0, 80).replace(/"/g, '\\"');
            let oLine = ' '.repeat(depth + 1) + 'option';
            if (oText) oLine += ` "${oText}"`;
            if (opt.selected) oLine += ' (selected)';
            if (opt.value && opt.value !== oText) oLine += ` value="${opt.value.replace(/"/g, '\\"')}"`;
            lines.push(oLine);
          }
        }
      }
      if (tag !== 'svg' && (el.tagName !== 'SELECT' || isSensitive(el, style)) && depth < maxDepth) {
        const nextDepth = include ? depth + 1 : depth;
        if (el.shadowRoot) {
          for (const child of el.shadowRoot.children) walk(child, nextDepth, false, offsetY);
        }
        if (tag === 'iframe') {
          let frameDoc = null;
          try { frameDoc = el.contentDocument; } catch { frameDoc = null; }
          if (frameDoc && frameDoc.body && !visitedDocs.has(frameDoc)) {
            visitedDocs.add(frameDoc);
            const fOffset = offsetY + (rect ? rect.top : 0);
            walk(frameDoc.body, nextDepth, false, fOffset);
          }
        }
        const kids = Array.from(el.children || []);
        let compacted = false;
        if (opts.compactLists !== false && kids.length >= 10) {
          const sigs = new Map();
          let topSig = null, topCount = 0;
          for (const ch of kids) {
            const sig = (ch.tagName || '').toLowerCase() + '|' + (role(ch) || '');
            const c = (sigs.get(sig) || 0) + 1;
            sigs.set(sig, c);
            if (c > topCount) { topCount = c; topSig = sig; }
          }
          if (topCount >= 10 && topCount >= Math.floor(kids.length * 0.8)) {
            const childTag = topSig.split('|')[0];
            const skipped = kids.length - 5;
            if (skipped > 0) {
              // Strict lossless MDL break-even gate:
              // 1) Refuse folding if any omitted item differs in tag|role, contains iframe/shadowRoot,
              //    or differs in interactive/stateful structure from the kept head/tail template.
              // 2) Sum actual byte estimate only over visible, in-band omitted rows (never fold empty/hidden slices).
              const sampleNodes = [...kids.slice(0, 3), ...kids.slice(-2)];
              const middleNodes = kids.slice(3, -2);
              let canFold = true;
              let templateSig = null;
              for (const sn of sampleNodes) {
                const snSig = (sn.tagName || '').toLowerCase() + '|' + (role(sn) || '');
                if (snSig !== topSig) continue;
                const info = inspectSubtreeForFold(sn);
                if (info.blocked) { canFold = false; break; }
                if (templateSig === null) templateSig = info.sig;
                else if (info.sig !== templateSig) { canFold = false; break; }
              }
              let rawSliceCost = 0;
              let visibleMiddle = 0;
              if (canFold && templateSig !== null) {
                for (const mn of middleNodes) {
                  const mnSig = (mn.tagName || '').toLowerCase() + '|' + (role(mn) || '');
                  if (mnSig !== topSig) { canFold = false; break; }
                  const info = inspectSubtreeForFold(mn);
                  if (info.blocked || info.sig !== templateSig) { canFold = false; break; }
                  const mStyle = includeHidden ? null : computedStyleFor(mn);
                  const mRect = viewportOnly ? mn.getBoundingClientRect() : null;
                  if (!includeHidden && !visible(mn, mStyle, mRect)) continue;
                  if (viewportOnly && !inViewportBand(mRect, offsetY)) continue;
                  if (!shouldInclude(mn, false, mStyle, mRect, offsetY) && mn.childElementCount === 0 && !mn.shadowRoot) continue;
                  visibleMiddle++;
                  rawSliceCost += rowByteEstimate(mn) + nextDepth + 1;
                }
              }
              const summaryLine = ' '.repeat(nextDepth) + `... [${skipped} similar ${childTag} items omitted — pass compactLists=false or selector/ref to expand]`;
              const schemaCost = summaryLine.length + 1; // K(schema) with K(delta)=0 for omission summary
              if (canFold && visibleMiddle > 0 && rawSliceCost > schemaCost) {
                compacted = true;
                foldedGroups++;
                mdlSavedBytes += Math.round(rawSliceCost - schemaCost);
                for (const ch of kids.slice(0, 3)) walk(ch, nextDepth, false, offsetY);
                lines.push(summaryLine);
                for (const ch of kids.slice(-2)) walk(ch, nextDepth, false, offsetY);
              }
            }
          }
        }
        if (!compacted) {
          for (const child of kids) walk(child, nextDepth, false, offsetY);
        }
      }
    }

    let rootEl = document.body;
    if (opts.ref) {
      rootEl = resolveRef(opts.ref);
      if (!rootEl) throw Error('Stale element reference; take a fresh page_snapshot');
    } else if (opts.selector) {
      rootEl = all(opts.selector)[0];
      if (!rootEl) throw Error('Selector not found for page_snapshot');
    }
    if (rootEl) walk(rootEl, 0, !!opts.ref || !!opts.selector, 0);
    if (viewportOnly && (offscreenAbove > 0 || offscreenBelow > 0)) {
      lines.push(`[offscreen: ${offscreenAbove} above, ${offscreenBelow} below — scroll or pass viewportOnly=false]`);
    }
    let tree = lines.join('\n');
    if (count >= maxEls) {
      tree += `\n[truncated at ${maxEls} elements — pass ref or smaller depth to focus]`;
    }
    if (tree.length > maxChars) {
      const fullLen = tree.length;
      let cut = tree.lastIndexOf('\n', maxChars);
      if (cut <= 0) cut = maxChars;
      tree = tree.slice(0, cut) + `\n[output truncated at ${cut} of ${fullLen} characters — pass larger maxChars, smaller depth, or ref to focus]`;
    }
    const out = {
      title: document.title,
      url: location.href,
      readyState: document.readyState,
      viewport: { width: window.innerWidth, height: window.innerHeight },
      total: count,
      tree,
    };
    if (opts.mdlStats) {
      out.mdl = { foldedGroups, savedBytes: mdlSavedBytes, offscreenAbove, offscreenBelow };
    }
    return out;
  }

  function findRanked(query, limit = 20, includeHidden = true, opts = {}) {
    const STOP_WORDS = new Set('the a an of for to in on at with and or this that these is are be it its please me my your our i you we find locate get show click press tap hit select choose open go enter type fill use called named labeled labelled titled says which where element thing page one can want need from by near about into under above below inside within next to there here или и в на по для с к от из как что это где найти покажи открой выбери нажми элемент страница'.split(' '));
    const ROLE_SYNONYMS = new Map();
    for (const [k, v] of [
      ['button btn кнопка кнопку кнопки', 'button file-input'],
      ['link hyperlink ссылка ссылку ссылки', 'link'],
      ['field input box textbox textfield textarea поле ввода инпут строка', 'textbox searchbox combobox'],
      ['search поиск', 'searchbox textbox'],
      ['checkbox tickbox чекбокс галочка флажок', 'checkbox'],
      ['radio радио переключатель', 'radio'],
      ['dropdown select selector picker combobox список выпадающий селект', 'combobox listbox'],
      ['tab вкладка', 'tab'],
      ['heading headline title заголовок', 'heading'],
      ['image img picture photo icon logo thumbnail картинка изображение фото иконка', 'img'],
      ['toggle switch тумблер', 'switch checkbox'],
      ['slider слайдер ползунок', 'slider'],
      ['option опция вариант', 'option'],
      ['menuitem пункт', 'menuitem'],
      ['upload file attach загрузить файл прикрепить', 'file-input'],
    ]) {
      const roles = v.split(' ');
      for (const word of k.split(' ')) ROLE_SYNONYMS.set(word, roles);
    }
    const stripDiacritics = s => String(s ?? '').normalize('NFKD').replace(/\p{M}+/gu, '');
    const splitCamel = s => s.replace(/([a-z0-9])([A-Z])/g, '$1 $2');
    const RU_SUFFIX_RE = /(ами|ями|ого|его|ому|ему|ыми|ими|ость|ение|ание|иях|ах|ях|ов|ев|ей|ом|ем|ам|ям|ой|ую|юю|ий|ый|ое|ее|ая|яя|ые|ие|ть|ся|а|я|у|ю|о|е|и|ы)$/;
    const stem = w => {
      if (w.length <= 3) return w;
      if (/[а-яё]/i.test(w)) {
        if (w.length < 5) return w;
        const cut = w.replace(RU_SUFFIX_RE, '');
        return cut.length >= 3 ? cut : w;
      }
      return w.replace(/ies$/, 'y').replace(/(ing|ed|es|s)$/, '') || w;
    };
    const tokenize = s => s ? (splitCamel(stripDiacritics(s)).toLowerCase().match(/[\p{L}\p{N}]+/gu) || []) : [];
    const buildTokenSet = values => {
      const set = new Set();
      for (const v of values) {
        if (!v) continue;
        const clean = stripDiacritics(v);
        const camel = splitCamel(clean);
        for (const w of camel.toLowerCase().match(/[\p{L}\p{N}]+/gu) || []) set.add(stem(w));
        if (camel !== clean) for (const w of clean.toLowerCase().match(/[\p{L}\p{N}]+/gu) || []) set.add(stem(w));
      }
      return set;
    };
    const fuzzyMatch = (aStr, bStr) => {
      if ((aStr.length >= 4 && bStr.startsWith(aStr)) || (bStr.length >= 4 && aStr.startsWith(bStr))) return true;
      if (aStr.length >= 5 && Math.abs(aStr.length - bStr.length) <= 1) {
        let i = 0, j = 0, edits = 0;
        while (i < aStr.length && j < bStr.length) {
          if (aStr[i] !== bStr[j]) {
            if (++edits > 1) return false;
            if (aStr.length > bStr.length) i++;
            else if (bStr.length > aStr.length) j++;
            else { i++; j++; }
          } else { i++; j++; }
        }
        return edits + (aStr.length - i) + (bStr.length - j) <= 1;
      }
      return false;
    };

    const CONTAINER_TAGS = new Set(['tr', 'li', 'article', 'dialog', 'fieldset', 'form', 'aside', 'section']);
    const CONTAINER_ROLES = new Set(['row', 'listitem', 'article', 'dialog', 'alertdialog']);
    const containerTextCache = new WeakMap();
    function hasRepeatingSibling(el) {
      const p = el.parentElement;
      if (!p || !el.className || typeof el.className !== 'string') return false;
      const children = p.children;
      for (let i = 0; i < children.length && i < 30; i++) {
        if (children[i] !== el && children[i].tagName === el.tagName && children[i].className === el.className) return true;
      }
      return false;
    }
    function containerText(el) {
      let cur = el, best = null;
      for (let i = 0; i < 6; i++) {
        const p = cur.parentElement;
        if (!p || p === document.body) break;
        const tag = p.tagName.toLowerCase();
        const r = p.getAttribute('role');
        if (CONTAINER_TAGS.has(tag) || CONTAINER_ROLES.has(r) || (hasRepeatingSibling(p) && normalize(p.innerText || p.textContent).length >= 3)) {
          best = p;
          break;
        }
        best = p;
        cur = p;
      }
      if (!best) return '';
      if (containerTextCache.has(best)) return containerTextCache.get(best);
      const txt = normalize(best.innerText || best.textContent).slice(0, 200);
      containerTextCache.set(best, txt);
      return txt;
    }

    const qTokens = tokenize(query);
    const wantedRoles = new Set();
    const contentTokens = [];
    for (const tok of qTokens) {
      const syn = ROLE_SYNONYMS.get(tok) || ROLE_SYNONYMS.get(stem(tok));
      if (syn) syn.forEach(r => wantedRoles.add(r));
      else if (!STOP_WORDS.has(tok)) contentTokens.push(tok);
    }
    const roleOnly = !contentTokens.length && wantedRoles.size > 0;
    if (!contentTokens.length) contentTokens.push(...qTokens.slice(0, 16));
    const stems = [...new Set(contentTokens.map(stem))].slice(0, 16);
    const phrase = contentTokens.join(' ');

    const candidates = [];
    const elements = all(opts.selector || '*');
    for (let idx = 0; idx < elements.length; idx++) {
      const el = elements[idx];
      if (isOverlay(el)) continue;
      const tag = el.tagName.toLowerCase();
      if (SKIP_TAGS.has(tag)) continue;
      const style = styleOf(el);
      const rect = el.getBoundingClientRect();
      const vis = visible(el, style, rect);
      if (!includeHidden && !vis) continue;
      const isFile = tag === 'input' && (el.getAttribute('type') || '').toLowerCase() === 'file';
      const elRole = isFile ? 'file-input' : (role(el) || tag);
      if (opts.role && role(el) !== opts.role && elRole !== opts.role) continue;
      const hasRoleMatch = wantedRoles.has(elRole);
      if (roleOnly && !hasRoleMatch) continue;

      const elName = name(el);
      const sensitive = isSensitive(el, style);
      const ids = ['id', 'name', 'data-testid', 'data-test-id', 'data-test', 'data-qa', 'data-cy'].map(k => el.getAttribute(k)).filter(Boolean).join(' ');
      const cText = (isInteractive(el) || elRole === 'img') ? containerText(el) : '';
      const optsText = (tag === 'select' && !sensitive) ? Array.from(el.options || []).slice(0, 30).map(o => normalize(o.textContent)) : [];

      const buckets = [
        [buildTokenSet([elName, el.getAttribute('aria-label'), el.getAttribute('placeholder'), el.getAttribute('title'), el.getAttribute('alt'), isFile ? 'file files upload attach' : '', ...optsText]), 1.0],
        [buildTokenSet([ids, el.getAttribute('href')]), 0.5],
        [buildTokenSet([cText, el.getAttribute('aria-describedby')]), 0.3],
      ];

      let scoreSum = 0;
      for (const st of stems) {
        let best = 0;
        for (const [tSet, weight] of buckets) {
          if (tSet.has(st)) best = Math.max(best, weight);
          else if (best < weight) {
            for (const candidateTok of tSet) {
              if (fuzzyMatch(st, candidateTok)) { best = Math.max(best, 0.7 * weight); break; }
            }
          }
        }
        scoreSum += best;
      }
      let score = stems.length ? scoreSum / stems.length : 0;
      if (!score && !roleOnly) continue;
      if (hasRoleMatch) score += 0.3;
      const cleanName = stripDiacritics(elName);
      if (phrase && (splitCamel(cleanName).toLowerCase().includes(phrase) || cleanName.toLowerCase().includes(phrase))) score += 0.3;
      if (!vis) score *= 0.8;
      // Slightly prefer interactive / deepest matching controls over outer wrappers
      if (isInteractive(el)) score += 0.05;
      candidates.push({ el, idx, score, elRole, elName, vis, inVp: inViewport(el, rect), container: cText, style, rect });
    }

    candidates.sort((x, y) => y.score - x.score || x.idx - y.idx);
    const top = candidates.slice(0, limit);
    const described = top.map(c => ({ ...describe(c.el, c.style, c.rect), score: Number(c.score.toFixed(3)), container: c.container || undefined, _c: c }));
    const lines = described.map(item => {
      const c = item._c;
      const flags = [];
      if (!c.vis) flags.push('hidden');
      else if (!c.inVp) flags.push('off-screen');
      if (item.disabled) flags.push('disabled');
      let line = `${item.ref} ${c.elRole}`;
      if (c.elName) line += ` "${c.elName.slice(0, 60)}"`;
      if (c.container && c.container !== c.elName) line += ` in "${c.container.slice(0, 50)}"`;
      if (flags.length) line += ` (${flags.join(', ')})`;
      return line;
    });
    return {
      query,
      total: candidates.length,
      showing: top.length,
      summary: top.length ? `${candidates.length} match(es); showing top ${top.length}:\n${lines.join('\n')}` : 'No matching elements found.',
      matches: described.map(({ _c, ...rest }) => rest),
    };
  }

  function matches(options) {
    state.lastHealed = null;
    if (options.ref) {
      const node = resolveRef(options.ref);
      if (!node) {
        if (['detached', 'hidden'].includes(options.state)) return [];
        const savedFp = state.fps.get(options.ref);
        if (savedFp && options.selfHeal !== false) {
          const rel = relocalizeCascade(savedFp);
          if (rel.safe && rel.top1?.el) {
            const newRef = ref(rel.top1.el, rel.top1.el.getBoundingClientRect?.());
            const healed = {
              healedFrom: options.ref,
              healedTo: newRef,
              score: rel.top1.score,
              margin: rel.margin,
              scanned: rel.scannedCount,
              layoutChecked: rel.layoutCount,
            };
            state.lastHealed = healed;
            state.healLog.push({ ts: Date.now(), op: operation, ...healed });
            if (state.healLog.length > 20) state.healLog.shift();
            return [rel.top1.el];
          }
          const reason = rel.polar ? 'polar_conflict' : rel.anchorMismatch ? 'anchor_mismatch' : 'ambiguous_stale_ref';
          const sug = rel.polar
            ? 'Polarity mismatch; re-snapshot and verify target.'
            : rel.anchorMismatch
              ? 'Row/card anchor changed; re-snapshot before acting.'
              : 'Re-snapshot and pick explicit ref.';
          throw actionError('Stale element reference; take a fresh page_snapshot', {
            reason,
            blockerRef: null,
            suggestedAction: sug,
            candidates: rel.topK,
          });
        }
        throw actionError('Stale element reference; take a fresh page_snapshot', {
          reason: 'stale_ref',
          blockerRef: null,
          suggestedAction: 'Take a fresh page_snapshot.',
        });
      }
      return [node];
    }
    if (!options.selector && options.text === undefined && !options.role && options.name === undefined) throw Error('Specify selector, ref, text, or role/name');
    let elements = all(options.selector || '*').filter(el => !isOverlay(el));
    if (options.role) elements = elements.filter(el => role(el) === options.role);
    const equal = (left, right) => options.exact === false ? normalize(left).includes(normalize(right)) : normalize(left) === normalize(right);
    if (options.name !== undefined) elements = elements.filter(el => equal(name(el), options.name));
    if (options.text !== undefined) {
      const needle = normalize(options.text);
      elements = elements.filter(el => {
        const tc = normalize(el.textContent);
        if (needle && !tc) return false;
        const txt = el.children.length === 0 ? tc : normalize(el.innerText || tc);
        return options.exact === false ? txt.includes(needle) : txt === needle;
      });
      const elSet = new Set(elements);
      const toRemove = new Set();
      for (const el of elements) {
        let p = el.parentElement || el.getRootNode?.()?.host || null;
        while (p) {
          if (elSet.has(p)) toRemove.add(p);
          p = p.parentElement || p.getRootNode?.()?.host || null;
        }
      }
      if (toRemove.size) elements = elements.filter(el => !toRemove.has(el));
    }
    if (options.visible === true) elements = elements.filter(el => visible(el));
    return elements;
  }

  function one(options = a) {
    let elements = matches(options);
    if (!elements.length && options.selector && callRootsCache && callRootsCache.length === 1) {
      // Retry once with refreshed shadow root scan in case attachShadow occurred without childList mutation.
      state.shadowRootsCache = null;
      callRootsCache = null;
      elements = matches(options);
    }
    if (!elements.length) throw Error('Element not found');
    if (options.nth !== undefined) {
      if (!Number.isInteger(options.nth) || !elements[options.nth]) throw Error('nth is out of range');
      return elements[options.nth];
    }
    if (elements.length > 1) throw Error('Ambiguous target: ' + elements.length + ' matches; use nth or a more specific target');
    return elements[0];
  }

  function deepElementFromPoint(cx, cy, startRoot, ownerDoc) {
    const doc = ownerDoc || (startRoot?.nodeType === 9 ? startRoot : startRoot?.ownerDocument) || document;
    let cur = typeof doc.elementFromPoint === 'function'
      ? doc.elementFromPoint(cx, cy)
      : (doc !== document && typeof document.elementFromPoint === 'function' ? document.elementFromPoint(cx, cy) : null);
    if (!cur && startRoot && startRoot !== doc && typeof startRoot.elementFromPoint === 'function') {
      cur = startRoot.elementFromPoint(cx, cy);
    }
    const visited = new Set();
    let depth = 0;
    while (cur && cur.shadowRoot && typeof cur.shadowRoot.elementFromPoint === 'function' && depth++ < 16) {
      if (visited.has(cur)) break;
      visited.add(cur);
      const inner = cur.shadowRoot.elementFromPoint(cx, cy);
      if (!inner || inner === cur) break;
      cur = inner;
    }
    return cur;
  }

  function isComposedAncestor(anc, node) {
    if (!anc || !node) return false;
    if (anc === node || anc.contains?.(node)) return true;
    let cur = node.parentElement || node.getRootNode?.()?.host || null;
    let depth = 0;
    while (cur && cur.nodeType === 1 && depth++ < 32) {
      if (cur === anc) return true;
      cur = cur.parentElement || cur.getRootNode?.()?.host || null;
    }
    return false;
  }

  function classifyBlocker(blocker) {
    if (!blocker) return 'overlay';
    const tag = blocker.tagName?.toLowerCase() || '';
    const r = blocker.getAttribute?.('role') || '';
    if (tag === 'dialog' || r === 'dialog' || r === 'alertdialog' || blocker.getAttribute?.('aria-modal') === 'true') {
      return 'modal';
    }
    const st = styleOf(blocker);
    const br = blocker.getBoundingClientRect?.() || { height: 0 };
    const win = (blocker.ownerDocument || document).defaultView || window;
    if ((st.position === 'sticky' || st.position === 'fixed') && (br.height <= win.innerHeight * 0.45 || tag === 'header' || r === 'banner' || tag === 'footer')) {
      return 'sticky-header';
    }
    return 'overlay';
  }

  function findScrollContainer(el) {
    let cur = el.parentElement || el.getRootNode?.()?.host || null;
    let guard = 0;
    while (cur && cur.nodeType === 1 && guard++ < 48) {
      const doc = cur.ownerDocument || document;
      if (cur === doc.body || cur === doc.documentElement) break;
      const st = styleOf(cur);
      if (['auto', 'scroll', 'overlay'].includes(st.overflowY) && (cur.scrollHeight || 0) > (cur.clientHeight || 0) + 1) {
        return cur;
      }
      cur = cur.parentElement || cur.getRootNode?.()?.host || null;
    }
    return null;
  }

  function tryCompensateSticky(el, blockerRect, elRect) {
    let delta = 0;
    if (blockerRect.top <= elRect.top + 4 && blockerRect.bottom > elRect.top) {
      delta = -(Math.max(0, blockerRect.bottom - elRect.top) + 12);
    } else if (blockerRect.bottom >= elRect.bottom - 4 && blockerRect.top < elRect.bottom) {
      delta = Math.max(0, elRect.bottom - blockerRect.top) + 12;
    }
    if (!delta) return false;
    const scroller = findScrollContainer(el);
    if (scroller) {
      const prev = scroller.scrollTop || 0;
      const max = Math.max(0, (scroller.scrollHeight || 0) - (scroller.clientHeight || 0));
      const next = Math.max(0, Math.min(max, prev + delta));
      if (next === prev) return false;
      scroller.scrollTop = next;
      return true;
    }
    const doc = el.ownerDocument || document;
    const win = doc.defaultView || window;
    const prev = win.scrollY || 0;
    const docH = doc.documentElement?.scrollHeight || doc.body?.scrollHeight || 0;
    const max = Math.max(0, docH - (win.innerHeight || 0));
    const next = Math.max(0, Math.min(max, prev + delta));
    if (next === prev) return false;
    if (typeof win.scrollBy === 'function') win.scrollBy({ top: next - prev, left: 0, behavior: 'instant' });
    if ((win.scrollY || 0) === prev && typeof win.scrollTo === 'function') win.scrollTo(win.scrollX || 0, next);
    return (win.scrollY || 0) !== prev;
  }

  function checkOcclusion(el, preStyle, compensated = false) {
    const style = preStyle || styleOf(el);
    if (style.pointerEvents === 'none') {
      throw actionError('Element has pointer-events: none', {
        reason: 'pointer_events_none',
        blockerRef: ref(el),
        suggestedAction: 'Wait for transition end or click wrapper.',
      });
    }
    const doc = el.ownerDocument || document;
    const win = doc.defaultView || window;
    const winW = win.innerWidth || window.innerWidth;
    const winH = win.innerHeight || window.innerHeight;
    const r = el.getBoundingClientRect();
    if (!r.width || !r.height) return null;
    const vx0 = Math.max(0, r.left), vy0 = Math.max(0, r.top);
    const vx1 = Math.min(winW, r.right), vy1 = Math.min(winH, r.bottom);
    if (vx1 <= vx0 || vy1 <= vy0) {
      throw actionError('Element is outside the viewport', {
        reason: 'offscreen',
        blockerRef: null,
        suggestedAction: 'Scroll element into view before acting.',
      });
    }
    const vw = vx1 - vx0, vh = vy1 - vy0;
    const points = [
      { x: vx0 + vw / 2, y: vy0 + vh / 2 },
      { x: vx0 + vw * 0.25, y: vy0 + vh * 0.25 },
      { x: vx0 + vw * 0.75, y: vy0 + vh * 0.25 },
      { x: vx0 + vw * 0.25, y: vy0 + vh * 0.75 },
      { x: vx0 + vw * 0.75, y: vy0 + vh * 0.75 },
    ];
    const root = el.getRootNode?.();
    const elIsOv = isOverlay(el);
    let firstBlocker = null;
    for (const pt of points) {
      const cx = Math.min(winW - 1, Math.max(0, pt.x));
      const cy = Math.min(winH - 1, Math.max(0, pt.y));
      const hit = deepElementFromPoint(cx, cy, root, doc);
      if (!hit || hit === el || el.contains?.(hit) || hit.contains?.(el) || (!elIsOv && isOverlay(hit))) return { x: cx, y: cy };
      if (!hit.shadowRoot && isComposedAncestor(hit, el)) return { x: cx, y: cy };
      if (!firstBlocker) firstBlocker = hit;
    }
    const blockerType = classifyBlocker(firstBlocker);
    if (!compensated && blockerType === 'sticky-header') {
      const br = firstBlocker.getBoundingClientRect?.();
      if (br && tryCompensateSticky(el, br, r)) {
        return checkOcclusion(el, style, true);
      }
    }
    const bRef = ref(firstBlocker);
    const tag = firstBlocker.tagName.toLowerCase();
    const id = firstBlocker.id ? '#' + firstBlocker.id : '';
    const cls = typeof firstBlocker.className === 'string' && firstBlocker.className.trim() ? '.' + firstBlocker.className.trim().split(/\s+/).slice(0, 2).join('.') : '';
    const txt = normalize(firstBlocker.textContent || firstBlocker.getAttribute?.('aria-label') || '').slice(0, 40);
    const sug = blockerType === 'modal'
      ? `Close modal ${bRef}.`
      : blockerType === 'sticky-header'
        ? 'Scroll further or resize viewport.'
        : `Dismiss overlay ${bRef}.`;
    throw actionError(`Element is obscured by ${tag}${id}${cls}${txt ? ` "${txt}"` : ''}`, {
      reason: 'obscured',
      blockerRef: bRef,
      blockerType,
      suggestedAction: sug,
    });
  }

  function actionable(el, checkObstruction = true) {
    const style = styleOf(el);
    const win = (el.ownerDocument || document).defaultView || window;
    const winW = win.innerWidth || window.innerWidth;
    const winH = win.innerHeight || window.innerHeight;
    const r0 = el.getBoundingClientRect();
    const inertEl = findInertAncestor(el);
    if (inertEl) {
      throw actionError('Element is inert', {
        reason: 'inert',
        blockerRef: ref(inertEl),
        blockerType: 'inert-subtree',
        suggestedAction: 'Dismiss modal/drawer controlling inert subtree.',
      });
    }
    if (!visible(el, style, r0)) {
      throw actionError('Element is hidden', {
        reason: 'hidden',
        blockerRef: null,
        suggestedAction: 'Wait for visibility or open parent container.',
      });
    }
    const dis = findDisabledBlocker(el);
    if (dis) {
      const isFs = dis.type === 'fieldset-disabled';
      throw actionError('Element is disabled', {
        reason: 'disabled',
        blockerRef: isFs ? ref(dis.el) : null,
        blockerType: dis.type,
        suggestedAction: isFs ? 'Enable parent fieldset.' : 'Satisfy prerequisites first.',
      });
    }
    if (r0.bottom <= 0 || r0.top >= winH || r0.right <= 0 || r0.left >= winW) {
      el.scrollIntoView({ block: 'center', inline: 'nearest' });
    } else {
      el.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    }
    const r = el.getBoundingClientRect();
    if (r.right <= 0 || r.left >= winW || r.bottom <= 0 || r.top >= winH) {
      throw actionError('Element is outside the viewport', {
        reason: 'offscreen',
        blockerRef: null,
        suggestedAction: 'Scroll element into view before acting.',
      });
    }
    if (checkObstruction) return checkOcclusion(el, style);
    return {
      x: Math.min(winW - 1, Math.max(0, (Math.max(0, r.left) + Math.min(winW, r.right)) / 2)),
      y: Math.min(winH - 1, Math.max(0, (Math.max(0, r.top) + Math.min(winH, r.bottom)) / 2)),
    };
  }

  const deadline = () => Date.now() + Math.min(30000, Math.max(0, a.timeoutMs ?? 10000));
  const tick = (ms = 100) => new Promise(resolve => setTimeout(resolve, ms));

  function waitForCondition(checkFn, timeoutMs, intervalMs = 120) {
    const immediate = checkFn();
    if (immediate !== undefined) return Promise.resolve(immediate);
    if (timeoutMs <= 0) return Promise.resolve(undefined);
    return new Promise(resolve => {
      let settled = false;
      let obs = null;
      let iv = null;
      let timer = null;
      const done = val => {
        if (settled) return;
        settled = true;
        obs?.disconnect();
        if (iv !== null) clearInterval(iv);
        if (timer !== null) clearTimeout(timer);
        resolve(val);
      };
      const poll = () => {
        try {
          const v = checkFn();
          if (v !== undefined) done(v);
        } catch (err) {
          done({ __thrown: err });
        }
      };
      if (typeof MutationObserver !== 'undefined' && document.documentElement) {
        try {
          obs = new MutationObserver(poll);
          obs.observe(document.documentElement, { childList: true, subtree: true, attributes: true, characterData: true });
        } catch {}
      }
      iv = setInterval(poll, intervalMs);
      timer = setTimeout(() => { poll(); done(undefined); }, timeoutMs);
    }).then(res => {
      if (res && res.__thrown) throw res.__thrown;
      return res;
    });
  }

  function collectShadowText(root) {
    const parts = [];
    const walk = node => {
      if (!node || isOverlay(node)) return;
      if (node.nodeType === Node.TEXT_NODE) {
        const t = node.textContent;
        if (t && t.trim()) parts.push(t);
        return;
      }
      if (node.nodeType !== 1) return;
      const tag = node.tagName.toLowerCase();
      if (SKIP_TAGS.has(tag)) return;
      const st = getComputedStyle(node);
      if (st.display === 'none' || st.visibility === 'hidden') return;
      const block = ['block', 'flex', 'grid', 'list-item', 'table', 'table-row'].includes(st.display) || tag === 'br';
      if (block && parts.length) parts.push('\n');
      if (node.shadowRoot) {
        for (const ch of node.shadowRoot.childNodes) walk(ch);
      }
      for (const ch of node.childNodes) walk(ch);
      if (block && parts.length) parts.push('\n');
    };
    walk(root);
    return parts.join(' ').replace(/[^\S\n]+/g, ' ').replace(/ ?\n ?/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
  }

  if (operation === 'page_metrics') {
    return { width: window.innerWidth, height: window.innerHeight, devicePixelRatio: window.devicePixelRatio || 1, scrollX: window.scrollX, scrollY: window.scrollY };
  }

  if (operation === 'clear_marks') {
    document.getElementById('max-som-overlay')?.remove();
    return { cleared: true };
  }

  if (operation === 'annotate_marks') {
    document.getElementById('max-som-overlay')?.remove();
    const overlay = document.createElement('div');
    overlay.id = 'max-som-overlay';
    overlay.style.cssText = 'position:fixed!important;inset:0!important;pointer-events:none!important;z-index:2147483645!important;margin:0!important;padding:0!important;';
    const candidates = all('a[href],button,input:not([type="hidden"]),select,textarea,summary,[role="button"],[role="link"],[role="checkbox"],[role="radio"],[role="combobox"],[contenteditable]');
    const marks = [];
    const maxMarks = Math.min(120, a.limit ?? 80);
    for (const el of candidates) {
      if (marks.length >= maxMarks) break;
      if (isOverlay(el)) continue;
      const style = styleOf(el);
      const r = el.getBoundingClientRect();
      if (!visible(el, style, r) || !inViewport(el, r)) continue;
      if (r.width < 6 || r.height < 6) continue;
      const idx = marks.length + 1;
      const badge = document.createElement('div');
      badge.textContent = String(idx);
      const top = Math.max(2, Math.min(window.innerHeight - 18, r.top));
      const left = Math.max(2, Math.min(window.innerWidth - 26, r.left));
      badge.style.cssText = `position:fixed!important;top:${top}px!important;left:${left}px!important;min-width:16px!important;height:16px!important;padding:0 4px!important;border-radius:4px!important;background:#0a5c36!important;color:#fff!important;border:1px solid #d1fae5!important;font:700 10px/14px ui-monospace,monospace!important;text-align:center!important;box-shadow:0 1px 3px rgba(0,0,0,0.45)!important;pointer-events:none!important;`;
      overlay.appendChild(badge);
      marks.push({ mark: idx, ref: ref(el), role: role(el) || el.tagName.toLowerCase(), name: name(el).slice(0, 80), rect: { x: Math.round(r.x), y: Math.round(r.y), width: Math.round(r.width), height: Math.round(r.height) } });
    }
    (document.documentElement || document.body).appendChild(overlay);
    return marks;
  }

  function compactSelector(el) {
    if (!el || el.nodeType !== 1) return '';
    const part = node => {
      const tag = node.tagName.toLowerCase();
      if (node.id && /^[A-Za-z_][\w-]*$/.test(node.id)) return `${tag}#${node.id}`;
      const cls = typeof node.className === 'string'
        ? node.className.trim().split(/\s+/).filter(c => c && /^[A-Za-z_][\w-]*$/.test(c)).slice(0, 2)
        : [];
      return cls.length ? `${tag}.${cls.join('.')}` : tag;
    };
    const self = part(el);
    if (el.id && /^[A-Za-z_][\w-]*$/.test(el.id)) return self;
    const p = el.parentElement;
    if (!p || p.tagName === 'BODY' || p.tagName === 'HTML') return self;
    return `${part(p)} > ${self}`;
  }

  function auditDocumentLayout(doc = document, win = window, opts = {}) {
    const maxIssues = opts.maxIssues ?? 50;
    const minTouchTarget = opts.minTouchTarget ?? 24;
    const includeSelector = !!opts.includeSelector;
    const isSameDoc = doc === document;
    const cStyle = el => (win?.getComputedStyle ? win.getComputedStyle(el) : getComputedStyle(el));
    const vw = win.innerWidth, vh = win.innerHeight;
    const docEl = doc.documentElement;
    const sw = docEl?.scrollWidth ?? vw;
    const sh = docEl?.scrollHeight ?? vh;
    const overflow = [], brokenImages = [], clippedText = [], smallTargets = [], overlapping = [];
    const interactiveRects = [];
    const hScrollCache = new WeakMap();
    const docParentVisCache = new WeakMap();
    const docParentChainVisible = node => {
      let cur = node;
      const chain = [];
      while (cur && cur.nodeType === 1) {
        if (docParentVisCache.has(cur)) {
          const cached = docParentVisCache.get(cur);
          for (const c of chain) docParentVisCache.set(c, cached);
          return cached;
        }
        chain.push(cur);
        if (cur.hasAttribute?.('inert')) {
          for (const c of chain) docParentVisCache.set(c, false);
          return false;
        }
        const st = cStyle(cur);
        if (st.display === 'none' || st.opacity === '0') {
          for (const c of chain) docParentVisCache.set(c, false);
          return false;
        }
        cur = cur.parentElement || cur.getRootNode?.()?.host || null;
      }
      for (const c of chain) docParentVisCache.set(c, true);
      return true;
    };
    const docVisible = (el, preStyle, preRect) => {
      if (isSameDoc) return visible(el, preStyle, preRect);
      if (!el || !el.isConnected) return false;
      const style = preStyle || cStyle(el);
      if (style.visibility === 'hidden' || style.visibility === 'collapse' || style.display === 'none' || style.opacity === '0') return false;
      if (el.hasAttribute?.('inert')) return false;
      if (style.display !== 'contents' && typeof el.getClientRects === 'function') {
        const rects = el.getClientRects();
        if (!rects || !rects.length) return false;
      }
      const r = preRect || el.getBoundingClientRect();
      if (r.width <= 0 && r.height <= 0) return false;
      const parent = el.parentElement || el.getRootNode?.()?.host || null;
      if (parent && !docParentChainVisible(parent)) return false;
      return true;
    };
    const docInViewport = r => r.width > 0 && r.height > 0 && r.top < vh && r.bottom > 0 && r.left < vw && r.right > 0;
    const hasHorizontalScrollAncestor = el => {
      let cur = el.parentElement || el.getRootNode?.()?.host || null;
      const chain = [];
      while (cur && cur.nodeType === 1 && cur !== docEl) {
        if (hScrollCache.has(cur)) {
          const v = hScrollCache.get(cur);
          for (const c of chain) hScrollCache.set(c, v);
          return v;
        }
        chain.push(cur);
        const st = cStyle(cur);
        if (['auto', 'scroll', 'hidden', 'clip'].includes(st.overflowX)) {
          for (const c of chain) hScrollCache.set(c, true);
          return true;
        }
        cur = cur.parentElement || cur.getRootNode?.()?.host || null;
      }
      for (const c of chain) hScrollCache.set(c, false);
      return false;
    };
    const contextKey = (el, ownStyle) => {
      let fixed = ownStyle.position === 'fixed' || ownStyle.position === 'sticky';
      let scroller = null;
      let cur = el.parentElement || el.getRootNode?.()?.host || null;
      while (cur && cur.nodeType === 1 && cur !== docEl) {
        const st = cStyle(cur);
        if (!fixed && (st.position === 'fixed' || st.position === 'sticky')) fixed = true;
        if (!scroller && ['auto', 'scroll', 'hidden', 'clip'].includes(st.overflowY)) scroller = cur;
        cur = cur.parentElement || cur.getRootNode?.()?.host || null;
      }
      return { fixed, scroller };
    };
    const collectEls = () => {
      if (isSameDoc) return all('*');
      const rList = roots(doc);
      if (rList.length === 1) return Array.from(doc.querySelectorAll('*'));
      return rList.flatMap(rt => Array.from(rt.querySelectorAll('*')));
    };

    for (const el of collectEls()) {
      if (isOverlay(el)) continue;
      const tag = el.tagName.toLowerCase();
      if (SKIP_TAGS.has(tag)) continue;
      const style = cStyle(el);
      const r = el.getBoundingClientRect();
      if (!docVisible(el, style, r) || r.width <= 0 || r.height <= 0) continue;
      const label = (name(el) || tag).slice(0, 60);
      const item = () => ({
        ...(isSameDoc ? { ref: ref(el) } : {}),
        tag,
        id: el.id || undefined,
        name: label || undefined,
        ...(includeSelector ? { selector: compactSelector(el) } : {}),
        rect: { x: Math.round(r.x), y: Math.round(r.y), width: Math.round(r.width), height: Math.round(r.height) },
      });

      if (overflow.length < maxIssues && (r.right > vw + 2 || r.left < -2) && !hasHorizontalScrollAncestor(el)) {
        overflow.push({ ...item(), right: Math.round(r.right), left: Math.round(r.left), ...(r.right < 0 ? { offscreenLeft: true } : {}) });
      }
      if (tag === 'img' && brokenImages.length < maxIssues && el.complete && el.naturalWidth === 0 && !(el.loading === 'lazy' && !docInViewport(r))) {
        brokenImages.push({ ...item(), src: (el.currentSrc || el.getAttribute('src') || '').slice(0, 200) });
      }
      const onlyPhrasing = el.childElementCount === 0 || Array.from(el.children).every(ch => PHRASING_TAGS.has(ch.tagName.toLowerCase()));
      const isSrOnly = (r.width <= 2 && r.height <= 2 && ['hidden', 'clip'].includes(style.overflowX) && ['hidden', 'clip'].includes(style.overflowY)) ||
        /\b(sr-only|visually-hidden)\b/i.test(String(el.className || ''));
      if (!isSrOnly && clippedText.length < maxIssues && onlyPhrasing && (el.innerText || '').trim().length > 0 &&
          ((['hidden', 'clip'].includes(style.overflowX) && el.scrollWidth > el.clientWidth + 3) ||
           (['hidden', 'clip'].includes(style.overflowY) && el.scrollHeight > el.clientHeight + 3))) {
        clippedText.push({ ...item(), scrollWidth: el.scrollWidth, clientWidth: el.clientWidth, scrollHeight: el.scrollHeight, clientHeight: el.clientHeight });
      }
      if (isInteractive(el)) {
        if (smallTargets.length < maxIssues && (r.width < minTouchTarget || r.height < minTouchTarget)) smallTargets.push(item());
        if (interactiveRects.length < 250) interactiveRects.push({ el, r, info: item(), ctx: contextKey(el, style) });
      }
    }
    for (let i = 0; i < interactiveRects.length && overlapping.length < maxIssues; i++) {
      const A = interactiveRects[i];
      for (let j = i + 1; j < interactiveRects.length && overlapping.length < maxIssues; j++) {
        const B = interactiveRects[j];
        if (A.ctx.fixed !== B.ctx.fixed || A.ctx.scroller !== B.ctx.scroller) continue;
        if (A.el.contains(B.el) || B.el.contains(A.el)) continue;
        const ix = Math.max(0, Math.min(A.r.right, B.r.right) - Math.max(A.r.left, B.r.left));
        const iy = Math.max(0, Math.min(A.r.bottom, B.r.bottom) - Math.max(A.r.top, B.r.top));
        const area = ix * iy;
        const minArea = Math.min(A.r.width * A.r.height, B.r.width * B.r.height);
        if (area > 0 && minArea > 0 && area / minArea > 0.2) {
          overlapping.push({ a: A.info, b: B.info, overlapRatio: Number((area / minArea).toFixed(2)) });
        }
      }
    }
    return {
      url: doc.location?.href || win.location?.href || '',
      viewport: { width: vw, height: vh },
      scrollWidth: sw,
      scrollHeight: sh,
      hasHorizontalOverflow: sw > vw + 1,
      counts: { overflow: overflow.length, brokenImages: brokenImages.length, clippedText: clippedText.length, overlappingInteractive: overlapping.length, smallTouchTargets: smallTargets.length },
      issues: { overflow, brokenImages, clippedText, overlappingInteractive: overlapping, smallTouchTargets: smallTargets },
    };
  }

  if (operation === 'audit_layout') {
    return auditDocumentLayout(document, window, a);
  }

  if (operation === 'storage_get') {
    const SECRET_KEY = /(token|secret|password|passwd|pwd|auth|jwt|session|sid|api_?key|credential|cookie|csrf|xsrf)/i;
    const JWT_VAL = /^eyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]*$/;
    const JWT_EMBED = /\beyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]*\b/g;
    const JSON_SECRET = /("(?:password|passwd|pwd|token|access_?token|refresh_?token|id_?token|secret|secret_?token|auth_?token|client_?secret|private_?key|api_?key|authorization|jwt|session_?id|csrf_?token)"\s*:\s*)"(?:[^"\\]|\\.)*"/gi;
    const redactVal = (k, val) => {
      if (a.redact === false) return val;
      if (SECRET_KEY.test(k)) return '[redacted]';
      if (JWT_VAL.test(val.trim()) || /^Bearer\s+\S+/i.test(val.trim())) return '[redacted]';
      let out = val.replace(JWT_EMBED, '[redacted-jwt]');
      if (out.includes('"')) out = out.replace(JSON_SECRET, '$1"[redacted]"');
      return out;
    };
    const readStore = store => {
      const out = {};
      const keys = Array.isArray(a.keys) && a.keys.length ? a.keys : Array.from({ length: store.length }, (_, i) => store.key(i));
      for (const k of keys) {
        if (k === null || k === undefined) continue;
        const val = store.getItem(k);
        if (val !== null) out[k] = redactVal(k, val);
      }
      return out;
    };
    const t = a.type || 'both';
    return {
      origin: location.origin,
      ...(t === 'local' || t === 'both' ? { localStorage: readStore(localStorage) } : {}),
      ...(t === 'session' || t === 'both' ? { sessionStorage: readStore(sessionStorage) } : {}),
    };
  }

  if (operation === 'storage_set') {
    const store = a.type === 'session' ? sessionStorage : localStorage;
    if (a.clear) { store.clear(); return { cleared: true, type: a.type || 'local' }; }
    if (!a.key) throw Error('Specify key or clear=true');
    if (a.remove) { store.removeItem(a.key); return { removed: a.key, type: a.type || 'local' }; }
    store.setItem(a.key, String(a.value ?? ''));
    return { set: a.key, type: a.type || 'local' };
  }

  if (operation === 'wait_actionable') {
    const waitMs = Math.min(10000, Math.max(0, a.actionTimeoutMs ?? 2000));
    let lastRetryableErr = null;
    const res = await waitForCondition(() => {
      try {
        const el = one();
        const dis = findDisabledBlocker(el);
        if (dis) {
          const isFs = dis.type === 'fieldset-disabled';
          throw actionError('Element is disabled', {
            reason: 'disabled',
            blockerRef: isFs ? ref(dis.el) : null,
            blockerType: dis.type,
            suggestedAction: isFs ? 'Enable parent fieldset.' : 'Satisfy prerequisites first.',
          });
        }
        const clickPoint = actionable(el, a.checkOcclusion !== false);
        return { ...describe(el), clickPoint, ...(state.lastHealed ? { healed: state.lastHealed } : {}) };
      } catch (err) {
        const msg = String(err.message || err);
        if (msg.includes('Stale element') || msg.includes('disabled') || msg.includes('Ambiguous') || msg.includes('pointer-events')) {
          throw err;
        }
        lastRetryableErr = err;
        return undefined;
      }
    }, waitMs);
    if (!res) throw (lastRetryableErr || Error('Element not found'));
    return res;
  }

  if (operation === 'page_state') {
    let source = 'body';
    let targetEl = document.body;
    const cleanText = el => {
      if (!el) return '';
      const hasShadow = roots(el).length > 1;
      if (hasShadow) return collectShadowText(el);
      return (el.innerText || '').replace(/[^\S\n]+/g, ' ').replace(/ ?\n ?/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
    };
    if (a.mainOnly) {
      const candidates = ['main', '[role="main"]', 'article', '[class*="articleBody"]', '[class*="article-body"]', '[class*="post-content"]', '[class*="entry-content"]', '[class*="content-body"]', '.content', '#content'];
      for (const sel of candidates) {
        const list = all(sel);
        if (list.length) {
          let best = list[0], bestLen = 0;
          for (const node of list) { const len = (node.innerText || node.textContent || '').length; if (len > bestLen) { bestLen = len; best = node; } }
          if (bestLen >= 20) { targetEl = best; source = best.tagName.toLowerCase(); break; }
        }
      }
    }
    let text = a.mainOnly ? cleanText(targetEl) : (roots().length > 1 ? collectShadowText(document.body) : (document.body?.innerText || ''));
    if (a.mainOnly && text.length < 20 && targetEl !== document.body && document.body) {
      source = 'body';
      text = cleanText(document.body);
    }
    let grepMatches;
    if (a.grep) {
      const lines = text.split('\n');
      const around = Math.min(20, Math.max(0, a.around ?? 2));
      let rx = null;
      const mRegex = String(a.grep).match(/^\/(.+)\/([gimsuy]*)$/);
      if (mRegex) {
        try { rx = new RegExp(mRegex[1], mRegex[2].replace('g', '')); } catch {}
      }
      const needle = String(a.grep).toLowerCase();
      const matchedIdx = [];
      for (let i = 0; i < lines.length; i++) {
        const hit = rx ? rx.test(lines[i]) : lines[i].toLowerCase().includes(needle);
        if (hit) matchedIdx.push(i);
      }
      grepMatches = matchedIdx.length;
      if (!matchedIdx.length) {
        text = '';
      } else {
        const ranges = [];
        for (const idx of matchedIdx) {
          const s = Math.max(0, idx - around);
          const e = Math.min(lines.length - 1, idx + around);
          if (ranges.length && s <= ranges[ranges.length - 1][1] + 1) {
            ranges[ranges.length - 1][1] = Math.max(ranges[ranges.length - 1][1], e);
          } else {
            ranges.push([s, e]);
          }
        }
        text = ranges.map(([s, e]) => lines.slice(s, e + 1).join('\n')).join('\n---\n');
      }
    }
    let truncated = false;
    const maxChars = a.maxChars;
    if (maxChars && text.length > maxChars) {
      const fullLen = text.length;
      let cut = text.lastIndexOf('\n', maxChars);
      if (cut <= 0) cut = maxChars;
      text = text.slice(0, cut) + `\n\n[output truncated at ${cut} of ${fullLen} characters]`;
      truncated = true;
    }
    return { title: document.title, url: location.href, readyState: document.readyState, source, truncated, ...(grepMatches !== undefined ? { grepMatches } : {}), text };
  }

  if (operation === 'page_snapshot') {
    if ((a.format ?? 'tree') === 'tree') return buildTree(a);
    const selector = a.selector || 'a,button,input,textarea,select,summary,[role],[contenteditable],h1,h2,h3';
    const elements = all(selector).filter(el => !isOverlay(el) && (a.includeHidden || visible(el)));
    return {
      title: document.title,
      url: location.href,
      readyState: document.readyState,
      total: elements.length,
      elements: elements.slice(0, a.limit ?? 200).map(el => describe(el)),
    };
  }

  if (operation === 'find_elements' && a.query !== undefined) {
    return findRanked(a.query, a.limit ?? 20, a.visible !== true, a);
  }

  if (operation === 'find_elements' || operation === 'query_elements') {
    return matches(a).slice(0, a.limit ?? 100).map(el => ({
      ...describe(el),
      attributes: Object.fromEntries(Array.from(el.attributes).filter(x => x.name !== 'value').map(x => [x.name, x.value])),
    }));
  }

  if (operation === 'read_dom') {
    const html = one(a).outerHTML;
    const maxChars = a.maxChars ?? 50000;
    if (html.length > maxChars) {
      return html.slice(0, maxChars) + `\n<!-- [output truncated at ${maxChars} of ${html.length} characters — pass larger maxChars or narrower selector] -->`;
    }
    return html;
  }

  if (operation === 'wait_for') {
    const timeoutMs = Math.min(30000, Math.max(0, a.timeoutMs ?? 10000));
    const stableMs = a.stableMs ?? 0;
    const wanted = a.state ?? (a.visible ? 'visible' : 'attached');
    if (stableMs > 0 && wanted === 'visible') {
      const end = deadline();
      const nextFrame = () => typeof requestAnimationFrame === 'function' ? new Promise(r => requestAnimationFrame(r)) : tick(25);
      let stableSince = null;
      let prevRect = null;
      do {
        const elements = matches({ ...a, visible: false });
        const el = elements[a.nth ?? 0];
        if (el && visible(el)) {
          const r = el.getBoundingClientRect();
          const cur = [Math.round(r.x), Math.round(r.y), Math.round(r.width), Math.round(r.height)];
          if (prevRect && cur.every((v, i) => Math.abs(v - prevRect[i]) <= 1)) {
            if (Date.now() - stableSince >= stableMs) return { verified: true, state: wanted, stableMs, element: describe(el) };
          } else {
            prevRect = cur;
            stableSince = Date.now();
          }
        } else {
          prevRect = null;
          stableSince = null;
        }
        await nextFrame();
      } while (Date.now() < end);
      throw Error('Timed out waiting for target state');
    }
    const res = await waitForCondition(() => {
      const elements = matches({ ...a, visible: false });
      if (wanted === 'detached' && !elements.length) return { verified: true, state: wanted };
      if (wanted === 'hidden' && (!elements.length || elements.every(el => !visible(el)))) return { verified: true, state: wanted };
      const el = elements[a.nth ?? 0];
      if (el && (wanted === 'attached' || (wanted === 'visible' && visible(el)))) {
        return { verified: true, state: wanted, element: describe(el) };
      }
      return undefined;
    }, timeoutMs);
    if (!res) throw Error('Timed out waiting for target state');
    return res;
  }

  if (operation === 'wait_change') {
    let el = one();
    const attribute = a.attribute || 'textContent';
    const readFrom = node => attribute === 'textContent' ? normalize(node.textContent) : attribute === 'value' ? node.value : node.getAttribute(attribute);
    const before = a.from ?? readFrom(el);
    const timeoutMs = Math.min(30000, Math.max(0, a.timeoutMs ?? 10000));
    const res = await waitForCondition(() => {
      if (!el.isConnected && !a.ref) {
        try { el = one(); } catch { return undefined; }
      }
      if (!el.isConnected) return undefined;
      const current = readFrom(el);
      if ((a.equals !== undefined && current === a.equals) || (a.equals === undefined && current !== before)) {
        return { verified: true, before, current, settleReason: a.equals !== undefined ? 'value_matched' : 'value_changed' };
      }
      return undefined;
    }, timeoutMs, 40);
    if (!res) throw Error('Timed out waiting for element change');
    return res;
  }

  if (operation === 'verify_expected') {
    const timeoutMs = Math.min(30000, Math.max(0, a.timeoutMs ?? 10000));
    const hasTarget = !!(a.selector || a.ref || a.role || a.name !== undefined || a.text !== undefined);
    const res = await waitForCondition(() => {
      if (a.url !== undefined && location.href !== a.url) return undefined;
      if (a.urlIncludes !== undefined && !location.href.includes(a.urlIncludes)) return undefined;
      if (a.textIncludes !== undefined) {
        const bodyText = roots().length > 1 ? collectShadowText(document.body) : (document.body?.innerText || '');
        if (!bodyText.includes(a.textIncludes)) return undefined;
      }
      if (hasTarget) {
        let found;
        try { found = matches({ ...a, visible: false }); } catch { return undefined; }
        if (a.state === 'detached') { if (found.length) return undefined; }
        else if (a.state === 'hidden') { if (found.some(el => visible(el))) return undefined; }
        else {
          const el = found[a.nth ?? 0];
          if (!el) return undefined;
          if (a.state === 'visible' && !visible(el)) return undefined;
          if (a.value !== undefined && el.value !== a.value) return undefined;
          if (a.checked !== undefined && el.checked !== a.checked) return undefined;
        }
      }
      return { verified: true, url: location.href };
    }, timeoutMs);
    if (!res) throw Error('Action was dispatched, but expected outcome was not observed');
    return res;
  }

  if (operation === 'highlight_element') {
    document.getElementById('max-highlight-overlay')?.remove();
    if (a.clear) return { cleared: true };
    const found = matches(a).slice(0, 20);
    if (!found.length) throw Error('Element not found');
    const color = String(a.color || '#ef4444');
    const overlay = document.createElement('div');
    overlay.id = 'max-highlight-overlay';
    overlay.style.cssText = 'position:fixed!important;inset:0!important;pointer-events:none!important;z-index:2147483645!important;margin:0!important;padding:0!important;';
    const elements = [];
    for (let i = 0; i < found.length; i++) {
      const targetEl = found[i];
      const r = targetEl.getBoundingClientRect();
      const box = document.createElement('div');
      box.style.cssText = `position:fixed!important;left:${Math.round(r.left)}px!important;top:${Math.round(r.top)}px!important;width:${Math.max(2, Math.round(r.width))}px!important;height:${Math.max(2, Math.round(r.height))}px!important;border:2px solid ${color}!important;background:${color}22!important;border-radius:4px!important;box-sizing:border-box!important;pointer-events:none!important;`;
      const lbl = a.label ? (found.length > 1 ? `${a.label} #${i + 1}` : a.label) : '';
      if (lbl) {
        const pill = document.createElement('span');
        pill.textContent = lbl;
        pill.style.cssText = `position:absolute!important;top:-20px!important;left:0!important;padding:1px 6px!important;border-radius:4px!important;background:${color}!important;color:#fff!important;font:600 11px/16px system-ui,sans-serif!important;white-space:nowrap!important;`;
        box.appendChild(pill);
      }
      overlay.appendChild(box);
      elements.push(describe(targetEl, null, r));
    }
    (document.documentElement || document.body).appendChild(overlay);
    const durationMs = Math.min(15000, Math.max(500, a.durationMs ?? 3000));
    setTimeout(() => { if (overlay.isConnected) overlay.remove(); }, durationMs);
    return { highlighted: elements.length, durationMs, elements };
  }

  if (operation === 'perf_vitals') {
    const perf = typeof performance !== 'undefined' ? performance : null;
    const nav = perf?.getEntriesByType?.('navigation')?.[0];
    const paints = perf?.getEntriesByType?.('paint') || [];
    const resources = perf?.getEntriesByType?.('resource') || [];
    const readBufferedEntries = type => {
      if (typeof PerformanceObserver === 'undefined') return Promise.resolve([]);
      const supported = PerformanceObserver.supportedEntryTypes;
      if (Array.isArray(supported) && !supported.includes(type)) return Promise.resolve([]);
      return new Promise(resolve => {
        const items = [];
        let settled = false;
        let obs = null;
        const finish = () => {
          if (settled) return;
          settled = true;
          try { obs?.disconnect(); } catch {}
          resolve(items);
        };
        try {
          obs = new PerformanceObserver(list => {
            items.push(...list.getEntries());
          });
          obs.observe({ type, buffered: true });
          setTimeout(() => {
            try { items.push(...(obs?.takeRecords?.() || [])); } catch {}
            finish();
          }, 15);
        } catch {
          finish();
        }
      });
    };
    const [lcps, shifts] = await Promise.all([
      readBufferedEntries('largest-contentful-paint'),
      readBufferedEntries('layout-shift'),
    ]);
    const fp = paints.find(p => p.name === 'first-paint');
    const fcp = paints.find(p => p.name === 'first-contentful-paint');
    const lcp = lcps.length ? lcps[lcps.length - 1] : null;
    let cls = 0;
    for (const s of shifts) if (!s.hadRecentInput) cls += Number(s.value || 0);
    const stripQuery = u => String(u || '').split(/[?#]/)[0];
    const slowestResources = resources
      .slice()
      .sort((x, y) => (y.duration || 0) - (x.duration || 0))
      .slice(0, 5)
      .map(r => ({
        name: stripQuery(r.name).slice(0, 200),
        type: r.initiatorType,
        durationMs: Math.round(r.duration || 0),
        transferSize: r.transferSize ?? 0,
      }));
    return {
      url: location.href,
      domNodes: document.querySelectorAll('*').length,
      navigation: nav ? {
        ttfbMs: Math.round(nav.responseStart - nav.requestStart),
        domContentLoadedMs: Math.round(nav.domContentLoadedEventEnd),
        loadMs: Math.round(nav.loadEventEnd),
        transferSize: nav.transferSize ?? 0,
      } : null,
      vitals: {
        fpMs: fp ? Math.round(fp.startTime) : null,
        fcpMs: fcp ? Math.round(fcp.startTime) : null,
        lcpMs: lcp ? Math.round(lcp.startTime) : null,
        cls: Number(cls.toFixed(4)),
      },
      resourceCount: resources.length,
      slowestResources,
    };
  }

  if (operation === 'clipboard_write') {
    const text = String(a.text ?? '');
    let method = 'clipboard_api';
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
        return { written: true, length: text.length, method };
      }
    } catch {}
    method = 'execCommand';
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.cssText = 'position:fixed;left:-9999px;top:-9999px;opacity:0;';
    (document.body || document.documentElement).appendChild(ta);
    ta.focus?.();
    ta.select?.();
    const ok = typeof document.execCommand === 'function' ? document.execCommand('copy') : false;
    ta.remove();
    if (!ok) throw Error('Clipboard write denied by browser');
    return { written: true, length: text.length, method };
  }

  if (operation === 'clipboard_read') {
    if (typeof navigator === 'undefined' || !navigator.clipboard?.readText) {
      throw Error('Clipboard API is not available in this context');
    }
    const raw = await navigator.clipboard.readText();
    const maxChars = a.maxChars ?? 50000;
    const truncated = raw.length > maxChars;
    return { text: truncated ? raw.slice(0, maxChars) : raw, length: raw.length, truncated };
  }

  if (operation === 'clear_grid') {
    document.getElementById('max-grid-overlay')?.remove();
    return { cleared: true };
  }

  if (operation === 'draw_grid') {
    document.getElementById('max-grid-overlay')?.remove();
    const step = Math.min(400, Math.max(25, Number(a.gridStep) || 100));
    const vw = window.innerWidth || 1280, vh = window.innerHeight || 800;
    const overlay = document.createElement('div');
    overlay.id = 'max-grid-overlay';
    overlay.style.cssText = 'position:fixed!important;inset:0!important;pointer-events:none!important;z-index:2147483645!important;margin:0!important;padding:0!important;';
    for (let x = step; x < vw; x += step) {
      const vline = document.createElement('div');
      vline.style.cssText = `position:fixed!important;left:${x}px!important;top:0!important;width:1px!important;height:${vh}px!important;background:rgba(239,68,68,0.42)!important;pointer-events:none!important;`;
      overlay.appendChild(vline);
      const lbl = document.createElement('div');
      lbl.textContent = String(x);
      lbl.style.cssText = `position:fixed!important;left:${x + 2}px!important;top:2px!important;padding:0 3px!important;background:rgba(15,23,42,0.78)!important;color:#fff!important;font:700 10px/13px ui-monospace,monospace!important;border-radius:2px!important;pointer-events:none!important;`;
      overlay.appendChild(lbl);
    }
    for (let y = step; y < vh; y += step) {
      const hline = document.createElement('div');
      hline.style.cssText = `position:fixed!important;left:0!important;top:${y}px!important;width:${vw}px!important;height:1px!important;background:rgba(239,68,68,0.42)!important;pointer-events:none!important;`;
      overlay.appendChild(hline);
      const lbl = document.createElement('div');
      lbl.textContent = String(y);
      lbl.style.cssText = `position:fixed!important;left:2px!important;top:${y + 2}px!important;padding:0 3px!important;background:rgba(15,23,42,0.78)!important;color:#fff!important;font:700 10px/13px ui-monospace,monospace!important;border-radius:2px!important;pointer-events:none!important;`;
      overlay.appendChild(lbl);
    }
    (document.documentElement || document.body).appendChild(overlay);
    return { step, width: vw, height: vh };
  }

  if (operation === 'dismiss_cookies') {
    const ACCEPT_RE = /^(accept( all| cookies)?|allow( all| cookies)?|agree|i agree|got it|ok|accept & close|принять( все| всё| cookies)?|согласен|разрешить( все)?|хорошо|понятно)$/i;
    const knownSelectors = [
      '#onetrust-accept-btn-handler',
      '.cc-dismiss', '.cc-allow',
      '[data-testid*="cookie" i] button',
      '[id*="cookie" i] button',
      '[class*="cookie" i] button',
      '[id*="consent" i] button',
      '[class*="consent" i] button',
    ];
    const tryClickCandidate = el => {
      if (!el || isOverlay(el) || !visible(el) || el.disabled) return null;
      const txt = normalize(el.innerText || el.textContent || el.getAttribute('aria-label') || el.value || '');
      if (el.id === 'onetrust-accept-btn-handler' || ACCEPT_RE.test(txt) || /accept|allow|agree|принять|соглас|разреш/i.test(txt)) {
        el.click();
        return { dismissed: true, text: txt || el.id || 'button' };
      }
      return null;
    };
    for (const sel of knownSelectors) {
      for (const el of all(sel)) {
        const hit = tryClickCandidate(el);
        if (hit) return hit;
      }
    }
    for (const el of all('button, [role="button"], a[href], input[type="button"], input[type="submit"]')) {
      if (isOverlay(el) || !visible(el)) continue;
      const txt = normalize(el.innerText || el.textContent || el.getAttribute('aria-label') || el.value || '');
      if (!ACCEPT_RE.test(txt)) continue;
      const container = el.closest?.('[id*="cookie" i], [class*="cookie" i], [id*="consent" i], [class*="consent" i], [role="dialog"], [aria-modal="true"]');
      if (container || /cookie|куки|consent|соглас/i.test(el.id + ' ' + el.className)) {
        el.click();
        return { dismissed: true, text: txt };
      }
    }
    return { dismissed: false };
  }

  if (operation === 'check_condition') {
    let matched = true;
    if (a.textIncludes !== undefined) {
      const bodyText = roots().length > 1 ? collectShadowText(document.body) : (document.body?.innerText || '');
      if (!bodyText.includes(a.textIncludes)) matched = false;
    }
    if (matched && a.selector) {
      const found = all(a.selector).filter(el => !isOverlay(el) && (a.visible ? visible(el) : true));
      if (a.notExists) matched = found.length === 0;
      else matched = found.length > 0;
    }
    return { matched };
  }

  if (operation === 'dom_batch') {
    const steps = Array.isArray(a.steps) ? a.steps : [];
    const out = [];
    let hadError = false;
    for (let i = 0; i < steps.length; i++) {
      const st = steps[i];
      const res = await pageOperation(st.operation, st.args || {});
      if (res && res.__maxError) {
        hadError = true;
        out.push({ index: i, operation: st.operation, ok: false, error: res.__maxError, ...(res.__maxHint ? { hint: res.__maxHint } : {}) });
        if (a.stopOnError !== false) break;
      } else {
        out.push({ index: i, operation: st.operation, ok: true, result: res });
      }
    }
    return { steps: out, completed: out.filter(s => s.ok).length, total: steps.length, hadError };
  }

  if (operation === 'extract_structured') {
    const limit = Math.min(500, Math.max(1, a.limit ?? 100));
    const readCellText = node => {
      if (!node) return '';
      return normalize(node.innerText || node.textContent || '');
    };
    if (a.rowSelector) {
      const fields = a.fields && typeof a.fields === 'object' ? a.fields : {};
      const rowEls = all(a.rowSelector).filter(el => !isOverlay(el) && (a.includeHidden || visible(el))).slice(0, limit);
      const rows = rowEls.map(row => {
        const obj = {};
        for (const [k, rawSpec] of Object.entries(fields)) {
          const spec = String(rawSpec);
          const atIdx = spec.lastIndexOf('@');
          let sel = spec;
          let attr = null;
          if (atIdx >= 0 && atIdx < spec.length - 1 && !spec.slice(atIdx + 1).includes(']')) {
            sel = spec.slice(0, atIdx).trim();
            attr = spec.slice(atIdx + 1).trim();
          }
          const target = !sel || sel === '.' ? row : row.querySelector(sel);
          if (!target) { obj[k] = null; continue; }
          if (attr) {
            if ((attr === 'href' || attr === 'src') && target[attr]) obj[k] = String(target[attr]);
            else obj[k] = target.getAttribute?.(attr) ?? null;
          } else {
            obj[k] = readCellText(target);
          }
        }
        return obj;
      });
      return { mode: 'schema', count: rows.length, rows };
    }
    const tables = [];
    const tableEls = all('table, [role="grid"]').filter(el => !isOverlay(el) && (a.includeHidden || visible(el)));
    for (let tIdx = 0; tIdx < tableEls.length; tIdx++) {
      const tbl = tableEls[tIdx];
      let headers = [];
      const rowEls = tbl.tagName.toLowerCase() === 'table'
        ? Array.from(tbl.rows || [])
        : Array.from(tbl.querySelectorAll('[role="row"]'));
      const dataRows = [];
      for (const r of rowEls) {
        const ths = Array.from(r.querySelectorAll('th, [role="columnheader"]'));
        if (ths.length && !headers.length) {
          headers = ths.map(readCellText);
          continue;
        }
        const cells = Array.from(r.querySelectorAll('td, th, [role="gridcell"], [role="cell"]')).map(readCellText);
        if (!cells.length) continue;
        if (headers.length) {
          const rec = {};
          for (let i = 0; i < headers.length; i++) rec[headers[i] || `col_${i + 1}`] = cells[i] ?? '';
          dataRows.push(rec);
        } else {
          dataRows.push(cells);
        }
      }
      tables.push({
        index: tIdx,
        id: tbl.id || undefined,
        caption: tbl.querySelector?.('caption')?.textContent ? normalize(tbl.querySelector('caption').textContent) : undefined,
        headers,
        totalRows: dataRows.length,
        rows: dataRows.slice(0, limit),
      });
    }
    return { mode: 'tables', count: tables.length, tables };
  }

  if (operation === 'fill_form') {
    const scope = a.formSelector ? one({ selector: a.formSelector }) : document;
    const rawCtrls = scope === document
      ? all('input,textarea,select,[contenteditable]')
      : Array.from(scope.querySelectorAll('input,textarea,select,[contenteditable]'));
    const controls = rawCtrls.filter(el => {
      if (el.tagName === 'INPUT' && (el.getAttribute('type') || '').toLowerCase() === 'hidden') return false;
      return !isOverlay(el) && visible(el) && !findInertAncestor(el) && !findDisabledBlocker(el);
    });
    const RU_SUFFIX = /(ами|ями|ого|его|ому|ему|ой|ую|ий|ый|ое|ая|яя|ые|ие|ть|а|я|у|ю|о|е|и|ы)$/;
    const normTokens = s => (String(s || '').toLowerCase().match(/[\p{L}\p{N}]+/gu) || []).map(w => w.length >= 5 ? w.replace(RU_SUFFIX, '') : w);
    const findControl = key => {
      const byRef = resolveRef(key);
      if (byRef && controls.includes(byRef)) return byRef;
      if (/^[#.\[]/.test(key) || key.includes(' ')) {
        try {
          const hit = (scope === document ? all(key) : Array.from(scope.querySelectorAll(key))).filter(c => controls.includes(c));
          if (hit.length === 1) return hit[0];
        } catch {}
      }
      const lowKey = normalize(key).toLowerCase();
      const kToks = normTokens(key);
      let best = null, bestScore = 0;
      for (const el of controls) {
        const elName = normalize(name(el)).toLowerCase();
        const ph = normalize(el.getAttribute('placeholder')).toLowerCase();
        const attrName = normalize(el.getAttribute('name')).toLowerCase();
        const id = normalize(el.id).toLowerCase();
        let score = 0;
        if (elName === lowKey || ph === lowKey || attrName === lowKey || id === lowKey) score = 10;
        else if (elName.includes(lowKey) || ph.includes(lowKey) || attrName.includes(lowKey) || id.includes(lowKey)) score = 6;
        else if (kToks.length) {
          const toks = new Set([...normTokens(elName), ...normTokens(ph), ...normTokens(attrName), ...normTokens(id)]);
          let hits = 0;
          for (const t of kToks) if (toks.has(t)) hits++;
          score = hits ? (hits / kToks.length) * 4 : 0;
        }
        if (score > bestScore) { bestScore = score; best = el; }
      }
      if (!best) throw Error(`Form field not found: ${key}`);
      return best;
    };
    const filled = [], failed = [];
    for (const [key, val] of Object.entries(a.fields || {})) {
      try {
        const el = findControl(key);
        if (el.tagName === 'INPUT' && ['checkbox', 'radio'].includes(el.type)) {
          const want = Boolean(val);
          if (el.checked !== want) el.click();
          filled.push({ key, ref: ref(el), checked: el.checked });
        } else if (el.tagName === 'SELECT') {
          const wanted = String(val);
          const normW = normalize(wanted).toLowerCase();
          const opt = Array.from(el.options || []).find(o => o.value === wanted || normalize(o.textContent).toLowerCase() === normW);
          if (!opt) throw Error(`Option "${wanted}" not found`);
          el.value = opt.value;
          el.dispatchEvent(new Event('input', { bubbles: true, composed: true }));
          el.dispatchEvent(new Event('change', { bubbles: true, composed: true }));
          filled.push({ key, ref: ref(el), selectedValue: opt.value });
        } else {
          if (el.readOnly) throw actionError('Element is read-only', { reason: 'readonly', blockerRef: null, suggestedAction: 'Target is read-only; find editable field.' });
          el.focus?.({ preventScroll: true });
          const strVal = String(val ?? '');
          if (el.isContentEditable) {
            let allowed = true;
            if (typeof InputEvent === 'function') {
              allowed = el.dispatchEvent(new InputEvent('beforeinput', { bubbles: true, composed: true, cancelable: true, inputType: 'insertText', data: strVal })) !== false;
            }
            if (allowed) el.textContent = strVal;
            el.dispatchEvent(new InputEvent('input', { bubbles: true, composed: true, inputType: 'insertText', data: strVal }));
          } else {
            const proto = el.tagName === 'TEXTAREA' ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
            const setter = Object.getOwnPropertyDescriptor(proto, 'value')?.set;
            if (!setter) throw Error('Element is not editable');
            setter.call(el, strVal);
            el.dispatchEvent(new InputEvent('input', { bubbles: true, composed: true, inputType: 'insertText', data: strVal }));
          }
          el.dispatchEvent(new Event('change', { bubbles: true, composed: true }));
          filled.push({ key, ref: ref(el), value: isSensitive(el) ? '[redacted]' : (el.isContentEditable ? el.textContent : el.value) });
        }
      } catch (err) {
        failed.push({ key, error: String(err?.message || err) });
      }
    }
    let submitted = false;
    if (a.submit) {
      let btn = null;
      if (typeof a.submit === 'string') {
        try { btn = (scope === document ? all(a.submit) : Array.from(scope.querySelectorAll(a.submit))).find(el => visible(el) && !el.disabled); } catch {}
        if (!btn) {
          const want = normalize(a.submit).toLowerCase();
          btn = (scope === document ? all('button,input[type="submit"],[role="button"]') : Array.from(scope.querySelectorAll('button,input[type="submit"],[role="button"]')))
            .find(el => visible(el) && !el.disabled && normalize(name(el)).toLowerCase().includes(want));
        }
      } else {
        const btns = scope === document ? all('button,input[type="submit"],[role="button"]') : Array.from(scope.querySelectorAll('button,input[type="submit"],[role="button"]'));
        btn = btns.find(el => visible(el) && !el.disabled && (el.type === 'submit' || (el.tagName === 'BUTTON' && !el.hasAttribute('type'))));
      }
      if (!btn) throw Error('Submit button not found');
      btn.click();
      submitted = true;
    }
    return { ok: failed.length === 0, filled, failed, submitted };
  }

  if (operation === 'scroll_to_text') {
    const container = a.containerSelector ? one({ selector: a.containerSelector }) : null;
    const maxSteps = Math.min(50, Math.max(1, a.maxSteps ?? 15));
    const stepPx = Math.min(3000, Math.max(50, a.stepPx ?? 500));
    const delayMs = Math.min(2000, Math.max(20, a.delayMs ?? 120));
    const dir = a.direction || 'down';
    const findHit = () => {
      if (a.selector) {
        return all(a.selector).find(el => !isOverlay(el) && visible(el)) || null;
      }
      const needle = a.exact ? normalize(a.text) : normalize(a.text).toLowerCase();
      let match = null;
      const scopeNodes = container ? Array.from(container.querySelectorAll('*')) : all('*');
      for (const el of scopeNodes) {
        if (isOverlay(el) || SKIP_TAGS.has(el.tagName.toLowerCase())) continue;
        if (!visible(el)) continue;
        const txt = normalize(el.innerText || el.textContent);
        const ok = a.exact ? txt === needle : txt.toLowerCase().includes(needle);
        if (ok) match = el;
      }
      return match;
    };
    const posOf = () => container ? `${container.scrollLeft || 0}:${container.scrollTop || 0}` : `${window.scrollX || 0}:${window.scrollY || 0}`;
    let stuck = 0;
    for (let step = 0; step <= maxSteps; step++) {
      const hit = findHit();
      if (hit) {
        hit.scrollIntoView?.({ block: 'center', inline: 'nearest' });
        return { found: true, steps: step, element: describe(hit) };
      }
      if (step === maxSteps) break;
      const before = posOf();
      const dx = dir === 'right' ? stepPx : dir === 'left' ? -stepPx : 0;
      const dy = dir === 'down' ? stepPx : dir === 'up' ? -stepPx : 0;
      if (container) {
        if (typeof container.scrollBy === 'function') container.scrollBy({ left: dx, top: dy, behavior: 'instant' });
        else { container.scrollTop = (container.scrollTop || 0) + dy; container.scrollLeft = (container.scrollLeft || 0) + dx; }
      } else {
        window.scrollBy?.({ left: dx, top: dy, behavior: 'instant' });
      }
      await tick(delayMs);
      if (posOf() === before) stuck++; else stuck = 0;
      if (stuck >= 2) return { found: false, steps: step + 1, reachedEnd: true };
    }
    return { found: false, steps: maxSteps, reachedEnd: false };
  }

  if (operation === 'accessibility_audit') {
    const maxIssues = a.maxIssues ?? 50;
    const parseColor = str => {
      const m = String(str || '').match(/rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)(?:\s*,\s*([\d.]+))?\s*\)/i);
      if (!m) return null;
      return [Number(m[1]), Number(m[2]), Number(m[3]), m[4] === undefined ? 1 : Number(m[4])];
    };
    const relLum = ([r, g, b]) => {
      const toLin = v => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
      return 0.2126 * toLin(r) + 0.7152 * toLin(g) + 0.0722 * toLin(b);
    };
    const contrastRatio = (c1, c2) => {
      const l1 = relLum(c1), l2 = relLum(c2);
      return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
    };
    const effectiveBg = el => {
      let cur = el;
      while (cur && cur.nodeType === 1) {
        const bg = parseColor(getComputedStyle(cur).backgroundColor);
        if (bg && bg[3] > 0.1) return bg;
        cur = cur.parentElement || cur.getRootNode?.()?.host || null;
      }
      return [255, 255, 255, 1];
    };
    const missingLang = !document.documentElement?.getAttribute?.('lang')?.trim();
    const idCounts = new Map();
    const missingAlt = [], unlabeledControls = [], lowContrast = [], headingOrder = [], positiveTabindex = [];
    let lastHeading = 0, h1Count = 0;
    for (const el of all('*')) {
      if (isOverlay(el)) continue;
      const tag = el.tagName.toLowerCase();
      if (SKIP_TAGS.has(tag)) continue;
      if (el.id) idCounts.set(el.id, (idCounts.get(el.id) || 0) + 1);
      const ti = el.getAttribute('tabindex');
      if (ti !== null && Number(ti) > 0 && positiveTabindex.length < maxIssues) {
        positiveTabindex.push({ ref: ref(el), tag, id: el.id || undefined, tabindex: Number(ti) });
      }
      const st = getComputedStyle(el);
      const r = el.getBoundingClientRect();
      if (!visible(el, st, r) || r.width <= 0 || r.height <= 0) continue;
      if (/^h([1-6])$/.test(tag)) {
        const lvl = Number(tag[1]);
        if (lvl === 1) h1Count++;
        if (lastHeading > 0 && lvl > lastHeading + 1 && headingOrder.length < maxIssues) {
          headingOrder.push({ ref: ref(el), tag, from: lastHeading, to: lvl, text: normalize(el.textContent).slice(0, 60) });
        }
        lastHeading = lvl;
      }
      if (tag === 'img' && el.getAttribute('alt') === null && el.getAttribute('role') !== 'presentation' && el.getAttribute('aria-hidden') !== 'true') {
        if (missingAlt.length < maxIssues) missingAlt.push({ ref: ref(el), id: el.id || undefined, src: (el.currentSrc || el.getAttribute('src') || '').slice(0, 160) });
      }
      if (['button', 'a', 'input', 'select', 'textarea'].includes(tag) && !(tag === 'input' && el.type === 'hidden') && !(tag === 'a' && !el.hasAttribute('href'))) {
        if (!name(el) && unlabeledControls.length < maxIssues) {
          unlabeledControls.push({ ref: ref(el), tag, id: el.id || undefined, type: el.getAttribute('type') || undefined });
        }
      }
      const hasOwnText = Array.from(el.childNodes || []).some(n => n.nodeType === 3 && normalize(n.textContent).length > 0);
      if (hasOwnText && lowContrast.length < maxIssues) {
        const fg = parseColor(st.color);
        if (fg) {
          const bg = effectiveBg(el);
          const ratio = contrastRatio(fg, bg);
          const fs = parseFloat(st.fontSize) || 14;
          const fw = parseInt(st.fontWeight, 10) || 400;
          const isLarge = fs >= 24 || (fs >= 18.66 && fw >= 700);
          const minRatio = isLarge ? 3.0 : 4.5;
          if (ratio < minRatio) {
            lowContrast.push({ ref: ref(el), tag, id: el.id || undefined, ratio: Number(ratio.toFixed(2)), required: minRatio, text: normalize(el.textContent).slice(0, 50) });
          }
        }
      }
    }
    const duplicateIds = Array.from(idCounts.entries()).filter(([, c]) => c > 1).slice(0, maxIssues).map(([id, count]) => ({ id, count }));
    if (h1Count === 0 && lastHeading > 0 && headingOrder.length < maxIssues) {
      headingOrder.unshift({ issue: 'missing_h1' });
    }
    const counts = {
      missingLang: missingLang ? 1 : 0,
      duplicateIds: duplicateIds.length,
      positiveTabindex: positiveTabindex.length,
      headingOrder: headingOrder.length,
      missingAlt: missingAlt.length,
      unlabeledControls: unlabeledControls.length,
      lowContrast: lowContrast.length,
    };
    const penalty = counts.missingLang * 5 + counts.duplicateIds * 4 + counts.positiveTabindex * 3 + counts.headingOrder * 4 + counts.missingAlt * 5 + counts.unlabeledControls * 6 + counts.lowContrast * 4;
    return {
      url: location.href,
      score: Math.max(0, 100 - penalty),
      counts,
      issues: { missingLang, duplicateIds, positiveTabindex, headingOrder, missingAlt, unlabeledControls, lowContrast },
    };
  }

  if (operation === 'page_markdown') {
    const mainOnly = a.mainOnly !== false;
    const maxChars = Math.min(200000, Math.max(500, a.maxChars ?? 30000));
    let rootEl = document.body;
    if (mainOnly) {
      for (const sel of ['main', '[role="main"]', 'article', '.content', '#content']) {
        const hit = all(sel).find(el => visible(el) && normalize(el.innerText || el.textContent).length >= 40);
        if (hit) { rootEl = hit; break; }
      }
    }
    const SKIP_MD = new Set(['nav', 'footer', 'aside']);
    const mdNode = (node, depth = 0) => {
      if (!node) return '';
      if (node.nodeType === 3) return node.textContent.replace(/\s+/g, ' ');
      if (node.nodeType !== 1 || isOverlay(node)) return '';
      const tag = node.tagName.toLowerCase();
      if (SKIP_TAGS.has(tag)) return '';
      if (mainOnly && node !== rootEl && (SKIP_MD.has(tag) || ['navigation', 'contentinfo'].includes(node.getAttribute('role')))) return '';
      const st = getComputedStyle(node);
      if (st.display === 'none' || st.visibility === 'hidden' || st.opacity === '0' || node.getAttribute('aria-hidden') === 'true') return '';
      const childText = () => {
        const parts = [];
        if (node.shadowRoot) for (const ch of node.shadowRoot.childNodes) parts.push(mdNode(ch, depth));
        for (const ch of node.childNodes) parts.push(mdNode(ch, depth));
        return parts.join('');
      };
      if (/^h([1-6])$/.test(tag)) return `\n\n${'#'.repeat(Number(tag[1]))} ${normalize(childText())}\n\n`;
      if (tag === 'br') return '\n';
      if (tag === 'hr') return '\n\n---\n\n';
      if (tag === 'strong' || tag === 'b') { const t = normalize(childText()); return t ? `**${t}**` : ''; }
      if (tag === 'em' || tag === 'i') { const t = normalize(childText()); return t ? `*${t}*` : ''; }
      if (tag === 'code' && node.parentElement?.tagName?.toLowerCase() !== 'pre') {
        const t = node.textContent.trim();
        return t ? `\`${t}\`` : '';
      }
      if (tag === 'pre') return `\n\n\`\`\`\n${String(node.textContent || '').trim()}\n\`\`\`\n\n`;
      if (tag === 'blockquote') return `\n\n> ${normalize(childText())}\n\n`;
      if (tag === 'a' && node.hasAttribute('href')) {
        const t = normalize(childText()) || node.getAttribute('href');
        const href = node.href || node.getAttribute('href');
        return `[${t}](${href})`;
      }
      if (tag === 'img') {
        const alt = normalize(node.getAttribute('alt') || '');
        const src = node.currentSrc || node.getAttribute('src') || '';
        return src ? `![${alt}](${src})` : '';
      }
      if (tag === 'ul' || tag === 'ol') {
        const items = Array.from(node.children || []).filter(c => c.tagName?.toLowerCase() === 'li');
        return '\n\n' + items.map((li, i) => `${'  '.repeat(depth)}${tag === 'ol' ? `${i + 1}.` : '-'} ${normalize(mdNode(li, depth + 1))}`).join('\n') + '\n\n';
      }
      if (tag === 'table') {
        const trs = Array.from(node.querySelectorAll('tr'));
        if (!trs.length) return '';
        const rows = trs.map(tr => Array.from(tr.querySelectorAll('th,td')).map(c => normalize(c.textContent).replace(/\|/g, '\\|')));
        const cols = Math.max(...rows.map(r => r.length));
        const pad = r => Array.from({ length: cols }, (_, i) => r[i] ?? '').join(' | ');
        const lines = [`| ${pad(rows[0])} |`, `| ${Array.from({ length: cols }, () => '---').join(' | ')} |`];
        for (const r of rows.slice(1)) lines.push(`| ${pad(r)} |`);
        return `\n\n${lines.join('\n')}\n\n`;
      }
      if (['p', 'div', 'section', 'article', 'li'].includes(tag)) {
        const t = childText().replace(/[^\S\n]+/g, ' ').trim();
        return t ? (tag === 'li' ? t : `\n\n${t}\n\n`) : '';
      }
      return childText();
    };
    let md = mdNode(rootEl).replace(/\n{3,}/g, '\n\n').trim();
    let truncated = false;
    const fullLen = md.length;
    if (md.length > maxChars) {
      let cut = md.lastIndexOf('\n', maxChars);
      if (cut <= 0) cut = maxChars;
      md = md.slice(0, cut) + `\n\n[output truncated at ${cut} of ${fullLen} characters]`;
      truncated = true;
    }
    return { title: document.title, url: location.href, truncated, length: fullLen, markdown: md };
  }

  if (operation === 'settle_probe') {
    const root = document.documentElement || document.body;
    let st = window.__maxSettleProbe;
    if (!st) {
      st = { mutations: 0, layoutDelta: 0, obs: null };
      if (typeof MutationObserver !== 'undefined' && root) {
        try {
          st.obs = new MutationObserver(list => {
            st.mutations += list.length;
            for (const rec of list) {
              if (rec.type === 'childList' && (rec.addedNodes?.length || rec.removedNodes?.length)) st.layoutDelta += 1;
              else if (rec.type === 'attributes' && /^(class|style|hidden|open|disabled)$/.test(rec.attributeName || '')) st.layoutDelta += 1;
            }
          });
          st.obs.observe(root, { childList: true, subtree: true, attributes: true, characterData: true });
        } catch {}
      }
      window.__maxSettleProbe = st;
    }
    const res = a.reset ? { mutations: 0, layoutDelta: 0 } : { mutations: st.mutations, layoutDelta: st.layoutDelta };
    st.mutations = 0;
    st.layoutDelta = 0;
    return res;
  }

  if (operation === 'observe_quiet') {
    const targetNode = a.selector ? one({ selector: a.selector }) : (document.body || document.documentElement);
    const quietMs = Math.min(10000, Math.max(50, a.quietMs ?? 300));
    const timeoutMs = Math.min(30000, Math.max(quietMs, a.timeoutMs ?? 10000));
    if (typeof MutationObserver === 'undefined' || !targetNode) {
      await tick(quietMs);
      return { settled: true, quietMs, mutations: 0 };
    }
    return await new Promise((resolve, reject) => {
      let mutations = 0;
      let quietTimer = null;
      let maxTimer = null;
      let settled = false;
      const obs = new MutationObserver(list => {
        mutations += list.length;
        clearTimeout(quietTimer);
        quietTimer = setTimeout(() => finish(true), quietMs);
      });
      const finish = ok => {
        if (settled) return;
        settled = true;
        obs.disconnect();
        clearTimeout(quietTimer);
        clearTimeout(maxTimer);
        if (ok) resolve({ settled: true, quietMs, mutations });
        else reject(Error('Timed out waiting for DOM quiet period'));
      };
      obs.observe(targetNode, { childList: true, subtree: true, attributes: true, characterData: true });
      quietTimer = setTimeout(() => finish(true), quietMs);
      maxTimer = setTimeout(() => finish(false), timeoutMs);
    });
  }

  if (operation === 'detect_breakpoints') {
    const bpSet = new Set();
    const rx = /(?:min|max)-width\s*:\s*([\d.]+)\s*(px|em|rem)/gi;
    const scanRuleList = rules => {
      if (!rules) return;
      for (const rule of rules) {
        if (rule.type === 4 || rule.media?.mediaText) {
          const mt = rule.media?.mediaText || rule.conditionText || '';
          rx.lastIndex = 0;
          let m;
          while ((m = rx.exec(mt)) !== null) {
            const raw = parseFloat(m[1]);
            const unit = m[2].toLowerCase();
            const px = Math.round(unit === 'px' ? raw : raw * 16);
            if (px >= 280 && px <= 2560) bpSet.add(px);
          }
          if (rule.cssRules) scanRuleList(rule.cssRules);
        } else if (rule.type === 3 && rule.styleSheet) {
          try { scanRuleList(rule.styleSheet.cssRules); } catch {}
        } else if (rule.cssRules) {
          scanRuleList(rule.cssRules);
        }
      }
    };
    for (const sheet of Array.from(document.styleSheets || [])) {
      try {
        if (sheet.media?.mediaText) {
          rx.lastIndex = 0;
          let m;
          while ((m = rx.exec(sheet.media.mediaText)) !== null) {
            const raw = parseFloat(m[1]);
            const unit = m[2].toLowerCase();
            const px = Math.round(unit === 'px' ? raw : raw * 16);
            if (px >= 280 && px <= 2560) bpSet.add(px);
          }
        }
        scanRuleList(sheet.cssRules);
      } catch {}
    }
    const vpMeta = document.querySelector('meta[name="viewport"]')?.getAttribute('content') || '';
    const detectedBreakpoints = Array.from(bpSet).sort((x, y) => x - y);
    return {
      url: location.href,
      origin: location.origin,
      pathname: location.pathname + location.search,
      hasViewportMeta: !!vpMeta,
      viewportMeta: vpMeta || null,
      detectedBreakpoints,
      hints: {
        hasNav: !!document.querySelector('nav, [role="navigation"]'),
        hasTable: !!document.querySelector('table, [role="grid"]'),
        hasGrid: !!document.querySelector('[class*="grid"], [class*="catalog"], [class*="cards"]'),
        docHeight: document.documentElement?.scrollHeight || 0,
      },
    };
  }

  if (operation === 'responsive_grid_mount' || operation === 'responsive_grid_audit' ||
      operation === 'responsive_grid_navigate' || operation === 'responsive_grid_scroll' ||
      operation === 'responsive_grid_update' || operation === 'responsive_grid_close') {
    const vpKey = vp => `${vp.name || vp.width}x${vp.height}`;
    const resolveSameOriginUrl = rawPath => {
      const origin = location.origin;
      if (!rawPath) return (location.pathname || '/') + (location.search || '');
      const trimmed = String(rawPath).trim();
      if (/^https?:/i.test(trimmed) || trimmed.startsWith('//')) {
        const u = new URL(trimmed, origin);
        if (u.origin !== origin) throw Error(`Cross-origin URL "${u.origin}" cannot be opened inside same-origin grid (${origin})`);
        return u.pathname + u.search + u.hash;
      }
      if (/^[a-z][a-z0-9+.-]*:/i.test(trimmed)) {
        throw Error('Invalid scheme in same-origin grid URL');
      }
      return trimmed.startsWith('/') ? trimmed : '/' + trimmed;
    };

    const getFrameAccess = entry => {
      try {
        const f = entry.iframe;
        const win = f.contentWindow;
        const doc = f.contentDocument || win?.document;
        if (!doc || !doc.documentElement) return { blocked: true, reason: 'No document access' };
        const href = String(doc.location?.href || '');
        if (!href || href.startsWith('chrome-error://') || (href === 'about:blank' && /^https?:/i.test(entry.targetUrl || ''))) {
          return { blocked: true, reason: href ? `Blocked (${href})` : 'Empty document' };
        }
        return { blocked: false, doc, win, href };
      } catch (e) {
        return { blocked: true, reason: String(e?.message || e) };
      }
    };

    const waitGridFrames = async (grid, waitMs = 450, loadTimeoutMs = 10000) => {
      const timeout = Math.min(12000, Math.max(1000, loadTimeoutMs));
      await Promise.all(grid.entries.map(entry => entry.loadPromise || Promise.resolve()));
      await Promise.all(grid.entries.map(async entry => {
        const acc = getFrameAccess(entry);
        entry.blocked = acc.blocked;
        entry.blockReason = acc.reason || null;
        if (!acc.blocked) {
          try {
            if (acc.doc.fonts?.ready) {
              await Promise.race([acc.doc.fonts.ready, tick(1200)]);
            }
          } catch {}
          const cw = acc.doc.documentElement?.clientWidth;
          if (cw && cw < entry.vp.width) {
            entry.iframe.style.width = `${entry.vp.width + (entry.vp.width - cw)}px`;
          }
          if (entry.badge) {
            entry.badge.textContent = 'Ready';
            entry.badge.className = 'mrw-badge';
          }
        } else if (entry.badge) {
          entry.badge.textContent = 'Blocked';
          entry.badge.className = 'mrw-badge err';
        }
      }));
      if (waitMs > 0) await tick(Math.min(waitMs, 5000));
      const allBlocked = grid.entries.length > 0 && grid.entries.every(e => e.blocked);
      grid.blockedByFramePolicy = allBlocked;
      return {
        timeoutUsed: timeout,
        blockedByFramePolicy: allBlocked,
        frames: grid.entries.map(e => ({
          name: e.vp.name,
          width: e.vp.width,
          height: e.vp.height,
          mobile: !!e.vp.mobile,
          blocked: !!e.blocked,
          ...(e.blockReason ? { reason: e.blockReason } : {}),
        })),
      };
    };

    const computeScaleForRows = (rows, availW, availH) => {
      const rowWidths = rows.map(r => r.reduce((s, vp) => s + vp.width + 16, 0));
      const rowScalesW = rows.map((r, i) => (availW - 14 * Math.max(0, r.length - 1)) / Math.max(1, rowWidths[i]));
      const kW = Math.min(1, ...rowScalesW);
      const headerAndGapsH = rows.length * 26 + Math.max(0, rows.length - 1) * 14;
      const sumRowH = rows.reduce((s, r) => s + Math.max(...r.map(vp => vp.height)), 0);
      const kH = Math.min(1, (availH - headerAndGapsH) / Math.max(1, sumRowH));
      const k = Math.max(0.12, Math.min(1, Math.floor(Math.min(kW, kH) * 1000) / 1000));
      const minW = Math.min(...rowWidths);
      const maxW = Math.max(...rowWidths);
      const balance = maxW > 0 ? minW / maxW : 1;
      return { k, balance };
    };

    const computeGridLayout = grid => {
      const active = grid.viewports.filter(vp => !grid.disabledKeys.has(vpKey(vp))).slice().sort((a, b) => a.width - b.width);
      if (!active.length) return { scale: 0.5, rows: [] };
      const barH = grid.bar?.offsetHeight || 48;
      const availW = Math.max(320, window.innerWidth - 28);
      const availH = Math.max(300, window.innerHeight - barH - 28);

      if (grid.scale > 0) {
        if (grid.fit === 'page') {
          const rows = [];
          let cur = [];
          let curW = 0;
          for (const vp of active) {
            const needW = (vp.width + 16) * grid.scale + (cur.length ? 14 : 0);
            if (cur.length && curW + needW > availW) {
              rows.push(cur);
              cur = [vp];
              curW = (vp.width + 16) * grid.scale;
            } else {
              cur.push(vp);
              curW += needW;
            }
          }
          if (cur.length) rows.push(cur);
          return { scale: grid.scale, rows };
        }
        return { scale: grid.scale, rows: [active] };
      }

      if (grid.fit === 'width') {
        const totalW = active.reduce((s, vp) => s + vp.width + 16, 0);
        const k = Math.max(0.12, Math.min(1, Math.floor(((availW - 14 * Math.max(0, active.length - 1)) / Math.max(1, totalW)) * 1000) / 1000));
        return { scale: k, rows: [active] };
      }

      if (grid.fit === 'height') {
        const maxH = Math.max(...active.map(vp => vp.height));
        const k = Math.max(0.12, Math.min(1, Math.floor(((availH - 26) / Math.max(1, maxH)) * 1000) / 1000));
        return { scale: k, rows: [active] };
      }

      // fit === 'page': 2D multi-row partition maximizing uniform viewport scale
      const candidates = [[active]];
      for (let i = 1; i < active.length; i++) {
        candidates.push([active.slice(0, i), active.slice(i)]);
      }
      if (active.length >= 4) {
        for (let i = 1; i < active.length - 1; i++) {
          for (let j = i + 1; j < active.length; j++) {
            candidates.push([active.slice(0, i), active.slice(i, j), active.slice(j)]);
          }
        }
      }
      let best = { k: 0, balance: 0, rows: [active] };
      for (const rows of candidates) {
        const { k, balance } = computeScaleForRows(rows, availW, availH);
        if (k > best.k + 0.005 || (Math.abs(k - best.k) <= 0.005 && balance > best.balance)) {
          best = { k, balance, rows };
        }
      }
      return { scale: best.k, rows: best.rows };
    };

    const renderGridFrames = grid => {
      if (!grid.wrap) return;
      grid.wrap.textContent = '';
      grid.entries = [];
      const layout = computeGridLayout(grid);
      const k = layout.scale;
      grid.currentScale = k;
      grid.currentRows = layout.rows;
      if (grid.scaleValEl) {
        grid.scaleValEl.textContent = grid.scale > 0 ? `${Math.round(grid.scale * 100)}%` : `auto ${Math.round(k * 100)}%`;
      }
      if (grid.fitBtn) {
        grid.fitBtn.className = 'mrw-btn' + (grid.scale === 0 ? ' on' : '');
        grid.fitBtn.textContent = grid.fit === 'page' ? 'Fit page' : (grid.fit === 'width' ? 'Fit row' : 'Fit height');
      }
      const url = grid.origin + grid.currentPage;
      for (const rowVps of layout.rows) {
        const rowEl = document.createElement('div');
        rowEl.className = 'mrw-row';
        for (const vp of rowVps) {
          const cell = document.createElement('div');
          cell.className = 'mrw-cell';

          const cap = document.createElement('div');
          cap.className = 'mrw-cap';
          const titleWrap = document.createElement('span');
          titleWrap.className = 'mrw-title';
          titleWrap.textContent = `${vp.name} · ${vp.width}×${vp.height}`;
          const rightWrap = document.createElement('span');
          rightWrap.className = 'mrw-cap-right';
          const badge = document.createElement('span');
          badge.className = 'mrw-badge';
          badge.textContent = 'Loading…';
          const openLink = document.createElement('a');
          openLink.className = 'mrw-ext';
          openLink.href = url;
          openLink.target = '_blank';
          openLink.rel = 'noopener noreferrer';
          openLink.textContent = '↗';
          rightWrap.append(badge, openLink);
          cap.append(titleWrap, rightWrap);

          const box = document.createElement('div');
          box.className = 'mrw-box';
          box.style.width = `${Math.max(40, Math.round(vp.width * k))}px`;
          box.style.height = `${Math.max(40, Math.round(vp.height * k))}px`;

          const f = document.createElement('iframe');
          f.className = 'mrw-frame';
          f.style.width = `${vp.width}px`;
          f.style.height = `${vp.height}px`;
          f.style.transform = `scale(${k})`;
          f.setAttribute('data-vp-width', String(vp.width));

          const entry = { key: vpKey(vp), vp, cell, box, iframe: f, badge, targetUrl: url, blocked: false, loadPromise: null };
          entry.loadPromise = new Promise(resolve => {
            let done = false;
            const finish = () => {
              if (done) return;
              done = true;
              clearTimeout(timer);
              resolve();
            };
            const timer = setTimeout(finish, Math.min(12000, grid.loadTimeoutMs || 10000));
            f.addEventListener('load', () => {
              try {
                const doc = f.contentDocument;
                const win = f.contentWindow;
                const cw = doc?.documentElement?.clientWidth;
                if (cw && cw < vp.width) f.style.width = `${vp.width + (vp.width - cw)}px`;
                if (win && !win.__mrwScrollBound) {
                  win.__mrwScrollBound = true;
                  win.addEventListener('scroll', () => {
                    if (!grid.syncScroll || grid._syncingScroll) return;
                    const de = doc.documentElement;
                    const maxS = Math.max(1, (de.scrollHeight || 0) - win.innerHeight);
                    const ratio = Math.max(0, Math.min(1, win.scrollY / maxS));
                    grid._syncingScroll = true;
                    try {
                      for (const other of grid.entries) {
                        if (other === entry || other.blocked) continue;
                        try {
                          const oWin = other.iframe.contentWindow;
                          const oDoc = other.iframe.contentDocument;
                          if (!oWin || !oDoc?.documentElement) continue;
                          const oMax = Math.max(0, oDoc.documentElement.scrollHeight - oWin.innerHeight);
                          oWin.scrollTo({ left: 0, top: Math.round(oMax * ratio), behavior: 'instant' });
                        } catch {}
                      }
                    } finally {
                      clearTimeout(grid._syncTimer);
                      grid._syncTimer = setTimeout(() => { grid._syncingScroll = false; }, 25);
                    }
                  }, { passive: true });
                }
              } catch {}
              finish();
            }, { once: true });
            f.addEventListener('error', finish, { once: true });
          });

          f.src = url;
          box.appendChild(f);
          cell.append(cap, box);
          rowEl.appendChild(cell);
          grid.entries.push(entry);
        }
        grid.wrap.appendChild(rowEl);
      }
    };

    const runGridAudit = (grid, maxIssues = 25) => {
      const viewportsReport = [];
      const cleanViewports = [];
      const failingViewports = [];
      let totalIssues = 0;
      let auditedCount = 0;
      let blockedCount = 0;
      for (const entry of grid.entries) {
        const acc = getFrameAccess(entry);
        entry.blocked = acc.blocked;
        if (acc.blocked) {
          blockedCount++;
          if (entry.badge) {
            entry.badge.textContent = 'Blocked';
            entry.badge.className = 'mrw-badge err';
          }
          viewportsReport.push({
            name: entry.vp.name,
            width: entry.vp.width,
            height: entry.vp.height,
            mobile: !!entry.vp.mobile,
            blocked: true,
            reason: acc.reason || 'Blocked by frame policy',
          });
          continue;
        }
        auditedCount++;
        const minTouchTarget = entry.vp.width <= 480 ? 32 : 24;
        const rep = auditDocumentLayout(acc.doc, acc.win, { maxIssues, minTouchTarget, includeSelector: true });
        const issueSum = Object.values(rep.counts).reduce((s, n) => s + n, 0) + (rep.hasHorizontalOverflow && rep.counts.overflow === 0 ? 1 : 0);
        totalIssues += issueSum;
        if (issueSum === 0 && !rep.hasHorizontalOverflow) {
          cleanViewports.push(entry.vp.name);
          if (entry.badge) {
            entry.badge.textContent = 'OK';
            entry.badge.className = 'mrw-badge ok';
          }
        } else {
          failingViewports.push(entry.vp.name);
          const severe = rep.hasHorizontalOverflow || rep.counts.overflow > 0 || rep.counts.brokenImages > 0 || rep.counts.overlappingInteractive > 0;
          if (entry.badge) {
            entry.badge.textContent = `⚠ ${issueSum}`;
            entry.badge.className = severe ? 'mrw-badge err' : 'mrw-badge warn';
          }
        }
        viewportsReport.push({
          name: entry.vp.name,
          width: entry.vp.width,
          height: entry.vp.height,
          mobile: !!entry.vp.mobile,
          blocked: false,
          hasHorizontalOverflow: rep.hasHorizontalOverflow,
          scrollWidth: rep.scrollWidth,
          scrollHeight: rep.scrollHeight,
          issueCount: issueSum,
          counts: rep.counts,
          issues: rep.issues,
        });
      }
      return {
        workspaceId: grid.workspaceId,
        mode: 'grid',
        url: grid.origin + grid.currentPage,
        currentPage: grid.currentPage,
        totalViewports: grid.entries.length,
        auditedViewports: auditedCount,
        blockedViewports: blockedCount,
        totalIssues,
        cleanViewports,
        failingViewports,
        viewports: viewportsReport,
      };
    };

    const renderToolbarControls = grid => {
      if (!grid.pagesGroup || !grid.widthsGroup) return;
      grid.pagesGroup.textContent = '';
      const pLbl = document.createElement('b');
      pLbl.textContent = 'Page';
      grid.pagesGroup.appendChild(pLbl);
      for (const p of grid.pages) {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'mrw-btn' + (p === grid.currentPage ? ' on' : '');
        b.textContent = p;
        b.addEventListener('click', () => {
          grid.currentPage = p;
          renderToolbarControls(grid);
          renderGridFrames(grid);
          waitGridFrames(grid, grid.waitMs).then(() => runGridAudit(grid));
        });
        grid.pagesGroup.appendChild(b);
      }
      grid.widthsGroup.textContent = '';
      const wLbl = document.createElement('b');
      wLbl.textContent = 'Viewports';
      grid.widthsGroup.appendChild(wLbl);
      for (const vp of grid.viewports) {
        const k = vpKey(vp);
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'mrw-btn' + (!grid.disabledKeys.has(k) ? ' on' : '');
        b.textContent = `${vp.name} (${vp.width})`;
        b.addEventListener('click', () => {
          if (grid.disabledKeys.has(k)) grid.disabledKeys.delete(k);
          else if (grid.viewports.length - grid.disabledKeys.size > 1) grid.disabledKeys.add(k);
          renderToolbarControls(grid);
          renderGridFrames(grid);
          waitGridFrames(grid, grid.waitMs).then(() => runGridAudit(grid));
        });
        grid.widthsGroup.appendChild(b);
      }
    };

    const unmountGrid = () => {
      const existing = globalThis.__maxResponsiveGrid;
      if (existing?.resizeHandler) {
        try { window.removeEventListener('resize', existing.resizeHandler); } catch {}
      }
      if (existing?._syncTimer) clearTimeout(existing._syncTimer);
      const prevRoot = document.getElementById('max-rw-root');
      if (prevRoot) prevRoot.remove();
      document.documentElement?.classList?.remove('max-rw-active');
      if (existing && 'originalTitle' in existing) {
        try { document.title = existing.originalTitle; } catch {}
      }
      delete globalThis.__maxResponsiveGrid;
    };

    if (operation === 'responsive_grid_close') {
      unmountGrid();
      return { closed: true };
    }

    if (operation === 'responsive_grid_mount') {
      unmountGrid();
      const pagesRaw = Array.isArray(a.pages) && a.pages.length ? a.pages : [location.pathname + location.search];
      const pages = Array.from(new Set(pagesRaw.map(resolveSameOriginUrl)));
      const viewports = Array.isArray(a.viewports) && a.viewports.length
        ? a.viewports
        : [{ name: 'Mobile', width: 375, height: 812, mobile: true }, { name: 'Tablet', width: 768, height: 1024, mobile: false }, { name: 'Desktop', width: 1440, height: 900, mobile: false }];
      const grid = {
        workspaceId: a.workspaceId || 'rw-1',
        origin: location.origin,
        originalHref: location.href,
        originalTitle: document.title,
        pages,
        currentPage: pages[0],
        viewports,
        disabledKeys: new Set(),
        fit: ['page', 'width', 'height'].includes(a.fit) ? a.fit : 'page',
        scale: typeof a.scale === 'number' && a.scale > 0 ? a.scale : 0,
        syncScroll: a.syncScroll !== false,
        waitMs: a.waitMs ?? 500,
        loadTimeoutMs: a.loadTimeoutMs ?? 10000,
        entries: [],
        blockedByFramePolicy: false,
      };
      globalThis.__maxResponsiveGrid = grid;

      const root = document.createElement('div');
      root.id = 'max-rw-root';
      root.setAttribute('data-max-browser-overlay', '1');

      const bar = document.createElement('div');
      bar.className = 'mrw-bar';

      const brand = document.createElement('span');
      brand.className = 'mrw-brand';
      brand.textContent = `Max Responsive · ${location.host}`;

      const pagesGroup = document.createElement('div');
      pagesGroup.className = 'mrw-group';
      const widthsGroup = document.createElement('div');
      widthsGroup.className = 'mrw-group';

      const scaleGroup = document.createElement('div');
      scaleGroup.className = 'mrw-group';
      const scaleLabel = document.createElement('b');
      scaleLabel.textContent = 'Scale';
      const scaleInput = document.createElement('input');
      scaleInput.type = 'range';
      scaleInput.min = '0';
      scaleInput.max = '100';
      scaleInput.value = String(grid.scale > 0 ? Math.round(grid.scale * 100) : 0);
      const scaleVal = document.createElement('span');
      scaleVal.className = 'mrw-scale-val';
      const fitBtn = document.createElement('button');
      fitBtn.type = 'button';
      fitBtn.className = 'mrw-btn';
      scaleGroup.append(scaleLabel, scaleInput, scaleVal, fitBtn);

      const urlGroup = document.createElement('div');
      urlGroup.className = 'mrw-group';
      const pathInput = document.createElement('input');
      pathInput.type = 'text';
      pathInput.className = 'mrw-input';
      pathInput.placeholder = '/path';
      pathInput.size = 14;
      const goBtn = document.createElement('button');
      goBtn.type = 'button';
      goBtn.className = 'mrw-btn';
      goBtn.textContent = 'Go';
      const widthInput = document.createElement('input');
      widthInput.type = 'number';
      widthInput.className = 'mrw-input';
      widthInput.placeholder = '+ px';
      widthInput.min = '280';
      widthInput.max = '3840';
      widthInput.style.width = '72px';
      const addWidthBtn = document.createElement('button');
      addWidthBtn.type = 'button';
      addWidthBtn.className = 'mrw-btn';
      addWidthBtn.textContent = '+';
      urlGroup.append(pathInput, goBtn, widthInput, addWidthBtn);

      const syncBtn = document.createElement('button');
      syncBtn.type = 'button';
      syncBtn.className = 'mrw-btn' + (grid.syncScroll ? ' on' : '');
      syncBtn.textContent = 'Sync scroll';

      const auditBtn = document.createElement('button');
      auditBtn.type = 'button';
      auditBtn.className = 'mrw-btn';
      auditBtn.textContent = 'Audit';

      const reloadBtn = document.createElement('button');
      reloadBtn.type = 'button';
      reloadBtn.className = 'mrw-btn';
      reloadBtn.textContent = 'Reload';

      const closeBtn = document.createElement('button');
      closeBtn.type = 'button';
      closeBtn.className = 'mrw-btn';
      closeBtn.textContent = 'Close';

      bar.append(brand, pagesGroup, widthsGroup, scaleGroup, urlGroup, syncBtn, auditBtn, reloadBtn, closeBtn);

      const wrap = document.createElement('div');
      wrap.className = 'mrw-wrap';
      root.append(bar, wrap);

      grid.root = root;
      grid.bar = bar;
      grid.wrap = wrap;
      grid.pagesGroup = pagesGroup;
      grid.widthsGroup = widthsGroup;
      grid.scaleInput = scaleInput;
      grid.scaleValEl = scaleVal;
      grid.fitBtn = fitBtn;

      scaleInput.addEventListener('input', e => {
        const pct = Number(e.target.value);
        grid.scale = pct > 0 ? pct / 100 : 0;
        renderGridFrames(grid);
        waitGridFrames(grid, 150).catch(() => {});
      });
      fitBtn.addEventListener('click', () => {
        const order = ['page', 'width', 'height'];
        grid.fit = order[(order.indexOf(grid.fit) + 1) % order.length];
        grid.scale = 0;
        scaleInput.value = '0';
        renderGridFrames(grid);
        waitGridFrames(grid, 150).catch(() => {});
      });
      syncBtn.addEventListener('click', () => {
        grid.syncScroll = !grid.syncScroll;
        syncBtn.className = 'mrw-btn' + (grid.syncScroll ? ' on' : '');
      });
      auditBtn.addEventListener('click', () => runGridAudit(grid));
      reloadBtn.addEventListener('click', () => {
        renderGridFrames(grid);
        waitGridFrames(grid, grid.waitMs).then(() => runGridAudit(grid)).catch(() => {});
      });
      closeBtn.addEventListener('click', unmountGrid);
      goBtn.addEventListener('click', () => {
        const nextP = pathInput.value.trim();
        if (!nextP) return;
        try {
          const normP = resolveSameOriginUrl(nextP);
          if (!grid.pages.includes(normP)) grid.pages.push(normP);
          grid.currentPage = normP;
          pathInput.value = '';
          renderToolbarControls(grid);
          renderGridFrames(grid);
          waitGridFrames(grid, grid.waitMs).then(() => runGridAudit(grid)).catch(() => {});
        } catch {}
      });
      addWidthBtn.addEventListener('click', () => {
        const w = Math.round(Number(widthInput.value));
        if (!Number.isFinite(w) || w < 280 || w > 3840) return;
        const vp = { name: `${w}px`, width: w, height: w <= 480 ? 812 : 900, mobile: w < 600 };
        if (!grid.viewports.some(v => v.width === vp.width && v.height === vp.height)) {
          grid.viewports.push(vp);
        }
        grid.disabledKeys.delete(vpKey(vp));
        widthInput.value = '';
        renderToolbarControls(grid);
        renderGridFrames(grid);
        waitGridFrames(grid, grid.waitMs).then(() => runGridAudit(grid)).catch(() => {});
      });

      grid.resizeHandler = () => {
        if (grid.scale === 0) {
          const barH = grid.bar?.offsetHeight || 48;
          const availW = Math.max(320, window.innerWidth - 28);
          const availH = Math.max(300, window.innerHeight - barH - 28);
          const rows = grid.currentRows?.length ? grid.currentRows : [grid.entries.map(e => e.vp)];
          const k = grid.fit === 'height'
            ? Math.max(0.12, Math.min(1, Math.floor(((availH - 26) / Math.max(1, Math.max(...rows.flat().map(v => v.height)))) * 1000) / 1000))
            : computeScaleForRows(rows, availW, availH).k;
          grid.currentScale = k;
          for (const e of grid.entries) {
            e.box.style.width = `${Math.max(40, Math.round(e.vp.width * k))}px`;
            e.box.style.height = `${Math.max(40, Math.round(e.vp.height * k))}px`;
            e.iframe.style.transform = `scale(${k})`;
          }
          if (grid.scaleValEl) grid.scaleValEl.textContent = `auto ${Math.round(k * 100)}%`;
        }
      };
      window.addEventListener('resize', grid.resizeHandler);

      document.documentElement?.classList?.add('max-rw-active');
      (document.body || document.documentElement).appendChild(root);
      try { document.title = `Responsive · ${location.host}`; } catch {}

      renderToolbarControls(grid);
      renderGridFrames(grid);
      const loaded = await waitGridFrames(grid, grid.waitMs, grid.loadTimeoutMs);
      return {
        mounted: true,
        workspaceId: grid.workspaceId,
        origin: grid.origin,
        currentPage: grid.currentPage,
        pages: grid.pages,
        fit: grid.fit,
        rows: grid.currentRows?.length || 1,
        scale: Number((grid.currentScale || 1).toFixed(3)),
        syncScroll: grid.syncScroll,
        ...loaded,
      };
    }

    const grid = globalThis.__maxResponsiveGrid;
    if (!grid) throw Error('No responsive grid is mounted on this tab; call responsive_workspace open first');

    if (operation === 'responsive_grid_audit') {
      return runGridAudit(grid, a.maxIssues ?? 25);
    }

    if (operation === 'responsive_grid_navigate') {
      const nextP = resolveSameOriginUrl(a.path || a.url);
      if (!grid.pages.includes(nextP)) grid.pages.push(nextP);
      grid.currentPage = nextP;
      renderToolbarControls(grid);
      renderGridFrames(grid);
      const loaded = await waitGridFrames(grid, a.waitMs ?? grid.waitMs, a.loadTimeoutMs ?? grid.loadTimeoutMs);
      return {
        workspaceId: grid.workspaceId,
        currentPage: grid.currentPage,
        url: grid.origin + grid.currentPage,
        pages: grid.pages,
        ...loaded,
      };
    }

    if (operation === 'responsive_grid_scroll') {
      const positions = [];
      const prevSync = grid.syncScroll;
      grid.syncScroll = false;
      try {
        for (const entry of grid.entries) {
          const acc = getFrameAccess(entry);
          if (acc.blocked) {
            positions.push({ name: entry.vp.name, width: entry.vp.width, blocked: true });
            continue;
          }
          const de = acc.doc.documentElement;
          const maxScrollY = Math.max(0, (de?.scrollHeight || 0) - (acc.win?.innerHeight || entry.vp.height));
          let targetY = 0;
          if (typeof a.percent === 'number') {
            targetY = Math.round(maxScrollY * Math.max(0, Math.min(100, a.percent)) / 100);
          } else if (typeof a.y === 'number') {
            targetY = Math.max(0, Math.min(maxScrollY, Math.round(a.y)));
          }
          if (acc.win.scrollTo) {
            try { acc.win.scrollTo({ left: 0, top: targetY, behavior: 'instant' }); }
            catch { acc.win.scrollTo(0, targetY); }
          }
          positions.push({
            name: entry.vp.name,
            width: entry.vp.width,
            scrollY: Math.round(acc.win.scrollY ?? targetY),
            maxScrollY,
          });
        }
        await tick(80);
      } finally {
        grid.syncScroll = prevSync;
      }
      return { workspaceId: grid.workspaceId, scrolled: true, positions };
    }

    if (operation === 'responsive_grid_update') {
      let needReload = false;
      if (Array.isArray(a.viewports) && a.viewports.length) {
        grid.viewports = a.viewports;
        grid.disabledKeys.clear();
        needReload = true;
      }
      if (['page', 'width', 'height'].includes(a.fit)) {
        grid.fit = a.fit;
        needReload = true;
      }
      if (typeof a.scale === 'number') {
        grid.scale = a.scale > 0 ? a.scale : 0;
        if (grid.scaleInput) grid.scaleInput.value = String(grid.scale > 0 ? Math.round(grid.scale * 100) : 0);
        needReload = true;
      }
      if (typeof a.syncScroll === 'boolean') grid.syncScroll = a.syncScroll;
      if (typeof a.waitMs === 'number') grid.waitMs = a.waitMs;
      renderToolbarControls(grid);
      let loaded = null;
      if (needReload) {
        renderGridFrames(grid);
        loaded = await waitGridFrames(grid, grid.waitMs, grid.loadTimeoutMs);
      }
      return {
        updated: true,
        workspaceId: grid.workspaceId,
        fit: grid.fit,
        rows: grid.currentRows?.length || 1,
        scale: Number((grid.currentScale || 1).toFixed(3)),
        syncScroll: grid.syncScroll,
        viewports: grid.viewports.map(v => ({ name: v.name, width: v.width, height: v.height, mobile: !!v.mobile })),
        ...(loaded || {}),
      };
    }
  }
  if (operation === 'scroll' && !a.selector && !a.ref && a.text === undefined && !a.role && a.name === undefined) {
    const before = { x: scrollX, y: scrollY };
    window.scrollBy({ left: a.x || 0, top: a.y || 0, behavior: 'instant' });
    return { before, after: { x: scrollX, y: scrollY } };
  }

  const el = one();
  const healedMeta = state.lastHealed ? { healed: state.lastHealed } : {};
  if (operation === 'describe') return { ...describe(el), ...healedMeta };
  if (operation === 'get_styles') {
    const style = styleOf(el);
    const props = Array.isArray(a.properties) && a.properties.length ? a.properties : [
      'display', 'position', 'visibility', 'opacity', 'zIndex', 'width', 'height',
      'padding', 'margin', 'color', 'backgroundColor', 'fontSize', 'fontFamily',
      'fontWeight', 'lineHeight', 'overflow', 'overflowX', 'overflowY',
      'flexDirection', 'justifyContent', 'alignItems', 'gridTemplateColumns',
      'borderRadius', 'boxShadow', 'pointerEvents',
    ];
    const styles = {};
    for (const p of props) {
      const val = style[p] !== undefined && style[p] !== '' ? style[p] : style.getPropertyValue?.(p);
      styles[p] = val ?? '';
    }
    return { element: describe(el, style), styles };
  }
  if (operation === 'mark') { el.setAttribute('data-max-node', a.marker); return { tag: el.tagName, type: el.type, multiple: el.multiple }; }
  if (operation === 'unmark') { if (el.getAttribute('data-max-node') === a.marker) el.removeAttribute('data-max-node'); return true; }
  if (operation === 'files') return { count: el.files?.length ?? 0, files: Array.from(el.files || []).map(f => ({ name: f.name, size: f.size, type: f.type })) };
  if (operation === 'scroll') {
    if (a.intoView || (a.x === undefined && a.y === undefined)) el.scrollIntoView({ block: 'center' });
    else el.scrollBy({ left: a.x || 0, top: a.y || 0, behavior: 'instant' });
    return { element: describe(el), scrollLeft: el.scrollLeft, scrollTop: el.scrollTop };
  }

  const clickPoint = actionable(el, operation === 'click' && a.checkOcclusion !== false);
  if (operation === 'focus') { el.focus(); return { verified: el.getRootNode().activeElement === el, ...healedMeta }; }
  if (operation === 'click') {
    const before = describe(el);
    el.click();
    await tick(30);
    return {
      clicked: true,
      clickPoint,
      before,
      after: el.isConnected ? describe(el) : null,
      verified: !!a.expect,
      note: a.expect ? undefined : 'Click dispatched; supply expect to verify a page outcome',
      ...healedMeta,
    };
  }
  if (operation === 'fill') {
    if (el.readOnly) {
      throw actionError('Element is read-only', {
        reason: 'readonly',
        blockerRef: null,
        suggestedAction: 'Target is read-only; find editable field.',
      });
    }
    el.focus?.({ preventScroll: true });
    const prevValue = el.isContentEditable ? el.textContent : el.value;
    if (el.isContentEditable) {
      let allowed = true;
      if (typeof InputEvent === 'function') {
        allowed = el.dispatchEvent(new InputEvent('beforeinput', { bubbles: true, composed: true, cancelable: true, inputType: 'insertText', data: a.value })) !== false;
      }
      if (allowed) el.textContent = a.value;
      el.dispatchEvent(new InputEvent('input', { bubbles: true, composed: true, inputType: 'insertText', data: a.value }));
    } else {
      if (el.tagName === 'INPUT' && ['file', 'checkbox', 'radio', 'button', 'submit', 'reset', 'hidden'].includes(el.type)) throw Error('Use upload_files or set_checked for this input type');
      const proto = el.tagName === 'TEXTAREA' ? HTMLTextAreaElement.prototype : el.tagName === 'SELECT' ? HTMLSelectElement.prototype : HTMLInputElement.prototype;
      const setter = Object.getOwnPropertyDescriptor(proto, 'value')?.set;
      if (!setter) throw Error('Element is not editable');
      setter.call(el, a.value);
      el.dispatchEvent(new InputEvent('input', { bubbles: true, composed: true, inputType: 'insertText', data: a.value }));
    }
    el.dispatchEvent(new Event('change', { bubbles: true, composed: true }));
    await tick(16);
    const actual = el.isContentEditable ? el.textContent : el.value;
    if (actual !== a.value) {
      if (a.strict === true || (actual === prevValue && a.value !== prevValue)) {
        throw actionError('Value verification failed: page rejected or changed the value', {
          reason: 'value_rejected',
          blockerRef: null,
          suggestedAction: 'Verify mask/validator rules or input focus.',
        });
      }
      const sensitive = isSensitive(el);
      return {
        verified: true,
        formatted: true,
        requestedValue: sensitive ? '[redacted]' : a.value,
        actualValue: sensitive ? '[redacted]' : actual,
        element: describe(el),
        ...healedMeta,
      };
    }
    return { verified: true, element: describe(el), ...healedMeta };
  }
  if (operation === 'select_option') {
    if (el.tagName !== 'SELECT') throw Error('Expected select');
    const options = Array.from(el.options);
    const wanted = String(a.value);
    const normWanted = normalize(wanted);
    const match = options.find(o => o.value === wanted) ||
      options.find(o => normalize(o.textContent) === normWanted) ||
      options.find(o => normalize(o.textContent).toLowerCase() === normWanted.toLowerCase());
    if (!match) {
      const avail = isSensitive(el) ? '[redacted]' : options.slice(0, 20).map(o => `"${normalize(o.textContent)}" (value="${o.value}")`).join(', ');
      throw Error(`Option "${wanted}" not found. Available: ${avail}`);
    }
    el.value = match.value;
    el.dispatchEvent(new Event('input', { bubbles: true, composed: true }));
    el.dispatchEvent(new Event('change', { bubbles: true, composed: true }));
    await tick(16);
    if (el.value !== match.value) throw Error('Selected value verification failed');
    return { verified: true, selectedValue: match.value, selectedText: normalize(match.textContent), element: describe(el), ...healedMeta };
  }
  if (operation === 'set_checked') {
    if (el.tagName !== 'INPUT' || !['checkbox', 'radio'].includes(el.type)) throw Error('Expected checkbox or radio');
    if (el.indeterminate && el.checked === a.checked) {
      throw Error(`The checkbox is shown as mixed (indeterminate), and a click would make it ${!a.checked}. Set it to ${!a.checked} first, then ${a.checked}.`);
    }
    if (el.checked !== a.checked) el.click();
    await tick(16);
    if (el.checked !== a.checked) throw Error('Checked state verification failed');
    return { verified: true, element: describe(el), ...healedMeta };
  }
  throw Error('Unknown page operation: ' + operation);
 } catch (error) {
  return {
    __maxError: String(error.message || error),
    ...(error && error.__maxHint ? { __maxHint: error.__maxHint } : {}),
  };
 }
}
if (typeof document !== 'undefined') {
  globalThis.__maxBrowserPageOp = pageOperation;
  globalThis.__maxBrowserDomVersion = '3.0.3';
}
