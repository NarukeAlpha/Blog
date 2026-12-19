import type {
  AiResearchPublishResult,
  BookmarkPublishResult,
  PostPublishResult,
  SaveStudioEnvironmentSettingsPayload,
  SaveStudioSettingsPayload,
  StudioAiResearchRecord,
  StudioAiResearchUpdatePayload,
  StudioBookmarkRecord,
  StudioBookmarkUpdatePayload,
  StudioBootstrap,
  StudioBridge,
  StudioDeletePayload,
  StudioEnvironment,
  StudioEnvironmentSettings,
  StudioPostRecord,
  StudioPostUpdatePayload,
  StudioSettings,
  StudioStatus
} from "@shared/types";
import { vi } from "vitest";

function createEnvironmentSettings(overrides: Partial<StudioEnvironmentSettings> = {}): StudioEnvironmentSettings {
  return {
    convexUrl: "https://demo.convex.cloud",
    convexSiteUrl: "https://demo.convex.site",
    publicSiteUrl: "https://blog.example.com",
    deployKeyConfigured: true,
    ...overrides
  };
}

type StudioSettingsOverrides = Omit<Partial<StudioSettings>, "environments"> & {
  environments?: Partial<Record<StudioEnvironment, Partial<StudioEnvironmentSettings>>>;
};

export function createStudioSettings(overrides: StudioSettingsOverrides = {}): StudioSettings {
  const { environments: environmentOverrides, ...restOverrides } = overrides;
  const baseEnvironments = {
    dev: createEnvironmentSettings({
      convexUrl: "https://dev.demo.convex.cloud",
      convexSiteUrl: "https://dev.demo.convex.site",
      publicSiteUrl: "https://dev.blog.example.com"
    }),
    prod: createEnvironmentSettings()
  };

  return {
    selectedEnvironment: "prod",
    environments: {
      dev: {
        ...baseEnvironments.dev,
        ...environmentOverrides?.dev
      },
      prod: {
        ...baseEnvironments.prod,
        ...environmentOverrides?.prod
      }
    },
    opencodeCommand: "opencode",
    opencodeBaseUrl: "http://127.0.0.1:4096",
    opencodeProviderId: "openai",
    opencodeModelId: "gpt-4",
    ...restOverrides
  };
}

export function createStudioStatus(overrides: Partial<StudioStatus> = {}): StudioStatus {
  return {
    activeEnvironment: "prod",
    appPath: "/Applications/NarukeAlpha",
    userDataDir: "/Users/test/Library/Application Support/NarukeAlpha",
    thumbnailsDir: "/Users/test/Library/Application Support/NarukeAlpha/cache/thumbnails",
    convexUrl: "https://demo.convex.cloud",
    convexSiteUrl: "https://demo.convex.site",
    publicSiteUrl: "https://blog.example.com",
    convexConfigured: true,
    convexReachable: true,
    deployKeyConfigured: true,
    opencodeConfigured: true,
    opencodeReady: true,
    postCount: 3,
    bookmarkCount: 2,
    aiResearchCount: 1,
    overview: {
      postCount: 3,
      bookmarkCount: 2,
      aiResearchCount: 1,
      latestPosts: [
        {
          slug: "latest-post",
          title: "Latest Post",
          excerpt: "Latest excerpt",
          publishedAt: Date.UTC(2026, 0, 5),
          readingTimeMinutes: 4
        }
      ],
      latestBookmarks: [
        {
          url: "https://example.com/bookmark",
          title: "Latest Bookmark",
          description: "Latest bookmark description",
          source: "Example",
          thumbnailUrl: "",
          addedAt: Date.UTC(2026, 0, 6)
        }
      ]
    },
    overviewError: null,
    ...overrides
  };
}

export function createStudioBookmark(overrides: Partial<StudioBookmarkRecord> = {}): StudioBookmarkRecord {
  return {
    id: "bookmark-1",
    url: "https://example.com/bookmark",
    title: "Latest Bookmark",
    description: "Latest bookmark description",
    source: "Example",
    thumbnailUrl: "",
    note: "",
    addedAt: Date.UTC(2026, 0, 6),
    thumbnailSourceUrl: "",
    thumbnailStorageId: null,
    ...overrides
  };
}

