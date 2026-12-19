import { ConvexHttpClient } from "convex/browser";

import { api } from "@convex/_generated/api";
import type {
  AiResearchPublishPayload,
  AiResearchRecord,
  PostPublishPayload,
  PostRecord,
  PostSummaryRecord,
  PublicBookmarkRecord,
  SiteCounts,
  SiteOverview,
  StudioAiResearchRecord,
  StudioAiResearchUpdatePayload,
  StudioBookmarkPublishRequest,
  StudioBookmarkRecord,
  StudioBookmarkUpdatePayload,
  StudioDeletePayload,
  StudioDeleteResult,
  StudioErrorResponse,
  StudioPostRecord,
  StudioPostUpdatePayload
} from "@shared/types";
import { isRecord } from "@shared/lib";
import { getActiveStudioRuntimeSettings } from "./settings";

let client: ConvexHttpClient | null = null;
let clientUrl = "";

function readRequiredString(value: Record<string, unknown>, key: string, context: string) {
  const entry = value[key];

  if (typeof entry !== "string") {
    throw new Error(`Studio ${context} returned an invalid response.`);
  }

  return entry;
}

function readRequiredNumber(value: Record<string, unknown>, key: string, context: string) {
  const entry = value[key];

  if (typeof entry !== "number") {
    throw new Error(`Studio ${context} returned an invalid response.`);
  }

  return entry;
}

function readNullableString(value: Record<string, unknown>, key: string, context: string) {
  const entry = value[key];

  if (entry === null) {
    return null;
  }

  if (typeof entry !== "string") {
    throw new Error(`Studio ${context} returned an invalid response.`);
  }

  return entry;
}

function parseStudioErrorResponse(value: unknown): StudioErrorResponse | null {
  if (!isRecord(value) || typeof value.error !== "string") {
    return null;
  }

  return { error: value.error };
}

function parsePostSummaryRecord(value: unknown): PostSummaryRecord {
  if (!isRecord(value)) {
    throw new Error("Studio site overview returned an invalid response.");
  }

  return {
    slug: readRequiredString(value, "slug", "site overview"),
    title: readRequiredString(value, "title", "site overview"),
    excerpt: readRequiredString(value, "excerpt", "site overview"),
    publishedAt: readRequiredNumber(value, "publishedAt", "site overview"),
    readingTimeMinutes: readRequiredNumber(value, "readingTimeMinutes", "site overview")
  };
}

function parsePublicBookmarkRecord(value: unknown, context: string): PublicBookmarkRecord {
  if (!isRecord(value)) {
    throw new Error(`Studio ${context} returned an invalid response.`);
  }

  return {
    url: readRequiredString(value, "url", context),
    title: readRequiredString(value, "title", context),
    description: readRequiredString(value, "description", context),
    source: readRequiredString(value, "source", context),
    thumbnailUrl: readRequiredString(value, "thumbnailUrl", context),
    addedAt: readRequiredNumber(value, "addedAt", context)
  };
}

function parseStudioBookmarkRecord(value: unknown, context: string): StudioBookmarkRecord {
  if (!isRecord(value)) {
    throw new Error(`Studio ${context} returned an invalid response.`);
  }

  return {
    id: readRequiredString(value, "id", context),
    ...parsePublicBookmarkRecord(value, context),
    note: readRequiredString(value, "note", context),
    thumbnailSourceUrl: readRequiredString(value, "thumbnailSourceUrl", context),
    thumbnailStorageId: readNullableString(value, "thumbnailStorageId", context)
  };
}

function parseSiteOverview(value: unknown): SiteOverview {
  if (!isRecord(value) || !Array.isArray(value.latestPosts) || !Array.isArray(value.latestBookmarks)) {
    throw new Error("Studio site overview returned an invalid response.");
  }

  return {
    postCount: readRequiredNumber(value, "postCount", "site overview"),
    bookmarkCount: readRequiredNumber(value, "bookmarkCount", "site overview"),
    ...(typeof value.aiResearchCount === "number" ? { aiResearchCount: value.aiResearchCount } : {}),
    latestPosts: value.latestPosts.map((entry) => parsePostSummaryRecord(entry)),
    latestBookmarks: value.latestBookmarks.map((entry) => parsePublicBookmarkRecord(entry, "site overview"))
  };
}

