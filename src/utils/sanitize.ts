/**
 * Keeps only simple formatting tags and pasted images from stored or pasted HTML,
 * so nothing executable can ever be injected into the host page through a note.
 */
const ALLOWED = new Set(['B', 'STRONG', 'I', 'EM', 'U', 'S', 'STRIKE', 'BR', 'DIV', 'P', 'SPAN', 'UL', 'OL', 'LI', 'H1', 'H2', 'H3', 'MARK', 'FONT', 'IMG']);
const DROP = new Set(['SCRIPT', 'STYLE', 'IFRAME', 'OBJECT', 'EMBED', 'SVG', 'MATH', 'TEMPLATE', 'LINK', 'META']);
const SAFE_STYLE = /^(\s*(color|background-color|text-decoration|font-weight|font-style)\s*:\s*[#(),.%\w\s-]+;?)*\s*$/i;
/** Images are only kept as embedded data (pasted or inserted), never remote URLs. */
const SAFE_IMG_SRC = /^data:image\/(png|jpeg|webp|gif);base64,[a-z0-9+/=\s]+$/i;
const SAFE_IMG_STYLE = /^\s*width\s*:\s*\d{1,3}%\s*;?\s*$/i;

export function sanitizeHtml(html: string): string {
  if (!html) return '';
  const doc = new DOMParser().parseFromString(`<body>${html}</body>`, 'text/html');
  const walk = (node: Element) => {
    for (const child of Array.from(node.children)) {
      const tag = child.tagName.toUpperCase();
      if (!ALLOWED.has(tag)) {
        if (DROP.has(tag)) {
          child.remove();
          continue;
        }
        // Unwrap unknown elements but keep their text.
        walk(child);
        child.replaceWith(...Array.from(child.childNodes));
        continue;
      }
      if (tag === 'IMG') {
        const src = child.getAttribute('src') ?? '';
        if (!SAFE_IMG_SRC.test(src)) {
          child.remove();
          continue;
        }
        for (const attr of Array.from(child.attributes)) {
          const keep = attr.name === 'src' || attr.name === 'alt' || (attr.name === 'style' && SAFE_IMG_STYLE.test(attr.value));
          if (!keep) child.removeAttribute(attr.name);
        }
        continue;
      }
      for (const attr of Array.from(child.attributes)) {
        const keep = attr.name === 'color' || (attr.name === 'style' && SAFE_STYLE.test(attr.value));
        if (!keep) child.removeAttribute(attr.name);
      }
      walk(child);
    }
  };
  walk(doc.body);
  return doc.body.innerHTML;
}
