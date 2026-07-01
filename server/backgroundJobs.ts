import { GoogleGenAI, Type } from "@google/genai";
import { getDbPool } from "./db.ts";

const SD_SMP_SUBJECTS = ["Bahasa Indonesia", "Matematika", "Bahasa Inggris", "Pendidikan Agama", "PPKn", "IPA", "IPS", "Informatika", "Seni Budaya", "PJOK", "Prakarya/Kewirausahaan"];
const SMA_SUBJECTS = ["Bahasa Indonesia", "Matematika", "Bahasa Inggris", "Pendidikan Agama", "PPKn", "Biologi", "Fisika", "Kimia", "Sejarah", "Geografi", "Ekonomi", "Sosiologi", "Informatika", "Seni Budaya", "PJOK", "Prakarya/Kewirausahaan"];

const TARGET_CLASSES = [
  { grade: "1", type: "SD" }, { grade: "2", type: "SD" }, { grade: "3", type: "SD" }, { grade: "4", type: "SD" }, { grade: "5", type: "SD" }, { grade: "6", type: "SD" },
  { grade: "7", type: "SMP" }, { grade: "8", type: "SMP" }, { grade: "9", type: "SMP" },
  { grade: "10", type: "SMA" }, { grade: "11", type: "SMA" }, { grade: "12", type: "SMA" },
];

async function generateQuizForSubject(grade: string, type: string, subject: string, geminiKey: string) {
  const numQuestions = 150;
  const targetChunkSize = 15;
  const chunks: number[] = [];
  let remaining = numQuestions;
  while (remaining > 0) {
    if (remaining <= targetChunkSize + 3) {
      chunks.push(remaining);
      break;
    } else {
      chunks.push(targetChunkSize);
      remaining -= targetChunkSize;
    }
  }

  const ai = new GoogleGenAI({
    apiKey: geminiKey,
    httpOptions: {
      headers: { 'User-Agent': 'aistudio-build' }
    }
  });

  console.log(`[BackgroundJob] Generating ${numQuestions} questions for Kelas ${grade} ${type} - ${subject}`);

  const generateChunk = async (chunkSize: number, chunkIndex: number) => {
    const modelsToTry = [
      "gemini-1.5-flash",
      "gemini-1.5-flash-8b",
      "gemini-2.0-flash-lite-preview-02-05",
      "gemini-2.0-flash",
      "gemini-3.5-flash"
    ];
    let chunkRetries = 5;
    let chunkDelay = 10000;
    let currentModelIndex = 0;

    const promptText = `Anda adalah ahli pembuat soal berstandar kurikulum nasional pendidikan di Indonesia. 
Pertama, carilah (search) rincian silabus resmi, Capaian Pembelajaran (CP) Kurikulum Merdeka, atau Kompetensi Dasar (KD) Kurikulum 2013 untuk Kelas ${grade} (${type}), Mata Pelajaran: ${subject}. 
Berdasarkan rincian materi dari kurikulum tersebut, buatkan soal kuis latihan yang berkualitas. 
Gunakan referensi internet untuk melengkapi konteks soal (fakta, rumus, tokoh, sejarah, dll). 
Total soal yang diminta pada batch ini adalah tepat ${chunkSize} soal pilihan ganda (dengan 4 opsi jawaban).
Setiap soal harus memiliki index jawaban yang benar (0, 1, 2, atau 3) dan penjelasan (explanation) mengapa jawaban tersebut benar.
Pilihan jawaban lainnya harus menjebak (distractor yang masuk akal namun salah) agar soal menantang.
Jika ada soal yang akan lebih baik jika ada ilustrasi (seperti peta, diagram, pahlawan nasional, organ tubuh, benda, atau rumus), berikan field imageUrl berupa URL gambar statis valid dari Wikimedia Commons atau sumber publik lainnya. Jika tidak ada gambar yang relevan atau tidak perlu, biarkan imageUrl kosong.
Berikan judul kuis yang menarik dalam Bahasa Indonesia.

PENTING UNTUK VARIASI (BATCH ${chunkIndex + 1} of ${chunks.length}):
Agar tidak ada soal yang berulang, fokus pada sub-topik materi (kompetensi) bagian ke-${chunkIndex + 1} dari total materi setahun untuk kelas ini. Seed variasi: "${chunkIndex + 1}-var-${Date.now()}".`;

    const contents = [{ text: promptText }];

    while (chunkRetries > 0) {
      const chunkModel = modelsToTry[currentModelIndex];
      try {
        const chunkResponse = await ai.models.generateContent({
          model: chunkModel,
          contents: contents,
          config: {
            tools: [{ googleSearch: {} }],
            responseMimeType: "application/json",
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                title: { type: Type.STRING },
                questions: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      question: { type: Type.STRING },
                      imageUrl: { type: Type.STRING, description: "Opsional. URL gambar publik (misal wikimedia) jika relevan." },
                      options: { type: Type.ARRAY, items: { type: Type.STRING } },
                      correct_index: { type: Type.INTEGER },
                      explanation: { type: Type.STRING }
                    },
                    required: ["question", "options", "correct_index", "explanation"]
                  }
                }
              },
              required: ["title", "questions"]
            }
          }
        });

        const responseText = chunkResponse?.text;
        if (!responseText) throw new Error("Empty response");
        const parsed = JSON.parse(responseText.trim());
        if (!parsed.questions || !Array.isArray(parsed.questions)) throw new Error("Invalid structure");
        return parsed;

      } catch (err: any) {
        const errMsg = (err.message || String(err)).toLowerCase();
        console.warn(`[BackgroundJob][Batch ${chunkIndex + 1}] Error with model ${chunkModel}: ${errMsg}. Retries left: ${chunkRetries - 1}`);
        
        // If rate limited, switch model immediately
        if (errMsg.includes("429") || errMsg.includes("quota") || errMsg.includes("exhausted")) {
          currentModelIndex = (currentModelIndex + 1) % modelsToTry.length;
          console.warn(`[BackgroundJob] Rate limited. Switching model to ${modelsToTry[currentModelIndex]}`);
        }

        chunkRetries--;
        if (chunkRetries === 0) return null; // Graceful degradation, skip chunk if totally failed
        
        // Wait before retry
        await new Promise(resolve => setTimeout(resolve, chunkDelay));
        chunkDelay = Math.min(chunkDelay * 1.5, 30000); // Cap delay at 30s
      }
    }
    return null;
  };

  // We run them sequentially to avoid rate limits since this is a background job
  const combinedQuestions: any[] = [];
  let finalTitle = `Bank Soal: ${subject} Kelas ${grade} ${type}`;

  for (let i = 0; i < chunks.length; i++) {
    const chunkData = await generateChunk(chunks[i], i);
    if (chunkData && Array.isArray(chunkData.questions)) {
      combinedQuestions.push(...chunkData.questions);
    }
    if (chunkData && chunkData.title && i === 0) {
      finalTitle = chunkData.title;
    }
    // Wait between chunks to spare rate limit (15 requests per minute limit)
    await new Promise(resolve => setTimeout(resolve, 15000));
  }

  if (combinedQuestions.length > 0) {
    try {
      const pool = getDbPool();
      await pool.query(
        "INSERT INTO quizzes (title, questions, total, score, category, kelas, mata_pelajaran) VALUES ($1, $2, $3, NULL, $4, $5, $6)",
        [finalTitle, JSON.stringify(combinedQuestions), combinedQuestions.length, subject, grade, subject]
      );
      console.log(`[BackgroundJob] Successfully saved quiz for Kelas ${grade} - ${subject} with ${combinedQuestions.length} questions.`);
    } catch (dbErr) {
      console.error(`[BackgroundJob] DB Error saving quiz:`, dbErr);
    }
  }
}

