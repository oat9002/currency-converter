import js from '@eslint/js';
import globals from 'globals';

export default [
  { ignores: ['changes/**', 'node_modules/**'] },
  js.configs.recommended,
  { files: ['**/*.js'], languageOptions: { sourceType: 'script', globals: {
    ...globals.browser,
    CurrencyConverterConfig: 'readonly',
    CurrencyConverterMessages: 'readonly',
    CurrencyConverterI18n: 'readonly',
  } } },
  { files: ['sw.js'], languageOptions: { globals: { ...globals.serviceworker } } },
  { files: ['ocr-worker.js'], languageOptions: { globals: { ...globals.worker, Tesseract: 'readonly' } } },
  { files: ['tests/**/*.cjs'], languageOptions: { sourceType: 'commonjs', globals: { ...globals.node } } },
];
