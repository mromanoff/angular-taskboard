import { DatePipe } from '@angular/common';
import { Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import {
  BarController,
  BarElement,
  CategoryScale,
  ChartConfiguration,
  ChartData,
  Legend,
  LinearScale,
  Tooltip,
} from 'chart.js';
import { BaseChartDirective, provideCharts } from 'ng2-charts';
import { isOverdue, Task, TaskPriority } from '../../models/task.model';
import { TaskService } from '../../services/task.service';
import { ThemeService } from '../../services/theme.service';

const DAYS_SHOWN = 7;
const DUE_NEXT_LIMIT = 5;

@Component({
  selector: 'app-dashboard',
  imports: [BaseChartDirective, DatePipe, RouterLink],
  // Provided here rather than in app.config so Chart.js stays in this lazy chunk
  providers: [
    provideCharts({
      registerables: [BarController, BarElement, CategoryScale, Legend, LinearScale, Tooltip],
    }),
  ],
  templateUrl: './dashboard.html',
  styleUrl: './dashboard.scss',
})
export class Dashboard {
  private readonly taskService = inject(TaskService);
  private readonly themeService = inject(ThemeService);

  readonly stats = this.taskService.taskStats;

  readonly progress = computed(() => {
    const { todo, inProgress, done } = this.stats();
    return [
      { status: 'done', label: 'Done', count: done },
      { status: 'in-progress', label: 'In progress', count: inProgress },
      { status: 'todo', label: 'To do', count: todo },
    ];
  });

  readonly completionRate = computed(() => {
    const { total, done } = this.stats();
    return total === 0 ? 0 : Math.round((done / total) * 100);
  });

  /** Open tasks with a due date, the most urgent first. */
  readonly dueNext = computed(() =>
    this.taskService
      .tasks()
      .filter((task) => task.status !== 'done' && task.dueDate)
      .sort((a, b) => new Date(a.dueDate!).getTime() - new Date(b.dueDate!).getTime())
      .slice(0, DUE_NEXT_LIMIT)
      .map((task) => ({ ...task, overdue: isOverdue(task) })),
  );

  readonly activityData = computed<ChartData<'bar'>>(() => {
    const days = lastDays(DAYS_SHOWN);
    const tasks = this.taskService.tasks();
    const colors = this.chartColors();
    return {
      labels: days.map((day) => `${day.getMonth() + 1}/${day.getDate()}`),
      datasets: [
        {
          label: 'Created',
          data: countByDay(days, tasks, (task) => task.createdAt),
          backgroundColor: colors.created,
        },
        {
          label: 'Completed',
          data: countByDay(days, tasks, (task) => task.completedAt),
          backgroundColor: colors.completed,
        },
      ],
    };
  });

  readonly priorityData = computed<ChartData<'bar'>>(() => {
    const open = this.taskService.tasks().filter((task) => task.status !== 'done');
    const count = (priority: TaskPriority) => open.filter((t) => t.priority === priority).length;
    return {
      labels: ['High', 'Medium', 'Low'],
      datasets: [
        {
          label: 'Open tasks',
          data: [count('high'), count('medium'), count('low')],
          backgroundColor: this.chartColors().created,
          maxBarThickness: 72,
        },
      ],
    };
  });

  readonly activityOptions = computed(() => this.chartOptions(true));
  readonly priorityOptions = computed(() => this.chartOptions(false));

  // Chart.js draws on a canvas, so it can't pick these up from CSS. Keep them in step
  // with the colors in styles.scss.
  private readonly chartColors = computed(() =>
    this.themeService.theme() === 'dark'
      ? { text: '#b5aea6', grid: '#3f3b36', created: '#8b847b', completed: '#7cc48c' }
      : { text: '#57514c', grid: '#dbd5cc', created: '#8d867d', completed: '#2b6b3b' },
  );

  private chartOptions(showLegend: boolean): ChartConfiguration<'bar'>['options'] {
    const { text, grid } = this.chartColors();
    return {
      responsive: true,
      maintainAspectRatio: false,
      font: { family: "'Red Hat Text', system-ui, sans-serif", size: 13 },
      plugins: {
        legend: {
          display: showLegend,
          position: 'bottom',
          labels: { color: text, boxWidth: 12, boxHeight: 12 },
        },
      },
      scales: {
        x: { ticks: { color: text }, grid: { display: false } },
        y: { beginAtZero: true, ticks: { color: text, precision: 0 }, grid: { color: grid } },
      },
    };
  }
}

/** Midnight of each of the last `count` days, oldest first, ending today. */
function lastDays(count: number): Date[] {
  const now = new Date();
  return Array.from(
    { length: count },
    (_, i) => new Date(now.getFullYear(), now.getMonth(), now.getDate() - (count - 1 - i)),
  );
}

function countByDay(
  days: Date[],
  tasks: Task[],
  dateOf: (task: Task) => Date | null | undefined,
): number[] {
  const keys = tasks.map((task) => {
    const date = dateOf(task);
    return date ? new Date(date).toDateString() : null;
  });
  return days.map((day) => keys.filter((key) => key === day.toDateString()).length);
}
