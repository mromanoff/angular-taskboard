import { DatePipe } from '@angular/common';
import { COMMA, ENTER } from '@angular/cdk/keycodes';
import {
  afterNextRender,
  Component,
  computed,
  ElementRef,
  inject,
  Injector,
  signal,
  viewChild,
} from '@angular/core';
import { form, FormField, FormRoot, minLength, required, validate } from '@angular/forms/signals';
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
import { findPerson, PEOPLE } from '../../data/people';
import { Comment, Subtask, Task, TaskPriority, TaskStatus } from '../../models/task.model';
import { Avatar } from '../avatar/avatar';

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
  assigneeId: string | null;
}

export interface TaskFormResult extends TaskFormModel {
  tags: string[];
  subtasks: Subtask[];
  comments: Comment[];
}

@Component({
  selector: 'app-task-form-dialog',
  imports: [
    Avatar,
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
  private readonly injector = inject(Injector);

  protected readonly heading = this.task ? 'Edit task' : 'Add task';
  protected readonly submitLabel = this.task ? 'Save changes' : 'Add task';
  protected readonly separatorKeys = [ENTER, COMMA] as const;

  // The signal is the source of truth: the form reads from it and writes back to it
  private readonly model = signal<TaskFormModel>({
    title: this.task?.title ?? '',
    description: this.task?.description ?? '',
    priority: this.task?.priority ?? 'medium',
    status: this.task?.status ?? 'todo',
    dueDate: this.task?.dueDate ?? null,
    assigneeId: this.task?.assigneeId ?? null,
  });

  protected readonly taskForm = form(
    this.model,
    (path) => {
      // Any title will do, as in "Add card", but not one of only spaces
      required(path.title, { message: 'Enter a title' });
      validate(path.title, ({ value }) =>
        value() && !value().trim() ? { kind: 'blank', message: 'Enter a title' } : undefined,
      );
      minLength(path.description, 10, { message: 'Use at least 10 characters' });
    },
    {
      submission: {
        action: async () => {
          this.addPending();
          this.closing = true;
          this.dialogRef.close({
            ...this.model(),
            title: this.model().title.trim(),
            tags: this.tags(),
            subtasks: this.subtasks(),
            comments: this.comments(),
          });
        },
        // The first error can be scrolled out of view
        onInvalid: (field) => field().errorSummary()[0]?.fieldTree().focusBoundControl(),
      },
    },
  );

  protected readonly people = PEOPLE;
  protected readonly assignee = computed(() => findPerson(this.model().assigneeId));

  private readonly tagField = viewChild.required<ElementRef<HTMLInputElement>>('tagField');
  private readonly subtaskField = viewChild.required<ElementRef<HTMLInputElement>>('subtaskField');
  private readonly commentField =
    viewChild.required<ElementRef<HTMLTextAreaElement>>('commentField');
  private readonly keepButton = viewChild('keepButton', { read: ElementRef });

  private readonly initialTags = this.task?.tags ?? [];
  private readonly initialSubtasks = this.task?.subtasks ?? [];
  private readonly initialComments = this.task?.comments ?? [];

  readonly tags = signal<string[]>(this.initialTags);
  readonly subtasks = signal<Subtask[]>(this.initialSubtasks);
  readonly comments = signal<Comment[]>(this.initialComments);
  readonly subtasksDone = computed(() => this.subtasks().filter((s) => s.completed).length);

  /** Shows the question that replaces the buttons when unsaved changes are about to be lost. */
  protected readonly confirmingDiscard = signal(false);
  private closing = false;

  /** Whether the dialog may close. With unsaved changes it stays open and asks first. */
  canClose(): boolean {
    if (this.closing || !this.hasChanges()) return true;
    this.confirmingDiscard.set(true);
    afterNextRender(() => this.keepButton()?.nativeElement.focus(), { injector: this.injector });
    return false;
  }

  protected discard(): void {
    this.closing = true;
    this.dialogRef.close();
  }

  protected keepEditing(): void {
    this.confirmingDiscard.set(false);
    this.taskForm.title().focusBoundControl();
  }

  private hasChanges(): boolean {
    return (
      this.taskForm().dirty() ||
      this.tags() !== this.initialTags ||
      this.subtasks() !== this.initialSubtasks ||
      this.comments() !== this.initialComments ||
      [this.tagField(), this.subtaskField(), this.commentField()].some(
        (field) => field.nativeElement.value.trim() !== '',
      )
    );
  }

  /** Text still in a "New…" field was meant to be part of the task. */
  private addPending(): void {
    this.addTagText(this.tagField().nativeElement.value);
    this.addSubtask(this.subtaskField().nativeElement);
    this.addComment(this.commentField().nativeElement);
  }

  addTag(event: MatChipInputEvent): void {
    this.addTagText(event.value);
    event.chipInput.clear();
  }

  private addTagText(text: string): void {
    const tag = text.trim();
    if (tag) this.tags.update((tags) => (tags.includes(tag) ? tags : [...tags, tag]));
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
      // Runs for Escape, a click outside and Cancel alike
      closePredicate: (_result, _config, form) =>
        !(form instanceof TaskFormDialog) || form.canClose(),
    })
    .afterClosed()
    .subscribe((result) => {
      if (result) save(result);
    });
}
