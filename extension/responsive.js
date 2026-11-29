// Multi-viewport responsive testing workspace (grid mode + tiled windows mode)

const RESPONSIVE_DEVICES = {
  'mobile-s': { name: 'Mobile S', width: 320, height: 568, mobile: true, deviceScaleFactor: 2 },
  'iphone-se': { name: 'iPhone SE', width: 320, height: 568, mobile: true, deviceScaleFactor: 2 },
  'mobile': { name: 'Mobile', width: 375, height: 812, mobile: true, deviceScaleFactor: 2 },
  'iphone': { name: 'iPhone', width: 375, height: 812, mobile: true, deviceScaleFactor: 2 },
  'mobile-l': { name: 'Mobile L', width: 390, height: 844, mobile: true, deviceScaleFactor: 3 },
  'iphone-15': { name: 'iPhone 15', width: 390, height: 844, mobile: true, deviceScaleFactor: 3 },
  'phablet': { name: 'Phablet', width: 430, height: 932, mobile: true, deviceScaleFactor: 3 },
  'iphone-pro-max': { name: 'iPhone Pro Max', width: 430, height: 932, mobile: true, deviceScaleFactor: 3 },
  'tablet': { name: 'Tablet', width: 768, height: 1024, mobile: false, deviceScaleFactor: 2 },
  'ipad': { name: 'iPad', width: 768, height: 1024, mobile: false, deviceScaleFactor: 2 },
  'tablet-l': { name: 'Tablet L', width: 1024, height: 768, mobile: false, deviceScaleFactor: 2 },
  'ipad-landscape': { name: 'iPad Landscape', width: 1024, height: 768, mobile: false, deviceScaleFactor: 2 },
  'laptop': { name: 'Laptop', width: 1280, height: 800, mobile: false, deviceScaleFactor: 1 },
  'desktop': { name: 'Desktop', width: 1440, height: 900, mobile: false, deviceScaleFactor: 1 },
  'wide': { name: 'Wide', width: 1920, height: 1080, mobile: false, deviceScaleFactor: 1 },
  'fhd': { name: 'Full HD', width: 1920, height: 1080, mobile: false, deviceScaleFactor: 1 },
};

const RESPONSIVE_PRESETS = {
  core: ['mobile', 'tablet', 'desktop'],
  mobile: ['mobile-s', 'mobile', 'mobile-l', 'phablet'],
  tablet_desktop: ['tablet', 'tablet-l', 'laptop', 'desktop'],
  full: ['mobile-s', 'mobile', 'tablet', 'tablet-l', 'laptop', 'desktop'],
};

const RESPONSIVE_GRID_CSS = `
html.max-rw-active, html.max-rw-active body {
  margin: 0 !important;
  padding: 0 !important;
  width: 100% !important;
  height: 100% !important;
  overflow: hidden !important;
  background: #141824 !important;
}
html.max-rw-active body > :not(#max-rw-root) {
  display: none !important;
}
#max-rw-root {
  position: fixed !important;
  inset: 0 !important;
  z-index: 2147483640 !important;
  display: flex !important;
  flex-direction: column !important;
  background: #141824 !important;
  color: #e7ecf7 !important;
  font: 12px/1.4 system-ui, -apple-system, Segoe UI, Roboto, Arial, sans-serif !important;
  box-sizing: border-box !important;
}
#max-rw-root *, #max-rw-root *::before, #max-rw-root *::after {
  box-sizing: border-box !important;
}
#max-rw-root .mrw-bar {
  flex: none !important;
  display: flex !important;
  flex-wrap: wrap !important;
  gap: 8px !important;
  align-items: center !important;
  padding: 8px 12px !important;
  background: #0d111a !important;
  border-bottom: 1px solid #263044 !important;
}
#max-rw-root .mrw-brand {
  font-weight: 700 !important;
  color: #93c5fd !important;
  letter-spacing: 0.2px !important;
  margin-right: 4px !important;
}
#max-rw-root .mrw-group {
  display: flex !important;
  gap: 4px !important;
  flex-wrap: wrap !important;
  align-items: center !important;
}
#max-rw-root .mrw-group b {
  color: #8f9bb6 !important;
  font-weight: 600 !important;
  margin-right: 2px !important;
}
#max-rw-root .mrw-btn, #max-rw-root .mrw-input {
  font: inherit !important;
  background: #1d2436 !important;
  color: #e7ecf7 !important;
  border: 1px solid #33405c !important;
  border-radius: 6px !important;
  padding: 4px 8px !important;
  line-height: 1.25 !important;
}
#max-rw-root .mrw-btn {
  cursor: pointer !important;
}
#max-rw-root .mrw-btn:hover {
  border-color: #6085df !important;
}
#max-rw-root .mrw-btn.on {
  background: #2563eb !important;
  border-color: #3b82f6 !important;
  color: #ffffff !important;
}
#max-rw-root .mrw-scale-val {
  color: #cbd5e1 !important;
  min-width: 56px !important;
  display: inline-block !important;
}
#max-rw-root .mrw-wrap {
  flex: 1 1 auto !important;
  min-height: 0 !important;
  display: flex !important;
  flex-direction: column !important;
  gap: 14px !important;
  padding: 12px 14px !important;
  align-items: stretch !important;
  overflow: auto !important;
}
#max-rw-root .mrw-row {
  display: flex !important;
  flex-wrap: nowrap !important;
  gap: 14px !important;
  align-items: flex-start !important;
  justify-content: flex-start !important;
}
#max-rw-root .mrw-cell {
  flex: none !important;
  display: flex !important;
  flex-direction: column !important;
  gap: 6px !important;
}
#max-rw-root .mrw-cap {
  display: flex !important;
  justify-content: space-between !important;
  align-items: center !important;
  gap: 8px !important;
  color: #cbd5e1 !important;
  font-size: 12px !important;
}
#max-rw-root .mrw-title {
  font-weight: 600 !important;
  white-space: nowrap !important;
}
#max-rw-root .mrw-cap-right {
  display: flex !important;
  align-items: center !important;
  gap: 6px !important;
}
#max-rw-root .mrw-badge {
  padding: 1px 6px !important;
  border-radius: 999px !important;
  font-size: 11px !important;
  font-weight: 600 !important;
  background: #263044 !important;
  color: #cbd5e1 !important;
}
#max-rw-root .mrw-badge.ok {
  background: #064e3b !important;
  color: #6ee7b7 !important;
}
#max-rw-root .mrw-badge.warn {
  background: #78350f !important;
  color: #fde68a !important;
}
#max-rw-root .mrw-badge.err {
  background: #7f1d1d !important;
  color: #fecaca !important;
}
#max-rw-root .mrw-ext {
  color: #7fa6ff !important;
  text-decoration: none !important;
  font-weight: 700 !important;
}
#max-rw-root .mrw-box {
  overflow: hidden !important;
  border-radius: 8px !important;
  border: 1px solid #2e3950 !important;
  background: #ffffff !important;
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.45) !important;
}
#max-rw-root .mrw-frame {
  display: block !important;
  background: #ffffff !important;
  border: 0 !important;
  transform-origin: 0 0 !important;
}
`;

