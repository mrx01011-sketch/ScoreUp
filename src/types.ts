export interface Question {
  question: string;
  imageUrl?: string;
  options: string[];
  correct_index: number;
  explanation: string;
}

export interface Quiz {
  id: number;
  title: string;
  questions: Question[];
  score: number | null;
  total: number;
  time_taken?: number;
  nickname?: string;
  kelas?: string;
  mataPelajaran?: string;
  semester?: string;
  created_at: string;
}

export interface HistoryItem {
  id: number;
  title: string;
  score: number | null;
  total: number;
  time_taken?: number;
  nickname?: string;
  kelas?: string;
  mataPelajaran?: string;
  semester?: string;
  created_at: string;
}

export interface LeaderboardItem {
  id: number;
  title: string;
  score: number;
  total: number;
  time_taken?: number;
  nickname: string;
  category?: string;
  created_at: string;
  fullname?: string;
  kelas?: string;
  sekolah?: string;
  quiz_mode?: string;
}
