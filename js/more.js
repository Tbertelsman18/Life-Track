// More tab: Sunday Planning, History, Most Pushed Off, Sections, Settings, Backup.

import * as D from './dates.js';
import * as S from './store.js';
import { ui, esc, icon, go, pct, progressBar, sectionColor, pageHeader, toast } from './ui.js';
import { openSectionSheet, openTaskSheet, openIdeaSheet } from './forms.js';
import { taskRow, forecastList } from './home.js';
import { paintScene, currentScene, SCENES } from './scene.js';
import { syncKU } from './ku.js';

// Shown at the bottom of More, so you can tell which version is loaded.
export const APP_VERSION = '1.75 (Dec 17)';

// The line under "Kansas basketball games" in Settings
function kuStatus(st) {
  if (!st.kuGames) return 'Adds every Jayhawks game to your calendar';
  if (st.kuError && !st.kuSyncedAt) return st.kuError;
  if (!st.kuSyncedAt) return 'Loading the schedule…';
  const n = st.kuCount ? `${st.kuCount} games · ` : '';
  return `${n}updated ${D.formatShort(D.keyOfISO(st.kuSyncedAt))}${st.kuError ? ' (last try failed)' : ''}`;
}

// ---------------------------------------------------------------- menu
export function renderMore() {
  const data = S.getData();
  const sections = data.sections.map((s) => `
    <li><button class="row" data-action="edit-section" data-id="${s.id}">
      <i class="swatch" style="background:${s.color}"></i>
      <span class="row-label">${esc(s.name)}</span>
      <span class="row-value">${S.countTasksInSection(s.id)}</span>
      ${icon('chev-right')}
    </button></li>`).join('');

  const lb = data.settings.lastBackup;
  const lbDays = lb ? D.daysBetween(D.keyOfISO(lb), D.todayKey()) : null;
  const backupNote = lb ? `Last backup: ${lbDays === 0 ? 'today' : lbDays === 1 ? 'yesterday' : `${lbDays} days ago`}` : 'No backup yet';

  return `
    <header class="page-header"><h1>Settings</h1></header>
    <div class="view-body">
      <h3 class="group-label first">Backup</h3>
      <ul class="group">
        <li><button class="row" data-action="export">${icon('share')}<span class="row-label">Back up to Files</span>
          <span class="row-value ${lbDays === null || lbDays > 7 ? 'warn' : ''}">${backupNote}</span></button></li>
        <li><button class="row" data-action="import">${icon('download')}<span class="row-label">Import backup</span></button></li>
      </ul>

      <h3 class="group-label">Plan &amp; review</h3>
      <ul class="group">
        <li><button class="row" data-action="open-history">${icon('chart')}<span class="row-label">History</span>${icon('chev-right')}</button></li>
        <li><button class="row" data-action="open-repeating">${icon('repeat')}<span class="row-label">Repeating tasks</span>
          <span class="row-value">${S.repeatingTasks().length}</span>${icon('chev-right')}</button></li>
        <li><button class="row" data-action="open-info">${icon('info')}<span class="row-label">Info</span>
          <span class="row-value">${data.info.length}</span>${icon('chev-right')}</button></li>
      </ul>

      <h3 class="group-label">Sections</h3>
      <ul class="group">
        <li><button class="row" data-action="toggle-sections" aria-expanded="${ui.sectionsOpen ? 'true' : 'false'}">
          <span class="sec-dots">${data.sections.slice(0, 6).map((s) => `<i class="swatch" style="background:${s.color}"></i>`).join('')}</span>
          <span class="row-label">Edit sections</span>
          <span class="row-value">${data.sections.length}</span>
          <span class="chev-toggle ${ui.sectionsOpen ? 'open' : ''}">${icon('chev-right')}</span>
        </button></li>
        ${ui.sectionsOpen ? `${sections}
        <li><button class="row accent" data-action="add-section">${icon('plus')}<span class="row-label">Add section</span></button></li>` : ''}
      </ul>

      <h3 class="group-label">Settings</h3>
      <div class="group pad">
        <div class="setting-label">Background</div>
        <div class="seg scene-seg">${SCENES.map(([id, label]) => `
          <button class="seg-btn ${currentScene() === id ? 'on' : ''}" data-action="set-scene" data-scene="${id}">${label}</button>`).join('')}</div>
        <p class="hint left">The sky follows the time of day: sunrise, daytime, sunset and night.</p>
      </div>
      <ul class="group">
        <li><label class="row">🏀<span class="row-label">Kansas basketball games<small class="row-sub">${esc(kuStatus(data.settings))}</small></span>
          <input type="checkbox" class="switch" data-action="toggle-ku" ${data.settings.kuGames ? 'checked' : ''}></label></li>
      </ul>

      <p class="hint center">Life Tracker · version ${APP_VERSION}<br>${data.tasks.length} tasks · ${data.events.length} events · ${data.projects.length} projects</p>
    </div>`;
}