const responsiveWorkspaces = new Map();
let lastResponsiveWorkspaceId = null;
let responsiveWsSeq = 1;

function normalizeViewportSpec(item, defaultHeight = null) {
  const clampedH = defaultHeight !== null && Number.isFinite(Number(defaultHeight))
    ? Math.max(320, Math.min(3840, Math.round(Number(defaultHeight))))
    : null;
  if (typeof item === 'string') {
    const key = item.trim().toLowerCase();
    const dev = RESPONSIVE_DEVICES[key];
    if (!dev) throw Error(`Unknown device preset "${item}". Allowed: ${Object.keys(RESPONSIVE_DEVICES).join(', ')}`);
    return { ...dev, ...(clampedH ? { height: clampedH } : {}) };
  }
  if (typeof item === 'number' && Number.isFinite(item)) {
    const w = Math.max(280, Math.min(3840, Math.round(item)));
    const mobile = w < 600;
    return {
      name: `${w}px`,
      width: w,
      height: clampedH ?? (w <= 480 ? 812 : w <= 900 ? 1024 : 900),
      mobile,
      deviceScaleFactor: mobile ? 2 : 1,
    };
  }
  if (item && typeof item === 'object') {
    const wNum = Number(item.width);
    if (!Number.isFinite(wNum)) throw Error('Viewport object requires numeric width');
    const w = Math.max(280, Math.min(3840, Math.round(wNum)));
    const mobile = item.mobile !== undefined ? !!item.mobile : w < 600;
    const rawH = Number(item.height ?? clampedH ?? (w <= 480 ? 812 : w <= 900 ? 1024 : 900));
    const h = Math.max(320, Math.min(3840, Math.round(Number.isFinite(rawH) ? rawH : 900)));
    const dpr = Number(item.deviceScaleFactor ?? (mobile ? 2 : 1));
    if (!Number.isFinite(dpr) || dpr <= 0 || dpr > 4) throw Error('Viewport deviceScaleFactor must be in (0, 4]');
    return {
      name: String(item.name || `${w}px`),
      width: w,
      height: h,
      mobile,
      deviceScaleFactor: dpr,
    };
  }
  throw Error('Invalid viewport specification');
}

function dedupeViewports(list) {
  const seen = new Set();
  const out = [];
  for (const vp of list) {
    const k = `${vp.width}x${vp.height}`;
    if (seen.has(k)) continue;
    seen.add(k);
    out.push(vp);
    if (out.length >= 8) break;
  }
  return out.sort((a, b) => a.width - b.width);
}

