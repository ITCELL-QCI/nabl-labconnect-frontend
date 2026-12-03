import { defineConfig, globalIgnores } from 'eslint/config';
import nextVitals from 'eslint-config-next/core-web-vitals';
import nextTs from 'eslint-config-next/typescript';

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    rules: {
      // The API contract is imported only through the `@/contract` alias, never by file.
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['@/contract/*', '**/contract/*', '../contract', './contract'],
              message: 'Import the API contract from "@/contract".',
            },
          ],
        },
      ],
    },
  },
  globalIgnores([
    '.next/**',
    '.next-e2e/**',
    'out/**',
    'build/**',
    'next-env.d.ts',
    // Generated copy of the API contract (pnpm contract:sync).
    'src/contract/**',
    '.tmp/**',
  ]),
]);

export default eslintConfig;