// ---------------------------------------------------------------- Sunday planning
export function renderPlanning() {
  const today = D.todayKey();
  const start = D.startOfWeek(today);
  const weeks = [0, 1, 2, 3].map((w) => D.addDays(start, w * 7));

  const grid = weeks.map((ws) => `
    <div class="plan-week">
      <div class="plan-wlabel">${D.formatMonthDay(ws)}</div>
      ${[0, 1, 2, 3, 4, 5, 6].map((i) => {
        const k = D.addDays(ws, i);
        const tasks = S.tasksOn(k).filter((t) => !S.isDoneOn(t, k));
        const evs = S.eventsOn(k);
        const blocked = S.blockingEventsOn(k).length > 0;
        return `<button class="plan-day ${k === today ? 'today' : ''} ${k < today ? 'past' : ''} ${blocked ? 'blocked' : ''}" data-action="open-day" data-date="${k}">
          <span class="pd-num">${D.fromKey(k).getDate()}</span>
          ${evs.length ? `<span class="pd-ev" style="--c:${sectionColor(evs[0].sectionId)}">${esc(evs[0].title)}</span>` : ''}
          ${tasks.length ? `<span class="pd-count">${tasks.length}</span>` : ''}
        </button>`;
      }).join('')}
    </div>`).join('');

  const pushed = S.pushedLastWeek(today);
  const unscheduled = S.unscheduledTasks().filter((t) => !t.done);

  // Everything coming up in the next 4 weeks (ignores lead times)
  const end = D.addDays(today, 28);
  const upcoming = S.getData().events
    .filter((e) => S.eventLast(e) >= today && e.date <= end)
    .sort((a, b) => a.date.localeCompare(b.date))
    .map((e) => ({ kind: 'event', id: e.id, title: e.title, date: e.date, endDate: e.endDate, time: e.time,
      sectionId: e.sectionId, when: e.date <= today ? 'Now' : D.countdown(today, e.date) }));
  const reminders = S.goalReminders(today);

  const cur = D.quarterOf(today);
  const qGoals = S.quarterlyFor(cur.year, cur.q);
  const thisWeek = D.startOfWeek(today);
  const goalRows = qGoals.map((g) => {
    const p = S.quarterlyProgress(g);
    const tgt = (g.targets || []).map((t) => {
      const n = S.targetCount(t, thisWeek);
      return `<span class="tchip ${n >= t.perWeek ? 'hit' : ''}">${esc(t.label)} ${n}/${t.perWeek}</span>`;
    }).join('');
    return `<li><button class="q-row" data-action="open-goal" data-id="${g.id}">
      <span class="q-row-top"><span class="proj-title">${esc(g.title)}</span><span class="pnum">${pct(p)}</span></span>
      ${p !== null ? progressBar(p) : ''}
      ${tgt ? `<span class="tchips">${tgt}</span>` : ''}
    </button></li>`;
  }).join('');

  const projects = S.projectsIn('active').slice(0, 3);

  return `
    ${pageHeader('Sunday Planning', { backLabel: 'Settings' })}
    <div class="view-body">
      <button class="btn wide primary" data-action="plan-next-week">${icon('calendar')} Plan next week day by day</button>
      <section class="card">
        <h2 class="card-title">Next 4 weeks</h2>
        <div class="plan-head">${D.WEEK_ORDER.map((w) => `<span>${D.DAY_NAMES[w][0]}</span>`).join('')}</div>
        <div class="plan-grid">${grid}</div>
        <p class="hint left">Numbers are open tasks. Tap a day to open it.</p>
      </section>

      <section class="card">
        <h2 class="card-title">Pushed off last week <span class="count">${pushed.length}</span></h2>
        ${pushed.length ? `<ul class="task-list">${pushed.map((t) => taskRow(t, t.date, { showDate: true })).join('')}</ul>`
          : '<p class="empty small">Nothing was pushed off. Nice.</p>'}
      </section>

      ${unscheduled.length ? `<section class="card">
        <h2 class="card-title">Unscheduled <span class="count">${unscheduled.length}</span></h2>
        <ul class="task-list">${unscheduled.map((t) => taskRow(t, null)).join('')}</ul>
        <p class="hint left">Tap one to give it a day.</p>
      </section>` : ''}

      <section class="card">
        <h2 class="card-title">Coming up</h2>
        ${upcoming.length || reminders.length ? forecastList([...reminders, ...upcoming]) : '<p class="empty small">No events in the next 4 weeks.</p>'}
      </section>

      ${S.GOALS_ON ? `<section class="card">
        <h2 class="card-title">${D.quarterLabel(cur.year, cur.q)} goals</h2>
        ${qGoals.length ? `<ul class="plain-list">${goalRows}</ul>` : `<p class="empty small">No goals set for this quarter.</p>
          <button class="btn wide" data-action="plan-quarter" data-year="${cur.year}" data-q="${cur.q}">Set Q${cur.q} goals</button>`}
      </section>` : ''}

      ${projects.length ? `<section class="card">
        <h2 class="card-title">Top projects</h2>
        <ul class="plain-list">${projects.map((p, i) => {
          const pr = S.projectProgress(p.id);
          const next = S.projectTasks(p.id).find((t) => !t.done);
          return `<li><button class="q-row" data-action="open-project" data-id="${p.id}">
            <span class="q-row-top"><span class="proj-title">#${i + 1} ${esc(p.title)}</span><span class="pnum">${pr.total ? `${pr.done}/${pr.total}` : ''}</span></span>
            <span class="task-meta">${esc(p.status)}${next ? ` · Next: ${esc(next.title)}${next.date ? '' : ' (no date)'}` : ''}</span>
          </button></li>`;
        }).join('')}</ul>
      </section>` : ''}
    </div>`;
}

