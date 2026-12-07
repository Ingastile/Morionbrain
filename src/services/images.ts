// Выбор картинок и подготовка их к хранению: data URL, уменьшенный по размеру.
// Так картинки из ленты и аватарки живут внутри базы и переживают экспорт/импорт.

/** Открыть системный выбор файлов. `capture` — подсказка снять с камеры (на телефоне). */
export function pickImageFiles(multiple = true, capture = false): Promise<File[]> {
  return new Promise((resolve) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/*';
    input.multiple = multiple;
    if (capture) input.setAttribute('capture', 'user');
    input.style.display = 'none';
    document.body.appendChild(input);

    let done = false;
    const finish = (files: File[]) => {
      if (done) return;
      done = true;
      input.remove();
      resolve(files);
    };

    input.onchange = () => finish(Array.from(input.files ?? []));
    // Если диалог закрыли без выбора — не подвешиваем ожидание
    window.addEventListener(
      'focus',
      () => setTimeout(() => finish(Array.from(input.files ?? [])), 600),
      { once: true },
    );

    input.click();
  });
}

function readAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const fr = new FileReader();
    fr.onload = () => resolve(String(fr.result));
    fr.onerror = () => reject(fr.error);
    fr.readAsDataURL(file);
  });
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}

/** Уменьшить картинку до maxSide и вернуть data URL (jpeg, если это фото). */
export async function fileToDataUrl(file: File, maxSide = 1280, quality = 0.82): Promise<string> {
  const raw = await readAsDataUrl(file);
  try {
    const img = await loadImage(raw);
    const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
    if (scale >= 1 && file.size < 500_000) return raw;

    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(img.width * scale));
    canvas.height = Math.max(1, Math.round(img.height * scale));
    const ctx = canvas.getContext('2d');
    if (!ctx) return raw;
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    // PNG с прозрачностью оставляем как есть, остальное жмём в jpeg
    const isPng = file.type === 'image/png';
    return canvas.toDataURL(isPng ? 'image/png' : 'image/jpeg', quality);
  } catch {
    return raw;
  }
}

/** Выбрать и подготовить несколько картинок разом. */
export async function pickImagesAsDataUrls(
  maxSide = 1280,
  multiple = true,
  capture = false,
): Promise<string[]> {
  const files = await pickImageFiles(multiple, capture);
  const result: string[] = [];
  for (const f of files) {
    if (!f.type.startsWith('image/')) continue;
    result.push(await fileToDataUrl(f, maxSide));
  }
  return result;
}
