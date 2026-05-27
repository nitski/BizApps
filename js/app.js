// ── State ─────────────────────────────────────────────────────────────────
let currentView = 'log';
let draft = null;         // active session being logged
let sessions = [];        // saved sessions

// ── Init ──────────────────────────────────────────────────────────────────
document.addEventListener('DOMContentLoaded', () => {
  sessions = loadSessions();
  draft = loadDraft();
  renderNav();
  showView('log');
  registerSW();
});

function registerSW() {
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(() => {});
}

// ── Navigation ────────────────────────────────────────────────────────────
function showView(name) {
  currentView = name;
  document.querySelectorAll('.view').forEach(v => v.classList.toggle('active', v.id === name + '-view'));
  renderNav();
  if (name === 'log') renderLog();
  if (name === 'history') renderHistory();
}

function renderNav() {
  document.querySelectorAll('nav button').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.view === currentView);
  });
}

// ── Log View ──────────────────────────────────────────────────────────────
function renderLog() {
  const view = document.getElementById('log-view');
  if (!draft) {
    view.innerHTML = `
      <div id="log-empty">
        <p class="text-dim">No active session.<br>Start a new one to begin logging.</p>
        <button class="btn btn-primary btn-full" onclick="startSession()">+ Start Session</button>
      </div>`;
  } else {
    view.innerHTML = buildSessionForm();
    restoreInputValues();
  }
}

function startSession() {
  draft = newSession();
  saveDraft(draft);
  renderLog();
}

function buildSessionForm() {
  const addedIds = new Set(draft.exercises.map(e => e.id));

  const exerciseCards = draft.exercises.map((ex, idx) => buildExCard(ex, idx)).join('');

  const chipsByCategory = CATEGORY_ORDER.map(cat => {
    const items = EXERCISES.filter(e => e.category === cat);
    const chips = items.map(e => `
      <button class="ex-chip ${addedIds.has(e.id) ? 'added' : ''}"
        onclick="addExercise('${e.id}')" data-exid="${e.id}">${e.name}</button>`).join('');
    return `<div class="category-group">
      <div class="category-label">${CATEGORY_LABELS[cat]}</div>
      <div class="exercise-chips">${chips}</div>
    </div>`;
  }).join('');

  return `
    <div class="session-meta">
      <span class="session-date">${formatDate(draft.date)}</span>
      <button class="btn-icon" onclick="changeDate()" title="Change date">📅</button>
    </div>

    <div id="exercise-cards">${exerciseCards}</div>

    <div id="add-exercise-section">
      <p class="text-sm text-dim" style="margin-bottom:12px">Add exercise:</p>
      ${chipsByCategory}
    </div>

    <hr class="divider">
    <div class="session-actions">
      <button class="btn btn-danger" onclick="discardSession()">Discard</button>
      <button class="btn btn-green" onclick="finishSession()">Save Session</button>
    </div>`;
}

