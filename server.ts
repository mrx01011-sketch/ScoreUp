import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";
import { getDbPool, initDb } from "./server/db.ts";
import { startBackgroundScheduler } from "./server/backgroundJobs.ts";
import { GoogleGenAI, Type, ThinkingLevel } from "@google/genai";

async function startServer() {
  const app = express();
  const PORT = 3000;

  // Body parser with 50MB limit for large document uploads (e.g. PDFs, TXT, MD files as base64)
  app.use(express.json({ limit: '50mb' }));
  app.use(express.urlencoded({ limit: '50mb', extended: true }));

  // Initialize DB on boot
  await initDb();
  
  // Start background scheduled jobs (e.g. 6-hourly auto quiz generation)
  startBackgroundScheduler();

  // API ROUTES (Must go BEFORE Vite middleware)

  // 1. Generate Quiz from Study Material notes/documents
  app.post("/api/quizzes/generate", async (req, res) => {
    try {
      const { material, fileData, files, numQuestions = 50, mataPelajaran, kelas, aiModel, semester } = req.body;
      const category = mataPelajaran;

      // Basic input validation
      const materialText = (material || "").trim();
      const hasSingleFile = fileData && fileData.base64 && fileData.mimeType;
      const hasMultipleFiles = files && Array.isArray(files) && files.length > 0;

      if (!hasSingleFile && !hasMultipleFiles && materialText.length < 30) {
        return res.status(400).json({
          error: "Add a bit more material so we can build a proper quiz."
        });
      }

      // Validate and sanitize AI model choice
      const allowedModels = ["gemini-3.5-flash", "gemini-3.1-flash-lite", "gemini-3.1-pro-preview"];
      let selectedModel = allowedModels.includes(aiModel) ? aiModel : "gemini-3.5-flash";

      const geminiKey = process.env.GEMINI_API_KEY;
      if (!geminiKey) {
        return res.status(500).json({
          error: "Something went wrong generating your quiz — try again."
        });
      }

      // Initialize Gemini Client
      const ai = new GoogleGenAI({
        apiKey: geminiKey,
        httpOptions: {
          headers: {
            'User-Agent': 'aistudio-build',
          }
        }
      });

      const contents: any[] = [];

      // If multiple files are uploaded, send to Gemini multimodal engine
      if (hasMultipleFiles) {
        for (const file of files) {
          if (file.base64 && file.mimeType) {
            contents.push({
              inlineData: {
                data: file.base64,
                mimeType: file.mimeType,
              }
            });
          }
        }
      } else if (hasSingleFile) {
        // If single document base64 data is present, send directly to Gemini multimodal engine
        contents.push({
          inlineData: {
            data: fileData.base64,
            mimeType: fileData.mimeType,
          }
        });
      }

      // If supplementary text notes exist, include them
      if (materialText) {
        contents.push({
          text: `Study Material notes / copy-paste:\n${materialText}`
        });
      }

      // Start keep-alive for long generation (prevents 504 Gateway Timeout)
      res.setHeader('Content-Type', 'application/json');
      const keepAliveInterval = setInterval(() => {
        res.write(' ');
      }, 15000);

      try {
        // Chunking system: Split target question count into smaller batches of questions
        const targetChunkSize = numQuestions > 100 ? 15 : (numQuestions > 50 ? 12 : 10);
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

        console.log(`[Smart-Batching] Generating ${numQuestions} questions in ${chunks.length} batches: ${chunks.join(", ")}`);

        // Function to generate a single chunk of questions
        const generateChunk = async (chunkSize: number, chunkIndex: number) => {
          const chunkContents = [...contents];
          const semesterContext = semester && semester !== 'Semua Semester' ? `Focus ONLY on topics taught in ${semester} according to the Indonesian syllabus.` : "";
          const promptText = `Generate a high-quality practice quiz based on the provided study material.
The entire output (title, questions, options, and explanations) MUST be in Indonesian (Bahasa Indonesia).
The quiz must contain exactly ${chunkSize} multiple-choice questions (each with exactly 4 options).
The questions must be intellectually engaging and cover key concepts in the material. The incorrect options (distractors) MUST be tricky, plausible, and challenging to identify, avoiding obvious wrong answers.
${semesterContext}
For each question, specify a 0-based index for the correct option (0, 1, 2, or 3) and provide a detailed, clear explanation explaining why the correct choice is right and other options are wrong.
Also, generate a suitable, short, and engaging title for the quiz in Indonesian.

IMPORTANT FOR VARIETY (BATCH ${chunkIndex + 1} of ${chunks.length}):
To prevent duplicate questions across parallel generations, please focus specifically on section/topic partition ${chunkIndex + 1} of ${chunks.length}. Use different sub-topics, details, application scenarios, or perspectives from the material compared to other parts. Use seed key "${chunkIndex + 1}-variety-hash-${Date.now()}" to randomize selection.`;

          chunkContents.push({ text: promptText });

          let chunkModel = selectedModel;
          let chunkRetries = 3;
          let chunkDelay = 1200;

          // Stagger the parallel invocations slightly to avoid hitting API rate limits or collision
          await new Promise(resolve => setTimeout(resolve, chunkIndex * 350));

          while (chunkRetries > 0) {
            try {
              const chunkResponse = await ai.models.generateContent({
                model: chunkModel,
                contents: chunkContents,
                config: {
                  responseMimeType: "application/json",
                  responseSchema: {
                    type: Type.OBJECT,
                    properties: {
                      title: {
                        type: Type.STRING,
                        description: "A short, descriptive, engaging title for the quiz based on the material."
                      },
                      questions: {
                        type: Type.ARRAY,
                        items: {
                          type: Type.OBJECT,
                          properties: {
                            question: { type: Type.STRING },
                            imageUrl: { type: Type.STRING, description: "Opsional. URL gambar valid publik, untuk visualisasi." },
                            options: {
                              type: Type.ARRAY,
                              items: { type: Type.STRING },
                              description: "Exactly 4 options."
                            },
                            correct_index: {
                              type: Type.INTEGER,
                              description: "The 0-based index of the correct option (0, 1, 2, or 3)."
                            },
                            explanation: {
                              type: Type.STRING,
                              description: "A clear, helpful explanation of why the correct option is right."
                            }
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
              if (!responseText) {
                throw new Error("Empty response from Gemini API for chunk");
              }

              const parsed = JSON.parse(responseText.trim());
              if (!parsed.questions || !Array.isArray(parsed.questions)) {
                throw new Error("Invalid structure returned for chunk");
              }
              return parsed;

            } catch (err: any) {
              chunkRetries--;
              console.warn(`[Batch ${chunkIndex + 1}] Gemini API call failed. Attempts remaining: ${chunkRetries}. Error:`, err.message || err);

              const errMsg = (err.message || String(err)).toLowerCase();
              const isQuotaError = errMsg.includes("429") || errMsg.includes("quota") || errMsg.includes("exhausted") || errMsg.includes("resource_exhausted");

              if (isQuotaError && chunkRetries > 0) {
                let nextModel = "gemini-3.1-flash-lite";
                if (chunkModel === "gemini-3.1-flash-lite") {
                  chunkModel = "gemini-3.5-flash";
                }
                console.warn(`[Batch ${chunkIndex + 1} Self-Healing] Quota hit. Fallback switched model to "${nextModel}"`);
                chunkModel = nextModel;
              }

              if (chunkRetries === 0) {
                throw err;
              }
              await new Promise(resolve => setTimeout(resolve, chunkDelay));
              chunkDelay *= 2;
            }
          }
        };

        // Generate all chunks in parallel concurrently
        const chunkResults = await Promise.all(
          chunks.map((size, idx) => generateChunk(size, idx))
        );

        // Combine the results from all batches
        const combinedQuestions: any[] = [];
        let finalTitle = "";

        for (const chunkData of chunkResults) {
          if (chunkData && Array.isArray(chunkData.questions)) {
            combinedQuestions.push(...chunkData.questions);
          }
          if (chunkData && chunkData.title && !finalTitle) {
            finalTitle = chunkData.title;
          }
        }

        if (combinedQuestions.length === 0) {
          throw new Error("Gagal membuat pertanyaan apa pun dari materi yang diberikan.");
        }

        const quizData = {
          title: finalTitle || "Kuis Pembelajaran Baru",
          questions: combinedQuestions
        };

        // Save generated quiz into PostgreSQL
        let savedId: number | null = null;
        const pool = getDbPool();
        const insertResult = await pool.query(
          "INSERT INTO quizzes (title, questions, total, score, category, kelas, mata_pelajaran, semester) VALUES ($1, $2, $3, NULL, $4, $5, $6, $7) RETURNING id",
          [quizData.title, JSON.stringify(quizData.questions), quizData.questions.length, category || "General", kelas || "Umum", mataPelajaran || "Umum", semester || "Semua Semester"]
        );
        savedId = insertResult.rows[0].id;

        clearInterval(keepAliveInterval);
        res.write(JSON.stringify({
          id: savedId,
          title: quizData.title,
          questions: quizData.questions,
          category: category || "General"
        }));
        res.end();
      } catch (err: any) {
        clearInterval(keepAliveInterval);
        console.error("Generation/DB handler error:", err);
        if (!res.headersSent) {
          res.status(500).json({
            error: err.message || "Something went wrong generating your quiz — try again."
          });
        } else {
          res.write(JSON.stringify({
            error: err.message || "Something went wrong generating your quiz — try again."
          }));
          res.end();
        }
      }
    } catch (outerErr: any) {
      console.error("Outer route error:", outerErr);
      if (!res.headersSent) {
        res.status(500).json({ error: outerErr.message || "Something went wrong." });
      }
    }
  });

  // 1.5 Generate Quiz from Internet Research
  app.post("/api/quizzes/generate-from-journal", async (req, res) => {
    try {
      const { mataPelajaran, kelas, numQuestions = 50, aiModel, semester } = req.body;
      const category = mataPelajaran;
      const gradeLevel = kelas;

      if (!category || !gradeLevel) {
        return res.status(400).json({ error: "Category and Grade Level are required." });
      }

      const geminiKey = process.env.GEMINI_API_KEY;
      if (!geminiKey) {
        return res.status(500).json({ error: "Gemini API key is missing." });
      }

      const ai = new GoogleGenAI({
        apiKey: geminiKey,
        httpOptions: { headers: { 'User-Agent': 'aistudio-build' } }
      });

      // Step 1: Perform search-grounded research ONCE to gather high-quality Indonesian journal/academic material
      const searchModel = "gemini-3.5-flash"; // Extremely robust with web-search
      const semesterContext = semester && semester !== 'Semua Semester' ? `Fokuskan pencarian materi **KHUSUS UNTUK ${semester.toUpperCase()}** saja, jangan masukkan materi semester lain.` : `Berikan materi untuk 1 tahun penuh (Semester 1 dan 2).`;
      
      const researchPrompt = `Anda adalah pendidik dan peneliti akademis ahli di bidang pendidikan Indonesia.
Lakukan pencarian internet mendalam mengenai mata pelajaran "${category}" untuk jenjang Kelas "${gradeLevel}".
Sangat penting: Temukan dan jabarkan rincian silabus resmi, Capaian Pembelajaran (CP) untuk Kurikulum Merdeka, atau Kompetensi Dasar (KD) untuk Kurikulum 2013 yang relevan dengan mata pelajaran dan kelas tersebut.
${semesterContext}
Selain itu, cari referensi materi dari portal pendidikan, buku sekolah elektronik (BSE), atau jurnal ilmiah pendidikan (SINTA).

Tulis laporan rangkuman materi penelitian yang sangat komprehensif, padat informasi, ilmiah, dan sangat mendalam (minimal 1500-2500 kata) dalam Bahasa Indonesia.
Rangkuman ini harus memiliki:
- Rincian silabus / daftar materi pokok yang harus dikuasai siswa sesuai kurikulum nasional untuk periode tersebut.
- Penjelasan lengkap dari setiap sub-materi tersebut (fakta, teori, rumus, tokoh, sejarah, dsb).
- Referensi portal pendidikan resmi atau jurnal tepercaya jika ditemukan.

Rangkuman ini akan langsung digunakan secara offline untuk membuat ${numQuestions} soal kuis akademis pilihan ganda yang bervariasi. Pastikan rincian materi sesuai silabus sangat padat, lengkap, dan kaya akan detail akademis agar soal kuis yang dihasilkan nanti relevan dengan target kurikulum dan bervariasi.`;

      console.log(`[Research-Grounding] Performing deep search on subject "${category}" for grade "${gradeLevel}"...`);
      let researchDocumentText = "";
      try {
        const researchResponse = await ai.models.generateContent({
          model: searchModel,
          contents: researchPrompt,
          config: {
            tools: [{ googleSearch: {} }]
          }
        });
        researchDocumentText = researchResponse.text || "";
        console.log(`[Research-Grounding] Search completed successfully. Document length: ${researchDocumentText.length} characters.`);
      } catch (err: any) {
        console.warn("[Research-Grounding] Dedicated search call failed or quota reached. Falling back to pre-trained knowledge...", err.message || err);
        researchDocumentText = `Mata Pelajaran: ${category} Kelas ${gradeLevel}. Buat soal-soal berkualitas tinggi mencakup kurikulum utama materi ini termasuk sub-topik terpenting.`;
      }

      // Chunking helper: Split target question count into smaller batches of questions
      const targetChunkSize = numQuestions > 100 ? 15 : (numQuestions > 50 ? 12 : 10);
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

      console.log(`[Research Smart-Batching] Generating ${numQuestions} questions in ${chunks.length} batches: ${chunks.join(", ")}`);

      const generateResearchChunk = async (chunkSize: number, chunkIndex: number) => {
        const promptText = `Generate a high-quality practice quiz based on the provided reference material from academic research.
The entire output (title, questions, options, and explanations) MUST be in Indonesian (Bahasa Indonesia).
The quiz must contain exactly ${chunkSize} multiple-choice questions (each with exactly 4 options).
The questions must be intellectually engaging and cover key concepts in the reference material. The incorrect options (distractors) MUST be tricky, plausible, and challenging to identify.
For each question, specify a 0-based index for the correct option (0, 1, 2, or 3) and provide a detailed, clear explanation explaining why the correct choice is right and other options are wrong.
Also, generate a suitable, short, and engaging title for the quiz in Indonesian.

IMPORTANT FOR VARIETY (BATCH ${chunkIndex + 1} of ${chunks.length}):
To prevent duplicate questions across parallel generations, please focus specifically on sub-topic/concept partition ${chunkIndex + 1} of ${chunks.length}. Explore different aspects of the reference material, different formulas, definitions, or studies. Use seed key "${chunkIndex + 1}-variety-hash-${Date.now()}" to randomize selection.`;

        const chunkContents = [
          { text: `BAHAN REFERENSI PENELITIAN JURNAL (SINTA/AKADEMIS):\n\n${researchDocumentText}` },
          { text: promptText }
        ];

        let chunkModel = aiModel || "gemini-3.5-flash";
        let chunkRetries = 2;
        let chunkDelay = 1200;

        // Stagger parallel calls
        await new Promise(resolve => setTimeout(resolve, chunkIndex * 300));

        while (chunkRetries > 0) {
          try {
            const chunkResponse = await ai.models.generateContent({
              model: chunkModel,
              contents: chunkContents,
              config: {
                // NO tools/googleSearch here to prevent timeout, token limits, and guarantee maximum speed!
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
                          imageUrl: { type: Type.STRING, description: "Opsional. URL gambar valid publik." },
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
            if (!responseText) {
              throw new Error("Empty response from Gemini API for research chunk");
            }

            const parsed = JSON.parse(responseText.trim());
            if (!parsed.questions || !Array.isArray(parsed.questions)) {
              throw new Error("Invalid structure returned for research chunk");
            }
            return parsed;

          } catch (err: any) {
            chunkRetries--;
            console.warn(`[Research Batch ${chunkIndex + 1}] Gemini API call failed. Attempts remaining: ${chunkRetries}. Error:`, err.message || err);

            if (err.status === 429 && chunkModel !== "gemini-3.1-flash-lite") {
              chunkModel = "gemini-3.1-flash-lite";
              console.log(`[Research Batch ${chunkIndex + 1}] Quota error, falling back to gemini-3.1-flash-lite.`);
            }

            if (chunkRetries === 0) {
              throw err;
            }
            await new Promise(resolve => setTimeout(resolve, chunkDelay));
            chunkDelay *= 2;
          }
        }
      };

      // Execute all research chunks concurrently
      const chunkResults = await Promise.all(
        chunks.map((size, idx) => generateResearchChunk(size, idx))
      );

      // Combine results
      const combinedQuestions: any[] = [];
      let finalTitle = "";

      for (const chunkData of chunkResults) {
        if (chunkData && Array.isArray(chunkData.questions)) {
          combinedQuestions.push(...chunkData.questions);
        }
        if (chunkData && chunkData.title && !finalTitle) {
          finalTitle = chunkData.title;
        }
      }

      if (combinedQuestions.length === 0) {
        throw new Error("Gagal membuat pertanyaan riset apa pun.");
      }

      const quizData = {
        title: finalTitle || `Riset ${category} Kelas ${gradeLevel}`,
        questions: combinedQuestions
      };

      // Save to DB
      const pool = getDbPool();
      const insertResult = await pool.query(
        "INSERT INTO quizzes (title, questions, total, score, category, kelas, mata_pelajaran, semester) VALUES ($1, $2, $3, NULL, $4, $5, $6, $7) RETURNING id",
        [quizData.title, JSON.stringify(quizData.questions), quizData.questions.length, category, kelas, mataPelajaran, semester || "Semua Semester"]
      );

      res.json({
        id: insertResult.rows[0].id,
        title: quizData.title,
        questions: quizData.questions,
        category: category
      });

    } catch (err: any) {
      console.error("Failed to generate quiz from research:", err);
      res.status(500).json({ error: err.message || "Failed to generate quiz from research." });
    }
  });

  // 1.5 Import custom quiz from uploaded JSON data

  app.post("/api/quizzes/import", async (req, res) => {
    try {
      const { title, questions, category } = req.body;
      if (!title || !questions || !Array.isArray(questions)) {
        return res.status(400).json({ error: "Invalid quiz format. Make sure title and questions array exist." });
      }

      const pool = getDbPool();
      const insertResult = await pool.query(
        "INSERT INTO quizzes (title, questions, total, score, category) VALUES ($1, $2, $3, NULL, $4) RETURNING id, created_at",
        [title, JSON.stringify(questions), questions.length, category || "General"]
      );
      const savedQuiz = insertResult.rows[0];

      res.json({
        id: savedQuiz.id,
        title: title,
        questions: questions,
        total: questions.length,
        created_at: savedQuiz.created_at,
        score: null,
        category: category || "General"
      });
    } catch (err) {
      console.error("Quiz import handler error:", err);
      res.status(500).json({ error: "Failed to import custom quiz." });
    }
  });

  // 2. Fetch all quizzes in history
  app.get("/api/quizzes", async (req, res) => {
    try {
      const pool = getDbPool();
      const result = await pool.query(
        "SELECT id, title, score, total, category, kelas, mata_pelajaran as \"mataPelajaran\", semester, time_taken, created_at FROM quizzes ORDER BY created_at DESC"
      );
      res.json(result.rows);
    } catch (err) {
      console.error("Failed to load history list:", err);
      res.status(500).json({
        error: "We're having trouble connecting. Please try again in a moment."
      });
    }
  });

  // 3. Fetch details of a single quiz
  app.get("/api/quizzes/:id", async (req, res) => {
    try {
      const pool = getDbPool();
      const result = await pool.query(
        "SELECT id, title, questions, score, total, category, kelas, mata_pelajaran as \"mataPelajaran\", semester, time_taken, created_at FROM quizzes WHERE id = $1",
        [req.params.id]
      );
      
      if (result.rows.length === 0) {
        return res.status(404).json({ error: "Quiz not found" });
      }
      
      const quiz = result.rows[0];
      if (typeof quiz.questions === 'string') {
        quiz.questions = JSON.parse(quiz.questions);
      }
      res.json(quiz);
    } catch (err) {
      console.error("Failed to load quiz details:", err);
      res.status(500).json({
        error: "We're having trouble connecting. Please try again in a moment."
      });
    }
  });

  // Edit quiz (Admin mode)
  app.put("/api/quizzes/:id", async (req, res) => {
    try {
      const { title, questions, category, kelas, mataPelajaran } = req.body;
      const pool = getDbPool();
      const result = await pool.query(
        "UPDATE quizzes SET title = $1, questions = $2, category = $3, total = $4, kelas = $5, mata_pelajaran = $6 WHERE id = $7 RETURNING *",
        [title, JSON.stringify(questions), category || "General", questions.length, kelas || "Umum", mataPelajaran || "Umum", req.params.id]
      );
      if (result.rows.length === 0) {
        return res.status(404).json({ error: "Quiz not found" });
      }
      res.json(result.rows[0]);
    } catch (err) {
      console.error("Failed to edit quiz:", err);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // 4. Update the achieved score of a quiz and log attempt
  app.post("/api/quizzes/:id/score", async (req, res) => {
    try {
      const { score, nickname, timeTaken = 0, weaknesses = '', total = 5, quizMode = 'latihan' } = req.body;
      const userName = nickname && nickname.trim() ? nickname.trim().substring(0, 30) : "Anonymous";
      const pool = getDbPool();

      // Check if there is already an attempt with the same score, total, weaknesses, nickname, mode and within the same date and hour
      const duplicateCheck = await pool.query(
        `SELECT id FROM quiz_attempts 
         WHERE quiz_id = $1 
           AND nickname = $2 
           AND score = $3 
           AND total = $4 
           AND COALESCE(weaknesses, '') = $5 
           AND COALESCE(quiz_mode, 'latihan') = $6
           AND date_trunc('hour', created_at) = date_trunc('hour', CURRENT_TIMESTAMP)`,
        [req.params.id, userName, score, total, weaknesses || '', quizMode]
      );

      const isDuplicate = duplicateCheck.rows.length > 0;

      const result = await pool.query(
        "UPDATE quizzes SET score = $1, nickname = $2, total = $4, time_taken = $5 WHERE id = $3 RETURNING id",
        [score, userName, req.params.id, total, timeTaken]
      );

      if (result.rows.length === 0) {
        return res.status(404).json({ error: "Quiz not found" });
      }

      if (!isDuplicate) {
        // Log the attempt for student performance tracking
        await pool.query(
          "INSERT INTO quiz_attempts (quiz_id, nickname, score, total, time_taken, weaknesses, quiz_mode) VALUES ($1, $2, $3, $4, $5, $6, $7)",
          [req.params.id, userName, score, total, timeTaken, weaknesses, quizMode]
        );
      }

      res.json({ success: true, duplicated: isDuplicate });
    } catch (err) {
      console.error("Failed to update quiz score:", err);
      res.status(500).json({
        error: "We're having trouble connecting. Please try again in a moment."
      });
    }
  });

  // Admin Route: Delete a quiz entirely from database
  app.delete("/api/quizzes/:id", async (req, res) => {
    console.log("Delete route hit for ID:", req.params.id);
    try {
      const pool = getDbPool();
      const result = await pool.query(
        "DELETE FROM quizzes WHERE id = $1 RETURNING id",
        [req.params.id]
      );
      console.log("Delete query result rows:", result.rows);
      if (result.rows.length === 0) {
        console.log("Quiz not found during delete for ID:", req.params.id);
        return res.status(404).json({ error: "Quiz not found" });
      }
      res.json({ success: true, message: "Quiz deleted successfully" });
    } catch (err) {
      console.error("Failed to delete quiz:", err);
      res.status(500).json({ error: "Failed to delete quiz." });
    }
  });

  // Admin Route: Reset quiz score & nickname (removes from leaderboard)
  app.post("/api/quizzes/:id/reset-score", async (req, res) => {
    try {
      const pool = getDbPool();
      // Try to find if it exists in quiz_attempts
      const attemptCheck = await pool.query("SELECT quiz_id FROM quiz_attempts WHERE id = $1", [req.params.id]);
      if (attemptCheck.rows.length > 0) {
        const quizId = attemptCheck.rows[0].quiz_id;
        // Delete the specific attempt
        await pool.query("DELETE FROM quiz_attempts WHERE id = $1", [req.params.id]);
        
        // Find the next most recent attempt for this quiz to update quizzes table
        const nextAttempt = await pool.query(
          "SELECT score, nickname, total, time_taken FROM quiz_attempts WHERE quiz_id = $1 ORDER BY created_at DESC LIMIT 1",
          [quizId]
        );
        if (nextAttempt.rows.length > 0) {
          await pool.query(
            "UPDATE quizzes SET score = $1, nickname = $2, total = $4, time_taken = $5 WHERE id = $3",
            [nextAttempt.rows[0].score, nextAttempt.rows[0].nickname, quizId, nextAttempt.rows[0].total, nextAttempt.rows[0].time_taken]
          );
        } else {
          await pool.query(
            "UPDATE quizzes SET score = NULL, nickname = NULL, time_taken = NULL WHERE id = $1",
            [quizId]
          );
        }
        res.json({ success: true, message: "Quiz attempt reset successfully" });
      } else {
        // If not found in attempts, maybe it's a quiz ID, so we reset the quiz row itself
        const result = await pool.query(
          "UPDATE quizzes SET score = NULL, nickname = NULL, time_taken = NULL WHERE id = $1 RETURNING id",
          [req.params.id]
        );
        // Also delete any attempts for this quiz
        await pool.query("DELETE FROM quiz_attempts WHERE quiz_id = $1", [req.params.id]);
        
        if (result.rows.length === 0) {
          return res.status(404).json({ error: "Quiz not found" });
        }
        res.json({ success: true, message: "Quiz score and all attempts reset successfully" });
      }
    } catch (err) {
      console.error("Failed to reset score:", err);
      res.status(500).json({ error: "Failed to reset score." });
    }
  });

  // Student Route: Register/Save Profile (including Kelas and Sekolah)
  app.post("/api/students/register", async (req, res) => {
    try {
      const { nickname, fullname, email, kelas, sekolah } = req.body;
      if (!nickname || !nickname.trim()) {
        return res.status(400).json({ error: "Username/Nickname is required." });
      }
      
      const pool = getDbPool();
      await pool.query(`
        INSERT INTO student_profiles (nickname, fullname, email, kelas, sekolah)
        VALUES ($1, $2, $3, $4, $5)
        ON CONFLICT (nickname) 
        DO UPDATE SET 
          fullname = EXCLUDED.fullname,
          email = EXCLUDED.email,
          kelas = EXCLUDED.kelas,
          sekolah = EXCLUDED.sekolah
      `, [nickname.trim(), fullname || '', email || '', kelas || '', sekolah || '']);
      
      res.json({ success: true });
    } catch (err) {
      console.error("Failed to register student profile:", err);
      res.status(500).json({ error: "Failed to save student profile." });
    }
  });

  // Student Route: Get Profile Details by Nickname
  app.get("/api/students/:nickname", async (req, res) => {
    try {
      const { nickname } = req.params;
      if (!nickname || !nickname.trim()) {
        return res.status(400).json({ error: "Nickname is required." });
      }
      const pool = getDbPool();
      const result = await pool.query(`
        SELECT nickname, fullname, email, kelas, sekolah
        FROM student_profiles
        WHERE LOWER(nickname) = LOWER($1)
      `, [nickname.trim()]);
      
      if (result.rows.length === 0) {
        return res.status(404).json({ error: "Profile not found." });
      }
      res.json(result.rows[0]);
    } catch (err) {
      console.error("Failed to fetch student profile:", err);
      res.status(500).json({ error: "Failed to fetch student profile." });
    }
  });

  // Admin Route: Get students analytics (including profile details)
  app.get("/api/students", async (req, res) => {
    try {
      const pool = getDbPool();
      const result = await pool.query(`
        SELECT 
          COALESCE(qa.nickname, sp.nickname) as nickname,
          COUNT(qa.id) as total_quizzes,
          COALESCE(AVG(qa.score::float / NULLIF(qa.total, 0)) * 100, 0) as avg_accuracy,
          COALESCE(AVG(qa.time_taken), 0) as avg_time_taken,
          COALESCE(STRING_AGG(qa.weaknesses, ' | '), '') as all_weaknesses,
          sp.fullname,
          sp.email,
          sp.kelas,
          sp.sekolah
        FROM student_profiles sp
        FULL OUTER JOIN quiz_attempts qa ON sp.nickname = qa.nickname
        GROUP BY COALESCE(qa.nickname, sp.nickname), sp.fullname, sp.email, sp.kelas, sp.sekolah
        ORDER BY total_quizzes DESC
      `);
      res.json(result.rows);
    } catch (err) {
      console.error("Failed to load students analytics:", err);
      res.status(500).json({ error: "Failed to load analytics." });
    }
  });

  // Admin Route: Get specific student attempts history
  app.get("/api/students/:nickname/attempts", async (req, res) => {
    try {
      const pool = getDbPool();
      const result = await pool.query(`
        SELECT 
          qa.id,
          qa.quiz_id,
          qa.score,
          qa.total,
          qa.time_taken,
          qa.weaknesses,
          qa.created_at,
          qa.quiz_mode as quiz_mode,
          q.title as quiz_title,
          q.category as quiz_category
        FROM quiz_attempts qa
        LEFT JOIN quizzes q ON qa.quiz_id = q.id
        WHERE qa.nickname = $1
        ORDER BY qa.created_at DESC
      `, [req.params.nickname]);
      res.json(result.rows);
    } catch (err) {
      console.error("Failed to load student attempts:", err);
      res.status(500).json({ error: "Failed to load student attempts." });
    }
  });

  // Get Knowledge Genome
  app.get("/api/students/:nickname/knowledge-genome", async (req, res) => {
    try {
      const { nickname } = req.params;
      const pool = getDbPool();
      
      // 1. Check if there is a cached knowledge genome
      const cacheResult = await pool.query(
        "SELECT genome_data FROM knowledge_genomes WHERE nickname = $1",
        [nickname.trim()]
      );
      
      if (cacheResult.rows.length > 0) {
        return res.json(JSON.parse(cacheResult.rows[0].genome_data));
      }
      
      // 2. No cache found. Check if the user has any quiz attempts
      const attemptsResult = await pool.query(`
        SELECT 
          qa.score, qa.total, qa.weaknesses, qa.created_at, qa.quiz_mode,
          q.title as quiz_title, q.category as quiz_category
        FROM quiz_attempts qa
        LEFT JOIN quizzes q ON qa.quiz_id = q.id
        WHERE qa.nickname = $1
        ORDER BY qa.created_at DESC
      `, [nickname.trim()]);
      
      if (attemptsResult.rows.length === 0) {
        return res.json({ hasData: false });
      }
      
      // 3. Generate it for the first time
      const genomeData = await buildKnowledgeGenome(nickname.trim(), attemptsResult.rows);
      
      // 4. Cache it
      await pool.query(
        "INSERT INTO knowledge_genomes (nickname, genome_data, updated_at) VALUES ($1, $2, CURRENT_TIMESTAMP) ON CONFLICT (nickname) DO UPDATE SET genome_data = $2, updated_at = CURRENT_TIMESTAMP",
        [nickname.trim(), JSON.stringify(genomeData)]
      );
      
      res.json(genomeData);
    } catch (err: any) {
      console.error("Failed to load knowledge genome:", err);
      res.status(500).json({ error: "Gagal memuat peta pengetahuan." });
    }
  });

  // Rebuild Knowledge Genome
  app.post("/api/students/:nickname/knowledge-genome/rebuild", async (req, res) => {
    try {
      const { nickname } = req.params;
      const pool = getDbPool();
      
      const attemptsResult = await pool.query(`
        SELECT 
          qa.score, qa.total, qa.weaknesses, qa.created_at, qa.quiz_mode,
          q.title as quiz_title, q.category as quiz_category
        FROM quiz_attempts qa
        LEFT JOIN quizzes q ON qa.quiz_id = q.id
        WHERE qa.nickname = $1
        ORDER BY qa.created_at DESC
      `, [nickname.trim()]);
      
      if (attemptsResult.rows.length === 0) {
        return res.json({ hasData: false });
      }
      
      const genomeData = await buildKnowledgeGenome(nickname.trim(), attemptsResult.rows);
      
      await pool.query(
        "INSERT INTO knowledge_genomes (nickname, genome_data, updated_at) VALUES ($1, $2, CURRENT_TIMESTAMP) ON CONFLICT (nickname) DO UPDATE SET genome_data = $2, updated_at = CURRENT_TIMESTAMP",
        [nickname.trim(), JSON.stringify(genomeData)]
      );
      
      res.json(genomeData);
    } catch (err: any) {
      console.error("Failed to rebuild knowledge genome:", err);
      res.status(500).json({ error: "Gagal memperbarui peta pengetahuan akademis." });
    }
  });

  // Admin Route: Delete student profile and all associated attempts
  app.delete("/api/students/:nickname", async (req, res) => {
    try {
      const { nickname } = req.params;
      if (!nickname || !nickname.trim()) {
        return res.status(400).json({ error: "Nickname is required." });
      }
      
      const pool = getDbPool();
      // 1. Delete associated attempts first
      await pool.query("DELETE FROM quiz_attempts WHERE nickname = $1", [nickname.trim()]);
      
      // 2. Delete student profile
      const result = await pool.query(
        "DELETE FROM student_profiles WHERE nickname = $1 RETURNING nickname",
        [nickname.trim()]
      );
      
      res.json({ success: true, message: `Siswa "${nickname}" beserta seluruh riwayat pengerjaan berhasil dihapus.` });
    } catch (err: any) {
      console.error("Failed to delete student:", err);
      res.status(500).json({ error: "Gagal menghapus siswa." });
    }
  });

  // 5. Get leaderboard data (top scores from all attempts)
  app.get("/api/leaderboard", async (req, res) => {
    try {
      const pool = getDbPool();
      const result = await pool.query(
        `SELECT 
          qa.id, 
          q.title, 
          qa.score, 
          qa.total, 
          qa.time_taken,
          qa.nickname, 
          qa.quiz_mode as quiz_mode,
          q.category, 
          qa.created_at,
          sp.fullname,
          sp.kelas,
          sp.sekolah
         FROM quiz_attempts qa
         LEFT JOIN quizzes q ON qa.quiz_id = q.id
         LEFT JOIN student_profiles sp ON qa.nickname = sp.nickname
         WHERE q.id IS NOT NULL
         ORDER BY (qa.score::float / NULLIF(qa.total, 0)) DESC, qa.time_taken ASC, qa.total DESC, qa.created_at DESC 
         LIMIT 250`
      );
      res.json(result.rows);
    } catch (err) {
      console.error("Failed to load leaderboard:", err);
      res.status(500).json({
        error: "We're having trouble connecting. Please try again in a moment."
      });
    }
  });

  // Error handler for body-parser or other express errors before Vite middleware
  app.use((err: any, req: express.Request, res: express.Response, next: express.NextFunction) => {
    if (err) {
      console.error("Express middleware error:", err);
      res.status(err.status || 500).json({ error: err.message || "Internal server error" });
    } else {
      next();
    }
  });

  // Vite development middleware vs Static Production files serving
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();

async function buildKnowledgeGenome(nickname: string, attempts: any[]) {
  const geminiKey = process.env.GEMINI_API_KEY;
  const { Type } = await import("@google/genai");
  
  // Always calculate basic heuristics first as a backup and comparison
  const categoryStats: Record<string, { totalScore: number; totalMax: number; count: number }> = {};
  const failedQuestions: string[] = [];
  let overallScoreSum = 0;
  let overallTotalSum = 0;
  
  attempts.forEach(att => {
    const cat = att.quiz_category || 'Umum';
    if (!categoryStats[cat]) {
      categoryStats[cat] = { totalScore: 0, totalMax: 0, count: 0 };
    }
    categoryStats[cat].totalScore += Number(att.score || 0);
    categoryStats[cat].totalMax += Number(att.total || 0);
    categoryStats[cat].count += 1;
    
    overallScoreSum += Number(att.score || 0);
    overallTotalSum += Number(att.total || 0);
    
    if (att.weaknesses) {
      const parts = att.weaknesses.split(" | ").map((p: string) => p.trim()).filter(Boolean);
      failedQuestions.push(...parts);
    }
  });
  
  const overallProgress = overallTotalSum > 0 ? Math.round((overallScoreSum / overallTotalSum) * 100) : 0;
  
  // If Gemini key is available, let's build the premium AI genome
  if (geminiKey) {
    try {
      const ai = new GoogleGenAI({
        apiKey: geminiKey,
        httpOptions: { headers: { 'User-Agent': 'aistudio-build' } }
      });
      
      // Prepare streamlined attempt history to keep token counts small
      const attemptSummary = attempts.slice(0, 15).map((att, idx) => ({
        no: idx + 1,
        quiz: att.quiz_title,
        category: att.quiz_category || 'Umum',
        score: `${att.score}/${att.total}`,
        unresolved: att.weaknesses ? att.weaknesses.substring(0, 300) : "Tidak ada"
      }));
      
      const promptText = `Lakukan analisis mendalam tentang "Knowledge Genome" (Peta Kompetensi Belajar) untuk siswa bernama "${nickname}" berdasarkan riwayat pengerjaan kuisnya berikut:
      
${JSON.stringify(attemptSummary, null, 2)}

Buat diagnosis akademis yang sangat rinci, memotivasi, dan akurat dalam Bahasa Indonesia.
1. Tentukan "studentArchetype" yang kreatif dan menggambarkan tipe belajarnya (misal: "Pembalap Formula Akademis" jika cepat/banyak kuis, atau "Ilmuwan Detil" jika akurasinya tinggi).
2. Tentukan persentase penguasaan keseluruhan "overallProgress" (0-100).
3. Buat rincian penguasaan untuk setiap kategori mata pelajaran/topik kuis yang pernah diikuti. Pilih warna tailwind yang khas ("emerald", "blue", "violet", "amber", "rose", "pink", "sky", "indigo") untuk mewakili masing-masing kategori.
4. Uraikan setidaknya 4-8 sub-topik / skill yang diuji dalam kuis-kuis tersebut (misalnya jika judul kuis mengandung "Fotosintesis" atau "Fisika", buat sub-topik mendalam seperti "Energi Sel", "Hukum Gerak"). Untuk setiap sub-topik, tentukan persentase "mastery" (0-100), tentukan statusnya ("Mastered" jika >=85%, "Proficient" jika >=70%, "Developing" jika >=50%, atau "Critical" jika <50%), sebutkan jumlah pertanyaan yang dianalisis, dan berikan tips pemecahan singkat "unresolvedIssues" tentang cara memperbaiki pemahaman sub-topik tersebut.
5. Berikan 3-4 butir "growthInsights" yang merupakan temuan analitis mendalam tentang kebiasaan atau pola belajar siswa ini (bukan sekadar kutipan angka).
6. Berikan 3 rekomendasi langkah belajar konkret dalam "learningPath" yang terurut berdasarkan prioritas ("High", "Medium", "Low").

Pastikan output sesuai dengan skema JSON yang ditentukan.`;

      const response = await ai.models.generateContent({
        model: "gemini-3.5-flash",
        contents: promptText,
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              overallProgress: { type: Type.INTEGER },
              studentArchetype: { type: Type.STRING },
              archetypeDescription: { type: Type.STRING },
              categories: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    name: { type: Type.STRING },
                    percentage: { type: Type.INTEGER },
                    totalQuizzes: { type: Type.INTEGER },
                    color: { type: Type.STRING }
                  },
                  required: ["name", "percentage", "totalQuizzes", "color"]
                }
              },
              skills: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    name: { type: Type.STRING },
                    parentCategory: { type: Type.STRING },
                    mastery: { type: Type.INTEGER },
                    status: { type: Type.STRING, description: "Must be one of: Mastered, Proficient, Developing, Critical" },
                    questionsAnalyzed: { type: Type.INTEGER },
                    unresolvedIssues: { type: Type.STRING }
                  },
                  required: ["name", "parentCategory", "mastery", "status", "questionsAnalyzed", "unresolvedIssues"]
                }
              },
              growthInsights: {
                type: Type.ARRAY,
                items: { type: Type.STRING }
              },
              learningPath: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    title: { type: Type.STRING },
                    description: { type: Type.STRING },
                    priority: { type: Type.STRING, description: "Must be one of: High, Medium, Low" }
                  },
                  required: ["title", "description", "priority"]
                }
              }
            },
            required: ["overallProgress", "studentArchetype", "archetypeDescription", "categories", "skills", "growthInsights", "learningPath"]
          }
        }
      });

      if (response.text) {
        const parsed = JSON.parse(response.text.trim());
        return {
          hasData: true,
          isAiGenerated: true,
          ...parsed
        };
      }
    } catch (geminiErr) {
      console.warn("Gemini knowledge genome analysis failed, falling back to heuristic:", geminiErr);
    }
  }
  
  // Heuristic Fallback Generator (Extremely detailed and polished)
  const categoriesArray = Object.entries(categoryStats).map(([name, stat], idx) => {
    const percentage = Math.round((stat.totalScore / stat.totalMax) * 100);
    const colors = ["emerald", "blue", "violet", "amber", "rose", "pink", "sky", "indigo"];
    return {
      name,
      percentage,
      totalQuizzes: stat.count,
      color: colors[idx % colors.length]
    };
  });
  
  // Auto-create skills/subtopics from the quizzes and failure questions
  const skillsList: any[] = [];
  const processedSkills = new Set<string>();
  
  attempts.forEach(att => {
    const cat = att.quiz_category || 'Umum';
    const title = att.quiz_title || '';
    
    // Attempt to extract dynamic skill names from the quiz title
    let skillName = title.replace(/kuis|quiz|latihan|soal|ujian/gi, "").trim();
    if (skillName.length > 25) {
      skillName = skillName.substring(0, 25) + "...";
    }
    if (!skillName) {
      skillName = `Dasar ${cat}`;
    }
    
    if (!processedSkills.has(skillName)) {
      processedSkills.add(skillName);
      const scorePct = Math.round((att.score / att.total) * 100);
      let status: "Mastered" | "Proficient" | "Developing" | "Critical" = "Developing";
      if (scorePct >= 85) status = "Mastered";
      else if (scorePct >= 70) status = "Proficient";
      else if (scorePct >= 50) status = "Developing";
      else status = "Critical";
      
      skillsList.push({
        name: skillName,
        parentCategory: cat,
        mastery: scorePct,
        status,
        questionsAnalyzed: att.total,
        unresolvedIssues: status === "Mastered" 
          ? "Luar biasa! Pemahaman konsep sudah matang. Siap untuk materi tingkat lanjut." 
          : `Fokus pada ${failedQuestions.length > 0 ? `soal: "${failedQuestions[0].substring(0, 50)}..."` : "penjelasan opsi jawaban yang salah"}.`
      });
    }
  });
  
  // If we have no specific subtopics, push some defaults
  if (skillsList.length === 0) {
    skillsList.push({
      name: "Pemahaman Umum",
      parentCategory: "Umum",
      mastery: overallProgress,
      status: overallProgress >= 85 ? "Mastered" : overallProgress >= 70 ? "Proficient" : "Developing",
      questionsAnalyzed: overallTotalSum,
      unresolvedIssues: "Terus kerjakan kuis baru untuk memetakan spesifikasi keterampilan belajarmu."
    });
  }
  
  // Build Growth Insights
  const growthInsights = [
    `Akurasi pengerjaan soal rata-rata kamu adalah ${overallProgress}%. Ini menunjukkan tingkat konsistensi yang ${overallProgress >= 80 ? "sangat baik dalam memahami materi" : "cukup baik, namun masih ada ruang peningkatan"}.`,
    failedQuestions.length > 0 
      ? `Kamu terdeteksi memiliki hambatan minor pada setidaknya ${failedQuestions.length} konsep pertanyaan spesifik. Membaca penjelasan kunci jawaban akan sangat membantumu.`
      : `Luar biasa! Kamu belum menyisakan kelemahan materi yang menumpuk. Pertahankan konsentrasi belajarmu.`,
    `Kategori yang paling sering kamu latih adalah "${categoriesArray[0]?.name || "Umum"}" dengan ${categoriesArray[0]?.totalQuizzes || 0} kuis.`
  ];
  
  // Build Learning Path
  const learningPath = [
    {
      title: "Tinjau Kembali Pembahasan Salah",
      description: `Buka riwayat pengerjaan kuis, lalu baca dengan seksama penjelasan/eksplorasi detail pada pertanyaan yang kamu jawab kurang tepat.`,
      priority: "High"
    },
    {
      title: `Tingkatkan Skor ${categoriesArray[0]?.name || "Materi Utama"}`,
      description: `Kerjakan kembali kuis pada kategori ${categoriesArray[0]?.name || "Materi Utama"} untuk mendorong penguasaan di atas 90%.`,
      priority: "Medium"
    },
    {
      title: "Eksplorasi Kategori Baru",
      description: `Cobalah untuk membuat atau mencari kuis dari kategori mata pelajaran lain guna memperluas 'Knowledge Genome' pribadimu.`,
      priority: "Low"
    }
  ];
  
  // Student Archetype heuristic
  let studentArchetype = "Pembelajar Konsisten";
  let archetypeDescription = "Kamu adalah pembelajar yang giat menyelesaikan latihan untuk melatih daya ingat secara kontinu.";
  
  if (overallProgress >= 90) {
    studentArchetype = "Grandmaster Akademis";
    archetypeDescription = "Kecepatan pemahaman tinggi dan akurasi mendekati sempurna. Kamu sangat mendalam saat menguasai setiap sub-topik kuis.";
  } else if (attempts.length >= 8) {
    studentArchetype = "Marathoner Pengetahuan";
    archetypeDescription = "Daya tahan pengerjaan kuis luar biasa. Kamu menyerap pengetahuan melalui pengulangan tak kenal lelah.";
  } else if (failedQuestions.length > 5) {
    studentArchetype = "Peneliti Berani";
    archetypeDescription = "Kamu tidak takut menghadapi kuis sulit dan belajar langsung dari kesalahan demi kesalahan.";
  }

  return {
    hasData: true,
    isAiGenerated: false,
    overallProgress,
    studentArchetype,
    archetypeDescription,
    categories: categoriesArray,
    skills: skillsList,
    growthInsights,
    learningPath
  };
}