// ---------------------------------------------------------------- history
export function renderHistory() {
  const today = D.todayKey();
  const thisWeek = D.startOfWeek(today);
  const weeks = Array.from({ length: 8 }, (_, i) => D.addDays(thisWeek, (i - 7) * 7));
  const all = S.completions().filter((c) => c.date >= S.historyStart());
  const inWeek = (ws) => all.filter((c) => c.date >= ws && c.date <= D.addDays(ws, 6));
  const counts = weeks.map((ws) => inWeek(ws).length);
  const sel = ui.historyWeek && weeks.includes(ui.historyWeek) ? ui.historyWeek : thisWeek;
  const max = Math.max(1, ...counts);

  // Bar chart (one series: tasks completed per week)
  const W = 320, H = 150, padB = 22, padT = 18, gap = 10;
  const bw = (W - gap * (weeks.length - 1)) / weeks.length;
  const bars = weeks.map((ws, i) => {
    const h = Math.round(((H - padB - padT) * counts[i]) / max);
    const x = i * (bw + gap);
    const y = H - padB - h;
    const on = ws === sel;
    const r = Math.min(4, h / 2);
    const path = h > 0
      ? `M${x},${H - padB} V${y + r} Q${x},${y} ${x + r},${y} H${x + bw - r} Q${x + bw},${y} ${x + bw},${y + r} V${H - padB} Z`
      : '';
    return `<g class="hbar ${on ? 'on' : ''}" data-action="history-week" data-week="${ws}" role="button" tabindex="0"
        aria-label="Week of ${D.formatMonthDay(ws)}: ${counts[i]} completed">
      <rect x="${x - gap / 2}" y="0" width="${bw + gap}" height="${H}" fill="transparent"/>
      ${path ? `<path d="${path}"/>` : `<rect x="${x}" y="${H - padB - 2}" width="${bw}" height="2" class="zero"/>`}
      ${counts[i] && (on || counts[i] === max) ? `<text x="${x + bw / 2}" y="${y - 5}" class="hval">${counts[i]}</text>` : ''}
      <text x="${x + bw / 2}" y="${H - 6}" class="hlab">${i === weeks.length - 1 ? 'Now' : D.formatMonthDay(ws).split(' ')[1]}</text>
    </g>`;
  }).join('');

  const by = ui.historyBy;
  const groups = new Map();
  for (const c of inWeek(sel)) {
    let key, label, color;
    if (by === 'section') {
      const s = S.getSection(c.task.sectionId);
      key = s?.id || 'none'; label = s?.name || 'No section'; color = s?.color || 'var(--muted)';
    } else if (by === 'project') {
      const p = c.task.projectId && S.getProject(c.task.projectId);
      key = p?.id || 'none'; label = p?.title || 'No project'; color = p ? sectionColor(p.sectionId) : 'var(--muted)';
    } else {
      const g = S.resolveGoal(c.task.goalId);
      const y = g?.yearly;
      key = y?.id || 'none'; label = y?.title || 'No goal'; color = y ? 'var(--accent)' : 'var(--muted)';
    }
    const cur = groups.get(key) || { label, color, n: 0, none: key === 'none' };
    cur.n++;
    groups.set(key, cur);
  }
  const rows = [...groups.values()].sort((a, b) => (a.none - b.none) || b.n - a.n);
  const rmax = Math.max(1, ...rows.map((r) => r.n));
  const bySeg = [['section', 'Section'], ['project', 'Project'], ...(S.GOALS_ON ? [['goal', 'Goal']] : [])].map(([id, l]) => `
    <button class="seg-btn ${by === id ? 'on' : ''}" data-action="history-by" data-by="${id}">${l}</button>`).join('');

  const total = counts.reduce((a, b) => a + b, 0);
  const counted = weeks.filter((ws) => D.addDays(ws, 6) >= S.historyStart()).length || 1; // only weeks since History started
  const avg = Math.round((total / counted) * 10) / 10;

  return `
    ${pageHeader('History', { backLabel: 'Settings' })}
    <div class="view-body">
      ${sectionScorecard()}
      <section class="card">
        <h2 class="card-title">Tasks completed per week</h2>
        <div class="stat-row">
          <div><b>${inWeek(thisWeek).length}</b><span>this week</span></div>
          <div><b>${avg}</b><span>weekly average</span></div>
          <div><b>${total}</b><span>last 8 weeks</span></div>
        </div>
        <svg class="hchart" viewBox="0 -4 ${W} ${H + 4}" role="img" aria-label="Bar chart of tasks completed in each of the last 8 weeks">${bars}</svg>
        <p class="hint left">Tap a bar to see that week.</p>
      </section>

      <section class="card">
        <h2 class="card-title">Week of ${D.formatMonthDay(sel)} · ${inWeek(sel).length} done</h2>
        <div class="seg small">${bySeg}</div>
        ${rows.length ? `<ul class="hbreak">${rows.map((r) => `
          <li><span class="hb-label"><i class="swatch" style="background:${r.color}"></i>${esc(r.label)}</span>
            <span class="hb-track"><i style="width:${Math.round((r.n / rmax) * 100)}%;background:${r.color}"></i></span>
            <b>${r.n}</b></li>`).join('')}</ul>` : '<p class="empty small">Nothing completed this week.</p>'}
      </section>

      ${gradeSummary()}

    </div>`;
}