function resolveResponsiveViewports(args = {}, detectedInfo = null) {
  const defaultHeight = typeof args.height === 'number' ? args.height : null;
  if (Array.isArray(args.viewports) && args.viewports.length) {
    return {
      viewports: dedupeViewports(args.viewports.map(v => normalizeViewportSpec(v, defaultHeight))),
      selectionMode: 'custom',
      detectedBreakpoints: detectedInfo?.detectedBreakpoints || [],
      reason: 'Using explicit viewports provided by caller',
    };
  }
  const preset = args.preset || 'auto';
  if (preset !== 'auto' && RESPONSIVE_PRESETS[preset]) {
    return {
      viewports: dedupeViewports(RESPONSIVE_PRESETS[preset].map(k => normalizeViewportSpec(k, defaultHeight))),
      selectionMode: `preset:${preset}`,
      detectedBreakpoints: detectedInfo?.detectedBreakpoints || [],
      reason: `Using "${preset}" viewport bundle`,
    };
  }
  const bps = Array.isArray(detectedInfo?.detectedBreakpoints) ? detectedInfo.detectedBreakpoints : [];
  const chosen = [];
  if (bps.some(w => w <= 360 || w <= 480)) {
    chosen.push(normalizeViewportSpec('mobile-s', defaultHeight));
  }
  chosen.push(normalizeViewportSpec('mobile', defaultHeight));

  const midLow = bps.find(w => w >= 540 && w <= 900);
  if (midLow) {
    const w = midLow >= 720 && midLow <= 800 ? 768 : midLow;
    chosen.push({
      name: w === 768 ? 'Tablet' : `BP ${w}px`,
      width: w,
      height: defaultHeight ?? (w < 700 ? 844 : 1024),
      mobile: false,
      deviceScaleFactor: 2,
    });
  } else {
    chosen.push(normalizeViewportSpec('tablet', defaultHeight));
  }

  const midHigh = bps.find(w => w >= 960 && w <= 1360 && Math.abs(w - (midLow || 768)) >= 140);
  if (midHigh) {
    const w = midHigh >= 990 && midHigh <= 1050 ? 1024 : (midHigh >= 1240 && midHigh <= 1300 ? 1280 : midHigh);
    chosen.push({
      name: w === 1024 ? 'Tablet L' : (w === 1280 ? 'Laptop' : `BP ${w}px`),
      width: w,
      height: defaultHeight ?? (w <= 1024 ? 768 : 800),
      mobile: false,
      deviceScaleFactor: w <= 1024 ? 2 : 1,
    });
  } else {
    chosen.push(normalizeViewportSpec('laptop', defaultHeight));
  }

  if (bps.some(w => w >= 1600)) {
    chosen.push(normalizeViewportSpec('wide', defaultHeight));
  } else {
    chosen.push(normalizeViewportSpec('desktop', defaultHeight));
  }

  return {
    viewports: dedupeViewports(chosen),
    selectionMode: 'auto',
    detectedBreakpoints: bps,
    reason: bps.length
      ? `Auto-selected from ${bps.length} CSS media breakpoints (${bps.slice(0, 8).join(', ')})`
      : 'No CSS media breakpoints exposed; auto-selected standard mobile/tablet/laptop/desktop set',
  };
}

function rwArrayBufferToBase64(buf) {
  const bytes = new Uint8Array(buf);
  let bin = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    bin += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(bin);
}

async function stitchContactSheet(items) {
  if (typeof createImageBitmap !== 'function' || typeof OffscreenCanvas === 'undefined') {
    return null;
  }
  const bitmaps = await Promise.all(items.map(async it => {
    const bin = atob(it.shot.image);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    const blob = new Blob([bytes], { type: it.shot.mimeType || 'image/png' });
    const bmp = await createImageBitmap(blob);
    return { ...it, bmp };
  }));
  const pad = 16;
  const headerH = 26;
  const targetH = 520;
  const maxW = 3600;
  const tiles = bitmaps.map(b => {
    const scale = Math.min(1, targetH / Math.max(1, b.bmp.height));
    const drawW = Math.max(120, Math.round(b.bmp.width * scale));
    const drawH = Math.max(120, Math.round(b.bmp.height * scale));
    return { ...b, drawW, drawH };
  });
  const rows = [];
  let cur = [], curW = pad;
  for (const t of tiles) {
    if (cur.length && curW + t.drawW + pad > maxW) {
      rows.push(cur);
      cur = [t];
      curW = pad + t.drawW + pad;
    } else {
      cur.push(t);
      curW += t.drawW + pad;
    }
  }
  if (cur.length) rows.push(cur);
  const totalW = Math.min(maxW, Math.max(...rows.map(r => pad + r.reduce((s, t) => s + t.drawW + pad, 0))));
  const rowHeights = rows.map(r => headerH + Math.max(...r.map(t => t.drawH)));
  const totalH = pad + rowHeights.reduce((s, h) => s + h + pad, 0);
  const canvas = new OffscreenCanvas(totalW, totalH);
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#141824';
  ctx.fillRect(0, 0, totalW, totalH);
  ctx.font = 'bold 14px system-ui, -apple-system, sans-serif';
  let y = pad;
  try {
    for (let rIdx = 0; rIdx < rows.length; rIdx++) {
      let x = pad;
      for (const t of rows[rIdx]) {
        ctx.fillStyle = '#cbd5e1';
        ctx.fillText(`${t.vp.name} (${t.vp.width}×${t.vp.height})`, x, y + 18);
        ctx.drawImage(t.bmp, x, y + headerH, t.drawW, t.drawH);
        ctx.strokeStyle = '#33405c';
        ctx.strokeRect(x, y + headerH, t.drawW, t.drawH);
        x += t.drawW + pad;
      }
      y += rowHeights[rIdx] + pad;
    }
  } finally {
    for (const b of bitmaps) b.bmp.close?.();
  }
  const outBlob = await canvas.convertToBlob({ type: 'image/jpeg', quality: 0.84 });
  return {
    image: rwArrayBufferToBase64(await outBlob.arrayBuffer()),
    mimeType: 'image/jpeg',
    width: totalW,
    height: totalH,
  };
}

