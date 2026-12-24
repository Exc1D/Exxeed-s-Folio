import type { PostRecord } from '../types/blog';
import { readStoredJson, writeStored } from './storage';

export function postDate(post: PostRecord): Date | null {
  return post.publishedAt?.toDate() ?? post.createdAt?.toDate() ?? null;
}

/** Newest first, ignoring pins: the order pages were actually written in. */
export function chronological(posts: PostRecord[]): PostRecord[] {
  return [...posts].sort(
    (a, b) =>
      (postDate(b)?.getTime() ?? 0) - (postDate(a)?.getTime() ?? 0) ||
      b.entryNumber - a.entryNumber,
  );
}

/** Two entries sharing a slug would leave one of them unreachable. */
export function uniqueSlug(slug: string, posts: PostRecord[], ownId?: string): string {
  const taken = new Set(posts.filter((p) => p.id !== ownId).map((p) => p.slug));
  if (!taken.has(slug)) return slug;
  let n = 2;
  while (taken.has(`${slug}-${n}`)) n += 1;
  return `${slug}-${n}`;
}

const STAMP_STORAGE_KEY = 'folio_sun_stamps_v1';

export function loadStampedIds(): string[] {
  const parsed = readStoredJson<unknown>(STAMP_STORAGE_KEY);
  return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : [];
}

export function saveStampedIds(ids: string[]): void {
  writeStored(STAMP_STORAGE_KEY, JSON.stringify(ids));
}
