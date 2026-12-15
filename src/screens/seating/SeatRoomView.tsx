import { type CSSProperties, useRef, useState, type PointerEvent, type ReactNode } from 'react';
import { isGone } from '../../domain/model';
import { tagSize, type SeatKey, type SeatLabel, type SeatRoom } from './model';

interface Props {
  room: SeatRoom;
  selectedKey: SeatKey | null;
  /** Placing someone (Move seat): empty seats turn blue and say "Seat here". */
  picking: boolean;
  onSeatClick: (lab: SeatLabel) => void;
  /** A name was dragged onto another seat. */
  onDrop: (residentId: string, target: SeatKey) => void;
  /** The "Who sits here?" pop-up, positioned in room pixels by the parent. */
  children?: ReactNode;
  /** Seats placed by hand (event seating): a small blue pin before the name, shown on hover or when selected. */
  pinned?: Set<SeatKey>;
  /** A name was dragged onto a table (not a seat). Without it, those drops do nothing. */
  onDropTable?: (residentId: string, tableId: string) => void;
  /** Under each table number ("3/4"); dim greys out a table nobody sits at. */
  tableInfo?: Map<string, { text: string; dim: boolean }>;
  /** A printed page: empty seats draw nothing (no + marks). */
  printed?: boolean;
  /** On Seating: no frame of its own (its page has the edge), and grey tables like the sheets'. */
  onDesk?: boolean;
}

interface Drag {
  key: SeatKey;
  residentId: string;
  name: string;
  pointer: number;
  sx: number;
  sy: number;
  moved: boolean;
}

/** A guest's seat: a light warm tint, so guests stand out from residents (and print pale). */
const GUEST_TINT = '#FEF3C7';
/** Sitting here for now: a light blue seat. Their own seat, held, shows their name greyed. */
const TEMP_TINT = '#E0F2FE';
const HELD_BG = '#F3F4F6';
/** A long name ends in …. The line is only as tall as the font, so the padding keeps the tails of g, y and p from being cut off; the margin cancels it, so nothing moves. */
const NAME: CSSProperties = { overflow: 'hidden', textOverflow: 'ellipsis', padding: '3px 0', margin: '-3px 0' };

const seatAt = (x: number, y: number): SeatKey | null => {
  const el = document.elementFromPoint(x, y)?.closest<HTMLElement>('[data-seat]');
  return el?.dataset.seat ?? null;
};

/** What's under the pointer: a seat, else a table, else nothing. Also used to drag in from outside the map. */
export function dropTargetAt(x: number, y: number): { seat: SeatKey } | { table: string } | null {
  const el = document.elementFromPoint(x, y);
  const seat = el?.closest<HTMLElement>('[data-seat]')?.dataset.seat;
  if (seat) return { seat };
  const table = el?.closest<HTMLElement>('[data-table]')?.dataset.table;
  return table ? { table } : null;
}