function computeTileRects(count, area) {
  const left0 = area?.left ?? 0;
  const top0 = area?.top ?? 0;
  const areaW = Math.max(960, area?.width ?? 1920);
  const areaH = Math.max(700, area?.height ?? 1040);
  const cols = count <= 3 ? count : Math.ceil(count / 2);
  const rows = count <= 3 ? 1 : 2;
  const cellW = Math.floor(areaW / cols);
  const cellH = Math.floor(areaH / rows);
  const rects = [];
  for (let i = 0; i < count; i++) {
    const r = Math.floor(i / cols);
    const c = i % cols;
    rects.push({
      left: left0 + c * cellW,
      top: top0 + r * cellH,
      width: cellW,
      height: cellH,
    });
  }
  return rects;
}

function summarizeResponsiveAudit(baseMeta, vpResults) {
  let totalIssues = 0;
  let auditedViewports = 0;
  let blockedViewports = 0;
  const cleanViewports = [];
  const failingViewports = [];
  for (const vp of vpResults) {
    if (vp.blocked) {
      blockedViewports++;
      continue;
    }
    auditedViewports++;
    const count = vp.issueCount ?? 0;
    totalIssues += count;
    if (count === 0 && !vp.hasHorizontalOverflow) cleanViewports.push(vp.name);
    else failingViewports.push(vp.name);
  }
  return {
    ...baseMeta,
    totalViewports: vpResults.length,
    auditedViewports,
    blockedViewports,
    totalIssues,
    cleanViewports,
    failingViewports,
    viewports: vpResults,
  };
}

function validateHttpUrl(rawUrl, label = 'URL') {
  let u;
  try {
    u = new URL(String(rawUrl || '').trim());
  } catch {
    throw Error(`Invalid ${label}: ${rawUrl}`);
  }
  if (!['http:', 'https:'].includes(u.protocol) || !u.hostname) {
    throw Error(`responsive_workspace requires a valid http:// or https:// ${label}`);
  }
  return u.href;
}

async function resolveWorkspaceTargetUrl(a, meta = {}) {
  if (a.url) {
    return validateHttpUrl(a.url, 'url');
  }
  let tab = null;
  if (a.tabId !== undefined) {
    tab = await chrome.tabs.get(a.tabId).catch(() => null);
  }
  if (!tab && typeof resolveTabId === 'function') {
    const resolvedId = await resolveTabId(undefined, meta?.clientId || 'default', a.tab).catch(() => null);
    if (resolvedId !== null) tab = await chrome.tabs.get(resolvedId).catch(() => null);
  }
  if (!tab) {
    const active = await chrome.tabs.query({ active: true, lastFocusedWindow: true }).catch(() => []);
    tab = active[0] || null;
  }
  if (!tab?.url || !/^https?:/i.test(tab.url)) {
    throw Error('Provide url or open an http/https tab before calling responsive_workspace open');
  }
  return validateHttpUrl(tab.url, 'tab URL');
}

function getWorkspace(workspaceId) {
  const id = workspaceId || lastResponsiveWorkspaceId;
  if (!id || !responsiveWorkspaces.has(id)) {
    throw Error('No active responsive workspace; call responsive_workspace with action="open" first');
  }
  return responsiveWorkspaces.get(id);
}

async function injectGridCss(tabId) {
  if (typeof chrome.scripting?.insertCSS === 'function') {
    await chrome.scripting.insertCSS({ target: { tabId }, css: RESPONSIVE_GRID_CSS }).catch(() => {});
  }
}

async function openWindowsWorkspace(workspaceId, targetUrl, resolved, a, meta, extra = {}) {
  const parsedTarget = new URL(targetUrl);
  const defaultPath = parsedTarget.pathname + parsedTarget.search;
  const pages = Array.isArray(a.pages) && a.pages.length ? a.pages : [defaultPath];
  const initialUrl = a.pages?.length ? new URL(pages[0], parsedTarget.origin).href : targetUrl;
  const refWin = typeof chrome.windows?.getLastFocused === 'function'
    ? await chrome.windows.getLastFocused().catch(() => null)
    : null;
  const rects = computeTileRects(resolved.viewports.length, refWin);
  const windowType = a.windowType || 'popup';
  const created = [];
  const rollbackWindows = async () => {
    await Promise.all(created.map(async item => {
      await executeAdvanced('emulate', { tabId: item.tabId, reset: true }, meta).catch(() => {});
      await chrome.windows?.remove?.(item.windowId).catch(() => {});
    }));
    responsiveWorkspaces.delete(workspaceId);
    if (lastResponsiveWorkspaceId === workspaceId) {
      lastResponsiveWorkspaceId = Array.from(responsiveWorkspaces.keys()).at(-1) || null;
    }
  };
  try {
    for (let i = 0; i < resolved.viewports.length; i++) {
      const vp = resolved.viewports[i];
      const r = rects[i];
      const winW = Math.max(420, Math.min(r.width, vp.width + 24));
      const winH = Math.max(420, Math.min(r.height, vp.height + 90));
      const win = await chrome.windows.create({
        url: initialUrl,
        left: r.left,
        top: r.top,
        width: winW,
        height: winH,
        type: windowType,
        focused: i === 0,
      });
      const tabId = win?.tabs?.[0]?.id;
      if (win?.id === undefined || tabId === undefined) {
        throw Error('Failed to create Chrome window for responsive_workspace');
      }
      created.push({ vp, windowId: win.id, tabId });
    }
    const ws = {
      workspaceId,
      mode: 'windows',
      url: initialUrl,
      origin: parsedTarget.origin,
      pages,
      currentPage: new URL(initialUrl).pathname + new URL(initialUrl).search,
      windowType,
      viewports: resolved.viewports,
      windows: created,
      waitMs: a.waitMs ?? 500,
      createdAt: new Date().toISOString(),
    };
    responsiveWorkspaces.set(workspaceId, ws);
    lastResponsiveWorkspaceId = workspaceId;

    await Promise.all(created.map(item => waitPage(item.tabId, { state: 'load', timeoutMs: 15000 }).catch(() => {})));
    await Promise.all(created.map(item => executeAdvanced('emulate', {
      tabId: item.tabId,
      width: item.vp.width,
      height: item.vp.height,
      mobile: !!item.vp.mobile,
      touch: !!item.vp.mobile,
      deviceScaleFactor: item.vp.deviceScaleFactor ?? (item.vp.mobile ? 2 : 1),
    }, meta)));
    if (ws.waitMs > 0) await sleep(Math.min(ws.waitMs, 3000));

    let audit = null;
    if (a.autoAudit !== false) {
      audit = await auditWindowsWorkspace(ws, a.maxIssues ?? 25);
    }
    let shotOut = null;
    if (a.captureScreenshot) {
      shotOut = await screenshotWindowsWorkspace(ws, a, meta);
    }
    return {
      opened: true,
      workspaceId,
      mode: 'windows',
      url: initialUrl,
      selectionMode: resolved.selectionMode,
      selectionReason: resolved.reason,
      detectedBreakpoints: resolved.detectedBreakpoints,
      viewports: created.map(c => ({ ...c.vp, windowId: c.windowId, tabId: c.tabId })),
      ...extra,
      ...(audit ? { audit } : {}),
      ...(shotOut || {}),
    };
  } catch (err) {
    await rollbackWindows();
    throw err;
  }
}

