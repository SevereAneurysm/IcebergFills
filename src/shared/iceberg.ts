// Rules, defaults and text helpers shared by the client and the server.

import type { CreateRequest, Iceberg } from './api';

export const LIMITS = {
  minLayers: 3,
  maxLayers: 8,
  defaultLayers: 6,
  minSlots: 1,
  maxSlots: 8,
  defaultSlots: 3,
  topicMin: 2,
  topicMax: 60,
  layerNameMax: 40,
  hourOptions: [1, 3, 6, 12, 24, 48, 72],
  defaultHours: 24,
  /** The most a creator can push a layer's deadline out to, from now. */
  maxExtendHours: 72,
  extendStepHours: 12,
} as const;

/** Default layer names for each possible layer count, top to bottom. */
const DEFAULT_NAMES: Record<number, string[]> = {
  3: ['The Tip of the Iceberg', 'Below the Surface', 'The Abyss'],
  4: [
    'Common Knowledge',
    'The Tip of the Iceberg',
    'The Bottom of the Iceberg',
    'The Abyss',
  ],
  5: [
    'Common Knowledge',
    'The Tip of the Iceberg',
    'The Deep End',
    'The Bottom of the Iceberg',
    'The Abyss',
  ],
  6: [
    'Common Knowledge',
    'The Tip of the Iceberg',
    'Just Below the Surface',
    'The Deep End',
    'The Bottom of the Iceberg',
    'The Abyss',
  ],
  7: [
    'Common Knowledge',
    'The Tip of the Iceberg',
    'Just Below the Surface',
    'Getting Murky',
    'The Deep End',
    'The Bottom of the Iceberg',
    'The Abyss',
  ],
  8: [
    'Common Knowledge',
    'The Tip of the Iceberg',
    'Just Below the Surface',
    'Getting Murky',
    'The Deep End',
    'Where the Light Fades',
    'The Bottom of the Iceberg',
    'The Abyss',
  ],
};

export const defaultLayerNames = (count: number): string[] => {
  const names = DEFAULT_NAMES[count];
  if (names) return [...names];
  return Array.from({ length: count }, (_, i) => `Layer ${i + 1}`);
};

/** "What in Formula 1 would belong in The Tip of the Iceberg?" */
export const layerQuestion = (topic: string, layerName: string): string =>
  `What in ${topic} would belong in ${layerName}?`;

export const finalTitle = (topic: string): string =>
  `The ${topic} iceberg is complete!`;

export const formatHours = (hours: number): string => {
  if (hours < 24) return `${hours} hour${hours === 1 ? '' : 's'}`;
  const days = hours / 24;
  return Number.isInteger(days)
    ? `${days} day${days === 1 ? '' : 's'}`
    : `${hours} hours`;
};

/** Collapse whitespace into a single line and cap the length. */
export const cleanSingleLine = (value: string, max: number): string =>
  value.replace(/\s+/g, ' ').trim().slice(0, max);

const LINK_PATTERN = /(https?:\/\/|www\.)\S+/i;

type Validation =
  { ok: true; value: CreateRequest } | { ok: false; error: string };

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/** Check a create request from the client. Never trust what the client sends. */
export const validateCreateRequest = (input: unknown): Validation => {
  if (!isRecord(input)) return { ok: false, error: 'Missing iceberg details.' };

  const topic =
    typeof input.topic === 'string'
      ? cleanSingleLine(input.topic, LIMITS.topicMax)
      : '';
  if (topic.length < LIMITS.topicMin) {
    return { ok: false, error: 'Give your iceberg a topic.' };
  }
  if (LINK_PATTERN.test(topic)) {
    return { ok: false, error: 'Topics cannot contain links.' };
  }

  const hours = typeof input.hours === 'number' ? input.hours : NaN;
  const allowedHours: readonly number[] = LIMITS.hourOptions;
  if (!allowedHours.includes(hours)) {
    return { ok: false, error: 'Pick how long each layer stays open.' };
  }

  if (!Array.isArray(input.layers)) {
    return { ok: false, error: 'Add some layers.' };
  }
  const rawLayers: unknown[] = input.layers;
  if (
    rawLayers.length < LIMITS.minLayers ||
    rawLayers.length > LIMITS.maxLayers
  ) {
    return {
      ok: false,
      error: `Icebergs need ${LIMITS.minLayers} to ${LIMITS.maxLayers} layers.`,
    };
  }

  const layers: CreateRequest['layers'] = [];
  for (const [index, raw] of rawLayers.entries()) {
    if (!isRecord(raw)) return { ok: false, error: 'A layer is malformed.' };
    const name =
      typeof raw.name === 'string'
        ? cleanSingleLine(raw.name, LIMITS.layerNameMax)
        : '';
    if (!name) return { ok: false, error: `Layer ${index + 1} needs a name.` };
    if (LINK_PATTERN.test(name)) {
      return { ok: false, error: 'Layer names cannot contain links.' };
    }
    const slots = typeof raw.slots === 'number' ? Math.round(raw.slots) : NaN;
    if (
      !Number.isFinite(slots) ||
      slots < LIMITS.minSlots ||
      slots > LIMITS.maxSlots
    ) {
      return {
        ok: false,
        error: `Each layer holds ${LIMITS.minSlots} to ${LIMITS.maxSlots} answers.`,
      };
    }
    layers.push({ name, slots });
  }

  return { ok: true, value: { topic, hours, layers } };
};

/**
 * Turn a Reddit comment body (markdown) into readable plain text.
 * Keeps line breaks so the popup can show paragraphs.
 */
export const toPlainText = (markdown: string): string =>
  markdown
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&#x200B;/gi, '')
    .replace(/```[\s\S]*?```/g, (block) => block.replace(/```/g, ''))
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/>!(.*?)!</g, '$1')
    .replace(/^\s{0,3}#{1,6}\s+/gm, '')
    .replace(/^\s*>\s?/gm, '')
    .replace(/^\s*[-*+]\s+/gm, '• ')
    .replace(/(\*\*|__|~~|`)/g, '')
    .replace(/(^|\s)[*_]([^*_\n]+)[*_](?=\s|$|[.,!?])/g, '$1$2')
    .replace(/\\([\\`*_{}[\]()#+\-.!>])/g, '$1')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();

/** The first non-empty line of an answer: what shows on the chart. */
export const firstLine = (text: string): string => {
  const line = text.split('\n').find((part) => part.trim().length > 0);
  return (line ?? text).trim();
};

/** Used to stop the same answer appearing twice in one iceberg. */
export const normalizeAnswer = (text: string): string =>
  firstLine(text)
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();

export const totalAnswers = (iceberg: Iceberg): number =>
  iceberg.layers.reduce((sum, layer) => sum + layer.answers.length, 0);
