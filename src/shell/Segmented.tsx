// The mockup's segmented pill control (.segwrap / .seg). Used for site, meal,
// section and sheet switches.

import { Fragment, type ReactNode } from 'react';

export interface SegOption<T extends string> {
  value: T;
  label: string;
  icon?: ReactNode;
  /** A thin line after this one: it's a different kind of choice from the rest. */
  apart?: boolean;
}

interface Props<T extends string> {
  label: string;
  options: SegOption<T>[];
  value: T;
  onChange: (value: T) => void;
  role?: 'group' | 'tablist';
  /** The picked one is blue: for a switch that changes what clicking does, not just what's shown. */
  strong?: boolean;
  style?: React.CSSProperties;
}

export function Segmented<T extends string>({ label, options, value, onChange, role = 'group', strong, style }: Props<T>) {
  return (
    <div className={strong ? 'segwrap strong' : 'segwrap'} role={role} aria-label={label} style={style}>
      {options.map((o) => {
        const on = o.value === value;
        return (
          <Fragment key={o.value}>
            <button
              type="button"
              className={on ? 'seg on' : 'seg'}
              {...(role === 'tablist' ? { role: 'tab', 'aria-selected': on } : { 'aria-pressed': on })}
              onClick={() => onChange(o.value)}
            >
              {o.icon}
              <span data-label={o.label}>{o.label}</span>
            </button>
            {o.apart && <span className="segline" aria-hidden="true" />}
          </Fragment>
        );
      })}
    </div>
  );
}
