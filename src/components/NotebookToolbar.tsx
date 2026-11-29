import { useEffect, useState } from 'react';
import { Bold, Eraser, Highlighter, ImagePlus, Italic, Keyboard, List, ListOrdered, PenLine, Redo2, Strikethrough, Trash2, Underline, Undo2 } from 'lucide-react';
import type { EraserMode, NotebookTheme, PenSettings, WritingMode } from '../types/notebook';

interface Props {
  theme: NotebookTheme;
  mode: WritingMode;
  pen: PenSettings;
  canUndo: boolean;
  canRedo: boolean;
  hasDrawing: boolean;
  onModeChange: (mode: WritingMode) => void;
  onPenChange: (patch: Partial<PenSettings>) => void;
  onFormat: (command: string) => void;
  onInsertImage: () => void;
  onUndo: () => void;
  onRedo: () => void;
  onClearDrawing: () => void;
}

const PEN_COLORS = ['', '#111827', '#1d4ed8', '#dc2626', '#15803d', '#7c3aed'];
const HIGHLIGHT_COLORS = ['#fde047', '#86efac', '#f9a8d4', '#7dd3fc'];

const modes: { id: WritingMode; label: string; Icon: typeof PenLine }[] = [
  { id: 'type', label: 'Type with the keyboard', Icon: Keyboard },
  { id: 'pen', label: 'Pen (mouse or stylus)', Icon: PenLine },
  { id: 'highlighter', label: 'Highlighter', Icon: Highlighter },
  { id: 'eraser', label: 'Eraser', Icon: Eraser },
];

/** Keeps the editor's selection when a toolbar button is pressed. */
const keepFocus = (e: React.MouseEvent) => e.preventDefault();

export default function NotebookToolbar(p: Props) {
  const { theme, mode, pen } = p;
  const [confirmClear, setConfirmClear] = useState(false);

  useEffect(() => {
    if (!confirmClear) return;
    const t = window.setTimeout(() => setConfirmClear(false), 3000);
    return () => window.clearTimeout(t);
  }, [confirmClear]);

  const btn = (active = false) =>
    `gn-tool ${active ? 'gn-tool-active' : ''}`;

  return (
    <div className="shrink-0 border-b border-black/10 bg-white/95 px-2 py-1 font-ui text-neutral-700" style={{ ['--gn-accent' as string]: theme.accent }}>
      {/* Row 1: tool picker and ink undo/redo */}
      <div className="flex items-center gap-1">
        <div className="flex items-center rounded-lg bg-neutral-100 p-0.5" role="radiogroup" aria-label="Writing tool">
          {modes.map(({ id, label, Icon }) => (
            <button
              key={id}
              type="button"
              role="radio"
              aria-checked={mode === id}
              className={btn(mode === id)}
              title={label}
              aria-label={label}
              onMouseDown={keepFocus}
              onClick={() => p.onModeChange(id)}
            >
              <Icon size={16} />
            </button>
          ))}
        </div>

        <span className="ml-1 truncate text-[11px] text-neutral-500">{modes.find((m) => m.id === mode)?.label}</span>
        <div className="ml-auto flex items-center" style={{ visibility: mode === 'type' ? 'hidden' : 'visible' }}>
          <button type="button" className={btn()} disabled={!p.canUndo} title="Undo ink (Ctrl+Z)" aria-label="Undo" onClick={p.onUndo}>
            <Undo2 size={16} />
          </button>
          <button type="button" className={btn()} disabled={!p.canRedo} title="Redo ink (Ctrl+Y)" aria-label="Redo" onClick={p.onRedo}>
            <Redo2 size={16} />
          </button>
        </div>
      </div>

      {/* Row 2: options for the current tool. Fixed height so the page never jumps. */}
      <div className="mt-1 flex min-h-[30px] flex-wrap items-center gap-x-2 gap-y-1">
        {mode === 'type' && (
          <div className="flex items-center">
            {(
              [
                ['bold', Bold, 'Bold (Ctrl+B)'],
                ['italic', Italic, 'Italic (Ctrl+I)'],
                ['underline', Underline, 'Underline (Ctrl+U)'],
                ['strikeThrough', Strikethrough, 'Strikethrough'],
                ['insertUnorderedList', List, 'Bulleted list'],
                ['insertOrderedList', ListOrdered, 'Numbered list'],
              ] as const
            ).map(([cmd, Icon, label]) => (
              <button key={cmd} type="button" className={btn()} title={label} aria-label={label} onMouseDown={keepFocus} onClick={() => p.onFormat(cmd)}>
                <Icon size={16} />
              </button>
            ))}
            <span className="mx-1 h-5 w-px bg-neutral-200" />
            <button type="button" className={btn()} title="Insert image or screenshot (or paste with Ctrl+V)" aria-label="Insert image" onMouseDown={keepFocus} onClick={p.onInsertImage}>
              <ImagePlus size={16} />
            </button>
          </div>
        )}

        {mode === 'pen' && (
          <div className="flex flex-wrap items-center gap-2">
            <Swatches colors={PEN_COLORS} value={pen.penColor} ink={theme.ink} onChange={(c) => p.onPenChange({ penColor: c })} />
            <SizeSlider label="Pen thickness" min={1} max={12} step={0.5} value={pen.penSize} color={pen.penColor || theme.ink} onChange={(v) => p.onPenChange({ penSize: v })} />
          </div>
        )}

        {mode === 'highlighter' && (
          <div className="flex flex-wrap items-center gap-2">
            <Swatches colors={HIGHLIGHT_COLORS} value={pen.highlighterColor} ink={theme.ink} onChange={(c) => p.onPenChange({ highlighterColor: c })} />
            <SizeSlider label="Highlighter thickness" min={6} max={32} step={1} value={pen.highlighterSize} color={pen.highlighterColor} onChange={(v) => p.onPenChange({ highlighterSize: v })} />
          </div>
        )}

        {mode === 'eraser' && (
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex rounded-md border border-neutral-200 text-[11px]" role="radiogroup" aria-label="Eraser mode">
              {(
                [
                  ['partial', 'Rub out'],
                  ['stroke', 'Whole stroke'],
                ] as [EraserMode, string][]
              ).map(([m, label]) => (
                <button
                  key={m}
                  type="button"
                  role="radio"
                  aria-checked={pen.eraserMode === m}
                  className={`px-2 py-1 first:rounded-l-md last:rounded-r-md ${pen.eraserMode === m ? 'bg-neutral-800 text-white' : 'hover:bg-neutral-100'}`}
                  onClick={() => p.onPenChange({ eraserMode: m })}
                >
                  {label}
                </button>
              ))}
            </div>
            <SizeSlider label="Eraser size" min={6} max={60} step={1} value={pen.eraserSize} color="#9ca3af" ring onChange={(v) => p.onPenChange({ eraserSize: v })} />
            <button
              type="button"
              disabled={!p.hasDrawing}
              className={`flex items-center gap-1 rounded-md px-2 py-1 text-[11px] disabled:opacity-40 ${confirmClear ? 'bg-red-600 text-white' : 'text-red-700 hover:bg-red-50'}`}
              title="Erase all handwriting on this page"
              onClick={() => {
                if (confirmClear) {
                  p.onClearDrawing();
                  setConfirmClear(false);
                } else setConfirmClear(true);
              }}
            >
              <Trash2 size={13} />
              {confirmClear ? 'Click to confirm' : 'Clear ink'}
            </button>
          </div>
        )}

      </div>
    </div>
  );
}

