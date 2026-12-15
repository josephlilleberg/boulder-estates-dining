import { PrintIcon } from '../shell/icons';

/** Opens a print window. The same on every screen; blue is kept for a screen's main action. */
export function PrintButton({ onClick, disabled, title }: { onClick: () => void; disabled?: boolean; title?: string }) {
  return (
    <button type="button" className="btn sm" style={{ flex: 'none', whiteSpace: 'nowrap' }} aria-haspopup="dialog" disabled={disabled} title={title} onClick={onClick}>
      <PrintIcon size={16} />
      Print…
    </button>
  );
}
