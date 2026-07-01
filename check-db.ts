import { getDbPool } from "./server/db.ts";
import * as dotenv from "dotenv";
dotenv.config();
async function run() {
  const pool = getDbPool();
  const res = await pool.query("SELECT id, title, questions FROM quizzes");
  console.log(JSON.stringify(res.rows, null, 2));
  process.exit(0);
}
run();
