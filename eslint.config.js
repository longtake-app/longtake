import javascript from '@eslint/js'
import reactHooks from 'eslint-plugin-react-hooks'
import typescript from 'typescript-eslint'

export default typescript.config(
  javascript.configs.recommended,
  typescript.configs.recommended,
  reactHooks.configs.flat.recommended,
  {
    files: [
      'development/**/*.mjs',
      'extension-host/**',
      'extensions/**',
      'website/build/**',
      'website/server/**',
    ],
    languageOptions: {
      globals: {
        console: 'readonly',
        process: 'readonly',
        URL: 'readonly',
        globalThis: 'readonly',
      },
    },
  },
  {
    files: ['website/script/**'],
    languageOptions: {
      globals: {
        document: 'readonly',
        innerHeight: 'readonly',
        scrollY: 'readonly',
        addEventListener: 'readonly',
        ResizeObserver: 'readonly',
      },
    },
  },
  {
    rules: {
      '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_' }],
      'max-lines': ['error', 300],
      'max-len': ['error', { code: 100 }],
      // x and y are places; w and h are what mpv calls width and height.
      'id-length': ['error', { min: 2, exceptions: ['x', 'y', 'w', 'h'] }],
    },
  },
)