// Section scorecard: for a week, month or year, how much of what you planned in
// each Section got done, how often it was pushed off, and the trend vs your usual.
// Tap a Section to see which tasks got done and which didn't.
function periodRange(period, anchor) {
  if (period === 'month') {
    const start = D.startOfMonth(anchor);
    return { start, end: D.addDays(start, D.daysInMonth(start) - 1) };
  }
  if (period === 'year') return { start: anchor.slice(0, 4) + '-01-01', end: anchor.slice(0, 4) + '-12-31' };
  const start = D.startOfWeek(anchor);
  return { start, end: D.addDays(start, 6) };
}
// Move the anchor one period back (-1) or forward (+1)
function shiftPeriod(period, anchor, n) {
  if (period === 'month') return D.addMonths(D.startOfMonth(anchor), n);
  if (period === 'year') return `${Number(anchor.slice(0, 4)) + n}-01-01`;
  return D.addDays(D.startOfWeek(anchor), 7 * n);
}
function periodTitle(period, anchor, today) {
  const { start } = periodRange(period, anchor);
  const cur = periodRange(period, today).start === start;
  if (period === 'month') return cur ? 'This month' : `${D.MONTH_NAMES[D.fromKey(start).getMonth()]} ${start.slice(0, 4)}`;
  if (period === 'year') return cur ? 'This year' : start.slice(0, 4);
  return cur ? 'This week' : 'Week of ' + D.formatMonthDay(start);
}