async function auditWindowsWorkspace(ws, maxIssues = 25) {
  const reports = await Promise.all(ws.windows.map(async item => {
    const rep = await page(item.tabId, 'audit_layout', {
      maxIssues,
      minTouchTarget: item.vp.width <= 480 ? 32 : 24,
      includeSelector: true,
    });
    const issueSum = Object.values(rep.counts).reduce((s, n) => s + n, 0) + (rep.hasHorizontalOverflow && rep.counts.overflow === 0 ? 1 : 0);
    return {
      name: item.vp.name,
      width: item.vp.width,
      height: item.vp.height,
      mobile: !!item.vp.mobile,
      windowId: item.windowId,
      tabId: item.tabId,
      blocked: false,
      hasHorizontalOverflow: rep.hasHorizontalOverflow,
      scrollWidth: rep.scrollWidth,
      scrollHeight: rep.scrollHeight,
      issueCount: issueSum,
      counts: rep.counts,
      issues: rep.issues,
    };
  }));
  return summarizeResponsiveAudit({ workspaceId: ws.workspaceId, mode: 'windows', url: ws.url }, reports);
}

async function screenshotWindowsWorkspace(ws, a, meta) {
  if (a.viewport !== undefined) {
    const rawKey = String(a.viewport).trim().toLowerCase();
    const aliasName = RESPONSIVE_DEVICES[rawKey]?.name?.toLowerCase();
    const target = ws.windows.find(w =>
      w.vp.name.toLowerCase() === rawKey ||
      (aliasName && w.vp.name.toLowerCase() === aliasName) ||
      w.vp.width === Number(a.viewport)
    );
    if (!target) throw Error(`Viewport "${a.viewport}" not found in workspace`);
    const shot = await executeAdvanced('screenshot', { tabId: target.tabId, preset: a.screenshotPreset || 'fast' }, meta);
    return { ...shot, viewport: target.vp };
  }
  const shots = await Promise.all(ws.windows.map(async item => ({
    vp: item.vp,
    shot: await executeAdvanced('screenshot', { tabId: item.tabId, preset: a.screenshotPreset || 'fast' }, meta),
  })));
  const stitched = await stitchContactSheet(shots);
  if (stitched) return stitched;
  return shots[0]?.shot || {};
}

async function closeWorkspace(ws, meta = {}) {
  responsiveWorkspaces.delete(ws.workspaceId);
  if (lastResponsiveWorkspaceId === ws.workspaceId) {
    lastResponsiveWorkspaceId = Array.from(responsiveWorkspaces.keys()).at(-1) || null;
  }
  if (ws.mode === 'windows') {
    await Promise.all(ws.windows.map(async item => {
      await executeAdvanced('emulate', { tabId: item.tabId, reset: true }, meta).catch(() => {});
      await chrome.windows?.remove?.(item.windowId).catch(() => {});
    }));
    return { closed: true, workspaceId: ws.workspaceId, mode: 'windows', windowsClosed: ws.windows.length };
  }
  if (ws.createdTab) {
    await chrome.tabs.remove(ws.tabId).catch(() => {});
    return { closed: true, workspaceId: ws.workspaceId, mode: 'grid', tabClosed: ws.tabId };
  }
  await page(ws.tabId, 'responsive_grid_close', {}).catch(() => {});
  return { closed: true, workspaceId: ws.workspaceId, mode: 'grid', tabId: ws.tabId };
}

