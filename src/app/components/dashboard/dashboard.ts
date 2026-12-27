import { DatePipe, TitleCasePipe } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { RouterLink } from '@angular/router';
import { isOverdue, TaskPriority, TaskStatus } from '../../models/task.model';
import { TaskService } from '../../services/task.service';
import { StatsChart } from '../stats-chart/stats-chart';
import { activityPeriods } from './activity';

const DUE_NEXT_LIMIT = 4;

@Component({
  selector: 'app-dashboard',
  imports: [DatePipe, MatIconModule, RouterLink, StatsChart, TitleCasePipe],
  templateUrl: './dashboard.html',
  styleUrl: './dashboard.scss',
})
export class Dashboard {
  private readonly taskService = inject(TaskService);

  readonly stats = this.taskService.taskStats;

  readonly progress = computed((): { status: TaskStatus; label: string; count: number }[] => {
    const { todo, inProgress, done } = this.stats();
    return [
      { status: 'done', label: 'Done', count: done },
      { status: 'in-progress', label: 'In progress', count: inProgress },
      { status: 'todo', label: 'To do', count: todo },
    ];
  });

  /** The status under the pointer, in the blocks or in the list below them. */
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
      .sort((a, b) => new Date(a.dueDate!).getTime() - new Date(b.dueDate!).getTime())
      .slice(0, DUE_NEXT_LIMIT)
      .map((task) => {
        const overdue = isOverdue(task);
        const started = task.status === 'in-progress';
        return {
          ...task,
          overdue,
          icon: overdue ? 'event_busy' : started ? 'timelapse' : 'radio_button_unchecked',
          statusLabel: started ? 'In progress' : 'To do',
          dueIn: dueIn(new Date(task.dueDate!)),
        };
      }),
  );

  readonly activity = computed(() => activityPeriods(this.taskService.tasks()));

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
  const midnight = (day: Date) => new Date(day.getFullYear(), day.getMonth(), day.getDate());
  // Rounded, because the day the clocks change isn't 24 hours long
  const days = Math.round(
    (midnight(date).getTime() - midnight(new Date()).getTime()) / (24 * 60 * 60 * 1000),
  );
  if (days < 0) return `${-days} ${days === -1 ? 'day' : 'days'} overdue`;
  return new Intl.RelativeTimeFormat('en', { numeric: 'auto' }).format(days, 'day');
}
