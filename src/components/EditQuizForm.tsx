import React, { useState, useEffect } from 'react';
import { Save, ArrowLeft, Plus, Trash2, Upload, ImageIcon } from 'lucide-react';
import { playClick } from '../lib/audio';
import { Quiz, Question } from '../types.ts';
import { storage } from '../lib/firebase';
import { ref, uploadBytes, getDownloadURL } from 'firebase/storage';

interface EditQuizFormProps {
  quizId: number;
  onCancel: () => void;
  onSave: () => void;
}

export default function EditQuizForm({ quizId, onCancel, onSave }: EditQuizFormProps) {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [uploadingImageIdx, setUploadingImageIdx] = useState<number | null>(null);
  
  const [title, setTitle] = useState('');
  const [kelas, setKelas] = useState('');
  const [mataPelajaran, setMataPelajaran] = useState('');
  const [questions, setQuestions] = useState<Question[]>([]);

  useEffect(() => {
    fetch(`/api/quizzes/${quizId}`)
      .then(r => r.json())
      .then(data => {
        if (data.error) throw new Error(data.error);
        setTitle(data.title || '');
        setKelas(data.kelas || '');
        setMataPelajaran(data.mataPelajaran || '');
        setQuestions(data.questions || []);
      })
      .catch(e => setError(e.message))
      .finally(() => setLoading(false));
  }, [quizId]);

  const handleQuestionChange = (index: number, field: string, value: any) => {
    const newQ = [...questions];
    newQ[index] = { ...newQ[index], [field]: value };
    setQuestions(newQ);
  };

  const handleOptionChange = (qIndex: number, optIndex: number, value: string) => {
    const newQ = [...questions];
    newQ[qIndex].options[optIndex] = value;
    setQuestions(newQ);
  };

  const handleAddQuestion = () => {
    playClick();
    setQuestions([...questions, { question: '', options: ['', '', '', ''], correct_index: 0, explanation: '' }]);
  };

  const handleRemoveQuestion = (index: number) => {
    playClick();
    setQuestions(questions.filter((_, i) => i !== index));
  };

  const handleImageUpload = async (index: number, e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      setError('Harap pilih file gambar yang valid.');
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setError('Ukuran gambar maksimal 5MB.');
      return;
    }

    try {
      setUploadingImageIdx(index);
      setError(null);
      const storageRef = ref(storage, `quiz_images/${Date.now()}_${file.name}`);
      await uploadBytes(storageRef, file);
      const downloadURL = await getDownloadURL(storageRef);
      handleQuestionChange(index, 'imageUrl', downloadURL);
    } catch (err: any) {
      console.error(err);
      setError('Gagal mengupload gambar: ' + err.message);
    } finally {
      setUploadingImageIdx(null);
    }
  };

  const handleSave = async () => {
    playClick();
    setSaving(true);
    setError(null);
    try {
      const res = await fetch(`/api/quizzes/${quizId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title, kelas, mataPelajaran, questions })
      });
      if (!res.ok) throw new Error('Failed to update quiz');
      onSave();
    } catch (e: any) {
      setError(e.message);
      setSaving(false);
    }
  };

  if (loading) {
    return <div className="text-center py-20 animate-pulse text-slate-500">Memuat kuis...</div>;
  }

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div className="flex items-center justify-between mb-6">
        <button 
          onClick={() => {
            playClick();
            onCancel();
          }} 
          className="flex items-center gap-2 text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 cursor-pointer"
        >
          <ArrowLeft className="w-5 h-5" />
          <span>Kembali</span>
        </button>
        <button 
          onClick={handleSave} 
          disabled={saving}
          className="flex items-center gap-2 bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-xl disabled:opacity-50 font-bold"
        >
          <Save className="w-4 h-4" />
          {saving ? 'Menyimpan...' : 'Simpan Kuis'}
        </button>
      </div>

      {error && (
        <div className="bg-red-50 text-red-600 p-4 rounded-xl text-sm mb-6">
          {error}
        </div>
      )}

      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 rounded-2xl space-y-4">
        <div>
          <label className="block text-sm font-bold mb-2">Judul Kuis</label>
          <input 
            value={title} 
            onChange={e => setTitle(e.target.value)}
            className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-4 py-2"
          />
        </div>
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-bold mb-2">Kelas</label>
            <input 
              value={kelas} 
              onChange={e => setKelas(e.target.value)}
              className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-4 py-2"
            />
          </div>
          <div>
            <label className="block text-sm font-bold mb-2">Mata Pelajaran</label>
            <input 
              value={mataPelajaran} 
              onChange={e => setMataPelajaran(e.target.value)}
              className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-4 py-2"
            />
          </div>
        </div>
      </div>

      <div className="space-y-6">
        {questions.map((q, idx) => (
          <div key={idx} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 rounded-2xl relative group">
            <button 
              onClick={() => handleRemoveQuestion(idx)}
              className="absolute top-4 right-4 text-red-500 hover:bg-red-50 p-2 rounded-lg opacity-0 group-hover:opacity-100 transition"
            >
              <Trash2 className="w-4 h-4" />
            </button>
            <h3 className="font-bold mb-4">Soal {idx + 1}</h3>
            
            <div className="space-y-4">
              <div>
                <label className="block text-xs font-bold mb-1 text-slate-500">Pertanyaan</label>
                <textarea 
                  value={q.question} 
                  onChange={e => handleQuestionChange(idx, 'question', e.target.value)}
                  className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-4 py-2"
                  rows={2}
                />
              </div>

              <div>
                <label className="block text-xs font-bold mb-1 text-slate-500">Gambar (Opsional)</label>
                <div className="flex gap-2 mb-2 items-center">
                  <input 
                    type="url"
                    value={q.imageUrl || ''} 
                    onChange={e => handleQuestionChange(idx, 'imageUrl', e.target.value)}
                    placeholder="https://example.com/image.jpg"
                    className="flex-1 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-4 py-2 text-sm"
                  />
                  <div className="relative">
                    <input 
                      type="file"
                      accept="image/*"
                      className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                      onChange={(e) => handleImageUpload(idx, e)}
                      disabled={uploadingImageIdx === idx}
                    />
                    <button type="button" disabled={uploadingImageIdx === idx} className="flex items-center justify-center gap-1.5 px-3 py-2 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 rounded-xl text-xs font-bold border border-slate-200 dark:border-slate-700 transition cursor-pointer">
                      {uploadingImageIdx === idx ? (
                        <div className="w-4 h-4 border-2 border-slate-400 border-t-slate-700 rounded-full animate-spin"></div>
                      ) : (
                        <><Upload className="w-3.5 h-3.5" /> Upload</>
                      )}
                    </button>
                  </div>
                </div>
                {q.imageUrl && (
                  <div className="mt-2 rounded-xl overflow-hidden max-w-[200px] border border-slate-200 dark:border-slate-700 relative group">
                    <img src={q.imageUrl} alt="Preview" className="w-full h-auto object-cover" onError={(e) => (e.currentTarget.style.display = 'none')} />
                    <button 
                      onClick={() => handleQuestionChange(idx, 'imageUrl', '')}
                      className="absolute top-1 right-1 bg-black/50 hover:bg-black/80 text-white p-1 rounded-md opacity-0 group-hover:opacity-100 transition"
                      title="Hapus Gambar"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                )}
              </div>

              <div className="space-y-2">
                <label className="block text-xs font-bold text-slate-500">Opsi Jawaban</label>
                {q.options.map((opt, oIdx) => (
                  <div key={oIdx} className="flex items-center gap-3">
                    <input 
                      type="radio" 
                      name={`correct-${idx}`}
                      checked={q.correct_index === oIdx}
                      onChange={() => handleQuestionChange(idx, 'correct_index', oIdx)}
                      className="w-4 h-4"
                    />
                    <input 
                      value={opt} 
                      onChange={e => handleOptionChange(idx, oIdx, e.target.value)}
                      className="flex-1 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-1.5"
                    />
                  </div>
                ))}
              </div>

              <div>
                <label className="block text-xs font-bold mb-1 text-slate-500">Penjelasan (Opsional)</label>
                <textarea 
                  value={q.explanation || ''} 
                  onChange={e => handleQuestionChange(idx, 'explanation', e.target.value)}
                  className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-4 py-2 text-sm"
                  rows={2}
                />
              </div>
            </div>
          </div>
        ))}
      </div>

      <button 
        onClick={handleAddQuestion}
        className="w-full py-4 border-2 border-dashed border-slate-300 dark:border-slate-700 rounded-2xl flex items-center justify-center gap-2 text-slate-500 font-bold hover:bg-slate-50 dark:hover:bg-slate-800 transition"
      >
        <Plus className="w-5 h-5" />
        Tambah Soal
      </button>

      <div className="h-10" />
    </div>
  );
}
