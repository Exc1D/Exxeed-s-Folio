import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
} from 'firebase/firestore/lite';
import {
  DEFAULT_SITE_SETTINGS,
  SCHEMA_LIMITS,
  type PostInput,
  type PostRecord,
  type PostStatus,
  type SiteSettings,
} from '../types/blog';
import { db, handleFirestoreError, OperationType } from './firebase';
import {
  buildExcerpt,
  buildStarterEntries,
  computeWordCountAndReadingTime,
  generateSlug,
  sanitizePostHtml,
} from './sanitize';

const POSTS_COLLECTION = 'posts';
const SETTINGS_COLLECTION = 'settings';
const SITE_SETTINGS_DOC_ID = 'site';

function parseTimestamp(value: unknown): Timestamp | null {
  if (value instanceof Timestamp) return value;
  return null;
}

function mapPostDoc(id: string, data: Record<string, unknown>): PostRecord {
  return {
    id,
    title: typeof data.title === 'string' ? data.title : 'Untitled entry',
    slug: typeof data.slug === 'string' ? data.slug : id,
    excerpt: typeof data.excerpt === 'string' ? data.excerpt : '',
    contentHtml: typeof data.contentHtml === 'string' ? data.contentHtml : '',
    status: data.status === 'published' ? 'published' : 'draft',
    topic: typeof data.topic === 'string' ? data.topic : '',
    entryNumber: typeof data.entryNumber === 'number' ? data.entryNumber : 1,
    wordCount: typeof data.wordCount === 'number' ? data.wordCount : 0,
    readingMinutes: typeof data.readingMinutes === 'number' ? data.readingMinutes : 1,
    pinned: Boolean(data.pinned),
    authorId: typeof data.authorId === 'string' ? data.authorId : '',
    authorName: typeof data.authorName === 'string' ? data.authorName : 'Keeper',
    createdAt: parseTimestamp(data.createdAt),
    updatedAt: parseTimestamp(data.updatedAt),
    publishedAt: parseTimestamp(data.publishedAt),
  };
}

function sortPostsDescending(posts: PostRecord[]): PostRecord[] {
  return [...posts].sort((a, b) => {
    if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
    const timeA = a.publishedAt?.toMillis() ?? a.createdAt?.toMillis() ?? 0;
    const timeB = b.publishedAt?.toMillis() ?? b.createdAt?.toMillis() ?? 0;
    if (timeB !== timeA) return timeB - timeA;
    return b.entryNumber - a.entryNumber;
  });
}

function createSafePostId(): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `entry-${Date.now().toString(36)}-${rand}`;
}

export async function fetchPosts(isAdmin: boolean): Promise<PostRecord[]> {
  try {
    const colRef = collection(db, POSTS_COLLECTION);
    // Non-admins MUST filter by status == 'published' to satisfy Firestore security rules
    const q = isAdmin
      ? query(colRef, limit(1000))
      : query(colRef, where('status', '==', 'published'), limit(1000));
    const snap = await getDocs(q);
    const items = snap.docs.map((d) => mapPostDoc(d.id, d.data() as Record<string, unknown>));
    return sortPostsDescending(items);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, POSTS_COLLECTION);
  }
}

