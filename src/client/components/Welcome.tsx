import type { HubState, IcebergSummary } from '../../shared/api';
import { useNow } from '../hooks/useNow';
import { cx, formatTimeLeft } from '../lib/format';
import { openCreator, openUrl } from '../lib/navigation';

type WelcomeProps = {
  state: HubState;
  compact: boolean;
};

const describe = (iceberg: IcebergSummary, now: number): string => {
  if (iceberg.status === 'complete') return 'Finished';
  const layer = `Layer ${iceberg.current + 1} of ${iceberg.layerCount}: ${iceberg.currentLayerName ?? ''}`;
  if (iceberg.closesAt === null) return layer;
  return `${layer}, ${formatTimeLeft(iceberg.closesAt - now)} left`;
};

/**
 * The welcome screen: greeting in the sky, the iceberg photo, and the
 * create button plus live icebergs down in the water.
 * Narrow screens put the photo behind everything; wider ones give it a column.
 */
export const Welcome = ({ state, compact }: WelcomeProps) => {
  const now = useNow();
  const { username, icebergs } = state;
  const shown = icebergs.slice(0, compact ? 3 : 4);

  return (
    <div className="relative h-full min-h-[460px] overflow-hidden bg-[#020a17] text-white min-[520px]:bg-[linear-gradient(to_bottom,#0450b6_0%,#2a8de0_28%,#022a5e_28.6%,#020a17_78%)]">
      <div className="absolute inset-x-0 top-0 h-40 bg-[linear-gradient(to_bottom,#0349ae,#0b5fc2)] min-[520px]:hidden" />
      <img
        src="/iceberg.jpg"
        alt=""
        className="absolute inset-x-0 bottom-0 top-[56px] h-[calc(100%-56px)] w-full object-cover object-top [mask-image:linear-gradient(to_bottom,transparent,#000_56px)] min-[520px]:left-auto min-[520px]:top-0 min-[520px]:h-full min-[520px]:w-[46%] min-[520px]:[mask-image:linear-gradient(to_right,transparent,#000_30%)]"
      />
      <div className="absolute inset-0 bg-[linear-gradient(to_bottom,transparent_46%,rgba(2,10,23,0.82)_66%,#020a17_100%)]" />

      <div className="relative flex h-full flex-col px-5 pb-4 pt-4 min-[520px]:max-w-[60%]">
        <p className="text-[13px] text-white/85">r/{state.subredditName}</p>
        <h1 className="mt-0.5 break-words font-display text-[clamp(28px,7.6vw,42px)] font-extrabold min-[520px]:text-[clamp(26px,4.6vw,38px)] leading-[0.98] tracking-[-0.03em] [text-shadow:0_2px_12px_rgba(0,25,60,0.5)]">
          {username ? `Welcome, u/${username}!` : 'Welcome!'}
        </h1>
        <p className="mt-2 max-w-[34ch] text-[14px] leading-snug text-white/90 [text-shadow:0_1px_4px_rgba(0,25,60,0.6)]">
          Pick a topic and name the layers. The most upvoted comments fill them
          in, one post at a time.
        </p>

        <div className="mt-auto">
          <button
            type="button"
            onClick={(event) => openCreator(event, username)}
            className="inline-flex items-center gap-2 rounded-full bg-white px-5 py-3 font-display text-[16px] font-bold text-[#062042] shadow-[0_6px_24px_rgba(120,200,255,0.25)] hover:bg-[#eef7ff]"
          >
            <svg viewBox="0 0 16 16" className="size-4" aria-hidden="true">
              <path
                d="M8 1.5 11.5 6H4.5zM3 8.5h10l-2 6H5z"
                fill="currentColor"
              />
            </svg>
            {username ? 'Create an iceberg' : 'Log in to create an iceberg'}
          </button>

          <div className="mt-4">
            <h2 className="text-[13px] font-semibold text-[#9cc4ea]">
              {shown.some((iceberg) => iceberg.status === 'running')
                ? 'Filling now'
                : 'Recent icebergs'}
            </h2>
            {shown.length === 0 ? (
              <p className="mt-1 text-[14px] text-white/65">
                No icebergs yet. Yours could be the first.
              </p>
            ) : (
              <ul className="mt-1 divide-y divide-white/10 border-y border-white/10">
                {shown.map((iceberg, index) => (
                  <li
                    key={iceberg.id}
                    className={cx(
                      compact && index >= 2 && 'max-[519px]:hidden'
                    )}
                  >
                    <button
                      type="button"
                      disabled={!iceberg.url}
                      onClick={() => openUrl(iceberg.url)}
                      className="flex w-full items-center gap-3 py-2 text-left hover:bg-white/[0.04] disabled:opacity-60"
                    >
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-display text-[15px] font-semibold">
                          {iceberg.topic}
                        </span>
                        <span
                          className={cx(
                            'block truncate text-[12.5px]',
                            iceberg.status === 'running'
                              ? 'text-[#ffe39b]'
                              : 'text-white/55'
                          )}
                        >
                          {describe(iceberg, now)}
                        </span>
                      </span>
                      <svg
                        viewBox="0 0 16 16"
                        className="size-4 shrink-0 text-white/50"
                        aria-hidden="true"
                      >
                        <path
                          d="M6 3l5 5-5 5"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="1.8"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                      </svg>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
