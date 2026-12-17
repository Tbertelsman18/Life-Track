// The data store. All of your data lives in one object that is saved to
// this device's storage (localStorage) every time something changes.
// Nothing is ever sent anywhere.

import * as D from './dates.js';

const STORAGE_KEY = 'lifeTracker.data';
export const DATA_VERSION = 2;

export const SECTION_COLORS = [
  '#4f7cac', // dusk blue
  '#5b8c6b', // sage green
  '#b5654f', // terracotta
  '#c39239', // ochre
  '#8a76b5', // lavender
  '#b86f8f', // rose
  '#3f8f8a', // teal
  '#c47c48', // clay
  '#6b7a86', // slate
  '#8f7356', // walnut
];

// The brighter colors used before the redesign, mapped to their calmer versions.
const OLD_COLORS = ['#3b82f6', '#22a06b', '#e5484d', '#f59e0b', '#8b5cf6', '#ec4899', '#14b8a6', '#f97316', '#64748b', '#a16207'];
const calmer = (c) => { const i = OLD_COLORS.indexOf(c); return i >= 0 ? SECTION_COLORS[i] : c; };

export const LEAD_TIMES = [
  { id: '1d', label: '1 day', days: 1 },
  { id: '3d', label: '3 days', days: 3 },
  { id: '1w', label: '1 week', days: 7 },
  { id: '2w', label: '2 weeks', days: 14 },
  { id: '1m', label: '1 month', days: 30 },
];

// The Goals feature is switched off for now. Your goals data is kept safe in
// storage and backups; set this back to true to bring the Goals tab back.
export const GOALS_ON = false;

export const PROJECT_STATUSES = ['Not started', 'In progress', 'Stuck', 'Done'];

export function uid() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}

const nowISO = () => new Date().toISOString();

function defaultData() {
  return {
    version: DATA_VERSION,
    settings: { defaultView: 'day' },
    sections: [
      { id: 'work', name: 'Work', color: '#4f7cac' },
      { id: 'personal', name: 'Personal', color: '#5b8c6b' },
    ],
    tasks: [],
    events: [],
    dailyCheck: { items: [], done: {} },
    projects: [],
    yearlyGoals: [],
    quarterlyGoals: [],
    dismissed: {},
    info: [],
    lists: [],
    grades: {},
    dayOrder: {},
    ideas: [],
  };
}

/*
  What each kind of item looks like:

  task:     { id, title, notes, date|null, time|null, sectionId, projectId, goalId, atWork,
              done, doneAt, repeat: null | { days:[0-6], until, doneDates:{date:iso}, skips:[] },
              pushes:[{from,to,at}], seriesId?, steps?:[{id,title,done}], createdAt }
  event:    { id, title, date, endDate|null, time|null, sectionId, lead:'1w', notes }
  project:  { id, title, notes, sectionId, status, targetDate, state:'active'|'radar'|'done',
              order, miniGoals:[{id,title,date,done}], lastWorkedAt, completedAt, startedAt, createdAt }
  yearly:   { id, year, title, notes, createdAt }
  quarterly:{ id, yearlyId, year, q, title, notes, miniGoals:[{id,title,date,done}],
              targets:[{ id, label, perWeek, manual:{weekStart:n} }], createdAt }
  info:     { id, title, body, createdAt }
  list:     { id, name, checkable, items:[{id,text,note,checked}], createdAt }
  dayOrder: { 'YYYY-MM-DD': [taskId, ...] }  the order you dragged tasks into on that day
*/

let data = load();
orderSteps();
// Kansas games: not Important and no early heads-up (they show on game day only).
// History only counts from this date (the owner started fresh the week of Nov 30, 2026).
if (!data.settings.historyStart) {
  data.settings.historyStart = D.startOfWeek(D.todayKey());
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(data)); } catch (e) { /* saved next time */ }
}
export function historyStart() { return data.settings.historyStart || '0000-01-01'; }
// Start History over from this week's Monday.
export function restartHistory() { setSetting('historyStart', D.startOfWeek(D.todayKey())); }

if (!data.settings.kuQuiet) {
  for (const e of data.events) if (e.source === 'ku') { e.important = false; e.lead = null; }
  data.settings.kuQuiet = true;
}
// Routines made before "stay until done" existed start counting from today.
for (const i of data.dailyCheck.items) if (!i.since) i.since = D.todayKey();
// Recurring tasks now use the same Sections as tasks (Personal, Work, ...).
// Older ones had their own category name: match it to a section, or add one.
for (const i of data.dailyCheck.items) {
  const name = (i.category || '').trim();
  if (name && !i.sectionId) {
    let sec = data.sections.find((s) => s.name.toLowerCase() === name.toLowerCase());
    if (!sec) {
      const used = new Set(data.sections.map((s) => s.color));
      sec = { id: uid(), name, color: SECTION_COLORS.find((c) => !used.has(c)) || SECTION_COLORS[0] };
      data.sections.push(sec);
    }
    i.sectionId = sec.id;
  }
  delete i.category;
}

function load() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) return migrate(JSON.parse(raw));
  } catch (e) {
    console.error('Could not read saved data', e);
  }
  return defaultData();
}

// Fills in anything missing so older saved data keeps working as the app grows.
function migrate(d) {
  const base = defaultData();
  const arr = (v) => (Array.isArray(v) ? v : []);
  return {
    ...base,
    ...d,
    version: DATA_VERSION,
    settings: { ...base.settings, ...(d.settings || {}) },
    sections: Array.isArray(d.sections) ? d.sections.map((x) => ({ ...x, color: calmer(x.color) })) : base.sections,
    tasks: arr(d.tasks),
    events: arr(d.events),
    dailyCheck: {
      items: arr(d.dailyCheck?.items),
      done: d.dailyCheck?.done && typeof d.dailyCheck.done === 'object' ? d.dailyCheck.done : {},
    },
    projects: arr(d.projects),
    yearlyGoals: arr(d.yearlyGoals),
    quarterlyGoals: arr(d.quarterlyGoals),
    dismissed: d.dismissed && typeof d.dismissed === 'object' ? d.dismissed : {},
    info: arr(d.info),
    lists: arr(d.lists),
    grades: d.grades && typeof d.grades === 'object' ? d.grades : {},
    dayOrder: d.dayOrder && typeof d.dayOrder === 'object' ? d.dayOrder : {},
    ideas: arr(d.ideas),
  };
}

const listeners = new Set();
export function subscribe(fn) { listeners.add(fn); }

export function save() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch (e) {
    alert('Could not save. Your device storage may be full.');
  }
  listeners.forEach((fn) => fn());
}

export function getData() { return data; }

// Save without redrawing the screen (used while typing notes).
export function saveQuietly() {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(data)); } catch (e) { /* shown on next save */ }
}

// ---------- Settings ----------
export function setSetting(key, value) {
  data.settings[key] = value;
  save();
}

export function setSettings(changes) {
  Object.assign(data.settings, changes);
  save();
}

