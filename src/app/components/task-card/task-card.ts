import { DatePipe, TitleCasePipe } from '@angular/common';
import { Component, computed, input, output } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { MatTooltipModule } from '@angular/material/tooltip';
import { findPerson } from '../../data/people';
import { isOverdue, Task, TaskStatus } from '../../models/task.model';
import { Avatar } from '../avatar/avatar';

@Component({
  selector: 'app-task-card',
  imports: [Avatar, DatePipe, TitleCasePipe, MatIconModule, MatTooltipModule],
  templateUrl: './task-card.html',
  styleUrl: './task-card.scss',
  host: { '[class.done]': "task().status === 'done'" },
})
export class TaskCard {
  readonly task = input.required<Task>();

  readonly edit = output<void>();
  readonly remove = output<void>();
  readonly move = output<TaskStatus>();

  protected readonly assignee = computed(() => findPerson(this.task().assigneeId));
  protected readonly overdue = computed(() => isOverdue(this.task()));
  protected readonly subtaskCount = computed(() => this.task().subtasks?.length ?? 0);
  protected readonly subtasksDone = computed(
    () => this.task().subtasks?.filter((subtask) => subtask.completed).length ?? 0,
  );
  protected readonly commentCount = computed(() => this.task().comments?.length ?? 0);

  /** The one step that usually comes next for a task in this column. */
  protected readonly nextStep = computed((): { label: string; status: TaskStatus } => {
    switch (this.task().status) {
      case 'todo':
        return { label: 'Start', status: 'in-progress' };
      case 'in-progress':
        return { label: 'Complete', status: 'done' };
      case 'done':
        return { label: 'Reopen', status: 'in-progress' };
    }
  });
}
