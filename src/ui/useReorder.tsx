import { useEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent, type ReactNode } from 'react';
import { dropPoint, moveInGroups } from '../domain/reorder';

const LINE = '#2563EB';

/**
 * Drag a list's rows into order by the grip on their left (or its up/down arrow keys). `groups` are
 * the rows as shown: a family moves as one block, unless it's dragged within itself. Pointer
 * events, as on the maps (the Windows webview takes HTML5 drag and drop for files).
 */
export function useReorder(groups: string[][], onOrder: (ids: string[], moved: string) => void) {
  const list = useRef<HTMLDivElement>(null);
  const drag = useRef<{ id: string; y: number; sy: number; moved: boolean; timer: number } | null>(null);
  // The row being dragged and the row it would land above (null: at the end).
  const [over, setOver] = useState<{ id: string; before: string | null } | null>(null);
  useEffect(() => () => window.clearInterval(drag.current?.timer), []);

  const ids = groups.flat();
  const order = (id: string, before: string | null) => {
    const next = moveInGroups(groups, id, before);
    if (next.join() !== ids.join()) onOrder(next, id);
  };
  const target = (id: string, y: number): string | null => {
    const rows = [...(list.current?.querySelectorAll<HTMLElement>('[data-row]') ?? [])];
    const below = rows.find((el) => {
      const b = el.getBoundingClientRect();
      return y < b.top + b.height / 2;
    });
    return dropPoint(groups, id, below?.dataset.row ?? null);
  };
  const show = () => {
    const d = drag.current;
    if (d?.moved) {
      const before = target(d.id, d.y);
      setOver((o) => (o?.id === d.id && o.before === before ? o : { id: d.id, before }));
    }
  };
  // Held near the top or bottom edge, the list keeps scrolling.
  const tick = () => {
    const d = drag.current;
    const box = list.current?.parentElement;
    if (!d?.moved || !box) return;
    const b = box.getBoundingClientRect();
    const by = d.y < b.top + 28 ? -8 : d.y > b.bottom - 28 ? 8 : 0;
    if (by) (box.scrollBy(0, by), show());
  };
  const end = (e: PointerEvent, drop: boolean) => {
    const d = drag.current;
    if (!d) return;
    window.clearInterval(d.timer);
    drag.current = null;
    setOver(null);
    if (drop && d.moved) order(d.id, target(d.id, e.clientY));
  };
  const onKey = (id: string) => (e: KeyboardEvent) => {
    if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return;
    e.preventDefault();
    const fam = groups.find((g) => g.includes(id))!;
    const i = fam.indexOf(id);
    const up = e.key === 'ArrowUp';
    // Within the family first, then the whole family past its neighbour.
    if (up ? i > 0 : i < fam.length - 1) return order(id, up ? fam[i - 1]! : (fam[i + 2] ?? groups[groups.indexOf(fam) + 1]?.[0] ?? null));
    const g = groups.indexOf(fam);
    if (up ? g > 0 : g < groups.length - 1) order(id, up ? groups[g - 1]![0]! : (groups[g + 2]?.[0] ?? null));
  };

  const grip = (id: string, name: string): ReactNode => (
    <button
      type="button"
      className="iconbtn"
      aria-label={`Move ${name}`}
      title="Drag to reorder"
      style={{ width: 24, height: 32, marginLeft: -8, flex: 'none', color: '#6B7280', cursor: over ? 'grabbing' : 'grab', touchAction: 'none' }}
      onPointerDown={(e) => {
        if (e.button !== 0) return;
        e.currentTarget.setPointerCapture(e.pointerId);
        drag.current = { id, y: e.clientY, sy: e.clientY, moved: false, timer: window.setInterval(tick, 30) };
      }}
      onPointerMove={(e) => {
        const d = drag.current;
        if (!d) return;
        d.y = e.clientY;
        if (Math.abs(d.y - d.sy) >= 5) d.moved = true;
        show();
      }}
      onPointerUp={(e) => end(e, true)}
      onPointerCancel={(e) => end(e, false)}
      onKeyDown={onKey(id)}
    >
      <svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor" aria-hidden="true">
        {[6, 12, 18].flatMap((y) => [9, 15].map((x) => <circle key={`${x}${y}`} cx={x} cy={y} r="1.6" />))}
      </svg>
    </button>
  );

  // Where it would land: a line above a row, above a whole family, or under the last row.
  const famOf = (id: string | null) => groups.find((g) => id !== null && g.includes(id));
  const src = over && famOf(over.id);
  const inside = !!over && over.before !== null && src === famOf(over.before);
  const line = (on: boolean, edge: 'top' | 'bottom'): CSSProperties => (on ? { boxShadow: `inset 0 ${edge === 'top' ? 3 : -3}px 0 ${LINE}` } : {});
  const groupStyle = (i: number): CSSProperties => ({
    ...line(!!over && !inside && over.before === groups[i]![0], 'top'),
    ...line(!!over && over.before === null && i === groups.length - 1, 'bottom'),
    ...(over && !inside && src === groups[i] ? { opacity: 0.45 } : {}),
  });
  const rowStyle = (id: string): CSSProperties => ({ ...line(inside && over!.before === id, 'top'), ...(inside && over!.id === id ? { opacity: 0.45 } : {}) });

  return { list, grip, groupStyle, rowStyle };
}
