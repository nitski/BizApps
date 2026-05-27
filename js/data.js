const EXERCISES = [
  { id: 'lat_pulldown',   name: 'Lat Pulldown',        category: 'weights', fields: 'strength' },
  { id: 'seated_row',     name: 'Seated Row',           category: 'weights', fields: 'strength' },
  { id: 'biceps',         name: 'Biceps',               category: 'weights', fields: 'strength' },
  { id: 'triceps',        name: 'Triceps',              category: 'weights', fields: 'strength' },
  { id: 'chest_press',    name: 'Chest Press',          category: 'weights', fields: 'strength' },
  { id: 'pec_fly',        name: 'Pec Fly',              category: 'weights', fields: 'strength' },
  { id: 'crunches',       name: 'Crunches',             category: 'core',    fields: 'reps_only' },
  { id: 'elliptical',     name: 'Elliptical',           category: 'cardio',  fields: 'cardio' },
  { id: 'stationary_bike',name: 'Stationary Bike',      category: 'cardio',  fields: 'cardio' },
  { id: 'walk',           name: 'Walk',                 category: 'cardio',  fields: 'cardio' },
  { id: 'stretches',      name: 'Stretches & Warmup',   category: 'other',   fields: 'notes_only' },
  { id: 'sauna',          name: 'Sauna',                category: 'other',   fields: 'duration_only' },
];

const CATEGORY_ORDER = ['weights', 'core', 'cardio', 'other'];
const CATEGORY_LABELS = { weights: 'Weights', core: 'Core', cardio: 'Cardio', other: 'Other' };

// ── Storage helpers ──────────────────────────────────────────────────────────

function loadSessions() {
  try { return JSON.parse(localStorage.getItem('gym_sessions') || '[]'); }
  catch { return []; }
}

function saveSessions(sessions) {
  localStorage.setItem('gym_sessions', JSON.stringify(sessions));
}

function loadDraft() {
  try { return JSON.parse(localStorage.getItem('gym_draft') || 'null'); }
  catch { return null; }
}

function saveDraft(draft) {
  if (draft) localStorage.setItem('gym_draft', JSON.stringify(draft));
  else localStorage.removeItem('gym_draft');
}

function newSession() {
  return {
    id: Date.now().toString(),
    date: new Date().toISOString().slice(0, 10),
    exercises: [],
  };
}

function newSet() {
  return { reps: '', weight: '' };
}

function getExercise(id) {
  return EXERCISES.find(e => e.id === id);
}

function formatDate(iso) {
  const d = new Date(iso + 'T00:00:00');
  return d.toLocaleDateString('en-IE', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
}
