import {
  afterNextRender,
  Component,
  ElementRef,
  inject,
  Injector,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { form, FormField, FormRoot } from '@angular/forms/signals';
import { MatIconModule } from '@angular/material/icon';

/** The "Add card" button under a column. It turns into a one-field form when pressed. */
@Component({
  selector: 'app-quick-add',
  imports: [FormField, FormRoot, MatIconModule],
  templateUrl: './quick-add.html',
  styleUrl: './quick-add.scss',
})
export class QuickAdd {
  readonly column = input.required<string>();
  readonly add = output<string>();

  private readonly injector = inject(Injector);
  private readonly titleInput = viewChild<ElementRef<HTMLInputElement>>('titleInput');
  private readonly openButton = viewChild<ElementRef<HTMLButtonElement>>('openButton');

  protected readonly open = signal(false);
  private readonly model = signal({ title: '' });
  protected readonly quickForm = form(this.model, {
    submission: {
      action: async () => {
        const title = this.model().title.trim();
        if (title) this.add.emit(title);
        this.hide();
      },
    },
  });

  protected show(): void {
    this.model.set({ title: '' });
    this.open.set(true);
    this.focusNext(() => this.titleInput());
  }

  protected hide(): void {
    this.open.set(false);
    this.focusNext(() => this.openButton());
  }

  /** The button and the form replace each other, so the focus has to be moved by hand. */
  private focusNext(target: () => ElementRef<HTMLElement> | undefined): void {
    afterNextRender(() => target()?.nativeElement.focus(), { injector: this.injector });
  }
}
