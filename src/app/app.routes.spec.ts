import { Location } from '@angular/common';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { expect, it } from 'vitest';
import { routes } from './app.routes';

it('leads an unknown address to the dashboard', async () => {
  TestBed.configureTestingModule({ providers: [provideRouter(routes)] });
  const harness = await RouterTestingHarness.create('/nope');
  expect(TestBed.inject(Location).path()).toBe('/dashboard');
  expect(harness.routeNativeElement?.querySelector('h1')?.textContent).toBe('Dashboard');
});