function sectionScorecard() {
  const today = D.todayKey();
  const period = ui.scPeriod || 'week';
  const anchor = ui.scAnchor || today;
  const { start, end } = periodRange(period, anchor);
  const isNow = start <= today && today <= end;
  const rows = S.sectionStats(start, end);
  const pct = (r) => (r.planned ? Math.round((r.done / r.planned) * 100) : null);

  // Your usual = the 4 weeks / 3 months / 1 year before, pooled
  const back = { week: 4, month: 3, year: 1 }[period];
  const usual = new Map();
  for (let i = 1; i <= back; i++) {
    const r0 = periodRange(period, shiftPeriod(period, start, -i));
    if (r0.start < S.historyStart()) break; // only compare with full periods since History started
    for (const r of S.sectionStats(r0.start, r0.end)) {
      const u = usual.get(r.sectionId) || { planned: 0, done: 0 };
      u.planned += r.planned; u.done += r.done;
      usual.set(r.sectionId, u);
    }
  }
  const usualWord = { week: 'the 4 weeks before', month: 'the 3 months before', year: 'the year before' }[period];

  const name = (id) => S.getSection(id)?.name || 'No section';
  const color = (id) => S.getSection(id)?.color || 'var(--muted)';
  const order = new Map(S.getData().sections.map((x, i) => [x.id, i]));
  rows.sort((a, b) => (order.get(a.sectionId) ?? 99) - (order.get(b.sectionId) ?? 99));

  const seg = [['week', 'Week'], ['month', 'Month'], ['year', 'Year']].map(([id, l]) => `
    <button class="seg-btn ${period === id ? 'on' : ''}" data-action="sc-period" data-period="${id}">${l}</button>`).join('');
  const nav = `<div class="sc-nav">
      <button class="icon-btn" data-action="sc-shift" data-n="-1" aria-label="Earlier" ${start <= S.historyStart() ? 'disabled' : ''}>${icon('chev-left')}</button>
      <h2 class="card-title">${periodTitle(period, anchor, today)}</h2>
      <button class="icon-btn" data-action="sc-shift" data-n="1" aria-label="Later" ${isNow ? 'disabled' : ''}>${icon('chev-right')}</button>
    </div>`;
  const head = `<div class="seg small">${seg}</div>${nav}`;

  if (!rows.length) return `<section class="card">${head}
    <p class="empty small">Nothing planned${isNow ? ' yet' : ''}.</p></section>`;

  // The one-line takeaway: lowest follow-through (2+ planned) and most pushed off
  const graded = rows.filter((r) => r.planned >= 2);
  const low = graded.length > 1 ? graded.reduce((a, b) => (pct(b) < pct(a) ? b : a)) : null;
  const most = rows.reduce((a, b) => (b.pushed > a.pushed ? b : a));
  const notes = [];
  if (low && pct(low) < 100) notes.push(`Lowest: <b>${esc(name(low.sectionId))}</b> (${pct(low)}%)`);
  if (most.pushed) notes.push(`Most pushed off: <b>${esc(name(most.sectionId))}</b> (${most.pushed})`);
  const tot = rows.reduce((a, r) => ({ planned: a.planned + r.planned, done: a.done + r.done }), { planned: 0, done: 0 });

  // A Section's tasks: not done first (most missed on top), then done
  const itemList = (r) => {
    const missed = r.items.filter((it) => it.done < it.planned)
      .sort((a, b) => (b.planned - b.done) - (a.planned - a.done) || a.title.localeCompare(b.title));
    const done = r.items.filter((it) => it.done === it.planned).sort((a, b) => b.done - a.done || a.title.localeCompare(b.title));
    const li = (it, ok) => `<li class="${ok ? 'ok' : 'miss'}">
      <span class="sc-mark">${ok ? icon('check') : icon('x')}</span>
      <span class="sc-it">${esc(it.title)}${it.recurring ? ` <span class="sc-rep">${icon('repeat')}</span>` : ''}</span>
      ${it.planned > 1 ? `<span class="sc-it-n">${it.done} of ${it.planned}</span>` : ''}</li>`;
    return `<div class="sc-items">
      ${missed.length ? `<div class="sc-it-head">Not done · ${missed.length}</div><ul>${missed.map((it) => li(it, false)).join('')}</ul>` : ''}
      ${done.length ? `<div class="sc-it-head">Done · ${done.length}</div><ul>${done.map((it) => li(it, true)).join('')}</ul>` : ''}
    </div>`;
  };

  return `<section class="card">
    ${head}
    <p class="sc-total">${tot.done} of ${tot.planned} done${tot.planned ? ` · <b>${Math.round((tot.done / tot.planned) * 100)}%</b>` : ''}${isNow ? ' so far' : ''}</p>
    ${notes.length ? `<p class="sc-note">${notes.join(' · ')}</p>` : ''}
    <ul class="scorecard">${rows.map((r) => {
      const p = pct(r);
      const u = usual.get(r.sectionId);
      const up = u && u.planned ? Math.round((u.done / u.planned) * 100) : null;
      let trend = '';
      if (p !== null && up !== null && Math.abs(p - up) >= 10) {
        trend = p > up ? `<span class="sc-up" aria-label="Up from your usual ${up}%">▲</span>` : `<span class="sc-down" aria-label="Down from your usual ${up}%">▼</span>`;
      }
      const open = ui.scOpen === r.sectionId;
      return `<li>
        <button class="sc-row" data-action="sc-open" data-id="${r.sectionId}" aria-expanded="${open}">
          <div class="sc-top">
            <span class="sc-name"><i class="swatch" style="background:${color(r.sectionId)}"></i>${esc(name(r.sectionId))}</span>
            <span class="sc-num">${r.done} of ${r.planned}${p !== null ? ` · <b>${p}%</b>` : ''} ${trend}
              <span class="chev-toggle ${open ? 'open' : ''}">${icon('chev-right')}</span></span>
          </div>
          <span class="hb-track"><i style="width:${p || 0}%;background:${color(r.sectionId)}"></i></span>
          <span class="sc-sub">${[r.pushed ? `<span class="pushed">${r.pushed} pushed off</span>` : '', up !== null ? `usual ${up}%` : ''].filter(Boolean).join(' · ')}</span>
        </button>
        ${open ? itemList(r) : ''}
      </li>`;
    }).join('')}</ul>
    <p class="hint left">Counting from ${D.formatShort(S.historyStart())} · <button class="link" data-action="sc-restart">Start over from this week</button></p>
    <p class="hint left">Tap a section to see what got done and what didn't. ▲▼ = 10%+ better or worse than your usual (${usualWord}).${isNow ? " Today counts once you check things off." : ''}</p>
  </section>`;
}

