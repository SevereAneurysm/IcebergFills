import { useCallback, useState } from 'react';
import type { MouseEvent as ReactMouseEvent } from 'react';
import { showShareSheet, showToast } from '@devvit/web/client';
import type { Iceberg, IcebergState } from '../../shared/api';
import { formatHours, layerQuestion } from '../../shared/iceberg';
import { useNow } from '../hooks/useNow';
import { extendLayer, lockNow, saveAnswer } from '../lib/api';
import { cx, formatTimeLeft, plural } from '../lib/format';
import { openCreator, openFullChart, openUrl } from '../lib/navigation';
import { SKY_HEADER } from '../lib/ocean';
import { AnswerPopup } from './AnswerPopup';
import type { PopupTarget } from './AnswerPopup';
import { CommentPicker } from './CommentPicker';
import { IcebergChart } from './IcebergChart';
import type { ChipItem } from './IcebergChart';
import { Modal, SheetButton } from './Modal';
import { NewIcebergButton } from './NewIcebergButton';

type IcebergScreenProps = {
  state: IcebergState;
  mode: 'inline' | 'expanded';
  onIceberg: (iceberg: Iceberg) => void;
  reload: () => Promise<void>;
};

const errorText = (error: unknown) =>
  error instanceof Error ? error.message : 'Something went wrong.';

/** The one-line status under the question: time left, or where to go next. */
const StatusLine = ({
  iceberg,
  focus,
  compact,
  now,
}: {
  iceberg: Iceberg;
  focus: number | null;
  compact: boolean;
  now: number;
}) => {
  const current = iceberg.layers[iceberg.current];
  const focused = focus === null ? null : iceberg.layers[focus];
  const linkClass =
    'font-semibold text-white underline decoration-[#ffc857] decoration-2 underline-offset-[3px] hover:text-[#ffe39b]';

  if (iceberg.status === 'ended') {
    return <>This iceberg was stopped early.</>;
  }

  if (focused === null) {
    return (
      <>
        Filled in by r/{iceberg.subredditName}. Started by u/{iceberg.creator}.
      </>
    );
  }

  if (focused?.status === 'open' && focus === iceberg.current) {
    const left = (focused.closesAt ?? now) - now;
    if (left <= 0) return <>Locking in the top comments now…</>;
    return (
      <>
        Locks in {formatTimeLeft(left)}. The top{' '}
        {plural(focused.slots, 'comment')} get in.
        {compact ? '' : ' Reply to this post to suggest an answer.'}
      </>
    );
  }

  if (iceberg.status === 'complete') {
    return (
      <>
        Locked in.{' '}
        <button
          type="button"
          className={linkClass}
          onClick={() => openUrl(iceberg.finalPostUrl)}
        >
          See the finished iceberg
        </button>
      </>
    );
  }

  if (current?.status === 'open') {
    return (
      <>
        Locked in. Now filling{' '}
        <button
          type="button"
          className={linkClass}
          onClick={() => openUrl(current.postUrl)}
        >
          {current.name}
        </button>
      </>
    );
  }

  return <>Locked in. The next layer is on its way.</>;
};

