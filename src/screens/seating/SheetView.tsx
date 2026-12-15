import type { ReactNode } from 'react';
import { fitPage } from '../../sheets/model';
import type { PageData } from '../../sheets/pages';
import { ScaledPage } from '../../sheets/SheetPage';
import { useFitBox } from '../../ui/useFitBox';

/** One sheet shown as the whole page, exactly as it prints, below the screen's two header rows. */
export function SheetView({ head, row, page }: { head: ReactNode; row: ReactNode; page: PageData }) {
  // The sheet box runs to the bottom of the window (card + page padding below it).
  const [boxRef, box] = useFitBox<HTMLDivElement>(28);
  const PAD = 6;
  return (
    <section className="card" style={{ padding: '10px 12px' }}>
      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '8px 12px', marginBottom: 8 }}>{head}</div>
      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '6px 14px', marginBottom: 10, minHeight: 42 }}>{row}</div>
      <div ref={boxRef} style={{ height: box.h || undefined, overflow: 'auto', background: '#E5E7EB', borderRadius: 8, padding: PAD, boxSizing: 'border-box' }}>
        {box.w > 0 && <ScaledPage page={page} k={fitPage(box.w, box.h - 2 * PAD, page.w, page.h)} />}
      </div>
    </section>
  );
}
