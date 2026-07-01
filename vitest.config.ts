import { defineConfig } from 'vitest/config';
import { fileURLToPath } from 'url';

const src = fileURLToPath(new URL('./src', import.meta.url));

export default defineConfig({
    resolve: {
        alias: [
            { find: '@', replacement: src }
        ]
    },
    test: {
        environment: 'node',
        include: ['src/**/*.test.ts'],
    }
});