function parsePostRecord(value: unknown, context = "post publish"): PostRecord {
  if (!isRecord(value)) {
    throw new Error(`Studio ${context} returned an invalid response.`);
  }

  return {
    slug: readRequiredString(value, "slug", context),
    title: readRequiredString(value, "title", context),
    body: readRequiredString(value, "body", context),
    excerpt: readRequiredString(value, "excerpt", context),
    publishedAt: readRequiredNumber(value, "publishedAt", context),
    readingTimeMinutes: readRequiredNumber(value, "readingTimeMinutes", context)
  };
}

function parseStudioPostRecord(value: unknown, context: string): StudioPostRecord {
  if (!isRecord(value)) {
    throw new Error(`Studio ${context} returned an invalid response.`);
  }

  return {
    id: readRequiredString(value, "id", context),
    ...parsePostRecord(value, context)
  };
}

function parseAiResearchRecord(value: unknown, context: string): AiResearchRecord {
  if (!isRecord(value)) {
    throw new Error(`Studio ${context} returned an invalid response.`);
  }

  return {
    slug: readRequiredString(value, "slug", context),
    title: readRequiredString(value, "title", context),
    body: readRequiredString(value, "body", context),
    model: readRequiredString(value, "model", context),
    prompt: readRequiredString(value, "prompt", context),
    excerpt: readRequiredString(value, "excerpt", context),
    publishedAt: readRequiredNumber(value, "publishedAt", context),
    readingTimeMinutes: readRequiredNumber(value, "readingTimeMinutes", context)
  };
}

function parseStudioAiResearchRecord(value: unknown, context: string): StudioAiResearchRecord {
  if (!isRecord(value)) {
    throw new Error(`Studio ${context} returned an invalid response.`);
  }

  return {
    id: readRequiredString(value, "id", context),
    ...parseAiResearchRecord(value, context)
  };
}

function parseDeleteResult(value: unknown, context: string): StudioDeleteResult {
  if (!isRecord(value) || typeof value.ok !== "boolean") {
    throw new Error(`Studio ${context} returned an invalid response.`);
  }

  return {
    ok: value.ok,
    id: readRequiredString(value, "id", context)
  };
}

async function getConfiguredConvexUrl() {
  return (await getActiveStudioRuntimeSettings()).convexUrl;
}

function deriveConvexSiteUrl(configuredSiteUrl: string, convexUrl: string) {
  if (configuredSiteUrl) {
    return configuredSiteUrl;
  }

  try {
    const parsed = new URL(convexUrl);

    if (parsed.hostname.endsWith(".convex.cloud")) {
      parsed.hostname = `${parsed.hostname.slice(0, -".convex.cloud".length)}.convex.site`;
      return parsed.toString().replace(/\/$/, "");
    }
  } catch {
    // Let the caller throw a clearer configuration error.
  }

  return "";
}

async function requireConvexUrl() {
  const convexUrl = await getConfiguredConvexUrl();

  if (!convexUrl) {
    throw new Error("Save the Convex deployment URL in Settings before publishing.");
  }

  return convexUrl;
}

async function requireConvexSiteUrl() {
  const activeSettings = await getActiveStudioRuntimeSettings();
  const convexSiteUrl = deriveConvexSiteUrl(activeSettings.convexSiteUrl, activeSettings.convexUrl || (await requireConvexUrl()));

  if (!convexSiteUrl) {
    throw new Error("Save the Convex action URL in Settings so the studio can reach the protected HTTP endpoints for the selected environment.");
  }

  return convexSiteUrl;
}

export async function isConvexConfigured() {
  return Boolean(await getConfiguredConvexUrl());
}

export async function hasDeployKey() {
  return Boolean((await getActiveStudioRuntimeSettings()).deployKey);
}

export async function getDeployKey() {
  const deployKey = (await getActiveStudioRuntimeSettings()).deployKey;

  if (!deployKey) {
    throw new Error("Save the studio write key in Settings before publishing.");
  }

  return deployKey;
}

export async function getActiveStudioConnection() {
  const activeSettings = await getActiveStudioRuntimeSettings();
  const convexUrl = activeSettings.convexUrl || "";

  // Status/bootstrap reads should stay non-throwing so the settings screen can
  // render incomplete environment targets and tell the user what is missing.
  return {
    environment: activeSettings.environment,
    convexUrl,
    convexSiteUrl: deriveConvexSiteUrl(activeSettings.convexSiteUrl, convexUrl),
    publicSiteUrl: activeSettings.publicSiteUrl,
    deployKey: activeSettings.deployKey
  };
}

export async function getConvexClient() {
  const convexUrl = await requireConvexUrl();

  if (!client || clientUrl !== convexUrl) {
    client = new ConvexHttpClient(convexUrl);
    clientUrl = convexUrl;
  }

  return client;
}

