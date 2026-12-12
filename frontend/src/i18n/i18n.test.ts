import { describe, expect, it } from 'vitest';
import { en } from './en';
import { ro } from './ro';

describe('i18n dictionaries', () => {
  it('have identical sorted keys in en and ro', () => {
    const enKeys = Object.keys(en).sort();
    const roKeys = Object.keys(ro).sort();
    expect(enKeys).toEqual(roKeys);
  });

  it('have non-empty string values for every key', () => {
    for (const [key, value] of Object.entries(en)) {
      expect(typeof value, `en["${key}"] must be a string`).toBe('string');
      expect(value.trim().length, `en["${key}"] must not be empty`).toBeGreaterThan(0);
    }
    for (const [key, value] of Object.entries(ro)) {
      expect(typeof value, `ro["${key}"] must be a string`).toBe('string');
      expect(value.trim().length, `ro["${key}"] must not be empty`).toBeGreaterThan(0);
    }
  });

  it('preserve interpolation placeholders between en and ro', () => {
    const placeholders = (text: string) =>
      [...text.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();

    for (const key of Object.keys(en) as Array<keyof typeof en>) {
      expect(placeholders(ro[key]), `placeholders mismatch for "${key}"`).toEqual(
        placeholders(en[key]),
      );
    }
  });
});