// Events that come from outside the app (e.g. Kansas games, source 'ku').
// Adds new ones and updates changed ones (keeping your own "tell me ahead"
// and Important choices), and removes upcoming ones no longer on the list.
export function syncExternalEvents(source, items) {
  const today = D.todayKey();
  const seen = new Set();
  for (const it of items) {
    seen.add(it.extId);
    const ev = data.events.find((e) => e.source === source && e.extId === it.extId);
    if (ev) Object.assign(ev, { title: it.title, date: it.date, time: it.time, notes: it.notes });
    else data.events.push({ id: uid(), source, extId: it.extId, title: it.title, date: it.date, endDate: null,
      time: it.time, sectionId: null, lead: null, important: false, notes: it.notes, createdAt: nowISO() });
  }
  data.events = data.events.filter((e) => e.source !== source || seen.has(e.extId) || e.date < today);
  save();
}

export function removeExternalEvents(source) {
  data.events = data.events.filter((e) => e.source !== source);
  save();
}

export function dismiss(key) {
  data.dismissed[key] = nowISO();
  save();
}

// ---------- Sections ----------
export function getSection(id) {
  return data.sections.find((s) => s.id === id) || null;
}

export function addSection(name, color) {
  const used = new Set(data.sections.map((s) => s.color));
  const section = {
    id: uid(),
    name: name.trim(),
    color: color || SECTION_COLORS.find((c) => !used.has(c)) || SECTION_COLORS[0],
  };
  data.sections.push(section);
  save();
  return section;
}

export function updateSection(id, changes) {
  const s = getSection(id);
  if (s) Object.assign(s, changes);
  save();
}

// Save the order you dragged the sections into (chips, History and Settings follow it).
export function reorderSections(ids) {
  const map = new Map(data.sections.map((s) => [s.id, s]));
  const moved = ids.map((id) => map.get(id)).filter(Boolean);
  data.sections = [...moved, ...data.sections.filter((s) => !ids.includes(s.id))];
  save();
}

// Tasks, events and projects in a deleted section move to another section.
export function deleteSection(id, moveToId) {
  data.sections = data.sections.filter((s) => s.id !== id);
  for (const list of [data.tasks, data.events, data.projects, data.dailyCheck.items]) {
    list.forEach((x) => { if (x.sectionId === id) x.sectionId = moveToId || null; });
  }
  save();
}

export function countTasksInSection(id) {
  return data.tasks.filter((t) => t.sectionId === id).length;
}

// ---------- Tasks ----------
export function getTask(id) {
  return data.tasks.find((t) => t.id === id) || null;
}

export function addTask(fields) {
  const task = {
    id: uid(),
    title: '',
    notes: '',
    date: null,
    time: null,
    sectionId: data.sections[0]?.id || null,
    projectId: null,
    goalId: null,
    atWork: false,
    done: false,
    doneAt: null,
    repeat: null,
    pushes: [],
    createdAt: nowISO(),
    ...fields,
  };
  data.tasks.push(task);
  touchProject(task.projectId);
  save();
  return task;
}

export function updateTask(id, changes) {
  const t = getTask(id);
  if (!t) return;
  // Moving a one-time task to a later day (or off the calendar) = "pushed off"
  if (!t.repeat && !changes.repeat && 'date' in changes && t.date && changes.date !== t.date) {
    if (!changes.date || changes.date > t.date) {
      t.pushes = t.pushes || [];
      t.pushes.push({ from: t.date, to: changes.date || null, at: nowISO() });
    }
  }
  Object.assign(t, changes);
  const proj = t.projectId && getProject(t.projectId);
  if (proj) reopenMilestones(proj);
  save();
}

export function deleteTask(id) {
  data.tasks = data.tasks.filter((t) => t.id !== id);
  save();
}

// Does a task happen on this date?
export function occursOn(task, key) {
  if (!task.repeat) return task.date === key;
  const r = task.repeat;
  if (task.date && key < task.date) return false;
  if (r.until && key > r.until) return false;
  if ((r.skips || []).includes(key)) return false;
  return r.days.includes(D.weekday(key));
}

export function isDoneOn(task, key) {
  if (task.repeat) return Boolean(task.repeat.doneDates && task.repeat.doneDates[key]);
  return task.done;
}

// Finish a one-time task now. If it was planned for a later day, it moves to
// today, so it's off the later day and counts on the day you actually did it.
export function finishTask(id) {
  const t = getTask(id);
  if (!t || t.repeat || t.done) return;
  const today = D.todayKey();
  if (t.date && t.date > today) t.date = today;
  t.done = true;
  t.doneAt = nowISO();
  touchProject(t.projectId);
  save();
}

export function toggleDone(id, key) {
  const t = getTask(id);
  if (!t) return;
  if (t.repeat) {
    t.repeat.doneDates = t.repeat.doneDates || {};
    if (t.repeat.doneDates[key]) delete t.repeat.doneDates[key];
    else t.repeat.doneDates[key] = nowISO();
  } else {
    t.done = !t.done;
    t.doneAt = t.done ? nowISO() : null;
  }
  touchProject(t.projectId);
  save();
}

// ---------- Steps: a small checklist inside a one-time task (used for project tasks).
// When every step is checked the task is done; unchecking a step reopens it.
export function stepProgress(t) {
  const steps = (t && t.steps) || [];
  return { done: steps.filter((s) => s.done).length, total: steps.length };
}

function syncTaskWithSteps(t) {
  const { done, total } = stepProgress(t);
  if (!total) return;
  const all = done === total;
  if (all !== t.done) { t.done = all; t.doneAt = all ? nowISO() : null; }
}

export function addStep(taskId, title) {
  const t = getTask(taskId);
  if (!t || !title.trim()) return;
  t.steps = t.steps || [];
  t.steps.push({ id: uid(), title: title.trim(), done: false });
  syncTaskWithSteps(t);
  touchProject(t.projectId);
  save();
}

export function toggleStep(taskId, stepId) {
  const t = getTask(taskId);
  const s = t && (t.steps || []).find((x) => x.id === stepId);
  if (!s) return;
  s.done = !s.done;
  syncTaskWithSteps(t);
  touchProject(t.projectId);
  save();
}

export function deleteStep(taskId, stepId) {
  const t = getTask(taskId);
  if (!t) return;
  t.steps = (t.steps || []).filter((x) => x.id !== stepId);
  syncTaskWithSteps(t);
  save();
}

export function skipOccurrence(id, key) {
  const t = getTask(id);
  if (!t || !t.repeat) return;
  t.repeat.skips = [...new Set([...(t.repeat.skips || []), key])];
  save();
}