// Self-grades: last 7 days' average per category, with a 14-day strip.
function gradeSummary() {
  const today = D.todayKey();
  const cats = S.gradeCategories(today);
  const days = Array.from({ length: 14 }, (_, i) => D.addDays(today, i - 13));
  const any = days.some((k) => Object.keys(S.getGrade(k).scores).length);
  if (!any) return '';
  return `<section class="card">
    <h2 class="card-title">Self-grades · last 14 days</h2>
    <ul class="grade-sum">${cats.map((c) => {
      const avg = S.gradeAverage(c.id, 7);
      return `<li><span class="gs-name">${esc(c.label)}</span>
        <span class="gs-dots">${days.map((k) => { const v = S.getGrade(k).scores[c.id] || 0;
          return `<i class="g${v}" title="${D.formatShort(k)}: ${v ? S.GRADE_LABELS[v] : 'not graded'}"></i>`; }).join('')}</span>
        <b>${avg ? avg.toFixed(1) : '–'}</b></li>`;
    }).join('')}</ul>
    <p class="hint left">Darker = higher grade. Number = this week's average (out of 5).</p>
  </section>`;
}

function pushedList(limit) {
  const list = S.mostPushed(limit);
  if (!list.length) return '<p class="empty small">Nothing pushed off yet. When you move a task to a later day, it shows up here.</p>';
  return `<ul class="pushed-list">${list.map((g, i) => `
    <li><span class="rank">${i + 1}</span>
      <i class="swatch" style="background:${sectionColor(g.sectionId)}"></i>
      <button class="row-btn" data-action="edit" data-id="${g.ids[g.ids.length - 1]}"><span class="row-label">${esc(g.title)}</span></button>
      <b class="pushed">${g.count}×</b></li>`).join('')}</ul>`;
}

