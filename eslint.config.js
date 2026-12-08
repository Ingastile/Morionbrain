import js from '@eslint/js';
import tseslint from 'typescript-eslint';
import reactHooks from 'eslint-plugin-react-hooks';

export default tseslint.config(
  // public — готовые статические файлы, в том числе минифицированные wasm-обёртки
  // движка распознавания: линтеру там нечего делать.
  { ignores: ['dist', 'src-tauri', 'node_modules', 'public'] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  // Вспомогательные скрипты сборки крутятся в Node, а не в браузере
  {
    files: ['scripts/**/*.mjs'],
    languageOptions: {
      globals: { console: 'readonly', process: 'readonly' },
    },
  },
  {
    files: ['src/**/*.{ts,tsx}'],
    plugins: { 'react-hooks': reactHooks },
    rules: {
      ...reactHooks.configs.recommended.rules,
      '@typescript-eslint/no-explicit-any': 'off',
      '@typescript-eslint/no-unused-vars': ['warn', { argsIgnorePattern: '^_' }],
    },
  },
);
