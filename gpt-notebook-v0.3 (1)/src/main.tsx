import { StrictMode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import App from './App';
import styles from './content/inject.css?inline';

const HOST_ID = 'gpt-notebook-root';

/**
 * Mounts the notebook inside a closed-off Shadow DOM attached to <html>, so:
 *  - ChatGPT's CSS cannot restyle the notebook and ours cannot leak into ChatGPT;
 *  - ChatGPT re-rendering <body> on navigation never unmounts the notebook.
 */
export function mountNotebook(): Root | null {
  if (document.getElementById(HOST_ID)) return null;

  const host = document.createElement('div');
  host.id = HOST_ID;
  // Zero-size, fixed host: it never covers ChatGPT. Only the notebook window itself takes clicks.
  host.style.cssText = 'position:fixed;top:0;left:0;width:0;height:0;z-index:2147483000;';
  const shadow = host.attachShadow({ mode: 'open' });

  const style = document.createElement('style');
  style.textContent = styles;
  shadow.appendChild(style);

  const container = document.createElement('div');
  container.className = 'gn-root';
  shadow.appendChild(container);

  // Keyboard and clipboard events typed in the notebook must not reach ChatGPT,
  // which listens on document and would otherwise move focus to its message box.
  for (const type of ['keydown', 'keyup', 'keypress', 'beforeinput', 'input', 'paste', 'copy', 'cut', 'compositionstart', 'compositionend'] as const) {
    shadow.addEventListener(type, (e) => e.stopPropagation());
  }

  document.documentElement.appendChild(host);

  // If the page ever removes our host (e.g. a full document rewrite), put it back.
  new MutationObserver(() => {
    if (!host.isConnected) document.documentElement.appendChild(host);
  }).observe(document.documentElement, { childList: true });

  const root = createRoot(container);
  root.render(
    <StrictMode>
      <App />
    </StrictMode>,
  );
  return root;
}

// Dev preview (`npm run dev`): index.html loads this file directly.
if (import.meta.env.MODE === 'preview') mountNotebook();
