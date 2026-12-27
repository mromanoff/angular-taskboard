import { Component, inject, Injector } from '@angular/core';
import { RouterOutlet, RouterLink, RouterLinkActive } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { TaskService } from '../../services/task.service';
import { ThemeService } from '../../services/theme.service';
import { Footer } from '../footer/footer';
import { Logo } from '../logo/logo';

@Component({
  selector: 'app-layout',
  imports: [
    RouterOutlet,
    RouterLink,
    RouterLinkActive,
    MatButtonModule,
    MatIconModule,
    Footer,
    Logo,
  ],
  templateUrl: './layout.html',
  styleUrl: './layout.scss',
})
export class Layout {
  private readonly themeService = inject(ThemeService);
  private readonly taskService = inject(TaskService);
  private readonly injector = inject(Injector);

  protected readonly theme = this.themeService.theme;

  toggleTheme(): void {
    this.themeService.toggleTheme();
  }

  /** The dialog and its form load on the first click, so the bar stays light. */
  async addTask(): Promise<void> {
    const [{ MatDialog }, { openTaskForm }] = await Promise.all([
      import('@angular/material/dialog'),
      import('../task-form-dialog/task-form-dialog'),
    ]);
    openTaskForm(this.injector.get(MatDialog), { mode: 'create' }, (result) =>
      this.taskService.addTask(result),
    );
  }
}