// The section drawn to scale: tables, names against the table edge, "+" circles
// on empty seats. Names drag with the pointer (not HTML5 drag and drop, which the
// Windows webview hands to the app shell for file drops).
export function SeatRoomView({ room, selectedKey, picking, onSeatClick, onDrop, onDropTable, children, pinned, tableInfo, printed, onDesk }: Props) {
  const drag = useRef<Drag | null>(null);
  const justDragged = useRef(false);
  const [ghost, setGhost] = useState<{ name: string; x: number; y: number; over: SeatKey | null } | null>(null);
  const placing = picking || !!ghost;

  const down = (lab: SeatLabel) => (e: PointerEvent<HTMLButtonElement>) => {
    if (e.button !== 0 || !lab.resident || lab.held) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { key: lab.key, residentId: lab.resident.id, name: lab.tag ? `${lab.tag} ${lab.name}` : lab.name, pointer: e.pointerId, sx: e.clientX, sy: e.clientY, moved: false };
  };

  const move = (e: PointerEvent<HTMLButtonElement>) => {
    const g = drag.current;
    if (!g || g.pointer !== e.pointerId) return;
    if (!g.moved && Math.abs(e.clientX - g.sx) + Math.abs(e.clientY - g.sy) < 5) return; // a click, not a drag
    g.moved = true;
    const over = seatAt(e.clientX, e.clientY);
    setGhost({ name: g.name, x: e.clientX, y: e.clientY, over: over === g.key ? null : over });
  };

  const up = (e: PointerEvent<HTMLButtonElement>) => {
    const g = drag.current;
    if (!g || g.pointer !== e.pointerId) return;
    drag.current = null;
    setGhost(null);
    if (!g.moved) return;
    justDragged.current = true; // swallow the click that follows pointerup
    const target = e.type === 'pointerup' ? dropTargetAt(e.clientX, e.clientY) : null;
    if (target && 'seat' in target && target.seat !== g.key) onDrop(g.residentId, target.seat);
    else if (target && 'table' in target) onDropTable?.(g.residentId, target.table);
  };

  return (
    <div style={{ position: 'relative', width: room.w, height: room.h, background: '#FFFFFF', border: onDesk ? '1.5px solid #FFFFFF' : '1.5px solid #9CA3AF', borderRadius: onDesk ? 0 : 10, flex: 'none', userSelect: 'none' }}>
      {room.tables.map((t) => {
        const info = tableInfo?.get(t.id);
        const dim = info?.dim || t.closed;
        return (
          <div
            key={t.id}
            className="tbl"
            aria-hidden="true"
            data-table={t.id}
            style={{
              left: t.l,
              top: t.t,
              width: t.w,
              height: t.h,
              borderRadius: t.radius,
              transform: `rotate(${t.rotation}deg)`,
              background: dim || onDesk ? '#F3F4F6' : '#FFFFFF',
              border: `1.5px ${dim ? 'dashed #9CA3AF' : 'solid #4B5563'}`,
            }}
          >
            <div style={{ transform: `rotate(${-t.rotation}deg)`, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 2, lineHeight: 1, pointerEvents: 'none' }}>
              <span style={{ fontSize: t.fontSize, fontWeight: 700, color: dim ? '#9CA3AF' : '#1F2937' }}>{t.number}</span>
              {info && <span style={{ fontSize: Math.max(9, Math.round(t.fontSize * 0.7)), fontWeight: 600, color: info.dim ? '#9CA3AF' : '#4B5563' }}>{info.text}</span>}
              {t.closed ? (
                <span style={{ fontSize: Math.max(9, Math.round(t.fontSize * 0.5)), fontWeight: 700, color: '#6B7280', textTransform: 'uppercase', letterSpacing: 0.3 }}>Closed</span>
              ) : t.last && <span style={{ fontSize: Math.max(9, Math.round(t.fontSize * 0.5)), fontWeight: 600, color: '#6B7280', textTransform: 'uppercase', letterSpacing: 0.3 }}>Seat last</span>}
            </div>
          </div>
        );
      })}
      {room.labels.map((lab) => {
        const r = lab.resident;
        if (printed && !r) return null;
        const sel = lab.key === selectedKey || lab.key === ghost?.over;
        const D = placing ? 20 : 16;
        const box = r ? lab : { ...lab, l: lab.l + lab.w / 2 - D / 2, t: lab.t + lab.h / 2 - D / 2, w: D, h: D };
        return (
          <button
            key={lab.key}
            type="button"
            className="seatlab"
            data-seat={lab.key}
            data-sel={sel || undefined}
            title={
              r && lab.held
                ? `${r.first} ${r.last}'s own seat, held while they sit elsewhere for now`
                : r && lab.temp
                  ? `${r.first} ${r.last} sits here for now; their own seat is held`
                  : r && isGone(r)
                    ? 'Gone until further notice: the seat is kept but prints empty'
                    : r && lab.tag
                      ? `${lab.tag}: guest of ${r.first} ${r.last}`
                      : undefined
            }
            aria-label={r ? `${lab.held ? 'Held for ' : ''}${lab.tag ? `${lab.tag}, guest of ` : ''}${r.first} ${r.last}${isGone(r) ? ' (gone)' : ''}${lab.temp ? ' (for now)' : ''}, table ${lab.tableNumber}` : placing ? `Seat here, table ${lab.tableNumber}` : `Empty seat at table ${lab.tableNumber}`}
            onPointerDown={down(lab)}
            onPointerMove={move}
            onPointerUp={up}
            onPointerCancel={up}
            onClick={() => {
              if (justDragged.current) {
                justDragged.current = false;
                return;
              }
              onSeatClick(lab);
            }}
            style={{
              left: box.l,
              top: box.t,
              width: box.w,
              height: box.h,
              transform: `rotate(${lab.angle}deg)`,
              background: sel ? '#DBEAFE' : !r && placing ? '#DBEAFE' : !r ? '#FFFFFF' : lab.held ? HELD_BG : lab.temp ? TEMP_TINT : lab.guest ? GUEST_TINT : 'transparent',
              border: sel ? '1px solid #93C5FD' : r && isGone(r) ? '1.5px dashed #6B7280' : r ? '1px solid transparent' : placing ? '1.5px solid #2563EB' : '1px solid #CBD5E1',
              borderRadius: r ? 6 : '50%',
              color: r && lab.held ? '#9CA3AF' : r && isGone(r) ? '#4B5563' : r ? '#111827' : placing ? '#1D4ED8' : '#9CA3AF',
              fontWeight: r ? 600 : 500,
              fontSize: lab.fontSize,
              touchAction: r ? 'none' : undefined,
              cursor: r && !lab.held ? (ghost ? 'grabbing' : 'pointer') : 'pointer',
              opacity: ghost && drag.current?.key === lab.key ? 0.4 : 1,
            }}
          >
            {r ? (
              <>
                {pinned?.has(lab.key) && (
                  <svg
                    className="pinmark"
                    viewBox="0 0 10 10"
                    width={Math.max(8, lab.fontSize - 3)}
                    height={Math.max(8, lab.fontSize - 3)}
                    aria-label="pinned"
                    style={{ flex: 'none', marginRight: 2 }}
                  >
                    <circle cx="5" cy="5" r="4" fill="#2563EB" />
                    <circle cx="5" cy="5" r="1.5" fill="#FFFFFF" />
                  </svg>
                )}
                {lab.tag ? (
                  <span style={{ display: 'flex', flexDirection: lab.tagBelow ? 'column-reverse' : 'column', alignItems: 'center', lineHeight: 1, gap: 1, minWidth: 0, maxWidth: '100%', fontStyle: 'italic' }}>
                    <span style={{ fontSize: tagSize(lab.fontSize), fontWeight: 700, color: '#92400E' }}>{lab.tag}</span>
                    <span style={{ ...NAME, whiteSpace: 'nowrap', maxWidth: '100%' }}>{lab.name}</span>
                  </span>
                ) : (
                  <span style={{ ...NAME, fontStyle: lab.guest || lab.held ? 'italic' : undefined }}>{lab.name}</span>
                )}
              </>
            ) : (
              <svg viewBox="0 0 10 10" width={placing ? 10 : 8} height={placing ? 10 : 8} aria-hidden="true" style={{ display: 'block' }}>
                <path d="M5 1.5v7M1.5 5h7" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
              </svg>
            )}
          </button>
        );
      })}
      {children}
      {ghost && (
        <div
          aria-hidden="true"
          style={{
            position: 'fixed',
            left: ghost.x + 10,
            top: ghost.y + 8,
            zIndex: 50,
            pointerEvents: 'none',
            padding: '4px 8px',
            borderRadius: 6,
            background: '#FFFFFF',
            border: '1px solid #93C5FD',
            boxShadow: '0 4px 12px rgba(17,24,39,.18)',
            fontSize: 12,
            fontWeight: 600,
            color: '#111827',
            whiteSpace: 'nowrap',
          }}
        >
          {ghost.name}
        </div>
      )}
    </div>
  );
}
