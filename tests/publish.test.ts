import { beforeEach, expect, test, vi } from "vitest";

const { publishStudioAiResearch, publishStudioBookmark, publishStudioPost, researchBookmark, mirrorThumbnailToPublic } = vi.hoisted(() => ({
  publishStudioAiResearch: vi.fn(),
  publishStudioPost: vi.fn(),
  publishStudioBookmark: vi.fn(),
  researchBookmark: vi.fn(),
  mirrorThumbnailToPublic: vi.fn()
}));

vi.mock("../apps/studio/lib/convex", () => ({
  publishStudioAiResearch,
  publishStudioBookmark,
  publishStudioPost
}));

vi.mock("../apps/studio/lib/opencode", () => ({
  researchBookmark
}));

vi.mock("../apps/studio/lib/thumbnails", () => ({
  mirrorThumbnailToPublic
}));

import { publishAiResearchDraft, publishBookmarkLink, publishPostDraft } from "../apps/studio/lib/publish";

beforeEach(() => {
  publishStudioAiResearch.mockReset();
  publishStudioPost.mockReset();
  publishStudioBookmark.mockReset();
  researchBookmark.mockReset();
  mirrorThumbnailToPublic.mockReset();
});

test("publishPostDraft trims input, normalizes body, and publishes", async () => {
  publishStudioPost.mockResolvedValue({ slug: "hello-world", title: "Hello World" });

  const result = await publishPostDraft({
    title: "  Hello World  ",
    body: "line one\r\nline two\n"
  });

  expect(publishStudioPost).toHaveBeenCalledWith({
    title: "Hello World",
    body: "line one\nline two"
  });
  expect(result).toEqual({
    ok: true,
    post: { slug: "hello-world", title: "Hello World" }
  });
});

test("publishPostDraft rejects missing title and body", async () => {
  await expect(publishPostDraft({ title: "   ", body: "body" })).rejects.toThrow("Posts need a title.");
  await expect(publishPostDraft({ title: "Title", body: "   " })).rejects.toThrow("Posts need body content.");
});

test("publishAiResearchDraft normalizes input and validates required fields", async () => {
  publishStudioAiResearch.mockResolvedValue({ slug: "stack-notes", title: "Stack Notes" });

  await expect(
    publishAiResearchDraft({
      title: "  Stack Notes  ",
      body: "line 1\r\nline 2",
      model: "  openai/gpt-5.4  ",
      prompt: "Prompt\r\ntext"
    })
  ).resolves.toEqual({
    ok: true,
    entry: { slug: "stack-notes", title: "Stack Notes" }
  });

  expect(publishStudioAiResearch).toHaveBeenCalledWith({
    title: "Stack Notes",
    body: "line 1\nline 2",
    model: "openai/gpt-5.4",
    prompt: "Prompt\ntext"
  });

  await expect(publishAiResearchDraft({ title: " ", body: "b", model: "m", prompt: "p" })).rejects.toThrow("AI research needs a title.");
  await expect(publishAiResearchDraft({ title: "t", body: " ", model: "m", prompt: "p" })).rejects.toThrow("AI research needs body content.");
  await expect(publishAiResearchDraft({ title: "t", body: "b", model: " ", prompt: "p" })).rejects.toThrow("AI research needs a model.");
  await expect(publishAiResearchDraft({ title: "t", body: "b", model: "m", prompt: " " })).rejects.toThrow("AI research needs a prompt.");
});

