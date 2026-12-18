import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    env: {
      USER_DB_FILE: 'testuserdatabase.csv',
    },
  },
});
