// Types for drizzle-kit's generated Expo migration bundle (./migrations/migrations.js).
declare module '*/migrations/migrations' {
  const bundle: {
    journal: {
      entries: { idx: number; when: number; tag: string; breakpoints: boolean }[];
    };
    migrations: Record<string, string>;
  };
  export default bundle;
}

declare module '*.sql' {
  const sql: string;
  export default sql;
}
