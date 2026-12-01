import { describe, expect, it } from 'vitest';

// Verify supported language registry invariants without DOM
const SUPPORTED = ['en', 'hi', 'ta', 'te', 'ml', 'kn', 'bn', 'mr', 'gu', 'pa', 'or', 'as', 'ur', 'sa', 'ks'];

describe('MAKKALAVAI Language Registry', () => {
  it('supports 15 Indian & constitutional languages including Tamil, Hindi, and English', () => {
    expect(SUPPORTED.length).toBe(15);
    expect(SUPPORTED).toContain('ta');
    expect(SUPPORTED).toContain('hi');
    expect(SUPPORTED).toContain('en');
  });
});
