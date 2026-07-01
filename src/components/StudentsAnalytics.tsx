import React, { useState, useEffect } from 'react';
import { playClick } from '../lib/audio';
import { 
  Users, Clock, Target, AlertTriangle, ArrowLeft, Calendar, Award, 
  CheckCircle2, BookOpen, TrendingUp, Download, Share2, Image as ImageIcon, 
  Sparkles, X, Smartphone, Heart, Trophy, Star, Edit3
} from 'lucide-react';
import { 
  ResponsiveContainer, 
  AreaChart, 
  Area, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip 
} from 'recharts';
import html2canvas from 'html2canvas';

interface StudentData {
  nickname: string;
  total_quizzes: string;
  avg_accuracy: string;
  avg_time_taken: string;
  all_weaknesses: string;
  fullname?: string;
  email?: string;
  kelas?: string;
  sekolah?: string;
}

interface AttemptData {
  id: number;
  quiz_id: number;
  score: number;
  total: number;
  time_taken: number;
  weaknesses: string;
  created_at: string;
  quiz_title: string | null;
  quiz_category: string | null;
  quiz_mode?: string;
}

const getModeLabelAndStyle = (mode?: string) => {
  const m = (mode || 'latihan').toLowerCase();
  switch (m) {
    case 'ujian':
      return { label: '📝 Ujian', style: 'bg-amber-50 dark:bg-amber-950/40 text-amber-600 dark:text-amber-400 border-amber-100 dark:border-amber-900/30' };
    case 'marathon':
      return { label: '⚡ Marathon', style: 'bg-blue-50 dark:bg-blue-950/40 text-blue-600 dark:text-blue-400 border-blue-100 dark:border-blue-900/30' };
    case 'survival':
      return { label: '💀 Survival', style: 'bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 border-rose-100 dark:border-rose-900/30' };
    case 'latihan':
    default:
      return { label: '📖 Latihan', style: 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 border-emerald-100 dark:border-emerald-900/30' };
  }
};

export default function StudentsAnalytics() {
  const [students, setStudents] = useState<StudentData[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [deletingNickname, setDeletingNickname] = useState<string | null>(null);

  const handleDeleteStudent = async (nickname: string) => {
    try {
      const response = await fetch(`/api/students/${encodeURIComponent(nickname)}`, {
        method: 'DELETE'
      });
      if (!response.ok) {
        throw new Error('Gagal menghapus siswa dari database.');
      }
      setStudents(prev => prev.filter(s => s.nickname !== nickname));
      setDeletingNickname(null);
    } catch (err: any) {
      console.error(err);
      setError(err.message || 'Terjadi kesalahan saat menghapus siswa.');
    }
  };

  // Detail view state
  const [selectedStudent, setSelectedStudent] = useState<StudentData | null>(null);
  const [attempts, setAttempts] = useState<AttemptData[]>([]);
  const [loadingAttempts, setLoadingAttempts] = useState(false);
  const [attemptsError, setAttemptsError] = useState<string | null>(null);

  // Profile Custom Editing states
  const [isEditing, setIsEditing] = useState(false);
  const [editFullname, setEditFullname] = useState('');
  const [editEmail, setEditEmail] = useState('');
  const [editKelas, setEditKelas] = useState('');
  const [editSekolah, setEditSekolah] = useState('');
  const [savingEdit, setSavingEdit] = useState(false);
  const [editError, setEditError] = useState<string | null>(null);

  const startProfileEditing = () => {
    if (!selectedStudent) return;
    setEditFullname(selectedStudent.fullname || '');
    setEditEmail(selectedStudent.email || '');
    setEditKelas(selectedStudent.kelas || '');
    setEditSekolah(selectedStudent.sekolah || '');
    setEditError(null);
    setIsEditing(true);
  };

  const handleSaveProfileEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    playClick();
    if (!selectedStudent) return;
    setSavingEdit(true);
    setEditError(null);

    try {
      const response = await fetch('/api/students/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          nickname: selectedStudent.nickname,
          fullname: editFullname.trim(),
          email: editEmail.trim(),
          kelas: editKelas.trim(),
          sekolah: editSekolah.trim()
        })
      });

      if (!response.ok) {
        throw new Error('Gagal menyimpan perubahan profil.');
      }

      const updatedStudent: StudentData = {
        ...selectedStudent,
        fullname: editFullname.trim(),
        email: editEmail.trim(),
        kelas: editKelas.trim(),
        sekolah: editSekolah.trim()
      };

      // Update in selectedStudent
      setSelectedStudent(updatedStudent);
      
      // Update in students list
      setStudents(prev => prev.map(s => s.nickname === selectedStudent.nickname ? updatedStudent : s));
      
      setIsEditing(false);
    } catch (err: any) {
      console.error(err);
      setEditError(err.message || 'Terjadi kesalahan saat menyimpan.');
    } finally {
      setSavingEdit(false);
    }
  };

  // Report sharing states
  const [showReportModal, setShowReportModal] = useState(false);
  const [reportTemplate, setReportTemplate] = useState<'story' | 'certificate'>('story');
  const [isGenerating, setIsGenerating] = useState(false);

  useEffect(() => {
    fetch('/api/students')
      .then(r => r.json())
      .then(data => {
        if (data.error) throw new Error(data.error);
        setStudents(data);
      })
      .catch(e => setError(e.message))
      .finally(() => setLoading(false));
  }, []);

  // Fetch attempts when student is selected
  useEffect(() => {
    if (!selectedStudent) {
      setAttempts([]);
      return;
    }
    setLoadingAttempts(true);
    setAttemptsError(null);
    fetch(`/api/students/${encodeURIComponent(selectedStudent.nickname)}/attempts`)
      .then(r => r.json())
      .then(data => {
        if (data.error) throw new Error(data.error);
        setAttempts(data);
      })
      .catch(e => setAttemptsError(e.message))
      .finally(() => setLoadingAttempts(false));
  }, [selectedStudent]);

  const getTopWeaknesses = (weaknessesStr: string) => {
    if (!weaknessesStr) return [];
    const arr = weaknessesStr.split(' | ').filter(w => w.trim() !== '');
    if (arr.length === 0) return [];
    
    // Count frequencies
    const counts: Record<string, number> = {};
    arr.forEach(w => {
      counts[w] = (counts[w] || 0) + 1;
    });

    // Sort by frequency
    return Object.entries(counts)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 3)
      .map(entry => entry[0]);
  };

  if (loading) {
    return <div className="text-center py-20 text-slate-500 font-bold animate-pulse">Memuat data siswa...</div>;
  }

  if (error) {
    return <div className="text-center py-20 text-rose-500 font-bold">{error}</div>;
  }

  // --- DETAIL VIEW ---
  if (selectedStudent) {
    const accuracy = parseFloat(selectedStudent.avg_accuracy || '0').toFixed(1);
    const timeTaken = parseFloat(selectedStudent.avg_time_taken || '0').toFixed(1);
    const topWeaknesses = getTopWeaknesses(selectedStudent.all_weaknesses);

    // Prepare chronological chart data for Recharts
    let runningSum = 0;
    const chartData = [...attempts]
      .reverse() // Oldest first to newest
      .map((attempt, idx) => {
        const attemptAccuracy = attempt.total > 0 ? Math.round((attempt.score / attempt.total) * 100) : 0;
        runningSum += attemptAccuracy;
        const movingAvg = Math.round(runningSum / (idx + 1));
        const dateObj = new Date(attempt.created_at);
        return {
          id: attempt.id,
          name: attempt.quiz_title || `Kuis ${idx + 1}`,
          accuracy: attemptAccuracy,
          avgAccuracy: movingAvg,
          date: dateObj.toLocaleDateString('id-ID', { day: 'numeric', month: 'short' }),
          quiz_category: attempt.quiz_category,
          time: attempt.time_taken
        };
      });

    // Custom tool tip inside the file scope, so it has access to attempts
    const CustomTooltip = ({ active, payload }: any) => {
      if (active && payload && payload.length) {
        const data = payload[0].payload;
        const originalAttempt = attempts.find(a => a.id === data.id);
        const formattedDate = originalAttempt 
          ? new Date(originalAttempt.created_at).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' })
          : '';
        return (
          <div className="bg-slate-900 dark:bg-slate-950 border border-slate-800 p-4 rounded-2xl shadow-xl text-white text-xs space-y-1.5 max-w-xs">
            <p className="font-black text-slate-200 leading-snug">{data.name}</p>
            <p className="text-slate-400 font-medium">Kategori: <span className="text-indigo-400 font-bold">{data.quiz_category || 'Kuis'}</span></p>
            {formattedDate && <p className="text-slate-400 font-medium">Waktu: <span className="text-slate-300 font-bold">{formattedDate}</span></p>}
            <div className="pt-2 border-t border-slate-800/80 space-y-1">
              <div className="flex justify-between gap-4">
                <span className="text-indigo-400 font-bold">Akurasi Skor:</span>
                <span className="font-black text-slate-100">{data.accuracy}%</span>
              </div>
              <div className="flex justify-between gap-4">
                <span className="text-emerald-400 font-bold">Rata-rata Bergerak:</span>
                <span className="font-black text-slate-100">{data.avgAccuracy}%</span>
              </div>
              <div className="flex justify-between gap-4">
                <span className="text-blue-400 font-bold">Durasi Kerja:</span>
                <span className="font-black text-slate-100">{data.time} dtk</span>
              </div>
            </div>
          </div>
        );
      }
      return null;
    };

    return (
      <div className="max-w-5xl mx-auto space-y-6">
        {/* Back Button */}
        <button 
          onClick={() => {
            playClick();
            setSelectedStudent(null);
          }}
          className="flex items-center gap-2 text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 font-bold transition mb-4 cursor-pointer"
        >
          <ArrowLeft className="w-5 h-5" />
          <span>Kembali ke Daftar Siswa</span>
        </button>

        {/* Student Profile Header Card */}
        <div className="bg-gradient-to-r from-slate-800 to-slate-950 text-white rounded-3xl p-6 sm:p-8 shadow-lg relative overflow-hidden">
          <div className="absolute right-0 top-0 translate-x-1/4 -translate-y-1/4 w-64 h-64 bg-blue-500/10 rounded-full blur-3xl pointer-events-none" />
          
          {isEditing ? (
            <form onSubmit={handleSaveProfileEdit} className="relative z-10 space-y-4">
              <div className="flex items-center justify-between border-b border-slate-700/50 pb-3">
                <h3 className="text-lg font-black flex items-center gap-2 text-indigo-400">
                  <Edit3 className="w-5 h-5" />
                  Kustomisasi Profil Siswa: <span className="text-white">{selectedStudent.nickname}</span>
                </h3>
                <button
                  type="button"
                  onClick={() => {
                    playClick();
                    setIsEditing(false);
                  }}
                  className="text-slate-400 hover:text-slate-200 font-bold text-sm cursor-pointer"
                >
                  Batal
                </button>
              </div>

              {editError && (
                <div className="bg-rose-500/10 border border-rose-500/30 text-rose-300 p-3 rounded-xl text-xs font-bold">
                  ⚠️ {editError}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-[10px] font-black text-slate-400 uppercase tracking-wider block">Nama Lengkap</label>
                  <input
                    type="text"
                    value={editFullname}
                    onChange={(e) => setEditFullname(e.target.value)}
                    required
                    placeholder="Nama Lengkap"
                    className="w-full bg-slate-900/60 border border-slate-800 focus:border-indigo-500 rounded-xl px-3.5 py-2.5 text-sm text-white font-semibold outline-none"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-[10px] font-black text-slate-400 uppercase tracking-wider block">Email</label>
                  <input
                    type="email"
                    value={editEmail}
                    onChange={(e) => setEditEmail(e.target.value)}
                    placeholder="alamat@email.com"
                    className="w-full bg-slate-900/60 border border-slate-800 focus:border-indigo-500 rounded-xl px-3.5 py-2.5 text-sm text-white font-semibold outline-none"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-[10px] font-black text-slate-400 uppercase tracking-wider block">Kelas</label>
                  <input
                    type="text"
                    value={editKelas}
                    onChange={(e) => setEditKelas(e.target.value)}
                    placeholder="XII IPA 1"
                    className="w-full bg-slate-900/60 border border-slate-800 focus:border-indigo-500 rounded-xl px-3.5 py-2.5 text-sm text-white font-semibold outline-none"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-[10px] font-black text-slate-400 uppercase tracking-wider block">Sekolah</label>
                  <input
                    type="text"
                    value={editSekolah}
                    onChange={(e) => setEditSekolah(e.target.value)}
                    placeholder="SMA Negeri 1"
                    className="w-full bg-slate-900/60 border border-slate-800 focus:border-indigo-500 rounded-xl px-3.5 py-2.5 text-sm text-white font-semibold outline-none"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    playClick();
                    setIsEditing(false);
                  }}
                  className="px-4 py-2 rounded-xl text-xs font-bold text-slate-400 hover:text-slate-200 transition cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={savingEdit}
                  className="bg-indigo-600 hover:bg-indigo-700 disabled:bg-slate-800 disabled:text-slate-500 px-5 py-2.5 rounded-xl text-xs font-extrabold transition text-white shadow-lg shadow-indigo-600/10 flex items-center gap-1.5 cursor-pointer"
                >
                  {savingEdit ? (
                    <>
                      <div className="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                      <span>Menyimpan...</span>
                    </>
                  ) : (
                    <>
                      <CheckCircle2 className="w-4 h-4" />
                      <span>Simpan Perubahan</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          ) : (
            <div className="relative z-10 flex flex-col xl:flex-row xl:items-center justify-between gap-6">
              <div className="flex flex-col md:flex-row md:items-center gap-6 grow">
                <div className="flex items-center gap-4">
                  <div className="w-16 h-16 bg-blue-600/30 border border-blue-500/30 text-blue-400 rounded-full flex items-center justify-center font-black text-3xl shadow-inner shrink-0">
                    {(selectedStudent.fullname || selectedStudent.nickname).charAt(0).toUpperCase()}
                  </div>
                  <div>
                    <h2 className="text-2xl sm:text-3xl font-black tracking-tight">
                      {selectedStudent.fullname || selectedStudent.nickname}
                    </h2>
                    <p className="text-xs text-slate-400 font-semibold mt-0.5">Username: {selectedStudent.nickname}</p>
                    {selectedStudent.email && (
                      <p className="text-xs text-slate-400 font-semibold mt-0.5">Email: {selectedStudent.email}</p>
                    )}
                    {(selectedStudent.kelas || selectedStudent.sekolah) && (
                      <div className="flex flex-wrap gap-x-4 gap-y-1 mt-2 text-sm text-slate-300 font-medium">
                        {selectedStudent.kelas && <span>Kelas: <strong className="text-white">{selectedStudent.kelas}</strong></span>}
                        {selectedStudent.sekolah && <span>Sekolah: <strong className="text-white">{selectedStudent.sekolah}</strong></span>}
                      </div>
                    )}
                    <p className="text-xs font-semibold text-slate-300 uppercase tracking-wider mt-2.5 flex items-center gap-1.5">
                      <span className="w-2.5 h-2.5 bg-green-500 rounded-full animate-ping" />
                      Siswa Terdaftar
                    </p>
                  </div>
                </div>

                {/* Quick Summary Badges */}
                <div className="flex flex-wrap gap-3">
                  <div className="bg-white/10 backdrop-blur-md px-4 py-2.5 rounded-2xl flex items-center gap-2 border border-white/5">
                    <Target className="w-4 h-4 text-emerald-400" />
                    <div>
                      <div className="text-[10px] font-bold text-slate-300 uppercase tracking-wider">Akurasi</div>
                      <div className="font-black text-sm">{accuracy}%</div>
                    </div>
                  </div>
                  <div className="bg-white/10 backdrop-blur-md px-4 py-2.5 rounded-2xl flex items-center gap-2 border border-white/5">
                    <Clock className="w-4 h-4 text-blue-400" />
                    <div>
                      <div className="text-[10px] font-bold text-slate-300 uppercase tracking-wider">Rata-rata Waktu</div>
                      <div className="font-black text-sm">{timeTaken} dtk</div>
                    </div>
                  </div>
                  <div className="bg-white/10 backdrop-blur-md px-4 py-2.5 rounded-2xl flex items-center gap-2 border border-white/5">
                    <BookOpen className="w-4 h-4 text-purple-400" />
                    <div>
                      <div className="text-[10px] font-bold text-slate-300 uppercase tracking-wider">Total Kuis</div>
                      <div className="font-black text-sm">{selectedStudent.total_quizzes}</div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Action buttons */}
              <div className="flex flex-col sm:flex-row gap-3 xl:self-center self-start w-full sm:w-auto shrink-0">
                <button
                  onClick={() => {
                    playClick();
                    startProfileEditing();
                  }}
                  className="bg-slate-800 hover:bg-slate-700 active:scale-[0.98] border border-slate-700 transition-all duration-150 cursor-pointer text-white px-5 py-3.5 rounded-2xl flex items-center justify-center gap-2 shadow-md font-extrabold text-sm w-full sm:w-auto shrink-0"
                >
                  <Edit3 className="w-4.5 h-4.5 text-indigo-400" />
                  <span>Kustomisasi Profil</span>
                </button>

                <button
                  onClick={() => {
                    playClick();
                    setShowReportModal(true);
                  }}
                  className="bg-gradient-to-r from-amber-500 to-orange-600 hover:from-amber-600 hover:to-orange-700 active:scale-[0.98] transition-all duration-150 cursor-pointer text-white px-5 py-3.5 rounded-2xl flex items-center justify-center gap-2 shadow-lg shadow-orange-500/20 font-extrabold text-sm w-full sm:w-auto shrink-0"
                >
                  <Share2 className="w-4.5 h-4.5" />
                  <span>Cetak / Bagikan Rapor</span>
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Recharts Performance Over Time Chart */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 shadow-sm">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 dark:border-slate-800/80 pb-4 mb-6">
            <div>
              <h3 className="text-lg font-black text-slate-800 dark:text-slate-100 flex items-center gap-2">
                <TrendingUp className="w-5 h-5 text-indigo-500" />
                Tren & Progres Akurasi Kuis
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                Visualisasi grafik akurasi dari kuis pertama hingga terbaru beserta tren rata-rata bergerak.
              </p>
            </div>
            {attempts.length > 0 && (
              <div className="flex flex-wrap items-center gap-4 text-xs font-semibold">
                <div className="flex items-center gap-1.5">
                  <span className="w-3 h-3 rounded-full bg-indigo-500" />
                  <span className="text-slate-600 dark:text-slate-300 font-bold">Akurasi Kuis</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="w-3 h-3 rounded bg-emerald-500" />
                  <span className="text-slate-600 dark:text-slate-300 font-bold">Tren Rata-rata</span>
                </div>
              </div>
            )}
          </div>

          {loadingAttempts ? (
            <div className="h-64 flex items-center justify-center text-slate-500 font-bold animate-pulse">
              Memproses grafik performa...
            </div>
          ) : attempts.length === 0 ? (
            <div className="h-64 flex flex-col items-center justify-center bg-slate-50 dark:bg-slate-900/50 rounded-2xl border border-dashed border-slate-200 dark:border-slate-800 text-slate-400 gap-2 text-center p-6">
              <TrendingUp className="w-10 h-10 text-slate-300" />
              <p className="font-bold text-sm text-slate-600">Grafik Belum Tersedia</p>
              <p className="text-xs max-w-sm text-slate-500">
                Siswa belum memiliki riwayat kuis untuk dianalisis dalam grafik performa.
              </p>
            </div>
          ) : (
            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={chartData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                  <defs>
                    <linearGradient id="colorAccuracy" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#6366f1" stopOpacity={0.2}/>
                      <stop offset="95%" stopColor="#6366f1" stopOpacity={0}/>
                    </linearGradient>
                    <linearGradient id="colorAvgAccuracy" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#10b981" stopOpacity={0.15}/>
                      <stop offset="95%" stopColor="#10b981" stopOpacity={0}/>
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" className="dark:stroke-slate-800/80" />
                  <XAxis 
                    dataKey="date" 
                    tick={{ fill: '#94a3b8', fontSize: 10, fontWeight: 600 }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis 
                    domain={[0, 100]} 
                    tick={{ fill: '#94a3b8', fontSize: 10, fontWeight: 600 }}
                    axisLine={false}
                    tickLine={false}
                    tickFormatter={(val) => `${val}%`}
                  />
                  <Tooltip content={<CustomTooltip />} />
                  <Area 
                    type="monotone" 
                    dataKey="accuracy" 
                    stroke="#6366f1" 
                    strokeWidth={2.5}
                    fillOpacity={1} 
                    fill="url(#colorAccuracy)" 
                  />
                  <Area 
                    type="monotone" 
                    dataKey="avgAccuracy" 
                    stroke="#10b981" 
                    strokeWidth={2}
                    strokeDasharray="4 4"
                    fillOpacity={1} 
                    fill="url(#colorAvgAccuracy)" 
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        {/* Global Weaknesses Summary */}
        {topWeaknesses.length > 0 && (
          <div className="bg-amber-50 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-900/30 p-5 rounded-2xl">
            <h3 className="font-bold text-amber-800 dark:text-amber-400 flex items-center gap-2 text-sm mb-3">
              <AlertTriangle className="w-5 h-5 shrink-0 text-amber-600" />
              Top 3 Kelemahan Terbanyak (Pertanyaan yang Sering Salah):
            </h3>
            <ul className="space-y-2">
              {topWeaknesses.map((w, wIdx) => (
                <li key={wIdx} className="text-xs font-semibold text-slate-700 dark:text-slate-300 bg-white/70 dark:bg-slate-900/60 p-3 rounded-xl border border-amber-100 dark:border-amber-900/20 leading-relaxed shadow-sm">
                  {wIdx + 1}. {w}
                </li>
              ))}
            </ul>
          </div>
        )}

        {/* History of Quiz Attempts */}
        <div className="space-y-4">
          <h3 className="text-lg font-black text-slate-800 dark:text-slate-100 flex items-center gap-2">
            <Calendar className="w-5 h-5 text-indigo-500" />
            Riwayat Percobaan & Aktivitas Kuis
          </h3>

          {loadingAttempts ? (
            <div className="text-center py-10 text-slate-500 font-bold animate-pulse">Memuat riwayat kuis...</div>
          ) : attemptsError ? (
            <div className="text-center py-10 text-rose-500 font-bold">{attemptsError}</div>
          ) : attempts.length === 0 ? (
            <div className="text-center py-12 bg-slate-50 dark:bg-slate-900/50 rounded-2xl border border-dashed border-slate-200 dark:border-slate-800 text-slate-500">
              Siswa ini belum pernah menyelesaikan kuis apa pun.
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4">
              {attempts.map((attempt) => {
                const attemptAccuracy = Math.round((attempt.score / attempt.total) * 100);
                const attemptDate = new Date(attempt.created_at).toLocaleDateString('id-ID', {
                  day: 'numeric',
                  month: 'long',
                  year: 'numeric',
                  hour: '2-digit',
                  minute: '2-digit'
                });

                const attemptWeaknesses = attempt.weaknesses
                  ? attempt.weaknesses.split(' | ').filter(w => w.trim() !== '')
                  : [];

                return (
                  <div key={attempt.id} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-sm hover:shadow-md transition duration-200 space-y-4">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 dark:border-slate-800/80 pb-4">
                      <div>
                        <div className="flex flex-wrap items-center gap-1.5 mb-2">
                          <span className="inline-block text-[10px] font-extrabold uppercase tracking-widest px-2.5 py-1 rounded-full bg-indigo-50 dark:bg-indigo-950/40 text-indigo-600 dark:text-indigo-400 border border-indigo-100 dark:border-indigo-900/30">
                            {attempt.quiz_category || 'Kuis'}
                          </span>
                          {(() => {
                            const mData = getModeLabelAndStyle(attempt.quiz_mode);
                            return (
                              <span className={`inline-block text-[10px] font-extrabold uppercase tracking-widest px-2.5 py-1 rounded-full border ${mData.style}`}>
                                {mData.label}
                              </span>
                            );
                          })()}
                        </div>
                        <h4 className="font-bold text-lg text-slate-800 dark:text-slate-100 leading-tight">
                          {attempt.quiz_title || 'Kuis Telah Dihapus'}
                        </h4>
                        <p className="text-xs text-slate-400 mt-1 flex items-center gap-1.5 font-medium">
                          <Calendar className="w-3.5 h-3.5" />
                          {attemptDate}
                        </p>
                      </div>

                      {/* Performance score circle/pill */}
                      <div className="flex items-center gap-3 shrink-0">
                        <div className="text-right">
                          <div className="text-xs font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider">Skor Diperoleh</div>
                          <div className="font-black text-lg text-slate-800 dark:text-slate-100">
                            {attempt.score} <span className="text-slate-400 font-semibold text-sm">/ {attempt.total} Soal</span>
                          </div>
                        </div>
                        <div className={`w-14 h-14 rounded-full flex flex-col items-center justify-center border-4 font-black text-sm ${
                          attemptAccuracy >= 80 
                            ? 'bg-emerald-50 border-emerald-500 text-emerald-600 dark:bg-emerald-950/20' 
                            : attemptAccuracy >= 50 
                            ? 'bg-amber-50 border-amber-500 text-amber-600 dark:bg-amber-950/20' 
                            : 'bg-rose-50 border-rose-500 text-rose-600 dark:bg-rose-950/20'
                        }`}>
                          {attemptAccuracy}%
                        </div>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
                      {/* Speed / Time taken */}
                      <div className="flex items-center gap-3">
                        <div className="p-2 bg-blue-50 dark:bg-blue-950/30 text-blue-600 rounded-lg shrink-0">
                          <Clock className="w-4 h-4" />
                        </div>
                        <div>
                          <div className="text-xs font-bold text-slate-400 uppercase tracking-wider">Durasi Pengerjaan</div>
                          <div className="font-bold text-sm text-slate-700 dark:text-slate-300">
                            {attempt.time_taken} detik
                          </div>
                        </div>
                      </div>

                      {/* Accuracy status badge */}
                      <div className="flex items-center gap-3">
                        <div className={`p-2 rounded-lg shrink-0 ${
                          attemptAccuracy >= 80 
                            ? 'bg-emerald-50 text-emerald-600 dark:bg-emerald-950/30' 
                            : 'bg-rose-50 text-rose-600 dark:bg-rose-950/30'
                        }`}>
                          <Award className="w-4 h-4" />
                        </div>
                        <div>
                          <div className="text-xs font-bold text-slate-400 uppercase tracking-wider">Predikat Kelulusan</div>
                          <div className={`font-bold text-sm ${
                            attemptAccuracy >= 80 
                              ? 'text-emerald-600 dark:text-emerald-400' 
                              : attemptAccuracy >= 50 
                              ? 'text-amber-600 dark:text-amber-400' 
                              : 'text-rose-600 dark:text-rose-400'
                          }`}>
                            {attemptAccuracy >= 80 ? 'Sangat Baik 🏆' : attemptAccuracy >= 50 ? 'Cukup Baik 👍' : 'Butuh Latihan Lebih 📚'}
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Show weaknesses of this specific attempt */}
                    {attemptWeaknesses.length > 0 && (
                      <div className="mt-4 pt-4 border-t border-slate-100 dark:border-slate-800/80 space-y-2">
                        <div className="text-xs font-bold text-rose-500 flex items-center gap-1">
                          <AlertTriangle className="w-3.5 h-3.5" />
                          Jawaban Salah / Perlu Perbaikan:
                        </div>
                        <ul className="grid grid-cols-1 gap-1.5 pl-1">
                          {attemptWeaknesses.map((w, wIdx) => (
                            <li key={wIdx} className="text-xs font-medium text-slate-600 dark:text-slate-400 flex items-start gap-2">
                              <span className="text-rose-500 font-bold shrink-0">✕</span>
                              <span>{w}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* --- REPORT CARD SHARING ENGINE --- */}
        {(() => {
          const perfectScoresCount = attempts.filter(a => a.total > 0 && a.score === a.total).length;
          const highestScorePercent = attempts.length > 0 
            ? Math.max(...attempts.map(a => a.total > 0 ? Math.round((a.score / a.total) * 100) : 0))
            : 0;

          const StoryTemplate = () => (
            <div className="bg-gradient-to-b from-slate-950 via-slate-900 to-indigo-950 text-white font-sans p-8 flex flex-col justify-between relative shadow-2xl border border-indigo-950" style={{ width: '450px', height: '800px' }}>
              <div className="absolute top-1/4 right-0 w-64 h-64 bg-indigo-500/10 rounded-full blur-3xl pointer-events-none" />
              <div className="absolute bottom-1/4 left-0 w-64 h-64 bg-pink-500/10 rounded-full blur-3xl pointer-events-none" />
              
              <div className="space-y-6 relative z-10">
                {/* Header */}
                <div className="flex items-center justify-between border-b border-white/10 pb-4">
                  <div className="flex items-center gap-2">
                    <div className="w-8 h-8 rounded-xl bg-indigo-600 flex items-center justify-center font-black text-sm">AI</div>
                    <div>
                      <span className="text-xs font-black tracking-widest text-indigo-400">KUISIN AI</span>
                      <p className="text-[9px] text-slate-400 font-bold tracking-wider">RAPOR PRESTASI BELAJAR</p>
                    </div>
                  </div>
                  <div className="text-[10px] font-black uppercase tracking-wider text-slate-300 bg-white/5 border border-white/10 px-2.5 py-1 rounded-full">
                    {new Date().toLocaleDateString('id-ID', { year: 'numeric', month: 'short' })}
                  </div>
                </div>

                {/* Avatar/Name */}
                <div className="text-center py-4 space-y-3">
                  <div className="inline-flex w-20 h-20 bg-gradient-to-tr from-indigo-500 to-purple-600 text-white rounded-full items-center justify-center font-black text-4xl shadow-lg border-2 border-indigo-400/20">
                    {(selectedStudent.fullname || selectedStudent.nickname).charAt(0).toUpperCase()}
                  </div>
                  <div>
                    <h2 className="text-3xl font-black tracking-tight text-white">{selectedStudent.fullname || selectedStudent.nickname}</h2>
                    {(selectedStudent.kelas || selectedStudent.sekolah) && (
                      <p className="text-xs font-bold text-slate-300 mt-1">
                        {selectedStudent.kelas && `Kelas: ${selectedStudent.kelas}`}
                        {selectedStudent.kelas && selectedStudent.sekolah && ' • '}
                        {selectedStudent.sekolah && `${selectedStudent.sekolah}`}
                      </p>
                    )}
                    <p className="text-xs font-bold text-indigo-400 uppercase tracking-widest flex items-center justify-center gap-1.5 mt-1.5">
                      <Sparkles className="w-3.5 h-3.5 text-indigo-400" />
                      Siswa Berprestasi
                    </p>
                  </div>
                </div>

                {/* Grid stats */}
                <div className="grid grid-cols-2 gap-4">
                  <div className="bg-white/5 border border-white/10 rounded-2xl p-4 space-y-1 relative overflow-hidden">
                    <Target className="w-5 h-5 text-emerald-400 absolute right-3 top-3 opacity-30" />
                    <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Rata-rata Akurasi</p>
                    <p className="text-2xl font-black text-emerald-400">{accuracy}%</p>
                  </div>
                  
                  <div className="bg-white/5 border border-white/10 rounded-2xl p-4 space-y-1 relative overflow-hidden">
                    <BookOpen className="w-5 h-5 text-blue-400 absolute right-3 top-3 opacity-30" />
                    <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Kuis Selesai</p>
                    <p className="text-2xl font-black text-blue-400">{selectedStudent.total_quizzes}</p>
                  </div>

                  <div className="bg-white/5 border border-white/10 rounded-2xl p-4 space-y-1 relative overflow-hidden">
                    <Clock className="w-5 h-5 text-purple-400 absolute right-3 top-3 opacity-30" />
                    <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Rata-rata Durasi</p>
                    <p className="text-2xl font-black text-purple-400">{timeTaken}s</p>
                  </div>

                  <div className="bg-white/5 border border-white/10 rounded-2xl p-4 space-y-1 relative overflow-hidden">
                    <Trophy className="w-5 h-5 text-amber-400 absolute right-3 top-3 opacity-30" />
                    <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Skor Tertinggi</p>
                    <p className="text-2xl font-black text-amber-400">{highestScorePercent}%</p>
                  </div>
                </div>

                {/* Achievements */}
                <div className="bg-indigo-950/40 border border-indigo-900/40 rounded-2xl p-4 space-y-2.5">
                  <p className="text-[11px] font-bold text-indigo-400 uppercase tracking-wider flex items-center gap-1.5">
                    <Award className="w-4 h-4 text-amber-400 animate-bounce" /> Pencapaian Utama / Achievements
                  </p>
                  <div className="space-y-2 text-xs text-slate-200">
                    <div className="flex items-center gap-2">
                      <span className="text-emerald-400 font-extrabold">✓</span>
                      <span>Menuntaskan {selectedStudent.total_quizzes} topik kuis AI dengan gemilang</span>
                    </div>
                    {perfectScoresCount > 0 && (
                      <div className="flex items-center gap-2">
                        <span className="text-amber-400 font-extrabold">🏆</span>
                        <span>Mencetak skor sempurna 100% sebanyak {perfectScoresCount} kali!</span>
                      </div>
                    )}
                    <div className="flex items-center gap-2">
                      <span className="text-blue-400 font-extrabold">🚀</span>
                      <span>Kecepatan berpikir tinggi: rata-rata {timeTaken} detik</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Footer and QR mockup */}
              <div className="border-t border-white/10 pt-4 flex items-center justify-between relative z-10">
                <div>
                  <p className="text-xs font-bold text-white">Mari Belajar Bersama KuisIn AI</p>
                  <p className="text-[9px] text-slate-400">Asah keahlianmu, jadilah nomor satu!</p>
                </div>
                <div className="bg-white p-1.5 rounded-xl flex items-center justify-center shrink-0 shadow-lg">
                  <div className="grid grid-cols-4 gap-0.5 w-10 h-10">
                    {[...Array(16)].map((_, i) => (
                      <div key={i} className={`w-2.5 h-2.5 ${((i + 3) * 7) % 3 === 0 || i % 5 === 0 ? 'bg-slate-900' : 'bg-transparent'}`} />
                    ))}
                  </div>
                </div>
              </div>
            </div>
          );

          const CertificateTemplate = () => (
            <div className="bg-slate-950 text-white font-sans p-10 flex flex-col justify-between relative border-[12px] border-slate-900" style={{ width: '640px', height: '480px' }}>
              <div className="absolute top-4 left-4 right-4 bottom-4 border-2 border-amber-500/40 rounded-xl pointer-events-none" />
              <div className="absolute top-6 left-6 right-6 bottom-6 border border-amber-500/10 rounded-lg pointer-events-none" />
              
              <div className="text-center space-y-6 relative z-10 pt-4">
                <div className="flex justify-center">
                  <div className="w-12 h-12 rounded-full bg-amber-500/10 border border-amber-500/30 flex items-center justify-center text-amber-500 shadow-md shadow-amber-500/5">
                    <Trophy className="w-6 h-6 text-amber-400" />
                  </div>
                </div>
                
                <div className="space-y-1">
                  <h1 className="text-2xl font-serif font-black tracking-widest text-amber-400 uppercase">Sertifikat Prestasi Belajar</h1>
                  <p className="text-[9px] font-extrabold uppercase tracking-widest text-slate-500">Awarded by KuisIn AI Learning Platform</p>
                </div>

                <div className="space-y-3 py-2">
                  <p className="text-[11px] italic text-slate-400">Dengan ini memberikan penghargaan setinggi-tingginya kepada:</p>
                  <h2 className="text-3xl font-serif font-black tracking-wide text-amber-300 py-1 border-b border-amber-500/20 max-w-md mx-auto">{selectedStudent.fullname || selectedStudent.nickname}</h2>
                  {(selectedStudent.kelas || selectedStudent.sekolah) && (
                    <p className="text-xs text-slate-300 italic font-medium -mt-2">
                      {selectedStudent.kelas && `Kelas: ${selectedStudent.kelas}`}
                      {selectedStudent.kelas && selectedStudent.sekolah && ' | '}
                      {selectedStudent.sekolah && `Sekolah: ${selectedStudent.sekolah}`}
                    </p>
                  )}
                  <p className="text-[11px] leading-relaxed text-slate-300 max-w-lg mx-auto mt-1">
                    Atas ketekunan, dedikasi, dan pencapaian luar biasa dalam menyelesaikan rangkaian kuis interaktif bertenaga AI dengan statistik performa sebagai berikut:
                  </p>
                </div>
                
                <div className="inline-flex items-center gap-6 bg-amber-500/5 border border-amber-500/20 px-5 py-2.5 rounded-2xl">
                  <div>
                    <span className="block text-[8px] font-black text-slate-500 uppercase tracking-widest text-left">Akurasi Rata-rata</span>
                    <span className="text-2xl font-black text-amber-400">{accuracy}%</span>
                  </div>
                  <div className="w-px h-8 bg-amber-500/20" />
                  <div>
                    <span className="block text-[8px] font-black text-slate-500 uppercase tracking-widest text-left">Total Kuis</span>
                    <span className="text-2xl font-black text-amber-400">{selectedStudent.total_quizzes} Topik</span>
                  </div>
                  <div className="w-px h-8 bg-amber-500/20" />
                  <div>
                    <span className="block text-[8px] font-black text-slate-500 uppercase tracking-widest text-left">Sempurna (100%)</span>
                    <span className="text-2xl font-black text-amber-400">{perfectScoresCount} Kali</span>
                  </div>
                </div>
              </div>

              <div className="relative z-10 flex items-end justify-between px-6 border-t border-white/5 pt-4">
                <div className="text-left space-y-1">
                  <p className="text-[8px] font-black text-slate-500 uppercase tracking-widest">Tanggal Cetak</p>
                  <p className="text-xs font-bold text-slate-300">{new Date().toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' })}</p>
                </div>
                
                <div className="text-center">
                  <p className="text-[9px] font-black tracking-widest text-amber-400 bg-amber-500/10 border border-amber-500/30 px-3 py-1 rounded-full uppercase">GOLD SEAL</p>
                </div>

                <div className="text-right space-y-1">
                  <p className="text-[8px] font-black text-slate-500 uppercase tracking-widest">Verifikasi</p>
                  <p className="text-xs font-black italic text-indigo-400 font-serif">KuisIn Engine AI</p>
                </div>
              </div>
            </div>
          );

          const downloadReportImage = async () => {
            const reportEl = document.getElementById('report-export-target');
            if (!reportEl) return;
            
            setIsGenerating(true);
            try {
              // Wait briefly to make sure rendering is settled
              await new Promise(r => setTimeout(r, 100));

              const canvas = await html2canvas(reportEl, {
                useCORS: true,
                scale: 2.5, // Ultra-crisp quality specifically for sharing on Instagram / WhatsApp
                logging: false,
                allowTaint: true,
              });
              
              const imgUrl = canvas.toDataURL('image/png', 1.0);
              const link = document.createElement('a');
              link.href = imgUrl;
              link.download = `Rapor_${selectedStudent.nickname}_${reportTemplate === 'story' ? 'Story_IG_WA' : 'Sertifikat_Prestasi'}.png`;
              link.click();
            } catch (err) {
              console.error('Failed to generate image:', err);
              alert('Gagal menghasilkan gambar rapor. Silakan coba beberapa saat lagi.');
            } finally {
              setIsGenerating(false);
            }
          };

          return (
            <>
              {/* Offscreen target container precisely rendered for high-res capture */}
              <div className="fixed top-[-9999px] left-[-9999px] pointer-events-none">
                <div id="report-export-target" className="overflow-hidden bg-slate-950">
                  {reportTemplate === 'story' ? <StoryTemplate /> : <CertificateTemplate />}
                </div>
              </div>

              {/* Modern Share Preview Modal */}
              {showReportModal && (
                <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-md z-50 flex items-center justify-center p-4 overflow-y-auto">
                  <div className="bg-slate-900 border border-slate-800 rounded-3xl max-w-4xl w-full grid grid-cols-1 md:grid-cols-12 gap-8 p-6 md:p-8 text-white relative shadow-2xl animate-in fade-in zoom-in-95 duration-200">
                    
                    {/* Close Button */}
                    <button 
                      onClick={() => setShowReportModal(false)}
                      className="absolute top-4 right-4 text-slate-400 hover:text-white bg-slate-800 hover:bg-slate-700 p-2 rounded-full cursor-pointer transition z-10"
                    >
                      <X className="w-5 h-5" />
                    </button>

                    {/* Left Column: Template Config */}
                    <div className="md:col-span-5 flex flex-col justify-between space-y-6">
                      <div className="space-y-4">
                        <div className="inline-flex items-center gap-1.5 px-3 py-1 bg-amber-500/10 border border-amber-500/20 text-amber-400 text-xs font-bold uppercase tracking-wider rounded-full">
                          <Sparkles className="w-3.5 h-3.5" />
                          Template Generator
                        </div>
                        
                        <h3 className="text-2xl font-black tracking-tight text-white">Bagikan Prestasi Siswa</h3>
                        <p className="text-xs text-slate-400 leading-relaxed">
                          Pilih gaya desain kartu prestasi belajar untuk <strong>{selectedStudent.nickname}</strong>. Admin dapat langsung mengunduh gambar beresolusi tinggi ini untuk dikirimkan ke siswa agar dapat dibagikan ke WhatsApp, Instagram, dsb.
                        </p>

                        {/* Template selector cards */}
                        <div className="space-y-3 pt-2">
                          <button
                            onClick={() => setReportTemplate('story')}
                            className={`w-full text-left p-4 rounded-2xl border transition-all duration-200 cursor-pointer flex items-center gap-4 ${
                              reportTemplate === 'story'
                                ? 'bg-indigo-600/10 border-indigo-500 text-white shadow-lg shadow-indigo-500/5'
                                : 'bg-slate-800/40 border-slate-800 text-slate-400 hover:border-slate-700 hover:text-slate-200'
                            }`}
                          >
                            <div className="p-2.5 bg-indigo-500/10 rounded-xl">
                              <Smartphone className="w-5 h-5 text-indigo-400" />
                            </div>
                            <div className="grow">
                              <div className="text-sm font-extrabold">Templat Story (9:16)</div>
                              <p className="text-[11px] text-slate-400">Dioptimalkan untuk Instagram Stories & WhatsApp Status</p>
                            </div>
                          </button>

                          <button
                            onClick={() => setReportTemplate('certificate')}
                            className={`w-full text-left p-4 rounded-2xl border transition-all duration-200 cursor-pointer flex items-center gap-4 ${
                              reportTemplate === 'certificate'
                                ? 'bg-indigo-600/10 border-indigo-500 text-white shadow-lg shadow-indigo-500/5'
                                : 'bg-slate-800/40 border-slate-800 text-slate-400 hover:border-slate-700 hover:text-slate-200'
                            }`}
                          >
                            <div className="p-2.5 bg-amber-500/10 rounded-xl">
                              <Trophy className="w-5 h-5 text-amber-400" />
                            </div>
                            <div className="grow">
                              <div className="text-sm font-extrabold">Sertifikat Penghargaan (4:3)</div>
                              <p className="text-[11px] text-slate-400">Kartu penghargaan resmi bergaya mewah & emas</p>
                            </div>
                          </button>
                        </div>
                      </div>

                      {/* Instructions & Download CTA */}
                      <div className="space-y-3.5">
                        <div className="bg-slate-850 border border-slate-800 p-4 rounded-2xl text-xs text-slate-300 leading-relaxed space-y-1.5">
                          <p className="font-extrabold flex items-center gap-1 text-indigo-400 uppercase tracking-wider text-[10px]">
                            💡 Tips Berbagi / Cara Penggunaan:
                          </p>
                          <ul className="list-disc pl-4 space-y-1">
                            <li>Unduh gambar PNG beresolusi super tajam di sebelah kanan.</li>
                            <li>Kirim gambar langsung ke siswa lewat WhatsApp atau email.</li>
                            <li>Siswa dapat membagikannya sebagai story untuk merayakan progres mereka!</li>
                          </ul>
                        </div>

                        <button
                          onClick={downloadReportImage}
                          disabled={isGenerating}
                          className="w-full bg-gradient-to-r from-indigo-500 to-purple-600 hover:from-indigo-600 hover:to-purple-700 disabled:from-slate-800 disabled:to-slate-800 disabled:text-slate-500 disabled:cursor-not-allowed text-white font-extrabold text-sm py-4 rounded-2xl shadow-lg shadow-indigo-500/10 transition duration-150 cursor-pointer flex items-center justify-center gap-2"
                        >
                          {isGenerating ? (
                            <>
                              <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                              <span>Mengekspor Gambar...</span>
                            </>
                          ) : (
                            <>
                              <Download className="w-4.5 h-4.5" />
                              <span>Unduh Gambar Laporan (PNG)</span>
                            </>
                          )}
                        </button>
                      </div>
                    </div>

                    {/* Right Column: Interactive Live Preview Card */}
                    <div className="md:col-span-7 flex flex-col items-center justify-center bg-slate-950 border border-slate-800 rounded-3xl p-6 min-h-[420px] relative overflow-hidden">
                      <div className="text-xs font-black uppercase text-slate-500 tracking-wider absolute top-4 left-4 flex items-center gap-1.5">
                        <ImageIcon className="w-4 h-4" /> Pratinjau Gambar Rapor / Image Preview
                      </div>

                      {/* Scaled Preview Frame */}
                      <div className="relative overflow-hidden shadow-2xl rounded-2xl scale-[0.48] sm:scale-[0.55] md:scale-[0.5] lg:scale-[0.6] xl:scale-[0.65] origin-center shrink-0" style={{
                        width: reportTemplate === 'story' ? '450px' : '640px',
                        height: reportTemplate === 'story' ? '800px' : '480px',
                      }}>
                        {reportTemplate === 'story' ? <StoryTemplate /> : <CertificateTemplate />}
                      </div>
                    </div>

                  </div>
                </div>
              )}
            </>
          );
        })()}
        
        <div className="h-10" />
      </div>
    );
  }

  // --- GENERAL STUDENTS LIST ---
  return (
    <div className="max-w-5xl mx-auto space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
        <div>
          <h2 className="text-2xl font-black text-slate-800 dark:text-slate-100 flex items-center gap-2">
            <Users className="w-6 h-6 text-blue-500" />
            Daftar & Performa Siswa
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Klik kartu/nama siswa untuk melacak riwayat kuis, rata-rata waktu pengerjaan, dan analisis kelemahan yang spesifik.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {students.length === 0 ? (
          <div className="col-span-2 text-center py-20 bg-slate-50 dark:bg-slate-900/50 rounded-2xl border border-dashed border-slate-200 dark:border-slate-800 text-slate-500">
            Belum ada data siswa yang terekam.
          </div>
        ) : (
          students.map((student, idx) => {
            const weaknesses = getTopWeaknesses(student.all_weaknesses);
            const accuracy = parseFloat(student.avg_accuracy || '0').toFixed(1);
            const timeTaken = parseFloat(student.avg_time_taken || '0').toFixed(1);
            
            return (
              <div 
                key={idx} 
                onClick={() => {
                  playClick();
                  setSelectedStudent(student);
                }}
                className="bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm hover:border-blue-400 dark:hover:border-blue-900 hover:shadow-md transition-all duration-200 cursor-pointer space-y-4 group"
              >
                <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800/80 pb-4">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 bg-indigo-100 dark:bg-indigo-950/40 text-indigo-600 dark:text-indigo-400 rounded-full flex items-center justify-center font-black text-lg group-hover:bg-blue-100 dark:group-hover:bg-blue-950/40 group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors shrink-0">
                      {(student.fullname || student.nickname).charAt(0).toUpperCase()}
                    </div>
                    <div>
                      <h3 className="font-bold text-lg text-slate-800 dark:text-slate-100 group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors leading-tight">
                        {student.fullname || student.nickname}
                      </h3>
                      {student.fullname && (
                        <p className="text-[11px] text-slate-400 dark:text-slate-500 font-semibold mb-0.5">
                          Username: {student.nickname}
                        </p>
                      )}
                      <div className="flex flex-wrap gap-x-2 gap-y-1 text-[10px] text-slate-500 font-bold mb-1 uppercase tracking-wider">
                        {student.kelas && <span className="bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 rounded text-slate-600 dark:text-slate-400">Kelas: {student.kelas}</span>}
                        {student.sekolah && <span className="bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 rounded text-slate-600 dark:text-slate-400">Sekolah: {student.sekolah}</span>}
                      </div>
                      <p className="text-xs font-semibold text-slate-500 mt-1">
                        {student.total_quizzes} Kuis Diselesaikan
                      </p>
                    </div>
                  </div>
                  {deletingNickname === student.nickname ? (
                    <div className="flex items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
                      <button
                        onClick={() => {
                          playClick();
                          handleDeleteStudent(student.nickname);
                        }}
                        className="text-[10px] font-black text-white bg-rose-500 hover:bg-rose-600 px-2.5 py-1.5 rounded-xl transition cursor-pointer shrink-0"
                      >
                        Yakin
                      </button>
                      <button
                        onClick={() => {
                          playClick();
                          setDeletingNickname(null);
                        }}
                        className="text-[10px] font-bold text-slate-500 hover:text-slate-700 bg-slate-100 dark:bg-slate-800 dark:text-slate-400 dark:hover:text-slate-200 px-2.5 py-1.5 rounded-xl transition cursor-pointer shrink-0"
                      >
                        Batal
                      </button>
                    </div>
                  ) : (
                    <div className="flex items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
                      <button
                        onClick={() => {
                          playClick();
                          setDeletingNickname(student.nickname);
                        }}
                        className="text-[10px] font-black text-rose-500 hover:text-rose-600 border border-rose-100 dark:border-rose-900/40 hover:bg-rose-50 dark:hover:bg-rose-950/20 px-2.5 py-1.5 rounded-xl transition cursor-pointer shrink-0"
                      >
                        Hapus
                      </button>
                      <button
                        onClick={() => {
                          playClick();
                          setSelectedStudent(student);
                        }}
                        className="text-xs font-bold text-blue-500 hover:underline flex items-center gap-1 cursor-pointer shrink-0"
                      >
                        Detail &rarr;
                      </button>
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-3 gap-2 pt-2 text-center md:text-left">
                  <div>
                    <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-0.5">Akurasi</div>
                    <div className="font-black text-sm text-emerald-600 dark:text-emerald-400">{accuracy}%</div>
                  </div>
                  
                  <div>
                    <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-0.5">Waktu</div>
                    <div className="font-black text-sm text-blue-600 dark:text-blue-400">{timeTaken}s</div>
                  </div>

                  <div>
                    <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-0.5">Kelemahan</div>
                    <div className="font-black text-sm text-amber-600 dark:text-amber-400">
                      {weaknesses.length} Item
                    </div>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>
      <div className="h-10" />
    </div>
  );
}
