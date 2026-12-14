// Types shared by the client (web view) and the server.

export type LayerStatus = 'waiting' | 'open' | 'locked';

export type IcebergStatus = 'running' | 'complete' | 'ended';

/** A comment that made it into the chart. */
export type Answer = {
  commentId: string;
  /** Plain-text version of the comment body (markdown removed). */
  text: string;
  score: number;
  createdAt: number;
  /** 'votes' = got in by upvotes, 'creator' = hand-picked by the creator or a mod. */
  chosenBy: 'votes' | 'creator';
};

/** A top-level comment on a layer's post that could go into the chart. */
export type Candidate = {
  commentId: string;
  text: string;
  score: number;
  createdAt: number;
};

export type Layer = {
  name: string;
  /** How many answers this layer holds. */
  slots: number;
  status: LayerStatus;
  postId: string | null;
  postUrl: string | null;
  opensAt: number | null;
  closesAt: number | null;
  answers: Answer[];
};

export type Iceberg = {
  id: string;
  version: 1;
  topic: string;
  creator: string;
  subredditName: string;
  createdAt: number;
  hoursPerLayer: number;
  layers: Layer[];
  /** Index of the layer being filled. Equals layers.length once every layer is locked. */
  current: number;
  status: IcebergStatus;
  finalPostId: string | null;
  finalPostUrl: string | null;
};

/** What kind of post the web view is running in. Stored per post. */
export type PostRef =
  | { kind: 'hub' }
  | { kind: 'layer'; icebergId: string; layer: number }
  | { kind: 'final'; icebergId: string };

export type IcebergSummary = {
  id: string;
  topic: string;
  status: IcebergStatus;
  layerCount: number;
  current: number;
  currentLayerName: string | null;
  closesAt: number | null;
  /** The post to open: the current layer's post, or the finished chart. */
  url: string | null;
};

export type HubState = {
  kind: 'hub';
  username: string | null;
  subredditName: string;
  icebergs: IcebergSummary[];
};

export type IcebergState = {
  kind: 'iceberg';
  username: string | null;
  /** True for the iceberg's creator and subreddit moderators. */
  canEdit: boolean;
  iceberg: Iceberg;
  /** Comments currently winning the open layer (not final until it locks). */
  leading: Candidate[];
  /** The layer this post asks about, or null on the finished-chart post. */
  focus: number | null;
};

export type MissingState = {
  kind: 'missing';
  username: string | null;
};

export type StateResponse = HubState | IcebergState | MissingState;

export type CreateLayerInput = {
  name: string;
  slots: number;
};

export type CreateRequest = {
  topic: string;
  hours: number;
  layers: CreateLayerInput[];
};

export type CreateResponse = {
  postId: string;
  url: string;
};

export type MeResponse = {
  username: string | null;
  canCreate: boolean;
  /** Why the user can't create right now, if they can't. */
  reason: string | null;
};

export type CommentDetail = {
  exists: boolean;
  author: string | null;
  score: number | null;
  text: string | null;
  url: string | null;
};

export type CandidatesResponse = {
  candidates: Candidate[];
};

export type AnswerRequest = {
  icebergId: string;
  layer: number;
  /** Position in the layer's answer list. Use answers.length to fill an empty slot. */
  slot: number;
  /** The comment to use, or null to clear the slot. */
  commentId: string | null;
};

export type IcebergActionRequest = {
  icebergId: string;
};

export type IcebergActionResponse = {
  iceberg: Iceberg;
};

export type ErrorResponse = {
  error: string;
};