// Move one day of a recurring series to another day. This creates a
// one-time copy on the new day and records it as pushed off.
export function moveOccurrence(id, fromK, toK) {
  const t = getTask(id);
  if (!t || !t.repeat) return null;
  t.repeat.skips = [...new Set([...(t.repeat.skips || []), fromK])];
  const copy = {
    id: uid(),
    title: t.title,
    notes: t.notes,
    date: toK || null,
    time: t.time,
    sectionId: t.sectionId,
    projectId: t.projectId,
    goalId: t.goalId,
    atWork: Boolean(t.atWork),
    done: false,
    doneAt: null,
    repeat: null,
    seriesId: t.id,
    pushes: (!toK || toK > fromK) ? [{ from: fromK, to: toK || null, at: nowISO() }] : [],
    createdAt: nowISO(),
  };
  data.tasks.push(copy);
  save();
  return copy;
}

const byTimeThenCreated = (key) => (a, b) => {
  const da = isDoneOn(a, key), db = isDoneOn(b, key);
  if (da !== db) return da ? 1 : -1;
  // Your own drag order for the day comes first; new tasks go to the end.
  const order = data.dayOrder[key] || [];
  const ia = order.indexOf(a.id), ib = order.indexOf(b.id);
  if (ia !== -1 || ib !== -1) {
    if (ia === -1) return 1;
    if (ib === -1) return -1;
    return ia - ib;
  }
  if (a.time && b.time) return a.time.localeCompare(b.time);
  if (a.time) return -1;
  if (b.time) return 1;
  return (a.createdAt || '').localeCompare(b.createdAt || '');
};

// One-time tasks from earlier days that weren't finished (and weren't marked
// "not completed"). The Day page asks what to do with them.
export function overdueTasks(today = D.todayKey()) {
  return data.tasks
    .filter((t) => !t.repeat && !t.done && !t.missed && t.date && t.date < today)
    .sort((a, b) => a.date.localeCompare(b.date));
}

// "Not completed": the task leaves your lists but is kept for tracking.
export function markMissed(id) {
  const t = getTask(id);
  if (!t) return;
  t.missed = true;
  t.missedAt = nowISO();
  save();
}

// Undo "not completed": put the task back on a day (today by default).
export function unmarkMissed(id, date = D.todayKey()) {
  const t = getTask(id);
  if (!t) return;
  t.missed = false;
  t.missedAt = null;
  t.date = date;
  save();
}

// Tasks marked "not completed" in the last n days, newest first.
export function missedTasks(days = 30) {
  const cutoff = D.addDays(D.todayKey(), -days);
  return data.tasks
    .filter((t) => t.missed && t.missedAt && D.keyOfISO(t.missedAt) >= cutoff)
    .sort((a, b) => b.missedAt.localeCompare(a.missedAt));
}

// ---------- Ideas ----------
// Quick thoughts, kept separate from tasks.
export function addIdea(text) {
  data.ideas.unshift({ id: uid(), text: text.trim(), createdAt: nowISO() });
  save();
}
export function updateIdea(id, text) {
  const i = data.ideas.find((x) => x.id === id);
  if (i) { i.text = text.trim(); save(); }
}
export function deleteIdea(id) {
  data.ideas = data.ideas.filter((x) => x.id !== id);
  save();
}

// Tasks on a day: not done first (in the order you dragged them into,
// otherwise timed in time order, then untimed), then finished tasks at the bottom.
export function tasksOn(key) {
  return data.tasks.filter((t) => !t.missed && occursOn(t, key)).sort(byTimeThenCreated(key));
}

// Save the order you dragged a day's tasks into. workIds are the tasks now in
// the "At work" box; the rest are taken out of it.
export function setDayOrder(key, ids, workIds = null) {
  data.dayOrder[key] = ids;
  if (workIds) {
    const work = new Set(workIds);
    for (const id of ids) { const t = getTask(id); if (t) t.atWork = work.has(id); }
  }
  // Forget orders older than 60 days so this doesn't grow forever
  const cutoff = D.addDays(D.todayKey(), -60);
  for (const k of Object.keys(data.dayOrder)) if (k < cutoff) delete data.dayOrder[k];
  save();
}

// Undated tasks that aren't inside a project (project tasks live in the project).
export function unscheduledTasks() {
  return data.tasks
    .filter((t) => !t.date && !t.repeat && !t.projectId)
    .sort((a, b) => (a.done === b.done ? 0 : a.done ? 1 : -1));
}

// Every completion as { task, date } where date is the day it counts for.
export function completions() {
  const out = [];
  for (const t of data.tasks) {
    if (t.repeat) {
      for (const k of Object.keys(t.repeat.doneDates || {})) out.push({ task: t, date: k });
    } else if (t.done) {
      out.push({ task: t, date: t.doneAt ? D.keyOfISO(t.doneAt) : (t.date || D.todayKey()) });
    }
  }
  return out;
}

// ---------- Events ----------
export function getEvent(id) {
  return data.events.find((e) => e.id === id) || null;
}

export function addEvent(fields) {
  const ev = {
    id: uid(), title: '', date: D.todayKey(), endDate: null, time: null,
    sectionId: data.sections[0]?.id || null, lead: '1w', notes: '', createdAt: nowISO(), ...fields,
  };
  data.events.push(ev);
  save();
  return ev;
}

export function updateEvent(id, changes) {
  const ev = getEvent(id);
  if (ev) Object.assign(ev, changes);
  save();
}

export function deleteEvent(id) {
  data.events = data.events.filter((e) => e.id !== id);
  save();
}

export function eventLast(ev) {
  return ev.endDate && ev.endDate > ev.date ? ev.endDate : ev.date;
}

export function eventsOn(key) {
  return data.events
    .filter((e) => e.date <= key && key <= eventLast(e))
    .sort((a, b) => (a.time || '').localeCompare(b.time || ''));
}

// Multi-day events covering a date (used for "you're away" warnings).
export function blockingEventsOn(key) {
  return data.events.filter((e) => e.endDate && e.endDate > e.date && e.date <= key && key <= e.endDate);
}

export function leadDays(id) {
  return (LEAD_TIMES.find((l) => l.id === id) || LEAD_TIMES[2]).days;
}

// Events starting after `key` that are inside their "tell me ahead" window,
// nearest first. Shown in the Day page's "Coming up" box.
export function upcomingEvents(key) {
  return data.events
    .filter((e) => e.lead && e.date > key && D.daysBetween(key, e.date) <= leadDays(e.lead))
    .sort((a, b) => a.date.localeCompare(b.date) || (a.time || '').localeCompare(b.time || ''));
}

// One-time tasks with a "tell me ahead" setting (task.lead) that are inside
// that window: they show in "Coming up" too, until they're done.
export function upcomingTasks(key) {
  return data.tasks
    .filter((t) => t.lead && !t.repeat && !t.done && !t.missed && t.date && t.date > key
      && D.daysBetween(key, t.date) <= leadDays(t.lead))
    .sort((a, b) => a.date.localeCompare(b.date) || (a.time || '').localeCompare(b.time || ''));
}

