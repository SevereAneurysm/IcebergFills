import type { MouseEvent as ReactMouseEvent } from 'react';
import type { Answer, Candidate, Iceberg, Layer } from '../../shared/api';
import { firstLine } from '../../shared/iceberg';
import { useElementSize } from '../hooks/useElementSize';
import { cx } from '../lib/format';
import {
  bandBackground,
  iceOpacity,
  iceWidths,
  isAboveWater,
  wobble,
} from '../lib/ocean';

export type ChipItem =
  | { kind: 'answer'; answer: Answer; slot: number }
  | { kind: 'leading'; candidate: Candidate; rank: number }
  | { kind: 'empty'; slot: number; editable: boolean }
  | { kind: 'more'; hidden: number };

type ChartProps = {
  iceberg: Iceberg;
  leading: Candidate[];
  /** The layer this post is about (gets the highlight), or null. */
  focus: number | null;
  /** Inline posts squeeze everything into the post's fixed height. */
  compact: boolean;
  canEdit: boolean;
  onSelect: (
    layerIndex: number,
    item: ChipItem,
    event: ReactMouseEvent
  ) => void;
};

/** What to show in each layer: answers, the current leaders, or open slots. */
const itemsFor = (
  iceberg: Iceberg,
  layer: Layer,
  index: number,
  leading: Candidate[],
  canEdit: boolean
): ChipItem[] => {
  const items: ChipItem[] = [];
  const isFilling =
    iceberg.status === 'running' &&
    layer.status === 'open' &&
    index === iceberg.current;

  if (layer.status === 'locked') {
    layer.answers.forEach((answer, slot) =>
      items.push({ kind: 'answer', answer, slot })
    );
  } else if (isFilling) {
    leading.forEach((candidate, rank) =>
      items.push({ kind: 'leading', candidate, rank })
    );
  }

  const editable = canEdit && layer.status === 'locked';
  for (let slot = items.length; slot < layer.slots; slot++) {
    items.push({ kind: 'empty', slot, editable });
  }
  return items;
};

/** In the inline post, only show as many chips as fit; the rest become "+N". */
const fitItems = (items: ChipItem[], capacity: number): ChipItem[] => {
  if (items.length <= capacity) return items;
  const keep = Math.max(1, capacity - 1);
  const hidden = items.slice(keep).filter((item) => item.kind !== 'empty');
  if (hidden.length === 0) return items.slice(0, capacity);
  return [...items.slice(0, keep), { kind: 'more', hidden: hidden.length }];
};

const TIP_PATH =
  'M27,100 L30,88 L34,80 L37,69 L41,62 L44,52 L48,46 L51,33 L55,26 L58,31 L61,39 L65,47 L68,58 L71,73 L73,100 Z';
const TIP_SHADE_PATH =
  'M55,26 L58,31 L61,39 L65,47 L68,58 L71,73 L73,100 L61,100 L62,82 L59,60 L57,40 Z';