test("publishBookmarkLink normalizes the URL, publishes metadata, and mirrors thumbnails", async () => {
  researchBookmark.mockResolvedValue({
    endpoint: "http://127.0.0.1:4096",
    startedByApp: false,
    title: "Example bookmark",
    description: "Short description",
    source: "Example Site",
    thumbnailUrl: "https://example.com/image.png"
  });
  publishStudioBookmark.mockResolvedValue({
    id: "bookmark-1",
    url: "https://example.com/path",
    title: "Example bookmark",
    description: "Short description",
    source: "Example Site",
    thumbnailUrl: "https://cdn.example.com/image.png",
    note: "Keep this around",
    addedAt: 123,
    thumbnailSourceUrl: "https://example.com/image.png",
    thumbnailStorageId: "storage-id"
  });
  mirrorThumbnailToPublic.mockResolvedValue("/tmp/thumb.png");

  const result = await publishBookmarkLink({
    url: " https://example.com/path ",
    note: "  Keep this around  "
  });

  expect(researchBookmark).toHaveBeenCalledWith("https://example.com/path", "Keep this around");
  expect(publishStudioBookmark).toHaveBeenCalledWith({
    url: "https://example.com/path",
    note: "Keep this around",
    title: "Example bookmark",
    description: "Short description",
    source: "Example Site",
    thumbnailSourceUrl: "https://example.com/image.png"
  });
  expect(mirrorThumbnailToPublic).toHaveBeenCalledWith("https://example.com/image.png");
  expect(result).toEqual({
    ok: true,
    bookmark: {
      id: "bookmark-1",
      url: "https://example.com/path",
      title: "Example bookmark",
      description: "Short description",
      source: "Example Site",
      thumbnailUrl: "https://cdn.example.com/image.png",
      note: "Keep this around",
      addedAt: 123,
      thumbnailSourceUrl: "https://example.com/image.png",
      thumbnailStorageId: "storage-id"
    },
    thumbnailCachePath: "/tmp/thumb.png"
  });
});

test("manual bookmarks need no OpenCode session or thumbnail", async () => {
  publishStudioBookmark.mockResolvedValue({ id: "bookmark-1" });
  await publishBookmarkLink({
    url: "https://www.example.com", note: "private", manual: { title: " A link ", description: "" }
  });
  expect(researchBookmark).not.toHaveBeenCalled();
  expect(publishStudioBookmark).toHaveBeenCalledWith({
    url: "https://www.example.com/", note: "private", title: "A link", description: "Saved from example.com.",
    source: "example.com", thumbnailSourceUrl: ""
  });
});

test("publishBookmarkLink ignores thumbnail mirroring errors", async () => {
  researchBookmark.mockResolvedValue({
    endpoint: "http://127.0.0.1:4096",
    startedByApp: false,
    title: "Example bookmark",
    description: "Short description",
    source: "Example Site",
    thumbnailUrl: "https://example.com/image.png"
  });
  publishStudioBookmark.mockResolvedValue({
    id: "bookmark-1",
    url: "https://example.com/path",
    title: "Example bookmark",
    description: "Short description",
    source: "Example Site",
    thumbnailUrl: "https://cdn.example.com/image.png",
    note: "",
    addedAt: 123,
    thumbnailSourceUrl: "https://example.com/image.png",
    thumbnailStorageId: "storage-id"
  });
  mirrorThumbnailToPublic.mockRejectedValue(new Error("disk full"));

  const result = await publishBookmarkLink({
    url: "https://example.com/path",
    note: ""
  });

  expect(result.thumbnailCachePath).toBeNull();
});

test("publishBookmarkLink skips thumbnail mirroring when no thumbnail URL exists", async () => {
  researchBookmark.mockResolvedValue({
    endpoint: "http://127.0.0.1:4096",
    startedByApp: false,
    title: "Example bookmark",
    description: "Short description",
    source: "Example Site",
    thumbnailUrl: ""
  });
  publishStudioBookmark.mockResolvedValue({
    id: "bookmark-1",
    url: "https://example.com/path",
    title: "Example bookmark",
    description: "Short description",
    source: "Example Site",
    thumbnailUrl: "",
    note: "",
    addedAt: 123,
    thumbnailSourceUrl: "",
    thumbnailStorageId: null
  });

  const result = await publishBookmarkLink({
    url: "https://example.com/path",
    note: ""
  });

  expect(mirrorThumbnailToPublic).not.toHaveBeenCalled();
  expect(result.thumbnailCachePath).toBeNull();
});
