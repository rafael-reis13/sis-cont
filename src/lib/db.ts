import { neon } from '@neondatabase/serverless';

if (!process.env.DATABASE_URL) {
  throw new Error('Variável DATABASE_URL não encontrada no ambiente.');
}

export const sql = neon(process.env.DATABASE_URL);