/** A layer post or the finished-chart post. */
export const IcebergScreen = ({
  state,
  mode,
  onIceberg,
  reload,
}: IcebergScreenProps) => {
  const { iceberg, leading, focus, canEdit, username } = state;
  const compact = mode === 'inline';
  const now = useNow();

  const [popup, setPopup] = useState<PopupTarget | null>(null);
  const [picker, setPicker] = useState<{ layer: number; slot: number } | null>(
    null
  );
  const [confirmLock, setConfirmLock] = useState(false);
  const [busy, setBusy] = useState(false);

  const focusedLayer = focus === null ? null : iceberg.layers[focus];
  const currentLayer = iceberg.layers[iceberg.current];
  const fillingOpen =
    iceberg.status === 'running' && currentLayer?.status === 'open';
  const question = focusedLayer
    ? layerQuestion(iceberg.topic, focusedLayer.name)
    : `The ${iceberg.topic} iceberg`;
  const position =
    focus === null
      ? 'finished'
      : `layer ${focus + 1} of ${iceberg.layers.length}`;

  const run = useCallback(
    async (action: () => Promise<{ iceberg: Iceberg }>, done: string) => {
      setBusy(true);
      try {
        const result = await action();
        onIceberg(result.iceberg);
        showToast({ text: done, appearance: 'success' });
        void reload();
        return true;
      } catch (error) {
        showToast(errorText(error));
        return false;
      } finally {
        setBusy(false);
      }
    },
    [onIceberg, reload]
  );

  const onSelect = (
    layerIndex: number,
    item: ChipItem,
    event: ReactMouseEvent
  ) => {
    const layer = iceberg.layers[layerIndex];
    if (!layer) return;
    if (item.kind === 'answer') {
      setPopup({
        layerIndex,
        layerName: layer.name,
        slot: item.slot,
        commentId: item.answer.commentId,
        text: item.answer.text,
        score: item.answer.score,
        source: item.answer.chosenBy,
        postUrl: layer.postUrl,
      });
    } else if (item.kind === 'leading') {
      setPopup({
        layerIndex,
        layerName: layer.name,
        slot: item.rank,
        commentId: item.candidate.commentId,
        text: item.candidate.text,
        score: item.candidate.score,
        source: 'leading',
        postUrl: layer.postUrl,
      });
    } else if (item.kind === 'empty' && item.editable) {
      setPicker({ layer: layerIndex, slot: item.slot });
    } else if (item.kind === 'more') {
      openFullChart(event);
    }
  };

  const pick = async (commentId: string) => {
    if (!picker) return;
    const ok = await run(
      () =>
        saveAnswer({
          icebergId: iceberg.id,
          layer: picker.layer,
          slot: picker.slot,
          commentId,
        }),
      'Answer updated'
    );
    if (ok) setPicker(null);
  };

  const remove = async () => {
    if (!popup) return;
    const target = popup;
    setPopup(null);
    await run(
      () =>
        saveAnswer({
          icebergId: iceberg.id,
          layer: target.layerIndex,
          slot: target.slot,
          commentId: null,
        }),
      'Answer removed'
    );
  };

  const header = (
    <header
      className={cx(
        'shrink-0 text-white',
        compact ? 'px-3.5 pb-2 pt-2.5' : 'px-4 pb-4 pt-4 sm:px-6'
      )}
      style={{
        background: `linear-gradient(to bottom, ${SKY_HEADER}, #3a8ad3)`,
      }}
    >
      <div className="flex items-center gap-2">
        <p
          className={cx(
            'min-w-0 flex-1 truncate text-white/85',
            compact ? 'text-[12px]' : 'text-[13px]'
          )}
        >
          {iceberg.topic} iceberg, {position}
        </p>
        {compact ? (
          <button
            type="button"
            onClick={openFullChart}
            className="shrink-0 rounded-full px-2.5 py-1 text-[12px] font-semibold text-white ring-1 ring-white/45 hover:bg-white/15"
          >
            {canEdit ? 'Manage' : 'Full view'}
          </button>
        ) : null}
        <NewIcebergButton
          compact={compact}
          onClick={(event) => openCreator(event, username)}
        />
      </div>
      <h1
        className={cx(
          'font-display font-bold tracking-[-0.02em] [text-wrap:balance]',
          compact
            ? 'mt-1 line-clamp-2 text-[19px] leading-[1.15]'
            : 'mt-2 text-[clamp(24px,6vw,34px)] leading-[1.08]'
        )}
      >
        {question}
      </h1>
      <p
        className={cx(
          'text-white/90',
          compact ? 'mt-1 truncate text-[12.5px]' : 'mt-2 text-[14.5px]'
        )}
      >
        <StatusLine
          iceberg={iceberg}
          focus={focus}
          compact={compact}
          now={now}
        />
      </p>
    </header>
  );

  const chart = (
    <IcebergChart
      iceberg={iceberg}
      leading={leading}
      focus={focus}
      compact={compact}
      canEdit={canEdit}
      onSelect={onSelect}
    />
  );

  const modals = (
    <>
      {popup ? (
        <AnswerPopup
          target={popup}
          canEdit={canEdit}
          onClose={() => setPopup(null)}
          onReplace={() => {
            setPicker({ layer: popup.layerIndex, slot: popup.slot });
            setPopup(null);
          }}
          onRemove={() => void remove()}
        />
      ) : null}
      {picker ? (
        <CommentPicker
          iceberg={iceberg}
          layerIndex={picker.layer}
          busy={busy}
          onPick={(commentId) => void pick(commentId)}
          onClose={() => setPicker(null)}
        />
      ) : null}
      {confirmLock && currentLayer ? (
        <Modal
          title={`Lock in ${currentLayer.name} now?`}
          onClose={() => setConfirmLock(false)}
          actions={
            <>
              <SheetButton onClick={() => setConfirmLock(false)}>
                Keep voting
              </SheetButton>
              <SheetButton
                variant="primary"
                disabled={busy}
                onClick={() => {
                  setConfirmLock(false);
                  void run(() => lockNow(iceberg.id), 'Layer locked in');
                }}
              >
                Lock in now
              </SheetButton>
            </>
          }
        >
          <p className="text-[14.5px] leading-relaxed text-white/85">
            The top {plural(currentLayer.slots, 'comment')} go into the chart
            and the next layer’s post goes up straight away. You can still swap
            answers afterwards.
          </p>
        </Modal>
      ) : null}
    </>
  );

  if (compact) {
    return (
      <div className="flex h-full flex-col overflow-hidden bg-[#071a33]">
        {header}
        <div className="min-h-0 flex-1">{chart}</div>
        {modals}
      </div>
    );
  }

  return (
    <div className="min-h-full bg-[#020a17]">
      {header}
      {chart}
      <footer className="space-y-4 px-4 pb-10 pt-6 text-[14px] leading-relaxed text-[#b7d3ee] sm:px-6">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-[13px]">
          <span className="inline-flex items-center gap-2">
            <span className="h-4 w-8 rounded-full bg-[#03142a] ring-1 ring-white/30" />
            Locked in
          </span>
          <span className="inline-flex items-center gap-2">
            <span className="h-4 w-8 rounded-full border border-dashed border-[#ffc857] bg-[#ffc857]/15" />
            Leading right now
          </span>
        </div>
        <p className="max-w-[60ch]">
          Every layer gets its own post. Reply to it with a top-level comment;
          after {formatHours(iceberg.hoursPerLayer)} the most upvoted comments
          are locked into the layer and the next layer’s post goes up. Tap any
          answer to read the full comment.
        </p>
        <p className="text-white/55">Started by u/{iceberg.creator}.</p>

        {canEdit && fillingOpen ? (
          <div className="rounded-xl bg-white/[0.04] p-3 ring-1 ring-white/10">
            <p className="text-[13px] text-white/70">
              Creator controls for {currentLayer?.name}
            </p>
            <div className="mt-2 flex flex-wrap gap-2">
              <SheetButton
                variant="primary"
                disabled={busy}
                onClick={() => setConfirmLock(true)}
              >
                Lock in now
              </SheetButton>
              <SheetButton
                disabled={busy}
                onClick={() =>
                  void run(() => extendLayer(iceberg.id), 'Added 12 hours')
                }
              >
                Add 12 hours
              </SheetButton>
            </div>
          </div>
        ) : canEdit ? (
          <p className="text-[13px] text-white/55">
            You can swap or remove any locked-in answer by tapping it.
          </p>
        ) : null}

        <button
          type="button"
          onClick={() =>
            void showShareSheet({ title: question, text: question })
          }
          className="rounded-full px-4 py-2 text-sm font-semibold text-white ring-1 ring-white/25 hover:bg-white/10"
        >
          Share this post
        </button>
      </footer>
      {modals}
    </div>
  );
};
