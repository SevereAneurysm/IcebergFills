import { useEffect, useState } from 'react';
import type { MouseEvent as ReactMouseEvent } from 'react';
import {
  exitExpandedMode,
  navigateTo,
  showLoginPrompt,
  showToast,
} from '@devvit/web/client';
import type { MeResponse } from '../../shared/api';
import {
  LIMITS,
  defaultLayerNames,
  formatHours,
  layerQuestion,
  validateCreateRequest,
} from '../../shared/iceberg';
import { fetchMe, postIceberg } from '../lib/api';
import { cx, plural } from '../lib/format';
import { bandBackground, isAboveWater } from '../lib/ocean';

type LayerDraft = {
  name: string;
  slots: number;
  /** True once the creator types in the name, so we stop replacing it. */
  edited: boolean;
};

const makeLayers = (count: number, previous: LayerDraft[] = []): LayerDraft[] =>
  defaultLayerNames(count).map((name, index) => {
    const old = previous[index];
    return old?.edited
      ? old
      : { name, slots: old?.slots ?? LIMITS.defaultSlots, edited: false };
  });

const hourLabel = (hours: number) =>
  hours < 24 ? `${hours}h` : `${hours / 24} day${hours === 24 ? '' : 's'}`;

type StepperProps = {
  value: number;
  min: number;
  max: number;
  label: string;
  onChange: (value: number) => void;
  sky?: boolean | undefined;
};

const Stepper = ({ value, min, max, label, onChange, sky }: StepperProps) => {
  const button = cx(
    'grid size-8 place-items-center rounded-full text-lg leading-none disabled:opacity-30',
    sky
      ? 'text-[#08305c] ring-1 ring-[#08305c]/30 hover:bg-white/50'
      : 'text-white ring-1 ring-white/30 hover:bg-white/10'
  );
  return (
    <div className="inline-flex shrink-0 items-center gap-1.5">
      <button
        type="button"
        className={button}
        disabled={value <= min}
        onClick={() => onChange(value - 1)}
        aria-label={`Fewer ${label}`}
      >
        −
      </button>
      <span
        className={cx(
          'min-w-[3.6em] text-center text-[13px] tabular-nums',
          sky ? 'text-[#08305c]' : 'text-white/90'
        )}
        aria-live="polite"
      >
        {plural(value, label.replace(/s$/, ''))}
      </span>
      <button
        type="button"
        className={button}
        disabled={value >= max}
        onClick={() => onChange(value + 1)}
        aria-label={`More ${label}`}
      >
        +
      </button>
    </div>
  );
};