function buildExCard(ex, idx) {
  const exercise = getExercise(ex.id);
  const cat = exercise ? CATEGORY_LABELS[exercise.category] : '';
  let body = '';

  if (ex.fields === 'strength') {
    const header = `<div class="sets-header strength"><span>#</span><span>Reps</span><span>Weight (kg)</span><span></span></div>`;
    const rows = ex.sets.map((s, si) => `
      <div class="set-row strength" data-exidx="${idx}" data-setidx="${si}">
        <span class="set-num">${si + 1}</span>
        <input class="set-input" type="number" inputmode="numeric" placeholder="—"
          value="${s.reps}" onchange="updateSet(${idx},${si},'reps',this.value)" data-field="reps">
        <input class="set-input" type="number" inputmode="decimal" placeholder="—"
          value="${s.weight}" onchange="updateSet(${idx},${si},'weight',this.value)" data-field="weight">
        <button class="btn-icon" onclick="removeSet(${idx},${si})" style="font-size:0.9rem">✕</button>
      </div>`).join('');
    body = header + rows + `<div class="add-set-row"><button class="btn btn-ghost btn-sm" onclick="addSet(${idx})">+ Add Set</button></div>`;
  }

  else if (ex.fields === 'reps_only') {
    const header = `<div class="sets-header reps_only"><span>#</span><span>Reps</span><span></span></div>`;
    const rows = ex.sets.map((s, si) => `
      <div class="set-row reps_only" data-exidx="${idx}" data-setidx="${si}">
        <span class="set-num">${si + 1}</span>
        <input class="set-input" type="number" inputmode="numeric" placeholder="—"
          value="${s.reps}" onchange="updateSet(${idx},${si},'reps',this.value)" data-field="reps">
        <button class="btn-icon" onclick="removeSet(${idx},${si})" style="font-size:0.9rem">✕</button>
      </div>`).join('');
    body = header + rows + `<div class="add-set-row"><button class="btn btn-ghost btn-sm" onclick="addSet(${idx})">+ Add Set</button></div>`;
  }

  else if (ex.fields === 'cardio') {
    body = `<div class="cardio-grid">
      <div class="field-row">
        <div class="field-label">Duration (min)</div>
        <input class="field-input" type="number" inputmode="numeric" placeholder="—"
          value="${ex.duration || ''}" onchange="updateCardio(${idx},'duration',this.value)">
      </div>
      <div class="field-row">
        <div class="field-label">Distance (km)</div>
        <input class="field-input" type="number" inputmode="decimal" placeholder="—"
          value="${ex.distance || ''}" onchange="updateCardio(${idx},'distance',this.value)">
      </div>
    </div>
    <div class="field-row">
      <div class="field-label">Notes</div>
      <textarea class="field-input" placeholder="Level, resistance…" onchange="updateCardio(${idx},'notes',this.value)">${ex.notes || ''}</textarea>
    </div>`;
  }

  else if (ex.fields === 'duration_only') {
    body = `<div class="field-row">
      <div class="field-label">Duration (min)</div>
      <input class="field-input" type="number" inputmode="numeric" placeholder="—"
        value="${ex.duration || ''}" onchange="updateCardio(${idx},'duration',this.value)" style="max-width:140px">
    </div>`;
  }

  else if (ex.fields === 'notes_only') {
    body = `<div class="field-row">
      <div class="field-label">Notes</div>
      <textarea class="field-input" placeholder="What did you do?" onchange="updateCardio(${idx},'notes',this.value)">${ex.notes || ''}</textarea>
    </div>`;
  }

  return `<div class="ex-card" id="excard-${idx}">
    <div class="ex-card-header">
      <span class="ex-name">${ex.name}</span>
      <div style="display:flex;gap:8px;align-items:center">
        <span class="ex-category">${cat}</span>
        <button class="btn-icon" onclick="removeExercise(${idx})" style="font-size:0.85rem;color:var(--red)">✕</button>
      </div>
    </div>
    ${body}
  </div>`;
}

// ── Draft mutations (re-render only changed card where possible) ──────────
function addExercise(id) {
  if (draft.exercises.find(e => e.id === id)) return;
  const exercise = getExercise(id);
  const entry = { id, name: exercise.name, fields: exercise.fields };
  if (exercise.fields === 'strength' || exercise.fields === 'reps_only') {
    entry.sets = [newSet()];
  }
  draft.exercises.push(entry);
  saveDraft(draft);
  renderLog();
}

function removeExercise(idx) {
  draft.exercises.splice(idx, 1);
  saveDraft(draft);
  renderLog();
}

function addSet(exIdx) {
  draft.exercises[exIdx].sets.push(newSet());
  saveDraft(draft);
  // Re-render just the card
  const card = document.getElementById(`excard-${exIdx}`);
  if (card) card.outerHTML = buildExCard(draft.exercises[exIdx], exIdx);
  else renderLog();
}

function removeSet(exIdx, setIdx) {
  const sets = draft.exercises[exIdx].sets;
  if (sets.length <= 1) { removeExercise(exIdx); return; }
  sets.splice(setIdx, 1);
  saveDraft(draft);
  renderLog();
}

