import { DatePipe } from '@angular/common';
import { COMMA, ENTER } from '@angular/cdk/keycodes';
import { Component, computed, inject, signal } from '@angular/core';
import { form, FormField, FormRoot, minLength, required } from '@angular/forms/signals';
import { MatButtonModule } from '@angular/material/button';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatChipInputEvent, MatChipsModule } from '@angular/material/chips';
import { provideNativeDateAdapter } from '@angular/material/core';
import { MatDatepickerModule } from '@angular/material/datepicker';
import {
  MAT_DIALOG_DATA,
  MatDialog,
  MatDialogModule,
  MatDialogRef,
} from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { Comment, Subtask, Task, TaskPriority, TaskStatus } from '../../models/task.model';

export interface TaskFormDialogData {
  task?: Task;
  mode: 'create' | 'edit';
}

interface TaskFormModel {
  title: string;
  description: string;
  priority: TaskPriority;
  status: TaskStatus;
  dueDate: Date | null;
}

export interface TaskFormResult extends TaskFormModel {
  tags: string[];
  subtasks: Subtask[];
  comments: Comment[];
}

@Component({
  selector: 'app-task-form-dialog',
  imports: [
    DatePipe,
    FormField,
    FormRoot,
    MatButtonModule,
    MatCheckboxModule,
    MatChipsModule,
    MatDatepickerModule,
    MatDialogModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    MatSelectModule,
  ],
  providers: [provideNativeDateAdapter()],
  templateUrl: './task-form-dialog.html',
  styleUrl: './task-form-dialog.scss',
})
export class TaskFormDialog {
  private readonly dialogRef = inject<MatDialogRef<TaskFormDialog, TaskFormResult>>(MatDialogRef);
  private readonly task = inject<TaskFormDialogData>(MAT_DIALOG_DATA).task;

  protected readonly heading = this.task ? 'Edit task' : 'Add task';
  protected readonly submitLabel = this.task ? 'Save changes' : 'Add task';
  protected readonly separatorKeys = [ENTER, COMMA] as const;

  // The signal is the source of truth: the form reads from it and writes back to it
  private readonly model = signal<TaskFormModel>({
    title: this.task?.title ?? '',
    description: this.task?.description ?? '',
    priority: this.task?.priority ?? 'medium',
    status: this.task?.status ?? 'todo',
    // Tasks loaded from localStorage have their dates as strings
    dueDate: this.task?.dueDate ? new Date(this.task.dueDate) : null,
  });

  protected readonly taskForm = form(
    this.model,
    (path) => {
      required(path.title, { message: 'Enter a title' });
      minLength(path.title, 3, { message: 'Use at least 3 characters' });
      minLength(path.description, 10, { message: 'Use at least 10 characters' });
    },
    {
      submission: {
        action: async () => {
          this.dialogRef.close({
            ...this.model(),
            tags: this.tags(),
            subtasks: this.subtasks(),
            comments: this.comments(),
          });
        },
      },
    },
  );

  readonly tags = signal<string[]>(this.task?.tags ?? []);
  readonly subtasks = signal<Subtask[]>(this.task?.subtasks ?? []);
  readonly comments = signal<Comment[]>(this.task?.comments ?? []);
  readonly subtasksDone = computed(() => this.subtasks().filter((s) => s.completed).length);

  addTag(event: MatChipInputEvent): void {
    const tag = event.value.trim();
    if (tag) {
      this.tags.update((tags) => (tags.includes(tag) ? tags : [...tags, tag]));
    }
    event.chipInput.clear();
  }

  removeTag(tag: string): void {
    this.tags.update((tags) => tags.filter((t) => t !== tag));
  }

  addSubtask(field: HTMLInputElement): void {
    const title = field.value.trim();
    if (!title) return;
    this.subtasks.update((subtasks) => [
      ...subtasks,
      { id: crypto.randomUUID(), title, completed: false, createdAt: new Date() },
    ]);
    field.value = '';
  }

  toggleSubtask(id: string): void {
    this.subtasks.update((subtasks) =>
      subtasks.map((s) => (s.id === id ? { ...s, completed: !s.completed } : s)),
    );
  }

  deleteSubtask(id: string): void {
    this.subtasks.update((subtasks) => subtasks.filter((s) => s.id !== id));
  }

  addComment(field: HTMLTextAreaElement): void {
    const text = field.value.trim();
    if (!text) return;
    this.comments.update((comments) => [
      ...comments,
      { id: crypto.randomUUID(), text, author: 'User', createdAt: new Date() },
    ]);
    field.value = '';
  }

  deleteComment(id: string): void {
    this.comments.update((comments) => comments.filter((c) => c.id !== id));
  }
}

/** Opens the form and hands over the result when it is saved. */
export function openTaskForm(
  dialog: MatDialog,
  data: TaskFormDialogData,
  save: (result: TaskFormResult) => void,
): void {
  dialog
    .open<TaskFormDialog, TaskFormDialogData, TaskFormResult>(TaskFormDialog, {
      width: '640px',
      maxWidth: '94vw',
      data,
    })
    .afterClosed()
    .subscribe((result) => {
      if (result) save(result);
    });
}