let isJobRunning = false;

export async function runAutomaticQuizGenerationJob() {
  if (isJobRunning) return;
  const geminiKey = process.env.GEMINI_API_KEY;
  if (!geminiKey) {
    console.warn("[BackgroundJob] GEMINI_API_KEY missing, skipping job.");
    return;
  }

  isJobRunning = true;
  console.log("[BackgroundJob] Starting 6-hourly automatic quiz generation cycle...");

  try {
    for (const target of TARGET_CLASSES) {
      const subjects = target.type === "SMA" ? SMA_SUBJECTS : SD_SMP_SUBJECTS;
      
      for (const subject of subjects) {
        await generateQuizForSubject(target.grade, target.type, subject, geminiKey);
        
        // Delay between different subjects to be safe
        await new Promise(resolve => setTimeout(resolve, 15000));
      }
    }
    console.log("[BackgroundJob] Automatic quiz generation cycle completed successfully.");
  } catch (err) {
    console.error("[BackgroundJob] Cycle aborted due to error:", err);
  } finally {
    isJobRunning = false;
  }
}

export function startBackgroundScheduler() {
  // Run once on boot after a short delay for immediate execution
  setTimeout(() => {
    runAutomaticQuizGenerationJob();
  }, 5 * 1000); // 5 seconds after boot

  // Then every 6 hours
  const SIX_HOURS_MS = 6 * 60 * 60 * 1000;
  setInterval(() => {
    runAutomaticQuizGenerationJob();
  }, SIX_HOURS_MS);
}