export async function fetchSiteSettings(): Promise<SiteSettings> {
  const path = `${SETTINGS_COLLECTION}/${SITE_SETTINGS_DOC_ID}`;
  try {
    const snap = await getDoc(doc(db, SETTINGS_COLLECTION, SITE_SETTINGS_DOC_ID));
    if (!snap.exists()) {
      return {
        ...DEFAULT_SITE_SETTINGS,
        updatedBy: '',
        updatedAt: null,
      };
    }
    const data = snap.data() as Record<string, unknown>;
    return {
      blogTitle:
        typeof data.blogTitle === 'string' && data.blogTitle.trim()
          ? data.blogTitle
          : DEFAULT_SITE_SETTINGS.blogTitle,
      tagline:
        typeof data.tagline === 'string' ? data.tagline : DEFAULT_SITE_SETTINGS.tagline,
      aboutText:
        typeof data.aboutText === 'string' ? data.aboutText : DEFAULT_SITE_SETTINGS.aboutText,
      authorDisplayName:
        typeof data.authorDisplayName === 'string' && data.authorDisplayName.trim()
          ? data.authorDisplayName
          : DEFAULT_SITE_SETTINGS.authorDisplayName,
      readingWidth:
        data.readingWidth === 'narrow' || data.readingWidth === 'wide'
          ? data.readingWidth
          : 'standard',
      proseFont: data.proseFont === 'sans' ? 'sans' : 'serif',
      fontScale:
        data.fontScale === 'small' || data.fontScale === 'large' ? data.fontScale : 'medium',
      showGridLines:
        typeof data.showGridLines === 'boolean'
          ? data.showGridLines
          : DEFAULT_SITE_SETTINGS.showGridLines,
      showWritingPrompts:
        typeof data.showWritingPrompts === 'boolean'
          ? data.showWritingPrompts
          : DEFAULT_SITE_SETTINGS.showWritingPrompts,
      accentTone:
        data.accentTone === 'brass' || data.accentTone === 'slate'
          ? data.accentTone
          : 'verdigris',
      updatedBy: typeof data.updatedBy === 'string' ? data.updatedBy : '',
      updatedAt: parseTimestamp(data.updatedAt),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function saveSiteSettings(
  userId: string,
  values: Omit<SiteSettings, 'updatedBy' | 'updatedAt'>,
): Promise<void> {
  const path = `${SETTINGS_COLLECTION}/${SITE_SETTINGS_DOC_ID}`;
  const docRef = doc(db, SETTINGS_COLLECTION, SITE_SETTINGS_DOC_ID);

  const payload = {
    blogTitle: values.blogTitle.trim().slice(0, SCHEMA_LIMITS.blogTitleMax) || 'Folio',
    tagline: values.tagline.trim().slice(0, SCHEMA_LIMITS.taglineMax),
    aboutText: values.aboutText.trim().slice(0, SCHEMA_LIMITS.aboutTextMax),
    authorDisplayName:
      values.authorDisplayName.trim().slice(0, SCHEMA_LIMITS.authorNameMax) || 'Keeper',
    readingWidth: values.readingWidth,
    proseFont: values.proseFont,
    fontScale: values.fontScale,
    showGridLines: Boolean(values.showGridLines),
    showWritingPrompts: Boolean(values.showWritingPrompts),
    accentTone: values.accentTone,
    updatedBy: userId,
    updatedAt: serverTimestamp(),
  };

  try {
    const existing = await getDoc(docRef);
    if (existing.exists()) {
      await updateDoc(docRef, payload);
    } else {
      await setDoc(docRef, payload);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function createPost(userId: string, input: PostInput): Promise<string> {
  const postId = createSafePostId();
  const path = `${POSTS_COLLECTION}/${postId}`;
  const cleanHtml = sanitizePostHtml(input.contentHtml);
  const { wordCount, readingMinutes } = computeWordCountAndReadingTime(cleanHtml);
  const title = input.title.trim().slice(0, SCHEMA_LIMITS.titleMax);
  const rawSlug = input.slug.trim() ? generateSlug(input.slug) : generateSlug(title);
  const slug = rawSlug.slice(0, SCHEMA_LIMITS.slugMax);
  const excerpt = buildExcerpt(cleanHtml, input.excerpt);
  const topic = input.topic.trim().slice(0, SCHEMA_LIMITS.topicMax);
  const authorName =
    input.authorName.trim().slice(0, SCHEMA_LIMITS.authorNameMax) || 'Keeper';

  const payload = {
    title,
    slug,
    excerpt,
    contentHtml: cleanHtml,
    status: input.status,
    topic,
    entryNumber: Math.max(1, Math.min(999999, Math.floor(input.entryNumber || 1))),
    wordCount: Math.min(50000, wordCount),
    readingMinutes: Math.max(1, Math.min(300, readingMinutes)),
    pinned: Boolean(input.pinned),
    authorId: userId,
    authorName,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
    publishedAt: input.status === 'published' ? serverTimestamp() : null,
  };

  try {
    await setDoc(doc(db, POSTS_COLLECTION, postId), payload);
    return postId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updatePost(
  existing: PostRecord,
  input: PostInput,
): Promise<void> {
  const path = `${POSTS_COLLECTION}/${existing.id}`;
  const cleanHtml = sanitizePostHtml(input.contentHtml);
  const { wordCount, readingMinutes } = computeWordCountAndReadingTime(cleanHtml);
  const title = input.title.trim().slice(0, SCHEMA_LIMITS.titleMax);
  const rawSlug = input.slug.trim() ? generateSlug(input.slug) : generateSlug(title);
  const slug = rawSlug.slice(0, SCHEMA_LIMITS.slugMax);
  const excerpt = buildExcerpt(cleanHtml, input.excerpt);
  const topic = input.topic.trim().slice(0, SCHEMA_LIMITS.topicMax);
  const authorName =
    input.authorName.trim().slice(0, SCHEMA_LIMITS.authorNameMax) || existing.authorName;

  const nextPublishedAt =
    input.status === 'published'
      ? existing.publishedAt ?? serverTimestamp()
      : null;

  const payload = {
    title,
    slug,
    excerpt,
    contentHtml: cleanHtml,
    status: input.status,
    topic,
    entryNumber: Math.max(1, Math.min(999999, Math.floor(input.entryNumber || existing.entryNumber))),
    wordCount: Math.min(50000, wordCount),
    readingMinutes: Math.max(1, Math.min(300, readingMinutes)),
    pinned: Boolean(input.pinned),
    authorName,
    updatedAt: serverTimestamp(),
    publishedAt: nextPublishedAt,
  };

  try {
    await updateDoc(doc(db, POSTS_COLLECTION, existing.id), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function togglePostStatus(
  post: PostRecord,
  nextStatus: PostStatus,
): Promise<void> {
  const path = `${POSTS_COLLECTION}/${post.id}`;
  try {
    await updateDoc(doc(db, POSTS_COLLECTION, post.id), {
      status: nextStatus,
      updatedAt: serverTimestamp(),
      publishedAt:
        nextStatus === 'published' ? post.publishedAt ?? serverTimestamp() : null,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function togglePostPinned(post: PostRecord): Promise<void> {
  const path = `${POSTS_COLLECTION}/${post.id}`;
  try {
    await updateDoc(doc(db, POSTS_COLLECTION, post.id), {
      pinned: !post.pinned,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deletePost(postId: string): Promise<void> {
  const path = `${POSTS_COLLECTION}/${postId}`;
  try {
    await deleteDoc(doc(db, POSTS_COLLECTION, postId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function seedStarterPostsExplicit(
  userId: string,
  authorName: string,
  startingNumber: number,
): Promise<void> {
  const samples = buildStarterEntries(authorName);
  for (let i = 0; i < samples.length; i += 1) {
    const sample = samples[i];
    await createPost(userId, {
      ...sample,
      entryNumber: startingNumber + i,
    });
  }
}

export function getNextEntryNumber(posts: PostRecord[]): number {
  if (posts.length === 0) return 1;
  return Math.max(...posts.map((p) => p.entryNumber)) + 1;
}
