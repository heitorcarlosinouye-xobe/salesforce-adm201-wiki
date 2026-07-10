/* ============================================================
   app.js — bootstraps the application
   ============================================================ */

(function init() {
  DB.load();
  Router.init();

  /* ---------------- search ---------------- */
  const searchInput = document.getElementById('searchInput');
  const searchResults = document.getElementById('searchResults');

  function renderSearchResults(term) {
    const results = Search.query(term);
    searchResults.innerHTML = '';
    if (!term.trim()) { searchResults.classList.remove('open'); return; }

    if (results.length === 0) {
      const empty = document.createElement('div');
      empty.className = 'search-empty';
      empty.textContent = `No concepts match "${term}"`;
      searchResults.appendChild(empty);
      searchResults.classList.add('open');
      return;
    }

    results.forEach(r => {
      const item = document.createElement('a');
      item.className = 'search-result-item';
      item.href = `#/concept/${r.concept.id}`;
      const meta = Utils.MASTERY_META[r.concept.mastery];
      item.innerHTML = `
        <span class="sr-dot">${meta.dot}</span>
        <span class="sr-main">
          <span class="sr-title">${Utils.escapeHTML(r.concept.title)}</span>
          <span class="sr-path">${r.domain ? Utils.escapeHTML(r.domain.icon + ' ' + r.domain.name) : ''}${r.objective ? ' · ' + Utils.escapeHTML(r.objective.name) : ''}</span>
        </span>`;
      item.addEventListener('click', () => {
        searchInput.value = '';
        searchResults.classList.remove('open');
      });
      searchResults.appendChild(item);
    });
    searchResults.classList.add('open');
  }

  searchInput.addEventListener('input', () => renderSearchResults(searchInput.value));
  searchInput.addEventListener('focus', () => { if (searchInput.value.trim()) renderSearchResults(searchInput.value); });
  document.addEventListener('click', (e) => {
    if (!e.target.closest('.topbar-search')) searchResults.classList.remove('open');
  });
  document.addEventListener('keydown', (e) => {
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      searchInput.focus();
      searchInput.select();
    }
    if (e.key === 'Escape') {
      searchResults.classList.remove('open');
      searchInput.blur();
    }
  });

  /* ---------------- mobile sidebar ---------------- */
  const sidebar = document.getElementById('sidebar');
  const scrim = document.getElementById('sidebarScrim');
  document.getElementById('menuBtn').addEventListener('click', () => {
    sidebar.classList.add('open');
    scrim.classList.add('show');
  });
  scrim.addEventListener('click', () => {
    sidebar.classList.remove('open');
    scrim.classList.remove('show');
  });

  /* ---------------- collapsible desktop sidebar ---------------- */
  const collapseBtn = document.getElementById('sidebarCollapseBtn');
  const appShell = document.querySelector('.app-shell');
  if (localStorage.getItem('sfkb_sidebar_narrow') === '1') appShell.classList.add('sidebar-narrow');
  collapseBtn.addEventListener('click', () => {
    appShell.classList.toggle('sidebar-narrow');
    localStorage.setItem('sfkb_sidebar_narrow', appShell.classList.contains('sidebar-narrow') ? '1' : '0');
  });

  /* ---------------- export / import ---------------- */
  document.getElementById('exportBtn').addEventListener('click', () => {
    const json = DB.exportJSON();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    const stamp = new Date().toISOString().slice(0, 10);
    a.href = url;
    a.download = `adm201-knowledge-base-${stamp}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    Utils.toast('Knowledge base exported');
  });

  const importFile = document.getElementById('importFile');
  document.getElementById('importBtn').addEventListener('click', () => importFile.click());
  importFile.addEventListener('change', async () => {
    const file = importFile.files[0];
    if (!file) return;
    try {
      const text = await file.text();
      const hasExisting = DB.allConcepts().length > 0;
      const ok = hasExisting ? await Utils.confirmDialog({
        title: 'Import knowledge base?',
        message: 'New concepts will be added, and matching concepts will be merged (nothing already saved gets deleted or overwritten).',
        confirmLabel: 'Import',
        danger: false,
      }) : true;
      if (ok) {
        const result = DB.importJSON(text);
        Router.refresh();
        Utils.toast(result.mode === 'replace'
          ? `Imported ${result.created} concept${result.created === 1 ? '' : 's'}`
          : `Merged: ${result.created} new, ${result.updated} updated`);
      }
    } catch (e) {
      Utils.toast('Could not import that file', 'error');
      console.error(e);
    } finally {
      importFile.value = '';
    }
  });
})();
