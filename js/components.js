/* ============================================================
   components.js — all page & widget rendering
   ============================================================ */

const Components = (() => {
  const { el, escapeHTML, formatMinutes, formatDate, timeAgo, MASTERY_META, openModal, closeModal, confirmDialog, toast, debounce } = Utils;

  /* ============================================================
     SIDEBAR
     ============================================================ */

  const collapsedDomains = new Set(JSON.parse(localStorage.getItem('sfkb_sidebar_collapsed') || '[]'));

  function persistCollapsed() {
    localStorage.setItem('sfkb_sidebar_collapsed', JSON.stringify([...collapsedDomains]));
  }

  function renderSidebar(activeRoute) {
    const nav = document.getElementById('sidebarNav');
    nav.innerHTML = '';

    // Dashboard link
    const dashLink = el('a', {
      class: 'nav-item nav-dashboard' + (activeRoute.type === 'dashboard' ? ' active' : ''),
      href: '#/dashboard',
    }, [el('span', { class: 'nav-icon' }, '🏠'), el('span', { class: 'nav-label' }, 'Dashboard')]);
    nav.appendChild(dashLink);

    const domains = DB.getDomains();
    domains.forEach(domain => {
      const isCollapsed = collapsedDomains.has(domain.id);
      const domainConceptCount = domain.objectives.reduce((sum, o) => sum + DB.conceptsForObjective(o.id).length, 0);
      const progress = DB.domainProgress(domain.id);

      const group = el('div', { class: 'nav-group' });

      const header = el('button', { class: 'nav-domain', type: 'button' }, [
        el('span', { class: 'nav-caret' + (isCollapsed ? ' collapsed' : '') }, '▾'),
        el('span', { class: 'nav-icon' }, domain.icon),
        el('span', { class: 'nav-label' }, domain.name),
        el('span', { class: 'nav-count' }, String(domainConceptCount)),
      ]);
      header.addEventListener('click', () => {
        if (collapsedDomains.has(domain.id)) collapsedDomains.delete(domain.id);
        else collapsedDomains.add(domain.id);
        persistCollapsed();
        renderSidebar(activeRoute);
      });
      group.appendChild(header);

      const miniTrack = el('div', { class: 'nav-domain-progress' }, el('div', { class: 'nav-domain-progress-fill', style: `width:${progress}%` }));
      group.appendChild(miniTrack);

      const objList = el('div', { class: 'nav-objectives' + (isCollapsed ? ' collapsed' : '') });
      domain.objectives.forEach(obj => {
        const count = DB.conceptsForObjective(obj.id).length;
        const objProgress = DB.objectiveProgress(obj.id);
        const isActive = activeRoute.type === 'objective' && activeRoute.id === obj.id;
        const link = el('a', {
          class: 'nav-item nav-objective' + (isActive ? ' active' : ''),
          href: `#/objective/${obj.id}`,
        }, [
          el('span', { class: 'nav-obj-dot', style: `--p:${objProgress}` }),
          el('span', { class: 'nav-label' }, obj.name),
          el('span', { class: 'nav-count' }, String(count)),
        ]);
        objList.appendChild(link);
      });
      group.appendChild(objList);
      nav.appendChild(group);
    });

    // overall progress in sidebar footer area
    const pct = DB.overallProgress();
    document.getElementById('sidebarOverallPct').textContent = pct + '%';
    document.getElementById('sidebarOverallFill').style.width = pct + '%';

    document.getElementById('topbarConceptCount').textContent =
      `${DB.allConcepts().length} concept${DB.allConcepts().length === 1 ? '' : 's'}`;
  }

  /* ============================================================
     BREADCRUMB
     ============================================================ */

  function renderBreadcrumb(parts) {
    const bc = document.getElementById('breadcrumb');
    bc.innerHTML = '';
    parts.forEach((part, i) => {
      if (i > 0) bc.appendChild(el('span', { class: 'crumb-sep' }, '/'));
      if (part.href) {
        bc.appendChild(el('a', { class: 'crumb', href: part.href }, part.label));
      } else {
        bc.appendChild(el('span', { class: 'crumb crumb-current' }, part.label));
      }
    });
  }

  /* ============================================================
     DASHBOARD
     ============================================================ */

  function renderDashboard(container) {
    renderBreadcrumb([{ label: 'Dashboard' }]);
    container.innerHTML = '';
    container.className = 'content page-dashboard';

    const all = DB.allConcepts();
    const counts = DB.masteryCounts();
    const overall = DB.overallProgress();
    const totalMinutes = DB.totalEstimatedMinutes();

    const header = el('div', { class: 'page-header fade-in' }, [
      el('div', {}, [
        el('h1', {}, 'Dashboard'),
        el('p', { class: 'page-subtitle' }, 'Your ADM-201 study overview, generated automatically from your knowledge base.'),
      ]),
    ]);
    container.appendChild(header);

    // stat cards
    const stats = el('div', { class: 'stat-grid fade-in' }, [
      statCard('Total concepts', all.length, '📚'),
      statCard('Mastered', counts.mastered, '🟢'),
      statCard('Learning', counts.learning, '🟡'),
      statCard('Weak / unknown', counts.unknown, '🔴'),
    ]);
    container.appendChild(stats);

    // overall progress card
    const overallCard = el('div', { class: 'card fade-in' }, [
      el('div', { class: 'card-row-between' }, [
        el('h3', {}, 'Study progress'),
        el('span', { class: 'muted' }, `${formatMinutes(totalMinutes)} planned`),
      ]),
      el('div', { class: 'progress-track large' }, el('div', { class: 'progress-fill', style: `width:${overall}%` })),
      el('div', { class: 'progress-caption' }, `${overall}% mastered · ${counts.mastered}/${all.length || 0} concepts`),
    ]);
    container.appendChild(overallCard);

    // progress by domain
    const domainCard = el('div', { class: 'card fade-in' });
    domainCard.appendChild(el('h3', {}, 'Progress by domain'));
    const domainList = el('div', { class: 'bar-list' });
    DB.getDomains().forEach(d => {
      const p = DB.domainProgress(d.id);
      const cnt = d.objectives.reduce((s, o) => s + DB.conceptsForObjective(o.id).length, 0);
      domainList.appendChild(barRow(`${d.icon} ${d.name}`, p, `${cnt} concept${cnt === 1 ? '' : 's'}`, `#/objective/${d.objectives[0]?.id || ''}`));
    });
    domainCard.appendChild(domainList);
    container.appendChild(domainCard);

    // progress by objective
    const objCard = el('div', { class: 'card fade-in' });
    objCard.appendChild(el('h3', {}, 'Progress by objective'));
    const objList = el('div', { class: 'bar-list' });
    DB.getDomains().forEach(d => {
      d.objectives.forEach(o => {
        const p = DB.objectiveProgress(o.id);
        const cnt = DB.conceptsForObjective(o.id).length;
        objList.appendChild(barRow(`${d.icon} ${d.name} · ${o.name}`, p, `${cnt} concept${cnt === 1 ? '' : 's'}`, `#/objective/${o.id}`));
      });
    });
    objCard.appendChild(objList);
    container.appendChild(objCard);

    if (all.length === 0) {
      container.appendChild(el('div', { class: 'empty-state fade-in' }, [
        el('div', { class: 'empty-emoji' }, '🌱'),
        el('h3', {}, 'Your knowledge base is empty'),
        el('p', {}, 'Open an objective from the sidebar and add your first concept to get started.'),
      ]));
    }
  }

  function statCard(label, value, emoji) {
    return el('div', { class: 'stat-card' }, [
      el('div', { class: 'stat-emoji' }, emoji),
      el('div', { class: 'stat-value' }, String(value)),
      el('div', { class: 'stat-label' }, label),
    ]);
  }

  function barRow(label, pct, caption, href) {
    const row = el('a', { class: 'bar-row', href: href || '#' }, [
      el('div', { class: 'bar-row-top' }, [
        el('span', { class: 'bar-label' }, label),
        el('span', { class: 'bar-pct' }, pct + '%'),
      ]),
      el('div', { class: 'progress-track' }, el('div', { class: 'progress-fill', style: `width:${pct}%` })),
      el('div', { class: 'bar-caption' }, caption),
    ]);
    return row;
  }

  /* ============================================================
     OBJECTIVE PAGE
     ============================================================ */

  function renderObjective(container, objectiveId) {
    const found = DB.getObjective(objectiveId);
    if (!found) {
      renderNotFound(container, 'Objective not found');
      return;
    }
    const { objective, domain } = found;

    renderBreadcrumb([
      { label: 'Dashboard', href: '#/dashboard' },
      { label: `${domain.icon} ${domain.name}` },
      { label: objective.name },
    ]);

    container.innerHTML = '';
    container.className = 'content page-objective';

    const concepts = DB.conceptsForObjective(objectiveId);
    const progress = DB.objectiveProgress(objectiveId);
    const counts = { unknown: 0, learning: 0, mastered: 0 };
    concepts.forEach(c => counts[c.mastery]++);

    const header = el('div', { class: 'page-header fade-in' }, [
      el('div', {}, [
        el('div', { class: 'eyebrow' }, `${domain.icon} ${domain.name}`),
        el('h1', {}, objective.name),
      ]),
      el('button', { class: 'primary-btn', onclick: () => openNewConceptModal(objectiveId) }, '+ New Concept'),
    ]);
    container.appendChild(header);

    const metaRow = el('div', { class: 'meta-grid fade-in' }, [
      metaCard('Progress', progress + '%', progressRing(progress)),
      metaCard('Estimated time', formatMinutes(objective.estimatedMinutes), null, () => openEstimateModal(objective)),
      metaCard('Concepts', String(concepts.length)),
      metaCard('Mastered', `${counts.mastered} / ${concepts.length || 0}`),
    ]);
    container.appendChild(metaRow);

    const listSection = el('div', { class: 'fade-in' });
    listSection.appendChild(el('h3', { class: 'section-title' }, 'Concepts'));

    if (concepts.length === 0) {
      listSection.appendChild(el('div', { class: 'empty-state' }, [
        el('div', { class: 'empty-emoji' }, '📄'),
        el('h3', {}, 'No concepts yet'),
        el('p', {}, 'Add the first concept for this objective — e.g. a term, a feature, or a rule you need to know for the exam.'),
        el('button', { class: 'primary-btn', onclick: () => openNewConceptModal(objectiveId) }, '+ New Concept'),
      ]));
    } else {
      const grid = el('div', { class: 'concept-grid' });
      concepts.forEach(c => grid.appendChild(conceptCard(c)));
      listSection.appendChild(grid);
    }
    container.appendChild(listSection);
  }

  function metaCard(label, value, ringNode, onClick) {
    const card = el('div', { class: 'meta-card' + (onClick ? ' clickable' : '') }, [
      ringNode || null,
      el('div', {}, [
        el('div', { class: 'meta-value' }, value),
        el('div', { class: 'meta-label' }, label),
      ]),
    ]);
    if (onClick) card.addEventListener('click', onClick);
    return card;
  }

  function progressRing(pct) {
    const r = 16;
    const c = 2 * Math.PI * r;
    const offset = c - (pct / 100) * c;
    const wrap = el('div', { class: 'ring-wrap' });
    wrap.innerHTML = `
      <svg width="40" height="40" viewBox="0 0 40 40">
        <circle cx="20" cy="20" r="${r}" fill="none" stroke="var(--border)" stroke-width="4"/>
        <circle cx="20" cy="20" r="${r}" fill="none" stroke="var(--accent-2)" stroke-width="4"
          stroke-dasharray="${c}" stroke-dashoffset="${offset}" stroke-linecap="round"
          transform="rotate(-90 20 20)"/>
      </svg>`;
    return wrap;
  }

  function conceptCard(concept) {
    const meta = MASTERY_META[concept.mastery];
    const card = el('a', { class: 'concept-card hex-accent', href: `#/concept/${concept.id}` }, [
      el('div', { class: 'concept-card-top' }, [
        el('span', { class: 'hex-badge', style: `--hex-color:${meta.color}` }, meta.dot),
        el('span', { class: 'mastery-chip', style: `color:${meta.color}` }, meta.label),
      ]),
      el('div', { class: 'concept-card-title' }, concept.title),
      el('div', { class: 'concept-card-sub' }, concept.sections.overview
        ? stripHTML(concept.sections.overview).slice(0, 90)
        : 'No overview yet'),
      el('div', { class: 'concept-card-foot' }, [
        el('span', {}, `${concept.questionRefs.length} exam ref${concept.questionRefs.length === 1 ? '' : 's'}`),
        el('span', {}, timeAgo(concept.updatedAt)),
      ]),
    ]);
    return card;
  }

  function stripHTML(html) {
    const tmp = document.createElement('div');
    tmp.innerHTML = html;
    return tmp.textContent || '';
  }

  function openEstimateModal(objective) {
    const wrap = el('div', { class: 'modal-form' });
    wrap.appendChild(el('h3', {}, 'Estimated study time'));
    const input = el('input', { type: 'number', min: '0', step: '5', value: String(objective.estimatedMinutes || 0), class: 'modal-input' });
    wrap.appendChild(el('label', { class: 'modal-label' }, 'Minutes'));
    wrap.appendChild(input);
    const actions = el('div', { class: 'modal-actions' }, [
      el('button', { class: 'ghost-btn', onclick: closeModal }, 'Cancel'),
      el('button', { class: 'primary-btn', onclick: () => {
        DB.updateObjectiveEstimate(objective.id, input.value);
        closeModal();
        Router.refresh();
        toast('Estimated time updated');
      }}, 'Save'),
    ]);
    wrap.appendChild(actions);
    openModal(wrap);
  }

  function openNewConceptModal(objectiveId) {
    const wrap = el('div', { class: 'modal-form' });
    wrap.appendChild(el('h3', {}, 'New concept'));
    wrap.appendChild(el('label', { class: 'modal-label' }, 'Title'));
    const input = el('input', { type: 'text', class: 'modal-input', placeholder: 'e.g. Business Hours' });
    wrap.appendChild(input);
    const actions = el('div', { class: 'modal-actions' }, [
      el('button', { class: 'ghost-btn', onclick: closeModal }, 'Cancel'),
      el('button', { class: 'primary-btn', onclick: () => submit() }, 'Create'),
    ]);
    wrap.appendChild(actions);
    input.addEventListener('keydown', (e) => { if (e.key === 'Enter') submit(); });
    function submit() {
      if (!input.value.trim()) { input.classList.add('input-error'); return; }
      const c = DB.createConcept(objectiveId, input.value);
      closeModal();
      location.hash = `#/concept/${c.id}`;
      toast('Concept created');
    }
    openModal(wrap);
  }

  function renderNotFound(container, message) {
    container.innerHTML = '';
    container.appendChild(el('div', { class: 'empty-state fade-in' }, [
      el('div', { class: 'empty-emoji' }, '🕳️'),
      el('h3', {}, message),
      el('a', { class: 'primary-btn', href: '#/dashboard', style: 'text-decoration:none;display:inline-block' }, 'Back to dashboard'),
    ]));
  }

  /* ============================================================
     CONCEPT PAGE
     ============================================================ */

  const SECTION_DEFS = [
    { key: 'overview', label: 'Overview', hint: 'What is it, in plain terms?' },
    { key: 'whenToUse', label: 'When to use', hint: 'Scenarios and business cases where this applies.' },
    { key: 'examImportance', label: 'Exam importance', hint: 'How heavily is this tested? Which objectives?' },
    { key: 'commonTraps', label: 'Common exam traps', hint: 'Wording tricks, edge cases, easy mistakes.' },
    { key: 'examples', label: 'Examples', hint: 'Concrete examples or configurations.' },
    { key: 'myNotes', label: 'My notes', hint: 'Anything in your own words.' },
  ];

  function renderConcept(container, conceptId) {
    const concept = DB.getConcept(conceptId);
    if (!concept) {
      renderNotFound(container, 'Concept not found');
      return;
    }
    const found = DB.getObjective(concept.objectiveId);

    renderBreadcrumb([
      { label: 'Dashboard', href: '#/dashboard' },
      { label: found ? `${found.domain.icon} ${found.domain.name}` : '' },
      { label: found ? found.objective.name : '', href: found ? `#/objective/${found.objective.id}` : null },
      { label: concept.title },
    ]);

    container.innerHTML = '';
    container.className = 'content page-concept';

    /* ---- header ---- */
    const titleInput = el('h1', {
      class: 'concept-title-edit', contenteditable: 'true', spellcheck: 'false',
    }, concept.title);
    titleInput.addEventListener('blur', () => {
      const val = titleInput.textContent.trim();
      if (val && val !== concept.title) {
        DB.renameConcept(concept.id, val);
        renderSidebar(Router.currentRoute());
        toast('Renamed');
      } else {
        titleInput.textContent = concept.title;
      }
    });
    titleInput.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); titleInput.blur(); } });

    const deleteBtn = el('button', { class: 'icon-btn danger', title: 'Delete concept', onclick: async () => {
      const ok = await confirmDialog({ title: 'Delete concept?', message: `"${concept.title}" and all of its notes will be permanently deleted.` });
      if (ok) {
        const objId = concept.objectiveId;
        DB.deleteConcept(concept.id);
        toast('Concept deleted');
        location.hash = `#/objective/${objId}`;
      }
    }}, svgTrash());

    const header = el('div', { class: 'page-header concept-header fade-in' }, [
      el('div', { class: 'concept-header-main' }, [
        el('div', { class: 'eyebrow' }, found ? `${found.domain.icon} ${found.domain.name} · ${found.objective.name}` : ''),
        titleInput,
      ]),
      deleteBtn,
    ]);
    container.appendChild(header);

    /* ---- mastery + review ---- */
    container.appendChild(masteryPanel(concept));

    /* ---- editable sections ---- */
    const sectionsWrap = el('div', { class: 'sections-grid fade-in' });
    SECTION_DEFS.forEach(def => sectionsWrap.appendChild(sectionBlock(concept, def)));
    container.appendChild(sectionsWrap);

    /* ---- resources ---- */
    container.appendChild(resourcesPanel(concept));

    /* ---- related concepts ---- */
    container.appendChild(relatedPanel(concept));

    /* ---- question references ---- */
    container.appendChild(questionRefsPanel(concept));

    /* ---- review history ---- */
    container.appendChild(reviewHistoryPanel(concept));
  }

  function svgTrash() {
    const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    s.setAttribute('width', '16'); s.setAttribute('height', '16'); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('fill', 'none');
    s.innerHTML = '<path d="M4 7h16M9 7V4h6v3m-8 0l1 13a1 1 0 001 1h8a1 1 0 001-1l1-13" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>';
    return s;
  }

  function sectionBlock(concept, def) {
    const card = el('div', { class: 'card section-card' });
    card.appendChild(el('div', { class: 'card-row-between' }, [
      el('h3', {}, def.label),
      el('span', { class: 'muted small' }, def.hint),
    ]));
    const textarea = el('div', {
      class: 'editable-area', contenteditable: 'true', spellcheck: 'false',
      'data-placeholder': `Write ${def.label.toLowerCase()}…`,
    });
    textarea.innerHTML = concept.sections[def.key] || '';
    const save = debounce(() => {
      DB.updateConceptSection(concept.id, def.key, textarea.innerHTML);
    }, 500);
    textarea.addEventListener('input', save);
    card.appendChild(textarea);
    return card;
  }

  function masteryPanel(concept) {
    const card = el('div', { class: 'card mastery-card fade-in' });
    card.appendChild(el('h3', {}, 'Mastery level'));
    const row = el('div', { class: 'mastery-row' });
    ['unknown', 'learning', 'mastered'].forEach(level => {
      const meta = MASTERY_META[level];
      const btn = el('button', {
        class: 'mastery-btn' + (concept.mastery === level ? ' active' : ''),
        style: `--m-color:${meta.color}`,
        onclick: () => {
          DB.setMastery(concept.id, level);
          renderSidebar(Router.currentRoute());
          Router.refresh();
          toast(`Marked as ${meta.label}`);
        },
      }, [el('span', {}, meta.dot), el('span', {}, meta.label)]);
      row.appendChild(btn);
    });
    card.appendChild(row);
    return card;
  }

  function resourcesPanel(concept) {
    const card = el('div', { class: 'card fade-in' });
    card.appendChild(el('h3', {}, 'Resources'));
    const kinds = [
      { key: 'officialDocs', label: 'Official documentation' },
      { key: 'trailhead', label: 'Trailhead' },
      { key: 'salesforceBen', label: 'Salesforce Ben' },
    ];
    const grid = el('div', { class: 'resource-grid' });
    kinds.forEach(k => grid.appendChild(resourceColumn(concept, k.key, k.label)));
    card.appendChild(grid);
    return card;
  }

  function resourceColumn(concept, kind, label) {
    const col = el('div', { class: 'resource-col' });
    col.appendChild(el('div', { class: 'resource-col-title' }, label));
    const list = el('div', { class: 'resource-list' });
    concept.resources[kind].forEach(r => {
      list.appendChild(el('div', { class: 'resource-item' }, [
        r.url ? el('a', { href: r.url, target: '_blank', rel: 'noopener' }, r.label) : el('span', {}, r.label),
        el('button', { class: 'icon-btn tiny', title: 'Remove', onclick: () => {
          DB.deleteResourceLink(concept.id, kind, r.id);
          Router.refresh();
        }}, '✕'),
      ]));
    });
    col.appendChild(list);

    const addRow = el('div', { class: 'resource-add-row' });
    const labelInput = el('input', { type: 'text', placeholder: 'Label', class: 'mini-input' });
    const urlInput = el('input', { type: 'text', placeholder: 'https://…', class: 'mini-input' });
    const addBtn = el('button', { class: 'ghost-btn small', onclick: () => {
      if (!labelInput.value.trim() && !urlInput.value.trim()) return;
      DB.addResourceLink(concept.id, kind, labelInput.value, urlInput.value);
      Router.refresh();
    }}, '+ Add');
    addRow.appendChild(labelInput);
    addRow.appendChild(urlInput);
    addRow.appendChild(addBtn);
    col.appendChild(addRow);
    return col;
  }

  function relatedPanel(concept) {
    const card = el('div', { class: 'card fade-in' });
    card.appendChild(el('div', { class: 'card-row-between' }, [
      el('h3', {}, 'Related concepts'),
    ]));

    const chips = el('div', { class: 'chip-row' });
    if (concept.relatedConcepts.length === 0) {
      chips.appendChild(el('span', { class: 'muted small' }, 'No related concepts linked yet.'));
    }
    concept.relatedConcepts.forEach(id => {
      const rc = DB.getConcept(id);
      if (!rc) return;
      chips.appendChild(el('a', { class: 'chip', href: `#/concept/${rc.id}` }, [
        rc.title,
        el('span', { class: 'chip-remove', onclick: (e) => {
          e.preventDefault(); e.stopPropagation();
          const updated = concept.relatedConcepts.filter(x => x !== id);
          DB.setRelatedConcepts(concept.id, updated);
          Router.refresh();
        }}, ' ✕'),
      ]));
    });
    card.appendChild(chips);

    const addWrap = el('div', { class: 'related-add' });
    const select = el('select', { class: 'mini-input' });
    select.appendChild(el('option', { value: '' }, 'Link a concept…'));
    DB.allConcepts()
      .filter(c => c.id !== concept.id && !concept.relatedConcepts.includes(c.id))
      .forEach(c => select.appendChild(el('option', { value: c.id }, c.title)));
    const addBtn = el('button', { class: 'ghost-btn small', onclick: () => {
      if (!select.value) return;
      DB.setRelatedConcepts(concept.id, [...concept.relatedConcepts, select.value]);
      Router.refresh();
    }}, '+ Link');
    addWrap.appendChild(select);
    addWrap.appendChild(addBtn);
    card.appendChild(addWrap);
    return card;
  }

  function questionRefsPanel(concept) {
    const card = el('div', { class: 'card fade-in' });
    card.appendChild(el('h3', {}, 'Questions where this appeared'));

    const list = el('div', { class: 'ref-list' });
    if (concept.questionRefs.length === 0) {
      list.appendChild(el('div', { class: 'muted small' }, 'No exam references logged yet.'));
    }
    concept.questionRefs.forEach(r => {
      list.appendChild(el('div', { class: 'ref-item' }, [
        el('div', { class: 'ref-item-main' }, [
          el('span', { class: 'ref-source' }, r.source || 'Source'),
          r.objectiveRef ? el('span', { class: 'ref-tag' }, r.objectiveRef) : null,
          r.questionNumber ? el('span', { class: 'ref-tag' }, `Q${r.questionNumber}`) : null,
        ]),
        r.note ? el('div', { class: 'ref-note' }, r.note) : null,
        el('button', { class: 'icon-btn tiny', title: 'Remove', onclick: () => {
          DB.deleteQuestionRef(concept.id, r.id);
          Router.refresh();
        }}, '✕'),
      ]));
    });
    card.appendChild(list);

    const form = el('div', { class: 'ref-form' });
    const source = el('input', { class: 'mini-input', placeholder: 'Source (e.g. Focus on Force)' });
    const objRef = el('input', { class: 'mini-input', placeholder: 'e.g. Configuration Objective 1' });
    const qnum = el('input', { class: 'mini-input', placeholder: 'Question #', style: 'max-width:110px' });
    const note = el('input', { class: 'mini-input', placeholder: 'Note (optional)' });
    const addBtn = el('button', { class: 'ghost-btn small', onclick: () => {
      if (!source.value.trim()) { source.classList.add('input-error'); return; }
      DB.addQuestionRef(concept.id, {
        source: source.value, objectiveRef: objRef.value, questionNumber: qnum.value, note: note.value,
      });
      Router.refresh();
    }}, '+ Add reference');
    form.appendChild(source); form.appendChild(objRef); form.appendChild(qnum); form.appendChild(note); form.appendChild(addBtn);
    card.appendChild(form);
    return card;
  }

  function reviewHistoryPanel(concept) {
    const card = el('div', { class: 'card fade-in' });
    card.appendChild(el('div', { class: 'card-row-between' }, [el('h3', {}, 'Review history')]));

    const noteRow = el('div', { class: 'review-add-row' });
    const noteInput = el('input', { class: 'mini-input', placeholder: 'Log a review note…' });
    const addBtn = el('button', { class: 'ghost-btn small', onclick: () => {
      if (!noteInput.value.trim()) return;
      DB.addReviewNote(concept.id, noteInput.value);
      Router.refresh();
    }}, '+ Log review');
    noteInput.addEventListener('keydown', e => { if (e.key === 'Enter') addBtn.click(); });
    noteRow.appendChild(noteInput); noteRow.appendChild(addBtn);
    card.appendChild(noteRow);

    const timeline = el('div', { class: 'timeline' });
    if (concept.reviewHistory.length === 0) {
      timeline.appendChild(el('div', { class: 'muted small' }, 'No review history yet.'));
    }
    concept.reviewHistory.forEach(entry => {
      const meta = MASTERY_META[entry.mastery];
      timeline.appendChild(el('div', { class: 'timeline-item' }, [
        el('span', { class: 'timeline-dot', style: `background:${meta.color}` }),
        el('div', { class: 'timeline-body' }, [
          el('div', { class: 'timeline-top' }, [
            el('span', {}, meta.label),
            el('span', { class: 'muted small' }, formatDate(entry.date)),
          ]),
          entry.note ? el('div', { class: 'timeline-note' }, entry.note) : null,
        ]),
        el('button', { class: 'icon-btn tiny', title: 'Remove entry', onclick: () => {
          DB.deleteReviewEntry(concept.id, entry.id);
          Router.refresh();
        }}, '✕'),
      ]));
    });
    card.appendChild(timeline);
    return card;
  }

  return {
    renderSidebar, renderBreadcrumb, renderDashboard, renderObjective, renderConcept, renderNotFound,
  };
})();
