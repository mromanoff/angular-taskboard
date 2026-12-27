import { TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it } from 'vitest';
import { ThemeService } from './theme.service';

describe('ThemeService', () => {
  const load = () => {
    TestBed.resetTestingModule();
    const service = TestBed.inject(ThemeService);
    TestBed.tick();
    return service;
  };

  beforeEach(() => localStorage.clear());

  it('remembers a theme picked by hand', () => {
    const service = load();
    expect(service.theme()).toBe('light');

    service.toggleTheme();
    TestBed.tick();
    expect(document.documentElement.style.colorScheme).toBe('dark');
    expect(load().theme()).toBe('dark');
  });

  it('saves nothing until then, so the app keeps following the system', () => {
    load();
    expect(localStorage.getItem('app-theme')).toBeNull();
  });
});
