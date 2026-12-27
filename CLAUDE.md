# Angular Taskboard

Kanban board in Angular 22 with Angular Material. No backend: tasks are saved in localStorage.

## Commands

- `npm start`: dev server on http://localhost:4200
- `npm run lint`
- `npm test -- --watch=false`: plain `npm test` stays open and watches
- `npm run build`
- `npm run format`: Prettier on `src`

CI runs lint, tests and build on every pull request. Run all three before opening one.

## Conventions

- Standalone components with `inject()`, `input()` and `output()`. No NgModules or decorator inputs.
- State lives in signals. Services keep the writable signal private and expose it with `asReadonly()`; use `computed()` for anything derived.
- Forms use Signal Forms (`@angular/forms/signals`), not reactive forms.
- Pages are lazy-loaded with `loadComponent` in `app.routes.ts`.
- Each component has its own folder with `.ts`, `.html` and `.scss` files. File and class names have no `Component` suffix (`task-card.ts`, `TaskCard`).
- Tests are `.spec.ts` files beside the code, run by Vitest.

## Things to know

- Colors are CSS variables in `src/styles.scss`, written with `light-dark()`. Use those instead of fixed colors, and check both themes. The theme itself is `color-scheme` on `<html>`, set before the first paint by the script in `index.html` and afterwards by `ThemeService`.
- Corners are variables there too (`--radius-panel`, `-card`, `-field`, `-pill`), and so is the `card-title` class for card and column titles. Restyle Material components there with its `*-overrides` mixins.
- Bars are pills, rounded at both ends. One shape split into parts, like the dashboard's `ProgressGauge`, is round only at its outer ends. "To do" and "late" marks are striped as well as colored: use the mixins in `src/app/shared/_stripes.scss`. Fills are flat, except the fade under the activity lines.
- Motion: `--ease-out` is the shared curve. `entrance()` in `src/app/shared` runs the dashboard's load animation once per page load; it moves the data, never the cards. Buttons get their press and hover timing in `src/styles.scss`, and hover styles go inside `@media (hover: hover)`.
- `index.html` loads only the icons in use: add a new Material icon's name to its `icon_names` list.
- Tasks are read from localStorage by `parseTasks()` in `src/app/services/saved-tasks.ts`, which turns saved dates into real `Date`s and fills in missing values. A new `Task` field has to be added there too, or it is lost on reload.
- Use `readStorage()` and `writeStorage()` from `src/app/shared` instead of `localStorage`, which throws when the browser blocks it.
- People are a fixed list in `src/app/data/people.ts`, and a task holds one's id in `assigneeId`. Show them with `app-avatar`; each has a pair of `--person-*` colors.
- The order of the saved list is the visitor's own order, shown by the "My order" sort. `TaskService.placeTask()` changes it and switches to that sort.
- `completedAt` is set only by `TaskService` when a task's status changes.
- Merging to `main` deploys to production on Vercel.
