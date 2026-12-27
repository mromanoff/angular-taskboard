# Angular Taskboard

[![CI](https://github.com/mromanoff/angular-taskboard/actions/workflows/ci.yml/badge.svg)](https://github.com/mromanoff/angular-taskboard/actions/workflows/ci.yml)

A Kanban task board built with Angular 22: signals, Signal Forms, standalone components and Angular Material. Tasks are saved in the browser, so there is no backend to run.

![Task board](docs/screenshot-board.png)

![Analytics dashboard](docs/screenshot-dashboard.png)

## Features

- **Kanban board**: drag tasks between To do, In progress and Done, or use the button on each card
- **Tasks with detail**: priority, due date, tags, subtasks and comments, with progress shown on the card
- **Search, filter and sort**: by text, priority, status, tags or overdue
- **Dashboard**: overall progress, what is due next, open tasks by priority, an activity chart by week, month or year, and how many tasks were finished on time
- **Light and dark themes**: follows the system setting and remembers your choice
- **Works on phones and from the keyboard**

## Development Server

To start a local development server, run:

```bash
npm start
```

Once the server is running, open your browser and navigate to `http://localhost:4200/`. The application will automatically reload whenever you modify any of the source files.

## Building

To build the project for production:

```bash
npm run build
```

This will compile your project and store the build artifacts in the `dist/` directory. The production build is optimized for performance and speed.

For development builds with file watching:

```bash
npm run watch
```

## Running Tests

To execute unit tests with Vitest:

```bash
npm test
```

The project uses Vitest for fast, modern testing with comprehensive coverage reporting.

## Linting

ESLint checks the TypeScript and the templates, including accessibility rules:

```bash
npm run lint
```

GitHub Actions runs lint, tests and a production build on every pull request.

## Technology Stack

- **Angular 22**: Latest Angular framework with standalone components
- **Angular Material**: Material Design components and theming
- **Angular CDK**: Drag-and-drop functionality
- **Signals and Signal Forms**: State management and the task form
- **Vitest**: Modern, fast unit testing framework

## Project Structure

```
src/app/
├── components/      # UI components (board, card, task form, dashboard, chart, layout)
├── services/        # Business logic (task service, theme service)
├── data/            # Sample tasks for a first visit
└── models/          # Task types and the overdue rule
```

## Additional Resources

For more information on Angular development, visit the [Angular Documentation](https://angular.dev).
