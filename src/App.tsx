import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Brain, HelpCircle, History, Sparkles, PlusCircle, Trophy, Sun, Moon, Heart, User, Flame, LayoutDashboard, BookOpen, Users, Dna } from 'lucide-react';
import { ref, onValue, set, onDisconnect, serverTimestamp } from 'firebase/database';
import { rtdb } from './lib/firebase.ts';
import LoginScreen from './components/LoginScreen.tsx';
import Dashboard from './components/Dashboard.tsx';
import ChooseQuiz from './components/ChooseQuiz.tsx';
import NewQuizForm from './components/NewQuizForm.tsx';
import QuizPlayer from './components/QuizPlayer.tsx';
import HistoryList from './components/HistoryList.tsx';
import Leaderboard from './components/Leaderboard.tsx';
import EditQuizForm from './components/EditQuizForm.tsx';
import StudentsAnalytics from './components/StudentsAnalytics.tsx';
import KnowledgeGenome from './components/KnowledgeGenome.tsx';

import { Quiz } from './types.ts';
import { getStreak, recordQuizCompletion } from './utils/streak.ts';
import { playClick } from './lib/audio.ts';

export default function App() {
  const [activeTab, setActiveTab] = useState<'dashboard' | 'choose_quiz' | 'new_quiz' | 'history' | 'quiz_player' | 'leaderboard' | 'edit_quiz' | 'students' | 'knowledge_genome'>('dashboard');
  const [selectedQuiz, setSelectedQuiz] = useState<Quiz | null>(null);
  const [editingQuizId, setEditingQuizId] = useState<number | null>(null);
  const [loadingQuiz, setLoadingQuiz] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [streakCount, setStreakCount] = useState<number>(0);

  const [nickname, setNickname] = useState<string>(() => {
    return localStorage.getItem('kuisin_nickname') || '';
  });

  const [userRole, setUserRole] = useState<'user' | 'admin'>(() => {
    return (localStorage.getItem('kuisin_user_role') as 'user' | 'admin') || 'user';
  });

  useEffect(() => {
    localStorage.setItem('kuisin_user_role', userRole);
  }, [userRole]);

  const [theme, setTheme] = useState<'light' | 'dark' | 'pink'>(() => {
    const saved = localStorage.getItem('kuisin_theme');
    if (saved === 'light' || saved === 'dark' || saved === 'pink') {
      return saved as 'light' | 'dark' | 'pink';
    }
    const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
    return prefersDark ? 'dark' : 'light';
  });

  useEffect(() => {
    localStorage.setItem('kuisin_theme', theme);
    const root = document.documentElement;
    root.classList.remove('light', 'dark', 'pink');
    root.classList.add(theme);

    // Keep tailwind's dark: selector compatibility
    if (theme === 'dark') {
      root.classList.add('dark');
    }
  }, [theme]);

  useEffect(() => {
    localStorage.setItem('kuisin_nickname', nickname);
    
    if (nickname) {
      const userStatusRef = ref(rtdb, `status/${nickname}`);
      
      set(userStatusRef, {
        state: 'online',
        last_changed: serverTimestamp(),
      });
      
      onDisconnect(userStatusRef).set({
        state: 'offline',
        last_changed: serverTimestamp(),
      });
    }
  }, [nickname]);

  // Profile Edit States
  const [showProfileModal, setShowProfileModal] = useState(false);
  const [profileFullname, setProfileFullname] = useState('');
  const [profileEmail, setProfileEmail] = useState('');
  const [profileKelas, setProfileKelas] = useState('');
  const [profileSekolah, setProfileSekolah] = useState('');
  const [profileAvatar, setProfileAvatar] = useState('🤖');
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileError, setProfileError] = useState<string | null>(null);
  const [profileSuccess, setProfileSuccess] = useState(false);

  const predefinedAvatars = ['🤖', '🦁', '🐱', '🦊', '🐼', '🚀', '🌟', '🎨'];

  // Fetch student profile details from DB
  const fetchStudentProfile = async () => {
    if (!nickname || userRole === 'admin') return;
    try {
      const response = await fetch(`/api/students/${encodeURIComponent(nickname)}`);
      if (response.ok) {
        const data = await response.json();
        setProfileFullname(data.fullname || '');
        setProfileEmail(data.email || '');
        setProfileKelas(data.kelas || '');
        setProfileSekolah(data.sekolah || '');
        
        // Update localStorage to keep in sync
        if (data.fullname) localStorage.setItem(`student_fullname_${nickname}`, data.fullname);
        if (data.kelas) localStorage.setItem(`student_kelas_${nickname}`, data.kelas);
        if (data.sekolah) localStorage.setItem(`student_sekolah_${nickname}`, data.sekolah);
      } else {
        // Use local values as fallback
        setProfileFullname(localStorage.getItem(`student_fullname_${nickname}`) || '');
        setProfileKelas(localStorage.getItem(`student_kelas_${nickname}`) || '');
        setProfileSekolah(localStorage.getItem(`student_sekolah_${nickname}`) || '');
      }
    } catch (err) {
      console.error("Gagal mengambil data profil siswa dari DB:", err);
      // Fallback
      setProfileFullname(localStorage.getItem(`student_fullname_${nickname}`) || '');
      setProfileKelas(localStorage.getItem(`student_kelas_${nickname}`) || '');
      setProfileSekolah(localStorage.getItem(`student_sekolah_${nickname}`) || '');
    }
  };

  useEffect(() => {
    fetchStudentProfile();
  }, [nickname, userRole]);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    setProfileError(null);
    try {
      const response = await fetch('/api/students/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          nickname,
          fullname: profileFullname,
          email: profileEmail,
          kelas: profileKelas,
          sekolah: profileSekolah,
          avatar: profileAvatar
        })
      });
      if (!response.ok) throw new Error('Gagal menyimpan profil.');
      
      // Sync local storage
      localStorage.setItem(`student_fullname_${nickname}`, profileFullname);
      localStorage.setItem(`student_kelas_${nickname}`, profileKelas);
      localStorage.setItem(`student_sekolah_${nickname}`, profileSekolah);
      localStorage.setItem(`student_avatar_${nickname}`, profileAvatar);
      
      setShowProfileModal(false);
      setProfileSuccess(true);
      setTimeout(() => setProfileSuccess(false), 3000);
    } catch (err: any) {
      setProfileError(err.message || 'Terjadi kesalahan.');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleQuizGenerated = (quiz: Quiz) => {
    setSelectedQuiz(quiz);
    setActiveTab('quiz_player');
  };

  const handleSelectQuiz = async (id: number) => {
    setLoadingQuiz(true);
    setError(null);
    try {
      const response = await fetch(`/api/quizzes/${id}`);
      if (!response.ok) {
        throw new Error("We're having trouble connecting. Please try again in a moment.");
      }
      const data = await response.json();
      setSelectedQuiz(data);
      setActiveTab('quiz_player');
    } catch (err: any) {
      console.error(err);
      setError(err.message || "We're having trouble connecting. Please try again in a moment.");
    } finally {
      setLoadingQuiz(false);
    }
  };

  useEffect(() => {
    // Load existing streak on mount
    setStreakCount(getStreak());

    const params = new URLSearchParams(window.location.search);
    const quizIdStr = params.get('quizId');
    if (quizIdStr) {
      const qId = parseInt(quizIdStr, 10);
      if (!isNaN(qId)) {
        handleSelectQuiz(qId);
      }
    }
  }, []);

  const handleQuizCompleted = (score: number) => {
    if (selectedQuiz) {
      setSelectedQuiz({
        ...selectedQuiz,
        score
      });
    }
    // Update daily streak
    const newStreak = recordQuizCompletion();
    setStreakCount(newStreak);
  };

  const handlePlayerBack = () => {
    setSelectedQuiz(null);
    setActiveTab('history');
  };

  if (!nickname) {
    return (
      <LoginScreen
        onLogin={(user, role) => {
          setNickname(user);
          setUserRole(role);
        }}
      />
    );
  }

  return (
    <div className="min-h-screen bg-[var(--bg-app)] flex flex-col font-sans text-[var(--text-main)] antialiased selection:bg-pink-100 selection:text-pink-900 transition-colors duration-300">
      {/* Elegant Nav Bar */}
      <header id="app-header" className="sticky top-0 z-50 bg-[var(--card-bg)]/80 backdrop-blur-md border-b border-[var(--card-border)] shadow-sm transition-colors duration-300">
        <div className="max-w-5xl mx-auto px-4 h-16 flex items-center justify-between">
          
          {/* Logo / Brand */}
          <div
            onClick={() => {
              playClick();
              setSelectedQuiz(null);
              setActiveTab('dashboard');
            }}
            className="flex items-center gap-2.5 cursor-pointer group"
          >
            <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-blue-600 to-blue-500 text-white flex items-center justify-center shadow-md shadow-blue-200 dark:shadow-none group-hover:scale-105 transition duration-200">
              <Brain className="w-5 h-5" />
            </div>
            <div>
              <span className="text-xl font-black text-slate-800 dark:text-white pink:text-pink-950 tracking-tight flex items-center gap-1.5 font-display">
                ScoreUp
                <span className="text-[10px] font-extrabold uppercase bg-blue-100 dark:bg-blue-900/50 text-blue-700 dark:text-blue-300 py-0.5 px-2 rounded-full flex items-center gap-0.5 border border-blue-200 dark:border-blue-800/50">
                  <Sparkles className="w-2.5 h-2.5" />
                  AI
                </span>
              </span>
            </div>
          </div>

          {/* Navigation & Theme Toggle */}
          <div className="flex items-center gap-2.5 sm:gap-4">
            <nav className="flex items-center gap-1">
              <button
                onClick={() => {
                  playClick();
                  setSelectedQuiz(null);
                  setActiveTab('dashboard');
                }}
                className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-sm font-semibold transition duration-150 cursor-pointer ${
                  activeTab === 'dashboard'
                    ? 'bg-blue-600 text-white shadow-md shadow-blue-100 dark:shadow-none'
                    : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800/70'
                }`}
              >
                <LayoutDashboard className="w-4 h-4" />
                <span className="hidden md:inline">Dashboard</span>
              </button>
              <button
                onClick={() => {
                  playClick();
                  setSelectedQuiz(null);
                  setActiveTab('choose_quiz');
                }}
                className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-sm font-semibold transition duration-150 cursor-pointer ${
                  activeTab === 'choose_quiz'
                    ? 'bg-blue-600 text-white shadow-md shadow-blue-100 dark:shadow-none'
                    : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800/70'
                }`}
              >
                <BookOpen className="w-4 h-4" />
                <span className="hidden md:inline">Pilih Kuis</span>
              </button>
              {userRole === 'admin' && (
                <button
                  onClick={() => {
                    playClick();
                    setSelectedQuiz(null);
                    setActiveTab('students');
                  }}
                  className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-sm font-semibold transition duration-150 cursor-pointer ${
                    activeTab === 'students'
                      ? 'bg-blue-600 text-white shadow-md shadow-blue-100 dark:shadow-none'
                      : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800/70'
                  }`}
                >
                  <Users className="w-4 h-4" />
                  <span className="hidden md:inline">Siswa</span>
                </button>
              )}
              {userRole === 'admin' && (
                <button
                  onClick={() => {
                    playClick();
                    setSelectedQuiz(null);
                    setActiveTab('new_quiz');
                  }}
                  className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-sm font-semibold transition duration-150 cursor-pointer ${
                    activeTab === 'new_quiz'
                      ? 'bg-blue-600 text-white shadow-md shadow-blue-100 dark:shadow-none'
                      : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800/70'
                  }`}
                >
                  <PlusCircle className="w-4 h-4" />
                  <span className="hidden md:inline">Kuis AI</span>
                </button>
              )}
              <button
                onClick={() => {
                  playClick();
                  setSelectedQuiz(null);
                  setActiveTab('leaderboard');
                }}
                className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-sm font-semibold transition duration-150 cursor-pointer ${
                  activeTab === 'leaderboard'
                    ? 'bg-blue-600 text-white shadow-md shadow-blue-100 dark:shadow-none'
                    : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800/70'
                }`}
              >
                <Trophy className="w-4 h-4" />
                <span className="hidden md:inline">Leaderboard</span>
              </button>
              <button
                onClick={() => {
                  playClick();
                  setSelectedQuiz(null);
                  setActiveTab('knowledge_genome');
                }}
                className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-sm font-semibold transition duration-150 cursor-pointer ${
                  activeTab === 'knowledge_genome'
                    ? 'bg-blue-600 text-white shadow-md shadow-blue-100 dark:shadow-none'
                    : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800/70'
                }`}
              >
                <Dna className="w-4 h-4" />
                <span className="hidden md:inline">Peta Genom</span>
              </button>
            </nav>

            <div className="w-[1px] h-6 bg-slate-200 dark:bg-slate-800/80 hidden xs:block" />

            {/* Daily Streak Counter */}
            <div 
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl border transition-all duration-300 shadow-sm"
              style={{
                background: streakCount > 0 
                  ? 'linear-gradient(135deg, rgba(249, 115, 22, 0.1) 0%, rgba(239, 68, 68, 0.1) 100%)' 
                  : 'var(--card-bg)',
                borderColor: streakCount > 0 
                  ? 'rgba(249, 115, 22, 0.3)' 
                  : 'rgba(148, 163, 184, 0.2)'
              }}
              title={
                streakCount > 0 
                  ? `${streakCount} Day Study Streak! Complete at least one quiz every day to keep it hot 🔥` 
                  : 'Daily Streak: 0 days. Complete a quiz to start your study streak! ⚡'
              }
            >
              <Flame 
                className={`w-4 h-4 shrink-0 transition-transform duration-500 ${
                  streakCount > 0 
                    ? 'text-orange-500 fill-orange-500 animate-bounce' 
                    : 'text-slate-400 dark:text-slate-500'
                }`} 
              />
              <span className={`text-xs font-black tracking-tight ${
                streakCount > 0 
                  ? 'text-orange-600 dark:text-orange-400' 
                  : 'text-slate-500 dark:text-slate-400'
              }`}>
                {streakCount}
                <span className="hidden sm:inline ml-1 font-bold">
                  {streakCount === 1 ? 'day' : 'days'} streak
                </span>
              </span>
            </div>

            <div className="w-[1px] h-6 bg-slate-200 dark:bg-slate-800/80 hidden xs:block" />

            {/* Profile Pill & Switch User */}
            <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200/50 dark:border-slate-800/50 text-xs shadow-sm">
              <span className={`text-[9px] font-black tracking-wider uppercase px-1.5 py-0.5 rounded shrink-0 ${
                userRole === 'admin' 
                  ? 'bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-400 border border-amber-200/20' 
                  : 'bg-blue-100 dark:bg-blue-950/60 text-blue-700 dark:text-blue-400 border border-blue-200/20'
              }`}>
                {userRole === 'admin' ? '👑 Admin' : '🧑‍🎓 Siswa'}
              </span>
              <span className="font-extrabold text-slate-700 dark:text-slate-200 max-w-[80px] sm:max-w-[120px] truncate" title={nickname}>
                {nickname}
              </span>
              {nickname.trim().toLowerCase() === 'mrx01011@gmail.com' && (
                <button 
                  onClick={() => {
                    playClick();
                    setUserRole(prev => prev === 'admin' ? 'user' : 'admin');
                  }}
                  className="text-[9px] font-black text-blue-600 dark:text-blue-400 hover:underline cursor-pointer ml-1 hover:scale-105 transition shrink-0"
                  title="Ganti Mode (User / Admin)"
                >
                  Tukar Mode
                </button>
              )}
              <button 
                onClick={() => {
                  playClick();
                  setNickname('');
                  localStorage.removeItem('kuisin_nickname');
                  localStorage.removeItem('kuisin_user_role');
                  setSelectedQuiz(null);
                  setActiveTab('dashboard');
                }}
                className="ml-1 text-[10px] font-black text-rose-500 hover:text-rose-600 transition cursor-pointer shrink-0 border border-rose-200/30 dark:border-rose-900/30 px-1.5 py-0.5 rounded"
                title="Keluar / Logout"
              >
                Keluar
              </button>
            </div>

            <div className="w-[1px] h-6 bg-slate-200 dark:bg-slate-800/80 hidden xs:block" />

            <button
              onClick={() => {
                playClick();
                setTheme(prev => prev === 'light' ? 'dark' : prev === 'dark' ? 'pink' : 'light');
              }}
              className="p-2 rounded-xl text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800/70 transition-colors duration-150 cursor-pointer border border-transparent hover:border-slate-200/40 dark:hover:border-slate-800/50 flex items-center justify-center shrink-0"
              aria-label="Toggle Theme"
              title={`Toggle Theme (Current: ${theme})`}
            >
              {theme === 'light' && (
                <Sun className="w-4.5 h-4.5 text-amber-500" />
              )}
              {theme === 'dark' && (
                <Moon className="w-4.5 h-4.5 text-indigo-400 animate-pulse" />
              )}
              {theme === 'pink' && (
                <Heart className="w-4.5 h-4.5 text-pink-500 fill-pink-500 animate-pulse" />
              )}
            </button>
          </div>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="flex-grow py-4 overflow-hidden">
        <AnimatePresence mode="wait">
          {loadingQuiz ? (
            <motion.div
              key="loading"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="max-w-3xl mx-auto px-4 py-20 text-center flex flex-col items-center justify-center"
            >
              <div className="w-12 h-12 border-4 border-blue-100 border-t-blue-600 rounded-full animate-spin mb-4"></div>
              <p className="text-base font-medium text-slate-500">Loading quiz details...</p>
            </motion.div>
          ) : error ? (
            <motion.div
              key="error"
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="max-w-md mx-auto px-4 py-16 text-center space-y-4"
            >
              <div className="bg-red-50 border border-red-100 rounded-2xl p-6">
                <p className="text-sm font-semibold text-red-700 leading-relaxed">{error}</p>
                <button
                  onClick={() => setError(null)}
                  className="mt-4 bg-slate-200 hover:bg-slate-300 text-slate-800 font-bold py-2 px-5 rounded-xl text-xs transition duration-150 cursor-pointer"
                >
                  Clear Error
                </button>
              </div>
            </motion.div>
          ) : (
            <motion.div
              key={activeTab}
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              transition={{ duration: 0.2, ease: "easeInOut" }}
            >
              {activeTab === 'dashboard' && (
                <Dashboard
                  nickname={nickname}
                  streakCount={streakCount}
                  userRole={userRole}
                  onNavigate={(tab) => {
                    setSelectedQuiz(null);
                    setActiveTab(tab);
                  }}
                  onSelectQuiz={handleSelectQuiz}
                  onEditProfile={() => setShowProfileModal(true)}
                />
              )}
              {activeTab === 'choose_quiz' && (
                <ChooseQuiz
                  onSelectQuiz={handleSelectQuiz}
                  onCreateNew={() => {
                    setSelectedQuiz(null);
                    setActiveTab('new_quiz');
                  }}
                  onEditQuiz={(id) => {
                    setEditingQuizId(id);
                    setActiveTab('edit_quiz');
                  }}
                  nickname={nickname}
                  userRole={userRole}
                />
              )}
              {activeTab === 'new_quiz' && (
                <NewQuizForm
                  onQuizGenerated={handleQuizGenerated}
                  onNavigateToHistory={() => setActiveTab('choose_quiz')}
                  nickname={nickname}
                  onNicknameChange={setNickname}
                />
              )}
              {activeTab === 'edit_quiz' && editingQuizId && (
                <EditQuizForm
                  quizId={editingQuizId}
                  onCancel={() => {
                    setEditingQuizId(null);
                    setActiveTab('choose_quiz');
                  }}
                  onSave={() => {
                    setEditingQuizId(null);
                    setActiveTab('choose_quiz');
                  }}
                />
              )}
              {activeTab === 'students' && (
                <StudentsAnalytics />
              )}
              {activeTab === 'history' && (
                <HistoryList
                  onSelectQuiz={handleSelectQuiz}
                  onCreateNew={() => setActiveTab('new_quiz')}
                />
              )}
              {activeTab === 'quiz_player' && selectedQuiz && (
                <QuizPlayer
                  quiz={selectedQuiz}
                  onComplete={handleQuizCompleted}
                  onBack={handlePlayerBack}
                  nickname={nickname}
                  onNicknameChange={setNickname}
                />
              )}
              {activeTab === 'leaderboard' && (
                <Leaderboard userRole={userRole} />
              )}
              {activeTab === 'knowledge_genome' && (
                <KnowledgeGenome 
                  nickname={nickname} 
                  onBack={() => setActiveTab('dashboard')} 
                />
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      {/* Footer */}
      <footer className="bg-white dark:bg-slate-900 border-t border-slate-100 dark:border-slate-800 py-6 mt-12 text-center text-xs font-semibold text-slate-400 dark:text-slate-500 transition-colors duration-300">
        <div className="max-w-5xl mx-auto px-4 flex flex-col sm:flex-row items-center justify-between gap-2.5">
          <span>ScoreUp — AI-powered study quiz builder</span>
          <span>© 2026 ScoreUp. Powered by Gemini.</span>
        </div>
      </footer>

      {/* Profile Edit Modal */}
      <AnimatePresence>
        {showProfileModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="bg-white dark:bg-slate-900 rounded-3xl p-6 sm:p-8 w-full max-w-lg shadow-2xl border border-slate-200 dark:border-slate-800"
            >
              <h2 className="text-xl font-black mb-6 text-slate-800 dark:text-white">Edit Profil</h2>
              {profileError && <p className="text-xs text-rose-500 mb-4 font-bold">{profileError}</p>}
              
              <div className="mb-6 flex flex-col items-center gap-3">
                <div className="text-5xl">{profileAvatar}</div>
                <div className="flex gap-2 flex-wrap justify-center">
                  {predefinedAvatars.map(avatar => (
                    <button key={avatar} type="button" onClick={() => setProfileAvatar(avatar)} className={`text-2xl p-2 rounded-xl ${profileAvatar === avatar ? 'bg-blue-100 dark:bg-blue-900' : 'hover:bg-slate-100 dark:hover:bg-slate-800'}`}>{avatar}</button>
                  ))}
                  <button type="button" onClick={() => setProfileAvatar('✨')} className="text-2xl p-2 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800" title="Generate AI Avatar">✨</button>
                </div>
              </div>

              <form onSubmit={handleSaveProfile} className="space-y-4">
                <input type="text" value={profileFullname} onChange={e => setProfileFullname(e.target.value)} placeholder="Nama Lengkap" className="w-full p-3 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm font-semibold" />
                <input type="email" value={profileEmail} onChange={e => setProfileEmail(e.target.value)} placeholder="Email" className="w-full p-3 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm font-semibold" />
                <input type="text" value={profileKelas} onChange={e => setProfileKelas(e.target.value)} placeholder="Kelas" className="w-full p-3 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm font-semibold" />
                <input type="text" value={profileSekolah} onChange={e => setProfileSekolah(e.target.value)} placeholder="Sekolah" className="w-full p-3 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm font-semibold" />
                <div className="flex gap-3 pt-4">
                  <button type="button" onClick={() => setShowProfileModal(false)} className="px-4 py-2 text-xs font-bold text-slate-500 bg-slate-100 rounded-xl cursor-pointer">Batal</button>
                  <button type="submit" disabled={savingProfile} className="flex-grow px-4 py-2 text-xs font-bold text-white bg-blue-600 rounded-xl cursor-pointer disabled:bg-blue-400">
                    {savingProfile ? 'Menyimpan...' : 'Simpan'}
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

    </div>
  );
}