/** The "create an iceberg" screen. The layer list is drawn as the iceberg. */
export const Creator = () => {
  const [me, setMe] = useState<MeResponse | null>(null);
  const [topic, setTopic] = useState('');
  const [layers, setLayers] = useState<LayerDraft[]>(() =>
    makeLayers(LIMITS.defaultLayers)
  );
  const [hours, setHours] = useState<number>(LIMITS.defaultHours);
  const [error, setError] = useState<string | null>(null);
  const [posting, setPosting] = useState(false);

  useEffect(() => {
    fetchMe()
      .then(setMe)
      .catch(() =>
        setMe({
          username: null,
          canCreate: false,
          reason: 'Could not check your account. Try reopening this screen.',
        })
      );
  }, []);

  const setCount = (count: number) =>
    setLayers((old) => makeLayers(count, old));

  const updateLayer = (index: number, change: Partial<LayerDraft>) =>
    setLayers((old) =>
      old.map((layer, i) => (i === index ? { ...layer, ...change } : layer))
    );

  const request = {
    topic,
    hours,
    layers: layers.map(({ name, slots }) => ({ name, slots })),
  };
  const previewTopic = topic.trim() || 'Formula 1';
  const firstName = layers[0]?.name.trim() || 'the first layer';
  const totalHours = hours * layers.length;

  const submit = async () => {
    const parsed = validateCreateRequest(request);
    if (!parsed.ok) {
      setError(parsed.error);
      return;
    }
    setError(null);
    setPosting(true);
    try {
      const result = await postIceberg(parsed.value);
      showToast({ text: 'Iceberg posted', appearance: 'success' });
      navigateTo(result.url);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not post.');
      setPosting(false);
    }
  };

  const cancel = (event: ReactMouseEvent) => {
    try {
      exitExpandedMode(event.nativeEvent);
    } catch {
      showToast('Close this screen to cancel.');
    }
  };

  return (
    <main className="min-h-full bg-[#020a17] text-white">
      <div className="mx-auto max-w-xl">
        <header
          className="px-5 pb-5 pt-6"
          style={{ background: 'linear-gradient(to bottom, #2f7cc6, #3a8ad3)' }}
        >
          <h1 className="font-display text-[34px] font-extrabold leading-none tracking-[-0.03em]">
            Start an iceberg
          </h1>
          <p className="mt-2 max-w-[44ch] text-[15px] leading-snug text-white/90">
            Choose a topic and name the layers. Each layer gets its own post,
            and the most upvoted comments fill it in.
          </p>

          <label
            className="mt-5 block text-[13px] font-semibold"
            htmlFor="topic"
          >
            What’s the iceberg about?
          </label>
          <input
            id="topic"
            value={topic}
            maxLength={LIMITS.topicMax}
            onChange={(event) => setTopic(event.target.value)}
            placeholder="Formula 1"
            autoComplete="off"
            className="mt-1.5 w-full rounded-xl bg-white px-3.5 py-3 text-[16px] text-[#062042] placeholder:text-[#062042]/40 focus:outline-none focus:ring-4 focus:ring-[#ffc857]/70"
          />
          <p className="mt-2 text-[13px] text-white/85">
            First post: “{layerQuestion(previewTopic, firstName)}”
          </p>
        </header>

        <section aria-labelledby="layers-heading">
          <div className="flex items-center justify-between gap-3 bg-[#a4d6f3] px-5 pb-2 pt-3 text-[#08305c]">
            <h2
              id="layers-heading"
              className="font-display text-[17px] font-bold"
            >
              Layers, top to bottom
            </h2>
            <Stepper
              sky
              value={layers.length}
              min={LIMITS.minLayers}
              max={LIMITS.maxLayers}
              label="layers"
              onChange={setCount}
            />
          </div>
          <ol>
            {layers.map((layer, index) => {
              const sky = isAboveWater(index);
              return (
                <li
                  key={index}
                  className="px-5 py-3"
                  style={{ background: bandBackground(index, layers.length) }}
                >
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
                    <span
                      className={cx(
                        'w-4 text-[12px] tabular-nums',
                        sky ? 'text-[#08305c]/60' : 'text-white/50'
                      )}
                    >
                      {index + 1}
                    </span>
                    <input
                      aria-label={`Layer ${index + 1} name`}
                      value={layer.name}
                      maxLength={LIMITS.layerNameMax}
                      onChange={(event) =>
                        updateLayer(index, {
                          name: event.target.value,
                          edited: true,
                        })
                      }
                      className={cx(
                        'min-w-0 flex-1 basis-[calc(100%-1.75rem)] rounded-lg px-3 py-2 font-display text-[16px] font-semibold focus:outline-none focus:ring-2 focus:ring-[#ffc857] sm:basis-0',
                        sky
                          ? 'bg-white/80 text-[#08305c]'
                          : 'bg-[#020a17]/45 text-white ring-1 ring-white/15'
                      )}
                    />
                    <div className="ml-auto">
                      <Stepper
                        sky={sky}
                        value={layer.slots}
                        min={LIMITS.minSlots}
                        max={LIMITS.maxSlots}
                        label="answers"
                        onChange={(slots) => updateLayer(index, { slots })}
                      />
                    </div>
                  </div>
                </li>
              );
            })}
          </ol>
        </section>

        <section className="px-5 pt-6" aria-labelledby="timing-heading">
          <h2
            id="timing-heading"
            className="font-display text-[17px] font-bold"
          >
            Each layer stays open for
          </h2>
          <div className="mt-2 flex flex-wrap gap-1.5" role="radiogroup">
            {LIMITS.hourOptions.map((option) => (
              <button
                key={option}
                type="button"
                role="radio"
                aria-checked={hours === option}
                onClick={() => setHours(option)}
                className={cx(
                  'rounded-full px-3.5 py-1.5 text-[14px] font-semibold',
                  hours === option
                    ? 'bg-[#ffc857] text-[#2b1d00]'
                    : 'text-white/85 ring-1 ring-white/25 hover:bg-white/10'
                )}
              >
                {hourLabel(option)}
              </button>
            ))}
          </div>
          <p className="mt-3 text-[14px] leading-relaxed text-[#b7d3ee]">
            The first layer’s post goes up as soon as you post. When its time
            runs out, the top comments lock in and the next layer gets its own
            post. All {layers.length} layers take about{' '}
            {formatHours(totalHours)}. Posts are made by the app and credit you
            as the creator.
          </p>
        </section>

        <footer className="sticky bottom-0 mt-6 border-t border-white/10 bg-[#020a17]/95 px-5 pb-5 pt-3 backdrop-blur">
          {me && !me.canCreate && me.reason ? (
            <p className="mb-2 text-[14px] text-[#ffe39b]">{me.reason}</p>
          ) : null}
          {error ? (
            <p className="mb-2 text-[14px] text-[#ff9b8a]">{error}</p>
          ) : null}
          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={cancel}
              className="rounded-full px-4 py-2.5 text-[15px] font-semibold text-white/80 hover:bg-white/10"
            >
              Cancel
            </button>
            {me && !me.username ? (
              <button
                type="button"
                onClick={() => showLoginPrompt()}
                className="rounded-full bg-white px-5 py-2.5 font-display text-[16px] font-bold text-[#062042]"
              >
                Log in
              </button>
            ) : (
              <button
                type="button"
                disabled={posting || !me?.canCreate}
                onClick={() => void submit()}
                className="rounded-full bg-[#ffc857] px-5 py-2.5 font-display text-[16px] font-bold text-[#2b1d00] hover:bg-[#ffd47a] disabled:opacity-50"
              >
                {posting ? 'Posting…' : 'Post iceberg'}
              </button>
            )}
          </div>
        </footer>
      </div>
    </main>
  );
};
