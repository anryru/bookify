export interface GoalProgress {
  currentSeconds: number;
  goalSeconds: number;
  percent: number;
  remainingSeconds: number;
  isComplete: boolean;
}

export function calculateGoalProgress(
  currentSeconds: number,
  goalSeconds: number
): GoalProgress {
  if (!Number.isFinite(goalSeconds) || goalSeconds <= 0) {
    return {
      currentSeconds: Number.isFinite(currentSeconds) ? Math.max(0, currentSeconds) : 0,
      goalSeconds: 0,
      percent: 0,
      remainingSeconds: 0,
      isComplete: false,
    };
  }

  const current = Number.isFinite(currentSeconds) ? Math.max(0, currentSeconds) : 0;
  const percent = Math.min(1, current / goalSeconds);

  return {
    currentSeconds: current,
    goalSeconds,
    percent,
    remainingSeconds: Math.max(0, goalSeconds - current),
    isComplete: current >= goalSeconds,
  };
}
