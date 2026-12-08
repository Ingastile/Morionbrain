// Кладёт движок распознавания текста в public/, чтобы он попал в сборку.
//
// Сам движок (tesseract.js) и его wasm-ядро приходят из node_modules — их в
// репозитории нет, и это правильно: версия одна, ставится npm. А вот языковые
// модели (~3.5 МБ) лежат в `public/tessdata` и коммитятся: приложение офлайн,
// качать их из интернета при первом распознавании нельзя.
//
// Скрипт запускается сам перед `npm run dev` и `npm run build` (хуки predev и
// prebuild в package.json), поэтому вручную его вызывать не нужно.
import { cpSync, existsSync, mkdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const dest = join(root, 'public', 'tesseract');

/** Ядра — только LSTM-варианты: legacy-модель мы не используем, а весят они меньше. */
const CORES = ['tesseract-core-simd-lstm', 'tesseract-core-lstm'];
/** Языки, которые обязаны лежать рядом с приложением. */
const LANGS = ['rus', 'eng'];

function fail(message) {
  console.error(`\n[sync-ocr-assets] ${message}\n`);
  process.exit(1);
}

const workerSrc = join(root, 'node_modules', 'tesseract.js', 'dist', 'worker.min.js');
if (!existsSync(workerSrc)) {
  fail('Не найден tesseract.js. Выполните `npm install --include=dev`.');
}

const coreDir = join(root, 'node_modules', 'tesseract.js-core');
const coreFiles = [];
for (const core of CORES) {
  for (const ext of ['.wasm.js', '.wasm']) {
    const file = `${core}${ext}`;
    if (!existsSync(join(coreDir, file))) fail(`Не найден ${file} в tesseract.js-core.`);
    coreFiles.push(file);
  }
}

const langDir = join(root, 'public', 'tessdata');
for (const lang of LANGS) {
  const file = join(langDir, `${lang}.traineddata.gz`);
  if (!existsSync(file)) {
    fail(
      `Нет языковой модели ${lang}: ожидается public/tessdata/${lang}.traineddata.gz.\n` +
        'Файлы лежат в репозитории — проверьте, что клон полный.\n' +
        `Взять заново: https://github.com/tesseract-ocr/tessdata_fast/raw/main/${lang}.traineddata (и gzip -9).`,
    );
  }
}

mkdirSync(dest, { recursive: true });
cpSync(workerSrc, join(dest, 'worker.min.js'));
for (const file of coreFiles) cpSync(join(coreDir, file), join(dest, file));

// Тихая проверка, что модели не пустые: пустой gzip-файл = сборка без OCR.
for (const lang of LANGS) {
  const size = readFileSync(join(langDir, `${lang}.traineddata.gz`)).byteLength;
  if (size < 100_000) fail(`Модель ${lang} подозрительно мала (${size} байт).`);
}

const totalMb = (
  coreFiles.reduce((sum, f) => sum + readFileSync(join(dest, f)).byteLength, 0) /
  1024 /
  1024
).toFixed(1);
console.log(`[sync-ocr-assets] готово: worker.min.js + ${coreFiles.length} файлов ядра (${totalMb} МБ) → public/tesseract/`);
