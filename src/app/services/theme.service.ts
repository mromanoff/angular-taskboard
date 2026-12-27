import { effect, Injectable, signal } from '@angular/core';
import { readStorage, writeStorage } from '../shared/storage';

export type Theme = 'light' | 'dark';

@Injectable({
  providedIn: 'root',
})
export class ThemeService {
  private readonly THEME_STORAGE_KEY = 'app-theme';
  private readonly themeSignal = signal<Theme>(this.getInitialTheme());

  readonly theme = this.themeSignal.asReadonly();

  constructor() {
    effect(() => this.applyTheme(this.themeSignal()));
  }

  toggleTheme(): void {
    this.themeSignal.update((theme) => (theme === 'light' ? 'dark' : 'light'));
    // Saved only when picked by hand, so until then the app follows the system's theme
    writeStorage(this.THEME_STORAGE_KEY, this.themeSignal());
  }

  private getInitialTheme(): Theme {
    // Try to get theme from localStorage
    const savedTheme = readStorage(this.THEME_STORAGE_KEY);
    if (savedTheme === 'light' || savedTheme === 'dark') {
      return savedTheme;
    }

    // Fall back to system preference
    if (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) {
      return 'dark';
    }

    return 'light';
  }

  private applyTheme(theme: Theme): void {
    // Every color is written with light-dark(), which follows this. See also index.html.
    document.documentElement.style.colorScheme = theme;
  }
}
