import type { Config } from 'drizzle-kit';

export default {
  schema: './src/services/db/schema',
  out: './src/services/db/migrations',
  dialect: 'sqlite',
  driver: 'expo',
} satisfies Config;
