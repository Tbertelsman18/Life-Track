# Life Tracker

My personal iPhone app for organizing my life. It's a free web app (PWA) that I add to my Home Screen from Safari and host on GitHub Pages. Only I use it.

All data stays on my phone. There are no accounts and no servers, and it works offline.

## What's built

All six stages are built:

1. **Tasks, sections, recurring tasks, Day/Week/Month views, mini calendar, Export/Import**
2. **Events** (single or multi-day) with "tell me ahead" lead times, the **Forecast** with countdowns, and the **Daily Check**. You're warned when you schedule a task during a multi-day event.
3. **Projects**: an Active list in drag-to-reorder priority order, plus Radar and Done. Each project has notes, milestones (the major parts, each holding the tasks needed to reach it), a target date, a status, and "last worked on". When you finish a project, the app offers to move the next Radar project up.
4. **Goals**: yearly goals, quarterly goals, weekly targets with streaks, mini goals, task linking, slipping goals, reminders to set goals (2 weeks before each quarter, and in December for next year), and a review of last quarter.
5. **Info and Lists**
6. **Sunday Planning**, **History** (a weekly chart broken down by section, project or goal), **Most Pushed Off**, and **Settings**

## Recent changes

- **Edit sections while adding a task:** next to "+ New section" there's an **Edit** chip. Drag the ≡ handle to put sections in your order, rename a section by typing over its name, or tap the trash can to delete it. If anything is in it, you pick which section those things move to.

- **History starts fresh** from Monday, Nov 30. Older weeks are ignored (your tasks aren't deleted). **Start over from this week** in History resets it again whenever you want.

- **History, by section:** switch between **Week**, **Month** and **Year**, and use ‹ › to look back. Tap a Section to see which tasks were **not done** and which were **done** (repeating ones show "4 of 5"). The "Most pushed off" list is gone; each Section just shows how many times something in it was pushed off.

- **Settings trimmed:** Sunday Planning, the backup hint text, Pushed off & not completed (still in History → See all), Recurring tasks (edit them on the Planner) and Default view are gone. The app always opens on Day.

- **Section scorecard** (top of Settings → History, a test for now): for each Section, how much of what you planned that week (Mon–Sun) got done, how often it was pushed off, and ▲▼ when it's 10%+ better or worse than your usual (the 4 weeks before). A line at the top names the lowest Section and the most pushed off. Tap a bar in the weekly chart to see another week. Today only counts what you've checked off so far.

- **To Schedule tab** (between Planner and Projects): type in things that need to get on the calendar at some point but don't have a day yet. Tap **Today**, **Tomorrow** or **Pick a day** to put one on the Planner. The top "tasks to go" number on the Planner now counts recurring tasks too.

- **Goals is switched off for now.** The Goals tab, goal pickers and goal cards are hidden, and your goal data is kept. To bring it back, set `GOALS_ON = true` in `js/store.js` and put the Goals tab button back in `index.html`.
- **Day page:** events are in their own box, then an **At work** box on weekdays, then **Today's Tasks**. Open tasks are numbered in the order you plan to do them. Press and hold the handle on the right for 2 seconds, then drag to reorder or move a task in or out of At work. Finished tasks go into a collapsed **Done** box.
- **Simpler Add task:** the name, the date (already set to the day you are on), an optional time, the Section and **Important** (right under the name). Tell me ahead, repeat, project, Important and notes are under **More options**. To put a task in At work, use "+ Add a task for work" or drag it in.

- **Recurring tasks** (was Routines, before that Daily Check): simple things you repeat each week, all year. Pick the days each one shows on and, optionally, a **Section** (the same list your tasks use: Personal, Work, Chores...) to group them. Routines can repeat every week or every other week. A routine on one day (e.g. fish tank on Monday) stays on your list from that day until you check it off. Add one with **+ → Recurring**; change it with **Edit recurring tasks**.
- **Daily reflection** (replaces the End-of-day review): four short questions at the end of the day. Answers save as you type.
- **Coming up** (Day page): events, and tasks with a date, show here ahead of time based on their **Tell me ahead** setting (1 day to 1 month). For tasks it's under More options.
- **Not finished:** tasks left undone on earlier days show at the top of today with **Move to today**, **Not completed** (kept for tracking in More → Pushed off & not completed) or delete.
- **Ideas** tab: jot a thought in the bar at the top and tap Save. Separate from tasks.
- **Tabs:** Planner · Projects · Ideas · Settings (Settings is the old More screen).
- **Background** (More → Settings → Background): Beach, Mountains or Forest, illustrated, with a sky that follows the real sunrise and sunset times in St. Louis (sunrise, daytime, sunset, night). Or Off. Drawn in `js/scene.js`.
- **Kansas basketball games** (More → Settings): loads the Jayhawks schedule from ESPN and adds each game as an event. Games are not Important and have no early heads-up: they show on game day, in Week view and as a dot on the small calendar. Code in `js/ku.js`.
- **Info** (More → Info): things to keep handy, like codes and phone numbers.
- **Backup:** **Settings → Back up to Files** (top of Settings).

## Files

| File | What it does |
|---|---|
| `index.html` | The page itself: tab bar, + button |
| `css/styles.css` | All colors, sizes and layout (light and dark mode) |
| `js/app.js` | The switchboard: picks which screen to draw and passes taps along |
| `js/store.js` | Saves and loads data on the device, plus all the rules (repeats, pushed off, Forecast, goal progress) |
| `js/dates.js` | Date helpers (weeks, quarters, countdowns) |
| `js/ui.js` | Shared pieces: icons, pop-up sheets, progress bars |
| `js/forms.js` | Add/edit screens for tasks, events and sections |
| `js/home.js` | Home tab: Day/Week/Month, Daily Check, Forecast |
| `js/schedule.js` | To Schedule tab: undated tasks waiting for a day |
| `js/projects.js` | Projects tab |
| `js/goals.js` | Goals tab |
| `js/lists.js` | Lists and Info |
| `js/scene.js` | The Beach / Mountains / Forest background that changes with the time of day |
| `js/ku.js` | Kansas basketball schedule from ESPN |
| `js/more.js` | More tab: Sunday Planning, History, Most Pushed Off, Settings, Backup |
| `js/vendor/Sortable.min.js` | Drag-to-reorder library (SortableJS, MIT license) |
| `sw.js` | Lets the app work offline. Bump `VERSION` after big changes |
| `manifest.webmanifest`, `icons/` | App name and Home Screen icon |

## Putting it on my iPhone

1. In the GitHub repository, go to **Settings → Pages**. Under "Build and deployment", set Source to **Deploy from a branch**, Branch to **main**, and folder to **/ (root)**. Tap **Save**.
2. Wait about a minute. The page shows the address, something like `https://tbertelsman18.github.io/Life-Track/`.
3. Open that address in **Safari** on the iPhone.
4. Tap the **Share** button, then **Add to Home Screen**, then **Add**.
5. From now on, always open the app from the Home Screen icon.

**Important:** the Home Screen app keeps its own data, separate from the Safari tab. Add tasks only in the Home Screen app.

## Backups

**More → Export backup → Save to Files → iCloud Drive.** Do this regularly, for example every Sunday. If you delete the app or switch phones, use **More → Import backup** to restore everything.
