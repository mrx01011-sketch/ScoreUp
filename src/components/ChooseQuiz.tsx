import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { playClick } from '../lib/audio';
import { 
  Search, 
  HelpCircle, 
  Play, 
  CheckCircle2, 
  PlusCircle, 
  Tag, 
  RefreshCw, 
  BookOpen, 
  ArrowRight,
  Compass,
  GraduationCap
} from 'lucide-react';
import { Quiz, LeaderboardItem } from '../types.ts';

interface ChooseQuizProps {
  onSelectQuiz: (id: number) => void;
  onCreateNew: () => void;
  onEditQuiz?: (id: number) => void;
  nickname: string;
  userRole?: 'user' | 'admin';
}

export default function ChooseQuiz({ onSelectQuiz, onCreateNew, onEditQuiz, nickname, userRole = 'user' }: ChooseQuizProps) {
  const [quizzes, setQuizzes] = useState<Quiz[]>([]);
  const [attempts, setAttempts] = useState<LeaderboardItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedKelas, setSelectedKelas] = useState('Semua Kelas');
  const [selectedPelajaran, setSelectedPelajaran] = useState('Semua Pelajaran');
  const [deletingId, setDeletingId] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  const fetchData = async () => {
    setLoading(true);
    setError(null);
    try {
      // Fetch quizzes list
      const quizRes = await fetch('/api/quizzes');
      if (!quizRes.ok) {
        throw new Error('Gagal mengambil daftar kuis.');
      }
      const quizData: Quiz[] = await quizRes.json();
      setQuizzes(quizData);

      // Fetch leaderboard/attempts to check which quizzes have been played by this user
      const attemptRes = await fetch('/api/leaderboard');
      if (attemptRes.ok) {
        const attemptData: LeaderboardItem[] = await attemptRes.json();
        const userAttempts = attemptData.filter(
          item => item.nickname.trim().toLowerCase() === nickname.trim().toLowerCase()
        );
        setAttempts(userAttempts);
      }
    } catch (err: any) {
      console.error(err);
      setError('Ada masalah saat menghubungkan ke server. Silakan coba lagi.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, [nickname]);

  // Handle delete quiz by Admin
  const handleDeleteQuiz = async (id: number) => {
    try {
      const res = await fetch(`/api/quizzes/${id}`, {
        method: 'DELETE'
      });
      if (res.ok) {
        // Refresh library list
        setDeletingId(null);
        fetchData();
      } else {
        alert('Gagal menghapus kuis.');
      }
    } catch (err) {
      console.error(err);
      alert('Terjadi kesalahan koneksi.');
    }
  };

  // Extract unique classes/grades list
  const classesList = ['Semua Kelas', ...Array.from(new Set(
    quizzes
      .map(q => q.kelas || 'Umum')
      .filter(Boolean)
  )) as string[]];

  // Extract unique pelajaran (subject) list, dynamically filtered by selected class
  const pelajaranList = ['Semua Pelajaran', ...Array.from(new Set(
    quizzes
      .filter(q => selectedKelas === 'Semua Kelas' || (q.kelas || 'Umum') === selectedKelas)
      .map(q => q.mataPelajaran || 'Umum')
      .filter(Boolean)
  )) as string[]];

  // Filter quizzes based on search query, selected class, and selected subject
  const filteredQuizzes = quizzes.filter(quiz => {
    const titleMatch = quiz.title.toLowerCase().includes(searchQuery.toLowerCase());
    
    const classMatch = selectedKelas === 'Semua Kelas' || (quiz.kelas || 'Umum').toLowerCase() === selectedKelas.toLowerCase();
    const pelajaranMatch = selectedPelajaran === 'Semua Pelajaran' || (quiz.mataPelajaran || 'Umum').toLowerCase() === selectedPelajaran.toLowerCase();
    
    return titleMatch && classMatch && pelajaranMatch;
  });

  // Check if a quiz has been attempted and get the highest score
  const getQuizStatus = (quizTitle: string) => {
    const quizAttempts = attempts.filter(
      a => a.title.trim().toLowerCase() === quizTitle.trim().toLowerCase()
    );
    if (quizAttempts.length === 0) return null;

    const highest = Math.max(...quizAttempts.map(a => Math.round((a.score / (a.total || 1)) * 100)));
    return {
      count: quizAttempts.length,
      highestScore: highest
    };
  };

  return (
    <div className="max-w-4xl mx-auto px-4 py-6 space-y-6">
      
      {/* Page Title & Intro */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 dark:border-slate-800/80 pb-4">
        <div>
          <h1 className="text-2xl font-black text-slate-800 dark:text-slate-100 flex items-center gap-2">
            <BookOpen className="w-7 h-7 text-blue-600 dark:text-blue-400" />
            Pilih Kuis & Soal 📂
          </h1>
          <p className="text-sm font-semibold text-slate-400 dark:text-slate-500 mt-1">
            Pilih materi kuis yang ingin Anda pelajari dan uji pengetahuan Anda!
          </p>
        </div>

        {userRole === 'admin' && (
          <button
            onClick={() => {
              playClick();
              onCreateNew();
            }}
            className="self-start sm:self-auto flex items-center gap-1.5 bg-gradient-to-r from-blue-600 to-indigo-600 text-white font-bold text-xs py-2.5 px-4.5 rounded-xl hover:shadow-md active:scale-98 transition duration-150 cursor-pointer"
          >
            <PlusCircle className="w-4 h-4" />
            Buat Kuis AI Baru
          </button>
        )}
      </div>

      {/* Guidance Alert Panel */}
      <div className="p-4.5 bg-blue-50/55 dark:bg-blue-950/20 border border-blue-100/70 dark:border-blue-900/40 rounded-2xl flex items-start gap-3.5 shadow-sm">
        <div className="p-2.5 bg-blue-100 dark:bg-blue-900/40 text-blue-600 dark:text-blue-400 rounded-xl shrink-0">
          <Compass className="w-5 h-5 animate-pulse" />
        </div>
        <div>
          <h3 className="text-xs font-black text-slate-800 dark:text-slate-200 uppercase tracking-wider flex items-center gap-1.5">
            Panduan Memilih Kuis 🧭
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 leading-relaxed font-medium">
            Halo! Silakan <strong className="text-blue-600 dark:text-blue-400 underline decoration-2">Pilih Kelas</strong> terlebih dahulu di bawah, lalu lanjutkan dengan <strong className="text-indigo-600 dark:text-indigo-400 underline decoration-2">Pilih Pelajaran</strong> untuk menampilkan daftar materi kuis yang paling cocok untuk pembelajaran Anda.
          </p>
        </div>
      </div>

      {/* Search and Filters Panel */}
      <div className="bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800/60 rounded-2xl p-5 space-y-4 shadow-sm">
        
        {/* Step 1 & Step 2 Dual Selectors */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          
          {/* Class Selector */}
          <div className="space-y-1.5">
            <label className="text-[10px] font-black uppercase text-slate-400 dark:text-slate-500 tracking-wider flex items-center gap-1">
              🏫 Langkah 1: Pilih Kelas
            </label>
            <div className="relative">
              <select
                value={selectedKelas}
                onChange={(e) => {
                  playClick();
                  setSelectedKelas(e.target.value);
                  setSelectedPelajaran('Semua Pelajaran'); // Auto reset subject on class change
                }}
                className="w-full pl-3.5 pr-10 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/40 focus:outline-none focus:ring-4 focus:ring-blue-500/10 focus:border-blue-500 text-slate-700 dark:text-slate-200 font-bold text-xs cursor-pointer transition-all appearance-none"
              >
                {classesList.map((cls) => (
                  <option key={cls} value={cls} className="bg-white dark:bg-slate-900 font-semibold text-xs">
                    {cls === 'Semua Kelas' ? '🎓 Semua Kelas' : `Kelas ${cls}`}
                  </option>
                ))}
              </select>
              <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center px-3.5 text-slate-400">
                <svg className="fill-current h-4 w-4" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20">
                  <path d="M9.293 12.95l.707.707L15.657 8l-1.414-1.414L10 10.828 5.757 6.586 4.343 8z"/>
                </svg>
              </div>
            </div>
          </div>

          {/* Subject Selector */}
          <div className="space-y-1.5">
            <label className="text-[10px] font-black uppercase text-slate-400 dark:text-slate-500 tracking-wider flex items-center gap-1">
              📘 Langkah 2: Pilih Pelajaran
            </label>
            <div className="relative">
              <select
                value={selectedPelajaran}
                onChange={(e) => {
                  playClick();
                  setSelectedPelajaran(e.target.value);
                }}
                className="w-full pl-3.5 pr-10 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/40 focus:outline-none focus:ring-4 focus:ring-blue-500/10 focus:border-blue-500 text-slate-700 dark:text-slate-200 font-bold text-xs cursor-pointer transition-all appearance-none"
              >
                {pelajaranList.map((pel) => (
                  <option key={pel} value={pel} className="bg-white dark:bg-slate-900 font-semibold text-xs">
                    {pel === 'Semua Pelajaran' ? '📚 Semua Pelajaran' : `Mata Pelajaran: ${pel}`}
                  </option>
                ))}
              </select>
              <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center px-3.5 text-slate-400">
                <svg className="fill-current h-4 w-4" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20">
                  <path d="M9.293 12.95l.707.707L15.657 8l-1.414-1.414L10 10.828 5.757 6.586 4.343 8z"/>
                </svg>
              </div>
            </div>
          </div>

        </div>

        {/* Search Input for refined filtering */}
        <div className="relative pt-1 border-t border-slate-50 dark:border-slate-850">
          <label className="block text-[10px] font-black uppercase text-slate-400 dark:text-slate-500 tracking-wider mb-1.5">
            🔍 Cari Berdasarkan Kata Kunci (Opsional):
          </label>
          <div className="relative">
            <Search className="absolute left-3.5 top-3 h-4.5 w-4.5 text-slate-400 dark:text-slate-500" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Ketik kata kunci untuk mencari judul kuis..."
              className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 focus:outline-none focus:ring-4 focus:ring-blue-500/10 focus:border-blue-500 bg-slate-50/50 dark:bg-slate-950/40 font-semibold text-slate-700 dark:text-slate-200 placeholder-slate-400 dark:placeholder-slate-500 text-xs"
            />
          </div>
        </div>

      </div>

      {/* Main Quizzes List */}
      {loading ? (
        <div className="space-y-3">
          {[...Array(4)].map((_, idx) => (
            <div key={idx} className="h-28 w-full bg-slate-100/50 dark:bg-slate-900 border border-slate-100 dark:border-slate-800 rounded-2xl animate-pulse" />
          ))}
        </div>
      ) : error ? (
        <div className="p-8 text-center bg-rose-50/50 dark:bg-rose-950/10 border border-rose-100 dark:border-rose-900/30 text-rose-600 dark:text-rose-400 rounded-2xl space-y-3">
          <p className="font-semibold text-sm">{error}</p>
          <button
            onClick={() => {
              playClick();
              fetchData();
            }}
            className="inline-flex items-center gap-1.5 bg-slate-200 hover:bg-slate-300 dark:bg-slate-850 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 font-bold text-xs py-2 px-4 rounded-xl cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" /> Segarkan Kuis
          </button>
        </div>
      ) : filteredQuizzes.length === 0 ? (
        <div className="text-center py-16 bg-slate-50/50 dark:bg-slate-900/20 border border-dashed border-slate-200 dark:border-slate-800 rounded-2xl p-8 space-y-3">
          <p className="text-sm font-semibold text-slate-500 dark:text-slate-400">
            Tidak ada kuis yang cocok dengan pencarian atau kategori Anda.
          </p>
          <p className="text-xs text-slate-400">
            Silakan buat kuis kustom baru dengan bantuan AI atau bersihkan filter di atas.
          </p>
          <button
            onClick={() => {
              playClick();
              setSearchQuery('');
              setSelectedKelas('Semua Kelas');
              setSelectedPelajaran('Semua Pelajaran');
            }}
            className="text-xs font-bold text-blue-600 dark:text-blue-400 hover:underline"
          >
            Bersihkan Filter Pencarian
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <AnimatePresence mode="popLayout">
            {filteredQuizzes.map((quiz, index) => {
              const status = getQuizStatus(quiz.title);
              
              return (
                <motion.div
                  key={quiz.id}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  transition={{ delay: Math.min(index * 0.03, 0.3) }}
                  className="bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 rounded-2xl p-5 hover:shadow-md hover:border-blue-100 dark:hover:border-blue-900/40 transition-all duration-200 flex flex-col justify-between"
                >
                  <div className="space-y-2.5">
                    
                    {/* Header Tags */}
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1 text-[10px] font-black uppercase bg-indigo-50 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-400 py-0.5 px-2 rounded-md border border-indigo-100/60 dark:border-indigo-900/40 shrink-0">
                        🏷️ Kelas {quiz.kelas || '-'} | 📘 {quiz.mataPelajaran || '-'} {quiz.semester && quiz.semester !== 'Semua Semester' ? `| 📅 ${quiz.semester}` : ''}
                      </span>

                      {status && (
                        <span className="inline-flex items-center gap-1.5 text-[10px] font-bold text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/30 px-2 py-0.5 rounded-full border border-emerald-100/40">
                          <CheckCircle2 className="w-3 h-3 text-emerald-500 fill-emerald-500" />
                          Selesai ({status.highestScore}%)
                        </span>
                      )}
                    </div>

                    {/* Quiz Title */}
                    <h3 className="text-base font-extrabold text-slate-800 dark:text-slate-100 tracking-tight leading-snug line-clamp-2">
                      {quiz.title}
                    </h3>

                    {/* Meta count */}
                    <div className="flex items-center gap-3 text-xs text-slate-400 dark:text-slate-500 font-medium">
                      <span className="flex items-center gap-1 shrink-0">
                        <HelpCircle className="w-3.5 h-3.5" />
                        {quiz.total || 5} Pertanyaan
                      </span>
                      {status && status.count > 1 && (
                        <span className="shrink-0">• Dimainkan {status.count}x</span>
                      )}
                    </div>

                  </div>

                  {/* Play Action Button */}
                  <div className="pt-4 mt-4 border-t border-slate-50 dark:border-slate-850 flex flex-wrap items-center justify-between gap-3">
                    {userRole === 'admin' ? (
                      deletingId === quiz.id ? (
                        <div className="flex items-center gap-2">
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              playClick();
                              handleDeleteQuiz(quiz.id);
                            }}
                            className="text-[10px] font-black text-white bg-rose-500 hover:bg-rose-600 px-3 py-1.5 rounded-lg transition duration-150 cursor-pointer shrink-0"
                          >
                            Ya, Hapus
                          </button>
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              playClick();
                              setDeletingId(null);
                            }}
                            className="text-[10px] font-bold text-slate-500 hover:text-slate-700 bg-slate-100 dark:bg-slate-800 dark:text-slate-400 dark:hover:text-slate-200 px-3 py-1.5 rounded-lg transition duration-150 cursor-pointer shrink-0"
                          >
                            Batal
                          </button>
                        </div>
                      ) : (
                        <div className="flex items-center gap-2">
                          {onEditQuiz && (
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                playClick();
                                onEditQuiz(quiz.id);
                              }}
                              className="text-xs font-black text-amber-500 hover:text-amber-600 flex items-center gap-1 border border-amber-100 dark:border-amber-900/40 hover:bg-amber-50 dark:hover:bg-amber-950/30 px-2.5 py-1.5 rounded-xl transition duration-150 cursor-pointer shrink-0"
                              title="Edit Kuis"
                            >
                              ✏️ Edit Kuis
                            </button>
                          )}
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              playClick();
                              setDeletingId(quiz.id);
                            }}
                            className="text-xs font-black text-rose-500 hover:text-rose-600 flex items-center gap-1 border border-rose-100 dark:border-rose-900/40 hover:bg-rose-50 dark:hover:bg-rose-950/30 px-2.5 py-1.5 rounded-xl transition duration-150 cursor-pointer shrink-0"
                            title="Hapus Kuis Selamanya"
                          >
                            🗑️ Hapus
                          </button>
                        </div>
                      )
                    ) : (
                      <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">
                        Mulai Kerjakan
                      </span>
                    )}
                    <button
                      onClick={() => {
                        playClick();
                        onSelectQuiz(quiz.id);
                      }}
                      className={`inline-flex items-center gap-1.5 font-bold text-xs py-2 px-3.5 rounded-xl cursor-pointer transition duration-150 ${
                        status 
                          ? 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-blue-50 dark:hover:bg-blue-950/30 hover:text-blue-600 dark:hover:text-blue-400' 
                          : 'bg-blue-600 text-white hover:bg-blue-700 shadow-sm shadow-blue-500/10'
                      }`}
                    >
                      {status ? 'Ulangi Kuis 🔄' : 'Mulai Kuis 🚀'}
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>

                </motion.div>
              );
            })}
          </AnimatePresence>
        </div>
      )}

    </div>
  );
}
