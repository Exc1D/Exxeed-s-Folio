import DOMPurify from 'dompurify';
import { SCHEMA_LIMITS, type PostInput } from '../types/blog';

const ALLOWED_TAGS = [
  'p',
  'br',
  'strong',
  'b',
  'em',
  'i',
  'u',
  's',
  'strike',
  'h2',
  'h3',
  'ul',
  'ol',
  'li',
  'blockquote',
  'pre',
  'code',
  'a',
  'hr',
  'div',
];

const ALLOWED_ATTR = ['href', 'target', 'rel'];

const BLOCK_SELECTOR = 'p,h2,h3,ul,ol,li,blockquote,pre,hr,div';
const INLINE_TAGS = new Set(['A', 'B', 'BR', 'CODE', 'EM', 'I', 'S', 'STRIKE', 'STRONG', 'U']);

/**
 * contentEditable and pasted text leave loose text and <div> lines behind.
 * Fold them into real paragraphs so spacing and the drop cap always apply.
 */
function normalizeBlocks(root: HTMLElement): void {
  Array.from(root.querySelectorAll('div'))
    .reverse()
    .forEach((div) => {
      if (div.querySelector(BLOCK_SELECTOR)) {
        div.replaceWith(...Array.from(div.childNodes));
      } else {
        const p = document.createElement('p');
        p.append(...Array.from(div.childNodes));
        div.replaceWith(p);
      }
    });

  // Splitting a list out of a paragraph leaves empty shells behind.
  root.querySelectorAll('p').forEach((p) => {
    if (!p.hasChildNodes()) p.remove();
  });

  let run: HTMLParagraphElement | null = null;
  Array.from(root.childNodes).forEach((node) => {
    const inline =
      node.nodeType === Node.TEXT_NODE || INLINE_TAGS.has((node as Element).tagName);
    if (!inline) {
      run = null;
      return;
    }
    if (!run) {
      if (!node.textContent?.trim() && node.nodeName !== 'BR') return;
      run = document.createElement('p');
      root.insertBefore(run, node);
    }
    run.appendChild(node);
  });
}

export function sanitizePostHtml(rawHtml: string): string {
  const clean = DOMPurify.sanitize(rawHtml, {
    ALLOWED_TAGS,
    ALLOWED_ATTR,
    ALLOW_DATA_ATTR: false,
  });

  // A template is inert, so nothing loads or runs while we tidy the markup.
  const template = document.createElement('template');
  template.innerHTML = `<div>${clean}</div>`;
  const wrapper = template.content.firstElementChild as HTMLElement;

  // Ensure external links stay safe with rel="noopener noreferrer"
  wrapper.querySelectorAll('a').forEach((anchor) => {
    const href = anchor.getAttribute('href') || '';
    if (!/^(https?:\/\/|mailto:|\/)/i.test(href.trim())) {
      anchor.removeAttribute('href');
    } else if (/^https?:\/\//i.test(href.trim())) {
      anchor.setAttribute('target', '_blank');
      anchor.setAttribute('rel', 'noopener noreferrer');
    }
  });

  normalizeBlocks(wrapper);
  return wrapper.innerHTML;
}

export function stripHtmlToText(html: string): string {
  // Keep a space where blocks meet, or "end.</p><p>Next" counts as one word.
  const spaced = html.replace(/<(\/(p|h2|h3|li|blockquote|pre|div)|br|hr)\b[^>]*>/gi, '$& ');
  const fragment = DOMPurify.sanitize(spaced, {
    ALLOWED_TAGS: [],
    ALLOWED_ATTR: [],
    RETURN_DOM_FRAGMENT: true,
  });
  return (fragment?.textContent || '').replace(/\s+/g, ' ').trim();
}

export function generateSlug(title: string): string {
  const base = title
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, SCHEMA_LIMITS.slugMax - 8);
  return base || `entry-${Date.now().toString(36)}`;
}

export function computeWordCountAndReadingTime(html: string): {
  wordCount: number;
  readingMinutes: number;
} {
  const text = stripHtmlToText(html);
  const words = text ? text.split(/\s+/).filter(Boolean).length : 0;
  const readingMinutes = Math.max(1, Math.ceil(words / 220));
  return { wordCount: words, readingMinutes };
}