/** One horizontal slice of the iceberg, drawn to fill its band. */
const IceSlice = ({ index, count }: { index: number; count: number }) => {
  if (isAboveWater(index)) {
    return (
      <svg
        className="pointer-events-none absolute inset-0 h-full w-full"
        viewBox="0 0 100 100"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        <path d={TIP_PATH} fill="#f4fbff" />
        <path d={TIP_SHADE_PATH} fill="#c3def2" />
      </svg>
    );
  }

  const { top, bottom, depth } = iceWidths(index, count);
  const isBase = index === count - 1;
  const alpha = iceOpacity(depth);
  const w1 = wobble(index, 1);
  const w2 = wobble(index, 2);
  const w3 = wobble(index, 3);
  const w4 = wobble(index, 4);

  const leftAt = (width: number) => 50 - width / 2;
  const rightAt = (width: number) => 50 + width / 2;
  const mid1 = top * 0.62 + bottom * 0.38;
  const mid2 = top * 0.3 + bottom * 0.7;

  // Shapes run slightly past the band's top and bottom (-2 / 102) so
  // neighbouring slices overlap instead of leaving a hairline seam.
  const slope = (top - bottom) / 100;
  const topEdge = top + slope * 2;
  const bottomEdge = bottom - slope * 2;

  const left = isBase
    ? `M${leftAt(topEdge)},-2 L${leftAt(top * 0.94) + w1},30 L${leftAt(top * 0.8)},52 Q${leftAt(top * 0.7)},86 50,90`
    : `M${leftAt(topEdge)},-2 L${leftAt(mid1) + w1},33 L${leftAt(mid2) + w2},66 L${leftAt(bottomEdge)},102`;
  const right = isBase
    ? `M${rightAt(topEdge)},-2 L${rightAt(top * 0.94) + w3},30 L${rightAt(top * 0.8)},52 Q${rightAt(top * 0.7)},86 50,90`
    : `M${rightAt(topEdge)},-2 L${rightAt(mid1) + w3},33 L${rightAt(mid2) + w4},66 L${rightAt(bottomEdge)},102`;

  const outline = isBase
    ? `${left} Q${rightAt(top * 0.7)},86 ${rightAt(top * 0.8)},52 L${rightAt(top * 0.94) + w3},30 L${rightAt(topEdge)},-2 Z`
    : `${left} L${rightAt(bottomEdge)},102 L${rightAt(mid2) + w4},66 L${rightAt(mid1) + w3},33 L${rightAt(topEdge)},-2 Z`;

  const coreTop = top * 0.5;
  const coreBottom = isBase ? top * 0.3 : bottom * 0.5;
  const coreEnd = isBase ? 60 : 102;
  const core = `M${leftAt(coreTop) + 4},-2 L${leftAt(coreBottom) + 3},${coreEnd} L${rightAt(coreBottom) - 6},${coreEnd} L${rightAt(coreTop) - 2},-2 Z`;

  return (
    <svg
      className="pointer-events-none absolute inset-0 h-full w-full"
      viewBox="0 0 100 100"
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      <path d={outline} fill={`rgba(190, 228, 255, ${alpha})`} />
      <path d={core} fill={`rgba(255, 255, 255, ${alpha * 0.3})`} />
      {[left, right].map((edge) => (
        <path
          key={edge}
          d={edge}
          fill="none"
          stroke={`rgba(225, 244, 255, ${alpha + 0.12})`}
          strokeWidth="1"
          vectorEffect="non-scaling-stroke"
        />
      ))}
    </svg>
  );
};

const Waterline = () => (
  <svg
    className="pointer-events-none absolute inset-x-0 top-0 h-2 w-full"
    viewBox="0 0 100 4"
    preserveAspectRatio="none"
    aria-hidden="true"
  >
    <path
      d="M0,1.5 Q4,0 8,1.5 T16,1.5 T24,1.5 T32,1.5 T40,1.5 T48,1.5 T56,1.5 T64,1.5 T72,1.5 T80,1.5 T88,1.5 T96,1.5 T104,1.5"
      fill="none"
      stroke="rgba(255,255,255,0.75)"
      strokeWidth="1.25"
      vectorEffect="non-scaling-stroke"
    />
  </svg>
);

type ChipProps = {
  item: ChipItem;
  sky: boolean;
  compact: boolean;
  onClick: (event: ReactMouseEvent) => void;
};

const Chip = ({ item, sky, compact, onClick }: ChipProps) => {
  const size = compact
    ? 'h-[22px] px-2 text-[11.5px]'
    : 'min-h-8 px-3 py-1 text-[13.5px]';
  const width = compact ? 'max-w-[48%]' : 'max-w-full';
  const base = cx(
    'inline-flex min-w-0 items-center gap-1 rounded-full leading-none transition-colors',
    size,
    width
  );

  if (item.kind === 'answer') {
    return (
      <button
        type="button"
        onClick={onClick}
        className={cx(
          base,
          sky
            ? 'bg-white text-[#08305c] shadow-[0_1px_0_rgba(8,48,92,0.25)] hover:bg-[#eef7ff]'
            : 'bg-[#03142a]/75 text-white ring-1 ring-white/20 hover:bg-[#03142a]/90'
        )}
      >
        <span className="truncate">{firstLine(item.answer.text)}</span>
      </button>
    );
  }

  if (item.kind === 'leading') {
    return (
      <button
        type="button"
        onClick={onClick}
        title="Leading right now, not locked in yet"
        className={cx(
          base,
          'border border-dashed border-[#ffc857]',
          sky
            ? 'bg-[#fff6dc] text-[#4a3200] hover:bg-[#fff0c4]'
            : 'bg-[#ffc857]/15 text-[#fff4d6] hover:bg-[#ffc857]/25'
        )}
      >
        <span className="truncate">{firstLine(item.candidate.text)}</span>
        <span className="shrink-0 tabular-nums opacity-75">
          ▲{item.candidate.score}
        </span>
      </button>
    );
  }

  if (item.kind === 'more') {
    return (
      <button
        type="button"
        onClick={onClick}
        className={cx(
          base,
          'font-semibold',
          sky ? 'bg-[#08305c] text-white' : 'bg-white/90 text-[#08305c]'
        )}
      >
        +{item.hidden}
      </button>
    );
  }

  const quiet = sky
    ? 'border border-dashed border-[#08305c]/35 text-[#08305c]/55'
    : 'border border-dashed border-white/25 text-white/45';
  if (item.editable) {
    return (
      <button
        type="button"
        onClick={onClick}
        className={cx(base, quiet, 'hover:border-solid hover:text-white')}
        aria-label="Pick an answer for this slot"
      >
        + Pick
      </button>
    );
  }
  return (
    <span className={cx(base, quiet, 'justify-center')} aria-hidden="true">
      ?
    </span>
  );
};

