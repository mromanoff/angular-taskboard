# Angular Taskboard

[![CI](https://github.com/mromanoff/angular-taskboard/actions/workflows/ci.yml/badge.svg)](https://github.com/mromanoff/angular-taskboard/actions/workflows/ci.yml)

A Kanban board with an analytics dashboard, built with Angular 22, signals and TypeScript. Tasks are saved in the browser, so there is no account to create and no backend to run.

**[Open the live demo](https://romanoff-taskboard.vercel.app)**

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/screenshot-dashboard-dark.png" />
  <img src="docs/screenshot-dashboard.png" alt="The dashboard: four numbers that link to their tasks, progress, tasks due next, open tasks by priority, an activity chart, how long tasks take and who has what" />
</picture>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/screenshot-board-dark.png" />
  <img src="docs/screenshot-board.png" alt="The task board: cards with the initials of who has them, in three columns, To do, In progress and Done, under a row of filters" />
</picture>

## Features

- **Kanban board**: drag cards between columns or into your own order, move them with the arrow keys, or use the button on each card. A deleted task can be brought back with Undo.
- **Tasks with detail**: assignee, priority, due date, tags, subtasks and comments, with subtask progress on the card.
- **Search, filter and sort**: by text, priority, status, due date, person or tags.
- **Dashboard**: what needs attention, with links to those tasks, overall progress, what is due next, open tasks by priority, activity by week, month or year, how often tasks are finished on time, and who has what.
- **Light and dark themes**: follows the system until you pick one, then remembers your choice.
- **Works on phones, from the keyboard and with reduced motion.**

<table>
  <tr>
    <td width="66%"><img src="docs/screenshot-form.png" alt="The task form, with an assignee, tags and subtasks" /></td>
    <td><img src="docs/screenshot-phone.png" alt="The task board on a phone" /></td>
  </tr>
</table>

## How it is built

- **State in signals.** `TaskService` holds the tasks and filters, and everything on screen is derived from them with `computed()`. There is no state library.
- **Signal Forms** for the task form, with validation and a question before unsaved changes are lost.
- **Charts without a chart library.** The activity chart is SVG and CSS, and it can be read with the arrow keys and a screen reader.
- **One set of design tokens.** Colors are CSS variables written with `light-dark()`, so both themes share the same rules. Angular Material components are restyled through their own Sass mixins.
- **Storage that can fail.** Saved data is checked when it loads, open tabs stay in sync, and the app still works when the browser blocks storage.
- **Small first load.** Pages and the task form load only when they are opened.

## Run it locally

You need Node.js 24.15 or newer (22.22.3 or newer in the 22 line also works).

```bash
git clone https://github.com/mromanoff/angular-taskboard.git
cd angular-taskboard
npm ci
npm start
```

Then open <http://localhost:4200>.

| Command                     | What it does                                                |
| --------------------------- | ----------------------------------------------------------- |
| `npm start`                 | Development server that reloads on every change             |
| `npm test`                  | Unit tests with Vitest, watching for changes                |
| `npm test -- --watch=false` | The same tests, once                                        |
| `npm run lint`              | ESLint for TypeScript and templates, accessibility included |
| `npm run build`             | Production build in `dist/`                                 |
| `npm run format`            | Prettier                                                    |

GitHub Actions runs lint, tests and a production build on every pull request.

## Project structure

```
src/app/
├── components/      # Pages, cards, forms, chart, header and footer
├── services/        # Tasks, theme, and reading saved tasks
├── shared/          # Load animation and safe access to storage
├── data/            # Sample tasks for a first visit, and the made-up team
└── models/          # Task types, and what counts as overdue or due soon
```

`CLAUDE.md` holds the coding conventions, for people and for AI assistants.

## Credits

The board and the activity chart are adapted from [PrequelUI Animate](https://prequeluianimate.terravidhal.me) (MIT), rebuilt in Angular.