// ---------- Forecast ----------
// Upcoming things to know about, nearest first.
export function forecast(today = D.todayKey()) {
  const items = [];

  for (const e of data.events) {
    const last = eventLast(e);
    if (last < today) continue;
    if (e.date > today && D.daysBetween(today, e.date) > leadDays(e.lead)) continue;
    const ongoing = e.date <= today && today <= last && last !== e.date;
    items.push({
      kind: 'event', id: e.id, title: e.title, date: e.date, endDate: e.endDate, time: e.time,
      sectionId: e.sectionId,
      when: ongoing ? `Now · ends ${D.formatMonthDay(last)}` : D.countdown(today, e.date),
      sort: ongoing ? today : e.date,
    });
  }

  // Project target dates and milestones in the next 7 days
  for (const p of data.projects) {
    if (p.state === 'done') continue;
    if (p.targetDate && p.targetDate >= today && D.daysBetween(today, p.targetDate) <= 7) {
      items.push({ kind: 'project', id: p.id, title: `${p.title} — target date`, date: p.targetDate,
        sectionId: p.sectionId, when: D.countdown(today, p.targetDate), sort: p.targetDate });
    }
    for (const m of p.miniGoals || []) {
      if (!m.done && m.date && m.date >= today && D.daysBetween(today, m.date) <= 7) {
        items.push({ kind: 'project', id: p.id, title: `${m.title} (${p.title})`, date: m.date,
          sectionId: p.sectionId, when: D.countdown(today, m.date), sort: m.date });
      }
    }
  }

  // Goal mini goals in the next 7 days
  for (const g of GOALS_ON ? data.quarterlyGoals : []) {
    for (const m of g.miniGoals || []) {
      if (!m.done && m.date && m.date >= today && D.daysBetween(today, m.date) <= 7) {
        items.push({ kind: 'goal', id: g.id, title: `${m.title} (${g.title})`, date: m.date,
          when: D.countdown(today, m.date), sort: m.date });
      }
    }
  }

  items.push(...goalReminders(today));
  return items.sort((a, b) => a.sort.localeCompare(b.sort));
}

// "Set your goals" reminders.
export function goalReminders(today = D.todayKey()) {
  const out = [];
  if (!GOALS_ON) return out;
  const cur = D.quarterOf(today);
  const next = D.nextQuarter(cur.year, cur.q);
  const nextStart = D.quarterStart(next.year, next.q);
  const untilNext = D.daysBetween(today, nextStart);

  // 2 weeks before a quarter starts (and until goals are set)
  if (untilNext <= 14 && !hasQuarterPlan(next.year, next.q)) {
    out.push({ kind: 'reminder', action: 'plan-quarter', year: next.year, q: next.q,
      key: `q-${next.year}-${next.q}`,
      title: `Set your goals for ${D.quarterLabel(next.year, next.q)}`,
      when: D.countdown(today, nextStart), sort: today });
  }
  // A quarter has started with no goals
  if (!hasQuarterPlan(cur.year, cur.q) && data.yearlyGoals.some((g) => g.year === cur.year)) {
    out.push({ kind: 'reminder', action: 'plan-quarter', year: cur.year, q: cur.q,
      key: `q-${cur.year}-${cur.q}`,
      title: `Set your goals for ${D.quarterLabel(cur.year, cur.q)}`, when: 'Now', sort: today });
  }
  // Early December: next year's yearly goals
  const month = D.fromKey(today).getMonth();
  if (month === 11 && !data.yearlyGoals.some((g) => g.year === cur.year + 1)) {
    out.push({ kind: 'reminder', action: 'plan-year', year: cur.year + 1,
      key: `y-${cur.year + 1}`,
      title: `Set your yearly goals for ${cur.year + 1}`,
      when: D.countdown(today, `${cur.year + 1}-01-01`), sort: today });
  }
  // No yearly goals at all for this year
  if (!data.yearlyGoals.some((g) => g.year === cur.year)) {
    out.push({ kind: 'reminder', action: 'plan-year', year: cur.year,
      key: `y-${cur.year}`,
      title: `Set your yearly goals for ${cur.year}`, when: 'Now', sort: today });
  }
  // "Not now" hides a reminder for 3 days
  const seen = new Set();
  const snoozed = (k) => data.dismissed[k] && D.daysBetween(D.keyOfISO(data.dismissed[k]), today) < 3;
  return out.filter((r) => !snoozed(r.key) && !seen.has(r.key) && seen.add(r.key));
}

// ---------- Routines (was "Daily Check") ----------
// Simple things you repeat each week. Each item has the weekdays it shows on
// (0 = Sunday ... 6 = Saturday); items saved before this have no days = every day.
export const ALL_DAYS = [0, 1, 2, 3, 4, 5, 6];
export function routineDays(item) {
  return Array.isArray(item.days) && item.days.length ? item.days : ALL_DAYS;
}

// A routine on just one day a week (like a fish tank water change) stays on
// your list from that day until you check it off, then waits for next week.
export function isWeeklyRoutine(item) {
  return routineDays(item).length === 1;
}

// Every other week: item.every = 2 and item.start = the Monday of a week it's on.
export function isEveryOtherWeek(item) {
  return item.every === 2 && Boolean(item.start);
}

function onWeek(item, key) {
  if (!isEveryOtherWeek(item)) return true;
  const weeks = Math.round(D.daysBetween(item.start, D.startOfWeek(key)) / 7);
  return ((weeks % 2) + 2) % 2 === 0;
}

// Is this routine due on this exact day?
export function routineScheduledOn(item, key) {
  if (item.since && key < item.since) return false;
  if (item.anyDay) return !doneEarlierThisWeek(item, key);
  return routineDays(item).includes(D.weekday(key)) && onWeek(item, key);
}

// "Once a week, any day": shows every day until it's checked off, then it's gone
// for the rest of that week (Mon–Sun) and comes back on Monday.
function doneEarlierThisWeek(item, key) {
  for (let k = D.startOfWeek(key); k < key; k = D.addDays(k, 1)) if (isChecked(item.id, k)) return true;
  return false;
}

// "Every day", "Mon", "Mon · every other week"...
export function routineLabel(item) {
  if (item.anyDay) return 'Once a week, any day';
  return everyLabel(routineDays(item), isEveryOtherWeek(item) ? 2 : 1);
}
export function everyLabel(days, every) {
  if (every !== 2) return D.daysLabel(days);
  if (days.length === 1) return 'Every other ' + D.DAY_NAMES_LONG[days[0]];
  return D.daysLabel(days) + ' · every other week';
}

// The next day (from `from`, within 3 weeks) this routine is due.
export function routineNext(item, from = D.todayKey()) {
  for (let n = 0; n < 21; n++) {
    const k = D.addDays(from, n);
    if (routineScheduledOn(item, k)) return k;
  }
  return null;
}

// The day this routine was last due, on or before `key` (null if not yet due).
export function routineDueSince(item, key) {
  for (let n = 0; n < 14; n++) {
    const k = D.addDays(key, -n);
    if (item.since && k < item.since) return null;
    if (routineScheduledOn(item, k)) return k;
  }
  return null;
}