export const IcebergChart = ({
  iceberg,
  leading,
  focus,
  compact,
  canEdit,
  onSelect,
}: ChartProps) => {
  const { ref, width, height } = useElementSize<HTMLDivElement>();
  const count = iceberg.layers.length;

  // How many chips fit in each band of the inline post.
  const bandHeight = height / Math.max(1, count);
  const rows = Math.min(3, Math.max(1, Math.floor((bandHeight - 22) / 25)));
  const perRow = Math.max(2, Math.floor((width - 24) / 112));
  const capacity = width > 0 ? rows * perRow : 4;

  return (
    <div ref={ref} className={cx('flex flex-col', compact && 'h-full')}>
      {iceberg.layers.map((layer, index) => {
        const sky = isAboveWater(index);
        const isFocus = focus === index;
        const isFilling =
          iceberg.status === 'running' &&
          layer.status === 'open' &&
          index === iceberg.current;
        const all = itemsFor(iceberg, layer, index, leading, canEdit);
        const items = compact ? fitItems(all, capacity) : all;

        return (
          <section
            key={index}
            aria-label={`Layer ${index + 1}: ${layer.name}`}
            className={cx(
              'relative isolate overflow-hidden',
              compact ? 'min-h-0 flex-1' : 'min-h-[96px]'
            )}
            style={{ background: bandBackground(index, count) }}
          >
            <IceSlice index={index} count={count} />
            {index === 1 ? <Waterline /> : null}
            {isFocus ? (
              <div
                className={cx(
                  'focus-ring pointer-events-none absolute inset-[3px] z-20 rounded-lg border-2',
                  sky ? 'border-[#e0a100]' : 'border-[#ffc857]'
                )}
              />
            ) : isFilling && focus !== null ? (
              <div className="pointer-events-none absolute inset-[3px] z-20 rounded-lg border border-dashed border-[#ffc857]/70" />
            ) : null}

            <div
              className={cx(
                'relative z-10 flex h-full flex-col',
                compact ? 'gap-1 px-3 py-1.5' : 'gap-2 px-4 py-3'
              )}
            >
              <div className="flex min-w-0 items-center gap-2">
                <span
                  className={cx(
                    'shrink-0 tabular-nums',
                    compact ? 'text-[11px]' : 'text-xs',
                    sky ? 'text-[#08305c]/60' : 'text-[#bfe0ff]/55'
                  )}
                >
                  {index + 1}
                </span>
                <h3
                  className={cx(
                    'min-w-0 truncate font-display font-semibold tracking-[-0.01em]',
                    compact ? 'text-[13px]' : 'text-[15.5px]',
                    sky
                      ? 'text-[#08305c]'
                      : 'text-[#e2f1ff] [text-shadow:0_1px_2px_rgba(0,10,30,0.6)]'
                  )}
                >
                  {layer.name}
                </h3>
                {isFilling ? (
                  <span
                    className={cx(
                      'shrink-0 rounded-full px-2 py-0.5 text-[10.5px] font-semibold',
                      sky
                        ? 'bg-[#08305c] text-[#ffe39b]'
                        : 'bg-[#ffc857] text-[#2b1d00]'
                    )}
                  >
                    Filling now
                  </span>
                ) : isFocus ? (
                  <span
                    className={cx(
                      'shrink-0 rounded-full px-2 py-0.5 text-[10.5px] font-semibold',
                      sky
                        ? 'bg-[#08305c] text-white'
                        : 'bg-white/90 text-[#08305c]'
                    )}
                  >
                    This post
                  </span>
                ) : null}
              </div>
              <div
                className={cx(
                  'flex min-w-0 flex-wrap',
                  compact ? 'gap-1' : 'gap-1.5'
                )}
              >
                {items.map((item) => (
                  <Chip
                    key={
                      item.kind === 'answer'
                        ? item.answer.commentId
                        : item.kind === 'leading'
                          ? item.candidate.commentId
                          : `${item.kind}-${item.kind === 'more' ? 'x' : item.slot}`
                    }
                    item={item}
                    sky={sky}
                    compact={compact}
                    onClick={(event) => onSelect(index, item, event)}
                  />
                ))}
              </div>
            </div>
          </section>
        );
      })}
    </div>
  );
};
