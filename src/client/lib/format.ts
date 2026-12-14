export const cx = (...classes: Array<string | false | null | undefined>) =>
  classes.filter(Boolean).join(' ');

/** "18h 12m", "2d 4h", "12m". */
export const formatTimeLeft = (ms: number): string => {
  const minutes = Math.max(0, Math.ceil(ms / 60000));
  if (minutes < 60) return `${minutes}m`;
  const hours = Math.floor(minutes / 60);
  if (hours < 48) return `${hours}h ${minutes % 60}m`;
  return `${Math.floor(hours / 24)}d ${hours % 24}h`;
};

export const plural = (count: number, word: string) =>
  `${count} ${word}${count === 1 ? '' : 's'}`;

/** Link to a comment when Reddit didn't give us one (e.g. it was deleted). */
export const commentUrlFallback = (
  postUrl: string | null,
  commentId: string
): string | null => {
  if (!postUrl) return null;
  const base = postUrl.endsWith('/') ? postUrl : `${postUrl}/`;
  return `${base}${commentId.replace(/^t1_/, '')}/`;
};