async function postStudioEndpoint(path: string, body: unknown) {
  const response = await fetch(`${await requireConvexSiteUrl()}${path}`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-studio-write-key": await getDeployKey()
    },
    body: JSON.stringify(body)
  });

  const payload = await response.json().catch(() => null);

  if (!response.ok) {
    if (response.status === 404) {
      throw new Error(
        "The selected Convex deployment is missing the latest Studio HTTP routes. Push the Convex functions for this environment with `npx convex dev --once` or `convex deploy`."
      );
    }

    const message = parseStudioErrorResponse(payload)?.error || `Studio request failed with status ${response.status}.`;
    throw new Error(message);
  }

  return payload;
}

export async function isConvexReachable() {
  await (await getConvexClient()).query(api.public.health, {});
  return true;
}

export async function getPublicSiteCounts(): Promise<SiteCounts> {
  const client = await getConvexClient();
  const [posts, bookmarks, aiResearch] = await Promise.all([
    client.query(api.public.listPosts, {}),
    client.query(api.public.listBookmarks, {}),
    client.query(api.public.listAiResearch, {}).catch(() => null)
  ]);

  return {
    postCount: posts.length,
    bookmarkCount: bookmarks.length,
    ...(Array.isArray(aiResearch) ? { aiResearchCount: aiResearch.length } : {})
  };
}

export async function getSiteOverview(): Promise<SiteOverview> {
  return parseSiteOverview(await postStudioEndpoint("/studio/overview", {}));
}

export async function listStudioPosts(): Promise<StudioPostRecord[]> {
  const payload = await postStudioEndpoint("/studio/posts/list", {});

  if (!Array.isArray(payload)) {
    throw new Error("Studio post list returned an invalid response.");
  }

  return payload.map((entry) => parseStudioPostRecord(entry, "post list"));
}

export async function publishStudioPost(args: PostPublishPayload): Promise<PostRecord> {
  return parsePostRecord(await postStudioEndpoint("/studio/posts", args));
}

export async function updateStudioPost(args: StudioPostUpdatePayload): Promise<StudioPostRecord> {
  return parseStudioPostRecord(await postStudioEndpoint("/studio/posts/update", args), "post update");
}

export async function deleteStudioPost(args: StudioDeletePayload): Promise<StudioDeleteResult> {
  return parseDeleteResult(await postStudioEndpoint("/studio/posts/delete", args), "post delete");
}

export async function listStudioAiResearch(): Promise<StudioAiResearchRecord[]> {
  const payload = await postStudioEndpoint("/studio/ai-research/list", {});

  if (!Array.isArray(payload)) {
    throw new Error("Studio AI research list returned an invalid response.");
  }

  return payload.map((entry) => parseStudioAiResearchRecord(entry, "AI research list"));
}

export async function publishStudioAiResearch(args: AiResearchPublishPayload): Promise<AiResearchRecord> {
  return parseAiResearchRecord(await postStudioEndpoint("/studio/ai-research", args), "AI research publish");
}

export async function updateStudioAiResearch(args: StudioAiResearchUpdatePayload): Promise<StudioAiResearchRecord> {
  return parseStudioAiResearchRecord(await postStudioEndpoint("/studio/ai-research/update", args), "AI research update");
}

export async function deleteStudioAiResearch(args: StudioDeletePayload): Promise<StudioDeleteResult> {
  return parseDeleteResult(await postStudioEndpoint("/studio/ai-research/delete", args), "AI research delete");
}

export async function publishStudioBookmark(args: StudioBookmarkPublishRequest): Promise<StudioBookmarkRecord> {
  return parseStudioBookmarkRecord(await postStudioEndpoint("/studio/bookmarks", args), "bookmark publish");
}

export async function listStudioBookmarks(): Promise<StudioBookmarkRecord[]> {
  const payload = await postStudioEndpoint("/studio/bookmarks/list", {});

  if (!Array.isArray(payload)) {
    throw new Error("Studio bookmark list returned an invalid response.");
  }

  return payload.map((entry) => parseStudioBookmarkRecord(entry, "bookmark list"));
}

export async function updateStudioBookmark(args: StudioBookmarkUpdatePayload): Promise<StudioBookmarkRecord> {
  return parseStudioBookmarkRecord(await postStudioEndpoint("/studio/bookmarks/update", args), "bookmark update");
}

export async function deleteStudioBookmark(args: StudioDeletePayload): Promise<StudioDeleteResult> {
  return parseDeleteResult(await postStudioEndpoint("/studio/bookmarks/delete", args), "bookmark delete");
}
