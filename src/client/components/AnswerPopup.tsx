import { useEffect, useState } from 'react';
import type { CommentDetail } from '../../shared/api';
import { fetchComment } from '../lib/api';
import { commentUrlFallback, plural } from '../lib/format';
import { openUrl } from '../lib/navigation';
import { Modal, SheetButton } from './Modal';

export type PopupTarget = {
  layerIndex: number;
  layerName: string;
  slot: number;
  commentId: string;
  text: string;
  score: number;
  /** 'votes' | 'creator' for locked answers, 'leading' while voting is open. */
  source: 'votes' | 'creator' | 'leading';
  postUrl: string | null;
};

type AnswerPopupProps = {
  target: PopupTarget;
  canEdit: boolean;
  onClose: () => void;
  onReplace: () => void;
  onRemove: () => void;
};

const SOURCE_TEXT: Record<PopupTarget['source'], string> = {
  votes: 'Locked in by upvotes.',
  creator: 'Picked by the iceberg’s creator.',
  leading:
    'Leading right now. It isn’t locked in until the timer runs out, so upvotes can still change it.',
};

/** The full comment behind a truncated answer on the chart. */
export const AnswerPopup = ({
  target,
  canEdit,
  onClose,
  onReplace,
  onRemove,
}: AnswerPopupProps) => {
  const [detail, setDetail] = useState<CommentDetail | null>(null);

  useEffect(() => {
    let active = true;
    fetchComment(target.commentId)
      .then((result) => {
        if (active) setDetail(result);
      })
      .catch(() => {
        if (active)
          setDetail({
            exists: false,
            author: null,
            score: null,
            text: null,
            url: null,
          });
      });
    return () => {
      active = false;
    };
  }, [target.commentId]);

  const text = detail?.text ?? target.text;
  const url =
    detail?.url ?? commentUrlFallback(target.postUrl, target.commentId);
  const editable = canEdit && target.source !== 'leading';

  return (
    <Modal
      title={target.layerName}
      onClose={onClose}
      actions={
        <>
          {editable ? (
            <>
              <SheetButton variant="danger" onClick={onRemove}>
                Remove
              </SheetButton>
              <SheetButton onClick={onReplace}>Replace</SheetButton>
            </>
          ) : null}
          <SheetButton
            variant="primary"
            onClick={() => openUrl(url)}
            disabled={!url}
          >
            View comment
          </SheetButton>
        </>
      }
    >
      <p className="mb-3 text-[13px] text-[#9cc4ea]">
        {SOURCE_TEXT[target.source]}
      </p>
      <blockquote className="whitespace-pre-wrap break-words border-l-2 border-[#ffc857] pl-3 text-[15px] leading-relaxed text-white">
        {text}
      </blockquote>
      <p className="mt-3 text-[13px] text-white/60">
        {detail === null
          ? 'Loading comment…'
          : detail.exists
            ? `${detail.author ? `u/${detail.author}` : 'Deleted account'}, ${plural(detail.score ?? target.score, 'point')}`
            : 'This comment is no longer available.'}
      </p>
    </Modal>
  );
};
