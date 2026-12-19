import { beforeEach, expect, test, vi } from "vitest";

const exposeInMainWorld = vi.fn();
const invoke = vi.fn();

vi.mock("electron", () => ({
  contextBridge: {
    exposeInMainWorld
  },
  ipcRenderer: {
    invoke
  }
}));

beforeEach(() => {
  exposeInMainWorld.mockReset();
  invoke.mockReset();
});

test("preload exposes the studio bridge and routes IPC calls", async () => {
  vi.resetModules();

  await import("../apps/studio/electron/preload");

  expect(exposeInMainWorld).toHaveBeenCalledTimes(1);
  const [name, studioBridge] = exposeInMainWorld.mock.calls[0] as [string, Record<string, (...args: unknown[]) => unknown>];

  expect(name).toBe("studio");
  expect(studioBridge.platform).toBe(process.platform);

  studioBridge.getBootstrap();
  studioBridge.getStatus();
  studioBridge.saveSettings({
    selectedEnvironment: "prod",
    environments: {
      prod: {
        convexUrl: "https://demo.convex.cloud"
      }
    }
  });
  studioBridge.listPosts();
  studioBridge.publishPost({ title: "Hello", body: "Body" });
  studioBridge.updatePost({ id: "post-1", title: "Hello", body: "Body", publishedAt: 123 });
  studioBridge.deletePost({ id: "post-1" });
  studioBridge.listAiResearch();
  studioBridge.publishAiResearch({ title: "Research", body: "Body", model: "gpt-5.4", prompt: "Prompt" });
  studioBridge.updateAiResearch({ id: "research-1", title: "Research", body: "Body", model: "gpt-5.4", prompt: "Prompt", publishedAt: 123 });
  studioBridge.deleteAiResearch({ id: "research-1" });
  studioBridge.publishBookmark({ url: "https://example.com", note: "Note" });
  studioBridge.listBookmarks();
  studioBridge.updateBookmark({
    id: "bookmark-1",
    url: "https://example.com",
    title: "Bookmark",
    description: "Description",
    source: "Example",
    note: "Note",
    addedAt: 123,
    thumbnailSourceUrl: ""
  });
  studioBridge.deleteBookmark({ id: "bookmark-1" });
  studioBridge.openExternal("https://example.com");

  expect(invoke).toHaveBeenNthCalledWith(1, "studio:get-bootstrap");
  expect(invoke).toHaveBeenNthCalledWith(2, "studio:get-status");
  expect(invoke).toHaveBeenNthCalledWith(3, "studio:save-settings", {
    selectedEnvironment: "prod",
    environments: {
      prod: {
        convexUrl: "https://demo.convex.cloud"
      }
    }
  });
  expect(invoke).toHaveBeenNthCalledWith(4, "studio:list-posts");
  expect(invoke).toHaveBeenNthCalledWith(5, "studio:publish-post", { title: "Hello", body: "Body" });
  expect(invoke).toHaveBeenNthCalledWith(6, "studio:update-post", { id: "post-1", title: "Hello", body: "Body", publishedAt: 123 });
  expect(invoke).toHaveBeenNthCalledWith(7, "studio:delete-post", { id: "post-1" });
  expect(invoke).toHaveBeenNthCalledWith(8, "studio:list-ai-research");
  expect(invoke).toHaveBeenNthCalledWith(9, "studio:publish-ai-research", { title: "Research", body: "Body", model: "gpt-5.4", prompt: "Prompt" });
  expect(invoke).toHaveBeenNthCalledWith(10, "studio:update-ai-research", {
    id: "research-1",
    title: "Research",
    body: "Body",
    model: "gpt-5.4",
    prompt: "Prompt",
    publishedAt: 123
  });
  expect(invoke).toHaveBeenNthCalledWith(11, "studio:delete-ai-research", { id: "research-1" });
  expect(invoke).toHaveBeenNthCalledWith(12, "studio:publish-bookmark", { url: "https://example.com", note: "Note" });
  expect(invoke).toHaveBeenNthCalledWith(13, "studio:list-bookmarks");
  expect(invoke).toHaveBeenNthCalledWith(14, "studio:update-bookmark", {
    id: "bookmark-1",
    url: "https://example.com",
    title: "Bookmark",
    description: "Description",
    source: "Example",
    note: "Note",
    addedAt: 123,
    thumbnailSourceUrl: ""
  });
  expect(invoke).toHaveBeenNthCalledWith(15, "studio:delete-bookmark", { id: "bookmark-1" });
  expect(invoke).toHaveBeenNthCalledWith(16, "studio:open-external", "https://example.com");
});
