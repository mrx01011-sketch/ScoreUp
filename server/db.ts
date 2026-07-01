import pg from 'pg';

// Bypass self-signed certificate chain verification for PostgreSQL
process.env.NODE_TLS_REJECT_UNAUTHORIZED = '0';

const { Pool } = pg;

let pool: pg.Pool | null = null;

/**
 * Lazy initializer for the database pool to prevent crashing on boot if the connection is missing.
 */
export function getDbPool(): pg.Pool {
  if (!pool) {
    const dbUrl = process.env.DATABASE_URL;
    if (!dbUrl) {
      throw new Error("DATABASE_URL is not configured. Please set it in Secrets.");
    }
    
    const isLocalhost = dbUrl.includes('localhost') || dbUrl.includes('127.0.0.1');
    pool = new Pool({
      connectionString: dbUrl,
      connectionTimeoutMillis: 5000,
      ssl: isLocalhost ? false : { rejectUnauthorized: false },
    });
    
    pool.on('error', (err) => {
      console.error('Unexpected error on idle PostgreSQL client:', err);
    });
  }
  return pool;
}

/**
 * Initializes the required PostgreSQL tables if they don't exist.
 */
export async function initDb(): Promise<void> {
  const dbUrl = process.env.DATABASE_URL;
  if (!dbUrl) {
    console.warn("DATABASE_URL is not configured. Skipping initial database table creation until configured.");
    return;
  }
  try {
    const db = getDbPool();
    await db.query(`
      CREATE TABLE IF NOT EXISTS quizzes (
        id SERIAL PRIMARY KEY,
        title TEXT NOT NULL,
        questions TEXT NOT NULL,
        score INTEGER,
        total INTEGER,
        created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
      );
    `);
    // Safely add nickname column for leaderboard support if it doesn't exist
    await db.query(`
      ALTER TABLE quizzes ADD COLUMN IF NOT EXISTS nickname TEXT DEFAULT 'Anonymous';
    `);
    // Safely add category column for category tagging/filtering if it doesn't exist
    await db.query(`
      ALTER TABLE quizzes ADD COLUMN IF NOT EXISTS category TEXT DEFAULT 'General';
    `);
    // Safely add kelas and mata_pelajaran columns
    await db.query(`
      ALTER TABLE quizzes ADD COLUMN IF NOT EXISTS kelas TEXT DEFAULT 'Umum';
    `);
    await db.query(`
      ALTER TABLE quizzes ADD COLUMN IF NOT EXISTS mata_pelajaran TEXT DEFAULT 'Umum';
    `);
    await db.query(`
      ALTER TABLE quizzes ADD COLUMN IF NOT EXISTS semester TEXT DEFAULT 'Semua Semester';
    `);
    await db.query(`
      ALTER TABLE quizzes ADD COLUMN IF NOT EXISTS time_taken INTEGER DEFAULT 0;
    `);

    // Create quiz_attempts table for tracking student performance
    await db.query(`
      CREATE TABLE IF NOT EXISTS quiz_attempts (
        id SERIAL PRIMARY KEY,
        quiz_id INTEGER NOT NULL REFERENCES quizzes(id) ON DELETE CASCADE,
        nickname TEXT NOT NULL,
        score INTEGER NOT NULL,
        total INTEGER NOT NULL,
        time_taken INTEGER DEFAULT 0,
        weaknesses TEXT DEFAULT '',
        created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
      );
    `);
    
    // Safely add quiz_mode column for storing modes (Latihan, Ujian, Marathon, Survival)
    await db.query(`
      ALTER TABLE quiz_attempts ADD COLUMN IF NOT EXISTS quiz_mode TEXT DEFAULT 'latihan';
    `);

    // Create student_profiles table for storing registration details (Kelas, Sekolah, etc.)
    await db.query(`
      CREATE TABLE IF NOT EXISTS student_profiles (
        nickname TEXT PRIMARY KEY,
        fullname TEXT,
        email TEXT,
        kelas TEXT,
        sekolah TEXT,
        created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
      );
    `);

    // Create knowledge_genomes table for storing cached personal AI analytics
    await db.query(`
      CREATE TABLE IF NOT EXISTS knowledge_genomes (
        nickname TEXT PRIMARY KEY,
        genome_data TEXT NOT NULL,
        updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
      );
    `);
    console.log("Database initialized successfully: 'quizzes', 'quiz_attempts', 'student_profiles' and 'knowledge_genomes' tables are ready.");
  } catch (error) {
    console.error("Failed to initialize database:", error);
    // Do not crash the server on boot; we will handle database errors on subsequent API calls.
  }
}