if (chrome.tabs?.onRemoved?.addListener) {
  chrome.tabs.onRemoved.addListener(tabId => {
    for (const [id, ws] of responsiveWorkspaces.entries()) {
      if (ws.mode === 'grid' && ws.tabId === tabId) {
        responsiveWorkspaces.delete(id);
        if (lastResponsiveWorkspaceId === id) lastResponsiveWorkspaceId = Array.from(responsiveWorkspaces.keys()).at(-1) || null;
      } else if (ws.mode === 'windows' && ws.windows.some(w => w.tabId === tabId)) {
        ws.windows = ws.windows.filter(w => w.tabId !== tabId);
        if (!ws.windows.length) {
          responsiveWorkspaces.delete(id);
          if (lastResponsiveWorkspaceId === id) lastResponsiveWorkspaceId = Array.from(responsiveWorkspaces.keys()).at(-1) || null;
        }
      }
    }
  });
}

if (chrome.windows?.onRemoved?.addListener) {
  chrome.windows.onRemoved.addListener(windowId => {
    for (const [id, ws] of responsiveWorkspaces.entries()) {
      if (ws.mode === 'windows' && ws.windows.some(w => w.windowId === windowId)) {
        ws.windows = ws.windows.filter(w => w.windowId !== windowId);
        if (!ws.windows.length) {
          responsiveWorkspaces.delete(id);
          if (lastResponsiveWorkspaceId === id) lastResponsiveWorkspaceId = Array.from(responsiveWorkspaces.keys()).at(-1) || null;
        }
      }
    }
  });
}

if (chrome.tabs?.onUpdated?.addListener) {
  chrome.tabs.onUpdated.addListener((tabId, changeInfo) => {
    if (changeInfo.status !== 'loading' || !changeInfo.url) return;
    for (const [id, ws] of responsiveWorkspaces.entries()) {
      if (ws.mode === 'grid' && ws.tabId === tabId && !ws._navigating) {
        responsiveWorkspaces.delete(id);
        if (lastResponsiveWorkspaceId === id) lastResponsiveWorkspaceId = Array.from(responsiveWorkspaces.keys()).at(-1) || null;
      }
    }
  });
}

function resolveNavTarget(ws, a) {
  if (a.path) {
    const trimmed = String(a.path).trim();
    if (/^[a-z][a-z0-9+.-]*:/i.test(trimmed)) throw Error('path must be a relative same-origin path, not an absolute URL');
    const parsed = new URL(trimmed, ws.origin);
    if (parsed.origin !== ws.origin) throw Error(`Cross-origin path "${trimmed}" is not allowed (expected ${ws.origin})`);
    return parsed.href;
  }
  return validateHttpUrl(a.url, 'url');
}

