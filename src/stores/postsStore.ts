// Личная лента профиля: записи без ограничения длины, всё локально в IndexedDB.
import { create } from 'zustand';
import { immer } from 'zustand/middleware/immer';
import type { Post } from '../types';
import { db } from '../db';
import { uid } from '../utils';

interface PostsState {
  posts: Post[];
  load(): Promise<void>;
  add(text: string): Promise<Post | null>;
  update(id: string, text: string): Promise<void>;
  remove(id: string): Promise<void>;
}

const sortDesc = (list: Post[]) => [...list].sort((a, b) => b.createdAt - a.createdAt);

export const usePostsStore = create<PostsState>()(
  immer((set) => ({
    posts: [],

    async load() {
      const all = await db.posts.toArray();
      set((st) => {
        st.posts = sortDesc(all);
      });
    },

    async add(text) {
      const body = text.trim();
      if (!body) return null;
      const post: Post = {
        id: uid(),
        text: body,
        createdAt: Date.now(),
        updatedAt: Date.now(),
      };
      await db.posts.add(post);
      set((st) => {
        st.posts = sortDesc([post, ...st.posts]);
      });
      return post;
    },

    async update(id, text) {
      const body = text.trim();
      if (!body) return;
      const updatedAt = Date.now();
      await db.posts.update(id, { text: body, updatedAt });
      set((st) => {
        const p = st.posts.find((x) => x.id === id);
        if (p) {
          p.text = body;
          p.updatedAt = updatedAt;
        }
      });
    },

    async remove(id) {
      await db.posts.delete(id);
      set((st) => {
        st.posts = st.posts.filter((p) => p.id !== id);
      });
    },
  })),
);
