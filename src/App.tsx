import { useEffect } from 'react';
import { useNotebook } from './hooks/useNotebook';
import FloatingNotebook from './components/FloatingNotebook';
import type { RuntimeMessage } from './types/notebook';

export default function App() {
  const api = useNotebook();

  // Lets the service worker check whether this tab already has the notebook.
  useEffect(() => {
    if (typeof chrome === 'undefined' || !chrome.runtime?.onMessage) return;
    const listener = (msg: RuntimeMessage, _sender: chrome.runtime.MessageSender, sendResponse: (r: unknown) => void) => {
      if (msg?.type === 'notebook:ping') sendResponse({ ok: true });
    };
    chrome.runtime.onMessage.addListener(listener);
    return () => chrome.runtime.onMessage.removeListener(listener);
  }, []);

  if (api.error) {
    return (
      <div className="gn-window fixed bottom-24 right-6 max-w-xs rounded-xl bg-white p-3 font-ui text-[13px] text-red-700 shadow-xl">
        GPT Notebook could not open its storage: {api.error}
      </div>
    );
  }
  if (!api.ready || !api.settings?.visible) return null;
  return <FloatingNotebook key={api.revision} api={api} />;
}
