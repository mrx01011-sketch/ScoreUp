import React, { useState, useRef } from 'react';
import { Upload, FileText, CheckCircle2, RefreshCw, AlertCircle, Trash2, Sparkles } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { Quiz } from '../types.ts';
import { playClick } from '../lib/audio.ts';

interface NewQuizFormProps {
  onQuizGenerated: (quiz: Quiz) => void;
  onNavigateToHistory: () => void;
  nickname: string;
  onNicknameChange: (name: string) => void;
}

const LOADING_STEPS = [
  "Gemini is analyzing your study material...",
  "Extracting core concepts and learning nodes using high-level reasoning...",
  "Drafting intellectually engaging multiple-choice questions...",
  "Formulating detailed, clear explanations for answers...",
  "Finalizing your personalized practice quiz..."
];

export default function NewQuizForm({ onQuizGenerated, onNavigateToHistory, nickname, onNicknameChange }: NewQuizFormProps) {
  const [material, setMaterial] = useState('');
  const [kelas, setKelas] = useState('');
  const [mataPelajaran, setMataPelajaran] = useState('');
  const [semester, setSemester] = useState('Semua Semester');
  const [numQuestions, setNumQuestions] = useState<number>(150);
  const [aiModel, setAiModel] = useState('gemini-3.5-flash');
  const [isDragActive, setIsDragActive] = useState(false);
  const [uploadedFiles, setUploadedFiles] = useState<Array<{ name: string; mimeType: string; base64: string; isJSONQuiz?: boolean }>>([]);
  const [importedQuiz, setImportedQuiz] = useState<any | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [loadingStep, setLoadingStep] = useState(0);
  const [generateMode, setGenerateMode] = useState<'upload' | 'research'>('upload');

  const fileInputRef = useRef<HTMLInputElement>(null);
  const loadingIntervalRef = useRef<NodeJS.Timeout | null>(null);

  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === "dragenter" || e.type === "dragover") {
      setIsDragActive(true);
    } else if (e.type === "dragleave") {
      setIsDragActive(false);
    }
  };

  const processFile = (file: File) => {
    setError(null);
    const maxSizeBytes = 50 * 1024 * 1024; // 50MB
    if (file.size > maxSizeBytes) {
      setError(`File "${file.name}" melebihi batas maksimal ukuran 50MB.`);
      return;
    }

    const extension = file.name.split('.').pop()?.toLowerCase();
    
    // Support pdf, txt, md, json, and images
    const isPDF = file.type === 'application/pdf' || extension === 'pdf';
    const isImage = ['image/png', 'image/jpeg', 'image/jpg', 'image/webp'].includes(file.type) || ['png', 'jpg', 'jpeg', 'webp'].includes(extension || '');
    const isText = ['text/plain', 'text/markdown', 'text/x-markdown'].includes(file.type) || ['txt', 'md'].includes(extension || '');
    const isJSON = file.type === 'application/json' || extension === 'json';

    if (!isPDF && !isImage && !isText && !isJSON) {
      setError("Please upload a PDF (.pdf), Text (.txt, .md), Image (.png, .jpg, .webp), or Quiz (.json) file.");
      return;
    }

    const reader = new FileReader();

    if (isJSON) {
      reader.onload = (e) => {
        try {
          const content = e.target?.result as string;
          const parsed = JSON.parse(content);
          if (!parsed.title || !parsed.questions || !Array.isArray(parsed.questions)) {
            throw new Error("Invalid JSON quiz structure. Missing 'title' or 'questions' array.");
          }
          // Valid custom quiz!
          setImportedQuiz(parsed);
          setUploadedFiles((prev) => [
            ...prev,
            { name: file.name, mimeType: 'application/json', base64: btoa(unescape(encodeURIComponent(content))), isJSONQuiz: true }
          ]);
        } catch (err: any) {
          setError(`Could not parse quiz JSON: ${err.message || err}`);
        }
      };
      reader.readAsText(file);
    } else if (isPDF || isImage) {
      reader.onload = (e) => {
        const dataUrl = e.target?.result as string;
        if (dataUrl) {
          const base64 = dataUrl.split(',')[1];
          const mimeType = isPDF ? 'application/pdf' : (file.type || `image/${extension}`);
          setUploadedFiles((prev) => [
            ...prev,
            { name: file.name, mimeType, base64 }
          ]);
        }
      };
      reader.onerror = () => {
        setError(`Error reading file: ${file.name}`);
      };
      reader.readAsDataURL(file);
    } else if (isText) {
      reader.onload = (e) => {
        const text = e.target?.result as string;
        if (text) {
          setMaterial((prev) => (prev ? `${prev}\n\n${text}` : text));
          setUploadedFiles((prev) => [
            ...prev,
            { name: file.name, mimeType: 'text/plain', base64: btoa(unescape(encodeURIComponent(text))) }
          ]);
        }
      };
      reader.onerror = () => {
        setError(`Error reading file: ${file.name}`);
      };
      reader.readAsText(file);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragActive(false);

    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      (Array.from(e.dataTransfer.files) as File[]).forEach(file => {
        processFile(file);
      });
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      (Array.from(e.target.files) as File[]).forEach(file => {
        processFile(file);
      });
    }
  };

  const removeUploadedFile = (indexToRemove: number) => {
    const fileToRemove = uploadedFiles[indexToRemove];
    if (fileToRemove.isJSONQuiz) {
      setImportedQuiz(null);
    }
    setUploadedFiles((prev) => prev.filter((_, idx) => idx !== indexToRemove));
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleImportQuiz = async () => {
    if (!importedQuiz) return;
    setIsGenerating(true);
    setError(null);
    try {
      const response = await fetch('/api/quizzes/import', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...importedQuiz,
          kelas: kelas.trim(),
          mataPelajaran: mataPelajaran.trim()
        })
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || "Failed to import quiz. Please verify the JSON structure.");
      }
      onQuizGenerated(data);
    } catch (err: any) {
      console.error(err);
      setError(err.message || "Failed to import quiz. Please try again.");
    } finally {
      setIsGenerating(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    setIsGenerating(true);
    setLoadingStep(0);
    loadingIntervalRef.current = setInterval(() => {
      setLoadingStep((prev) => (prev + 1) % LOADING_STEPS.length);
    }, 4500);

    try {
      let response;
      if (generateMode === 'research') {
        response = await fetch('/api/quizzes/generate-from-journal', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            kelas: kelas.trim(),
            mataPelajaran: mataPelajaran.trim(),
            semester,
            numQuestions,
            aiModel
          })
        });
      } else {
        const trimmedMaterial = material.trim();
        const activeMaterials = uploadedFiles.filter(f => !f.isJSONQuiz);

        if (activeMaterials.length === 0 && trimmedMaterial.length < 30) {
          setError("Add a bit more material (at least 30 characters) so we can build a proper quiz.");
          setIsGenerating(false);
          return;
        }

        response = await fetch('/api/quizzes/generate', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            material: trimmedMaterial,
            files: activeMaterials,
            numQuestions,
            kelas: kelas.trim(),
            mataPelajaran: mataPelajaran.trim(),
            semester,
            aiModel
          })
        });
      }

      let data;
      const contentType = response.headers.get("content-type");
      if (contentType && contentType.includes("application/json")) {
        data = await response.json();
      } else {
        throw new Error("Server took too long to respond. Try generating a smaller number of questions.");
      }

      if (!response.ok || data.error) {
        throw new Error(data.error || "Something went wrong generating your quiz — try again.");
      }

      onQuizGenerated(data);
    } catch (err: any) {
      console.error(err);
      const msg = (err.message || "").toLowerCase();
      if (msg.includes("quota") || msg.includes("429") || msg.includes("exhausted") || msg.includes("limit")) {
        setError("⚠️ Batas Kuota Model AI Terlampaui (429): Model AI ini sedang kehabisan kuota gratis harian. Silakan pilih 'Gemini 3.1 Lite' pada opsi pilihan model AI di bawah untuk kuota terpisah, atau coba lagi dalam beberapa menit.");
      } else {
        setError(err.message || "Terjadi kesalahan saat membuat kuis — silakan coba lagi.");
      }
    } finally {
      setIsGenerating(false);
      if (loadingIntervalRef.current) {
        clearInterval(loadingIntervalRef.current);
      }
    }
  };

  return (
    <div className="max-w-3xl mx-auto px-4 py-8">
      <motion.div
        initial={{ opacity: 0, y: 15 }}
        animate={{ opacity: 1, y: 0 }}
        className="card p-6 md:p-8"
      >
        <div className="mb-6 text-center md:text-left">
          <h2 className="text-2xl md:text-3xl font-bold text-slate-800 dark:text-slate-100 tracking-tight mb-2 flex items-center justify-center md:justify-start gap-2">
            Create Your Custom Practice Quiz
            <span className="text-[10px] font-extrabold uppercase bg-indigo-100 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-400 py-0.5 px-2 rounded-full flex items-center gap-0.5 border border-indigo-200 dark:border-indigo-900/50">
              <Sparkles className="w-2.5 h-2.5" />
              High Reasoning (Gemini 3.1 Pro)
            </span>
          </h2>
          <p className="text-sm md:text-base text-slate-500 dark:text-slate-400">
            Paste your lecture notes, copy-paste study content, or drop in multiple documents, images, and slides. Our advanced reasoning engine will instantly craft a perfect multiple-choice practice deck for you.
          </p>
        </div>

        <AnimatePresence mode="wait">
          {isGenerating ? (
            <motion.div
              key="loading"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="flex flex-col items-center justify-center py-12 px-4 text-center min-h-[300px]"
            >
              <div className="relative mb-6">
                <div className="w-16 h-16 border-4 border-blue-100 border-t-blue-600 rounded-full animate-spin"></div>
                <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 text-blue-600 font-bold text-xs">
                  Pro
                </div>
              </div>
              
              <AnimatePresence mode="wait">
                <motion.p
                  key={loadingStep}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  transition={{ duration: 0.4 }}
                  className="text-lg font-medium text-slate-700 dark:text-slate-300 max-w-md h-12"
                >
                  {LOADING_STEPS[loadingStep]}
                </motion.p>
              </AnimatePresence>
              <p className="text-xs text-slate-400 dark:text-slate-500 mt-2">
                With deep thinking enabled, Gemini takes a moment to think and double-check questions for absolute accuracy. Please keep this tab open!
              </p>
            </motion.div>
          ) : (
            <form key="form" onSubmit={handleSubmit} className="space-y-6">
              {error && (
                <motion.div
                  initial={{ opacity: 0, scale: 0.95 }}
                  animate={{ opacity: 1, scale: 1 }}
                  className="bg-red-50 dark:bg-red-950/20 border border-red-200 dark:border-red-900/30 text-red-700 dark:text-red-400 px-4 py-3 rounded-xl flex items-start gap-3"
                >
                  <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
                  <span className="text-sm font-medium">{error}</span>
                </motion.div>
              )}

              {/* Generation Mode Selector */}
              <div className="flex gap-4 p-1 bg-slate-100 dark:bg-slate-800 rounded-2xl mb-6">
                <button
                  type="button"
                  onClick={() => {
                    playClick();
                    setGenerateMode('upload');
                  }}
                  className={`flex-1 py-2.5 rounded-xl text-sm font-bold transition ${generateMode === 'upload' ? 'bg-white dark:bg-slate-700 shadow-sm text-slate-800 dark:text-white' : 'text-slate-500 hover:text-slate-700'}`}
                >
                  Upload Materi
                </button>
                <button
                  type="button"
                  onClick={() => {
                    playClick();
                    setGenerateMode('research');
                  }}
                  className={`flex-1 py-2.5 rounded-xl text-sm font-bold transition ${generateMode === 'research' ? 'bg-white dark:bg-slate-700 shadow-sm text-slate-800 dark:text-white' : 'text-slate-500 hover:text-slate-700'}`}
                >
                  Riset Internet
                </button>
              </div>

              {generateMode === 'upload' ? (
                <>
                  {/* Upload Box */}
                  <div
                    onDragEnter={handleDrag}
                    onDragOver={handleDrag}
                    onDragLeave={handleDrag}
                    onDrop={handleDrop}
                    onClick={() => fileInputRef.current?.click()}
                    className={`border-2 border-dashed rounded-xl p-6 text-center cursor-pointer transition duration-200 flex flex-col items-center justify-center ${
                      isDragActive
                        ? 'border-blue-500 bg-blue-50/50 dark:bg-blue-950/20'
                        : 'border-slate-200 dark:border-slate-800 hover:border-blue-400 hover:bg-slate-50/30 dark:hover:bg-slate-800/10'
                    }`}
                  >
                    <input
                      type="file"
                      ref={fileInputRef}
                      onChange={handleFileChange}
                      accept=".pdf,.txt,.md,.png,.jpg,.jpeg,.webp,.json"
                      multiple
                      className="hidden"
                    />
                    <div className="w-12 h-12 rounded-full bg-blue-50 dark:bg-blue-950/40 flex items-center justify-center text-blue-600 dark:text-blue-400 mb-3">
                      <Upload className="w-6 h-6" />
                    </div>
                    <p className="text-sm font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Drag and drop multiple files here, or <span className="text-blue-600 dark:text-blue-400">browse</span>
                    </p>
                    <p className="text-xs text-slate-400 dark:text-slate-500">
                      Supports PDF, TXT, MD, Images (PNG, JPG, WEBP), or pre-made quiz JSONs (Max 50MB each)
                    </p>
                  </div>

                  {/* Uploaded Files List */}
                  {uploadedFiles.length > 0 && (
                    <div className="space-y-2">
                      <label className="block text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                        📁 Uploaded Study Assets ({uploadedFiles.length})
                      </label>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {uploadedFiles.map((file, idx) => (
                          <div
                            key={idx}
                            className={`flex items-center justify-between border rounded-xl p-3 ${
                              file.isJSONQuiz
                                ? 'bg-emerald-50/70 dark:bg-emerald-950/20 border-emerald-100 dark:border-emerald-900/30 text-emerald-800 dark:text-emerald-300'
                                : 'bg-blue-50/70 dark:bg-blue-950/20 border-blue-100 dark:border-blue-900/30 text-blue-800 dark:text-blue-300'
                            }`}
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <FileText className={`w-5 h-5 shrink-0 ${file.isJSONQuiz ? 'text-emerald-500' : 'text-blue-500'}`} />
                              <div className="min-w-0">
                                <p className="text-xs font-semibold truncate max-w-[160px] sm:max-w-[200px]">
                                  {file.name}
                                </p>
                                <p className="text-[10px] opacity-75 font-mono">
                                  {file.isJSONQuiz ? 'Pre-made Quiz' : file.mimeType.split('/')[1]?.toUpperCase()}
                                </p>
                              </div>
                              <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                            </div>
                            <button
                              type="button"
                              onClick={() => removeUploadedFile(idx)}
                              className="p-1 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg text-slate-500 dark:text-slate-400 hover:text-red-500 transition duration-150 shrink-0"
                              title="Remove file"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                  {/* Material Text Area */}
                  <div className="space-y-2">
                    <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300">
                      Study Material Notes (or paste text directly)
                    </label>
                    <textarea
                      value={material}
                      onChange={(e) => setMaterial(e.target.value)}
                      rows={6}
                      placeholder="Paste lecture outlines, exam guides, study questions, or article paragraphs here... (min 30 characters)"
                      className="w-full px-4 py-3 rounded-xl border border-slate-200 dark:border-slate-800/80 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 text-slate-700 dark:text-slate-200 placeholder-slate-400 dark:placeholder-slate-500 text-sm transition duration-150 resize-y bg-slate-50/50 dark:bg-slate-900/40"
                    />
                  </div>
                </>
              ) : (
                <div className="space-y-4">
                  <div className="space-y-2">
                    <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300">
                      Kelas (e.g., 12)
                    </label>
                    <input
                      type="text"
                      value={kelas}
                      onChange={(e) => setKelas(e.target.value)}
                      placeholder="e.g., 12"
                      className="w-full px-4 py-3 rounded-xl border border-slate-200 dark:border-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 text-slate-700 dark:text-slate-200 text-sm bg-slate-50/50 dark:bg-slate-900/40"
                    />
                  </div>
                </div>
              )}

              {/* User input nickname field */}
              <div className="space-y-2">
                <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                  👤 Nickname (for Leaderboard entry)
                </label>
                <div className="flex items-center gap-2 max-w-sm">
                  <div className="flex-1 flex items-center gap-2 px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/40 focus-within:ring-2 focus-within:ring-blue-500/20 focus-within:border-blue-500 transition duration-150">
                    <input
                      type="text"
                      value={nickname}
                      onChange={(e) => onNicknameChange(e.target.value)}
                      placeholder="e.g. Einstein Jr, SmartyPants (or Anonymous)"
                      maxLength={20}
                      className="bg-transparent focus:outline-none w-full font-medium text-slate-700 dark:text-slate-200 placeholder-slate-400 dark:placeholder-slate-500 text-sm border-none p-0 focus:ring-0"
                    />
                  </div>
                </div>
                <p className="text-[10px] text-slate-400 dark:text-slate-500 font-medium">
                  Your nickname will be saved automatically and used to list your rank on the leaderboard.
                </p>
              </div>

              {/* Kelas, Mata Pelajaran, and Semester */}
              <div className="grid grid-cols-3 gap-4">
                <div className="space-y-2">
                  <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300">Kelas</label>
                  <input
                    type="text"
                    value={kelas}
                    onChange={(e) => setKelas(e.target.value)}
                    placeholder="e.g., 12"
                    className="w-full px-4 py-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/40 focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 text-sm"
                  />
                </div>
                <div className="space-y-2">
                  <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300">Mata Pelajaran</label>
                  <input
                    type="text"
                    value={mataPelajaran}
                    onChange={(e) => setMataPelajaran(e.target.value)}
                    placeholder="e.g., Sejarah"
                    className="w-full px-4 py-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/40 focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 text-sm"
                  />
                </div>
                <div className="space-y-2">
                  <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300">Semester</label>
                  <select
                    value={semester}
                    onChange={(e) => setSemester(e.target.value)}
                    className="w-full px-4 py-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/40 focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 text-sm appearance-none"
                  >
                    <option value="Semua Semester">Semua Semester</option>
                    <option value="Semester 1">Semester 1 (Ganjil)</option>
                    <option value="Semester 2">Semester 2 (Genap)</option>
                  </select>
                </div>
              </div>

               {/* Questions count selector (Hidden - Automatically set to 150) */}
              <input type="hidden" value={150} />

              {/* AI Model Selection */}
              <div className="space-y-3">
                <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                  🤖 Pilihan Model AI (AI Model Selection)
                </label>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  {[
                    {
                      id: 'gemini-3.5-flash',
                      name: 'Gemini 3.5 Flash',
                      badge: 'Rekomendasi',
                      badgeColor: 'bg-blue-50 dark:bg-blue-950 text-blue-700 dark:text-blue-400 border-blue-100 dark:border-blue-900/30',
                      desc: 'Analisis cerdas & seimbang untuk berbagai materi pelajaran.'
                    },
                    {
                      id: 'gemini-3.1-flash-lite',
                      name: 'Gemini 3.1 Lite',
                      badge: 'Sangat Cepat',
                      badgeColor: 'bg-emerald-50 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-400 border-emerald-100 dark:border-emerald-900/30',
                      desc: 'Kecepatan kuis maksimal dengan kualitas andal.'
                    },
                    {
                      id: 'gemini-3.1-pro-preview',
                      name: 'Gemini 3.1 Pro',
                      badge: 'Kualitas Tinggi',
                      badgeColor: 'bg-purple-50 dark:bg-purple-950 text-purple-700 dark:text-purple-400 border-purple-100 dark:border-purple-900/30',
                      desc: 'Penalaran mendalam untuk soal kompleks & analitis.'
                    }
                  ].map((model) => (
                    <button
                      key={model.id}
                      type="button"
                      onClick={() => {
                        playClick();
                        setAiModel(model.id);
                      }}
                      className={`flex flex-col text-left p-4 rounded-2xl border transition duration-200 cursor-pointer ${
                        aiModel === model.id
                          ? 'border-blue-500 bg-blue-50/10 dark:bg-blue-950/20 shadow-sm ring-2 ring-blue-500/10'
                          : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-slate-300 dark:hover:border-slate-700'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 w-full mb-1.5">
                        <span className="font-bold text-sm text-slate-800 dark:text-slate-100">
                          {model.name}
                        </span>
                        <span className={`text-[9px] font-bold px-2 py-0.5 rounded-full border ${model.badgeColor}`}>
                          {model.badge}
                        </span>
                      </div>
                      <p className="text-xs text-slate-400 dark:text-slate-500 leading-normal">
                        {model.desc}
                      </p>
                    </button>
                  ))}
                </div>
              </div>

              {/* Submit / Navigation */}
              <div className="pt-2 flex flex-col sm:flex-row items-center gap-3">
                <button
                  type="submit"
                  onClick={() => playClick()}
                  className="w-full sm:flex-1 bg-blue-600 hover:bg-blue-700 text-white font-bold py-3.5 px-6 rounded-xl shadow-lg shadow-blue-500/25 dark:shadow-none hover:scale-[1.01] active:scale-[0.98] transition duration-200 flex items-center justify-center gap-2 cursor-pointer"
                >
                  <RefreshCw className="w-5 h-5 animate-pulse" />
                  Generate Practice Quiz
                </button>
                <button
                  type="button"
                  onClick={() => {
                    playClick();
                    onNavigateToHistory();
                  }}
                  className="w-full sm:w-auto bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 font-bold py-3.5 px-6 rounded-xl transition duration-150 cursor-pointer text-center"
                >
                  View Saved Quizzes
                </button>
              </div>
            </form>
          )}
        </AnimatePresence>
      </motion.div>
    </div>
  );
}
