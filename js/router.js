/* ============================================================
   router.js — minimal hash router
   ============================================================ */

const Router = (() => {
  let lastRoute = { type: 'dashboard' };

  function parseHash() {
    const hash = location.hash.replace(/^#\/?/, '');
    const [type, id] = hash.split('/');
    if (type === 'objective' && id) return { type: 'objective', id };
    if (type === 'concept' && id) return { type: 'concept', id };
    return { type: 'dashboard' };
  }

  function currentRoute() {
    return lastRoute;
  }

  function render() {
    const route = parseHash();
    lastRoute = route;
    const content = document.getElementById('content');

    Components.renderSidebar(route);

    if (route.type === 'objective') {
      Components.renderObjective(content, route.id);
    } else if (route.type === 'concept') {
      Components.renderConcept(content, route.id);
    } else {
      Components.renderDashboard(content);
    }
    content.scrollTop = 0;
    window.scrollTo(0, 0);
    closeMobileSidebar();
  }

  function refresh() {
    render();
  }

  function closeMobileSidebar() {
    document.getElementById('sidebar').classList.remove('open');
    document.getElementById('sidebarScrim').classList.remove('show');
  }

  function init() {
    window.addEventListener('hashchange', render);
    if (!location.hash) location.hash = '#/dashboard';
    render();
  }

  return { init, render, refresh, currentRoute };
})();