// Is a weekly routine showing on `key` only because it hasn't been done yet?
export function routineCarried(item, key) {
  if (!isWeeklyRoutine(item)) return false;
  const due = routineDueSince(item, key);
  if (!due || due === key) return false;
  for (let k = due; k < key; k = D.addDays(k, 1)) if (isChecked(item.id, k)) return false;
  return true;
}

// The routine items that show on a given day, in your order.
export function routinesOn(key) {
  return data.dailyCheck.items.filter((i) => routineScheduledOn(i, key) || routineCarried(i, key));
}

export function addCheckItem(title, days = ALL_DAYS, sectionId = null, every = 1, start = null, anyDay = false) {
  data.dailyCheck.items.push({ id: uid(), title: title.trim(), days: [...days].sort(),
    sectionId: sectionId || null, since: D.todayKey(), every, start, anyDay: Boolean(anyDay) });
  save();
}

export function updateCheckItem(id, { title, days, sectionId, every, start, anyDay }) {
  const i = data.dailyCheck.items.find((x) => x.id === id);
  if (!i) return;
  if (title !== undefined) i.title = title.trim();
  if (days !== undefined) i.days = [...days].sort();
  if (sectionId !== undefined) i.sectionId = sectionId || null;
  if (every !== undefined) { i.every = every; i.start = start; }
  if (anyDay !== undefined) i.anyDay = Boolean(anyDay);
  save();
}

export function removeCheckItem(id) {
  data.dailyCheck.items = data.dailyCheck.items.filter((i) => i.id !== id);
  save();
}

export function renameCheckItem(id, title) {
  const i = data.dailyCheck.items.find((x) => x.id === id);
  if (i) i.title = title.trim();
  save();
}

export function isChecked(itemId, key) {
  return Boolean(data.dailyCheck.done[key]?.[itemId]);
}

export function toggleCheck(itemId, key) {
  const day = data.dailyCheck.done[key] || (data.dailyCheck.done[key] = {});
  if (day[itemId]) delete day[itemId]; else day[itemId] = true;
  // Keep about two years of check history (History's Year view uses it)
  const cutoff = D.addDays(D.todayKey(), -800);
  for (const k of Object.keys(data.dailyCheck.done)) if (k < cutoff) delete data.dailyCheck.done[k];
  save();
}

export function reorderCheckItems(ids) {
  const map = new Map(data.dailyCheck.items.map((i) => [i.id, i]));
  data.dailyCheck.items = ids.map((id) => map.get(id)).filter(Boolean);
  save();
}

// ---------- Projects ----------
export function getProject(id) {
  return data.projects.find((p) => p.id === id) || null;
}

export function projectsIn(state) {
  return data.projects.filter((p) => p.state === state).sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
}

export function addProject(fields) {
  const state = fields.state || 'active';
  const p = {
    id: uid(), title: '', notes: '', sectionId: data.sections[0]?.id || null,
    status: 'Not started', targetDate: null, state,
    order: projectsIn(state).length, miniGoals: [], lastWorkedAt: null, completedAt: null,
    createdAt: nowISO(), ...fields,
  };
  data.projects.push(p);
  save();
  return p;
}

export function updateProject(id, changes, { worked = false } = {}) {
  const p = getProject(id);
  if (!p) return;
  Object.assign(p, changes);
  if (p.status === 'In progress' && !p.startedAt) p.startedAt = nowISO();
  if (worked) p.lastWorkedAt = nowISO();
  save();
}

// How many days a project has been in progress (null if it hasn't started or is done).
// Projects from before this was tracked count from the day they were made.
export function daysInProgress(p) {
  if (!p || p.state === 'done' || p.status === 'Not started') return null;
  const start = p.startedAt || p.createdAt;
  return start ? Math.max(0, D.daysBetween(D.keyOfISO(start), D.todayKey())) : null;
}


// Tasks inside one milestone (one-time and repeating; repeating ones sort last)
export function milestoneTasks(projectId, milestoneId) {
  return projectTasks(projectId).filter((t) => (t.milestoneId || null) === (milestoneId || null));
}

// A milestone can't stay checked off while it has unfinished tasks.
function reopenMilestones(p) {
  for (const m of p.miniGoals || []) {
    if (m.done && data.tasks.some((t) => t.projectId === p.id && t.milestoneId === m.id && !t.repeat && !t.done)) {
      m.done = false; m.doneAt = null;
    }
  }
}

function touchProject(id) {
  const p = id && getProject(id);
  if (p) {
    reopenMilestones(p);
    p.lastWorkedAt = nowISO();
    if (p.status === 'Not started' && projectTasks(id).some((t) => t.done)) p.status = 'In progress';
    if (p.status === 'In progress' && !p.startedAt) p.startedAt = nowISO();
  }
}

export function deleteProject(id) {
  data.projects = data.projects.filter((p) => p.id !== id);
  data.tasks.forEach((t) => { if (t.projectId === id) t.projectId = null; });
  save();
}

export function reorderProjects(state, ids) {
  ids.forEach((id, i) => { const p = getProject(id); if (p) { p.order = i; p.state = state; } });
  save();
}

// Move a project between Active / Radar / Done. New arrivals go to the bottom
// (Radar → Active goes to the bottom of Active; you can drag it up).
export function moveProject(id, state) {
  const p = getProject(id);
  if (!p) return;
  p.state = state;
  p.order = projectsIn(state).filter((x) => x.id !== id).length;
  if (state === 'done') { p.status = 'Done'; p.completedAt = nowISO(); }
  else if (p.status === 'Done') { p.status = 'In progress'; p.completedAt = null; }
  save();
}

export function projectTasks(id) {
  return data.tasks.filter((t) => t.projectId === id)
    .sort((a, b) => {
      if (Boolean(a.repeat) !== Boolean(b.repeat)) return a.repeat ? 1 : -1;
      if (a.done !== b.done) return a.done ? 1 : -1;
      return (a.date || '9999').localeCompare(b.date || '9999') || (a.createdAt || '').localeCompare(b.createdAt || '');
    });
}

export function projectProgress(id) {
  const tasks = projectTasks(id).filter((t) => !t.repeat);
  return { done: tasks.filter((t) => t.done).length, total: tasks.length };
}

// Dated goal milestones on a given day, for the calendar (only when Goals is on).
export function milestonesOn(key) {
  const out = [];
  // Projects stay off the schedule for now: their target dates and milestones
  // are shown inside the project only.
  for (const g of GOALS_ON ? data.quarterlyGoals : []) {
    for (const m of g.miniGoals || []) {
      if (m.date === key) out.push({ kind: 'goal', id: g.id, title: m.title, sectionId: null, done: m.done });
    }
  }
  return out;
}

// Milestones (stored as miniGoals) live on projects and quarterly goals.
export function addMiniGoal(owner, title, date) {
  owner.miniGoals = owner.miniGoals || [];
  owner.miniGoals.push({ id: uid(), title: title.trim(), date: date || null, done: false });
  save();
}

export function toggleMiniGoal(owner, mid) {
  const m = (owner.miniGoals || []).find((x) => x.id === mid);
  if (m) { m.done = !m.done; m.doneAt = m.done ? nowISO() : null; }
  save();
}

