// To Schedule tab: things that need to get on the calendar at some point,
// but don't have a day yet. They are plain tasks with no date (not inside a
// project). Giving one a day moves it onto the Planner.

import * as D from './dates.js';
import * as S from './store.js';
import { esc, icon, toast } from './ui.js';
import { taskRow } from './home.js';

export function renderSchedule() {
  const all = S.unscheduledTasks();
  const open = all.filter((t) => !t.done);
  const done = all.filter((t) => t.done);
  const today = D.todayKey();
  const tomorrow = D.addDays(today, 1);

  const rows = open.map((t) => `
    <li class="ts-item">
      <ul class="task-list">${taskRow(t, null)}</ul>
      <div class="ts-days">
        <button class="chip" data-action="ts-assign" data-id="${t.id}" data-date="${today}">Today</button>
        <button class="chip" data-action="ts-assign" data-id="${t.id}" data-date="${tomorrow}">Tomorrow</button>
        <label class="chip ts-pick">Pick a day
          <input type="date" data-ts-pick="${t.id}" min="${today}" aria-label="Pick a day for ${esc(t.title)}">
        </label>
      </div>
    </li>`).join('');

  return `
    <header class="page-header"><h1>To Schedule</h1></header>
    <div class="view-body">
      <form class="inline-add top-line add-bar" data-form="ts-add">
        <span class="add-bar-plus">${icon('plus')}</span>
        <input name="title" placeholder="Something to get on the calendar" autocomplete="off" enterkeyhint="done">
      </form>
      ${open.length ? `<ul class="ts-list">${rows}</ul>`
        : '<p class="empty big">Nothing waiting.<br>Add things here that need a day, but you can\'t pick one yet.</p>'}
      ${done.length ? `<section class="card">
        <h2 class="card-title">Done <span class="count">${done.length}</span></h2>
        <ul class="task-list">${done.map((t) => taskRow(t, null)).join('')}</ul>
      </section>` : ''}
    </div>`;
}

function assign(id, date) {
  S.updateTask(id, { date });
  toast(`Scheduled for ${D.formatShort(date)}`);
}

export const scheduleActions = {
  'ts-assign': (el) => { assign(el.dataset.id, el.dataset.date); return false; },
};

export const scheduleForms = {
  'ts-add': (form) => {
    const title = form.title.value.trim();
    if (!title) return;
    S.addTask({ title, date: null });
    setTimeout(() => document.querySelector('[data-form="ts-add"] input[name=title]')?.focus(), 0);
  },
};

// "Pick a day": the iPhone date wheel; choosing a date schedules it.
document.addEventListener('change', (e) => {
  const input = e.target.closest('[data-ts-pick]');
  if (input && input.value) assign(input.dataset.tsPick, input.value);
});
