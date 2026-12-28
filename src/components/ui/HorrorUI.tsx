import React from 'react';
import { AlertCircle, Diamond, Loader2, X, Zap } from 'lucide-react';

interface HorrorModalShellProps {
  ariaLabel: string;
  title: string;
  subtitle?: string;
  maxWidthClass?: string;
  headerRight?: React.ReactNode;
  onClose: () => void;
  children: React.ReactNode;
}

export const HorrorModalShell: React.FC<HorrorModalShellProps> = ({
  ariaLabel,
  title,
  subtitle,
  maxWidthClass = 'max-w-3xl',
  headerRight,
  onClose,
  children,
}) => (
  <div
    role="dialog"
    aria-modal="true"
    aria-label={ariaLabel}
    onClick={(e) => {
      if (e.target === e.currentTarget) onClose();
    }}
    className="fixed inset-0 flex items-center justify-center bg-black/86 p-2.5 sm:p-5"
    style={{ zIndex: 'var(--z-modal)' }}
  >
    <div
      className={`flex max-h-[92dvh] w-full ${maxWidthClass} flex-col overflow-hidden border border-[#94a3b8]/20 bg-[#0b0e13]`}
    >
      <div className="flex items-center justify-between gap-2 border-b border-white/10 bg-[#080a0e] px-3 py-2 sm:gap-3 sm:px-5 sm:py-3 [@media(max-height:620px)]:px-3 [@media(max-height:620px)]:py-2">
        <div className="min-w-0">
          <h2 className="truncate font-display text-sm font-semibold tracking-[0.12em] text-[#eceef2] uppercase sm:text-lg [@media(max-height:620px)]:text-sm">
            {title}
          </h2>
          {subtitle && (
            <p className="mt-0.5 truncate text-[10px] text-[#9aa3b2] sm:text-[11px]">{subtitle}</p>
          )}
        </div>
        <div className="flex shrink-0 items-center gap-2">
          {headerRight}
          <button
            type="button"
            onClick={onClose}
            aria-label={`Close ${title}`}
            className="flex h-8 w-8 items-center justify-center border border-white/14 bg-[#12161e] text-[#cbd5e1] transition-colors hover:border-[#b82929]/70 hover:text-white sm:h-10 sm:w-10 [@media(max-height:620px)]:h-8 [@media(max-height:620px)]:w-8"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>
      {children}
    </div>
  </div>
);

interface HorrorButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'steel' | 'ghost' | 'danger';
  loading?: boolean;
}

export const HorrorButton: React.FC<HorrorButtonProps> = ({
  variant = 'steel',
  loading = false,
  disabled,
  className = '',
  children,
  ...rest
}) => {
  const styles = {
    primary:
      'border border-[#d63c3c]/65 bg-[#9b2121] text-white hover:bg-[#b82929] disabled:opacity-45',
    steel:
      'border border-[#94a3b8]/24 bg-[#141922] text-[#eceef2] hover:border-[#94a3b8]/55 hover:bg-[#1b222e] disabled:opacity-45',
    ghost:
      'border border-white/12 bg-transparent text-[#cbd5e1] hover:border-white/30 hover:text-white disabled:opacity-45',
    danger:
      'border border-red-500/40 bg-[#200d0d] text-red-200 hover:border-red-400 hover:bg-[#2c1212] disabled:opacity-45',
  }[variant];

  return (
    <button
      {...rest}
      disabled={disabled || loading}
      className={`inline-flex min-h-[38px] items-center justify-center gap-1.5 whitespace-nowrap px-3.5 py-2 text-xs font-semibold tracking-wider uppercase transition-colors ${styles} ${className}`}
    >
      {loading && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
      {children}
    </button>
  );
};

export const HorrorTabButton: React.FC<{
  active: boolean;
  onClick: () => void;
  icon?: React.ReactNode;
  children: React.ReactNode;
}> = ({ active, onClick, icon, children }) => (
  <button
    type="button"
    onClick={onClick}
    className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap border px-3 py-1.5 text-[11px] font-semibold tracking-wider uppercase transition-colors ${
      active
        ? 'border-[#b82929]/75 bg-[#1b1214] text-[#eceef2]'
        : 'border-transparent bg-transparent text-[#9aa3b2] hover:border-white/12 hover:text-[#eceef2]'
    }`}
  >
    {icon}
    <span>{children}</span>
  </button>
);

export const HorrorStatTile: React.FC<{
  label: string;
  value: string | number;
  tone?: 'default' | 'crimson' | 'steel' | 'muted';
}> = ({ label, value, tone = 'default' }) => {
  const valueClass =
    tone === 'crimson'
      ? 'text-[#e05858]'
      : tone === 'steel'
        ? 'text-[#cbd5e1]'
        : tone === 'muted'
          ? 'text-[#9aa3b2]'
          : 'text-[#eceef2]';
  return (
    <div className="border border-white/10 bg-[#0e1218] px-3 py-2 text-center font-mono-num">
      <div className="text-[10px] font-medium tracking-wider text-[#7c8798] uppercase">{label}</div>
      <div className={`mt-0.5 text-base font-semibold tabular-nums ${valueClass}`}>{value}</div>
    </div>
  );
};

export const HorrorStatusBanner: React.FC<{
  kind: 'error' | 'success' | 'info';
  message: string;
  onDismiss?: () => void;
}> = ({ kind, message, onDismiss }) => {
  const palette =
    kind === 'error'
      ? 'border-red-500/45 bg-[#1e0d0d] text-red-200'
      : kind === 'success'
        ? 'border-[#94a3b8]/35 bg-[#101816] text-[#d1e7dd]'
        : 'border-[#94a3b8]/28 bg-[#11161f] text-[#cbd5e1]';
  return (
    <div className={`flex items-center justify-between gap-2 border px-3 py-2 text-xs ${palette}`}>
      <span className="flex items-center gap-2">
        {kind === 'error' && <AlertCircle className="h-3.5 w-3.5 shrink-0" />}
        <span>{message}</span>
      </span>
      {onDismiss && (
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss message"
          className="text-current opacity-70 hover:opacity-100"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      )}
    </div>
  );
};

export const HorrorEmptyState: React.FC<{
  icon?: React.ReactNode;
  title: string;
  description: string;
  action?: React.ReactNode;
}> = ({ icon, title, description, action }) => (
  <div className="flex flex-col items-center justify-center border border-dashed border-white/14 bg-[#0d1015] px-5 py-8 text-center">
    {icon && <div className="mb-2.5 text-[#687385]">{icon}</div>}
    <h3 className="text-sm font-semibold text-[#eceef2]">{title}</h3>
    <p className="mt-1 max-w-sm text-xs text-[#9aa3b2]">{description}</p>
    {action && <div className="mt-4">{action}</div>}
  </div>
);

export const HorrorCurrencyBadge: React.FC<{
  currency: 'diamonds' | 'ghost_cores';
  amount: number;
}> = ({ currency, amount }) => (
  <span
    className={`inline-flex items-center gap-1.5 border px-2.5 py-1 font-mono-num text-xs font-semibold tabular-nums ${
      currency === 'diamonds'
        ? 'border-[#e2e8f0]/20 bg-[#10151d] text-[#e2e8f0]'
        : 'border-[#47c1d6]/30 bg-[#0b171c] text-[#9ee8f3]'
    }`}
  >
    {currency === 'diamonds' ? (
      <Diamond className="h-3.5 w-3.5 text-[#e2e8f0]" />
    ) : (
      <Zap className="h-3.5 w-3.5 text-[#47c1d6]" />
    )}
    {amount}
  </span>
);
