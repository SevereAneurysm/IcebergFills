// Creating the app's posts. Every post is made by the app account; the
// web view credits the person who started the iceberg.

import { context, reddit } from '@devvit/web/server';
import type { Iceberg } from '../../shared/api';
import { finalTitle, formatHours, layerQuestion } from '../../shared/iceberg';
import { setPostRef } from './store';

export type CreatedPost = {
  id: string;
  url: string;
};

/** The welcome screen post. */
export const createHubPost = async (): Promise<CreatedPost> => {
  const subredditName = context.subredditName;
  const post = await reddit.submitCustomPost({
    subredditName,
    title: `Welcome to r/${subredditName}! Start an iceberg chart here`,
    postData: { kind: 'hub' },
    textFallback: {
      text:
        'This post is an interactive app. Open it on the Reddit website or app to start an iceberg chart: ' +
        'you choose a topic and layers, and the community fills each layer with the most upvoted comments.',
    },
  });
  await setPostRef(post.id, { kind: 'hub' });
  return { id: post.id, url: post.url };
};

/** One post per layer: "What in Formula 1 would belong in The Abyss?" */
export const createLayerPost = async (
  iceberg: Iceberg,
  layerIndex: number
): Promise<CreatedPost> => {
  const layer = iceberg.layers[layerIndex];
  if (!layer) throw new Error(`Layer ${layerIndex} does not exist`);

  const post = await reddit.submitCustomPost({
    subredditName: iceberg.subredditName,
    title: layerQuestion(iceberg.topic, layer.name),
    postData: { kind: 'layer', icebergId: iceberg.id, layer: layerIndex },
    textFallback: {
      text:
        `**${iceberg.topic} iceberg: layer ${layerIndex + 1} of ${iceberg.layers.length} (${layer.name})**\n\n` +
        `Reply with a top-level comment: what in ${iceberg.topic} belongs in ${layer.name}? ` +
        `After ${formatHours(iceberg.hoursPerLayer)}, the ${layer.slots} most upvoted comments are added to the chart ` +
        `and the next layer gets its own post.\n\nIceberg started by u/${iceberg.creator}.`,
    },
  });
  await setPostRef(post.id, {
    kind: 'layer',
    icebergId: iceberg.id,
    layer: layerIndex,
  });
  return { id: post.id, url: post.url };
};

/** The finished chart. */
export const createFinalPost = async (
  iceberg: Iceberg
): Promise<CreatedPost> => {
  const lines = iceberg.layers.map((layer, index) => {
    const answers = layer.answers.map((answer) =>
      (answer.text.split('\n')[0] ?? '').slice(0, 80)
    );
    return `${index + 1}. **${layer.name}**: ${answers.join(' · ') || '(empty)'}`;
  });

  const post = await reddit.submitCustomPost({
    subredditName: iceberg.subredditName,
    title: finalTitle(iceberg.topic),
    postData: { kind: 'final', icebergId: iceberg.id },
    textFallback: {
      text:
        `**The ${iceberg.topic} iceberg**, filled in by r/${iceberg.subredditName}. Started by u/${iceberg.creator}.\n\n` +
        lines.join('\n'),
    },
  });
  await setPostRef(post.id, { kind: 'final', icebergId: iceberg.id });
  return { id: post.id, url: post.url };
};
