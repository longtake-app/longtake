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
        fetch: 'readonly',
        FormData: 'readonly',
        Blob: 'readonly',
        Response: 'readonly',
        process: 'readonly',
        URL: 'readonly',
        globalThis: 'readonly',
      },
    },
  },
  {
    files: ['website/server/**'],
    languageOptions: {
      globals: {
        TextEncoder: 'readonly',
        TextDecoder: 'readonly',
        atob: 'readonly',
        btoa: 'readonly',
        crypto: 'readonly',
      },
    },
  },
  {
    files: ['website/script/**'],
    languageOptions: {
      globals: {
        document: 'readonly',
        innerHeight: 'readonly',
        innerWidth: 'readonly',
        getComputedStyle: 'readonly',
        localStorage: 'readonly',
        navigator: 'readonly',
        AbortController: 'readonly',
        AbortSignal: 'readonly',
        crypto: 'readonly',
        fetch: 'readonly',
        Blob: 'readonly',
        matchMedia: 'readonly',
        performance: 'readonly',
        requestAnimationFrame: 'readonly',
        addEventListener: 'readonly',
        ResizeObserver: 'readonly',
        IntersectionObserver: 'readonly',
        location: 'readonly',
        setTimeout: 'readonly',
        URL: 'readonly',
        globalThis: 'readonly',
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
