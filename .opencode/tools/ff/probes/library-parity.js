const SYS = Services.scriptSecurityManager.getSystemPrincipal();
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const PAGES = {
  original: 'chrome://userchrome/content/library/library.html',
  lit: 'chrome://userchrome/content/library-lit/library.html',
};
const errors = [];
const listener = {
  observe(m) {
    const t = String(m.errorMessage || m.message || '');
    if (/library|vaporfox-library|lit\./i.test(t + ' ' + (m.sourceName || ''))) errors.push(t.slice(0, 220));
  },
};
Services.console.registerListener(listener);

async function open(url) {
  const tab = gBrowser.addTab(url, { triggeringPrincipal: SYS });
  gBrowser.selectedTab = tab;
  for (let i = 0; i < 80; i++) {
    await sleep(100);
    const d = tab.linkedBrowser.contentDocument;
    if (d && d.readyState === 'complete' && d.querySelector('.tab-nav-item[data-count]')) break;
  }
  await sleep(1500);
  return tab;
}
const settle = () => sleep(200);
const shown = (el) => !!el && el.getClientRects().length > 0;

function snapshot(doc) {
  const rowInfo = (r) =>
    r.querySelector('.row-title').textContent.trim() + ' | ' +
    (r.querySelector('.row-url') ? 'url' : '-') + ' | ' +
    (r.querySelector('.row-meta') ? 'meta' : '-') + ' | ' +
    [...r.querySelectorAll('.row-btn')].map((b) => b.textContent.trim()).join(',');
  const s = {
    nav: [...doc.querySelectorAll('.tab-nav-item')].map(
      (b) => b.textContent.trim() + '=' + (b.dataset.count ?? '-') + (b.getAttribute('aria-selected') === 'true' ? '*' : ''),
    ),
  };
  for (const v of ['bookmarks', 'history', 'downloads']) {
    const rows = [...doc.querySelectorAll('#rows-' + v + ' .row')];
    s[v] = { rows: rows.length, shown: rows.filter(shown).length, first: rows.slice(0, 2).map(rowInfo) };
  }
  s.groups = [...doc.querySelectorAll('.group')].map(
    (g) => g.querySelector('.group-title').textContent.trim() + ':' + g.querySelectorAll('.row').length,
  );
  s.bulkbarShown = shown(doc.getElementById('bulkbar'));
  s.deleteFilesShown = shown(doc.getElementById('bulk-delete-files'));
  s.bulkCount = doc.getElementById('bulk-count').textContent.trim();
  s.deleteDisabled = doc.getElementById('bulk-delete').disabled;
  s.emptyShown = [...doc.querySelectorAll('.empty')].filter(shown).map((p) => p.dataset.empty);
  return s;
}

async function exercise(doc) {
  const out = { initial: snapshot(doc) };
  const nav = (v) => doc.querySelector('.tab-nav-item[data-view="' + v + '"]').click();
  const sa = doc.getElementById('select-all');
  sa.click();
  await settle();
  out.selectAll = { count: doc.getElementById('bulk-count').textContent.trim(), checked: sa.checked, deleteDisabled: doc.getElementById('bulk-delete').disabled };
  const firstMain = doc.querySelector('#rows-bookmarks .row .row-main');
  if (firstMain) {
    firstMain.click();
    await settle();
  }
  out.toggleOne = { count: doc.getElementById('bulk-count').textContent.trim(), indeterminate: sa.indeterminate, checked: sa.checked };
  doc.getElementById('bulk-clear').click();
  await settle();
  out.cleared = doc.getElementById('bulk-count').textContent.trim();
  const search = doc.getElementById('lib-search');
  const firstTitle = doc.querySelector('#rows-bookmarks .row .row-title')?.textContent.trim().toLowerCase() || 'a';
  search.value = firstTitle.slice(0, 4);
  search.dispatchEvent(new Event('input', { bubbles: true }));
  await settle();
  out.search = { q: search.value, shown: [...doc.querySelectorAll('#rows-bookmarks .row')].filter(shown).length };
  search.value = '';
  search.dispatchEvent(new Event('input', { bubbles: true }));
  await settle();
  nav('downloads');
  await settle();
  out.downloadsView = { bulkbar: shown(doc.getElementById('bulkbar')), deleteFiles: shown(doc.getElementById('bulk-delete-files')) };
  nav('groups');
  await settle();
  out.groupsView = { bulkbar: shown(doc.getElementById('bulkbar')), emptyShown: [...doc.querySelectorAll('.empty')].filter(shown).map((p) => p.dataset.empty) };
  doc.defaultView.location.hash = 'history';
  await sleep(400);
  out.hash = [...doc.querySelectorAll('.tab-nav-item')].filter((b) => b.getAttribute('aria-selected') === 'true').map((b) => b.dataset.view);
  return out;
}

const flat = (o, p = '', acc = {}) => {
  if (o && typeof o === 'object') for (const k of Object.keys(o)) flat(o[k], p ? p + '.' + k : k, acc);
  else acc[p] = o;
  return acc;
};

const result = {};
for (const [name, url] of Object.entries(PAGES)) {
  const tab = await open(url);
  const doc = tab.linkedBrowser.contentDocument;
  try {
    result[name] = await exercise(doc);
  } catch (e) {
    result[name] = 'THROW ' + e;
  }
  if (name === 'lit') {
    const host = doc.querySelector('vaporfox-library');
    result.litHost = host ? doc.defaultView.getComputedStyle(host).display : 'missing';
  }
  gBrowser.removeTab(tab);
}
Services.console.unregisterListener(listener);

const a = flat(result.original);
const b = flat(result.lit);
const diffs = [...new Set([...Object.keys(a), ...Object.keys(b)])]
  .filter((k) => a[k] !== b[k])
  .map((k) => k + ': original=' + JSON.stringify(a[k]) + ' lit=' + JSON.stringify(b[k]));
return JSON.stringify({ identical: diffs.length === 0, diffs, litHost: result.litHost, errors, original: result.original }, null, 1);
