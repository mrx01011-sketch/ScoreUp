import { useState, useEffect } from 'react';
import { motion } from 'motion/react';
import { playClick } from '../lib/audio';
import { 
  Flame, 
  Trophy, 
  BookOpen, 
  PlusCircle, 
  TrendingUp, 
  Award, 
  Clock, 
  Star, 
  ChevronRight,
  Sparkles,
  HelpCircle,
  FileSpreadsheet,
  Users,
  Edit3,
  Dna
} from 'lucide-react';
import { LeaderboardItem } from '../types.ts';
import StatsSummary from './StatsSummary.tsx';

interface DashboardProps {
  nickname: string;
  streakCount: number;
  userRole?: 'user' | 'admin';
  onNavigate: (tab: 'choose_quiz' | 'new_quiz' | 'leaderboard' | 'history' | 'students' | 'knowledge_genome') => void;
  onSelectQuiz: (id: number) => void;
  onEditProfile?: () => void;
}

export default function Dashboard({ nickname, streakCount, userRole = 'user', onNavigate, onSelectQuiz, onEditProfile }: DashboardProps) {
  const [personalAttempts, setPersonalAttempts] = useState<LeaderboardItem[]>([]);
  const [allQuizzesCount, setAllQuizzesCount] = useState<number>(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [resettingId, setResettingId] = useState<number | null>(null);

  const fetchStats = async () => {
    setLoading(true);
    setError(null);
    try {
      // Fetch leaderboard
      const res = await fetch('/api/leaderboard');
      if (!res.ok) {
        throw new Error('Gagal mengambil data performa.');
      }
      const data: LeaderboardItem[] = await res.json();
      
      // If admin, we want to see ALL attempts. If user, only our own.
      if (userRole === 'admin') {
        setPersonalAttempts(data);
      } else {
        const userAttempts = data.filter(
          item => item.nickname.trim().toLowerCase() === nickname.trim().toLowerCase()
        );
        setPersonalAttempts(userAttempts);
      }

      // Also fetch quizzes to get total count
      const quizRes = await fetch('/api/quizzes');
      if (quizRes.ok) {
        const quizData = await quizRes.json();
        setAllQuizzesCount(quizData.length);
      }
    } catch (err: any) {
      console.error(err);
      setError('Gagal memuat statistik personal.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchStats();
  }, [nickname, userRole]);

  // Handle score resetting by Admin
  const handleResetScore = async (id: number) => {
    try {
      const res = await fetch(`/api/quizzes/${id}/reset-score`, {
        method: 'POST'
      });
      if (res.ok) {
        // Refresh statistics
        setResettingId(null);
        fetchStats();
      } else {
        alert('Gagal me-reset skor.');
      }
    } catch (err) {
      console.error(err);
      alert('Terjadi kesalahan koneksi.');
    }
  };

  // Calculations for stats
  const totalAttempts = personalAttempts.length;
  const perfectScores = personalAttempts.filter(item => item.score === item.total && item.total > 0).length;
  const averageAccuracy = personalAttempts.length > 0
    ? Math.round(personalAttempts.reduce((acc, item) => acc + (item.score / (item.total || 1)) * 100, 0) / personalAttempts.length)
    : 0;

  const uniqueQuizzesCount = new Set(personalAttempts.map(item => item.title)).size;

  const highestScore = personalAttempts.length > 0 ? personalAttempts.reduce<{
    score: number;
    total: number;
    percentage: number;
    quizTitle: string;
  } | null>((best, curr) => {
    const pct = curr.total > 0 ? Math.round((curr.score / curr.total) * 100) : 0;
    if (!best || pct > best.percentage) {
      return {
        score: curr.score,
        total: curr.total,
        percentage: pct,
        quizTitle: curr.title
      };
    }
    return best;
  }, null) : null;

  const formatDate = (dateStr: string) => {
    try {
      const date = new Date(dateStr);
      return date.toLocaleDateString('id-ID', {
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
      });
    } catch {
      return dateStr;
    }
  };

  return (
    <div className="max-w-5xl mx-auto px-4 py-6 space-y-8">
      
      {/* Header Greeting */}
      <div className={`rounded-3xl p-6 sm:p-8 text-white relative overflow-hidden shadow-lg ${
        userRole === 'admin'
          ? 'bg-gradient-to-r from-slate-800 to-slate-950 shadow-slate-950/20'
          : 'bg-gradient-to-r from-blue-600 to-indigo-600 shadow-blue-500/10'
      }`}>
        <div className="absolute right-0 bottom-0 top-0 w-1/3 opacity-10 pointer-events-none">
          <Sparkles className="w-full h-full text-white" />
        </div>
        <div className="relative z-10 space-y-2">
          <span className={`backdrop-blur-md px-3.5 py-1 rounded-full text-xs font-extrabold uppercase tracking-wider inline-flex items-center gap-1.5 ${
            userRole === 'admin' ? 'bg-amber-500/20 text-amber-300' : 'bg-white/20 text-white'
          }`}>
            {userRole === 'admin' ? '👑 MODE PENGELOLA / ADMIN MODE' : '👋 Selamat Datang / Welcome'}
          </span>
          <h1 className="text-2xl sm:text-3xl font-black tracking-tight">
            {userRole === 'admin' ? `Halo, Admin ${nickname}! 🛠️` : `Halo, ${nickname}! Ready untuk belajar hari ini?`}
          </h1>
          <p className="text-sm text-slate-200 dark:text-slate-300 font-medium max-w-xl">
            {userRole === 'admin' 
              ? 'Anda memiliki kendali penuh atas kuis dan papan skor. Anda bisa mengedit database kuis, menghapus materi, me-reset skor peserta kuis, serta memantau statistik global.'
              : 'Mari asah kemampuan Anda dengan menyelesaikan kuis harian, membuat materi baru menggunakan AI, dan bersaing dengan pembelajar lainnya!'}
          </p>
          {userRole === 'user' && onEditProfile && (
            <button
              onClick={() => {
                playClick();
                onEditProfile();
              }}
              className="mt-3 bg-white/10 hover:bg-white/20 backdrop-blur-md text-white px-4 py-2 rounded-xl text-xs font-bold transition flex items-center gap-2 cursor-pointer border border-white/10"
            >
              <Edit3 className="w-3.5 h-3.5" />
              Edit Profil
            </button>
          )}
        </div>
      </div>

      {/* Stats Bento Grid / Stats Summary */}
      {userRole === 'admin' ? (
        <div className="space-y-3">
          <h2 className="text-xs font-black uppercase text-slate-400 dark:text-slate-500 tracking-wider">
            Statistik Sistem Global / Global System Stats
          </h2>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            
            {/* Total Library Kuis */}
            <div className="bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 rounded-2xl p-4 flex items-center gap-3 shadow-sm">
              <div className="w-10 h-10 rounded-xl bg-amber-50 dark:bg-amber-950/30 text-amber-500 flex items-center justify-center shrink-0">
                <FileSpreadsheet className="w-5.5 h-5.5" />
              </div>
              <div>
                <div className="text-xl font-black text-slate-800 dark:text-slate-100">
                  {allQuizzesCount} Kuis
                </div>
                <div className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider">
                  Total Library Kuis
                </div>
              </div>
            </div>

            {/* Total Percobaan Dimainkan */}
            <div className="bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 rounded-2xl p-4 flex items-center gap-3 shadow-sm">
              <div className="w-10 h-10 rounded-xl bg-blue-50 dark:bg-blue-950/30 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
                <BookOpen className="w-5.5 h-5.5" />
              </div>
              <div>
                <div className="text-xl font-black text-slate-800 dark:text-slate-100">
                  {totalAttempts} Kali
                </div>
                <div className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider">
                  Total Dimainkan
                </div>
              </div>
            </div>

            {/* Akurasi Global */}
            <div className="bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 rounded-2xl p-4 flex items-center gap-3 shadow-sm">
              <div className="w-10 h-10 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                <TrendingUp className="w-5.5 h-5.5" />
              </div>
              <div>
                <div className="text-xl font-black text-slate-800 dark:text-slate-100">
                  {averageAccuracy}%
                </div>
                <div className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider">
                  Akurasi Global
                </div>
              </div>
            </div>

            {/* Skor 100% */}
            <div className="bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 rounded-2xl p-4 flex items-center gap-3 shadow-sm">
              <div className="w-10 h-10 rounded-xl bg-indigo-50 dark:bg-indigo-950/30 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0">
                <Award className="w-5.5 h-5.5" />
              </div>
              <div>
                <div className="text-xl font-black text-slate-800 dark:text-slate-100">
                  {perfectScores} Kuis
                </div>
                <div className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider">
                  Skor 100%
                </div>
              </div>
            </div>

          </div>
        </div>
      ) : (
        <StatsSummary
          streakCount={streakCount}
          totalAttempts={totalAttempts}
          uniqueQuizzesCount={uniqueQuizzesCount}
          highestScore={highestScore}
          perfectScoresCount={perfectScores}
          averageAccuracy={averageAccuracy}
        />
      )}

      {/* Quick Navigation Panel */}
      <div className="space-y-3">
        <h2 className="text-xs font-black uppercase text-slate-400 dark:text-slate-500 tracking-wider">
          Akses Cepat / Quick Access
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          
          {/* Milih Soal Card */}
          <div 
            onClick={() => {
              playClick();
              onNavigate('choose_quiz');
            }}
            className="group relative bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 rounded-2xl p-5 hover:border-blue-400 dark:hover:border-blue-900 hover:shadow-md transition-all duration-250 cursor-pointer flex flex-col justify-between"
          >
            <div>
              <div className="w-10 h-10 rounded-xl bg-indigo-50 dark:bg-indigo-950/30 text-indigo-600 dark:text-indigo-400 flex items-center justify-center mb-3">
                <FileSpreadsheet className="w-5 h-5" />
              </div>
              <h3 className="text-base font-bold text-slate-800 dark:text-slate-100 group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors">
                {userRole === 'admin' ? 'Kelola Daftar Kuis 📂' : 'Pilih Kuis 📂'}
              </h3>
              <p className="text-xs font-medium text-slate-400 dark:text-slate-500 mt-1 leading-relaxed">
                {userRole === 'admin'
                  ? 'Buka daftar seluruh kuis. Di sini Admin bisa menyaring kuis, melihat pertanyaan, dan menghapus kuis secara permanen.'
                  : 'Pilih dari perpustakaan kuis yang tersedia, saring berdasarkan kategori (Coding, Sejarah, dsb).'}
              </p>
            </div>
            <div className="flex items-center gap-1 text-xs font-bold text-indigo-600 dark:text-indigo-400 mt-4">
              {userRole === 'admin' ? 'Kelola Kuis' : 'Mulai Pilih'} <ChevronRight className="w-3.5 h-3.5 group-hover:translate-x-1 transition duration-150" />
            </div>
          </div>

          {/* AI Generator Card */}
          {userRole === 'admin' && (
            <div 
              onClick={() => {
                playClick();
                onNavigate('new_quiz');
              }}
              className="group relative bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 rounded-2xl p-5 hover:border-blue-400 dark:hover:border-blue-900 hover:shadow-md transition-all duration-250 cursor-pointer flex flex-col justify-between"
            >
              <div>
                <div className="w-10 h-10 rounded-xl bg-blue-50 dark:bg-blue-950/30 text-blue-600 dark:text-blue-400 flex items-center justify-center mb-3">
                  <PlusCircle className="w-5 h-5" />
                </div>
                <h3 className="text-base font-bold text-slate-800 dark:text-slate-100 group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors">
                  Buat Kuis AI Baru ✨
                </h3>
                <p className="text-xs font-medium text-slate-400 dark:text-slate-500 mt-1 leading-relaxed">
                  Ketik topik kuis atau unggah materi catatan kuliah, dokumen, atau soal untuk dibuatkan kuis instan oleh AI.
                </p>
              </div>
              <div className="flex items-center gap-1 text-xs font-bold text-blue-600 dark:text-blue-400 mt-4">
                Buat Sekarang <ChevronRight className="w-3.5 h-3.5 group-hover:translate-x-1 transition duration-150" />
              </div>
            </div>
          )}

          {/* Student Analytics Card */}
          {userRole === 'admin' && (
            <div 
              onClick={() => {
                playClick();
                onNavigate('students');
              }}
              className="group relative bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 rounded-2xl p-5 hover:border-blue-400 dark:hover:border-blue-900 hover:shadow-md transition-all duration-250 cursor-pointer flex flex-col justify-between"
            >
              <div>
                <div className="w-10 h-10 rounded-xl bg-purple-50 dark:bg-purple-950/30 text-purple-600 dark:text-purple-400 flex items-center justify-center mb-3">
                  <Users className="w-5 h-5" />
                </div>
                <h3 className="text-base font-bold text-slate-800 dark:text-slate-100 group-hover:text-purple-600 dark:group-hover:text-purple-400 transition-colors">
                  Traking Siswa 👥
                </h3>
                <p className="text-xs font-medium text-slate-400 dark:text-slate-500 mt-1 leading-relaxed">
                  Pantau analitik siswa, rata-rata skor, waktu pengerjaan, dan area kelemahan.
                </p>
              </div>
              <div className="flex items-center gap-1 text-xs font-bold text-purple-600 dark:text-purple-400 mt-4">
                Lihat Analitik <ChevronRight className="w-3.5 h-3.5 group-hover:translate-x-1 transition duration-150" />
              </div>
            </div>
          )}

          {/* Leaderboard Card */}
          <div 
            onClick={() => {
              playClick();
              onNavigate('leaderboard');
            }}
            className="group relative bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 rounded-2xl p-5 hover:border-blue-400 dark:hover:border-blue-900 hover:shadow-md transition-all duration-250 cursor-pointer flex flex-col justify-between"
          >
            <div>
              <div className="w-10 h-10 rounded-xl bg-amber-50 dark:bg-amber-950/30 text-amber-600 dark:text-amber-400 flex items-center justify-center mb-3">
                <Trophy className="w-5 h-5" />
              </div>
              <h3 className="text-base font-bold text-slate-800 dark:text-slate-100 group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors">
                Papan Peringkat Global 🏆
              </h3>
              <p className="text-xs font-medium text-slate-400 dark:text-slate-500 mt-1 leading-relaxed">
                Lihat peringkat Anda dan bandingkan dengan pengguna lain. Cetak skor tertinggi untuk berada di puncak!
              </p>
            </div>
            <div className="flex items-center gap-1 text-xs font-bold text-amber-600 dark:text-amber-500 mt-4">
              Buka Leaderboard <ChevronRight className="w-3.5 h-3.5 group-hover:translate-x-1 transition duration-150" />
            </div>
          </div>

          {/* AI Knowledge Genome Card */}
          {userRole === 'user' && (
            <div 
              onClick={() => {
                playClick();
                onNavigate('knowledge_genome');
              }}
              className="group relative bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 rounded-2xl p-5 hover:border-indigo-400 dark:hover:border-indigo-900 hover:shadow-md transition-all duration-250 cursor-pointer flex flex-col justify-between"
            >
              <div>
                <div className="w-10 h-10 rounded-xl bg-indigo-50 dark:bg-indigo-950/30 text-indigo-600 dark:text-indigo-400 flex items-center justify-center mb-3">
                  <Dna className="w-5 h-5" />
                </div>
                <h3 className="text-base font-bold text-slate-800 dark:text-slate-100 group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition-colors">
                  AI Knowledge Genome 🧬
                </h3>
                <p className="text-xs font-medium text-slate-400 dark:text-slate-500 mt-1 leading-relaxed">
                  Bangun peta kompetensi belajar kognitif pribadi Anda. Temukan topik yang Anda kuasai dan area lemah Anda!
                </p>
              </div>
              <div className="flex items-center gap-1 text-xs font-bold text-indigo-600 dark:text-indigo-400 mt-4">
                Buka Peta Genom <ChevronRight className="w-3.5 h-3.5 group-hover:translate-x-1 transition duration-150" />
              </div>
            </div>
          )}

        </div>
      </div>

      {/* Scoreboard masing-masing user */}
      <div className="space-y-4">
        <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800/80 pb-2">
          <h2 className="text-base font-black text-slate-800 dark:text-slate-100 flex items-center gap-1.5">
            {userRole === 'admin' ? '📊 Log Scoreboard Global' : '📊 Scoreboard Belajar Anda'}
          </h2>
          <span className="text-xs font-bold text-slate-400 dark:text-slate-500 bg-slate-50 dark:bg-slate-900 border border-slate-100 dark:border-slate-800 px-3 py-1 rounded-full">
            {personalAttempts.length} Percobaan Tercatat
          </span>
        </div>

        {loading ? (
          <div className="py-12 text-center text-slate-400 dark:text-slate-500 font-medium text-sm flex items-center justify-center gap-2">
            <div className="w-4 h-4 border-2 border-slate-300 dark:border-slate-600 border-t-blue-500 rounded-full animate-spin"></div>
            {userRole === 'admin' ? 'Memuat seluruh riwayat skor...' : 'Memuat papan skor personal...'}
          </div>
        ) : error ? (
          <div className="p-4 rounded-2xl bg-rose-50 dark:bg-rose-950/20 border border-rose-100 dark:border-rose-900/30 text-rose-600 dark:text-rose-400 font-semibold text-xs text-center">
            {error}
          </div>
        ) : personalAttempts.length === 0 ? (
          <div className="text-center py-10 bg-slate-50/50 dark:bg-slate-900/20 border border-dashed border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-3">
            <p className="text-sm font-semibold text-slate-500 dark:text-slate-400">
              {userRole === 'admin' ? 'Belum ada data skor yang terekam di sistem.' : 'Belum ada skor kuis yang terekam untuk username Anda.'}
            </p>
            {userRole !== 'admin' && (
              <>
                <p className="text-xs text-slate-400 dark:text-slate-500">
                  Selesaikan salah satu kuis untuk mulai mengumpulkan bintang akurasi dan meningkatkan streak Anda!
                </p>
                <button
                  onClick={() => onNavigate('choose_quiz')}
                  className="inline-flex items-center gap-1.5 bg-blue-600 text-white font-bold text-xs py-2 px-4 rounded-xl shadow-sm hover:bg-blue-700 transition cursor-pointer"
                >
                  Mulai Kuis Pertama 🚀
                </button>
              </>
            )}
          </div>
        ) : (
          <div className="space-y-2.5 max-h-[500px] overflow-y-auto pr-1">
            {personalAttempts.map((item, index) => {
              const accuracy = item.total > 0 ? Math.round((item.score / item.total) * 100) : 0;
              return (
                <div 
                  key={item.id || index}
                  className="flex items-center justify-between gap-4 p-4 rounded-2xl border border-slate-100/80 dark:border-slate-800/60 bg-white dark:bg-slate-900 shadow-sm hover:shadow-md hover:border-blue-100 dark:hover:border-blue-900/40 transition duration-150"
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 border ${
                      accuracy === 100 
                        ? 'bg-amber-50 dark:bg-amber-950/40 border-amber-200 dark:border-amber-900/30 text-amber-500' 
                        : 'bg-slate-50 dark:bg-slate-800 text-slate-500 border-slate-100 dark:border-slate-700'
                    }`}>
                      {accuracy === 100 ? <Star className="w-4.5 h-4.5 fill-amber-500" /> : <Clock className="w-4.5 h-4.5" />}
                    </div>

                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-extrabold text-slate-700 dark:text-slate-200 text-sm truncate">
                          {item.title}
                        </span>
                        {accuracy === 100 && (
                          <span className="text-[9px] font-black tracking-wider uppercase bg-emerald-100 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-400 px-1.5 py-0.5 rounded-md">
                            SEMPURNA 🎉
                          </span>
                        )}
                        {/* Display User badge if Admin */}
                        {userRole === 'admin' && (
                          <span className="text-[9px] font-extrabold tracking-wider bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 px-2 py-0.5 rounded border border-slate-200 dark:border-slate-700">
                            👤 {item.nickname || 'Anonymous'}
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-2 text-[11px] text-slate-400 dark:text-slate-500 mt-0.5 font-medium">
                        <span className="flex items-center gap-0.5 shrink-0">
                          <HelpCircle className="w-3 h-3 text-slate-300" /> {item.total} Soal
                        </span>
                        <span>•</span>
                        <span>{formatDate(item.created_at)}</span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-3 shrink-0">
                    {userRole === 'admin' && (
                      resettingId === item.id ? (
                        <div className="flex items-center gap-2">
                          <button
                            onClick={() => {
                              playClick();
                              handleResetScore(item.id);
                            }}
                            className="text-[10px] font-black text-white bg-rose-500 hover:bg-rose-600 px-2 py-1 rounded-lg transition shrink-0 cursor-pointer"
                          >
                            Ya, Reset
                          </button>
                          <button
                            onClick={() => {
                              playClick();
                              setResettingId(null);
                            }}
                            className="text-[10px] font-bold text-slate-500 hover:text-slate-700 bg-slate-100 dark:bg-slate-800 dark:text-slate-400 dark:hover:text-slate-200 px-2 py-1 rounded-lg transition shrink-0 cursor-pointer"
                          >
                            Batal
                          </button>
                        </div>
                      ) : (
                        <button
                          onClick={() => {
                            playClick();
                            setResettingId(item.id);
                          }}
                          className="text-[10px] font-black text-rose-500 hover:text-rose-600 border border-rose-200/40 dark:border-rose-900/40 hover:bg-rose-50 dark:hover:bg-rose-950/30 px-2 py-1 rounded-lg transition shrink-0 cursor-pointer"
                        >
                          Reset Skor
                        </button>
                      )
                    )}

                    <div className="text-right hidden xs:block">
                      <div className="text-xs font-black text-slate-700 dark:text-slate-300">
                        {item.score} / {item.total}
                      </div>
                      <div className="text-[9px] font-bold text-slate-400 uppercase tracking-wider">
                        Betul
                      </div>
                    </div>

                    <div className={`px-2.5 py-1.5 rounded-lg border font-black text-xs text-center min-w-[55px] ${
                      accuracy >= 90 
                        ? 'bg-emerald-50 dark:bg-emerald-950/20 border-emerald-100 dark:border-emerald-900/30 text-emerald-600'
                        : accuracy >= 70
                        ? 'bg-blue-50 dark:bg-blue-950/20 border-blue-100 text-blue-600'
                        : 'bg-slate-50 dark:bg-slate-900 border-slate-100 dark:border-slate-800 text-slate-500'
                    }`}>
                      {accuracy}%
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

    </div>
  );
}
