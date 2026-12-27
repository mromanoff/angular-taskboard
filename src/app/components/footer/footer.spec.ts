import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { Footer } from './footer';

describe('Footer', () => {
  it('shows the current year and names every link', () => {
    const fixture = TestBed.createComponent(Footer);
    fixture.detectChanges();
    const el: HTMLElement = fixture.nativeElement;

    expect(el.querySelector('.owner')?.textContent).toContain(`© ${new Date().getFullYear()}`);
    const names = [...el.querySelectorAll('a')].map((a) => a.ariaLabel ?? a.textContent?.trim());
    expect(names).toEqual([
      'View source',
      'Michael Romanoff on GitHub',
      'Michael Romanoff on LinkedIn',
    ]);
  });
});
