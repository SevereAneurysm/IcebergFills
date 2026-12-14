import { useEffect, useId, useRef } from 'react';
import type { ReactNode } from 'react';

type ModalProps = {
  title: string;
  onClose: () => void;
  children: ReactNode;
  /** Buttons along the bottom. */
  actions?: ReactNode | undefined;
};

/**
 * A sheet that slides up over the post. Used for the full answer, the
 * comment picker and confirmations. Closes on Escape or a tap outside.
 */
export const Modal = ({ title, onClose, children, actions }: ModalProps) => {
  const titleId = useId();
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    closeRef.current?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div
      className="sheet-backdrop fixed inset-0 z-50 flex items-end justify-center bg-[#020914]/70 sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="sheet flex max-h-[92%] w-full max-w-lg flex-col overflow-hidden rounded-t-2xl border-t border-white/15 bg-[#0a2445] text-[#eaf4ff] shadow-2xl sm:rounded-2xl sm:border"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex items-start gap-3 px-4 pb-2 pt-3.5">
          <h2
            id={titleId}
            className="min-w-0 flex-1 font-display text-[17px] font-semibold leading-snug"
          >
            {title}
          </h2>
          <button
            ref={closeRef}
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="-mr-1 grid size-8 shrink-0 place-items-center rounded-full text-white/70 hover:bg-white/10 hover:text-white"
          >
            <svg viewBox="0 0 20 20" className="size-4" aria-hidden="true">
              <path
                d="M5 5l10 10M15 5L5 15"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
              />
            </svg>
          </button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-3">
          {children}
        </div>
        {actions ? (
          <div className="flex flex-wrap justify-end gap-2 border-t border-white/10 px-4 py-3">
            {actions}
          </div>
        ) : null}
      </div>
    </div>
  );
};

type ButtonProps = {
  children: ReactNode;
  onClick: () => void;
  variant?: 'primary' | 'quiet' | 'danger' | undefined;
  disabled?: boolean | undefined;
};

export const SheetButton = ({
  children,
  onClick,
  variant = 'quiet',
  disabled = false,
}: ButtonProps) => (
  <button
    type="button"
    onClick={onClick}
    disabled={disabled}
    className={
      variant === 'primary'
        ? 'rounded-full bg-[#ffc857] px-4 py-2 text-sm font-semibold text-[#2b1d00] hover:bg-[#ffd47a] disabled:opacity-50'
        : variant === 'danger'
          ? 'rounded-full px-4 py-2 text-sm font-semibold text-[#ff9b8a] hover:bg-[#ff9b8a]/10 disabled:opacity-50'
          : 'rounded-full px-4 py-2 text-sm font-semibold text-white/85 ring-1 ring-white/20 hover:bg-white/10 disabled:opacity-50'
    }
  >
    {children}
  </button>
);
