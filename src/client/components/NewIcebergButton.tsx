import type { MouseEvent as ReactMouseEvent } from 'react';
import { cx } from '../lib/format';

type NewIcebergButtonProps = {
  compact: boolean;
  onClick: (event: ReactMouseEvent) => void;
};

/** The small "start your own" button shown on every iceberg post. */
export const NewIcebergButton = ({
  compact,
  onClick,
}: NewIcebergButtonProps) => (
  <button
    type="button"
    onClick={onClick}
    className={cx(
      'inline-flex shrink-0 items-center gap-1.5 rounded-full bg-white font-semibold text-[#08305c] shadow-[0_1px_0_rgba(0,20,50,0.3)] hover:bg-[#eef7ff]',
      compact ? 'px-2.5 py-1 text-[12px]' : 'px-3.5 py-1.5 text-[13px]'
    )}
  >
    <svg viewBox="0 0 16 16" className="size-3.5" aria-hidden="true">
      <path
        d="M8 1.5 11.5 6H4.5zM3 8.5h10l-2 6H5z"
        fill="currentColor"
        opacity="0.9"
      />
    </svg>
    {compact ? 'New' : 'New iceberg'}
  </button>
);