async function executeResponsive(name, a, meta = {}) {
  if (name !== 'responsive_workspace') return NOT_HANDLED;
  const action = a.action;

  if (action === 'status') {
    if (a.workspaceId) {
      const ws = getWorkspace(a.workspaceId);
      return { active: true, ...ws };
    }
    const list = Array.from(responsiveWorkspaces.values()).map(ws => ({
      workspaceId: ws.workspaceId,
      mode: ws.mode,
      url: ws.url,
      tabId: ws.tabId,
      viewports: ws.viewports.map(v => ({ name: v.name, width: v.width, height: v.height })),
      createdAt: ws.createdAt,
    }));
    return { activeCount: list.length, lastWorkspaceId: lastResponsiveWorkspaceId, workspaces: list };
  }

  if (action === 'open') {
    const targetUrl = await resolveWorkspaceTargetUrl(a, meta);
    if (typeof checkSafetyPolicy === 'function') {
      await checkSafetyPolicy('responsive_workspace', a.tabId, targetUrl, 'open');
    }
    const mode = a.mode === 'windows' ? 'windows' : 'grid';
    const workspaceId = `rw-${responsiveWsSeq++}`;

    let tabId = a.tabId;
    let createdTab = false;
    if (mode === 'grid' && a.reuseTab) {
      if (tabId === undefined && typeof resolveTabId === 'function') {
        tabId = await resolveTabId(undefined, meta?.clientId || 'default', a.tab);
      }
      if (tabId !== undefined) {
        for (const [oldId, oldWs] of responsiveWorkspaces.entries()) {
          if (oldWs.mode === 'grid' && oldWs.tabId === tabId) {
            responsiveWorkspaces.delete(oldId);
          }
        }
        const cur = await chrome.tabs.get(tabId);
        if (cur?.url !== targetUrl) {
          await chrome.tabs.update(tabId, { url: targetUrl });
          await waitPage(tabId, { state: 'load', timeoutMs: 15000 }).catch(() => {});
        }
      }
    }
    if (tabId === undefined || !(mode === 'grid' && a.reuseTab)) {
      const created = await chrome.tabs.create({ url: targetUrl, active: true });
      tabId = created.id;
      createdTab = true;
      await waitPage(tabId, { state: 'load', timeoutMs: 15000 }).catch(() => {});
    }

    try {
      let detectedInfo = null;
      if (!Array.isArray(a.viewports) && (!a.preset || a.preset === 'auto')) {
        detectedInfo = await page(tabId, 'detect_breakpoints', {}).catch(() => null);
      }
      const resolved = resolveResponsiveViewports(a, detectedInfo);

      if (mode === 'windows') {
        if (createdTab) {
          await chrome.tabs.remove(tabId).catch(() => {});
          createdTab = false;
        }
        return await openWindowsWorkspace(workspaceId, targetUrl, resolved, a, meta);
      }

      await injectGridCss(tabId);
      const parsedUrl = new URL(targetUrl);
      const defaultPath = parsedUrl.pathname + parsedUrl.search;
      const pages = Array.isArray(a.pages) && a.pages.length ? a.pages : [defaultPath];
      const mountRes = await page(tabId, 'responsive_grid_mount', {
        workspaceId,
        viewports: resolved.viewports,
        pages,
        fit: a.fit || 'page',
        scale: a.scale ?? 0,
        syncScroll: a.syncScroll !== false,
        waitMs: a.waitMs ?? 500,
      });

      if (mountRes.blockedByFramePolicy && a.autoFallback !== false) {
        if (createdTab) {
          await chrome.tabs.remove(tabId).catch(() => {});
          createdTab = false;
        } else {
          await page(tabId, 'responsive_grid_close', {}).catch(() => {});
        }
        return await openWindowsWorkspace(workspaceId, targetUrl, resolved, a, meta, {
          fallbackFrom: 'grid',
          fallbackReason: 'Site blocks same-origin framing (X-Frame-Options / CSP frame-ancestors)',
        });
      }

      const ws = {
        workspaceId,
        mode: 'grid',
        tabId,
        createdTab,
        url: targetUrl,
        origin: parsedUrl.origin,
        pages: mountRes.pages || pages,
        currentPage: mountRes.currentPage || defaultPath,
        viewports: resolved.viewports,
        waitMs: a.waitMs ?? 500,
        createdAt: new Date().toISOString(),
      };
      responsiveWorkspaces.set(workspaceId, ws);
      lastResponsiveWorkspaceId = workspaceId;

      let audit = null;
      if (a.autoAudit !== false && !mountRes.blockedByFramePolicy) {
        audit = await page(tabId, 'responsive_grid_audit', { maxIssues: a.maxIssues ?? 25 });
      }
      let shotOut = null;
      if (a.captureScreenshot) {
        shotOut = await executeAdvanced('screenshot', { tabId, preset: a.screenshotPreset || 'fast' }, meta);
      }
      return {
        opened: true,
        workspaceId,
        mode: 'grid',
        tabId,
        url: targetUrl,
        selectionMode: resolved.selectionMode,
        selectionReason: resolved.reason,
        detectedBreakpoints: resolved.detectedBreakpoints,
        viewports: resolved.viewports,
        scale: mountRes.scale,
        fit: mountRes.fit,
        rows: mountRes.rows,
        blockedByFramePolicy: !!mountRes.blockedByFramePolicy,
        frames: mountRes.frames,
        ...(audit ? { audit } : {}),
        ...(shotOut || {}),
      };
    } catch (err) {
      if (createdTab && tabId !== undefined) {
        await chrome.tabs.remove(tabId).catch(() => {});
      }
      throw err;
    }
  }

  const ws = getWorkspace(a.workspaceId);

  if (action === 'close') {
    return closeWorkspace(ws, meta);
  }

  if (action === 'audit') {
    const maxIssues = a.maxIssues ?? 25;
    if (ws.mode === 'windows') {
      if (a.allPages && Array.isArray(ws.pages) && ws.pages.length > 1) {
        const startUrl = ws.url;
        const pageReports = [];
        for (const p of ws.pages) {
          const nextUrl = new URL(p, ws.origin).href;
          await Promise.all(ws.windows.map(item => chrome.tabs.update(item.tabId, { url: nextUrl })));
          await Promise.all(ws.windows.map(item => waitPage(item.tabId, { state: 'load', timeoutMs: 15000 }).catch(() => {})));
          if ((a.waitMs ?? ws.waitMs) > 0) await sleep(Math.min(a.waitMs ?? ws.waitMs, 3000));
          ws.url = nextUrl;
          const rep = await auditWindowsWorkspace(ws, maxIssues);
          pageReports.push({ page: p, ...rep });
        }
        if (startUrl && startUrl !== ws.url) {
          await Promise.all(ws.windows.map(item => chrome.tabs.update(item.tabId, { url: startUrl })));
          await Promise.all(ws.windows.map(item => waitPage(item.tabId, { state: 'load', timeoutMs: 15000 }).catch(() => {})));
          ws.url = startUrl;
        }
        return {
          workspaceId: ws.workspaceId,
          mode: 'windows',
          allPages: true,
          pagesCount: pageReports.length,
          totalIssues: pageReports.reduce((s, r) => s + (r.totalIssues || 0), 0),
          pages: pageReports,
        };
      }
      return auditWindowsWorkspace(ws, maxIssues);
    }
    if (a.allPages && Array.isArray(ws.pages) && ws.pages.length > 1) {
      const startPage = ws.currentPage;
      const pageReports = [];
      for (const p of ws.pages) {
        await page(ws.tabId, 'responsive_grid_navigate', { path: p, waitMs: a.waitMs ?? ws.waitMs });
        const rep = await page(ws.tabId, 'responsive_grid_audit', { maxIssues });
        pageReports.push({ page: p, ...rep });
      }
      if (startPage && startPage !== ws.pages[ws.pages.length - 1]) {
        await page(ws.tabId, 'responsive_grid_navigate', { path: startPage, waitMs: 250 });
        await page(ws.tabId, 'responsive_grid_audit', { maxIssues });
      }
      return {
        workspaceId: ws.workspaceId,
        mode: 'grid',
        allPages: true,
        pagesCount: pageReports.length,
        totalIssues: pageReports.reduce((s, r) => s + (r.totalIssues || 0), 0),
        pages: pageReports,
      };
    }
    return page(ws.tabId, 'responsive_grid_audit', { maxIssues });
  }

  if (action === 'screenshot') {
    if (ws.mode === 'windows') {
      return screenshotWindowsWorkspace(ws, a, meta);
    }
    return executeAdvanced('screenshot', { tabId: ws.tabId, preset: a.screenshotPreset || 'fast' }, meta);
  }

  if (action === 'navigate') {
    const dest = a.path || a.url;
    if (!dest) throw Error('Specify path or url for responsive_workspace navigate');
    const nextUrl = resolveNavTarget(ws, a);
    if (typeof checkSafetyPolicy === 'function') {
      await checkSafetyPolicy('responsive_workspace', ws.tabId, nextUrl, 'navigate');
    }
    if (ws.mode === 'windows') {
      await Promise.all(ws.windows.map(item => chrome.tabs.update(item.tabId, { url: nextUrl })));
      await Promise.all(ws.windows.map(item => waitPage(item.tabId, { state: 'load', timeoutMs: 15000 }).catch(() => {})));
      if ((a.waitMs ?? ws.waitMs) > 0) await sleep(Math.min(a.waitMs ?? ws.waitMs, 3000));
      ws.url = nextUrl;
      const np = new URL(nextUrl).pathname + new URL(nextUrl).search;
      ws.currentPage = np;
      if (Array.isArray(ws.pages) && !ws.pages.includes(np)) ws.pages.push(np);
      const audit = a.autoAudit !== false ? await auditWindowsWorkspace(ws, a.maxIssues ?? 25) : null;
      return { workspaceId: ws.workspaceId, mode: 'windows', url: nextUrl, ...(audit ? { audit } : {}) };
    }
    ws._navigating = true;
    try {
      const navRes = await page(ws.tabId, 'responsive_grid_navigate', { path: a.path, url: a.url, waitMs: a.waitMs ?? ws.waitMs });
      ws.currentPage = navRes.currentPage;
      ws.url = navRes.url;
      ws.pages = navRes.pages;
      const audit = a.autoAudit !== false && !navRes.blockedByFramePolicy
        ? await page(ws.tabId, 'responsive_grid_audit', { maxIssues: a.maxIssues ?? 25 })
        : null;
      return { ...navRes, ...(audit ? { audit } : {}) };
    } finally {
      ws._navigating = false;
    }
  }

  if (action === 'scroll') {
    if (ws.mode === 'windows') {
      const positions = await Promise.all(ws.windows.map(async item => {
        const res = await page(item.tabId, 'page_metrics', {}).catch(() => null);
        if (!res) return { name: item.vp.name, width: item.vp.width, error: 'metrics unavailable' };
        const maxY = Math.max(0, (res.scrollHeight || 0) - (res.height || item.vp.height));
        const targetY = typeof a.percent === 'number'
          ? Math.round(maxY * Math.max(0, Math.min(100, a.percent)) / 100)
          : Math.max(0, Math.min(maxY, Math.round(a.y ?? 0)));
        await page(item.tabId, 'scroll', { x: 0, y: targetY - (res.scrollY || 0) });
        return { name: item.vp.name, width: item.vp.width, scrollY: targetY, maxScrollY: maxY };
      }));
      return { workspaceId: ws.workspaceId, mode: 'windows', scrolled: true, positions };
    }
    return page(ws.tabId, 'responsive_grid_scroll', { y: a.y, percent: a.percent });
  }

  if (action === 'update') {
    const resolved = (Array.isArray(a.viewports) && a.viewports.length) || (a.preset && a.preset !== 'auto')
      ? resolveResponsiveViewports(a, null)
      : null;
    if (ws.mode === 'windows') {
      if (!resolved) throw Error('Provide viewports or preset to update a windows workspace');
      const url = ws.url;
      const preserved = { ...a, pages: a.pages || ws.pages, windowType: a.windowType || ws.windowType, waitMs: a.waitMs ?? ws.waitMs };
      await closeWorkspace(ws, meta);
      return openWindowsWorkspace(ws.workspaceId, url, resolved, preserved, meta);
    }
    const updRes = await page(ws.tabId, 'responsive_grid_update', {
      ...(resolved ? { viewports: resolved.viewports } : {}),
      ...(a.fit ? { fit: a.fit } : {}),
      ...(a.scale !== undefined ? { scale: a.scale } : {}),
      ...(a.syncScroll !== undefined ? { syncScroll: a.syncScroll } : {}),
      ...(a.waitMs !== undefined ? { waitMs: a.waitMs } : {}),
    });
    if (resolved) ws.viewports = resolved.viewports;
    const audit = a.autoAudit !== false && !updRes.blockedByFramePolicy
      ? await page(ws.tabId, 'responsive_grid_audit', { maxIssues: a.maxIssues ?? 25 })
      : null;
    return { ...updRes, ...(audit ? { audit } : {}) };
  }

  throw Error(`Unknown responsive_workspace action: ${action}`);
}
