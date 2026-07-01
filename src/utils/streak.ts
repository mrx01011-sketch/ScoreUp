/**
 * Helper to calculate current daily streak and handle updates.
 */

export interface StreakData {
  count: number;
  lastCompletedDate: string | null; // format: 'YYYY-MM-DD'
}

// Helper to get local date string 'YYYY-MM-DD'
export function getLocalDateString(): string {
  const date = new Date();
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

// Calculate the number of calendar days between two date strings (YYYY-MM-DD)
export function getDaysDifference(dateStr1: string, dateStr2: string): number {
  const d1 = new Date(dateStr1 + 'T00:00:00');
  const d2 = new Date(dateStr2 + 'T00:00:00');
  const diffTime = Math.abs(d2.getTime() - d1.getTime());
  return Math.round(diffTime / (1000 * 60 * 60 * 24));
}

// Load current streak, updating/resetting if it has expired
export function getStreak(): number {
  const streakDataRaw = localStorage.getItem('kuisin_streak_data');
  if (!streakDataRaw) {
    return 0;
  }

  try {
    const streakData: StreakData = JSON.parse(streakDataRaw);
    if (!streakData.lastCompletedDate) {
      return 0;
    }

    const todayStr = getLocalDateString();
    const diff = getDaysDifference(streakData.lastCompletedDate, todayStr);

    if (diff === 0 || diff === 1) {
      // Streak is still active!
      // (diff 0 means completed today, diff 1 means completed yesterday, they still have today to keep it active)
      return streakData.count;
    } else {
      // Stale/expired streak (missed at least one full day)
      return 0;
    }
  } catch (e) {
    console.error('Error parsing streak data:', e);
    return 0;
  }
}

// Update streak when a quiz is completed
export function recordQuizCompletion(): number {
  const todayStr = getLocalDateString();
  const streakDataRaw = localStorage.getItem('kuisin_streak_data');
  
  let count = 1;
  let lastCompletedDate = todayStr;

  if (streakDataRaw) {
    try {
      const streakData: StreakData = JSON.parse(streakDataRaw);
      if (streakData.lastCompletedDate) {
        const diff = getDaysDifference(streakData.lastCompletedDate, todayStr);
        if (diff === 0) {
          // Already completed today. Keep count the same.
          count = streakData.count;
        } else if (diff === 1) {
          // Completed yesterday. Increment streak!
          count = streakData.count + 1;
        } else {
          // Missed a day. Reset streak to 1.
          count = 1;
        }
      }
    } catch (e) {
      console.error('Error parsing streak data for update:', e);
    }
  }

  const updatedData: StreakData = {
    count,
    lastCompletedDate: todayStr
  };

  localStorage.setItem('kuisin_streak_data', JSON.stringify(updatedData));
  return count;
}
