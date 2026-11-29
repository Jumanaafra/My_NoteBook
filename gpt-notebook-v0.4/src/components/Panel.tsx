import type { ReactNode } from 'react';
import { X } from 'lucide-react';

interface Props {
  title: string;
  subtitle?: string;
  onClose: () => void;
  children: ReactNode;
  footer?: ReactNode;
}

/** A sheet that slides over the notebook below the header (subjects, search, export). */
export default function Panel({ title, subtitle, onClose, children, footer }: Props) {
  return (
    <div className="gn-panel absolute inset-x-0 bottom-0 top-11 z-50 flex flex-col overflow-hidden rounded-b-2xl bg-white font-ui text-neutral-800" role="dialog" aria-label={title}>
      <div className="flex items-start gap-2 border-b border-neutral-200 px-4 py-3">
        <div className="min-w-0 flex-1">
          <div className="text-[15px] font-semibold">{title}</div>
          {subtitle && <div className="truncate text-[12px] text-neutral-500">{subtitle}</div>}
        </div>
        <button type="button" className="gn-tool" title="Close (Esc)" aria-label="Close panel" onClick={onClose}>
          <X size={16} />
        </button>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto">{children}</div>
      {footer && <div className="border-t border-neutral-200 px-4 py-3">{footer}</div>}
    </div>
  );
}
