import { useEffect, useState } from 'react';
import type { Candidate, Iceberg } from '../../shared/api';
import { fetchCandidates } from '../lib/api';
import { cx, plural } from '../lib/format';
import { Modal } from './Modal';

type CommentPickerProps = {
  iceberg: Iceberg;
  layerIndex: number;
  busy: boolean;
  onPick: (commentId: string) => void;
  onClose: () => void;
};

/**
 * For the creator: choose any top-level comment from this layer's post.
 * Only real comments can go in, so the chart always reflects the thread.
 */
export const CommentPicker = ({
  iceberg,
  layerIndex,
  busy,
  onPick,
  onClose,
}: CommentPickerProps) => {
  const [candidates, setCandidates] = useState<Candidate[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const layer = iceberg.layers[layerIndex];

  useEffect(() => {
    let active = true;
    fetchCandidates(iceberg.id, layerIndex)
      .then((result) => {
        if (active) setCandidates(result.candidates);
      })
      .catch((reason: unknown) => {
        if (active)
          setError(
            reason instanceof Error
              ? reason.message
              : 'Could not load comments.'
          );
      });
    return () => {
      active = false;
    };
  }, [iceberg.id, layerIndex]);

  const used = new Set(
    iceberg.layers.flatMap((each) =>
      each.answers.map((answer) => answer.commentId)
    )
  );

  return (
    <Modal
      title={`Pick an answer for ${layer?.name ?? 'this layer'}`}
      onClose={onClose}
    >
      <p className="mb-3 text-[13px] text-[#9cc4ea]">
        Choose from the top-level comments on this layer’s post.
      </p>
      {error ? (
        <p className="py-6 text-center text-sm text-[#ff9b8a]">{error}</p>
      ) : candidates === null ? (
        <p className="py-6 text-center text-sm text-white/60">
          Loading comments…
        </p>
      ) : candidates.length === 0 ? (
        <p className="py-6 text-center text-sm text-white/60">
          Nobody has commented on this layer’s post yet.
        </p>
      ) : (
        <ul className="divide-y divide-white/10">
          {candidates.map((candidate) => {
            const inChart = used.has(candidate.commentId);
            return (
              <li
                key={candidate.commentId}
                className="flex items-start gap-3 py-2.5"
              >
                <div className="min-w-0 flex-1">
                  <p className="line-clamp-3 whitespace-pre-wrap break-words text-[14px] leading-snug text-white">
                    {candidate.text}
                  </p>
                  <p className="mt-1 text-xs text-white/50">
                    {plural(candidate.score, 'point')}
                  </p>
                </div>
                <button
                  type="button"
                  disabled={inChart || busy}
                  onClick={() => onPick(candidate.commentId)}
                  className={cx(
                    'shrink-0 rounded-full px-3 py-1.5 text-[13px] font-semibold',
                    inChart
                      ? 'text-white/40'
                      : 'bg-[#ffc857] text-[#2b1d00] hover:bg-[#ffd47a] disabled:opacity-50'
                  )}
                >
                  {inChart ? 'On chart' : 'Use'}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </Modal>
  );
};