export function createStudioPost(overrides: Partial<StudioPostRecord> = {}): StudioPostRecord {
  return {
    id: "post-1",
    slug: "latest-post",
    title: "Latest Post",
    body: "Latest body",
    excerpt: "Latest excerpt",
    publishedAt: Date.UTC(2026, 0, 5),
    readingTimeMinutes: 4,
    ...overrides
  };
}

export function createStudioAiResearch(overrides: Partial<StudioAiResearchRecord> = {}): StudioAiResearchRecord {
  return {
    id: "research-1",
    slug: "local-stack",
    title: "Local Inference Stack",
    body: "Research findings",
    model: "openai/gpt-5.4",
    prompt: "Compare local inference runtimes",
    excerpt: "Research findings",
    publishedAt: Date.UTC(2026, 0, 7),
    readingTimeMinutes: 3,
    ...overrides
  };
}

function applySettingsPayload(current: StudioSettings, payload: SaveStudioSettingsPayload): StudioSettings {
  const clearDeployKeys = new Set(payload.clearDeployKeys ?? []);

  return {
    selectedEnvironment: payload.selectedEnvironment ?? current.selectedEnvironment,
    environments: {
      dev: applyEnvironmentPatch(current.environments.dev, payload.environments?.dev, clearDeployKeys, "dev"),
      prod: applyEnvironmentPatch(current.environments.prod, payload.environments?.prod, clearDeployKeys, "prod")
    },
    opencodeCommand: payload.opencodeCommand ?? current.opencodeCommand,
    opencodeBaseUrl: payload.opencodeBaseUrl ?? current.opencodeBaseUrl,
    opencodeProviderId: payload.opencodeProviderId ?? current.opencodeProviderId,
    opencodeModelId: payload.opencodeModelId ?? current.opencodeModelId
  };
}

function applyEnvironmentPatch(
  current: StudioEnvironmentSettings,
  patch: SaveStudioEnvironmentSettingsPayload | undefined,
  clearDeployKeys: Set<StudioEnvironment>,
  environment: StudioEnvironment
): StudioEnvironmentSettings {
  return {
    convexUrl: patch?.convexUrl ?? current.convexUrl,
    convexSiteUrl: patch?.convexSiteUrl ?? current.convexSiteUrl,
    publicSiteUrl: patch?.publicSiteUrl ?? current.publicSiteUrl,
    deployKeyConfigured: clearDeployKeys.has(environment) ? false : patch?.deployKey ? true : current.deployKeyConfigured
  };
}

export function createBootstrap(overrides: Partial<StudioBootstrap> = {}): StudioBootstrap {
  const settings = overrides.settings ?? createStudioSettings();
  const status = overrides.status ?? createStudioStatus();

  return {
    settings,
    status
  };
}