// Put a project's milestones in the order given (ids from the screen, top to bottom).
export function reorderMilestones(projectId, ids) {
  const p = getProject(projectId);
  if (!p) return;
  const byId = new Map((p.miniGoals || []).map((m) => [m.id, m]));
  const ordered = ids.map((id) => byId.get(id)).filter(Boolean);
  const rest = (p.miniGoals || []).filter((m) => !ids.includes(m.id));
  p.miniGoals = [...ordered, ...rest];
  save();
}

export function updateMiniGoal(owner, mid, changes) {
  const m = (owner.miniGoals || []).find((x) => x.id === mid);
  if (m) Object.assign(m, changes);
  save();
}

export function deleteMiniGoal(owner, mid) {
  owner.miniGoals = (owner.miniGoals || []).filter((x) => x.id !== mid);
  // Its tasks stay in the project, under "Other tasks"
  data.tasks.forEach((t) => { if (t.milestoneId === mid) t.milestoneId = null; });
  save();
}

// ---------- Goals ----------
export function getYearly(id) { return data.yearlyGoals.find((g) => g.id === id) || null; }
export function getQuarterly(id) { return data.quarterlyGoals.find((g) => g.id === id) || null; }

export function yearlyFor(year) {
  return data.yearlyGoals.filter((g) => g.year === year);
}

// Steps that count for a quarter: ones set to that quarter, plus unfinished
// steps with no specific quarter ("any time") from the same year.
export function stepsForQuarter(year, q, yearlyId) {
  return data.quarterlyGoals.filter((g) => g.year === year && (!yearlyId || g.yearlyId === yearlyId)
    && (g.q === q || (!g.q && !g.done))).sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
}

export function hasQuarterPlan(year, q) {
  return stepsForQuarter(year, q).length > 0;
}

export function quarterlyFor(year, q, yearlyId) {
  return data.quarterlyGoals.filter((g) => g.year === year && g.q === q && (!yearlyId || g.yearlyId === yearlyId));
}

export function addYearly(fields) {
  const g = { id: uid(), year: new Date().getFullYear(), title: '', notes: '', createdAt: nowISO(), ...fields };
  data.yearlyGoals.push(g);
  save();
  return g;
}

export function updateYearly(id, changes) {
  const g = getYearly(id);
  if (g) Object.assign(g, changes);
  save();
}

export function deleteYearly(id) {
  const qIds = new Set(data.quarterlyGoals.filter((q) => q.yearlyId === id).map((q) => q.id));
  const targetIds = new Set(data.quarterlyGoals.filter((q) => qIds.has(q.id)).flatMap((q) => (q.targets || []).map((t) => t.id)));
  data.quarterlyGoals = data.quarterlyGoals.filter((q) => q.yearlyId !== id);
  data.yearlyGoals = data.yearlyGoals.filter((g) => g.id !== id);
  data.tasks.forEach((t) => {
    if (t.goalId === id || qIds.has(t.goalId) || targetIds.has(t.goalId)) t.goalId = null;
  });
  save();
}

export function addQuarterly(fields) {
  const g = { id: uid(), yearlyId: null, year: new Date().getFullYear(), q: null, title: '', notes: '',
    miniGoals: [], targets: [], done: false, createdAt: nowISO(), ...fields };
  if (g.order === undefined) g.order = data.quarterlyGoals.filter((x) => x.yearlyId === g.yearlyId).length;
  data.quarterlyGoals.push(g);
  save();
  return g;
}

export function updateQuarterly(id, changes) {
  const g = getQuarterly(id);
  if (g) Object.assign(g, changes);
  save();
}

export function deleteQuarterly(id) {
  const g = getQuarterly(id);
  const ids = new Set([id, ...((g?.targets) || []).map((t) => t.id)]);
  data.quarterlyGoals = data.quarterlyGoals.filter((x) => x.id !== id);
  data.tasks.forEach((t) => { if (ids.has(t.goalId)) t.goalId = null; });
  save();
}

export function addTarget(goal, label, perWeek) {
  goal.targets = goal.targets || [];
  goal.targets.push({ id: uid(), label: label.trim(), perWeek: Math.max(1, Number(perWeek) || 1), manual: {}, createdAt: nowISO() });
  save();
}

export function deleteTarget(goal, tid) {
  goal.targets = (goal.targets || []).filter((t) => t.id !== tid);
  data.tasks.forEach((t) => { if (t.goalId === tid) t.goalId = null; });
  save();
}

export function adjustTarget(goal, tid, weekStart, delta) {
  const t = (goal.targets || []).find((x) => x.id === tid);
  if (!t) return;
  t.manual = t.manual || {};
  t.manual[weekStart] = Math.max(0, (t.manual[weekStart] || 0) + delta);
  save();
}

// Find what a task's goalId points to: { yearly, quarterly, target }
export function resolveGoal(goalId) {
  if (!goalId) return null;
  const y = getYearly(goalId);
  if (y) return { yearly: y, quarterly: null, target: null };
  const q = getQuarterly(goalId);
  if (q) return { yearly: getYearly(q.yearlyId), quarterly: q, target: null };
  for (const g of data.quarterlyGoals) {
    const t = (g.targets || []).find((x) => x.id === goalId);
    if (t) return { yearly: getYearly(g.yearlyId), quarterly: g, target: t };
  }
  return null;
}

// Completed tasks linked to a goal (yearly includes its quarterly goals and targets).
export function goalCompletions(goalId) {
  const ids = new Set([goalId]);
  for (const g of data.quarterlyGoals) {
    if (g.id === goalId || g.yearlyId === goalId) {
      ids.add(g.id);
      (g.targets || []).forEach((t) => ids.add(t.id));
    }
  }
  return completions().filter((c) => ids.has(c.task.goalId)).sort((a, b) => b.date.localeCompare(a.date));
}

// How many times a weekly target was hit in a given week.
export function targetCount(target, weekStart) {
  const end = D.addDays(weekStart, 6);
  const auto = completions().filter((c) => c.task.goalId === target.id && c.date >= weekStart && c.date <= end).length;
  return auto + ((target.manual && target.manual[weekStart]) || 0);
}

// Weeks of a target, from the goal's quarter start to this week (or quarter end).
export function targetWeeks(goal, target, today = D.todayKey()) {
  // Start from the quarter's first week, or the week the target was added if later
  let qs = D.startOfWeek(goal.q ? D.quarterStart(goal.year, goal.q) : `${goal.year}-01-01`);
  const added = target.createdAt || goal.createdAt;
  if (added && D.startOfWeek(D.keyOfISO(added)) > qs) qs = D.startOfWeek(D.keyOfISO(added));
  const qe = goal.q ? D.quarterEnd(goal.year, goal.q) : `${goal.year}-12-31`;
  const lastWeek = D.startOfWeek(today < qe ? today : qe);
  const weeks = [];
  for (let w = qs; w <= lastWeek; w = D.addDays(w, 7)) {
    const count = targetCount(target, w);
    weeks.push({ weekStart: w, count, hit: count >= target.perWeek, current: w === D.startOfWeek(today) });
  }
  return weeks;
}

