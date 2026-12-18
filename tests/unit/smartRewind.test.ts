import { describe, expect, it } from 'vitest';
import {
  applySmartRewind,
  SMART_REWIND_AFTER_MS,
  SMART_REWIND_SECONDS,
} from '../../src/renderer/utils/smartRewind';

describe('Smart Rewind', () => {
  const now = Date.UTC(2026, 11, 19, 12, 0, 0);

  it('rewinds 30 seconds after a 24-hour break', () => {
    expect(applySmartRewind(90, now - SMART_REWIND_AFTER_MS, true, now)).toBe(
      90 - SMART_REWIND_SECONDS
    );
  });

  it('does not rewind when disabled, without a timestamp, or within 24 hours', () => {
    expect(applySmartRewind(90, now - SMART_REWIND_AFTER_MS, false, now)).toBe(90);
    expect(applySmartRewind(90, 0, true, now)).toBe(90);
    expect(applySmartRewind(90, now - SMART_REWIND_AFTER_MS + 1, true, now)).toBe(90);
  });

  it('never rewinds below the start of the book', () => {
    expect(applySmartRewind(10, now - SMART_REWIND_AFTER_MS, true, now)).toBe(0);
    expect(applySmartRewind(0, 0, true, now)).toBe(0);
  });
});
