import { Routes } from '@angular/router';
import { Layout } from './components/layout/layout';

export const routes: Routes = [
  {
    path: '',
    component: Layout,
    children: [
      {
        path: '',
        redirectTo: 'dashboard',
        pathMatch: 'full',
      },
      {
        path: 'dashboard',
        title: 'Dashboard | Taskboard',
        loadComponent: () => import('./components/dashboard/dashboard').then((m) => m.Dashboard),
      },
      {
        path: 'tasks',
        title: 'Tasks | Taskboard',
        loadComponent: () => import('./components/tasks/tasks').then((m) => m.Tasks),
      },
      {
        path: '**',
        redirectTo: 'dashboard',
      },
    ],
  },
];
