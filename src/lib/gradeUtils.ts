export interface GradeResult {
  grade: string;
  color: string;
  label: string;
  performanceRating: number;
  points: number;
  bonus: number;
}

/**
 * Calculates a quiz letter grade and dynamic performance score/points based on correctness and speed.
 * 
 * @param correct Number of correct answers
 * @param total Total questions in the quiz
 * @param timeTaken Total seconds taken to complete the quiz
 * @param mode Quiz mode (e.g., 'latihan', 'ujian', 'marathon', 'survival')
 */
export function calculateQuizGrade(
  correct: number,
  total: number,
  timeTaken: number = 0,
  mode: string | null = 'latihan'
): GradeResult {
  if (total <= 0) {
    return {
      grade: 'E',
      color: 'text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/20 border-rose-200 dark:border-rose-900/30',
      label: 'Belum Dicoba 💤',
      performanceRating: 0,
      points: 0,
      bonus: 0
    };
  }

  const correctnessPct = (correct / total) * 100;

  // Determine average time allowed per question based on mode
  const allowedPerQuestion = mode === 'ujian' ? 20 : mode === 'survival' ? 25 : 35;
  const totalAllowedTime = total * allowedPerQuestion;

  // Calculate speed percentage: higher means they saved more time (meaning they answered faster)
  // Par time taken is assumed. If timeTaken is 0, we treat it as average speed (50% speed factor)
  let speedPct = 0;
  if (timeTaken > 0) {
    const timeSaved = Math.max(0, totalAllowedTime - timeTaken);
    speedPct = totalAllowedTime > 0 ? (timeSaved / totalAllowedTime) * 100 : 50;
  } else {
    speedPct = 30; // conservative default if time is not recorded
  }

  // Calculate composite rating out of 100
  // Base is correctness percentage. A speed bonus of up to +15% is applied (scaled by accuracy)
  let performanceRating = correctnessPct;
  let bonus = 0;
  if (correctnessPct > 0) {
    // Max speed bonus is 15 points
    const maxBonusPoints = 15;
    const speedFactor = speedPct / 100; // between 0 and 1
    const rawBonus = maxBonusPoints * speedFactor * (correctnessPct / 100);
    bonus = Math.round(rawBonus);
    performanceRating = Math.min(100, correctnessPct + rawBonus);
  }

  // Calculate high-score game points for fun/engagement (100 base pts per correct answer + speed bonus points)
  const basePoints = correct * 100;
  const speedBonusPoints = timeTaken > 0 ? Math.max(0, Math.round((totalAllowedTime - timeTaken) * 8)) : 0;
  const totalPoints = basePoints + speedBonusPoints;

  let grade = 'E';
  let color = 'text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/20 border-rose-200 dark:border-rose-900/30';
  let label = 'Perlu Belajar Lagi 📚';

  // Strictly define the grade scale hierarchy (SSS, SS, S, A+, A, A-, B+, B, B-, C+, C, C-, D, E)
  if (correctnessPct === 100) {
    if (speedPct >= 80) {
      grade = 'SSS';
      color = 'text-purple-600 dark:text-purple-400 bg-purple-50 dark:bg-purple-950/30 border-purple-200 dark:border-purple-900/30 font-black';
      label = 'Dewa Kuis! ⚡🏆';
    } else if (speedPct >= 60) {
      grade = 'SS';
      color = 'text-fuchsia-600 dark:text-fuchsia-400 bg-fuchsia-50 dark:bg-fuchsia-950/30 border-fuchsia-200 dark:border-fuchsia-900/30 font-black';
      label = 'Luar Biasa Cepat! 🌟🚀';
    } else if (speedPct >= 40) {
      grade = 'S';
      color = 'text-pink-600 dark:text-pink-400 bg-pink-50 dark:bg-pink-950/30 border-pink-200 dark:border-pink-900/30 font-extrabold';
      label = 'Sempurna & Cepat! 💎';
    } else {
      grade = 'A+';
      color = 'text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/20 border-emerald-200 dark:border-emerald-900/30 font-extrabold';
      label = 'Sempurna! 💯';
    }
  } else if (performanceRating >= 95) {
    grade = 'A+';
    color = 'text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/20 border-emerald-200 dark:border-emerald-900/30 font-extrabold';
    label = 'Hampir Sempurna! ⭐';
  } else if (performanceRating >= 90) {
    grade = 'A';
    color = 'text-emerald-500 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/20 border-emerald-100 dark:border-emerald-900/20';
    label = 'Sangat Bagus! 👍';
  } else if (performanceRating >= 85) {
    grade = 'A-';
    color = 'text-teal-600 dark:text-teal-400 bg-teal-50 dark:bg-teal-950/20 border-teal-100 dark:border-teal-900/20';
    label = 'Hebat! 😉';
  } else if (performanceRating >= 80) {
    grade = 'B+';
    color = 'text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-950/20 border-blue-200 dark:border-blue-900/30';
    label = 'Bagus Sekali! 🎉';
  } else if (performanceRating >= 75) {
    grade = 'B';
    color = 'text-blue-500 dark:text-blue-400 bg-blue-50 dark:bg-blue-950/20 border-blue-150';
    label = 'Bagus! 🙂';
  } else if (performanceRating >= 70) {
    grade = 'B-';
    color = 'text-cyan-600 dark:text-cyan-400 bg-cyan-50 dark:bg-cyan-950/20 border-cyan-150';
    label = 'Cukup Bagus! 👌';
  } else if (performanceRating >= 65) {
    grade = 'C+';
    color = 'text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/20 border-amber-200 dark:border-amber-900/30';
    label = 'Cukup! 🙌';
  } else if (performanceRating >= 60) {
    grade = 'C';
    color = 'text-amber-500 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/20 border-amber-150';
    label = 'Lumayan! 🤝';
  } else if (performanceRating >= 50) {
    grade = 'C-';
    color = 'text-orange-500 dark:text-orange-400 bg-orange-50 dark:bg-orange-950/20 border-orange-100';
    label = 'Bisa Ditingkatkan! 💪';
  } else if (performanceRating >= 35) {
    grade = 'D';
    color = 'text-orange-600 dark:text-orange-400 bg-orange-50 dark:bg-orange-950/20 border-orange-200';
    label = 'Kurang Memuaskan ⚠️';
  } else {
    grade = 'E';
    color = 'text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/20 border-rose-200 dark:border-rose-900/30';
    label = 'Perlu Mengulang ⛔';
  }

  return {
    grade,
    color,
    label,
    performanceRating: Math.round(performanceRating),
    points: totalPoints,
    bonus: speedBonusPoints
  };
}
