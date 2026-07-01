import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Dna, Award, TrendingUp, Compass, RefreshCw, 
  AlertTriangle, CheckCircle2, Target, Brain, 
  BookOpen, Sparkles, AlertCircle, ArrowUpRight
} from 'lucide-react';

interface CategoryGenome {
  name: string;
  percentage: number;
  totalQuizzes: number;
  color: string;
}

interface SkillGenome {
  name: string;
  parentCategory: string;
  mastery: number;
  status: string;
  questionsAnalyzed: number;
  unresolvedIssues: string;
}

interface LearningStep {
  title: string;
  description: string;
  priority: string;
}

interface GenomeData {
  hasData: boolean;
  isAiGenerated?: boolean;
  overallProgress: number;
  studentArchetype: string;
  archetypeDescription: string;
  categories: CategoryGenome[];
  skills: SkillGenome[];
  growthInsights: string[];
  learningPath: LearningStep[];
}

interface KnowledgeGenomeProps {
  nickname: string;
  onBack?: () => void;
}

export default function KnowledgeGenome({ nickname, onBack }: KnowledgeGenomeProps) {
  const [loading, setLoading] = useState<boolean>(true);
  const [rebuilding, setRebuilding] = useState<boolean>(false);
  const [genome, setGenome] = useState<GenomeData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [selectedSkill, setSelectedSkill] = useState<SkillGenome | null>(null);

  const fetchGenome = async (isRebuild = false) => {
    try {
      if (isRebuild) {
        setRebuilding(true);
      } else {
        setLoading(true);
      }
      setError(null);

      const endpoint = `/api/students/${encodeURIComponent(nickname)}/knowledge-genome${isRebuild ? '/rebuild' : ''}`;
      const method = isRebuild ? 'POST' : 'GET';

      const response = await fetch(endpoint, { method });
      if (!response.ok) {
        throw new Error('Gagal memuat analisis genom pengetahuan.');
      }

      const data: GenomeData = await response.json();
      setGenome(data);
    } catch (err: any) {
      console.error(err);
      setError(err.message || 'Terjadi kesalahan sistem saat menghubungi server.');
    } finally {
      setLoading(false);
      setRebuilding(false);
    }
  };

  useEffect(() => {
    if (nickname) {
      fetchGenome();
    }
  }, [nickname]);

  const getColorClass = (colorName: string) => {
    const maps: Record<string, { bg: string, text: string, border: string, progress: string }> = {
      emerald: { bg: 'bg-emerald-50 dark:bg-emerald-950/30', text: 'text-emerald-600 dark:text-emerald-400', border: 'border-emerald-200 dark:border-emerald-800/50', progress: 'bg-emerald-500' },
      blue: { bg: 'bg-blue-50 dark:bg-blue-950/30', text: 'text-blue-600 dark:text-blue-400', border: 'border-blue-200 dark:border-blue-800/50', progress: 'bg-blue-500' },
      violet: { bg: 'bg-violet-50 dark:bg-violet-950/30', text: 'text-violet-600 dark:text-violet-400', border: 'border-violet-200 dark:border-violet-800/50', progress: 'bg-violet-500' },
      amber: { bg: 'bg-amber-50 dark:bg-amber-950/30', text: 'text-amber-600 dark:text-amber-400', border: 'border-amber-200 dark:border-amber-800/50', progress: 'bg-amber-500' },
      rose: { bg: 'bg-rose-50 dark:bg-rose-950/30', text: 'text-rose-600 dark:text-rose-400', border: 'border-rose-200 dark:border-rose-800/50', progress: 'bg-rose-500' },
      pink: { bg: 'bg-pink-50 dark:bg-pink-950/30', text: 'text-pink-600 dark:text-pink-400', border: 'border-pink-200 dark:border-pink-800/50', progress: 'bg-pink-500' },
      sky: { bg: 'bg-sky-50 dark:bg-sky-950/30', text: 'text-sky-600 dark:text-sky-400', border: 'border-sky-200 dark:border-sky-800/50', progress: 'bg-sky-500' },
      indigo: { bg: 'bg-indigo-50 dark:bg-indigo-950/30', text: 'text-indigo-600 dark:text-indigo-400', border: 'border-indigo-200 dark:border-indigo-800/50', progress: 'bg-indigo-500' },
    };
    return maps[colorName.toLowerCase()] || maps.blue;
  };

  const getStatusBadge = (status: string) => {
    switch (status.toLowerCase()) {
      case 'mastered':
      case 'sangat menguasai':
        return { label: 'Sangat Menguasai', style: 'bg-emerald-100 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300' };
      case 'proficient':
      case 'cukup kompeten':
        return { label: 'Cukup Kompeten', style: 'bg-blue-100 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300' };
      case 'developing':
      case 'sedang berkembang':
        return { label: 'Sedang Berkembang', style: 'bg-amber-100 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300' };
      default:
        return { label: 'Butuh Fokus', style: 'bg-rose-100 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300' };
    }
  };

  return (
    <div className="w-full max-w-6xl mx-auto px-4 py-6" id="knowledge-genome-root">
      
      {/* Header Panel */}
      <div className="flex flex-col md:flex-row md:items-center justify-between mb-8 gap-4">
        <div>
          <div className="flex items-center gap-2 text-indigo-600 dark:text-indigo-400 font-bold text-sm tracking-widest uppercase mb-1">
            <Dna className="w-5 h-5 animate-pulse" />
            <span>AI Knowledge Genome</span>
          </div>
          <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-slate-800 dark:text-slate-100">
            Peta Kompetensi Belajar
          </h1>
          <p className="text-slate-500 dark:text-slate-400 mt-1 max-w-2xl text-sm sm:text-base">
            Analisis genomik kecerdasan kognitif <span className="font-bold text-indigo-500">{nickname}</span> berdasarkan riwayat kuis, mendiagnosis topik terkuat hingga titik buta materi kuis secara presisi.
          </p>
        </div>

        <div className="flex items-center gap-2">
          {genome?.hasData && (
            <button
              onClick={() => fetchGenome(true)}
              disabled={loading || rebuilding}
              className="flex items-center gap-2 px-4 py-2.5 bg-indigo-600 hover:bg-indigo-700 disabled:bg-indigo-400 text-white rounded-xl shadow-md shadow-indigo-600/10 font-medium transition-all text-sm cursor-pointer"
            >
              <RefreshCw className={`w-4 h-4 ${rebuilding ? 'animate-spin' : ''}`} />
              <span>{rebuilding ? 'Menganalisis Ulang...' : 'Sinkronisasi AI Genome'}</span>
            </button>
          )}
          {onBack && (
            <button
              onClick={onBack}
              className="px-4 py-2.5 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-900 rounded-xl transition-all text-sm font-medium"
            >
              Kembali
            </button>
          )}
        </div>
      </div>

      <AnimatePresence mode="wait">
        {loading ? (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="flex flex-col items-center justify-center py-20 bg-white/50 dark:bg-slate-900/40 rounded-3xl border border-slate-100 dark:border-slate-800/80 shadow-sm backdrop-blur-md"
          >
            <div className="relative mb-6">
              <Dna className="w-16 h-16 text-indigo-600 dark:text-indigo-400 animate-spin" style={{ animationDuration: '3s' }} />
              <div className="absolute inset-0 flex items-center justify-center animate-ping opacity-35 text-indigo-500">
                <Dna className="w-16 h-16" />
              </div>
            </div>
            <h3 className="text-xl font-bold text-slate-800 dark:text-slate-200">Mengekstrak Genom Pengetahuan...</h3>
            <p className="text-slate-400 text-sm mt-1 max-w-md text-center px-4">
              AI sedang membaca data historis kuis, mengelompokkan subtopic pembelajaran, dan memetakan tingkat kepakaran kognitifmu.
            </p>
          </motion.div>
        ) : error ? (
          <motion.div 
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="p-8 bg-red-50 dark:bg-red-950/20 border border-red-100 dark:border-red-900/30 rounded-2xl flex items-start gap-4 text-red-800 dark:text-red-300"
          >
            <AlertCircle className="w-6 h-6 flex-shrink-0 mt-0.5 text-red-600" />
            <div>
              <h3 className="font-bold text-lg mb-1">Gagal Sinkronisasi Genom</h3>
              <p className="text-sm text-red-700/80 dark:text-red-300/80 mb-4">{error}</p>
              <button 
                onClick={() => fetchGenome()}
                className="px-4 py-2 bg-red-600 hover:bg-red-700 text-white rounded-xl text-sm font-medium transition-all"
              >
                Coba Lagi
              </button>
            </div>
          </motion.div>
        ) : genome && !genome.hasData ? (
          <motion.div 
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            className="p-8 bg-white dark:bg-slate-950 border border-slate-100 dark:border-slate-800/60 rounded-3xl text-center shadow-lg max-w-xl mx-auto"
          >
            <div className="inline-flex p-4 bg-indigo-50 dark:bg-indigo-950/30 rounded-full text-indigo-600 dark:text-indigo-400 mb-4">
              <Brain className="w-10 h-10 animate-pulse" />
            </div>
            <h3 className="text-xl font-bold text-slate-800 dark:text-slate-100 mb-2">Genom Pengetahuan Kosong</h3>
            <p className="text-slate-500 dark:text-slate-400 text-sm leading-relaxed mb-6">
              Halo <span className="font-bold text-indigo-500">{nickname}</span>, kamu belum memiliki riwayat pengerjaan kuis. Selesaikan setidaknya satu kuis terlebih dahulu untuk memicu visualisasi peta kompetensi kognitif yang dinamis ini!
            </p>
            {onBack && (
              <button 
                onClick={onBack}
                className="px-6 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white font-medium rounded-xl text-sm shadow-md transition-all"
              >
                Pilih Kuis Sekarang
              </button>
            )}
          </motion.div>
        ) : genome ? (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="grid grid-cols-1 lg:grid-cols-12 gap-6"
          >
            {/* Left/Top Column: General Archetype and Metrics (4 cols) */}
            <div className="lg:col-span-4 flex flex-col gap-6">
              
              {/* Profile Card & Progress Indicator */}
              <div className="bg-gradient-to-br from-indigo-900 to-slate-950 dark:from-indigo-950 dark:to-slate-950 text-white p-6 rounded-3xl shadow-xl border border-indigo-500/20 relative overflow-hidden">
                <div className="absolute -right-10 -bottom-10 opacity-10 text-white">
                  <Dna className="w-48 h-48 animate-pulse" />
                </div>
                
                {/* AI Label */}
                {genome.isAiGenerated && (
                  <div className="absolute top-4 right-4 flex items-center gap-1 px-2.5 py-1 bg-indigo-500/30 backdrop-blur-md rounded-full border border-indigo-400/20 text-xs font-semibold text-indigo-300">
                    <Sparkles className="w-3 h-3 text-amber-300" />
                    <span>AI Evaluated</span>
                  </div>
                )}

                <div className="flex items-center gap-3 mb-6">
                  <div className="p-3 bg-indigo-500/20 border border-indigo-400/20 rounded-2xl">
                    <Award className="w-6 h-6 text-indigo-300" />
                  </div>
                  <div>
                    <span className="text-xs text-indigo-300 uppercase font-black tracking-widest">Karakter Kognitif</span>
                    <h2 className="text-xl font-bold font-sans tracking-tight text-white">{genome.studentArchetype}</h2>
                  </div>
                </div>

                <p className="text-slate-300 text-sm leading-relaxed mb-6 font-medium">
                  "{genome.archetypeDescription}"
                </p>

                {/* Circular Indicator */}
                <div className="flex flex-col items-center py-4 bg-slate-900/50 backdrop-blur-sm rounded-2xl border border-white/5">
                  <div className="relative w-28 h-28 flex items-center justify-center">
                    {/* SVG Circle Gauge */}
                    <svg className="absolute w-full h-full transform -rotate-90">
                      <circle 
                        cx="56" 
                        cy="56" 
                        r="48" 
                        className="text-slate-800" 
                        strokeWidth="8" 
                        stroke="currentColor" 
                        fill="transparent" 
                      />
                      <circle 
                        cx="56" 
                        cy="56" 
                        r="48" 
                        className="text-indigo-400" 
                        strokeWidth="8" 
                        strokeDasharray={2 * Math.PI * 48}
                        strokeDashoffset={2 * Math.PI * 48 * (1 - genome.overallProgress / 100)}
                        strokeLinecap="round"
                        stroke="currentColor" 
                        fill="transparent" 
                      />
                    </svg>
                    <div className="text-center">
                      <span className="text-2xl font-black text-white">{genome.overallProgress}%</span>
                      <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">Mastery</p>
                    </div>
                  </div>
                  <span className="text-xs text-slate-300 font-semibold mt-3">Rata-Rata Kompetensi Penguasaan</span>
                </div>
              </div>

              {/* Subject Breakdown Progress Bars */}
              <div className="bg-white dark:bg-slate-900 p-6 rounded-3xl shadow-sm border border-slate-100 dark:border-slate-800/80">
                <div className="flex items-center gap-2 mb-4">
                  <Target className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
                  <h3 className="font-bold text-slate-800 dark:text-slate-200">Penguasaan per Bidang</h3>
                </div>

                <div className="space-y-4">
                  {genome.categories.map((cat, idx) => {
                    const styling = getColorClass(cat.color);
                    return (
                      <div key={idx} className="space-y-1.5">
                        <div className="flex justify-between items-center text-xs">
                          <span className="font-bold text-slate-700 dark:text-slate-300">{cat.name}</span>
                          <span className={`px-2 py-0.5 rounded-md font-semibold text-[10px] ${styling.bg} ${styling.text}`}>
                            {cat.percentage}% ({cat.totalQuizzes} kuis)
                          </span>
                        </div>
                        <div className="w-full h-2.5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                          <motion.div 
                            initial={{ width: 0 }}
                            animate={{ width: `${cat.percentage}%` }}
                            transition={{ duration: 1, delay: idx * 0.1 }}
                            className={`h-full rounded-full ${styling.progress}`}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

            </div>

            {/* Right/Bottom Column: Dynamic Competencies (8 cols) */}
            <div className="lg:col-span-8 flex flex-col gap-6">

              {/* Fine-grained Skills Grid (Bento Grid) */}
              <div className="bg-white dark:bg-slate-900 p-6 rounded-3xl shadow-sm border border-slate-100 dark:border-slate-800/80">
                <div className="flex items-center justify-between mb-4">
                  <div className="flex items-center gap-2">
                    <Brain className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
                    <h3 className="font-bold text-slate-800 dark:text-slate-200">Bento Peta Genom Sub-Materi</h3>
                  </div>
                  <span className="text-[10px] uppercase tracking-wider font-bold text-slate-400">Klik komponen untuk detail</span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {genome.skills.map((skill, idx) => {
                    const statusConfig = getStatusBadge(skill.status);
                    const isLow = skill.mastery < 70;
                    return (
                      <motion.div
                        whileHover={{ scale: 1.01 }}
                        whileTap={{ scale: 0.99 }}
                        key={idx}
                        onClick={() => setSelectedSkill(skill)}
                        className="p-4 bg-slate-50 dark:bg-slate-950/40 rounded-2xl border border-slate-100 dark:border-slate-800/40 hover:border-indigo-200 dark:hover:border-indigo-900/50 hover:bg-indigo-50/20 dark:hover:bg-indigo-950/10 cursor-pointer transition-all flex flex-col justify-between"
                      >
                        <div className="flex justify-between items-start mb-2">
                          <div>
                            <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">{skill.parentCategory}</span>
                            <h4 className="font-bold text-slate-800 dark:text-slate-200 text-sm line-clamp-1">{skill.name}</h4>
                          </div>
                          <span className={`text-[9px] px-2 py-0.5 rounded-full font-black ${statusConfig.style}`}>
                            {statusConfig.label}
                          </span>
                        </div>

                        <div className="mt-4 flex items-center justify-between">
                          <div className="w-2/3">
                            <div className="flex justify-between items-center text-[10px] mb-1">
                              <span className="text-slate-400">Tingkat Akurasi</span>
                              <span className="font-bold text-slate-700 dark:text-slate-300">{skill.mastery}%</span>
                            </div>
                            <div className="w-full h-1.5 bg-slate-200 dark:bg-slate-800 rounded-full overflow-hidden">
                              <div 
                                className={`h-full rounded-full ${isLow ? 'bg-amber-500' : 'bg-emerald-500'}`} 
                                style={{ width: `${skill.mastery}%` }} 
                              />
                            </div>
                          </div>
                          
                          <div className="flex items-center gap-1 text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors">
                            <span className="text-[10px] font-bold">Detail</span>
                            <ArrowUpRight className="w-3.5 h-3.5" />
                          </div>
                        </div>
                      </motion.div>
                    );
                  })}
                </div>
              </div>

              {/* Dynamic Insights & Action Steps Grouped */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                
                {/* Insights Panel */}
                <div className="bg-white dark:bg-slate-900 p-6 rounded-3xl shadow-sm border border-slate-100 dark:border-slate-800/80">
                  <div className="flex items-center gap-2 mb-4">
                    <TrendingUp className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
                    <h3 className="font-bold text-slate-800 dark:text-slate-200">Temuan Pola Belajar</h3>
                  </div>

                  <ul className="space-y-3">
                    {genome.growthInsights.map((insight, idx) => (
                      <li key={idx} className="flex gap-2 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                        <span className="text-indigo-500 font-bold mt-0.5">▪</span>
                        <span>{insight}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                {/* Study Roadmaps / Action Items */}
                <div className="bg-white dark:bg-slate-900 p-6 rounded-3xl shadow-sm border border-slate-100 dark:border-slate-800/80">
                  <div className="flex items-center gap-2 mb-4">
                    <Compass className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
                    <h3 className="font-bold text-slate-800 dark:text-slate-200">Rencana Pembelajaran</h3>
                  </div>

                  <div className="space-y-3">
                    {genome.learningPath.map((step, idx) => {
                      const isHigh = step.priority.toLowerCase() === 'high';
                      const isMed = step.priority.toLowerCase() === 'medium';
                      
                      const priorityColor = isHigh 
                        ? 'bg-rose-100 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300' 
                        : isMed
                          ? 'bg-amber-100 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300'
                          : 'bg-slate-100 dark:bg-slate-850 text-slate-600 dark:text-slate-400';

                      return (
                        <div key={idx} className="p-3 bg-slate-50 dark:bg-slate-950/20 rounded-xl border border-slate-100 dark:border-slate-800/30 flex gap-3">
                          <div className="flex flex-col items-center justify-start">
                            <span className={`text-[8px] px-1.5 py-0.5 rounded-md font-black uppercase tracking-wider ${priorityColor}`}>
                              {step.priority}
                            </span>
                          </div>
                          <div>
                            <h4 className="font-bold text-slate-800 dark:text-slate-200 text-xs">{step.title}</h4>
                            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 leading-relaxed">{step.description}</p>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

              </div>

            </div>
          </motion.div>
        ) : null}
      </AnimatePresence>

      {/* Skill Detail Modal */}
      <AnimatePresence>
        {selectedSkill && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
            <motion.div 
              initial={{ opacity: 0, scale: 0.95, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 10 }}
              className="bg-white dark:bg-slate-900 rounded-3xl max-w-lg w-full overflow-hidden shadow-2xl border border-slate-100 dark:border-slate-800"
            >
              {/* Modal Banner */}
              <div className="p-6 bg-gradient-to-r from-indigo-600 to-indigo-800 text-white relative">
                <Dna className="absolute -right-6 -bottom-6 w-32 h-32 opacity-10" />
                <span className="text-[10px] bg-white/20 px-2 py-0.5 rounded-md font-black uppercase tracking-wider mb-2 inline-block">
                  {selectedSkill.parentCategory}
                </span>
                <h3 className="text-xl font-bold">{selectedSkill.name}</h3>
                <p className="text-indigo-200 text-xs mt-1">Status Kompetensi: <span className="font-black underline">{getStatusBadge(selectedSkill.status).label}</span></p>
              </div>

              {/* Modal Body */}
              <div className="p-6 space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div className="bg-slate-50 dark:bg-slate-950 p-3 rounded-2xl border border-slate-100 dark:border-slate-800/40">
                    <span className="text-[10px] text-slate-400 font-bold uppercase block mb-0.5">Tingkat Akurasi</span>
                    <span className="text-2xl font-black text-slate-800 dark:text-slate-100">{selectedSkill.mastery}%</span>
                  </div>
                  <div className="bg-slate-50 dark:bg-slate-950 p-3 rounded-2xl border border-slate-100 dark:border-slate-800/40">
                    <span className="text-[10px] text-slate-400 font-bold uppercase block mb-0.5">Soal Teranalisis</span>
                    <span className="text-2xl font-black text-slate-800 dark:text-slate-100">{selectedSkill.questionsAnalyzed} Soal</span>
                  </div>
                </div>

                <div className="space-y-1.5 pt-2 border-t border-slate-100 dark:border-slate-800/50">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-indigo-600 dark:text-indigo-400">
                    <Sparkles className="w-4 h-4 text-amber-500 animate-spin" style={{ animationDuration: '4s' }} />
                    <span>Rekomendasi Diagnostik Heuristik</span>
                  </div>
                  <p className="text-slate-600 dark:text-slate-300 text-sm leading-relaxed bg-indigo-50/25 dark:bg-indigo-950/10 p-3.5 rounded-2xl border border-indigo-100/50 dark:border-indigo-950/50">
                    {selectedSkill.unresolvedIssues}
                  </p>
                </div>
              </div>

              {/* Modal Footer */}
              <div className="px-6 py-4 bg-slate-50 dark:bg-slate-950 flex justify-end">
                <button
                  onClick={() => setSelectedSkill(null)}
                  className="px-5 py-2 bg-slate-800 hover:bg-slate-700 dark:bg-slate-850 dark:hover:bg-slate-800 text-white font-medium text-xs rounded-xl transition-all"
                >
                  Tutup Diagnostik
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

    </div>
  );
}