function Swatches({ colors, value, ink, onChange }: { colors: string[]; value: string; ink: string; onChange: (c: string) => void }) {
  return (
    <div className="flex items-center gap-1" role="radiogroup" aria-label="Colour">
      {colors.map((c) => (
        <button
          key={c || 'ink'}
          type="button"
          role="radio"
          aria-checked={value === c}
          aria-label={c ? `Colour ${c}` : 'Theme ink'}
          title={c ? c : 'Theme ink'}
          className={`h-5 w-5 rounded-full border border-black/20 transition-transform ${value === c ? 'scale-110 ring-2 ring-neutral-800 ring-offset-1' : 'hover:scale-110'}`}
          style={{ background: c || ink }}
          onClick={() => onChange(c)}
        />
      ))}
    </div>
  );
}

function SizeSlider({ label, min, max, step, value, color, ring, onChange }: { label: string; min: number; max: number; step: number; value: number; color: string; ring?: boolean; onChange: (v: number) => void }) {
  const preview = Math.min(22, Math.max(2, value));
  return (
    <label className="flex items-center gap-1.5" title={`${label}: ${value}px`}>
      <span className="flex h-6 w-6 items-center justify-center">
        <span
          className="block rounded-full"
          style={ring ? { width: preview, height: preview, border: '1.5px solid #6b7280', background: 'rgba(255,255,255,0.6)' } : { width: preview, height: preview, background: color }}
        />
      </span>
      <input type="range" className="gn-range w-16" min={min} max={max} step={step} value={value} aria-label={label} onChange={(e) => onChange(Number(e.target.value))} />
      <span className="w-7 text-right text-[11px] tabular-nums text-neutral-500">{value}</span>
    </label>
  );
}