function updateSet(exIdx, setIdx, field, value) {
  draft.exercises[exIdx].sets[setIdx][field] = value;
  saveDraft(draft);
}

function updateCardio(exIdx, field, value) {
  draft.exercises[exIdx][field] = value;
  saveDraft(draft);
}

// Preserve input focus/values after re-render isn't needed for non-set inputs
// but we need to keep textarea values in sync since onchange fires on blur.
function restoreInputValues() {
  // Inputs write back to draft on change, so draft is source of truth.
}

function changeDate() {
  const d = prompt('Enter date (YYYY-MM-DD):', draft.date);
  if (d && /^\d{4}-\d{2}-\d{2}$/.test(d)) {
    draft.date = d;
    saveDraft(draft);
    renderLog();
  }
}

function discardSession() {
  if (!confirm('Discard this session?')) return;
  draft = null;
  saveDraft(null);
  renderLog();
}

function finishSession() {
  if (draft.exercises.length === 0) { alert('Add at least one exercise first.'); return; }
  sessions.unshift(draft);
  saveSessions(sessions);
  draft = null;
  saveDraft(null);
  showView('history');
}

// ── History View ──────────────────────────────────────────────────────────
function renderHistory() {
  const view = document.getElementById('history-view');
  if (sessions.length === 0) {
    view.innerHTML = `<div class="history-empty"><p class="text-dim">No saved sessions yet.<br>Log your first session to see it here.</p></div>`;
    return;
  }
  view.innerHTML = sessions.map((s, idx) => buildHistCard(s, idx)).join('');
}

function buildHistCard(session, idx) {
  const chips = session.exercises.map(e => `<span class="hist-chip">${e.name}</span>`).join('');
  return `<div class="hist-card" onclick="openDetail(${idx})">
    <div class="hist-card-header">
      <span class="hist-date">${formatDate(session.date)}</span>
      <span class="hist-count">${session.exercises.length} exercise${session.exercises.length !== 1 ? 's' : ''}</span>
    </div>
    <div class="hist-chips">${chips}</div>
  </div>`;
}

// ── Detail Modal ──────────────────────────────────────────────────────────
function openDetail(idx) {
  const session = sessions[idx];
  const details = session.exercises.map(ex => {
    let content = '';
    if (ex.fields === 'strength') {
      content = ex.sets.map((s, i) => {
        const w = s.weight ? ` × ${s.weight}kg` : '';
        return `<div class="detail-set">Set ${i+1}: ${s.reps || '—'} reps${w}</div>`;
      }).join('');
    } else if (ex.fields === 'reps_only') {
      content = ex.sets.map((s, i) =>
        `<div class="detail-set">Set ${i+1}: ${s.reps || '—'} reps</div>`).join('');
    } else if (ex.fields === 'cardio') {
      const parts = [];
      if (ex.duration) parts.push(`${ex.duration} min`);
      if (ex.distance) parts.push(`${ex.distance} km`);
      if (ex.notes)    parts.push(ex.notes);
      content = `<div class="detail-field">${parts.join(' · ') || '—'}</div>`;
    } else if (ex.fields === 'duration_only') {
      content = `<div class="detail-field">${ex.duration ? ex.duration + ' min' : '—'}</div>`;
    } else if (ex.fields === 'notes_only') {
      content = `<div class="detail-field">${ex.notes || '—'}</div>`;
    }
    return `<div class="detail-ex"><div class="detail-ex-name">${ex.name}</div>${content}</div>`;
  }).join('');

  document.getElementById('modal-date').textContent = formatDate(session.date);
  document.getElementById('modal-body').innerHTML = details;
  document.getElementById('modal-delete-btn').onclick = () => deleteSession(idx);
  document.getElementById('detail-modal').classList.add('open');
}

function closeDetail() {
  document.getElementById('detail-modal').classList.remove('open');
}

function deleteSession(idx) {
  if (!confirm('Delete this session?')) return;
  sessions.splice(idx, 1);
  saveSessions(sessions);
  closeDetail();
  renderHistory();
}