// Every repeating task in one place, with one-tap day changes.
export function renderRepeating() {
  const list = S.repeatingTasks();
  return `
    ${pageHeader('Repeating tasks', { backLabel: 'Settings' })}
    <div class="view-body">
      <p class="hint">Everything that repeats, like "Film weekly video" every Tuesday. Tap a day to turn it on or off. Tap the name to change the time or anything else.</p>
      ${list.length ? list.map((t) => {
        const p = t.projectId && S.getProject(t.projectId);
        const g = S.GOALS_ON ? S.resolveGoal(t.goalId) : null;
        const where = [p ? `${icon('folder')} ${esc(p.title)}` : '', g ? `${icon('target')} ${esc(g.target ? g.target.label : (g.quarterly || g.yearly)?.title)}` : ''].filter(Boolean).join(' · ');
        return `<section class="card rep-card" style="--c:${sectionColor(t.sectionId)}">
          <button class="rep-head" data-action="edit" data-id="${t.id}">
            <span class="swatch" style="background:var(--c)"></span>
            <span class="task-main-inner"><span class="task-title">${esc(t.title)}</span>
              <span class="task-meta">${t.time ? D.formatTime(t.time) : 'Any time'}${where ? ' · ' + where : ''}</span></span>
            ${icon('chev-right')}
          </button>
          <div class="sched-days">${D.WEEK_ORDER.map((d) => `<button class="chip ${t.repeat.days.includes(d) ? 'on' : ''}" data-action="repeat-day" data-id="${t.id}" data-day="${d}" aria-pressed="${t.repeat.days.includes(d)}">${D.DAY_NAMES[d].slice(0, 2)}</button>`).join('')}</div>
        </section>`;
      }).join('') : '<p class="empty">No repeating tasks yet. When you add a task, pick days under "Repeat on".</p>'}
      <button class="btn wide" data-action="new-repeating">${icon('plus')} New repeating task</button>
    </div>`;
}

export function renderPushed() {
  const missed = S.missedTasks(30);
  return `
    ${pageHeader('Pushed off & not completed', { backLabel: 'History' })}
    <div class="view-body">
      <section class="card">
        <h2 class="card-title">Not completed · last 30 days <span class="count">${missed.length}</span></h2>
        ${missed.length ? `<ul class="task-list">${missed.map((t) => `
          <li class="task" style="--c:${sectionColor(t.sectionId)}">
            <span class="swatch" style="background:var(--c)"></span>
            <span class="task-main static"><span class="task-title">${esc(t.title)}</span>
              <span class="task-meta">Planned ${esc(D.formatShort(t.date))}${S.getSection(t.sectionId) ? ' · ' + esc(S.getSection(t.sectionId).name) : ''}</span></span>
            <button class="link small" data-action="missed-undo" data-id="${t.id}">Put back</button>
          </li>`).join('')}</ul>`
        : '<p class="empty small">Nothing marked not completed.</p>'}
        <p class="hint left">"Put back" moves it to today.</p>
      </section>
      <h3 class="group-label">Most pushed off</h3>
      <p class="hint">What you move to a later day most often. These might need a better time, a smaller first step, or to be dropped.</p>
      <section class="card">${pushedList(30)}</section>
    </div>`;
}

// Ideas (shown under Projects → Ideas): a quick bar to jot an idea down,
// then all your ideas, newest first.
export function renderIdeas() {
  const ideas = S.getData().ideas;
  return `
      <form class="card idea-bar" data-form="idea-add">
        <textarea name="text" rows="1" placeholder="Jot down an idea…" enterkeyhint="done"></textarea>
        <button class="btn primary" type="submit">Save</button>
      </form>
      ${ideas.length ? `<ul class="proj-list">${ideas.map((i) => `
        <li class="proj-card"><button class="proj-main" data-action="edit-idea" data-id="${i.id}">
          <span class="proj-title idea-text">${esc(i.text)}</span>
          <span class="proj-status">${esc(D.formatMonthDay(D.keyOfISO(i.createdAt)))}</span>
        </button></li>`).join('')}</ul>`
      : '<p class="empty">Quick ideas you might turn into a project someday, or drop. No planning needed: type one in the bar above and tap Save.</p>'}`;
}

// ---------------------------------------------------------------- backup
export async function doExport() {
  const json = S.exportJSON();
  const name = S.backupFileName();
  const file = new File([json], name, { type: 'application/json' });
  const done = () => { S.setSetting('lastBackup', new Date().toISOString()); toast('Backup saved'); };
  try {
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      await navigator.share({ files: [file], title: 'Life Tracker backup' });
      done();
      return;
    }
  } catch (e) {
    if (e.name === 'AbortError') return;
  }
  const url = URL.createObjectURL(file);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
  done();
}