export function buildExcerpt(html: string, customExcerpt?: string): string {
  const trimmed = (customExcerpt || '').trim();
  if (trimmed) {
    return trimmed.slice(0, SCHEMA_LIMITS.excerptMax);
  }
  const plain = stripHtmlToText(html);
  if (plain.length <= 210) return plain;
  return `${plain.slice(0, 207).trimEnd()}...`;
}

export function formatEntryNumber(num: number): string {
  return String(Math.max(1, Math.floor(num))).padStart(3, '0');
}

export function formatLedgerDate(date: Date | null): string {
  if (!date) return 'Draft';
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}.${m}.${d}`;
}

export function formatReadableDate(date: Date | null): string {
  if (!date) return 'Unpublished';
  return date.toLocaleDateString('en-US', {
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  });
}

export function isValidSafeUrl(url: string): boolean {
  return /^(https?:\/\/[^\s/]+\.|https?:\/\/localhost|mailto:[^\s@]+@)\S*$/i.test(url.trim());
}

/**
 * Optional starter entries loaded ONLY via explicit admin click inside the app.
 */
export function buildStarterEntries(authorName: string): PostInput[] {
  return [
    {
      title: 'Writing without an audience',
      slug: 'writing-without-an-audience',
      topic: 'Reflections',
      entryNumber: 1,
      pinned: true,
      status: 'published',
      authorName,
      excerpt:
        'A quiet reminder that a personal log does not have to perform for a feed. It only needs to be honest enough to recognize yourself in later.',
      contentHtml:
        '<p>Most of the advice about writing online assumes you are trying to hold a room full of strangers. Write a hook, trim the pauses, repeat the point twice. That works for essays meant to travel quickly, yet it quietly ruins the kind of writing that helps you actually think.</p>' +
        '<h2>A desk, not a stage</h2>' +
        '<p>I built this folio so my thoughts have somewhere calm to land—no markdown build steps, no local folder juggling, just open the page and write. If someone else wanders across an entry and appreciates how quiet it looks, that is a welcome bonus. Still, the real reader is me six months from now.</p>' +
        '<blockquote>The best journal entries are rarely polished; they are simply faithful records of what mattered on an ordinary evening.</blockquote>' +
        '<ul><li>Keep entries short when energy is low.</li><li>Save rough fragments as drafts without rushing to finish them.</li><li>Date everything plainly so memory has an anchor.</li></ul>',
    },
    {
      title: 'Two kinds of quiet worlds',
      slug: 'two-kinds-of-quiet-worlds',
      topic: 'Worlds',
      entryNumber: 2,
      pinned: false,
      status: 'published',
      authorName,
      excerpt:
        'Why ruined stone abbeys and rain-slicked maintenance corridors somehow scratch the same quiet itch for solitude and structure.',
      contentHtml:
        '<p>On paper, medieval fantasy and cyberpunk sit at opposite ends of the shelf. One leans on candlelight, parchment, and weathered stone; the other hums with steel grids, cold glass, and amber terminal text.</p>' +
        '<h3>What both share</h3>' +
        '<p>The versions I keep returning to are never loud. They treat space with discipline: a single bonfire in an empty courtyard, or a tidy log screen glowing in a quiet room after midnight. Each one turns constraint into atmosphere.</p>' +
        '<pre><code>vellum paper  +  hairline grid  =  calm focus\nstone abbey   +  clean index    =  room to think</code></pre>' +
        '<p>That balance is what I wanted here: warm enough to feel human, structured enough to stay out of the way.</p>',
    },
    {
      title: 'Notes for the next rainy weekend',
      slug: 'notes-for-the-next-rainy-weekend',
      topic: 'Notes',
      entryNumber: 3,
      pinned: false,
      status: 'draft',
      authorName,
      excerpt:
        'A draft checklist of small experiments, books to revisit, and quiet rituals worth keeping on the shelf.',
      contentHtml:
        '<p>Keeping this one in drafts until I flesh it out properly.</p>' +
        '<ol><li>Finish annotating that chapter on architectural minimalism.</li><li>Organize old game screenshots into a single quiet folder.</li><li>Write a longer note about why slow tools age better than noisy ones.</li></ol>',
    },
  ];
}
