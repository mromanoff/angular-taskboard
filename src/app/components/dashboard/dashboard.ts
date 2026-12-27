import { DatePipe, TitleCasePipe } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { RouterLink } from '@angular/router';
import { isOverdue, TaskPriority, TaskStatus } from '../../models/task.model';
import { TaskService } from '../../services/task.service';
import { countUp, entrance } from '../../shared/entrance';
import { StatsChart } from '../stats-chart/stats-chart';
import { activityPeriods } from './activity';
import { daysBetween, Punctuality, taskPace } from './pace';

const DUE_NEXT_LIMIT = 4;

/** The space between two parts of the half circle, as a percentage of its length. */
const ARC_GAP = 1;

@Component({
  selector: 'app-dashboard',
  imports: [DatePipe, MatIconModule, RouterLink, StatsChart, TitleCasePipe],
  templateUrl: './dashboard.html',
  styleUrl: './dashboard.scss',
})
export class Dashboard {
  private readonly taskService = inject(TaskService);

  /** Runs from 0 to 1 while the data comes in, once per page load. */
  protected readonly entrance = entrance();
  protected readonly countUp = countUp;

  readonly stats = this.taskService.taskStats;

  readonly progress = computed((): { status: TaskStatus; label: string; count: number }[] => {
    const { todo, inProgress, done } = this.stats();
    return [
      { status: 'done', label: 'Done', count: done },
      { status: 'in-progress', label: 'In progress', count: inProgress },
      { status: 'todo', label: 'To do', count: todo },
    ];
  });

  /** The parts of the half circle, in percent of its length. Statuses without tasks have none. */
  readonly arcs = computed(() => {
    const parts = this.progress().filter((part) => part.count > 0);
    const available = 100 - ARC_GAP * (parts.length - 1);
    let start = 0;
    return parts.map(({ status, count }) => {
      const arc = { status, start, length: (count / this.stats().total) * available };
      start += arc.length + ARC_GAP;
      return arc;
    });
  });

  /** The status under the pointer, in the half circle or in the list below it. */
  protected readonly highlighted = signal<TaskStatus | null>(null);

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

  protected isFaded(status: TaskStatus): boolean {
    const highlighted = this.highlighted();
    return highlighted !== null && highlighted !== status;
  }
}

/** How far off a due date is, in whole days: "2 days overdue", "today", "in 3 days". */
function dueIn(date: Date): string {
  const days = daysBetween(new Date(), date);
  if (days < 0) return `${-days} ${days === -1 ? 'day' : 'days'} overdue`;
  return new Intl.RelativeTimeFormat('en', { numeric: 'auto' }).format(days, 'day');
}
