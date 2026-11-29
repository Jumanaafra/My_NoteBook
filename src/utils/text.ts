/** Plain-text helpers for page titles and search. */

const BLOCKS = new Set(['DIV', 'P', 'LI', 'H1', 'H2', 'H3', 'BR', 'UL', 'OL']);

const cache = new Map<string, string>();

/** Converts page HTML to plain text, with a newline between blocks. Cached per HTML string. */
export function htmlToText(html: string): string {
  if (!html) return '';
  const hit = cache.get(html);
  if (hit !== undefined) return hit;
  const doc = new DOMParser().parseFromString(`<body>${html}</body>`, 'text/html');
  let out = '';
  const walk = (n: Node) => {
    if (n.nodeType === Node.TEXT_NODE) out += n.textContent ?? '';
    else if (n.nodeType === Node.ELEMENT_NODE) {
      const el = n as Element;
      if (el.tagName === 'IMG') return;
      const block = BLOCKS.has(el.tagName);
      if (block && out && !out.endsWith('\n')) out += '\n';
      el.childNodes.forEach(walk);
      if (block && !out.endsWith('\n')) out += '\n';
    }
  };
  doc.body.childNodes.forEach(walk);
  const text = out.replace(/ /g, ' ').replace(/\n{2,}/g, '\n').trim();
  if (cache.size > 500) cache.clear();
  cache.set(html, text);
  return text;
}

/** A page's title: its first line of text. */
export function pageTitle(html: string, max = 48): string {
  const first = htmlToText(html).split('\n').find((l) => l.trim()) ?? '';
  const t = first.trim();
  return t.length > max ? `${t.slice(0, max - 1)}…` : t;
}

export const hasImages = (html: string) => html.includes('<img');

/** Lower-cases and strips accents so "resume" finds "résumé". */
const fold = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

export interface SearchHit {
  index: number;
  count: number;
  title: string;
  /** Snippet split around the first match: [before, match, after]. */
  snippet: [string, string, string];
}

export function searchPages(pages: { html: string }[], query: string): SearchHit[] {
  const q = fold(query.trim());
  if (!q) return [];
  const hits: SearchHit[] = [];
  pages.forEach((page, index) => {
    const text = htmlToText(page.html).replace(/\n/g, ' · ');
    const folded = fold(text);
    let count = 0;
    let first = -1;
    for (let at = folded.indexOf(q); at !== -1; at = folded.indexOf(q, at + q.length)) {
      if (first === -1) first = at;
      count++;
    }
    if (!count) return;
    const start = Math.max(0, first - 30);
    const end = Math.min(text.length, first + q.length + 50);
    hits.push({
      index,
      count,
      title: pageTitle(page.html) || 'Untitled page',
      snippet: [(start > 0 ? '…' : '') + text.slice(start, first), text.slice(first, first + q.length), text.slice(first + q.length, end) + (end < text.length ? '…' : '')],
    });
  });
  return hits;
}

/** Finds every match of `query` inside an element's text nodes, as DOM ranges. */
export function findRanges(root: Node, query: string): Range[] {
  const q = fold(query.trim());
  if (!q) return [];
  const ranges: Range[] = [];
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    const text = fold(n.textContent ?? '');
    for (let at = text.indexOf(q); at !== -1; at = text.indexOf(q, at + q.length)) {
      const r = document.createRange();
      r.setStart(n, at);
      r.setEnd(n, at + q.length);
      ranges.push(r);
    }
  }
  return ranges;
}
