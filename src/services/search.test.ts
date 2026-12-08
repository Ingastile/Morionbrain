import { describe, expect, it } from 'vitest';
import { buildSearchIndex, runSearch } from './search';
import type { Attachment, Board, CardNode, Post } from '../types';

const board: Board = { id: 'b1', name: 'Работа', color: '#fff', createdAt: 1 };

const card: CardNode = {
  id: 'c1',
  boardId: 'b1',
  type: 'image',
  x: 0,
  y: 0,
  width: 200,
  height: 150,
  z: 0,
  attachmentId: 'a1',
  title: 'Чек из магазина',
};

function attachment(patch: Partial<Attachment> = {}): Attachment {
  return {
    id: 'a1',
    parentId: 'c1',
    parentType: 'card',
    fileName: 'IMG_2024.jpg',
    mime: 'image/jpeg',
    size: 1024,
    createdAt: 1,
    ...patch,
  };
}

function index(attachments: Attachment[]) {
  return buildSearchIndex({
    notes: [],
    tasks: [],
    boards: [board],
    cards: [card],
    tags: [],
    attachments,
  });
}

describe('поиск по тексту с картинок', () => {
  it('находит картинку по слову из распознанного текста', () => {
    const results = runSearch(
      index([attachment({ ocrText: 'Молоко 2.5%\nХлеб бородинский' })]),
      'молоко',
    );
    expect(results).toHaveLength(1);
    expect(results[0].kind).toBe('image');
    expect(results[0].text).toContain('Хлеб');
  });

  it('ведёт на карточку доски, чтобы картинку можно было открыть', () => {
    const [item] = runSearch(index([attachment({ ocrText: 'квитанция' })]), 'квитанция');
    expect(item.cardId).toBe('c1');
    expect(item.boardId).toBe('b1');
  });

  it('подписывает результат подписью карточки, а не именем файла', () => {
    const [item] = runSearch(index([attachment({ ocrText: 'итого 1250' })]), 'итого');
    expect(item.title).toBe('Чек из магазина');
  });

  it('без подписи карточки берёт имя файла', () => {
    const results = buildSearchIndex({
      notes: [],
      tasks: [],
      boards: [board],
      cards: [{ ...card, title: undefined }],
      tags: [],
      attachments: [attachment({ ocrText: 'паспорт' })],
    });
    expect(runSearch(results, 'паспорт')[0].title).toBe('IMG_2024.jpg');
  });

  it('картинка из заметки ведёт в заметку, а не на доску', () => {
    const results = buildSearchIndex({
      notes: [],
      tasks: [],
      boards: [board],
      cards: [],
      tags: [],
      attachments: [attachment({ parentType: 'note', parentId: 'n1', ocrText: 'рецепт борща' })],
    });
    const [item] = runSearch(results, 'борща');
    expect(item.noteId).toBe('n1');
    expect(item.boardId).toBeUndefined();
  });

  it('пустой распознанный текст в индекс не попадает', () => {
    // Запрос «IMG» может поймать саму карточку (в её поле text лежит тип 'image'),
    // поэтому смотрим именно на записи о тексте с картинок.
    const results = runSearch(index([attachment({ ocrText: '   ' })]), 'IMG');
    expect(results.filter((r) => r.kind === 'image')).toHaveLength(0);
  });
});

describe('поиск по записям ленты', () => {
  const post: Post = {
    id: 'p1',
    text: 'Разобрал входящие, доска «Неделя» снова дышит. Правило простое.',
    images: [],
    visibility: 'me',
    createdAt: 1,
    updatedAt: 1,
  };

  function indexWithPosts(posts: Post[]) {
    return buildSearchIndex({
      notes: [],
      tasks: [],
      boards: [board],
      cards: [],
      tags: [],
      posts,
    });
  }

  it('находит запись по слову из текста', () => {
    const results = runSearch(indexWithPosts([post]), 'входящие');
    expect(results.some((r) => r.kind === 'post' && r.text.includes('Неделя'))).toBe(true);
  });

  it('заголовком берёт начало записи, а пустые записи пропускает', () => {
    const empty: Post = { ...post, id: 'p2', text: '   ' };
    const results = runSearch(indexWithPosts([post, empty]), 'дышит');
    const posts = results.filter((r) => r.kind === 'post');
    expect(posts).toHaveLength(1);
    expect(posts[0].title.startsWith('Разобрал входящие')).toBe(true);
  });

  it('длинный текст обрезается в заголовке, но целиком остаётся в text', () => {
    const long = { ...post, text: `${'слово '.repeat(40)}хвост` };
    const [item] = runSearch(indexWithPosts([long]), 'хвост').filter((r) => r.kind === 'post');
    expect(item.title.endsWith('…')).toBe(true);
    expect(item.text).toContain('хвост');
  });
});
