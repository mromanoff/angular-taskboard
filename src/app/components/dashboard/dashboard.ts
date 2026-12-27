import { DatePipe, TitleCasePipe } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { RouterLink } from '@angular/router';
import { isDueSoon, isOverdue, Task, TaskPriority, TaskStatus } from '../../models/task.model';
import { DueFilter, StatusFilter, TaskService } from '../../services/task.service';
import { countUp, entrance } from '../../shared/entrance';
import { GaugePart, ProgressGauge } from '../progress-gauge/progress-gauge';
import { StatsChart } from '../stats-chart/stats-chart';
import { activityPeriods } from './activity';
import { daysBetween, Punctuality, taskPace } from './pace';

const DUE_NEXT_LIMIT = 4;

/** A number at the top of the page, and the filters that show the tasks it counts. */
interface NumberCard {
  id: 'open' | 'in-progress' | 'soon' | 'overdue';
  label: string;
  count: number;
  note: string;
  status?: StatusFilter;
  due?: DueFilter;
}

@Component({
  selector: 'app-dashboard',
  imports: [DatePipe, MatIconModule, ProgressGauge, RouterLink, StatsChart, TitleCasePipe],
  templateUrl: './dashboard.html',
  styleUrl: './dashboard.scss',
})
export class Dashboard {
  private readonly taskService = inject(TaskService);

  /** Runs from 0 to 1 while the data comes in, once per page load. */
  protected readonly entrance = entrance();
  protected readonly countUp = countUp;

  readonly stats = this.taskService.taskStats;

  readonly numbers = computed((): NumberCard[] => {
    const { todo, inProgress } = this.stats();
    const tasks = this.taskService.tasks();
    const started = tasks.filter((task) => task.status === 'in-progress');
    const soon = tasks.filter((task) => isDueSoon(task));
    const late = tasks.filter((task) => isOverdue(task));
    const daysLate = late.length ? -daysUntilEarliest(late, 'dueDate') : 0;
    return [
      {
        id: 'open',
        label: 'Open tasks',
        count: todo + inProgress,
        note: todo + inProgress ? `${inProgress} in progress, ${todo} to do` : 'All done',
        status: 'open',
      },
      {
        id: 'in-progress',
        label: 'In progress',
        count: inProgress,
        note: inProgress
          ? `Oldest added ${relativeDay(daysUntilEarliest(started, 'createdAt'))}`
          : 'Nothing started',
        status: 'in-progress',
      },
      {
        id: 'soon',
        label: 'Due in 7 days',
        count: soon.length,
        note: soon.length
          ? `Next one is ${relativeDay(daysUntilEarliest(soon, 'dueDate'))}`
          : 'Nothing coming up',
        due: 'soon',
      },
      {
        id: 'overdue',
        label: 'Overdue',
        count: late.length,
        note: late.length
          ? `${late.length > 1 ? 'Up to ' : ''}${daysLate} ${daysLate === 1 ? 'day' : 'days'} late`
          : 'Nothing is late',
        due: 'overdue',
      },
    ];
  });

  readonly progress = computed((): { status: TaskStatus; label: string; count: number }[] => {
    const { todo, inProgress, done } = this.stats();
    return [
      { status: 'done', label: 'Done', count: done },
      { status: 'in-progress', label: 'In progress', count: inProgress },
      { status: 'todo', label: 'To do', count: todo },
    ];
  });

  protected readonly gaugeParts = computed((): GaugePart[] =>
    this.progress().map(({ status, count }) => ({
      id: status,
      count,
      color: `var(--${status})`,
      striped: status === 'todo',
    })),
  );

  /** The status under the pointer, in the half circle or in the list below it. */
  protected readonly highlighted = signal<string | null>(null);

  readonly completionRate = computed(() => {
    const { total, done } = this.stats();
    return total === 0 ? 0 : Math.round((done / total) * 100);
  });

  /** Open tasks with a due date, the most urgent first. */
  readonly dueNext = computed(() =>
    this.taskService
      .tasks()
      .filter((task) => task.status !== 'done' && task.dueDate)
      .sort((a, b) => a.dueDate!.getTime() - b.dueDate!.getTime())
      .slice(0, DUE_NEXT_LIMIT)
      .map((task) => {
        const overdue = isOverdue(task);
        const started = task.status === 'in-progress';
        return {
          ...task,
          overdue,
          icon: overdue ? 'event_busy' : started ? 'timelapse' : 'radio_button_unchecked',
          statusLabel: started ? 'In progress' : 'To do',
          dueIn: dueIn(task.dueDate!),
        };
      }),
  );

  readonly activity = computed(() => activityPeriods(this.taskService.tasks()));

  readonly pace = computed(() => taskPace(this.taskService.tasks()));

  /** Names the colors of the bars, leaving out the ones no bar has. */
  protected readonly paceLegend = computed(() => {
    const labels: [Punctuality, string][] = [
      ['on-time', 'On time'],
      ['late', 'Late'],
      ['no-date', 'No due date'],
    ];
    return labels
      .map(([id, label]) => ({ id, label }))
      .filter(({ id }) => this.pace().bars.some((bar) => bar.punctuality === id));
  });

  readonly openByPriority = computed(() => {
    const open = this.taskService.tasks().filter((task) => task.status !== 'done');
    const row = (priority: TaskPriority, label: string) => {
      const count = open.filter((task) => task.priority === priority).length;
      return { priority, label, count, share: open.length ? (count / open.length) * 100 : 0 };
    };
    return [row('high', 'High'), row('medium', 'Medium'), row('low', 'Low')];
  });

  /** Sets the board's filters to the tasks behind a number, before its link opens the board. */
  protected showOnly({ status = 'all', due = 'all' }: NumberCard): void {
    this.taskService.clearFilters();
    this.taskService.setFilterStatus(status);
    this.taskService.setFilterDue(due);
  }

  protected isFaded(status: TaskStatus): boolean {
    const highlighted = this.highlighted();
    return highlighted !== null && highlighted !== status;
  }
}

/** How far off a due date is, in whole days: "2 days overdue", "today", "in 3 days". */
function dueIn(date: Date): string {
  const days = daysUntil(date);
  if (days < 0) return `${-days} ${days === -1 ? 'day' : 'days'} overdue`;
  return relativeDay(days);
}

function daysUntil(date: Date): number {
  return daysBetween(new Date(), date);
}

/** "4 days ago", "yesterday", "today", "in 3 days". */
function relativeDay(days: number): string {
  return new Intl.RelativeTimeFormat('en', { numeric: 'auto' }).format(days, 'day');
}

/** Days from today until the earliest of a date that all these tasks have. Needs at least one task. */
function daysUntilEarliest(tasks: Task[], date: 'createdAt' | 'dueDate'): number {
  return daysUntil(new Date(Math.min(...tasks.map((task) => task[date]!.getTime()))));
}