export function createStudioBridge(overrides: Partial<StudioBridge> = {}): StudioBridge {
  let bootstrap = createBootstrap();
  let studioPosts = [createStudioPost()];
  let studioAiResearch = [createStudioAiResearch()];
  let studioBookmarks = [
    createStudioBookmark(),
    createStudioBookmark({
      id: "bookmark-2",
      url: "https://example.com/another-bookmark",
      title: "Another Bookmark",
      description: "Another bookmark description",
      source: "Another Example",
      addedAt: Date.UTC(2026, 0, 4),
      note: "Second bookmark note",
      thumbnailSourceUrl: "https://example.com/another-bookmark.png",
      thumbnailStorageId: "storage-id",
      thumbnailUrl: "https://cdn.example.com/another-bookmark.png"
    })
  ];
  const postResult: PostPublishResult = {
    ok: true,
    post: {
      slug: "latest-post",
      title: "Latest Post",
      body: "Body",
      excerpt: "Excerpt",
      publishedAt: Date.UTC(2026, 0, 5),
      readingTimeMinutes: 4
    }
  };

  const saveSettings = vi.fn(async (payload: SaveStudioSettingsPayload) => {
    const settings = applySettingsPayload(bootstrap.settings, payload);
    const activeSettings = settings.environments[settings.selectedEnvironment];

    bootstrap = {
      settings,
      status: {
        ...bootstrap.status,
        activeEnvironment: settings.selectedEnvironment,
        convexUrl: activeSettings.convexUrl || null,
        convexSiteUrl: activeSettings.convexSiteUrl || null,
        publicSiteUrl: activeSettings.publicSiteUrl || null,
        deployKeyConfigured: activeSettings.deployKeyConfigured,
        opencodeConfigured: Boolean(settings.opencodeCommand),
        opencodeReady: Boolean(settings.opencodeCommand)
      }
    };

    return bootstrap;
  });

  return {
    platform: process.platform,
    getBootstrap: vi.fn(async () => bootstrap),
    getStatus: vi.fn(async () => bootstrap.status),
    saveSettings,
    listPosts: vi.fn(async () => studioPosts.map((post) => ({ ...post }))),
    publishPost: vi.fn(async () => postResult),
    updatePost: vi.fn(async (payload: StudioPostUpdatePayload) => {
      const existing = studioPosts.find((post) => post.id === payload.id);
      const updatedPost = createStudioPost({
        ...(existing || {}),
        ...payload
      });
      studioPosts = studioPosts.map((post) => (post.id === payload.id ? updatedPost : post));
      return updatedPost;
    }),
    deletePost: vi.fn(async (payload: StudioDeletePayload) => {
      studioPosts = studioPosts.filter((post) => post.id !== payload.id);
      return { ok: true, id: payload.id };
    }),
    listAiResearch: vi.fn(async () => studioAiResearch.map((entry) => ({ ...entry }))),
    publishAiResearch: vi.fn(async (payload) => {
      const entry = createStudioAiResearch({
        id: `research-${studioAiResearch.length + 1}`,
        slug: `research-${studioAiResearch.length + 1}`,
        ...payload
      });
      studioAiResearch = [entry, ...studioAiResearch];
      const result: AiResearchPublishResult = { ok: true, entry };
      return result;
    }),
    updateAiResearch: vi.fn(async (payload: StudioAiResearchUpdatePayload) => {
      const existing = studioAiResearch.find((entry) => entry.id === payload.id);
      const updatedEntry = createStudioAiResearch({
        ...(existing || {}),
        ...payload
      });
      studioAiResearch = studioAiResearch.map((entry) => (entry.id === payload.id ? updatedEntry : entry));
      return updatedEntry;
    }),
    deleteAiResearch: vi.fn(async (payload: StudioDeletePayload) => {
      studioAiResearch = studioAiResearch.filter((entry) => entry.id !== payload.id);
      return { ok: true, id: payload.id };
    }),
    publishBookmark: vi.fn(async (payload) => {
      const bookmark = createStudioBookmark({
        id: `bookmark-${studioBookmarks.length + 1}`,
        url: payload.url,
        title: "Saved Bookmark",
        description: "Saved bookmark description",
        source: "Example",
        note: payload.note,
        addedAt: Date.UTC(2026, 0, 7)
      });
      const bookmarkResult: BookmarkPublishResult = {
        ok: true,
        bookmark,
        thumbnailCachePath: null
      };

      studioBookmarks = [bookmark, ...studioBookmarks];
      return bookmarkResult;
    }),
    listBookmarks: vi.fn(async () => studioBookmarks.map((bookmark) => ({ ...bookmark }))),
    updateBookmark: vi.fn(async (payload: StudioBookmarkUpdatePayload) => {
      const existing = studioBookmarks.find((bookmark) => bookmark.id === payload.id);
      const updatedBookmark = createStudioBookmark({
        ...(existing || {}),
        ...payload,
        thumbnailStorageId: existing?.thumbnailStorageId ?? null,
        thumbnailUrl: payload.thumbnailSourceUrl || existing?.thumbnailUrl || ""
      });

      studioBookmarks = studioBookmarks.map((bookmark) => bookmark.id === payload.id ? updatedBookmark : bookmark);
      return updatedBookmark;
    }),
    deleteBookmark: vi.fn(async (payload: StudioDeletePayload) => {
      studioBookmarks = studioBookmarks.filter((bookmark) => bookmark.id !== payload.id);
      return { ok: true, id: payload.id };
    }),
    openExternal: vi.fn(async () => {}),
    isWindowFocused: vi.fn(async () => true),
    ...overrides
  };
}
