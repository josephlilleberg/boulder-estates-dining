import type { CSSProperties, ReactNode } from 'react';
import type { PageData } from '../../sheets/pages';
import { PAGE_EDGE, SetupLegend, SheetDrawing } from '../../sheets/SheetPage';
import { PencilIcon } from '../../shell/icons';
import { useFitBox } from '../../ui/useFitBox';

// Seating's two modes share one layout: a frame with cards beside it, under the header.

const PAD = 8;
/** The frame and the cards beside it, with room for the frame's shadow. Edges line up with the header. */
export const DESK: CSSProperties = { margin: `0 -${PAD}px`, padding: PAD, boxSizing: 'border-box', display: 'flex', flexWrap: 'wrap', gap: 12, alignItems: 'flex-start' };
/** Kept under the frame: its own room, then the card's and the page's padding. */
export const BELOW = 28 + PAD;
/** The frame: the map, or a sheet's drawing, down to the bottom of the window. */
export const frame = (h: number): CSSProperties => ({ flex: '999 1 620px', minWidth: 0, boxSizing: 'border-box', overflowX: 'auto', height: h || undefined, ...PAGE_EDGE, display: 'grid', placeContent: 'center safe center' });
/** The cards beside it. As tall as the frame at most: a long list scrolls in here, not the page. */
export const side = (h: number): CSSProperties => ({ flex: '1 1 280px', maxWidth: 340, maxHeight: h || undefined, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 12 });

const HEAD: CSSProperties = { fontSize: 16, fontWeight: 700, color: '#111827', marginBottom: 4 };
const CARD: CSSProperties = { flex: 'none', padding: 18 };
/** Space between the frame and the drawing. */
const INSET = 8;

interface Props {
  title: string;
  /** Picks the day the sheet is for; the setup sheet is for every day. */
  day: ReactNode;
  page: PageData;
  /** Nothing is edited here, so a mistake seen on a sheet is one click from the seats. */
  onEdit: () => void;
  editLabel: string;
}

/**
 * What's on one sheet, for looking at in the app: its drawing in the map's frame, and what the paper
 * has around it (title, dates, key, notes) as cards beside it. Print… shows the page itself.
 */
export function SheetView({ title, day, page, onEdit, editLabel }: Props) {
  const [boxRef, box] = useFitBox<HTMLDivElement>(BELOW);
  const b = page.body;
  // The picker says which day, so only the date it was updated is left to show.
  const dates = day ? page.right.split(' · ').filter((d) => !d.startsWith('For ')).join(' · ') : page.right;
  const key = b.kind === 'setup' ? 'setup' : b.legend;
  return (
    <div style={DESK}>
      <div ref={boxRef} style={frame(box.h)}>
        {box.w > 0 && <SheetDrawing page={page} w={box.w - 2 * INSET} h={box.h - 2 * INSET} />}
      </div>
      <aside style={side(box.h)}>
        <section className="card" style={CARD}>
          <div style={HEAD}>{title}</div>
          {day}
          {dates && <p style={{ margin: '0 0 6px', fontSize: 13, color: '#374151' }}>{dates}</p>}
          <button type="button" className="btn sm" style={{ width: '100%', justifyContent: 'center', marginTop: day ? 0 : 6 }} onClick={onEdit}>
            <PencilIcon size={14} />
            {editLabel}
          </button>
        </section>
        {key && (
          <section className="card" style={{ ...CARD, paddingBottom: 8 }}>
            <SetupLegend vertical supper={key === 'supper'} />
          </section>
        )}
        {b.kind === 'server' && b.notesShown && (
          <section className="card" style={CARD}>
            <div style={HEAD}>Notes</div>
            {b.notes.length === 0 && <p style={{ margin: 0, fontSize: 13, color: '#6B7280' }}>No allergies, notes or half portions.</p>}
            {b.notes.map((n, i) => (
              <div key={i} style={{ padding: '6px 0', borderTop: i ? '1px solid #F3F4F6' : undefined, fontSize: 13, lineHeight: 1.45, color: '#111827' }}>
                <b>
                  T{n.table} · {n.name}
                </b>
                <div>{n.text}</div>
              </div>
            ))}
          </section>
        )}
      </aside>
    </div>
  );
}
