import { useState, useEffect } from 'react';
import { motion } from 'motion/react';
import { playClick } from '../lib/audio';
import { Calendar, BookOpen, ChevronRight, Award, Trash2, HelpCircle, RefreshCw } from 'lucide-react';
import { HistoryItem } from '../types.ts';

interface HistoryListProps {
  onSelectQuiz: (id: number) => void;
  onCreateNew: () => void;
}

export default function HistoryList({ onSelectQuiz, onCreateNew }: HistoryListProps) {
  const [history, setHistory] = useState<HistoryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedCategory, setSelectedCategory] = useState<string>('All');

  const fetchHistory = async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await fetch('/api/quizzes');
      if (!response.ok) {
        throw new Error("We're having trouble connecting. Please try again in a moment.");
      }
      const data = await response.json();
      setHistory(data);
    } catch (err: any) {
      console.error(err);
      setError(err.message || "We're having trouble connecting. Please try again in a moment.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchHistory();
  }, []);

  const formatDate = (dateStr: string) => {
    try {
      const date = new Date(dateStr);
      return date.toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
      });
    } catch (e) {
      return dateStr;
    }
  };

  const categoriesList: string[] = ['All', ...(Array.from(new Set(
    history
      .map(item => (item.category || 'General').trim())
      .filter(cat => cat.length > 0)
  )) as string[])];

  const filteredHistory = selectedCategory === 'All'
    ? history
    : history.filter(item => (item.category || 'General').trim().toLowerCase() === selectedCategory.trim().toLowerCase());

  return (
    <div className="max-w-3xl mx-auto px-4 py-8">
      <div className="mb-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-slate-800 dark:text-slate-100 tracking-tight">
            Quiz History
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            A listing of all study quizzes generated and their best attempts.
          </p>
        </div>
        <button
          onClick={() => {
            playClick();
            fetchHistory();
          }}
          className="self-start sm:self-center flex items-center gap-1.5 text-xs font-semibold text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-950/40 hover:bg-blue-100 dark:hover:bg-blue-900/40 border border-slate-100 dark:border-slate-800 px-3 py-1.5 rounded-lg transition duration-150 cursor-pointer"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          Refresh
        </button>
      </div>

      {/* Category Filter Bar */}
      {!loading && !error && history.length > 0 && (
        <div className="mb-6">
          <div className="text-xs font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider mb-2.5">
            Filter by Study Category
          </div>
          <div className="flex flex-wrap gap-1.5">
            {categoriesList.map((cat) => (
              <button
                key={cat}
                onClick={() => {
                  playClick();
                  setSelectedCategory(cat);
                }}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold transition duration-150 cursor-pointer border ${
                  selectedCategory.toLowerCase() === cat.toLowerCase()
                    ? 'bg-blue-600 text-white border-blue-600 shadow-md shadow-blue-500/20 dark:shadow-none font-bold'
                    : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-400 border-slate-100 dark:border-slate-800/80 hover:bg-slate-50 dark:hover:bg-slate-800/50'
                }`}
              >
                {cat === 'All' ? '📂 All Categories' : `🏷️ ${cat}`}
              </button>
            ))}
          </div>
        </div>
      )}

      {loading ? (
        <div className="flex flex-col items-center justify-center py-20 text-center">
          <div className="w-10 h-10 border-4 border-blue-100 dark:border-blue-950/40 border-t-blue-600 dark:border-t-blue-400 rounded-full animate-spin mb-4"></div>
          <p className="text-sm text-slate-500 dark:text-slate-400 font-medium">Loading saved quizzes...</p>
        </div>
      ) : error ? (
        <div className="bg-red-50 dark:bg-red-950/20 border border-red-100 dark:border-red-900/30 rounded-2xl p-6 text-center space-y-4">
          <p className="text-sm font-semibold text-red-700 dark:text-red-400">{error}</p>
          <button
            onClick={() => {
              playClick();
              fetchHistory();
            }}
            className="bg-red-600 hover:bg-red-700 text-white font-semibold py-2 px-5 rounded-xl text-xs transition duration-150 cursor-pointer"
          >
            Retry Connection
          </button>
        </div>
      ) : history.length === 0 ? (
        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          className="card p-8 text-center space-y-5"
        >
          <div className="w-16 h-16 bg-slate-50 dark:bg-slate-900 rounded-full flex items-center justify-center text-slate-400 dark:text-slate-500 mx-auto border border-slate-100 dark:border-slate-800">
            <BookOpen className="w-8 h-8" />
          </div>
          <div className="space-y-1">
            <h3 className="text-lg font-bold text-slate-800 dark:text-slate-100">No quizzes generated yet</h3>
            <p className="text-sm text-slate-500 dark:text-slate-400 max-w-sm mx-auto">
              Ready to turn your study material or lecture notes into interactive practice decks?
            </p>
          </div>
          <button
            onClick={() => {
              playClick();
              onCreateNew();
            }}
            className="inline-block bg-blue-600 hover:bg-blue-700 text-white font-semibold py-3 px-6 rounded-xl text-sm shadow-md transition duration-150 cursor-pointer"
          >
            Generate Your First Quiz
          </button>
        </motion.div>
      ) : filteredHistory.length === 0 ? (
        <div className="text-center py-12 bg-slate-50/50 dark:bg-slate-900/30 rounded-2xl border border-dashed border-slate-200 dark:border-slate-800 p-8 space-y-3">
          <p className="text-sm text-slate-500 dark:text-slate-400 font-medium">No quizzes found matching category "{selectedCategory}".</p>
          <button
            onClick={() => {
              playClick();
              setSelectedCategory('All');
            }}
            className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline"
          >
            Clear Filter
          </button>
        </div>
      ) : (
        <div className="space-y-3.5">
          {filteredHistory.map((item, idx) => {
            const hasAttempted = item.score !== null;
            const scorePercentage = hasAttempted
              ? Math.round(((item.score || 0) / (item.total || 1)) * 100)
              : 0;

            return (
              <motion.div
                key={item.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: Math.min(idx * 0.05, 0.4) }}
                onClick={() => {
                  playClick();
                  onSelectQuiz(item.id);
                }}
                className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800/80 hover:border-blue-200 dark:hover:border-blue-800/60 hover:shadow-md cursor-pointer transition-all duration-150 flex items-center justify-between gap-4 group"
              >
                <div className="space-y-1.5 min-w-0 flex-1">
                  <h3 className="text-base font-bold text-slate-800 dark:text-slate-100 group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors duration-150 truncate leading-snug">
                    {item.title}
                  </h3>
                  
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs font-semibold text-slate-400 dark:text-slate-500">
                    <span className="flex items-center gap-1">
                      <Calendar className="w-3.5 h-3.5 text-slate-300 dark:text-slate-600" />
                      {formatDate(item.created_at)}
                    </span>
                    <span className="flex items-center gap-1 bg-slate-50 dark:bg-slate-950 border border-slate-100/60 dark:border-slate-800/60 text-slate-500 dark:text-slate-400 py-0.5 px-2 rounded-md font-mono text-[11px]">
                      <HelpCircle className="w-3 h-3 text-slate-400 dark:text-slate-600" />
                      {item.total} Questions
                    </span>
                    <span className="flex items-center gap-1 bg-indigo-50 dark:bg-indigo-950/30 border border-indigo-100/60 dark:border-indigo-900/40 text-indigo-700 dark:text-indigo-400 py-0.5 px-2 rounded-md text-[11px] font-bold">
                      🏷️ {item.kelas || '-'} | 📘 {item.category || 'General'} {item.semester && item.semester !== 'Semua Semester' ? `| 📅 ${item.semester}` : ''}
                    </span>
                  </div>
                </div>

                {/* Score & Start Action */}
                <div className="flex items-center gap-3 shrink-0">
                  <div className="text-right">
                    {hasAttempted ? (
                      <div className="bg-emerald-50 dark:bg-emerald-950/25 text-emerald-600 dark:text-emerald-400 text-xs font-bold px-2.5 py-1 rounded-lg border border-emerald-100/60 dark:border-emerald-900/30">
                        Score: {item.score}/{item.total} ({scorePercentage}%)
                      </div>
                    ) : (
                      <span className="text-xs font-bold text-slate-500 dark:text-slate-400 bg-slate-50 dark:bg-slate-950/40 px-2.5 py-1 rounded-lg border border-slate-100/60 dark:border-slate-800/60">
                        Not attempted
                      </span>
                    )}
                  </div>

                  <div className="w-8 h-8 rounded-lg bg-blue-50 dark:bg-blue-950/40 text-blue-600 dark:text-blue-400 group-hover:bg-blue-600 group-hover:text-white flex items-center justify-center transition duration-150">
                    <ChevronRight className="w-5 h-5" />
                  </div>
                </div>
              </motion.div>
            );
          })}
        </div>
      )}
    </div>
  );
}