// Current streak of hit weeks. The current week counts only once it's hit.
export function targetStreak(weeks) {
  let streak = 0;
  for (let i = weeks.length - 1; i >= 0; i--) {
    const w = weeks[i];
    if (w.hit) streak++;
    else if (w.current) continue;
    else break;
  }
  return streak;
}

// Progress of a quarterly goal from 0 to 1 (or null if there is nothing to measure).
// It averages: mini goals done, and weekly target hit rate (finished weeks).
export function quarterlyProgress(g, today = D.todayKey()) {
  if (g.done) return 1;
  const parts = [];
  const tasks = stepTasks(g.id).filter((t) => !t.repeat);
  if (tasks.length) parts.push(tasks.filter((t) => t.done).length / tasks.length);
  const minis = g.miniGoals || [];
  if (minis.length) parts.push(minis.filter((m) => m.done).length / minis.length);
  for (const t of g.targets || []) {
    const weeks = targetWeeks(g, t, today).filter((w) => !w.current || w.hit);
    if (weeks.length) parts.push(weeks.filter((w) => w.hit).length / weeks.length);
  }
  if (!parts.length) return null;
  return parts.reduce((a, b) => a + b, 0) / parts.length;
}

// ---------- Steps (sub goals, in order) ----------
export function stepsFor(yearlyId) {
  return data.quarterlyGoals.filter((g) => g.yearlyId === yearlyId).sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
}

export function currentStep(yearlyId) {
  return stepsFor(yearlyId).find((g) => !g.done) || null;
}

export function stepNumber(g) {
  return stepsFor(g.yearlyId).findIndex((x) => x.id === g.id) + 1;
}

export function reorderSteps(ids) {
  ids.forEach((id, i) => { const g = getQuarterly(id); if (g) g.order = i; });
  save();
}

export function setStepDone(id, done) {
  const g = getQuarterly(id);
  if (!g) return;
  g.done = done;
  g.doneAt = done ? nowISO() : null;
  save();
}

// Tasks linked to a step (or one of its weekly targets): open ones first.
export function stepTasks(id) {
  const g = getQuarterly(id);
  const ids = new Set([id, ...((g?.targets) || []).map((t) => t.id)]);
  return data.tasks.filter((t) => ids.has(t.goalId))
    .sort((a, b) => (a.done - b.done) || (a.date || '9999').localeCompare(b.date || '9999') || (a.createdAt || '').localeCompare(b.createdAt || ''));
}

export function yearlyProgress(y, today = D.todayKey()) {
  // Every step counts; a step with nothing measured yet counts as 0%.
  const vals = data.quarterlyGoals.filter((q) => q.yearlyId === y.id)
    .map((q) => quarterlyProgress(q, today) ?? 0);
  if (!vals.length) return null;
  return vals.reduce((a, b) => a + b, 0) / vals.length;
}

// Last date anything happened on a goal (linked task done, mini goal done, manual target tally).
export function lastGoalActivity(goalId) {
  let last = null;
  const bump = (k) => { if (k && (!last || k > last)) last = k; };
  const c = goalCompletions(goalId)[0];
  if (c) bump(c.date);
  for (const g of data.quarterlyGoals) {
    if (g.id !== goalId && g.yearlyId !== goalId) continue;
    (g.miniGoals || []).forEach((m) => { if (m.done && m.doneAt) bump(D.keyOfISO(m.doneAt)); });
    (g.targets || []).forEach((t) => Object.entries(t.manual || {}).forEach(([w, n]) => { if (n > 0) bump(w); }));
  }
  return last;
}

// ---------- End-of-day grades ----------
export const GRADE_LABELS = ['', 'Rough', 'Meh', 'Okay', 'Good', 'Great'];

// What you grade each day: your main goals for that year, plus the day overall.
export function gradeCategories(key = D.todayKey()) {
  const year = D.fromKey(key).getFullYear();
  const goals = (GOALS_ON ? yearlyFor(year) : []).map((g) => ({ id: g.id, label: g.title, goal: true }));
  const cats = goals.length ? goals : data.sections.map((s) => ({ id: s.id, label: s.name, color: s.color }));
  return [...cats, { id: 'overall', label: 'The day overall' }];
}

export function getGrade(key) {
  return data.grades[key] || { scores: {}, note: '' };
}

export function setGrade(key, catId, score) {
  const g = data.grades[key] || (data.grades[key] = { scores: {}, note: '' });
  if (g.scores[catId] === score) delete g.scores[catId]; else g.scores[catId] = score;
  save();
}

// Daily reflection answers, saved per day: { good, better, tasks, goals }
export function setReflection(key, field, value) {
  const g = data.grades[key] || (data.grades[key] = { scores: {}, note: '' });
  g.reflect = { ...(g.reflect || {}), [field]: value };
  saveQuietly();
}

export function setGradeNote(key, note) {
  const g = data.grades[key] || (data.grades[key] = { scores: {}, note: '' });
  g.note = note;
  saveQuietly();
}

// Average grade for a category over the last n days (null if none).
export function gradeAverage(catId, n = 7, today = D.todayKey()) {
  const vals = [];
  for (let i = 0; i < n; i++) {
    const v = data.grades[D.addDays(today, -i)]?.scores?.[catId];
    if (v) vals.push(v);
  }
  return vals.length ? vals.reduce((a, b) => a + b, 0) / vals.length : null;
}

// Completed tasks on a day that count toward a main goal (for the review card).
export function goalDoneOn(yearlyId, key) {
  return goalCompletions(yearlyId).filter((c) => c.date === key).length;
}

// ---------- Repeating tasks ----------
export function repeatingTasks() {
  return data.tasks.filter((t) => t.repeat && (!t.repeat.until || t.repeat.until >= D.todayKey()))
    .sort((a, b) => (a.time || '99').localeCompare(b.time || '99') || a.title.localeCompare(b.title));
}

export function toggleRepeatDay(id, day) {
  const t = getTask(id);
  if (!t || !t.repeat) return;
  const set = new Set(t.repeat.days);
  if (set.has(day)) { if (set.size > 1) set.delete(day); } else set.add(day);
  t.repeat.days = [...set].sort();
  save();
}

// ---------- Info ----------
export function addInfo(fields) {
  const i = { id: uid(), title: '', body: '', createdAt: nowISO(), ...fields };
  data.info.unshift(i);
  save();
  return i;
}
export function updateInfo(id, changes) {
  const i = data.info.find((x) => x.id === id);
  if (i) Object.assign(i, changes);
  save();
}
export function deleteInfo(id) {
  data.info = data.info.filter((x) => x.id !== id);
  save();
}

// ---------- Lists ----------
export function getList(id) { return data.lists.find((l) => l.id === id) || null; }

