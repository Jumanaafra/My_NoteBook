import type { ReactNode } from 'react';

export interface TurnState {
  dir: 'next' | 'prev';
  /** Page that is currently shown (rendered read-only). */
  from: ReactNode;
  /** Page being turned to (rendered read-only). */
  to: ReactNode;
}

interface Props {
  turn: TurnState;
  onDone: () => void;
}

/**
 * Page-turn animation. For "next" the current sheet lifts off the spiral and
 * swings away, uncovering the next sheet. For "prev" the previous sheet swings
 * back in over the current one. The live, editable page is mounted afterwards.
 */
export default function PageTurn({ turn, onDone }: Props) {
  const under = turn.dir === 'next' ? turn.to : turn.from;
  const leaf = turn.dir === 'next' ? turn.from : turn.to;
  return (
    <div className="gn-turn absolute inset-0 z-30 overflow-hidden" style={{ perspective: 1400 }}>
      <div className="absolute inset-0 overflow-hidden">{under}</div>
      <div className={`gn-turn-cast absolute inset-0 ${turn.dir === 'next' ? 'gn-cast-out' : 'gn-cast-in'}`} />
      <div
        className={`gn-leaf absolute inset-0 overflow-hidden ${turn.dir === 'next' ? 'gn-leaf-next' : 'gn-leaf-prev'}`}
        onAnimationEnd={(e) => e.target === e.currentTarget && onDone()}
      >
        {leaf}
        <div className={`gn-leaf-shade absolute inset-0 ${turn.dir === 'next' ? 'gn-shade-out' : 'gn-shade-in'}`} />
      </div>
    </div>
  );
}
