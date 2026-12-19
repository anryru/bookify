import { describe, expect, it } from 'vitest';
import { calculateGoalProgress } from '../../src/renderer/components/Stats/goalUtils';

describe('goal progress', () => {
  it('reports progress and remaining time toward a goal', () => {
    expect(calculateGoalProgress(900, 1800)).toMatchObject({
      percent: 0.5,
      remainingSeconds: 900,
      isComplete: false,
    });
  });

  it('caps completed goals at 100 percent and zero remaining time', () => {
    expect(calculateGoalProgress(1800, 1800)).toMatchObject({
      percent: 1,
      remainingSeconds: 0,
      isComplete: true,
    });
    expect(calculateGoalProgress(2400, 1800)).toMatchObject({
      percent: 1,
      remainingSeconds: 0,
      isComplete: true,
    });
  });

  it('treats a zero or missing goal as disabled and handles negative input', () => {
    expect(calculateGoalProgress(100, 0)).toMatchObject({
      percent: 0,
      remainingSeconds: 0,
      isComplete: false,
    });
    expect(calculateGoalProgress(-100, 1800)).toMatchObject({
      currentSeconds: 0,
      percent: 0,
      remainingSeconds: 1800,
      isComplete: false,
    });
  });
});
