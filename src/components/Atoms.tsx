import React from 'react';

export type ButtonTone = 'primary' | 'secondary' | 'ai' | 'ghost';
export type ButtonSize = 'm' | 's';

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  tone?: ButtonTone;
  size?: ButtonSize;
  icon?: React.ReactNode;
  iconRight?: React.ReactNode;
}

export const Button: React.FC<ButtonProps> = ({
  tone = 'secondary',
  size = 's',
  icon,
  iconRight,
  children,
  className = '',
  ...rest
}) => (
  <button
    type="button"
    className={`btn btn--${tone} btn--${size} ${className}`}
    {...rest}
  >
    {icon && <span className="btn__icon">{icon}</span>}
    <span>{children}</span>
    {iconRight && <span className="btn__icon">{iconRight}</span>}
  </button>
);

export type BadgeTone = 'neutral' | 'required' | 'ai' | 'success' | 'warning' | 'danger';

interface BadgeProps {
  tone?: BadgeTone;
  onWhite?: boolean;
  icon?: React.ReactNode;
  children: React.ReactNode;
}

export const Badge: React.FC<BadgeProps> = ({ tone = 'neutral', onWhite = false, icon, children }) => (
  <span className={`badge badge--${tone} ${onWhite ? 'badge--on-white' : ''}`}>
    {icon && <span className="badge__icon">{icon}</span>}
    <span>{children}</span>
  </span>
);

export type ChipState = 'default' | 'selected' | 'ai' | 'disabled';

interface ChipProps {
  state?: ChipState;
  onWhite?: boolean;
  onClick?: () => void;
  children: React.ReactNode;
  title?: string;
}

export const Chip: React.FC<ChipProps> = ({ state = 'default', onWhite = false, onClick, children, title }) => (
  <button
    type="button"
    disabled={state === 'disabled'}
    title={title}
    onClick={onClick}
    className={`chip chip--${state} ${onWhite && state === 'default' ? 'chip--on-white' : ''}`}
  >
    {children}
  </button>
);

interface ToggleProps {
  checked: boolean;
  disabled?: boolean;
  aiPreview?: boolean;
  onChange: (next: boolean) => void;
  ariaLabel: string;
}

export const Toggle: React.FC<ToggleProps> = ({ checked, disabled, aiPreview, onChange, ariaLabel }) => (
  <button
    type="button"
    role="switch"
    aria-checked={checked || Boolean(aiPreview)}
    aria-label={ariaLabel}
    disabled={disabled}
    onClick={() => !disabled && onChange(!checked)}
    className={`toggle ${checked ? 'toggle--on' : ''} ${aiPreview ? 'toggle--ai-preview' : ''} ${disabled ? 'toggle--disabled' : ''}`}
  >
    <span className="toggle__knob" />
  </button>
);

export type ProgressState = 'empty' | 'in_progress' | 'complete' | 'error';

interface ProgressPillProps {
  filled: number;
  total: number;
  hasErrors: boolean;
  onClick?: () => void;
}

export const ProgressPill: React.FC<ProgressPillProps> = ({ filled, total, hasErrors, onClick }) => {
  const state: ProgressState = hasErrors
    ? 'error'
    : filled === 0
      ? 'empty'
      : filled >= total
        ? 'complete'
        : 'in_progress';
  const pct = Math.min(100, Math.round((filled / total) * 100));

  return (
    <button type="button" onClick={onClick} className={`progress-pill progress-pill--${state}`}>
      <span className="progress-pill__track">
        {pct > 0 && <span className="progress-pill__fill" style={{ width: `${pct}%` }} />}
      </span>
      <span className="t-mono">
        {hasErrors ? `${filled}/${total} (${total - filled} не заполнено)` : `${filled}/${total} обязательных`}
      </span>
    </button>
  );
};

interface SegmentedTabsProps<T extends string> {
  value: T;
  options: { id: T; label: string }[];
  onChange: (v: T) => void;
}

export function SegmentedTabs<T extends string>({ value, options, onChange }: SegmentedTabsProps<T>) {
  return (
    <div className="seg-tabs" role="tablist">
      {options.map((opt) => {
        const active = opt.id === value;
        return (
          <button
            key={opt.id}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(opt.id)}
            className={`seg-tabs__item ${active ? 'seg-tabs__item--active' : ''}`}
          >
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}
