import type { Timestamp } from 'firebase/firestore/lite';

export type PostStatus = 'draft' | 'published';
export type ReadingWidth = 'narrow' | 'standard' | 'wide';
export type ProseFont = 'serif' | 'sans';
export type FontScale = 'small' | 'medium' | 'large';
export type AccentTone = 'verdigris' | 'brass' | 'slate';

export interface PostRecord {
  id: string;
  title: string;
  slug: string;
  excerpt: string;
  contentHtml: string;
  status: PostStatus;
  topic: string;
  entryNumber: number;
  wordCount: number;
  readingMinutes: number;
  pinned: boolean;
  authorId: string;
  authorName: string;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
  publishedAt: Timestamp | null;
}

export interface PostInput {
  title: string;
  slug: string;
  excerpt: string;
  contentHtml: string;
  status: PostStatus;
  topic: string;
  entryNumber: number;
  pinned: boolean;
  authorName: string;
}

export interface SiteSettings {
  blogTitle: string;
  tagline: string;
  aboutText: string;
  authorDisplayName: string;
  readingWidth: ReadingWidth;
  proseFont: ProseFont;
  fontScale: FontScale;
  showGridLines: boolean;
  showWritingPrompts: boolean;
  accentTone: AccentTone;
  updatedBy: string;
  updatedAt: Timestamp | null;
}

export type AppRoute =
  | { view: 'journal' }
  | { view: 'archive' }
  | { view: 'about' }
  | { view: 'admin' }
  | { view: 'settings' }
  | { view: 'editor'; postId?: string }
  | { view: 'post'; slug: string }
  | { view: 'missing' };

/**
 * Schema bounds mirrored verbatim from firebase-blueprint.json
 * so frontend validation stays strictly synchronized with firestore.rules.
 */
export const SCHEMA_LIMITS = {
  titleMin: 1,
  titleMax: 140,
  slugMin: 1,
  slugMax: 120,
  excerptMax: 320,
  contentHtmlMax: 60000,
  topicMax: 40,
  authorNameMin: 1,
  authorNameMax: 80,
  blogTitleMin: 1,
  blogTitleMax: 60,
  taglineMax: 180,
  aboutTextMax: 4000,
  slugPattern: /^[a-z0-9-]+$/,
  idPattern: /^[a-zA-Z0-9_-]+$/,
} as const;

export const DEFAULT_SITE_SETTINGS: Omit<SiteSettings, 'updatedBy' | 'updatedAt'> = {
  blogTitle: 'Folio',
  tagline: 'A quiet ledger for thoughts worth writing down before they drift away.',
  aboutText:
    'I keep this space mostly for myself—a calm desk where half-formed ideas, reflections, and notes from the worlds I read and play can sit neatly on the page.\n\nIf you happen to wander in, take your time. Nothing here is rushing to sell anything or chase attention. It is just ink on quiet paper, ordered so I can look back and see how my thinking changed.',
  authorDisplayName: 'Keeper',
  readingWidth: 'standard',
  proseFont: 'serif',
  fontScale: 'medium',
  showGridLines: false,
  showWritingPrompts: true,
  accentTone: 'verdigris',
};

export type LampMode = 'paper' | 'golden' | 'dusk';

export interface PromptCard {
  category: 'Memory' | 'Wonder' | 'Worlds' | 'Check-in';
  text: string;
}

export const PROMPT_DECK: PromptCard[] = [
  {
    category: 'Memory',
    text: 'What small moment from today deserves to be remembered a year from now?',
  },
  {
    category: 'Check-in',
    text: 'Write down an idea you have been carrying in the back of your mind without trying to polish it.',
  },
  {
    category: 'Worlds',
    text: 'What scene, world, or game mechanic lingered with you recently—and why did it resonate?',
  },
  {
    category: 'Check-in',
    text: 'If you stopped writing for an invisible crowd right now, what sentence would you write next?',
  },
  {
    category: 'Wonder',
    text: 'Describe a problem you are sitting with as calmly and plainly as possible.',
  },
  {
    category: 'Wonder',
    text: 'What changed your mind about something lately, even slightly?',
  },
  {
    category: 'Memory',
    text: 'Record three quiet observations from your desk, window, or evening walk.',
  },
  {
    category: 'Worlds',
    text: 'If this chapter of your life were a quiet tavern, alley, or save room, what would it look and sound like?',
  },
  {
    category: 'Check-in',
    text: 'What kind of craft or routine makes you feel most grounded when everything feels noisy?',
  },
  {
    category: 'Memory',
    text: 'Write a tiny three-sentence note to yourself to stumble on six months from now.',
  },
];

export const WRITING_PROMPTS: string[] = PROMPT_DECK.map((p) => p.text);
