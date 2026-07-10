/* ============================================================
   search.js — instant search over concept titles + section text
   ============================================================ */

const Search = (() => {

  function buildHaystack(concept) {
    const s = concept.sections;
    return [
      concept.title,
      s.overview, s.whenToUse, s.examImportance, s.commonTraps, s.examples, s.myNotes,
    ].join(' ').toLowerCase();
  }

  function query(term) {
    term = (term || '').trim().toLowerCase();
    if (!term) return [];
    const all = DB.allConcepts();
    const results = [];
    all.forEach(c => {
      const hay = buildHaystack(c);
      const titleIdx = c.title.toLowerCase().indexOf(term);
      const bodyIdx = hay.indexOf(term);
      if (titleIdx !== -1 || bodyIdx !== -1) {
        const found = DB.getObjective(c.objectiveId);
        results.push({
          concept: c,
          domain: found ? found.domain : null,
          objective: found ? found.objective : null,
          score: titleIdx !== -1 ? (100 - titleIdx) : (50 - Math.min(bodyIdx, 49)),
          matchInTitle: titleIdx !== -1,
        });
      }
    });
    results.sort((a, b) => b.score - a.score);
    return results.slice(0, 20);
  }

  return { query };
})();
