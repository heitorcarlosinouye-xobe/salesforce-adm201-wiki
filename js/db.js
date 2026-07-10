/* ============================================================
   db.js — data layer
   Owns the schema, seed data, and every read/write against
   LocalStorage. No other file should touch localStorage directly.
   ============================================================ */

const DB = (() => {
  const STORAGE_KEY = 'sfkb_v1';
  const SCHEMA_VERSION = 1;

  /* ---------- seed structure (domains + objectives only) ---------- */
  /* Concepts always start empty — the user fills the KB during study. */
  function seedDomains() {
    return [
      { id: 'dom-config', icon: '⚙️', name: 'Configuration & Setup', objectives: [
        { id: 'obj-config-1', name: 'Objective 1', estimatedMinutes: 60 },
        { id: 'obj-config-2', name: 'Objective 2', estimatedMinutes: 60 },
        { id: 'obj-config-3', name: 'Objective 3', estimatedMinutes: 60 },
      ]},
      { id: 'dom-object-mgr', icon: '🧱', name: 'Object Manager & Lightning App Builder', objectives: [
        { id: 'obj-om-1', name: 'Objective 1', estimatedMinutes: 60 },
        { id: 'obj-om-2', name: 'Objective 2', estimatedMinutes: 60 },
        { id: 'obj-om-3', name: 'Objective 3', estimatedMinutes: 60 },
      ]},
      { id: 'dom-automation', icon: '🔁', name: 'Automation', objectives: [
        { id: 'obj-auto-1', name: 'Objective 1', estimatedMinutes: 60 },
        { id: 'obj-auto-23', name: 'Objectives 2–3', estimatedMinutes: 90 },
      ]},
      { id: 'dom-data', icon: '📊', name: 'Data & Analytics', objectives: [
        { id: 'obj-data-12', name: 'Objectives 1–2', estimatedMinutes: 90 },
        { id: 'obj-data-35', name: 'Objectives 3–5', estimatedMinutes: 120 },
      ]},
      { id: 'dom-sales', icon: '💼', name: 'Sales & Marketing', objectives: [
        { id: 'obj-sales-12', name: 'Objectives 1–2', estimatedMinutes: 90 },
        { id: 'obj-sales-3', name: 'Objective 3', estimatedMinutes: 60 },
      ]},
      { id: 'dom-service', icon: '🎧', name: 'Service & Support', objectives: [
        { id: 'obj-service-1', name: 'Objectives 1–3', estimatedMinutes: 90 },
      ]},
      { id: 'dom-productivity', icon: '🤝', name: 'Productivity & Collaboration', objectives: [
        { id: 'obj-prod-1', name: 'Objective 1', estimatedMinutes: 60 },
        { id: 'obj-prod-24', name: 'Objectives 2–4', estimatedMinutes: 90 },
      ]},
      { id: 'dom-agentforce', icon: '🤖', name: 'Agentforce', objectives: [
        { id: 'obj-agent-1', name: 'Objectives 1–2', estimatedMinutes: 60 },
      ]},
    ];
  }

  function emptyState() {
    return {
      schemaVersion: SCHEMA_VERSION,
      domains: seedDomains(),
      concepts: {},      // id -> concept
      conceptOrder: [],  // preserves creation order globally
      createdAt: Date.now(),
    };
  }

  let state = null;

  function load() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) {
        state = emptyState();
        persist();
        return state;
      }
      const parsed = JSON.parse(raw);
      // simple forward-compatible merge in case new domains get added later
      state = parsed;
      if (!state.concepts) state.concepts = {};
      if (!state.conceptOrder) state.conceptOrder = Object.keys(state.concepts);
      return state;
    } catch (e) {
      console.error('DB load failed, starting fresh', e);
      state = emptyState();
      persist();
      return state;
    }
  }

  function persist() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  }

  function getState() {
    return state;
  }

  /* ---------------------- domains / objectives ---------------------- */

  function getDomains() {
    return state.domains;
  }

  function getDomain(domainId) {
    return state.domains.find(d => d.id === domainId) || null;
  }

  function getObjective(objectiveId) {
    for (const d of state.domains) {
      const o = d.objectives.find(o => o.id === objectiveId);
      if (o) return { objective: o, domain: d };
    }
    return null;
  }

  function updateObjectiveEstimate(objectiveId, minutes) {
    const found = getObjective(objectiveId);
    if (!found) return;
    found.objective.estimatedMinutes = Math.max(0, parseInt(minutes, 10) || 0);
    persist();
  }

  /* ------------------------------ concepts ---------------------------- */

  function uid(prefix) {
    return prefix + '-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  }

  function conceptsForObjective(objectiveId) {
    return state.conceptOrder
      .map(id => state.concepts[id])
      .filter(c => c && c.objectiveId === objectiveId);
  }

  function allConcepts() {
    return state.conceptOrder.map(id => state.concepts[id]).filter(Boolean);
  }

  function getConcept(conceptId) {
    return state.concepts[conceptId] || null;
  }

  function createConcept(objectiveId, title) {
    const id = uid('c');
    const concept = {
      id,
      objectiveId,
      title: title && title.trim() ? title.trim() : 'Untitled concept',
      createdAt: Date.now(),
      updatedAt: Date.now(),
      mastery: 'unknown', // unknown | learning | mastered
      sections: {
        overview: '',
        whenToUse: '',
        examImportance: '',
        commonTraps: '',
        examples: '',
        myNotes: '',
      },
      resources: {
        officialDocs: [],   // [{id,label,url}]
        trailhead: [],
        salesforceBen: [],
      },
      relatedConcepts: [],  // [conceptId]
      questionRefs: [],     // [{id, source, objectiveRef, questionNumber, note}]
      reviewHistory: [],    // [{id, date, mastery, note}]
    };
    state.concepts[id] = concept;
    state.conceptOrder.push(id);
    persist();
    return concept;
  }

  function updateConcept(conceptId, patch) {
    const c = state.concepts[conceptId];
    if (!c) return null;
    Object.assign(c, patch, { updatedAt: Date.now() });
    persist();
    return c;
  }

  function updateConceptSection(conceptId, sectionKey, value) {
    const c = state.concepts[conceptId];
    if (!c) return;
    c.sections[sectionKey] = value;
    c.updatedAt = Date.now();
    persist();
  }

  function setMastery(conceptId, mastery, note) {
    const c = state.concepts[conceptId];
    if (!c) return;
    c.mastery = mastery;
    c.updatedAt = Date.now();
    c.reviewHistory.unshift({
      id: uid('rev'),
      date: Date.now(),
      mastery,
      note: note || '',
    });
    persist();
  }

  function addReviewNote(conceptId, note) {
    const c = state.concepts[conceptId];
    if (!c || !note.trim()) return;
    c.reviewHistory.unshift({ id: uid('rev'), date: Date.now(), mastery: c.mastery, note: note.trim() });
    c.updatedAt = Date.now();
    persist();
  }

  function deleteReviewEntry(conceptId, entryId) {
    const c = state.concepts[conceptId];
    if (!c) return;
    c.reviewHistory = c.reviewHistory.filter(e => e.id !== entryId);
    persist();
  }

  function addQuestionRef(conceptId, ref) {
    const c = state.concepts[conceptId];
    if (!c) return;
    c.questionRefs.push({
      id: uid('qr'),
      source: ref.source || '',
      objectiveRef: ref.objectiveRef || '',
      questionNumber: ref.questionNumber || '',
      note: ref.note || '',
    });
    c.updatedAt = Date.now();
    persist();
  }

  function deleteQuestionRef(conceptId, refId) {
    const c = state.concepts[conceptId];
    if (!c) return;
    c.questionRefs = c.questionRefs.filter(r => r.id !== refId);
    persist();
  }

  function addResourceLink(conceptId, kind, label, url) {
    const c = state.concepts[conceptId];
    if (!c || (!label.trim() && !url.trim())) return;
    c.resources[kind].push({ id: uid('res'), label: label.trim() || url.trim(), url: url.trim() });
    c.updatedAt = Date.now();
    persist();
  }

  function deleteResourceLink(conceptId, kind, resId) {
    const c = state.concepts[conceptId];
    if (!c) return;
    c.resources[kind] = c.resources[kind].filter(r => r.id !== resId);
    persist();
  }

  function setRelatedConcepts(conceptId, relatedIds) {
    const c = state.concepts[conceptId];
    if (!c) return;
    c.relatedConcepts = relatedIds;
    c.updatedAt = Date.now();
    persist();
  }

  function deleteConcept(conceptId) {
    delete state.concepts[conceptId];
    state.conceptOrder = state.conceptOrder.filter(id => id !== conceptId);
    // clean dangling related-concept references
    allConcepts().forEach(c => {
      if (c.relatedConcepts.includes(conceptId)) {
        c.relatedConcepts = c.relatedConcepts.filter(id => id !== conceptId);
      }
    });
    persist();
  }

  function renameConcept(conceptId, title) {
    const c = state.concepts[conceptId];
    if (!c || !title.trim()) return;
    c.title = title.trim();
    c.updatedAt = Date.now();
    persist();
  }

  /* ------------------------------ stats ------------------------------ */

  function masteryCounts() {
    const counts = { unknown: 0, learning: 0, mastered: 0 };
    allConcepts().forEach(c => counts[c.mastery]++);
    return counts;
  }

  function objectiveProgress(objectiveId) {
    const concepts = conceptsForObjective(objectiveId);
    if (concepts.length === 0) return 0;
    const mastered = concepts.filter(c => c.mastery === 'mastered').length;
    return Math.round((mastered / concepts.length) * 100);
  }

  function domainProgress(domainId) {
    const domain = getDomain(domainId);
    if (!domain) return 0;
    const ids = domain.objectives.map(o => o.id);
    const concepts = allConcepts().filter(c => ids.includes(c.objectiveId));
    if (concepts.length === 0) return 0;
    const mastered = concepts.filter(c => c.mastery === 'mastered').length;
    return Math.round((mastered / concepts.length) * 100);
  }

  function overallProgress() {
    const all = allConcepts();
    if (all.length === 0) return 0;
    const mastered = all.filter(c => c.mastery === 'mastered').length;
    return Math.round((mastered / all.length) * 100);
  }

  function totalEstimatedMinutes() {
    let total = 0;
    state.domains.forEach(d => d.objectives.forEach(o => total += (o.estimatedMinutes || 0)));
    return total;
  }

  /* ------------------------------ import/export ------------------------------ */

  function exportJSON() {
    return JSON.stringify(state, null, 2);
  }

  // Merge-safe import. Existing concepts are never overwritten wholesale —
  // matching concepts (by id) are deep-merged (sections/resources/refs/history
  // are unioned, not replaced), and unknown concepts are simply added.
  // Pass { mode: 'replace' } to force a full wipe-and-restore instead.
  function importJSON(json, opts = {}) {
    const parsed = JSON.parse(json);
    if (!parsed || !parsed.concepts) throw new Error('Invalid knowledge base file');
    if (!parsed.conceptOrder) parsed.conceptOrder = Object.keys(parsed.concepts);

    const forceReplace = opts.mode === 'replace';
    const hasExistingData = state && Object.keys(state.concepts || {}).length > 0;

    if ((forceReplace || !hasExistingData) && parsed.domains) {
      state = parsed;
      persist();
      return { mode: 'replace', created: state.conceptOrder.length, updated: 0 };
    }

    let created = 0, updated = 0;
    Object.values(parsed.concepts).forEach(incoming => {
      const existing = state.concepts[incoming.id];
      if (!existing) {
        state.concepts[incoming.id] = incoming;
        state.conceptOrder.push(incoming.id);
        created++;
        return;
      }
      // merge editable sections: keep existing text, append incoming text if new
      Object.keys(incoming.sections || {}).forEach(key => {
        const cur = existing.sections[key] || '';
        const inc = incoming.sections[key] || '';
        if (inc && !cur.includes(inc)) {
          existing.sections[key] = cur ? `${cur}<hr>${inc}` : inc;
        }
      });
      // merge resource links (dedupe by label+url)
      ['officialDocs', 'trailhead', 'salesforceBen'].forEach(kind => {
        (incoming.resources?.[kind] || []).forEach(r => {
          const dup = existing.resources[kind].some(x => x.label === r.label && x.url === r.url);
          if (!dup) existing.resources[kind].push(r);
        });
      });
      // merge question references (dedupe by source+questionNumber)
      (incoming.questionRefs || []).forEach(r => {
        const dup = existing.questionRefs.some(x => x.source === r.source && x.questionNumber === r.questionNumber);
        if (!dup) existing.questionRefs.push(r);
      });
      // merge review history (dedupe by id)
      (incoming.reviewHistory || []).forEach(r => {
        if (!existing.reviewHistory.some(x => x.id === r.id)) existing.reviewHistory.unshift(r);
      });
      // merge related concepts
      (incoming.relatedConcepts || []).forEach(id => {
        if (!existing.relatedConcepts.includes(id)) existing.relatedConcepts.push(id);
      });
      // mastery: only adopt incoming mastery if the concept was still 'unknown'
      if (existing.mastery === 'unknown' && incoming.mastery && incoming.mastery !== 'unknown') {
        existing.mastery = incoming.mastery;
      }
      existing.updatedAt = Date.now();
      updated++;
    });
    persist();
    return { mode: 'merge', created, updated };
  }

  function resetAll() {
    state = emptyState();
    persist();
  }

  return {
    load, persist, getState,
    getDomains, getDomain, getObjective, updateObjectiveEstimate,
    conceptsForObjective, allConcepts, getConcept, createConcept, updateConcept,
    updateConceptSection, setMastery, addReviewNote, deleteReviewEntry,
    addQuestionRef, deleteQuestionRef, addResourceLink, deleteResourceLink,
    setRelatedConcepts, deleteConcept, renameConcept,
    masteryCounts, objectiveProgress, domainProgress, overallProgress, totalEstimatedMinutes,
    exportJSON, importJSON, resetAll,
  };
})();
