import { ComponentFixture, TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it } from 'vitest';
import { ChartPeriod, StatsChart } from './stats-chart';

describe('StatsChart', () => {
  let fixture: ComponentFixture<StatsChart>;
  let el: HTMLElement;

  const period = (id: string, values: number[], change = 0): ChartPeriod => ({
    id,
    label: id,
    value: values.reduce((sum, value) => sum + value, 0),
    caption: 'done',
    change,
    changeLabel: 'vs before',
    points: values.map((_, i) => ({ label: `${i}`, name: `${id} point ${i}` })),
    series: [{ label: 'Done', color: 'red', values }],
  });

  const all = (selector: string) => [...el.querySelectorAll<HTMLElement>(selector)];
  const texts = (selector: string) => all(selector).map((item) => item.textContent?.trim());
  const press = async (target: HTMLElement, key: string) => {
    target.dispatchEvent(new KeyboardEvent('keydown', { key, cancelable: true }));
    await fixture.whenStable();
  };

  beforeEach(async () => {
    fixture = TestBed.createComponent(StatsChart);
    fixture.componentRef.setInput('heading', 'Activity');
    fixture.componentRef.setInput('periods', [
      period('week', [0, 3, 1], 2),
      period('month', [10, 4], -1),
    ]);
    el = fixture.nativeElement;
    document.body.append(el);
    await fixture.whenStable();
  });

  it('switches period by click and by arrow key, wrapping around', async () => {
    const [week, month] = all('[role=tab]');
    expect(texts('.headline strong')).toEqual(['4']);

    month.dispatchEvent(new MouseEvent('click', { detail: 1 }));
    await fixture.whenStable();
    expect(texts('.headline strong')).toEqual(['14']);
    expect(month.getAttribute('aria-selected')).toBe('true');
    expect(el.classList).not.toContain('instant');

    await press(month, 'ArrowRight');
    expect(document.activeElement).toBe(week);
    // Keyboard changes skip the animation
    expect(el.classList).toContain('instant');
    expect(texts('.headline strong')).toEqual(['4']);
  });

  it('says how the period compares with the one before', async () => {
    expect(texts('.change.up')[0]).toContain('+2');
    all('[role=tab]')[1].click();
    await fixture.whenStable();
    expect(texts('.change.down')[0]).toContain('-1');
  });

  it('uses whole-number gridlines that reach the highest value', async () => {
    expect(texts('.ticks span')).toEqual(['0', '1', '2', '3']);
    all('[role=tab]')[1].click();
    await fixture.whenStable();
    expect(texts('.ticks span')).toEqual(['0', '3', '6', '9', '12']);
  });

  it('still draws a scale when every value is zero', async () => {
    fixture.componentRef.setInput('periods', [period('week', [0, 0])]);
    await fixture.whenStable();
    expect(texts('.ticks span')).toEqual(['0', '1']);
    expect(texts('.change')[0]).toContain('No change');
  });

  it('draws an area, a line or bars', async () => {
    const [, line, bars] = all('.types button');
    expect(all('path.area')).toHaveLength(1);

    line.click();
    await fixture.whenStable();
    expect(all('path.area')).toHaveLength(0);
    expect(all('path.line')).toHaveLength(1);

    bars.click();
    await fixture.whenStable();
    expect(all('path.line')).toHaveLength(0);
    expect(all('.bars span').map((bar) => bar.style.height)[1]).toBe('100%');
  });

  it('reads points with the arrow keys and closes with Escape', async () => {
    const [plot] = all('.plot');
    plot.focus();
    await fixture.whenStable();
    expect(texts('.tooltip strong')).toEqual(['week point 2']);

    await press(plot, 'ArrowLeft');
    expect(texts('.tooltip strong')).toEqual(['week point 1']);
    expect(texts('[aria-live]')[0]).toMatch(/week point 1:\s+3 Done/);

    await press(plot, 'Home');
    await press(plot, 'ArrowLeft');
    expect(texts('.tooltip strong')).toEqual(['week point 0']);

    await press(plot, 'Escape');
    expect(all('.tooltip')).toHaveLength(0);
  });
});
