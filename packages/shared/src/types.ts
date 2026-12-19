export const IPC_CHANNELS = {
  GET_BOOTSTRAP: "studio:get-bootstrap",
  GET_STATUS: "studio:get-status",
  SAVE_SETTINGS: "studio:save-settings",
  LIST_POSTS: "studio:list-posts",
  PUBLISH_POST: "studio:publish-post",
  UPDATE_POST: "studio:update-post",
  DELETE_POST: "studio:delete-post",
  LIST_AI_RESEARCH: "studio:list-ai-research",
  PUBLISH_AI_RESEARCH: "studio:publish-ai-research",
  UPDATE_AI_RESEARCH: "studio:update-ai-research",
  DELETE_AI_RESEARCH: "studio:delete-ai-research",
  PUBLISH_BOOKMARK: "studio:publish-bookmark",
  LIST_BOOKMARKS: "studio:list-bookmarks",
  UPDATE_BOOKMARK: "studio:update-bookmark",
  DELETE_BOOKMARK: "studio:delete-bookmark",
  OPEN_EXTERNAL: "studio:open-external",
  WINDOW_VISIBILITY: "studio:window-visibility"
} as const;

export type StudioEnvironment = "dev" | "prod";

export interface StudioEnvironmentSettings {
  convexUrl: string;
  convexSiteUrl: string;
  publicSiteUrl: string;
  deployKeyConfigured: boolean;
}

export interface StudioSettings {
  selectedEnvironment: StudioEnvironment;
  environments: Record<StudioEnvironment, StudioEnvironmentSettings>;
  opencodeCommand: string;
  opencodeBaseUrl: string;
  opencodeProviderId: string;
  opencodeModelId: string;
}

export interface SaveStudioEnvironmentSettingsPayload {
  convexUrl?: string;
  convexSiteUrl?: string;
  publicSiteUrl?: string;
  deployKey?: string;
}

export interface SaveStudioSettingsPayload {
  selectedEnvironment?: StudioEnvironment;
  environments?: Partial<Record<StudioEnvironment, SaveStudioEnvironmentSettingsPayload>>;
  clearDeployKeys?: StudioEnvironment[];
  opencodeCommand?: string;
  opencodeBaseUrl?: string;
  opencodeProviderId?: string;
  opencodeModelId?: string;
}

export interface StudioStatus {
  activeEnvironment: StudioEnvironment;
  appPath: string;
  userDataDir: string;
  thumbnailsDir: string;
  convexUrl: string | null;
  convexSiteUrl: string | null;
  publicSiteUrl: string | null;
  convexConfigured: boolean;
  convexReachable: boolean;
  deployKeyConfigured: boolean;
  opencodeConfigured: boolean;
  opencodeReady: boolean;
  postCount: number | null;
  bookmarkCount: number | null;
  aiResearchCount?: number | null;
  overview: SiteOverview | null;
  overviewError: string | null;
}

export interface StudioBootstrap {
  settings: StudioSettings;
  status: StudioStatus;
}

export interface PostRecord {
  slug: string;
  title: string;
  body: string;
  excerpt: string;
  publishedAt: number;
  readingTimeMinutes: number;
}

export interface StudioPostRecord extends PostRecord {
  id: string;
}

export interface PostSummaryRecord {
  slug: string;
  title: string;
  excerpt: string;
  publishedAt: number;
  readingTimeMinutes: number;
}

export interface AiResearchSummaryRecord {
  slug: string;
  title: string;
  model: string;
  excerpt: string;
  publishedAt: number;
  readingTimeMinutes: number;
}

export interface AiResearchRecord extends AiResearchSummaryRecord {
  body: string;
  prompt: string;
}

export interface StudioAiResearchRecord extends AiResearchRecord {
  id: string;
}

export interface PublicBookmarkRecord {
  url: string;
  title: string;
  description: string;
  source: string;
  thumbnailUrl: string;
  addedAt: number;
}

export interface StudioBookmarkRecord extends PublicBookmarkRecord {
  id: string;
  note: string;
  thumbnailSourceUrl: string;
  thumbnailStorageId: string | null;
}

export type BookmarkRecord = StudioBookmarkRecord;

export interface SiteCounts {
  postCount: number;
  bookmarkCount: number;
  aiResearchCount?: number;
}

export interface SiteOverview extends SiteCounts {
  latestPosts: PostSummaryRecord[];
  latestBookmarks: PublicBookmarkRecord[];
}

export interface PostPublishPayload {
  title: string;
  body: string;
}

export interface StudioPostUpdatePayload {
  id: string;
  title: string;
  body: string;
  publishedAt: number;
}

export interface AiResearchPublishPayload {
  title: string;
  body: string;
  model: string;
  prompt: string;
}

export interface StudioAiResearchUpdatePayload {
  id: string;
  title: string;
  body: string;
  model: string;
  prompt: string;
  publishedAt: number;
}

export interface StudioDeletePayload {
  id: string;
}

export interface StudioDeleteResult {
  ok: boolean;
  id: string;
}

export interface BookmarkPublishPayload {
  url: string;
  note: string;
  manual?: { title: string; description: string };
}

export interface StudioBookmarkUpdatePayload {
  id: string;
  url: string;
  title: string;
  description: string;
  source: string;
  note: string;
  addedAt: number;
  thumbnailSourceUrl: string;
}

export interface StudioBookmarkPublishRequest extends BookmarkPublishPayload {
  title: string;
  description: string;
  source: string;
  thumbnailSourceUrl?: string;
}

export interface StudioErrorResponse {
  error: string;
}

export interface PostPublishResult {
  ok: boolean;
  post: PostRecord;
}

export interface AiResearchPublishResult {
  ok: boolean;
  entry: AiResearchRecord;
}

export interface BookmarkPublishResult {
  ok: boolean;
  bookmark: StudioBookmarkRecord;
  thumbnailCachePath?: string | null;
}

export interface StudioBridge {
  platform: string;
  getBootstrap: () => Promise<StudioBootstrap>;
  getStatus: () => Promise<StudioStatus>;
  saveSettings: (payload: SaveStudioSettingsPayload) => Promise<StudioBootstrap>;
  listPosts: () => Promise<StudioPostRecord[]>;
  publishPost: (payload: PostPublishPayload) => Promise<PostPublishResult>;
  updatePost: (payload: StudioPostUpdatePayload) => Promise<StudioPostRecord>;
  deletePost: (payload: StudioDeletePayload) => Promise<StudioDeleteResult>;
  listAiResearch: () => Promise<StudioAiResearchRecord[]>;
  publishAiResearch: (payload: AiResearchPublishPayload) => Promise<AiResearchPublishResult>;
  updateAiResearch: (payload: StudioAiResearchUpdatePayload) => Promise<StudioAiResearchRecord>;
  deleteAiResearch: (payload: StudioDeletePayload) => Promise<StudioDeleteResult>;
  publishBookmark: (payload: BookmarkPublishPayload) => Promise<BookmarkPublishResult>;
  listBookmarks: () => Promise<StudioBookmarkRecord[]>;
  updateBookmark: (payload: StudioBookmarkUpdatePayload) => Promise<StudioBookmarkRecord>;
  deleteBookmark: (payload: StudioDeletePayload) => Promise<StudioDeleteResult>;
  openExternal: (url: string) => Promise<void>;
  isWindowFocused: () => Promise<boolean>;
}

export interface OpencodeServerStatus {
  endpoint: string;
  startedByApp: boolean;
}

export interface BookmarkResearchResult extends OpencodeServerStatus {
  title: string;
  description: string;
  source: string;
  thumbnailUrl: string;
}
