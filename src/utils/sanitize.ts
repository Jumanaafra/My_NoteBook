/**
 * Keeps only simple formatting tags from stored or pasted HTML, so nothing
 * executable can ever be injected into the ChatGPT page through a note.
 */
const ALLOWED = new Set(['B', 'STRONG', 'I', 'EM', 'U', 'S', 'STRIKE', 'BR', 'DIV', 'P', 'SPAN', 'UL', 'OL', 'LI', 'H1', 'H2', 'H3', 'MARK', 'FONT']);
const ALLOWED_ATTRS = new Set(['color', 'style']);
const SAFE_STYLE = /^(\s*(color|background-color|text-decoration|font-weight|font-style)\s*:\s*[#(),.%\w\s-]+;?)*\s*$/i;

export function sanitizeHtml(html: string): string {
  if (!html) return '';
  const doc = new DOMParser().parseFromString(`<body>${html}</body>`, 'text/html');
  const walk = (node: Element) => {
    for (const child of Array.from(node.children)) {
      if (!ALLOWED.has(child.tagName)) {
        if (['SCRIPT', 'STYLE', 'IFRAME', 'OBJECT', 'EMBED', 'svg', 'SVG', 'MATH', 'TEMPLATE'].includes(child.tagName)) {
          child.remove();
          continue;
        }
        // Unwrap unknown elements but keep their text.
        walk(child);
        child.replaceWith(...Array.from(child.childNodes));
        continue;
      }
      for (const attr of Array.from(child.attributes)) {
        const keep = ALLOWED_ATTRS.has(attr.name) && (attr.name !== 'style' || SAFE_STYLE.test(attr.value));
        if (!keep) child.removeAttribute(attr.name);
      }
      walk(child);
    }
  };
  walk(doc.body);
  return doc.body.innerHTML;
}
