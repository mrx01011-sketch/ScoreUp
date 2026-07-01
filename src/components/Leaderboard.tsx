import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { playClick } from '../lib/audio';
import { 
  Trophy, 
  Search, 
  RefreshCw, 
  Calendar, 
  Award, 
  Zap, 
  HelpCircle, 
  Star, 
  Folder, 
  BookOpen, 
  Layers, 
  ChevronDown, 
  ChevronUp 
} from 'lucide-react';
import { LeaderboardItem } from '../types.ts';

interface LeaderboardProps {
  userRole?: 'user' | 'admin';
}

export default function Leaderboard({ userRole = 'user' }: LeaderboardProps) {
  const [items, setItems] = useState<LeaderboardItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [resettingId, setResettingId] = useState<number | null>(null);
  const [viewMode, setViewMode] = useState<'global' | 'by_category' | 'by_quiz'>('global');
  const [expandedGroups, setExpandedGroups] = useState<Record<string, boolean>>({});

  const fetchLeaderboard = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/leaderboard');
      if (!res.ok) {
        throw new Error('Failed to fetch leaderboard data');
      }
      const data = await res.json();
      setItems(data);
    } catch (err: any) {
      console.error(err);
      setError('Could not load leaderboard. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchLeaderboard();
  }, []);

  const handleResetScore = async (id: number) => {
    try {
      const res = await fetch(`/api/quizzes/${id}/reset-score`, {
        method: 'POST'
      });
      if (res.ok) {
        setResettingId(null);
        fetchLeaderboard();
      } else {
        alert('Gagal me-reset skor.');
      }
    } catch (err) {
      console.error(err);
      alert('Terjadi kesalahan koneksi.');
    }
  };

  const formatDate = (dateStr: string) => {
    try {
      const date = new Date(dateStr);
      return date.toLocaleDateString('id-ID', {
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      });
    } catch {
      return dateStr;
    }
  };

  const toggleGroup = (groupKey: string) => {
    setExpandedGroups(prev => ({
      ...prev,
      [groupKey]: prev[groupKey] === false ? true : false // starts expanded (true), toggles to false/true
    }));
  };

  // Filter items based on search query
  const filteredItems = items.filter((item) => {
    const query = searchQuery.toLowerCase();
    return (
      item.nickname.toLowerCase().includes(query) ||
      item.title.toLowerCase().includes(query) ||
      (item.category || '').toLowerCase().includes(query)
    );
  });

  // Grouping calculations
  const groupedByCategory = filteredItems.reduce((acc, item) => {
    const cat = item.category || 'General';
    if (!acc[cat]) acc[cat] = [];
    acc[cat].push(item);
    return acc;
  }, {} as Record<string, LeaderboardItem[]>);

  const groupedByQuiz = filteredItems.reduce((acc, item) => {
    const title = item.title;
    if (!acc[title]) acc[title] = [];
    acc[title].push(item);
    return acc;
  }, {} as Record<string, LeaderboardItem[]>);

  // Calculate stats for the header
  const totalCompleted = items.length;
  const perfectScoresCount = items.filter(item => item.score === item.total && item.total > 0).length;
  const averageAccuracy = items.length > 0 
    ? Math.round(items.reduce((acc, item) => acc + (item.score / (item.total || 1)) * 100, 0) / items.length)
    : 0;

  // Render individual leaderboard item row
  const renderLeaderboardItem = (item: LeaderboardItem, index: number, showQuizTitle: boolean = true) => {
    const accuracy = item.total > 0 ? Math.round((item.score / item.total) * 100) : 0;
    
    // Podium styling for top 3 in the context of the displayed list
    let rankBadge = "";
    let rankStyle = "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-850";
    let rowStyle = "bg-white dark:bg-slate-900 border-slate-100/80 dark:border-slate-800/80 hover:border-indigo-100 dark:hover:border-indigo-900/40";

    if (index === 0) {
      rankBadge = "🥇";
      rankStyle = "bg-amber-100 dark:bg-amber-950/40 text-amber-800 dark:text-amber-400 border-amber-200 dark:border-amber-900/40 font-black text-base";
      rowStyle = "bg-gradient-to-r from-amber-500/[0.03] to-white dark:to-slate-900 border-amber-200/60 dark:border-amber-900/30 shadow-sm shadow-amber-500/[0.02]";
    } else if (index === 1) {
      rankBadge = "🥈";
      rankStyle = "bg-slate-200/80 dark:bg-slate-800 text-slate-800 dark:text-slate-300 border-slate-300 dark:border-slate-700 font-black text-base";
      rowStyle = "bg-gradient-to-r from-slate-500/[0.02] to-white dark:to-slate-900 border-slate-200/80 dark:border-slate-800/80";
    } else if (index === 2) {
      rankBadge = "🥉";
      rankStyle = "bg-amber-50 dark:bg-amber-950/20 text-amber-700 dark:text-amber-400 border-amber-200/60 dark:border-amber-900/30 font-black text-base";
      rowStyle = "bg-gradient-to-r from-amber-700/[0.02] to-white dark:to-slate-900 border-orange-100 dark:border-orange-950/40";
    }

    return (
      <motion.div
        key={item.id}
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -8 }}
        transition={{ duration: 0.2 }}
        className={`flex items-center justify-between gap-4 p-4 rounded-2xl border transition-all duration-200 group ${rowStyle}`}
      >
        {/* Rank & User Info */}
        <div className="flex items-center gap-3.5 min-w-0">
          <div className={`w-9 h-9 rounded-xl border flex items-center justify-center text-xs shrink-0 shadow-sm font-mono font-bold ${rankStyle}`}>
            {rankBadge || (index + 1)}
          </div>

          <div className="min-w-0">
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="font-extrabold text-slate-800 dark:text-slate-100 truncate group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition-colors">
                {item.fullname || item.nickname}
              </span>
              {item.fullname && (
                <span className="text-[10px] text-slate-400 font-semibold truncate">
                  ({item.nickname})
                </span>
              )}
              {accuracy === 100 && (
                <span className="text-[9px] font-black tracking-wider uppercase bg-emerald-100 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-400 px-1.5 py-0.5 rounded-md shrink-0">
                  SEMPURNA
                </span>
              )}
            </div>
            
            <div className="flex items-center gap-2 mt-1 flex-wrap text-[11px] text-slate-400 font-medium">
              {(item.kelas || item.sekolah) && (
                <div className="flex gap-1 flex-wrap">
                  {item.kelas && (
                    <span className="text-[9px] font-black uppercase bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 px-1.5 py-0.5 rounded-md">
                      {item.kelas}
                    </span>
                  )}
                  {item.sekolah && (
                    <span className="text-[9px] font-black uppercase bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 px-1.5 py-0.5 rounded-md">
                      {item.sekolah}
                    </span>
                  )}
                </div>
              )}
              {showQuizTitle && (
                <span className="text-slate-500 dark:text-slate-400 font-bold truncate max-w-[150px] sm:max-w-xs flex items-center gap-1 bg-slate-50 dark:bg-slate-900 border border-slate-100 dark:border-slate-800/85 px-2 py-0.5 rounded-lg">
                  <HelpCircle className="w-3 h-3 text-indigo-400 shrink-0" />
                  {item.title}
                </span>
              )}
              {item.category && (
                <span className="text-indigo-500 dark:text-indigo-400 font-extrabold uppercase tracking-wider text-[9px] bg-indigo-50 dark:bg-indigo-950/30 px-1.5 py-0.5 rounded-md border border-indigo-100 dark:border-indigo-900/20">
                  {item.category}
                </span>
              )}
              {(() => {
                const m = (item.quiz_mode || 'latihan').toLowerCase();
                let label = '📖 Latihan';
                let style = 'bg-emerald-50 dark:bg-emerald-950/30 text-emerald-600 dark:text-emerald-400 border-emerald-100 dark:border-emerald-900/20';
                if (m === 'ujian') {
                  label = '📝 Ujian';
                  style = 'bg-amber-50 dark:bg-amber-950/30 text-amber-600 dark:text-amber-400 border-amber-100 dark:border-amber-900/20';
                } else if (m === 'marathon') {
                  label = '⚡ Marathon';
                  style = 'bg-blue-50 dark:bg-blue-950/30 text-blue-600 dark:text-blue-400 border-blue-100 dark:border-blue-900/20';
                } else if (m === 'survival') {
                  label = '💀 Survival';
                  style = 'bg-rose-50 dark:bg-rose-950/30 text-rose-600 dark:text-rose-400 border-rose-100 dark:border-rose-900/20';
                }
                return (
                  <span className={`font-extrabold uppercase tracking-wider text-[9px] px-1.5 py-0.5 rounded-md border ${style}`}>
                    {label}
                  </span>
                );
              })()}
              <span className="flex items-center gap-0.5 text-slate-400 dark:text-slate-500 shrink-0">
                <Calendar className="w-3 h-3 text-slate-300 dark:text-slate-600" />
                {formatDate(item.created_at)}
              </span>
            </div>
          </div>
        </div>

        {/* Score & Accuracy Stats */}
        <div className="flex items-center gap-4 shrink-0">
          {userRole === 'admin' && (
            resettingId === item.id ? (
              <div className="flex items-center gap-1.5">
                <button
                  onClick={() => {
                    playClick();
                    handleResetScore(item.id);
                  }}
                  className="text-[10px] font-black text-white bg-rose-500 hover:bg-rose-600 px-2.5 py-1.5 rounded-xl transition cursor-pointer shrink-0"
                >
                  Yakin
                </button>
                <button
                  onClick={() => {
                    playClick();
                    setResettingId(null);
                  }}
                  className="text-[10px] font-bold text-slate-500 hover:text-slate-700 bg-slate-100 dark:bg-slate-800 dark:text-slate-400 dark:hover:text-slate-200 px-2.5 py-1.5 rounded-xl transition cursor-pointer shrink-0"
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
                className="text-[10px] font-black text-rose-500 hover:text-rose-600 border border-rose-100 dark:border-rose-900/40 hover:bg-rose-50 dark:hover:bg-rose-950/20 px-2.5 py-1.5 rounded-xl transition cursor-pointer shrink-0"
              >
                Reset
              </button>
            )
          )}

          <div className="text-right hidden sm:block">
            <div className="text-sm font-black text-slate-700 dark:text-slate-300">
              {item.score} <span className="text-xs font-semibold text-slate-400 dark:text-slate-500">/ {item.total}</span>
            </div>
            <div className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider">
              Skor
            </div>
          </div>

          <div className={`px-2.5 py-2 rounded-xl text-center min-w-[64px] border font-black text-xs shadow-sm ${
            accuracy >= 90 
              ? 'bg-emerald-50 dark:bg-emerald-950/20 border-emerald-100 dark:border-emerald-900/30 text-emerald-600 dark:text-emerald-400'
              : accuracy >= 70
              ? 'bg-blue-50 dark:bg-blue-950/25 border-blue-100 dark:border-blue-900/30 text-blue-600 dark:text-blue-400'
              : accuracy >= 50
              ? 'bg-amber-50 dark:bg-amber-950/20 border-amber-100 dark:border-amber-900/30 text-amber-600 dark:text-amber-400'
              : 'bg-slate-50 dark:bg-slate-900 border-slate-100 dark:border-slate-800 text-slate-500 dark:text-slate-400'
          }`}>
            {accuracy}%
            <div className="text-[8px] font-bold text-slate-400/80 dark:text-slate-500 uppercase tracking-wider leading-none mt-0.5">
              AKURASI
            </div>
          </div>
        </div>
      </motion.div>
    );
  };

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      {/* Title & Refresh Button */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-extrabold text-slate-800 dark:text-slate-100 tracking-tight flex items-center gap-2">
            <Trophy className="w-8 h-8 text-amber-500 animate-bounce" />
            Papan Peringkat Kuis
          </h1>
          <p className="text-slate-500 dark:text-slate-400 font-medium text-sm mt-1">
            Daftar siswa dengan performa pengerjaan kuis terbaik
          </p>
        </div>
        
        <button
          onClick={() => {
            playClick();
            fetchLeaderboard();
          }}
          disabled={loading}
          className="self-start md:self-auto flex items-center gap-2 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 px-4 py-2.5 rounded-xl font-semibold text-sm shadow-sm hover:shadow active:scale-95 transition-all cursor-pointer disabled:opacity-50"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin text-indigo-500' : ''}`} />
          {loading ? 'Memuat ulang...' : 'Segarkan Data'}
        </button>
      </div>

      {/* Stats Bento Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="card p-4.5 flex items-center gap-4 bg-gradient-to-br from-indigo-500/5 to-purple-500/0 border-indigo-100/50 dark:border-indigo-950/40">
          <div className="w-12 h-12 rounded-2xl bg-indigo-50 dark:bg-indigo-950/40 border border-indigo-100 dark:border-indigo-900/30 flex items-center justify-center text-indigo-600 dark:text-indigo-400">
            <Trophy className="w-6 h-6" />
          </div>
          <div>
            <div className="text-2xl font-black text-slate-800 dark:text-slate-100">{totalCompleted}</div>
            <div className="text-xs font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider">Total Skor Terdaftar</div>
          </div>
        </div>

        <div className="card p-4.5 flex items-center gap-4 bg-gradient-to-br from-emerald-500/5 to-teal-500/0 border-emerald-100/50 dark:border-emerald-950/40">
          <div className="w-12 h-12 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-100 dark:border-emerald-900/30 flex items-center justify-center text-emerald-600 dark:text-emerald-400">
            <Star className="w-6 h-6" />
          </div>
          <div>
            <div className="text-2xl font-black text-slate-800 dark:text-slate-100">{perfectScoresCount}</div>
            <div className="text-xs font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider">Skor Sempurna 100%</div>
          </div>
        </div>

        <div className="card p-4.5 flex items-center gap-4 bg-gradient-to-br from-amber-500/5 to-yellow-500/0 border-amber-100/50 dark:border-amber-950/40">
          <div className="w-12 h-12 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-100 dark:border-amber-900/30 flex items-center justify-center text-amber-600 dark:text-amber-400">
            <Zap className="w-6 h-6" />
          </div>
          <div>
            <div className="text-2xl font-black text-slate-800 dark:text-slate-100">{averageAccuracy}%</div>
            <div className="text-xs font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider">Rata-rata Akurasi</div>
          </div>
        </div>
      </div>

      {/* Grouping Tab Controls */}
      <div className="flex bg-slate-100 dark:bg-slate-950 p-1.5 rounded-2xl gap-1">
        <button
          onClick={() => {
            playClick();
            setViewMode('global');
          }}
          className={`flex-1 py-3 text-center rounded-xl font-bold text-xs sm:text-sm cursor-pointer transition-all flex items-center justify-center gap-1.5 ${
            viewMode === 'global'
              ? 'bg-white dark:bg-slate-900 shadow-sm text-slate-850 dark:text-slate-100 border border-slate-200/50 dark:border-slate-800/50'
              : 'text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-300'
          }`}
        >
          <Trophy className="w-4 h-4 shrink-0 text-amber-500" />
          Semua Peringkat
        </button>
        <button
          onClick={() => {
            playClick();
            setViewMode('by_category');
          }}
          className={`flex-1 py-3 text-center rounded-xl font-bold text-xs sm:text-sm cursor-pointer transition-all flex items-center justify-center gap-1.5 ${
            viewMode === 'by_category'
              ? 'bg-white dark:bg-slate-900 shadow-sm text-slate-850 dark:text-slate-100 border border-slate-200/50 dark:border-slate-800/50'
              : 'text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-300'
          }`}
        >
          <Folder className="w-4 h-4 shrink-0 text-indigo-500" />
          Per Kategori
        </button>
        <button
          onClick={() => {
            playClick();
            setViewMode('by_quiz');
          }}
          className={`flex-1 py-3 text-center rounded-xl font-bold text-xs sm:text-sm cursor-pointer transition-all flex items-center justify-center gap-1.5 ${
            viewMode === 'by_quiz'
              ? 'bg-white dark:bg-slate-900 shadow-sm text-slate-850 dark:text-slate-100 border border-slate-200/50 dark:border-slate-800/50'
              : 'text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-300'
          }`}
        >
          <BookOpen className="w-4 h-4 shrink-0 text-emerald-500" />
          Per Kuis
        </button>
      </div>

      {/* Search Bar */}
      <div className="relative">
        <Search className="absolute left-4 top-3.5 h-5 w-5 text-slate-400 dark:text-slate-500" />
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder={
            viewMode === 'global' 
              ? "Cari nickname siswa atau topik kuis..." 
              : viewMode === 'by_category' 
              ? "Cari nama kategori, nickname siswa, atau kuis..." 
              : "Cari judul kuis, kategori, atau nama siswa..."
          }
          className="w-full pl-11 pr-4 py-3.5 rounded-2xl border border-slate-200/80 dark:border-slate-800/80 focus:outline-none focus:ring-4 focus:ring-indigo-500/10 focus:border-indigo-500 bg-white dark:bg-slate-900 shadow-sm font-semibold text-slate-700 dark:text-slate-200 placeholder-slate-400 dark:placeholder-slate-500"
        />
      </div>

      {/* Leaderboard Lists */}
      {error && (
        <div className="card p-8 text-center bg-rose-50/50 border-rose-100 text-rose-600 space-y-3">
          <p className="font-semibold">{error}</p>
          <button
            onClick={fetchLeaderboard}
            className="btn-blue px-4 py-2 text-xs rounded-lg cursor-pointer"
          >
            Coba Lagi
          </button>
        </div>
      )}

      {!error && loading && items.length === 0 && (
        <div className="space-y-3">
          {[...Array(5)].map((_, idx) => (
            <div key={idx} className="h-20 w-full bg-slate-50 dark:bg-slate-900 border border-slate-100 dark:border-slate-800 rounded-2xl animate-pulse" />
          ))}
        </div>
      )}

      {!error && !loading && filteredItems.length === 0 && (
        <div className="card p-12 text-center text-slate-500 dark:text-slate-400 space-y-3">
          <div className="w-12 h-12 bg-slate-50 dark:bg-slate-900 border border-slate-100 dark:border-slate-800 rounded-full flex items-center justify-center mx-auto text-slate-400 dark:text-slate-500">
            <Search className="w-6 h-6" />
          </div>
          <p className="font-bold text-slate-700 dark:text-slate-300">Skor papan peringkat tidak ditemukan</p>
          <p className="text-sm font-medium text-slate-400">Silakan masukkan kata kunci pencarian yang lain</p>
        </div>
      )}

      {/* Global List View */}
      {!error && filteredItems.length > 0 && viewMode === 'global' && (
        <div className="space-y-3">
          <AnimatePresence mode="popLayout">
            {filteredItems.map((item, index) => renderLeaderboardItem(item, index, true))}
          </AnimatePresence>
        </div>
      )}

      {/* Grouped by Category View */}
      {!error && filteredItems.length > 0 && viewMode === 'by_category' && (
        <div className="space-y-5">
          {Object.keys(groupedByCategory).sort().map((categoryName) => {
            const categoryItems = groupedByCategory[categoryName];
            const isCollapsed = expandedGroups[`cat_${categoryName}`] === true; // we toggle true for collapsed
            
            return (
              <div 
                key={categoryName} 
                className="bg-slate-50/40 dark:bg-slate-900/10 border border-slate-100 dark:border-slate-800/80 rounded-3xl p-5 shadow-sm space-y-4"
              >
                {/* Category Header */}
                <div 
                  onClick={() => toggleGroup(`cat_${categoryName}`)}
                  className="flex items-center justify-between cursor-pointer select-none pb-2 border-b border-slate-100 dark:border-slate-850"
                >
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-indigo-50 dark:bg-indigo-950/50 text-indigo-600 dark:text-indigo-400 flex items-center justify-center border border-indigo-100 dark:border-indigo-900/30">
                      <Folder className="w-5 h-5" />
                    </div>
                    <div>
                      <h3 className="font-black text-slate-800 dark:text-slate-100 text-lg uppercase tracking-wider">
                        {categoryName}
                      </h3>
                      <p className="text-xs text-slate-400 font-semibold">
                        Kategori tagged • {categoryItems.length} skor terdaftar
                      </p>
                    </div>
                  </div>
                  
                  <div className="flex items-center gap-3">
                    <span className="text-[10px] font-black text-indigo-600 bg-indigo-50 dark:bg-indigo-950 px-2.5 py-1 rounded-full uppercase tracking-wider">
                      {categoryItems.length} Peserta
                    </span>
                    {isCollapsed ? (
                      <ChevronDown className="w-5 h-5 text-slate-400" />
                    ) : (
                      <ChevronUp className="w-5 h-5 text-indigo-500" />
                    )}
                  </div>
                </div>

                {/* Category Sub-items */}
                {!isCollapsed && (
                  <div className="space-y-2.5 pt-1">
                    <AnimatePresence mode="popLayout">
                      {categoryItems.map((item, index) => renderLeaderboardItem(item, index, true))}
                    </AnimatePresence>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Grouped by Quiz View */}
      {!error && filteredItems.length > 0 && viewMode === 'by_quiz' && (
        <div className="space-y-5">
          {Object.keys(groupedByQuiz).sort().map((quizTitle) => {
            const quizItems = groupedByQuiz[quizTitle];
            const isCollapsed = expandedGroups[`quiz_${quizTitle}`] === true;
            const categoryLabel = quizItems[0]?.category || 'General';
            
            return (
              <div 
                key={quizTitle} 
                className="bg-slate-50/40 dark:bg-slate-900/10 border border-slate-100 dark:border-slate-800/80 rounded-3xl p-5 shadow-sm space-y-4"
              >
                {/* Quiz Header */}
                <div 
                  onClick={() => toggleGroup(`quiz_${quizTitle}`)}
                  className="flex items-center justify-between cursor-pointer select-none pb-2 border-b border-slate-100 dark:border-slate-850"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-10 h-10 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 dark:text-emerald-400 flex items-center justify-center border border-emerald-100 dark:border-emerald-900/30 shrink-0">
                      <BookOpen className="w-5 h-5" />
                    </div>
                    <div className="min-w-0">
                      <h3 className="font-extrabold text-slate-800 dark:text-slate-100 text-base truncate pr-2">
                        {quizTitle}
                      </h3>
                      <div className="flex items-center gap-2 mt-0.5 flex-wrap text-[10px] font-black uppercase tracking-wider">
                        <span className="text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/40 px-1.5 py-0.5 rounded border border-emerald-100 dark:border-emerald-900/20">
                          {categoryLabel}
                        </span>
                        <span className="text-slate-400">
                          • {quizItems.length} percobaan kuis
                        </span>
                      </div>
                    </div>
                  </div>
                  
                  <div className="flex items-center gap-3 shrink-0">
                    <span className="text-[10px] font-black text-emerald-600 bg-emerald-50 dark:bg-emerald-950 px-2.5 py-1 rounded-full uppercase tracking-wider">
                      {quizItems.length} Peserta
                    </span>
                    {isCollapsed ? (
                      <ChevronDown className="w-5 h-5 text-slate-400" />
                    ) : (
                      <ChevronUp className="w-5 h-5 text-emerald-500" />
                    )}
                  </div>
                </div>

                {/* Quiz Sub-items */}
                {!isCollapsed && (
                  <div className="space-y-2.5 pt-1">
                    <AnimatePresence mode="popLayout">
                      {quizItems.map((item, index) => renderLeaderboardItem(item, index, false))}
                    </AnimatePresence>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