export function addList(name, checkable = false) {
  const l = { id: uid(), name: name.trim(), checkable, items: [], createdAt: nowISO() };
  data.lists.push(l);
  save();
  return l;
}
export function updateList(id, changes) {
  const l = getList(id);
  if (l) Object.assign(l, changes);
  save();
}
export function deleteList(id) {
  data.lists = data.lists.filter((l) => l.id !== id);
  save();
}
export function addListItem(listId, text, note = '') {
  const l = getList(listId);
  if (!l) return;
  l.items.push({ id: uid(), text: text.trim(), note: note.trim(), checked: false });
  save();
}
export function updateListItem(listId, itemId, changes) {
  const it = getList(listId)?.items.find((i) => i.id === itemId);
  if (it) Object.assign(it, changes);
  save();
}
export function deleteListItem(listId, itemId) {
  const l = getList(listId);
  if (l) l.items = l.items.filter((i) => i.id !== itemId);
  save();
}
export function reorderListItems(listId, ids) {
  const l = getList(listId);
  if (!l) return;
  const map = new Map(l.items.map((i) => [i.id, i]));
  l.items = ids.map((id) => map.get(id)).filter(Boolean);
  save();
}
export function reorderLists(ids) {
  const map = new Map(data.lists.map((l) => [l.id, l]));
  data.lists = ids.map((id) => map.get(id)).filter(Boolean);
  save();
}

// ---------- Pushed off ----------
// Tasks grouped by title, most pushed first.
export function mostPushed(limit = 10) {
  const groups = new Map();
  for (const t of data.tasks) {
    const n = (t.pushes || []).length;
    if (!n) continue;
    const key = t.seriesId || t.title.trim().toLowerCase();
    const g = groups.get(key) || { title: t.title, count: 0, sectionId: t.sectionId, last: null, ids: [] };
    g.count += n;
    g.ids.push(t.id);
    const lastPush = t.pushes[t.pushes.length - 1].at;
    if (!g.last || lastPush > g.last) g.last = lastPush;
    groups.set(key, g);
  }
  return [...groups.values()].sort((a, b) => b.count - a.count || (b.last || '').localeCompare(a.last || '')).slice(0, limit);
}

// Not-done tasks that were pushed off in the 7 days before `today`.
export function pushedLastWeek(today = D.todayKey()) {
  const from = D.addDays(today, -7);
  return data.tasks.filter((t) => !t.done && !t.repeat && (t.pushes || []).some((p) => {
    const k = D.keyOfISO(p.at);
    return k >= from && k <= today;
  }));
}

// ---------- Export / Import ----------
export function exportJSON() {
  return JSON.stringify({ app: 'life-tracker', exportedAt: nowISO(), ...data }, null, 2);
}

// Make sure every step (sub goal) has an order number within its main goal.
function orderSteps() {
  const byGoal = new Map();
  for (const g of data.quarterlyGoals) {
    if (!byGoal.has(g.yearlyId)) byGoal.set(g.yearlyId, []);
    byGoal.get(g.yearlyId).push(g);
  }
  for (const list of byGoal.values()) {
    list.sort((a, b) => (a.order ?? 1e9) - (b.order ?? 1e9) || (a.q || 9) - (b.q || 9) || (a.createdAt || '').localeCompare(b.createdAt || ''));
    list.forEach((g, i) => { g.order = i; });
  }
}

export function importJSON(text) {
  const parsed = JSON.parse(text);
  if (!parsed || !Array.isArray(parsed.tasks) || !Array.isArray(parsed.sections)) {
    throw new Error('This file does not look like a Life Tracker backup.');
  }
  delete parsed.app;
  delete parsed.exportedAt;
  data = migrate(parsed);
  orderSteps();
  save();
}

export function backupFileName() {
  return `life-tracker-backup-${D.todayKey()}.json`;
}

// ---------- Section scorecard ----------
// For a date range (only up to today), per Section: how many tasks + recurring
// tasks were planned, how many got done, how many tasks were pushed off to a
// later day, and each item (grouped by name) with its done / planned count.
export function sectionStats(start, end, today = D.todayKey()) {
  const last = end < today ? end : today;
  if (start < historyStart()) start = historyStart(); // History starts fresh from this date
  const rows = new Map();
  const row = (sectionId) => {
    const id = getSection(sectionId) ? sectionId : '';
    if (!rows.has(id)) rows.set(id, { sectionId: id, planned: 0, done: 0, pushed: 0, items: new Map() });
    return rows.get(id);
  };
  const count = (r, key, title, recurring, done) => {
    r.planned++;
    if (done) r.done++;
    const it = r.items.get(key) || { title, recurring, planned: 0, done: 0 };
    it.planned++;
    if (done) it.done++;
    r.items.set(key, it);
  };
  if (last < start) return [];
  // Recurring-task check-offs used to be kept for only 120 days: don't count days older than what's kept
  const checkKeys = Object.keys(data.dailyCheck.done).sort();
  const checksFrom = checkKeys[0] || today;
  for (let k = start; k <= last; k = D.addDays(k, 1)) {
    // Tasks (one-time and repeating), including ones marked "not completed"
    for (const t of data.tasks) {
      if (!occursOn(t, k)) continue;
      const done = !t.missed && isDoneOn(t, k);
      if (k === today && !done) continue; // today isn't over: only what's done counts so far
      count(row(t.sectionId), t.repeat ? 't' + t.id : 'o' + t.id, t.title, Boolean(t.repeat), done);
    }
    if (k < checksFrom) continue;
    // Recurring tasks: a once-a-week one counts as done if checked any day before it's due again
    for (const i of data.dailyCheck.items) {
      if (!routineScheduledOn(i, k)) continue;
      if (i.anyDay) {
        // Once a week, any day: one per week. Done the day it's checked; if never checked,
        // it counts as not done on that week's Sunday (once Sunday is over).
        const checked = isChecked(i.id, k);
        if (checked || (D.weekday(k) === 0 && k < today)) count(row(i.sectionId), 'r' + i.id, i.title, true, checked);
        continue;
      }
      let done = isChecked(i.id, k);
      if (!done && isWeeklyRoutine(i)) {
        const next = routineNext(i, D.addDays(k, 1)) || D.addDays(k, 7);
        for (let d = D.addDays(k, 1); d < next && d <= today; d = D.addDays(d, 1)) if (isChecked(i.id, d)) { done = true; break; }
      }
      if (k === today && !done) continue;
      count(row(i.sectionId), 'r' + i.id, i.title, true, done);
    }
  }
  // Pushed off: moved from a day in this range to a later day (or to no day)
  for (const t of data.tasks) {
    for (const p of t.pushes || []) {
      if (p.from >= start && p.from <= last && (!p.to || p.to > p.from)) row(t.sectionId).pushed++;
    }
  }
  return [...rows.values()].filter((r) => r.planned || r.pushed)
    .map((r) => ({ ...r, items: [...r.items.values()] }));
}

// One week, Monday `ws` through Sunday.
export function sectionWeek(ws, today = D.todayKey()) {
  return sectionStats(ws, D.addDays(ws, 6), today);
}
