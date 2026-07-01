import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Check, X, AlertCircle, ArrowRight, ArrowLeft, RotateCcw, Award, CheckCircle, HelpCircle, Clock, Share2, Copy, ExternalLink, Camera, Heart, BookOpen } from 'lucide-react';
import confetti from 'canvas-confetti';
import { playClick, playCorrect, playIncorrect, playSuccess, playFail } from '../lib/audio';
import { Quiz, Question } from '../types.ts';
import { calculateQuizGrade } from '../lib/gradeUtils';

interface QuizPlayerProps {
  quiz: Quiz;
  onComplete: (score: number) => void;
  onBack: () => void;
  nickname: string;
  onNicknameChange: (name: string) => void;
}

export default function QuizPlayer({ quiz, onComplete, onBack, nickname, onNicknameChange }: QuizPlayerProps) {
  const [mode, setMode] = useState<'latihan' | 'ujian' | 'marathon' | 'survival' | null>(() => {
    if (quiz.score !== null && quiz.score !== undefined) {
      return 'latihan';
    }
    return null;
  });
  const [lives, setLives] = useState<number>(3);
  const [marathonTimeLeft, setMarathonTimeLeft] = useState<number>(120);
  const [survivalDied, setSurvivalDied] = useState<boolean>(false);

  const [currentIndex, setCurrentIndex] = useState(0);
  const [selectedOption, setSelectedOption] = useState<number | null>(null);
  const [isLocked, setIsLocked] = useState(false);
  const [currentScore, setCurrentScore] = useState(quiz.score !== null && quiz.score !== undefined ? quiz.score : 0);
  const [userAnswers, setUserAnswers] = useState<number[]>([]);
  const [isFinished, setIsFinished] = useState(quiz.score !== null && quiz.score !== undefined);
  const [savingScore, setSavingScore] = useState(false);
  const [timeLeft, setTimeLeft] = useState(35);
  const [submittingName, setSubmittingName] = useState(false);
  const [hasSubmittedName, setHasSubmittedName] = useState(false);
  const [copied, setCopied] = useState(false);
  const [showShareModal, setShowShareModal] = useState(false);
  const [copiedText, setCopiedText] = useState(false);
  const [startTime, setStartTime] = useState<number>(Date.now());
  const [timeTaken, setTimeTaken] = useState<number>(0);

  // Setup options and dynamic shuffled questions pool
  const [selectedMode, setSelectedMode] = useState<'latihan' | 'ujian' | 'marathon' | 'survival'>('latihan');
  const [selectedCount, setSelectedCount] = useState<number>(10);
  const [activeQuestions, setActiveQuestions] = useState<Question[]>(() => quiz.questions || []);

  const totalQuestions = activeQuestions.length > 0 ? activeQuestions.length : (quiz.total || quiz.questions?.length || 0);
  const scorePercentage = totalQuestions > 0 ? Math.round((currentScore / totalQuestions) * 100) : 0;
  const finalGradeResult = calculateQuizGrade(currentScore, totalQuestions, timeTaken, mode);

  // Trigger celebration on high score completion
  useEffect(() => {
    if (isFinished && scorePercentage >= 70 && !survivalDied) {
      // Trigger main confetti burst
      confetti({
        particleCount: 120,
        spread: 80,
        origin: { y: 0.6 }
      });

      // If perfect score, trigger extra playful multi-bursts
      if (scorePercentage === 100) {
        const duration = 2.5 * 1000;
        const end = Date.now() + duration;

        const interval = setInterval(() => {
          if (Date.now() > end) {
            return clearInterval(interval);
          }

          confetti({
            startVelocity: 25,
            spread: 180,
            ticks: 60,
            origin: {
              x: Math.random() * 0.6 + 0.2,
              y: Math.random() * 0.4 + 0.2
            }
          });
        }, 250);

        return () => clearInterval(interval);
      }
    }
  }, [isFinished, scorePercentage, survivalDied]);

  // Initialize marathon timer when Marathon Mode is chosen
  useEffect(() => {
    if (mode === 'marathon') {
      setMarathonTimeLeft(totalQuestions * 15);
    } else if (mode === 'survival') {
      setLives(3);
    }
  }, [mode, totalQuestions]);

  // Reset player when a new quiz is loaded
  useEffect(() => {
    const finishState = quiz.score !== null && quiz.score !== undefined;
    setIsFinished(finishState);
    if (finishState) {
      setMode('latihan');
      setActiveQuestions([]);
      setCurrentScore(quiz.score !== null && quiz.score !== undefined ? quiz.score : 0);
    } else {
      setMode(null);
      // Determine default question count choice based on available pool size
      const options = [15, 25, 50].filter(c => c <= (quiz.questions?.length || 0));
      const defaultCount = options.includes(15) ? 15 : (options.length > 0 ? options[options.length - 1] : (quiz.questions?.length || 0));
      setSelectedCount(defaultCount);
      setActiveQuestions(quiz.questions || []);
    }
    
    setCurrentIndex(0);
    setSelectedOption(null);
    setIsLocked(false);
    setUserAnswers([]);
    setTimeLeft(35);
    setHasSubmittedName(false);
    setCopied(false);
    setSurvivalDied(false);
    setLives(3);
  }, [quiz]);

  const handleStartQuiz = () => {
    playClick();
    
    // Fisher-Yates random shuffle helper
    const shuffleArray = <T,>(array: T[]): T[] => {
      const arr = [...array];
      for (let i = arr.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [arr[i], arr[j]] = [arr[j], arr[i]];
      }
      return arr;
    };
    
    const shuffled = shuffleArray(quiz.questions || []);
    const sliced = shuffled.slice(0, selectedCount);
    setActiveQuestions(sliced);
    
    setMode(selectedMode);
    setCurrentIndex(0);
    setSelectedOption(null);
    setIsLocked(false);
    setCurrentScore(0);
    setUserAnswers([]);
    setIsFinished(false);
    setStartTime(Date.now());
    setTimeTaken(0);
    setSurvivalDied(false);
    setLives(3);
  };

  const handleTimeOut = () => {
    if (isLocked) return;
    playIncorrect();
    setSelectedOption(-1);
    setIsLocked(true);
    setUserAnswers((prev) => [...prev, -1]);

    if (mode === 'survival') {
      setLives((prev) => {
        const nextLives = prev - 1;
        if (nextLives <= 0) {
          setSurvivalDied(true);
          setTimeout(() => {
            handleFinish(currentScore);
          }, 1500);
        }
        return nextLives;
      });
    }
  };

  // Marathon Cumulative Timer Effect
  useEffect(() => {
    if (isFinished || mode !== 'marathon') return;

    const timer = setInterval(() => {
      setMarathonTimeLeft((prev) => {
        if (prev <= 1) {
          clearInterval(timer);
          handleFinish();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [mode, isFinished, currentScore]);

  // Per-question Timer Effect (for Latihan, Ujian, Survival)
  useEffect(() => {
    if (isFinished || isLocked || !mode || mode === 'marathon') return;

    const duration = mode === 'ujian' ? 20 : mode === 'survival' ? 25 : 35;
    setTimeLeft(duration);

    const timer = setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          clearInterval(timer);
          handleTimeOut();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [currentIndex, isLocked, isFinished, mode]);

  const handleOptionSelect = (optionIndex: number) => {
    if (isLocked) return;
    playClick();

    setSelectedOption(optionIndex);
    setIsLocked(true);
    const updatedAnswers = [...userAnswers, optionIndex];
    setUserAnswers(updatedAnswers);

    const activeQuestion = activeQuestions[currentIndex];
    const isCorrect = optionIndex === activeQuestion.correct_index;

    if (isCorrect) {
      playCorrect();
      setCurrentScore((prev) => prev + 1);
    } else {
      playIncorrect();
      if (mode === 'survival') {
        setLives((prev) => {
          const nextLives = prev - 1;
          if (nextLives <= 0) {
            setSurvivalDied(true);
            setTimeout(() => {
              handleFinish(currentScore);
            }, 1500);
          }
          return nextLives;
        });
      }
    }
  };

  const handleNext = () => {
    playClick();
    if (currentIndex + 1 < activeQuestions.length) {
      setCurrentIndex((prev) => prev + 1);
      setSelectedOption(null);
      setIsLocked(false);
    } else {
      handleFinish();
    }
  };

  const handleFinish = async (scoreOverride?: number) => {
    setIsFinished(true);
    setSavingScore(true);
    
    // Calculate final time
    const finalTime = Math.floor((Date.now() - startTime) / 1000);
    setTimeTaken(finalTime);

    const actualScore = scoreOverride !== undefined ? scoreOverride : currentScore;
    const finalPct = Math.round((actualScore / totalQuestions) * 100);
    if (finalPct >= 60 && !survivalDied) {
      playSuccess();
    } else {
      playFail();
    }

    // Calculate weaknesses based on wrong answers (and backfill any unanswered questions if game was cut short)
    const weaknessesList: string[] = [];
    activeQuestions.forEach((q, idx) => {
      const ans = userAnswers[idx];
      if (ans === undefined || ans === -1 || ans !== q.correct_index) {
        weaknessesList.push(q.question);
      }
    });
    const weaknesses = weaknessesList.join(" | ");

    const initialName = nickname.trim() || 'Anonymous';
    try {
      // Send the final score to the server
      await fetch(`/api/quizzes/${quiz.id}/score`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 
          score: actualScore, 
          nickname: initialName, 
          timeTaken: finalTime, 
          weaknesses, 
          total: totalQuestions,
          quizMode: mode || 'latihan'
        })
      });
      onComplete(actualScore);
      setHasSubmittedName(true);
    } catch (err) {
      console.error("Failed to save score:", err);
    } finally {
      setSavingScore(false);
    }
  };

  const handleSaveNickname = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    playClick();
    const finalName = nickname.trim() || 'Anonymous';
    setSubmittingName(true);
    
    const weaknessesList: string[] = [];
    activeQuestions.forEach((q, idx) => {
      const ans = userAnswers[idx];
      if (ans === undefined || ans === -1 || ans !== q.correct_index) {
        weaknessesList.push(q.question);
      }
    });
    const weaknesses = weaknessesList.join(" | ");

    try {
      await fetch(`/api/quizzes/${quiz.id}/score`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 
          score: currentScore, 
          nickname: finalName, 
          timeTaken, 
          weaknesses, 
          total: totalQuestions,
          quizMode: mode || 'latihan'
        })
      });
      localStorage.setItem('kuisin_nickname', finalName);
      setHasSubmittedName(true);
    } catch (err) {
      console.error("Failed to update nickname:", err);
    } finally {
      setSubmittingName(false);
    }
  };

  const handleShareResult = () => {
    playClick();
    setShowShareModal(true);
  };

  const shareUrl = `${window.location.origin}${window.location.pathname}?quizId=${quiz.id}`;
  const shareTextWhatsApp = `Saya berhasil mendapatkan skor *${currentScore}/${totalQuestions}* (${scorePercentage}%) dengan Grade *${finalGradeResult.grade}* dan *${finalGradeResult.points.toLocaleString('id-ID')} Poin Performa* di kuis *"${quiz.title}"*! 🎉\n\nCobain kuisnya di sini untuk menguji pengetahuanmu: ${shareUrl}`;
  const shareTextFacebook = shareUrl;
  const shareTextInstagram = `Skor saya: ${currentScore}/${totalQuestions} (${scorePercentage}%) • Grade: ${finalGradeResult.grade} • Poin: ${finalGradeResult.points.toLocaleString('id-ID')} di kuis "${quiz.title}"! 🎉\n\nMainkan kuis interaktif bertenaga AI di KuisIn! 🧠💻\n\n#KuisIn #AIQuiz #Trivia`;

  const shareToWhatsApp = () => {
    playClick();
    const url = `https://api.whatsapp.com/send?text=${encodeURIComponent(shareTextWhatsApp)}`;
    window.open(url, '_blank');
  };

  const shareToFacebook = () => {
    playClick();
    const url = `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(shareTextFacebook)}`;
    window.open(url, '_blank');
  };

  const copyInstagramCaption = () => {
    playClick();
    navigator.clipboard.writeText(shareTextInstagram).then(() => {
      setCopiedText(true);
      setTimeout(() => setCopiedText(false), 2000);
    });
  };

  const copyGeneralLink = () => {
    playClick();
    navigator.clipboard.writeText(shareUrl).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  };

  const restartQuiz = () => {
    playClick();
    setMode(null);
    setCurrentIndex(0);
    setSelectedOption(null);
    setIsLocked(false);
    setCurrentScore(0);
    setUserAnswers([]);
    setIsFinished(false);
    setTimeLeft(35);
    setStartTime(Date.now());
    setTimeTaken(0);
    setSurvivalDied(false);
    setLives(3);
  };

  const activeQuestion: Question = activeQuestions[currentIndex];

  // Motivational messages
  const getFeedbackMessage = () => {
    if (mode === 'survival' && survivalDied) {
      return { 
        title: "Kalah! Nyawa Habis 💀", 
        desc: "Kamu kehabisan seluruh nyawa (3 ❤️). Jangan menyerah, coba lagi untuk mencetak rekor baru!", 
        color: "text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/20 border-rose-200 dark:border-rose-900/30" 
      };
    }
    if (scorePercentage === 100) return { title: "Perfect Score! 🎉", desc: "Superb! You have completely mastered this material.", color: "text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/20 border-emerald-200 dark:border-emerald-900/30" };
    if (scorePercentage >= 80) return { title: "Excellent Job! 🌟", desc: "You've got a fantastic grasp of the topic. Well prepared!", color: "text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-950/20 border-blue-200 dark:border-blue-900/30" };
    if (scorePercentage >= 50) return { title: "Good Effort! 👍", desc: "Great progress. Review the explanations below to patch up some gaps.", color: "text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/20 border-amber-200 dark:border-amber-900/30" };
    return { title: "Keep Practicing! 💪", desc: "Repetition is key. Go through the answers and try again to improve!", color: "text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-950/20 border-red-200 dark:border-red-900/30" };
  };

  const feedback = getFeedbackMessage();

  if (!mode) {
    const getAvailableCounts = () => {
      return [15, 25, 50].filter(c => c <= (quiz.questions?.length || 0));
    };
    const availableCounts = getAvailableCounts();

    return (
      <div className="max-w-3xl mx-auto px-4 py-8">
        <motion.div
          initial={{ opacity: 0, y: 15 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -15 }}
          className="space-y-8"
        >
          {/* Header */}
          <div className="space-y-3 text-center">
            <div className="inline-flex p-3 bg-indigo-50 dark:bg-indigo-950/40 rounded-2xl text-indigo-600 dark:text-indigo-400 mb-1 border border-indigo-100 dark:border-indigo-900/20">
              <HelpCircle className="w-8 h-8 animate-bounce" />
            </div>
            <h1 className="text-3xl font-black tracking-tight text-slate-800 dark:text-slate-100 font-display">
              Konfigurasi Kuis 🎮
            </h1>
            <p className="text-sm font-semibold text-slate-400 dark:text-slate-500 max-w-md mx-auto leading-relaxed">
              Sesuaikan jumlah soal dan pilih mode tantangan belajar sebelum memulai kuis interaktifmu!
            </p>
          </div>

          {/* Quiz Details Card */}
          <div className="bg-slate-50 dark:bg-slate-900/40 border border-slate-100 dark:border-slate-800/80 rounded-2xl p-5 flex flex-col md:flex-row justify-between items-center md:items-start gap-4">
            <div className="text-center md:text-left space-y-1 flex-1 min-w-0">
              <span className="text-[10px] font-bold uppercase tracking-wider text-blue-600 dark:text-blue-400">Judul Kuis Aktif</span>
              <h2 className="text-lg font-extrabold text-slate-800 dark:text-white leading-snug break-words">{quiz.title}</h2>
              <p className="text-xs font-semibold text-slate-400 dark:text-slate-500">Tersedia total {quiz.questions?.length || 0} soal di bank data</p>
            </div>
            {(quiz.kelas || quiz.mataPelajaran) && (
              <div className="flex flex-wrap justify-center md:justify-end gap-2 shrink-0">
                {quiz.kelas && (
                  <span className="inline-flex items-center gap-1 text-[11px] font-black uppercase bg-indigo-50 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-400 py-1 px-3 rounded-lg border border-indigo-100/60 dark:border-indigo-900/40 shrink-0">
                    🎓 Kelas {quiz.kelas}
                  </span>
                )}
                {quiz.mataPelajaran && (
                  <span className="inline-flex items-center gap-1 text-[11px] font-black uppercase bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400 py-1 px-3 rounded-lg border border-emerald-100/60 dark:border-emerald-900/40 shrink-0">
                    📘 {quiz.mataPelajaran}
                  </span>
                )}
                {quiz.semester && quiz.semester !== 'Semua Semester' && (
                  <span className="inline-flex items-center gap-1 text-[11px] font-black uppercase bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-400 py-1 px-3 rounded-lg border border-amber-100/60 dark:border-amber-900/40 shrink-0">
                    📅 {quiz.semester}
                  </span>
                )}
              </div>
            )}
          </div>

          {/* 1. Select Questions Count Section */}
          <div className="space-y-3">
            <h3 className="text-base font-bold text-slate-800 dark:text-slate-200 flex items-center gap-2">
              <span className="text-blue-500">📊</span> 1. Pilih Jumlah Soal (Question Count)
            </h3>
            <div className="flex flex-wrap gap-2">
              {availableCounts.map((num) => {
                const isSelected = selectedCount === num;
                const isAll = num === (quiz.questions?.length || 0) && ![5, 10, 15, 20, 25, 30, 40, 50].includes(num);
                return (
                  <button
                    key={num}
                    type="button"
                    onClick={() => {
                      playClick();
                      setSelectedCount(num);
                    }}
                    className={`px-4.5 py-2.5 rounded-xl text-xs md:text-sm font-bold transition duration-150 cursor-pointer border ${
                      isSelected
                        ? 'bg-blue-600 border-blue-600 text-white shadow-md shadow-blue-500/25 dark:shadow-none'
                        : 'border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {isAll ? `Semua (${num})` : `${num} Soal`}
                  </button>
                );
              })}
            </div>
          </div>

          {/* 2. Select Quiz Mode Section */}
          <div className="space-y-3">
            <h3 className="text-base font-bold text-slate-800 dark:text-slate-200 flex items-center gap-2">
              <span className="text-amber-500">🎮</span> 2. Pilih Mode Tantangan (Quiz Mode)
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-left">
              {/* Latihan Mode */}
              <button
                type="button"
                onClick={() => {
                  playClick();
                  setSelectedMode('latihan');
                }}
                className={`group p-5 rounded-2xl border transition-all duration-200 cursor-pointer flex flex-col justify-between h-44 ${
                  selectedMode === 'latihan'
                    ? 'border-emerald-500 bg-emerald-50/20 dark:bg-emerald-950/10 ring-2 ring-emerald-500/30'
                    : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-emerald-500/50'
                }`}
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <div className="p-2.5 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 rounded-xl">
                      <BookOpen className="w-5 h-5" />
                    </div>
                    {selectedMode === 'latihan' && (
                      <span className="text-[10px] font-extrabold uppercase tracking-widest px-2.5 py-0.5 bg-emerald-500 text-white rounded-md flex items-center gap-1">
                        AKTIF ✓
                      </span>
                    )}
                  </div>
                  <h3 className="font-extrabold text-sm md:text-base text-slate-800 dark:text-slate-100 group-hover:text-emerald-600 dark:group-hover:text-emerald-400 transition-colors">
                    Latihan (Practice)
                  </h3>
                  <p className="text-xs text-slate-400 dark:text-slate-500 leading-normal font-medium">
                    Waktu santai 35s per soal. Feedback instan & penjelasan AI muncul setelah memilih jawaban.
                  </p>
                </div>
              </button>

              {/* Ujian Mode */}
              <button
                type="button"
                onClick={() => {
                  playClick();
                  setSelectedMode('ujian');
                }}
                className={`group p-5 rounded-2xl border transition-all duration-200 cursor-pointer flex flex-col justify-between h-44 ${
                  selectedMode === 'ujian'
                    ? 'border-amber-500 bg-amber-50/20 dark:bg-amber-950/10 ring-2 ring-amber-500/30'
                    : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-amber-500/50'
                }`}
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <div className="p-2.5 bg-amber-50 dark:bg-amber-950/40 text-amber-600 dark:text-amber-400 rounded-xl">
                      <Award className="w-5 h-5" />
                    </div>
                    {selectedMode === 'ujian' && (
                      <span className="text-[10px] font-extrabold uppercase tracking-widest px-2.5 py-0.5 bg-amber-500 text-white rounded-md flex items-center gap-1">
                        AKTIF ✓
                      </span>
                    )}
                  </div>
                  <h3 className="font-extrabold text-sm md:text-base text-slate-800 dark:text-slate-100 group-hover:text-amber-600 dark:group-hover:text-amber-400 transition-colors">
                    Ujian (Exam)
                  </h3>
                  <p className="text-xs text-slate-400 dark:text-slate-500 leading-normal font-medium">
                    Waktu 20s per soal. Jawaban dikunci tanpa feedback instan. Review & penjelasan muncul di akhir.
                  </p>
                </div>
              </button>

              {/* Marathon Mode */}
              <button
                type="button"
                onClick={() => {
                  playClick();
                  setSelectedMode('marathon');
                }}
                className={`group p-5 rounded-2xl border transition-all duration-200 cursor-pointer flex flex-col justify-between h-44 ${
                  selectedMode === 'marathon'
                    ? 'border-blue-500 bg-blue-50/20 dark:bg-blue-950/10 ring-2 ring-blue-500/30'
                    : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-blue-500/50'
                }`}
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <div className="p-2.5 bg-blue-50 dark:bg-blue-950/30 text-blue-600 dark:text-blue-400 rounded-xl">
                      <Clock className="w-5 h-5" />
                    </div>
                    {selectedMode === 'marathon' && (
                      <span className="text-[10px] font-extrabold uppercase tracking-widest px-2.5 py-0.5 bg-blue-500 text-white rounded-md flex items-center gap-1">
                        AKTIF ✓
                      </span>
                    )}
                  </div>
                  <h3 className="font-extrabold text-sm md:text-base text-slate-800 dark:text-slate-100 group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors">
                    Marathon Mode
                  </h3>
                  <p className="text-xs text-slate-400 dark:text-slate-500 leading-normal font-medium">
                    Waktu total berjalan mundur ({selectedCount * 15}s total). Kerjakan secepat mungkin sebelum waktu habis!
                  </p>
                </div>
              </button>

              {/* Survival Mode */}
              <button
                type="button"
                onClick={() => {
                  playClick();
                  setSelectedMode('survival');
                }}
                className={`group p-5 rounded-2xl border transition-all duration-200 cursor-pointer flex flex-col justify-between h-44 ${
                  selectedMode === 'survival'
                    ? 'border-rose-500 bg-rose-50/20 dark:bg-rose-950/10 ring-2 ring-rose-500/30'
                    : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-rose-500/50'
                }`}
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <div className="p-2.5 bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 rounded-xl">
                      <Heart className="w-5 h-5 text-rose-500 fill-rose-500" />
                    </div>
                    {selectedMode === 'survival' && (
                      <span className="text-[10px] font-extrabold uppercase tracking-widest px-2.5 py-0.5 bg-rose-500 text-white rounded-md flex items-center gap-1">
                        AKTIF ✓
                      </span>
                    )}
                  </div>
                  <h3 className="font-extrabold text-sm md:text-base text-slate-800 dark:text-slate-100 group-hover:text-rose-600 dark:group-hover:text-rose-400 transition-colors">
                    Survival Mode
                  </h3>
                  <p className="text-xs text-slate-400 dark:text-slate-500 leading-normal font-medium">
                    Waktu 25s per soal. Anda punya 3 nyawa (❤️). Salah menjawab atau waktu habis mengurangi nyawa!
                  </p>
                </div>
              </button>
            </div>
          </div>

          {/* Action buttons at the bottom */}
          <div className="pt-6 border-t border-slate-100 dark:border-slate-800/80 flex flex-col sm:flex-row items-center justify-center gap-4">
            <button
              type="button"
              onClick={onBack}
              className="w-full sm:w-auto text-xs font-bold text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 transition duration-150 bg-slate-100 dark:bg-slate-800 py-3.5 px-6 rounded-xl cursor-pointer"
            >
              Kembali ke Daftar Kuis
            </button>
            <button
              type="button"
              onClick={handleStartQuiz}
              className="w-full sm:flex-1 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white text-sm font-extrabold py-3.5 px-8 rounded-xl shadow-lg shadow-blue-500/25 hover:scale-[1.01] active:scale-95 transition-all flex items-center justify-center gap-2 cursor-pointer"
            >
              Mulai Kuis Sekarang ({selectedCount} Soal) 🚀
            </button>
          </div>
        </motion.div>
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto px-4 py-8">
      <AnimatePresence mode="wait">
        {!isFinished ? (
          <motion.div
            key="playing"
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -15 }}
            className="space-y-6"
          >
            {/* Header & Back Button */}
            <div className="flex items-center justify-between">
              <button
                onClick={onBack}
                className="flex items-center gap-2 text-sm font-semibold text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 transition duration-150 cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" />
                Back
              </button>
              <div className="flex items-center gap-3 text-right flex-wrap">
                {/* Survival Mode Lives */}
                {mode === 'survival' && (
                  <div className="flex items-center gap-1 bg-rose-50 dark:bg-rose-950/20 border border-rose-100 dark:border-rose-900/30 px-3 py-1 rounded-full shrink-0">
                    {[...Array(3)].map((_, idx) => (
                      <Heart
                        key={idx}
                        className={`w-4 h-4 transition-transform duration-300 ${
                          idx < lives 
                            ? 'text-rose-500 fill-rose-500 scale-110' 
                            : 'text-slate-300 dark:text-slate-700'
                        }`}
                      />
                    ))}
                  </div>
                )}

                {/* Marathon cumulative timer */}
                {mode === 'marathon' && (
                  <span className={`text-xs font-black px-3 py-1 rounded-full tracking-wider uppercase flex items-center gap-1 border transition-all shrink-0 ${
                    marathonTimeLeft <= 15
                      ? 'bg-rose-50 dark:bg-rose-950/20 border-rose-200 dark:border-rose-900/30 text-rose-600 dark:text-rose-400 animate-pulse'
                      : 'bg-blue-50 dark:bg-blue-950/20 border-blue-100 dark:border-blue-900/30 text-blue-600 dark:text-blue-400'
                  }`}>
                    <Clock className="w-3.5 h-3.5 shrink-0" />
                    ⏱️ {marathonTimeLeft}s
                  </span>
                )}

                {/* Standard per-question timer (Latihan, Ujian, Survival) */}
                {mode !== 'marathon' && !isLocked && (
                  <span className={`text-xs font-black px-3 py-1 rounded-full tracking-wider uppercase flex items-center gap-1 border transition-all shrink-0 ${
                    timeLeft <= 5 
                      ? 'bg-rose-50 dark:bg-rose-950/20 border-rose-200 dark:border-rose-900/30 text-rose-600 dark:text-rose-400 animate-pulse' 
                      : 'bg-amber-50 dark:bg-amber-950/20 border-amber-100 dark:border-amber-900/30 text-amber-600 dark:text-amber-400'
                  }`}>
                    <Clock className="w-3.5 h-3.5 shrink-0" />
                    {timeLeft}s left
                  </span>
                )}
                {mode !== 'marathon' && isLocked && selectedOption === -1 && (
                  <span className="text-xs font-black bg-rose-100 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/40 text-rose-700 dark:text-rose-300 px-3 py-1 rounded-full tracking-wider uppercase flex items-center gap-1 animate-pulse shrink-0">
                    <AlertCircle className="w-3.5 h-3.5" />
                    Time's Up!
                  </span>
                )}
                <span className="text-xs font-black bg-blue-100 dark:bg-blue-950/50 text-blue-600 dark:text-blue-400 px-3.5 py-1.5 rounded-full tracking-wider uppercase shrink-0">
                  QUESTION {String(currentIndex + 1).padStart(2, '0')} OF {String(totalQuestions).padStart(2, '0')}
                </span>
              </div>
            </div>

            {/* Quiz Title */}
            <div className="bg-white dark:bg-slate-900 rounded-xl px-4 py-3 border border-slate-100/80 dark:border-slate-800/80 shadow-sm flex items-center justify-between gap-3 flex-wrap">
              <h3 className="text-sm font-bold text-slate-700 dark:text-slate-300 truncate flex items-center gap-1.5 flex-1 min-w-0">
                <span className="text-blue-500">📚</span> Active Quiz: {quiz.title}
              </h3>
              <div className="flex items-center gap-2">
                {(quiz.kelas || quiz.mataPelajaran || quiz.semester) && (
                  <span className="inline-flex items-center gap-1 text-[10px] font-black uppercase bg-indigo-50 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-400 py-0.5 px-2 rounded-md border border-indigo-100/60 dark:border-indigo-900/40 shrink-0">
                    🎓 {quiz.kelas || '-'} | 📘 {quiz.mataPelajaran || '-'} {quiz.semester && quiz.semester !== 'Semua Semester' ? `| 📅 ${quiz.semester}` : ''}
                  </span>
                )}
                <span className={`inline-flex items-center gap-1 text-[10px] font-black uppercase py-0.5 px-2 rounded-md border shrink-0 ${
                  mode === 'ujian' 
                    ? 'bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-400 border-amber-100/65 dark:border-amber-900/40' 
                    : mode === 'marathon'
                    ? 'bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-400 border-blue-100/65 dark:border-blue-900/40'
                    : mode === 'survival'
                    ? 'bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-400 border-rose-100/65 dark:border-rose-900/40'
                    : 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400 border-emerald-100/65 dark:border-emerald-900/40'
                }`}>
                  {mode === 'ujian' ? '📝 Ujian' : mode === 'marathon' ? '⚡ Marathon' : mode === 'survival' ? '💀 Survival' : '📖 Latihan'}
                </span>
              </div>
            </div>

            {/* Progress Bars */}
            <div className="space-y-2.5">
              {/* Question progress */}
              <div className="w-full bg-slate-100 dark:bg-slate-800 h-2 rounded-full overflow-hidden">
                <motion.div
                  className="bg-blue-600 h-full rounded-full"
                  initial={{ width: 0 }}
                  animate={{ width: `${((currentIndex + 1) / totalQuestions) * 100}%` }}
                  transition={{ duration: 0.3 }}
                />
              </div>
              
              {/* Timer Progress Bar (Linear countdown animation) */}
              <AnimatePresence>
                {mode !== 'marathon' && !isLocked && (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto' }}
                    exit={{ opacity: 0, height: 0 }}
                    className="overflow-hidden"
                  >
                    <div className="w-full h-1.5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                      <motion.div
                        className={`h-full rounded-full transition-colors duration-300 ${
                          timeLeft <= 5 ? 'bg-rose-500' : timeLeft <= 12 ? 'bg-amber-500' : 'bg-emerald-500'
                        }`}
                        style={{ width: `${(timeLeft / (mode === 'ujian' ? 20 : mode === 'survival' ? 25 : 35)) * 100}%` }}
                        layout
                      />
                    </div>
                  </motion.div>
                )}
                {mode === 'marathon' && !isLocked && (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto' }}
                    exit={{ opacity: 0, height: 0 }}
                    className="overflow-hidden"
                  >
                    <div className="w-full h-1.5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                      <motion.div
                        className={`h-full rounded-full transition-colors duration-300 ${
                          marathonTimeLeft <= 15 ? 'bg-rose-500' : 'bg-blue-500'
                        }`}
                        style={{ width: `${(marathonTimeLeft / (totalQuestions * 15)) * 100}%` }}
                        layout
                      />
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {/* Question Card */}
            <div className="card p-6 md:p-8 space-y-6">
              <h2 className="text-lg md:text-xl font-bold text-slate-800 dark:text-slate-100 tracking-tight leading-relaxed">
                {activeQuestion.question}
              </h2>

              {activeQuestion.imageUrl && (
                <div className="w-full rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/50 flex justify-center max-h-[400px]">
                  <img 
                    src={activeQuestion.imageUrl} 
                    alt="Question image" 
                    className="max-w-full h-auto object-contain"
                    referrerPolicy="no-referrer"
                  />
                </div>
              )}

              {isLocked && selectedOption === -1 && (
                <div className="bg-rose-50 dark:bg-rose-950/15 border border-rose-100 dark:border-rose-900/30 p-4 rounded-xl text-left flex items-start gap-2.5">
                  <AlertCircle className="w-5 h-5 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
                  <div>
                    <h4 className="font-bold text-sm text-rose-800 dark:text-rose-300">Waktu Habis!</h4>
                    <p className="text-xs text-rose-700 dark:text-rose-400/80 leading-normal">
                      Anda tidak sempat memilih jawaban. Pertanyaan ini dianggap kosong dan tidak mendapatkan nilai.
                    </p>
                  </div>
                </div>
              )}

              {/* Options Grid */}
              <div className="grid grid-cols-1 gap-4">
                {activeQuestion.options.map((option, idx) => {
                  const isOptionSelected = selectedOption === idx;
                  const isCorrectAnswer = idx === activeQuestion.correct_index;

                  let btnStyle = "option-btn hover:bg-slate-50 dark:hover:bg-slate-800/60 text-slate-700 dark:text-slate-200";
                  let badge = <span className="text-slate-300 dark:text-slate-700">●</span>;

                  if (isLocked) {
                    if (mode === 'ujian') {
                      if (isOptionSelected) {
                        btnStyle = "option-btn bg-indigo-50 dark:bg-indigo-950/40 border-indigo-500 text-indigo-700 dark:text-indigo-400 font-semibold ring-2 ring-indigo-200 dark:ring-indigo-950/50";
                        badge = <span className="text-indigo-600 dark:text-indigo-400 font-extrabold text-xs">TERPILIH</span>;
                      } else {
                        btnStyle = "option-btn border-slate-100 dark:border-slate-800/40 opacity-70 text-slate-400 dark:text-slate-500";
                        badge = null;
                      }
                    } else {
                      if (isCorrectAnswer) {
                        // Correct option always turns green
                        btnStyle = "option-btn border-emerald-500 bg-emerald-50 dark:bg-emerald-950/35 text-emerald-900 dark:text-emerald-100 font-extrabold ring-4 ring-emerald-500/20";
                        badge = (
                          <div className="flex items-center gap-1.5 px-3 py-1 bg-emerald-500 text-white text-xs font-black rounded-full shadow-sm animate-bounce shrink-0">
                            <span>BENAR ✓</span>
                          </div>
                        );
                      } else if (isOptionSelected) {
                        // Selected wrong option turns red
                        btnStyle = "option-btn border-rose-500 bg-rose-50 dark:bg-rose-950/35 text-rose-900 dark:text-rose-100 font-extrabold ring-4 ring-rose-500/20";
                        badge = (
                          <div className="flex items-center gap-1.5 px-3 py-1 bg-rose-500 text-white text-xs font-black rounded-full shadow-sm shrink-0">
                            <span>SALAH ✕</span>
                          </div>
                        );
                      } else {
                        // Other non-selected wrong options fade out
                        btnStyle = "option-btn border-slate-100 dark:border-slate-800/40 opacity-50 text-slate-400 dark:text-slate-500";
                        badge = null;
                      }
                    }
                  }

                  return (
                    <button
                      key={idx}
                      disabled={isLocked}
                      onClick={() => handleOptionSelect(idx)}
                      className={`w-full text-left p-4 md:p-5 flex items-center justify-between text-sm md:text-base cursor-pointer ${btnStyle}`}
                    >
                      <span>{option}</span>
                      {badge}
                    </button>
                  );
                })}
              </div>

              {/* Explanation (smooth height slide) */}
              <AnimatePresence>
                {isLocked && mode !== 'ujian' && (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto' }}
                    exit={{ opacity: 0, height: 0 }}
                    transition={{ type: 'spring', damping: 20, stiffness: 100 }}
                    className="overflow-hidden"
                  >
                    <div className="bg-blue-50 dark:bg-blue-950/15 border border-blue-100 dark:border-blue-900/30 p-5 rounded-2xl text-left">
                      <div className="flex items-center gap-2 mb-2">
                        <div className="w-5 h-5 bg-blue-500 rounded-full flex items-center justify-center">
                          <span className="text-white text-[10px] font-bold">AI</span>
                        </div>
                        <span className="text-sm font-bold text-blue-800 dark:text-blue-300">Why this is correct:</span>
                      </div>
                      <p className="text-sm text-blue-900/80 dark:text-blue-300/80 leading-relaxed font-medium">
                        {activeQuestion.explanation}
                      </p>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>

              {/* Navigation Action */}
              {isLocked && (
                <div className="flex justify-end pt-2">
                  <button
                    onClick={handleNext}
                    className="btn-blue px-8 py-3.5 rounded-xl font-bold shadow-lg shadow-blue-500/30 hover:scale-[1.02] active:scale-95 transition-all text-sm md:text-base flex items-center gap-2 cursor-pointer"
                  >
                    {currentIndex + 1 === totalQuestions ? "See Results" : "Next Question"}
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              )}
            </div>
          </motion.div>
        ) : (
          <motion.div
            key="summary"
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            className="space-y-8"
          >
            {/* Results Dashboard Card */}
            <div className="card p-6 md:p-8 text-center space-y-6">
              <div className="max-w-md mx-auto space-y-4">
                <div className="py-4 flex flex-col items-center justify-center space-y-3">
                  <div className={`w-28 h-28 rounded-full border-4 flex flex-col items-center justify-center shadow-lg transition-all transform hover:scale-105 ${finalGradeResult.color}`}>
                    <span className="text-4xl font-black tracking-tighter leading-none">{finalGradeResult.grade}</span>
                    <span className="text-[10px] font-black uppercase tracking-wider mt-1.5 opacity-85">NILAI</span>
                  </div>
                  
                  <div className="text-center">
                    <p className="text-lg font-black text-slate-800 dark:text-slate-100">{finalGradeResult.label}</p>
                    <p className="text-xs text-slate-400 dark:text-slate-500 font-medium">Berdasarkan akurasi menjawab dan kecepatan respons Anda</p>
                  </div>
                </div>

                {/* Detailed Stats Cards */}
                <div className="grid grid-cols-2 gap-3 max-w-sm mx-auto">
                  <div className="bg-slate-50 dark:bg-slate-900/55 border border-slate-100 dark:border-slate-800 p-3 rounded-2xl text-center shadow-inner">
                    <span className="text-[10px] font-black uppercase text-slate-400 dark:text-slate-500 tracking-wider block">Jawaban Benar</span>
                    <span className="text-xl font-extrabold text-slate-800 dark:text-slate-100">{currentScore} <span className="text-xs font-normal text-slate-400">/ {totalQuestions}</span></span>
                    <span className="text-[10px] font-bold block text-blue-500 dark:text-blue-400 mt-0.5">{scorePercentage}% Akurasi</span>
                  </div>

                  <div className="bg-slate-50 dark:bg-slate-900/55 border border-slate-100 dark:border-slate-800 p-3 rounded-2xl text-center shadow-inner">
                    <span className="text-[10px] font-black uppercase text-slate-400 dark:text-slate-500 tracking-wider block">Waktu Selesai</span>
                    <span className="text-xl font-extrabold text-slate-800 dark:text-slate-100">{timeTaken} <span className="text-xs font-normal text-slate-400">detik</span></span>
                    {timeTaken > 0 && totalQuestions > 0 && (
                      <span className="text-[10px] font-bold block text-emerald-500 dark:text-emerald-400 mt-0.5">~{Math.round(timeTaken / totalQuestions)}s / soal</span>
                    )}
                  </div>
                </div>

                <div className="bg-indigo-50/50 dark:bg-indigo-950/20 border border-indigo-100/40 dark:border-indigo-900/20 p-3.5 rounded-2xl text-center max-w-sm mx-auto shadow-sm">
                  <span className="text-[10px] font-black uppercase text-indigo-500 dark:text-indigo-400 tracking-wider block">Poin Performa Game</span>
                  <div className="text-2xl font-black text-indigo-700 dark:text-indigo-400 mt-0.5">
                    {finalGradeResult.points.toLocaleString('id-ID')} <span className="text-xs font-bold text-indigo-400">pts</span>
                  </div>
                  {finalGradeResult.bonus > 0 && (
                    <span className="text-[10px] font-bold text-emerald-600 dark:text-emerald-400 block mt-0.5">Sudah termasuk bonus kecepatan: +{finalGradeResult.bonus} pts ⚡</span>
                  )}
                </div>

                {/* Nickname submission for leaderboard */}
                <form onSubmit={handleSaveNickname} className="bg-slate-50/50 dark:bg-slate-900/50 border border-slate-100 dark:border-slate-800 rounded-2xl p-4.5 text-left space-y-3 shadow-sm">
                  <div className="flex items-center justify-between">
                    <label htmlFor="nickname" className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                      🏆 Leaderboard Submission
                    </label>
                    <span className={`text-[10px] font-black px-2 py-0.5 rounded uppercase tracking-wider ${
                      hasSubmittedName 
                        ? 'text-emerald-700 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-100 dark:border-emerald-900/30' 
                        : 'text-blue-600 bg-blue-50 dark:bg-blue-950/50'
                    }`}>
                      {hasSubmittedName ? 'Auto-Submitted! ✓' : 'Keep updated'}
                    </span>
                  </div>
                  <div className="flex gap-2">
                    <input
                      id="nickname"
                      type="text"
                      value={nickname}
                      onChange={(e) => {
                        onNicknameChange(e.target.value);
                        setHasSubmittedName(false);
                      }}
                      placeholder="Anonymous"
                      maxLength={25}
                      className="flex-grow min-w-0 px-3.5 py-2.5 text-sm rounded-xl border border-slate-200 dark:border-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500/20 bg-white dark:bg-slate-950 text-slate-800 dark:text-slate-200 placeholder-slate-400 dark:placeholder-slate-500 font-semibold"
                    />
                    <button
                      type="submit"
                      disabled={submittingName}
                      className={`px-5 py-2.5 rounded-xl text-xs font-bold transition duration-150 flex items-center justify-center shrink-0 ${
                        hasSubmittedName
                          ? 'bg-emerald-500 text-white'
                          : 'bg-blue-600 hover:bg-blue-700 text-white cursor-pointer hover:scale-[1.02] active:scale-95'
                      }`}
                    >
                      {submittingName ? 'Saving...' : hasSubmittedName ? 'Saved! ✓' : 'Save'}
                    </button>
                  </div>
                </form>
              </div>

              {/* Navigation Actions */}
              <div className="pt-4 flex flex-col sm:flex-row items-center justify-center gap-3 max-w-xl mx-auto">
                <button
                  onClick={restartQuiz}
                  className="w-full sm:flex-1 btn-blue hover:bg-blue-700 text-white font-bold py-3.5 px-5 rounded-xl shadow-lg shadow-blue-500/25 dark:shadow-none transition duration-150 flex items-center justify-center gap-2 cursor-pointer"
                >
                  <RotateCcw className="w-4.5 h-4.5" />
                  Retry Quiz
                </button>
                <button
                  onClick={handleShareResult}
                  className="w-full sm:flex-1 font-bold py-3.5 px-5 rounded-xl shadow-lg transition duration-150 flex items-center justify-center gap-2 cursor-pointer border bg-emerald-50 dark:bg-emerald-950/20 hover:bg-emerald-100 dark:hover:bg-emerald-900/30 text-emerald-700 dark:text-emerald-400 border-emerald-200 dark:border-emerald-900/40 shadow-emerald-500/10"
                >
                  <Share2 className="w-4.5 h-4.5" />
                  Bagikan Hasil 🚀
                </button>
                <button
                  onClick={onBack}
                  className="w-full sm:w-auto bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 font-bold py-3.5 px-5 rounded-xl transition duration-150 cursor-pointer"
                >
                  All Quizzes
                </button>
              </div>
            </div>

            {/* Questions Review (Satisfies student review goal) */}
            {activeQuestions.length > 0 && (
              <div className="space-y-4">
                <h3 className="text-lg font-bold text-slate-700 dark:text-slate-300 px-1 flex items-center gap-2">
                  <CheckCircle className="w-5 h-5 text-blue-600 dark:text-blue-400" />
                  Question-by-Question Review
                </h3>
                <div className="space-y-4">
                  {activeQuestions.map((q, qIdx) => {
                  const userAnswerIdx = userAnswers[qIdx];
                  const isCorrect = userAnswerIdx === q.correct_index;

                  return (
                    <div
                      key={qIdx}
                      className="card p-5 space-y-4"
                    >
                      <div className="flex items-start gap-3">
                        <div className={`w-6 h-6 rounded-full flex items-center justify-center font-mono text-xs font-bold shrink-0 mt-0.5 ${
                          isCorrect 
                            ? 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-400' 
                            : userAnswerIdx === -1
                              ? 'bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-400'
                              : 'bg-red-100 dark:bg-red-950/60 text-red-800 dark:text-red-400'
                        }`}>
                          {qIdx + 1}
                        </div>
                        <div className="flex-grow min-w-0 space-y-1">
                          <h4 className="text-base font-bold text-slate-800 dark:text-slate-100 tracking-tight leading-relaxed">
                            {q.question}
                          </h4>
                          {userAnswerIdx === -1 && (
                            <div className="inline-flex items-center gap-1 text-[10px] font-bold uppercase bg-amber-50 dark:bg-amber-950/30 text-amber-700 dark:text-amber-400 py-0.5 px-2 rounded border border-amber-100 dark:border-amber-900/40">
                              ⏰ Kosong (Waktu Habis)
                            </div>
                          )}
                        </div>
                      </div>

                      {/* Options breakdown */}
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pl-9">
                        {q.options.map((opt, optIdx) => {
                          const isUserChoice = userAnswerIdx === optIdx;
                          const isCorrectChoice = optIdx === q.correct_index;

                          let bgClass = "border-slate-100 dark:border-slate-800/60 bg-slate-50 dark:bg-slate-950 text-slate-600 dark:text-slate-300";
                          let badgeEl = null;

                          if (isCorrectChoice) {
                            bgClass = "border-emerald-500 dark:border-emerald-700/60 bg-emerald-50 dark:bg-emerald-950/30 text-emerald-900 dark:text-emerald-100 font-bold ring-2 ring-emerald-500/10";
                            badgeEl = (
                              <div className="flex items-center gap-1 px-2 py-0.5 bg-emerald-500 text-white text-[10px] font-black rounded-md shrink-0">
                                <span>BENAR</span>
                                <Check className="w-3 h-3 stroke-[3]" />
                              </div>
                            );
                          } else if (isUserChoice) {
                            bgClass = "border-rose-500 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/30 text-rose-900 dark:text-rose-100 font-bold ring-2 ring-rose-500/10";
                            badgeEl = (
                              <div className="flex items-center gap-1 px-2 py-0.5 bg-rose-500 text-white text-[10px] font-black rounded-md shrink-0">
                                <span>PILIHANMU (SALAH)</span>
                                <X className="w-3 h-3 stroke-[3]" />
                              </div>
                            );
                          }

                          return (
                            <div
                              key={optIdx}
                              className={`p-3 rounded-xl border text-sm leading-relaxed flex items-center justify-between gap-3 ${bgClass}`}
                            >
                              <span className="flex-1 min-w-0">{opt}</span>
                              {badgeEl}
                            </div>
                          );
                        })}
                      </div>

                      {/* Explanation box */}
                      <div className="bg-slate-50 dark:bg-slate-950 rounded-xl p-3.5 border border-slate-100 dark:border-slate-800/80 text-xs text-slate-500 dark:text-slate-400 leading-relaxed ml-9 flex items-start gap-2">
                        <HelpCircle className="w-4.5 h-4.5 text-slate-400 dark:text-slate-600 shrink-0 mt-0.5" />
                        <div>
                          <span className="font-bold text-slate-600 dark:text-slate-300 mr-1">Explanation:</span>
                          {q.explanation}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Share Results Modal */}
      <AnimatePresence>
        {showShareModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm overflow-y-auto">
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="bg-white dark:bg-slate-900 rounded-3xl w-full max-w-2xl border border-slate-100 dark:border-slate-800 shadow-2xl overflow-hidden"
            >
              {/* Modal Header */}
              <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800/80 flex items-center justify-between bg-slate-50/50 dark:bg-slate-950/40">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-full bg-emerald-500/10 flex items-center justify-center text-emerald-600 dark:text-emerald-400">
                    <Share2 className="w-4 h-4" />
                  </div>
                  <h3 className="font-extrabold text-slate-800 dark:text-slate-100 tracking-tight text-base md:text-lg">
                    Bagikan Hasil Kuis Anda
                  </h3>
                </div>
                <button
                  onClick={() => setShowShareModal(false)}
                  className="w-8 h-8 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 transition duration-150 cursor-pointer"
                >
                  <X className="w-4.5 h-4.5" />
                </button>
              </div>

              {/* Modal Body */}
              <div className="p-6 md:p-8 grid grid-cols-1 md:grid-cols-2 gap-6 md:gap-8 max-h-[75vh] overflow-y-auto">
                {/* Left Column: Instagram Story Score Card Mock */}
                <div className="space-y-3">
                  <span className="text-[11px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider block">
                    📸 Pratinjau Kartu Hasil (Tangkapan Layar)
                  </span>
                  
                  {/* Visual IG Story Card */}
                  <div className="relative aspect-[9/16] w-full max-w-[240px] mx-auto rounded-2xl bg-gradient-to-b from-slate-950 via-indigo-950 to-slate-950 border border-slate-800 shadow-xl overflow-hidden p-5 flex flex-col justify-between text-center">
                    {/* Watermark / Logo */}
                    <div className="space-y-1">
                      <div className="text-[9px] tracking-[0.25em] font-black text-indigo-400 uppercase">
                        KUISIN AI
                      </div>
                      <div className="w-4 h-0.5 bg-indigo-500 mx-auto rounded-full" />
                    </div>

                    {/* Score Showcase overlay card */}
                    <div className="bg-white/10 backdrop-blur-md border border-white/10 rounded-xl p-4 my-auto space-y-3">
                      {/* Floating Grade Badge */}
                      <div className="flex items-center justify-center gap-2">
                        <div className="w-11 h-11 rounded-full bg-indigo-500/30 border border-indigo-400/40 flex items-center justify-center text-white font-black text-lg shadow-inner shrink-0">
                          {finalGradeResult.grade}
                        </div>
                        <div className="text-left leading-none">
                          <p className="text-[9px] font-black text-indigo-300 uppercase tracking-wider">GRADE AKHIR</p>
                          <p className="text-[10px] font-black text-emerald-400 uppercase mt-0.5">{finalGradeResult.label.split('!')[0]}</p>
                        </div>
                      </div>
                      
                      <div className="space-y-0.5 border-t border-white/5 pt-2">
                        <p className="text-[9px] font-medium text-indigo-300 uppercase tracking-widest">
                          HASIL KUIS
                        </p>
                        <p className="text-xs font-bold text-white line-clamp-1 px-1 leading-tight">
                          {quiz.title}
                        </p>
                      </div>

                      <div className="py-1 flex items-center justify-around border-t border-b border-white/5 py-2">
                        <div>
                          <div className="text-lg font-extrabold text-white leading-none">
                            {currentScore}<span className="text-[10px] text-white/50">/{totalQuestions}</span>
                          </div>
                          <div className="text-[8px] font-bold text-slate-300 mt-1">
                            BENAR
                          </div>
                        </div>
                        
                        <div className="border-l border-white/5 h-6"></div>

                        <div>
                          <div className="text-lg font-extrabold text-white leading-none">
                            {timeTaken}<span className="text-[10px] text-white/50">s</span>
                          </div>
                          <div className="text-[8px] font-bold text-slate-300 mt-1">
                            WAKTU
                          </div>
                        </div>

                        <div className="border-l border-white/5 h-6"></div>

                        <div>
                          <div className="text-lg font-extrabold text-amber-300 leading-none font-mono">
                            {finalGradeResult.points}
                          </div>
                          <div className="text-[8px] font-bold text-amber-400 mt-1">
                            POIN
                          </div>
                        </div>
                      </div>

                      <div className="pt-1 text-[9px] font-semibold text-slate-300 italic">
                        "{nickname.trim() || 'Siswa Hebat'}"
                      </div>
                    </div>

                    {/* Call to action footer */}
                    <div className="space-y-1">
                      <p className="text-[8px] text-indigo-300 font-bold tracking-wider">
                        ASAH OTAK DENGAN KUISIN AI
                      </p>
                      <p className="text-[7px] text-slate-400 font-medium">
                        Dibuat otomatis menggunakan teknologi kecerdasan buatan
                      </p>
                    </div>
                  </div>

                  <p className="text-[11px] text-slate-400 dark:text-slate-500 italic text-center leading-normal">
                    💡 Ambil tangkapan layar (screenshot) kartu di atas untuk dibagikan di Story Instagram Anda!
                  </p>
                </div>

                {/* Right Column: Direct Share Actions */}
                <div className="flex flex-col justify-between space-y-6">
                  <div className="space-y-4">
                    <span className="text-[11px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider block">
                      🔗 Pilih Media Pembagian
                    </span>

                    {/* WhatsApp */}
                    <button
                      onClick={shareToWhatsApp}
                      className="w-full flex items-center gap-3 px-4 py-3.5 rounded-xl bg-emerald-500 hover:bg-emerald-600 active:scale-[0.98] text-white font-bold text-sm shadow-lg shadow-emerald-500/20 transition duration-150 cursor-pointer"
                    >
                      <svg className="w-5 h-5 shrink-0 fill-current" viewBox="0 0 24 24">
                        <path d="M.057 24l1.687-6.163c-1.041-1.804-1.588-3.849-1.587-5.946C.06 5.348 5.397.01 12.008.01c3.202.001 6.212 1.246 8.477 3.514 2.266 2.268 3.507 5.28 3.505 8.484-.004 6.657-5.34 11.997-11.953 11.997-2.005-.001-3.973-.502-5.724-1.455L0 24zm6.59-4.846c1.6.95 3.188 1.449 4.825 1.451 5.436 0 9.86-4.42 9.863-9.864.001-2.637-1.03-5.114-2.905-6.989-1.873-1.873-4.364-2.907-7.001-2.907-5.433 0-9.855 4.42-9.859 9.866-.001 1.748.455 3.456 1.32 4.975l-.995 3.638 3.747-.981zm10.743-6.52c-.279-.14-1.65-.814-1.906-.906-.255-.093-.441-.14-.627.14-.186.279-.718.906-.88 1.092-.163.186-.325.21-.604.07-.279-.14-1.18-.435-2.247-1.387-.83-.741-1.39-1.656-1.553-1.936-.163-.28-.017-.43.123-.569.125-.125.279-.325.418-.489.14-.163.186-.279.279-.465.093-.186.046-.349-.023-.489-.069-.14-.627-1.511-.859-2.07-.227-.546-.456-.473-.627-.48l-.535-.012c-.186 0-.488.07-.743.349-.256.279-.977.954-.977 2.329s1.001 2.701 1.14 2.887c.14.186 1.97 3.01 4.773 4.218.667.288 1.188.46 1.594.59.67.213 1.28.183 1.761.11.536-.08 1.65-.674 1.882-1.326.233-.652.233-1.21.163-1.326-.07-.11-.256-.21-.535-.349z" />
                      </svg>
                      Kirim ke WhatsApp
                    </button>

                    {/* Facebook */}
                    <button
                      onClick={shareToFacebook}
                      className="w-full flex items-center gap-3 px-4 py-3.5 rounded-xl bg-blue-600 hover:bg-blue-700 active:scale-[0.98] text-white font-bold text-sm shadow-lg shadow-blue-600/20 transition duration-150 cursor-pointer"
                    >
                      <svg className="w-5 h-5 shrink-0 fill-current" viewBox="0 0 24 24">
                        <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z" />
                      </svg>
                      Bagikan di Facebook
                    </button>

                    {/* Instagram Copy Caption */}
                    <button
                      onClick={copyInstagramCaption}
                      className={`w-full flex items-center justify-between gap-3 px-4 py-3.5 rounded-xl font-bold text-sm border transition duration-150 cursor-pointer ${
                        copiedText
                          ? 'bg-purple-600 text-white border-purple-600'
                          : 'bg-purple-50 dark:bg-purple-950/20 text-purple-700 dark:text-purple-400 border-purple-200 dark:border-purple-900/40 hover:bg-purple-100 dark:hover:bg-purple-900/30'
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <svg className="w-5 h-5 shrink-0 fill-current" viewBox="0 0 24 24">
                          <path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zM12 0C8.741 0 8.333.014 7.053.072 2.695.272.273 2.69.073 7.051.014 8.333 0 8.741 0 12c0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98 1.281.058 1.689.072 4.948.072 3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98C15.668.014 15.259 0 12 0zm0 5.838a6.162 6.162 0 100 12.324 6.162 6.162 0 000-12.324zM12 16a4 4 0 110-8 4 4 0 010 8zm6.406-11.845a1.44 1.44 0 100 2.881 1.44 1.44 0 000-2.881z" />
                        </svg>
                        <span>Salin Caption Instagram</span>
                      </div>
                      {copiedText ? <span className="text-xs bg-white text-purple-700 px-2 py-0.5 rounded font-black">Disalin ✓</span> : <Copy className="w-4 h-4 opacity-75" />}
                    </button>

                    {/* Copy Link */}
                    <button
                      onClick={copyGeneralLink}
                      className={`w-full flex items-center justify-between gap-3 px-4 py-3.5 rounded-xl font-bold text-sm border transition duration-150 cursor-pointer ${
                        copied
                          ? 'bg-blue-600 text-white border-blue-600'
                          : 'bg-slate-50 dark:bg-slate-950 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-850'
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <Copy className="w-5 h-5 text-slate-400" />
                        <span>Salin Tautan Kuis</span>
                      </div>
                      {copied ? <span className="text-xs bg-white text-blue-700 px-2 py-0.5 rounded font-black">Disalin ✓</span> : <ExternalLink className="w-4 h-4 opacity-75" />}
                    </button>
                  </div>

                  {/* Caption preview box */}
                  <div className="bg-slate-50 dark:bg-slate-950 p-4 rounded-xl border border-slate-100 dark:border-slate-800/80 text-xs text-slate-500 dark:text-slate-400 space-y-1">
                    <span className="font-bold text-slate-700 dark:text-slate-300 block mb-1">📝 Contoh Caption Dibagikan:</span>
                    <p className="line-clamp-4 leading-relaxed font-mono whitespace-pre-wrap">{shareTextInstagram}</p>
                  </div>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