function doImport() {
  const input = document.createElement('input');
  input.type = 'file';
  input.accept = 'application/json,.json';
  input.addEventListener('change', async () => {
    const file = input.files[0];
    if (!file) return;
    try {
      const text = await file.text();
      if (!confirm('Replace ALL data in the app with this backup? This cannot be undone.')) return;
      S.importJSON(text);
      alert('Backup imported.');
    } catch (e) {
      alert('Could not import: ' + e.message);
    }
  });
  input.click();
}

export const moreForms = {
  'idea-add': (form) => {
    const text = form.text.value.trim();
    if (!text) return;
    S.addIdea(text);
    toast('Idea saved');
    setTimeout(() => document.querySelector('[data-form="idea-add"] textarea')?.focus(), 0);
  },
};

export const moreActions = {
  'open-planning': () => { ui.tab = 'more'; go({ type: 'planning' }); return false; },
  'open-ideas': () => { ui.tab = 'projects'; ui.projectsTab = 'ideas'; ui.page = null; return true; },
  'new-idea': () => { openIdeaSheet(); return false; },
  'edit-idea': (el) => { openIdeaSheet({ id: el.dataset.id }); return false; },
  'missed-undo': (el) => { S.unmarkMissed(el.dataset.id); toast('Moved to today'); return false; },
  'open-info': () => { ui.tab = 'more'; go({ type: 'info' }); return false; },
  'open-history': () => { ui.tab = 'more'; go({ type: 'history' }); return false; },
  'open-repeating': () => { ui.tab = 'more'; go({ type: 'repeating' }); return false; },
  'repeat-day': (el) => { S.toggleRepeatDay(el.dataset.id, Number(el.dataset.day)); return false; },
  'new-repeating': () => { openTaskSheet({ date: D.todayKey(), defaults: { repeat: { days: [D.weekday(D.todayKey())], until: null, doneDates: {}, skips: [] } } }); return false; },
  'open-pushed': () => { ui.tab = 'more'; go({ type: 'pushed', parent: ui.page }); return false; },
  'history-week': (el) => { ui.historyWeek = el.dataset.week; ui.scPeriod = 'week'; ui.scAnchor = el.dataset.week; ui.scOpen = null; },
  'sc-period': (el) => { ui.scPeriod = el.dataset.period; ui.scAnchor = D.todayKey(); ui.scOpen = null; },
  'sc-shift': (el) => {
    const next = shiftPeriod(ui.scPeriod || 'week', ui.scAnchor || D.todayKey(), Number(el.dataset.n));
    if (next > D.todayKey() || periodRange(ui.scPeriod || 'week', next).end < S.historyStart()) return false;
    ui.scAnchor = next; ui.scOpen = null;
  },
  'sc-restart': () => {
    if (!confirm('Start History over from this Monday? Your tasks stay as they are; History just stops counting the weeks before.')) return false;
    S.restartHistory(); ui.scAnchor = D.todayKey(); ui.historyWeek = null; ui.scOpen = null;
    return false;
  },
  'sc-open': (el) => { ui.scOpen = ui.scOpen === el.dataset.id ? null : el.dataset.id; },
  'history-by': (el) => { ui.historyBy = el.dataset.by; },
  'edit-section': (el) => { openSectionSheet(el.dataset.id); return false; },
  'toggle-sections': () => { ui.sectionsOpen = !ui.sectionsOpen; },
  'add-section': () => { openSectionSheet(null); return false; },
  'set-scene': (el) => { S.setSetting('scene', el.dataset.scene); paintScene(); return false; },
  'toggle-ku': () => {
    if (S.getData().settings.kuGames) {
      S.setSettings({ kuGames: false, kuSyncedAt: null, kuError: null, kuCount: null });
      S.removeExternalEvents('ku');
      toast('Kansas games removed');
    } else {
      S.setSettings({ kuGames: true, kuSyncedAt: null, kuError: null });
      syncKU({ force: true }).then(() => {
        const st = S.getData().settings;
        toast(st.kuSyncedAt ? `Added ${st.kuCount} Kansas games` : (st.kuError || 'Could not load games'));
      });
    }
    return false;
  },
  'edit-daily-check': () => { ui.tab = 'home'; ui.page = null; ui.view = 'day'; ui.date = D.todayKey(); ui.checkEdit = true; },
  export: () => { doExport(); return false; },
  import: () => { doImport(); return false; },
};
