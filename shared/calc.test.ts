import { describe, expect, it } from 'vitest';
import { effectiveCpm, lift, liftFromStreams, payout } from './calc';

const cfg = { ratePer1k: 2, minViews: 1000, maxPayout: 150 };

describe('payout', () => {
  it('is 0 below minViews', () => expect(payout(999, cfg)).toBe(0));
  it('pays at exactly minViews', () => expect(payout(1000, cfg)).toBe(2));
  it('scales per 1k views', () => expect(payout(25000, cfg)).toBe(50));
  it('caps at maxPayout', () => expect(payout(10_000_000, cfg)).toBe(150));
});

describe('lift', () => {
  it('is null when baseline is 0', () => expect(lift([0, 0, 0], [10, 20])).toBeNull());
  it('is null with empty baseline or after', () => {
    expect(lift([], [1])).toBeNull();
    expect(lift([1], [])).toBeNull();
  });
  it('computes avg(after)/avg(base)-1', () => expect(lift([100, 100], [150, 150])).toBeCloseTo(0.5));
  it('can be negative', () => expect(lift([100], [50])).toBeCloseTo(-0.5));
});

describe('liftFromStreams', () => {
  it('splits at startsAt', () => {
    const pts = ['2026-01-01', '2026-01-02', '2026-01-03', '2026-01-04'].map((date, i) => ({
      releaseId: 'r', date, streams: [100, 100, 200, 200][i],
    }));
    expect(liftFromStreams(pts, '2026-01-03')).toBeCloseTo(1);
  });
});

describe('effectiveCpm', () => {
  it('is null at 0 views', () => expect(effectiveCpm(100, 0)).toBeNull());
  it('is 1000*spent/views', () => expect(effectiveCpm(50, 10000)).toBe(5));
});
