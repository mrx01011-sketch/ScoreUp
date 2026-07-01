import React from 'react';
import { motion } from 'motion/react';
import { Flame, Trophy, CheckCircle, Award, Star, Sparkles, TrendingUp } from 'lucide-react';

interface StatsSummaryProps {
  streakCount: number;
  totalAttempts: number;
  uniqueQuizzesCount: number;
  highestScore: {
    score: number;
    total: number;
    percentage: number;
    quizTitle: string;
  } | null;
  perfectScoresCount: number;
  averageAccuracy: number;
}

export default function StatsSummary({
  streakCount,
  totalAttempts,
  uniqueQuizzesCount,
  highestScore,
  perfectScoresCount,
  averageAccuracy
}: StatsSummaryProps) {
  // Stagger animation container
  const containerVariants = {
    hidden: { opacity: 0, y: 15 },
    visible: {
      opacity: 1,
      y: 0,
      transition: {
        type: 'spring',
        stiffness: 100,
        damping: 15,
        staggerChildren: 0.1
      }
    }
  };

  const itemVariants = {
    hidden: { opacity: 0, y: 10 },
    visible: {
      opacity: 1,
      y: 0,
      transition: { type: 'spring', stiffness: 120, damping: 14 }
    }
  };

  return (
    <motion.div
      variants={containerVariants}
      initial="hidden"
      animate="visible"
      className="space-y-4"
    >
      {/* Title & Decorative Header */}
      <div className="flex items-center justify-between">
        <div className="space-y-0.5">
          <h2 className="text-xs font-black uppercase text-slate-400 dark:text-slate-500 tracking-wider flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 text-blue-500 dark:text-blue-400 animate-pulse" />
            Ringkasan Prestasi Belajar / Learning Summary
          </h2>
          <p className="text-[11px] font-medium text-slate-400 dark:text-slate-500">
            Analisis instan perkembangan belajar Anda berdasarkan aktivitas kuis terbaru
          </p>
        </div>
      </div>

      {/* Prominent Three-Card Row */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        
        {/* 1. CURRENT DAILY STREAK CARD */}
        <motion.div
          variants={itemVariants}
          whileHover={{ y: -3, scale: 1.01 }}
          className={`relative rounded-3xl border p-6 flex flex-col justify-between shadow-sm overflow-hidden transition-all duration-300 ${
            streakCount > 0
              ? 'bg-gradient-to-br from-orange-50/70 via-white to-red-50/20 dark:from-orange-950/20 dark:via-slate-900 dark:to-red-950/10 border-orange-100 dark:border-orange-900/40 shadow-orange-500/5'
              : 'bg-white dark:bg-slate-900 border-slate-100 dark:border-slate-800/80 shadow-slate-500/5'
          }`}
        >
          {/* Subtle background glow for active streak */}
          {streakCount > 0 && (
            <div className="absolute -right-6 -bottom-6 w-24 h-24 bg-orange-500/10 dark:bg-orange-500/5 rounded-full blur-2xl pointer-events-none" />
          )}

          <div className="space-y-4">
            {/* Top header */}
            <div className="flex items-center justify-between">
              <span className={`text-[10px] font-black uppercase tracking-wider px-2.5 py-1 rounded-full ${
                streakCount > 0
                  ? 'bg-orange-500/10 text-orange-600 dark:text-orange-400'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-400 dark:text-slate-500'
              }`}>
                {streakCount > 0 ? '🔥 Aktif / Active' : '⚡ Belum Aktif'}
              </span>
              <div className={`w-10 h-10 rounded-2xl flex items-center justify-center border transition-all duration-300 ${
                streakCount > 0
                  ? 'bg-orange-50 dark:bg-orange-950/30 text-orange-600 dark:text-orange-400 border-orange-100 dark:border-orange-900/40'
                  : 'bg-slate-50 dark:bg-slate-800/60 text-slate-400 border-slate-100 dark:border-slate-800'
              }`}>
                <Flame className={`w-5.5 h-5.5 ${streakCount > 0 ? 'fill-orange-500 animate-bounce' : ''}`} />
              </div>
            </div>

            {/* Middle Large Stats */}
            <div className="space-y-1">
              <div className="text-3xl sm:text-4xl font-black text-slate-800 dark:text-slate-100 tracking-tight flex items-baseline gap-1.5">
                {streakCount}
                <span className="text-sm font-bold text-slate-400 dark:text-slate-500">
                  {streakCount === 1 ? 'Hari' : 'Hari'}
                </span>
              </div>
              <h3 className="text-sm font-extrabold text-slate-700 dark:text-slate-300 tracking-tight">
                Streak Belajar Harian
              </h3>
            </div>
          </div>

          {/* Footer Text */}
          <p className="text-xs text-slate-400 dark:text-slate-500 mt-4 leading-relaxed">
            {streakCount > 0
              ? 'Luar biasa! Terus selesaikan setidaknya satu kuis setiap hari agar streak belajar Anda tetap membara.'
              : 'Selesaikan salah satu kuis hari ini untuk mengaktifkan streak harian dan mengunci kebiasaan belajar Anda!'}
          </p>
        </motion.div>

        {/* 2. TOTAL QUIZZES COMPLETED CARD */}
        <motion.div
          variants={itemVariants}
          whileHover={{ y: -3, scale: 1.01 }}
          className="relative rounded-3xl border p-6 flex flex-col justify-between bg-gradient-to-br from-blue-50/70 via-white to-indigo-50/20 dark:from-blue-950/20 dark:via-slate-900 dark:to-indigo-950/10 border-blue-100 dark:border-blue-900/40 shadow-sm shadow-blue-500/5 overflow-hidden"
        >
          {/* Background glow */}
          <div className="absolute -right-6 -bottom-6 w-24 h-24 bg-blue-500/10 dark:bg-blue-500/5 rounded-full blur-2xl pointer-events-none" />

          <div className="space-y-4">
            {/* Top header */}
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-black uppercase tracking-wider px-2.5 py-1 rounded-full bg-blue-500/10 text-blue-600 dark:text-blue-400">
                📚 Progres Belajar
              </span>
              <div className="w-10 h-10 rounded-2xl bg-blue-50 dark:bg-blue-950/30 text-blue-600 dark:text-blue-400 border border-blue-100 dark:border-blue-900/40 flex items-center justify-center">
                <CheckCircle className="w-5.5 h-5.5" />
              </div>
            </div>

            {/* Middle Large Stats */}
            <div className="space-y-1">
              <div className="text-3xl sm:text-4xl font-black text-slate-800 dark:text-slate-100 tracking-tight flex items-baseline gap-1.5">
                {uniqueQuizzesCount}
                <span className="text-sm font-bold text-slate-400 dark:text-slate-500">
                  Materi
                </span>
              </div>
              <h3 className="text-sm font-extrabold text-slate-700 dark:text-slate-300 tracking-tight">
                Materi Kuis Diselesaikan
              </h3>
            </div>
          </div>

          {/* Footer Text / Meta */}
          <div className="mt-4 space-y-2">
            <p className="text-xs text-slate-400 dark:text-slate-500 leading-relaxed">
              Anda telah berhasil menuntaskan <strong className="font-bold text-blue-600 dark:text-blue-400">{uniqueQuizzesCount} topik unik</strong> dari perpustakaan kuis AI dengan total <strong className="font-semibold text-slate-600 dark:text-slate-300">{totalAttempts} kali percobaan</strong>.
            </p>
            {/* Small stats summary inside */}
            <div className="flex items-center gap-2.5 pt-1 border-t border-slate-100 dark:border-slate-800/80">
              <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                Akurasi rata-rata: <span className="text-emerald-600 dark:text-emerald-400">{averageAccuracy}%</span>
              </div>
            </div>
          </div>
        </motion.div>

        {/* 3. HIGHEST SCORE ACHIEVED CARD */}
        <motion.div
          variants={itemVariants}
          whileHover={{ y: -3, scale: 1.01 }}
          className={`relative rounded-3xl border p-6 flex flex-col justify-between shadow-sm overflow-hidden transition-all duration-300 ${
            highestScore && highestScore.percentage === 100
              ? 'bg-gradient-to-br from-amber-50/70 via-white to-yellow-50/20 dark:from-amber-950/20 dark:via-slate-900 dark:to-yellow-950/10 border-amber-100 dark:border-amber-900/40 shadow-amber-500/5'
              : 'bg-gradient-to-br from-emerald-50/70 via-white to-teal-50/20 dark:from-emerald-950/20 dark:via-slate-900 dark:to-teal-950/10 border-emerald-100 dark:border-emerald-900/40 shadow-emerald-500/5'
          }`}
        >
          {/* Background glow */}
          <div className="absolute -right-6 -bottom-6 w-24 h-24 bg-amber-500/10 dark:bg-amber-500/5 rounded-full blur-2xl pointer-events-none" />

          <div className="space-y-4">
            {/* Top header */}
            <div className="flex items-center justify-between">
              <span className={`text-[10px] font-black uppercase tracking-wider px-2.5 py-1 rounded-full ${
                highestScore && highestScore.percentage === 100
                  ? 'bg-amber-500/10 text-amber-600 dark:text-amber-400'
                  : 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
              }`}>
                🏆 Rekor Terbaik / Best Score
              </span>
              <div className={`w-10 h-10 rounded-2xl border flex items-center justify-center ${
                highestScore && highestScore.percentage === 100
                  ? 'bg-amber-50 dark:bg-amber-950/30 text-amber-500 border-amber-100 dark:border-amber-900/40'
                  : 'bg-emerald-50 dark:bg-emerald-950/30 text-emerald-500 border-emerald-100 dark:border-emerald-900/40'
              }`}>
                {highestScore && highestScore.percentage === 100 ? (
                  <Star className="w-5.5 h-5.5 fill-amber-500 animate-pulse text-amber-500" />
                ) : (
                  <Trophy className="w-5.5 h-5.5" />
                )}
              </div>
            </div>

            {/* Middle Large Stats */}
            <div className="space-y-1">
              <div className="text-3xl sm:text-4xl font-black text-slate-800 dark:text-slate-100 tracking-tight flex items-baseline gap-1.5">
                {highestScore ? `${highestScore.percentage}%` : '-'}
                {highestScore && (
                  <span className="text-xs font-bold text-slate-400 dark:text-slate-500 bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded-md">
                    {highestScore.score}/{highestScore.total} Soal
                  </span>
                )}
              </div>
              <h3 className="text-sm font-extrabold text-slate-700 dark:text-slate-300 tracking-tight">
                Skor Tertinggi yang Diraih
              </h3>
            </div>
          </div>

          {/* Footer Text / Best Quiz Info */}
          <div className="mt-4 space-y-1.5">
            {highestScore ? (
              <>
                <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                  Diraih pada Kuis:
                </p>
                <p className="text-xs font-bold text-slate-700 dark:text-slate-200 line-clamp-1 italic">
                  "{highestScore.quizTitle}"
                </p>
                {perfectScoresCount > 0 && (
                  <div className="pt-1.5 flex items-center gap-1.5 text-[10px] font-black text-amber-600 dark:text-amber-400">
                    <Award className="w-3.5 h-3.5" />
                    <span>Mencetak skor 100% sebanyak {perfectScoresCount} kali!</span>
                  </div>
                )}
              </>
            ) : (
              <p className="text-xs text-slate-400 dark:text-slate-500 leading-relaxed">
                Belum ada rekor yang tercatat. Selesaikan kuis pertamamu dan jadilah pemuncak papan peringkat!
              </p>
            )}
          </div>
        </motion.div>

      </div>
    </motion.div>
  );
}
