import { beforeEach, expect, test, vi } from "vitest";

const internalMutation = vi.fn((definition: unknown) => definition);
const internalQuery = vi.fn((definition: unknown) => definition);

vi.mock("../convex/_generated/server", () => ({
  internalMutation,
  internalQuery
}));

beforeEach(() => {
  vi.resetModules();
  internalMutation.mockClear();
  internalQuery.mockClear();
  vi.useRealTimers();
});

function createPublishCtx(existingSlugs: string[]) {
  const existing = new Set(existingSlugs);
  const collect = vi.fn();
  const slugLookups: string[] = [];
  const eq = vi.fn((_field: string, slug: string) => {
    slugLookups.push(slug);
    return {};
  });
  const unique = vi.fn(async () => {
    const slug = slugLookups.at(-1);
    return slug && existing.has(slug) ? { slug } : null;
  });
  const withIndex = vi.fn((_index: string, builder: (queryBuilder: { eq: typeof eq }) => unknown) => {
    builder({ eq });
    return { unique };
  });
  const query = vi.fn(() => ({
    collect,
    withIndex
  }));
  let insertedPost: Record<string, unknown> | null = null;
  const insert = vi.fn(async (_table: string, post: Record<string, unknown>) => {
    insertedPost = post;
    return "post-id";
  });
  const get = vi.fn(async () => insertedPost);

  return {
    ctx: {
      db: {
        get,
        insert,
        query
      }
    },
    collect,
    eq,
    get,
    insert,
    query,
    slugLookups,
    unique,
    withIndex
  };
}

test("posts publish validates with existing error messages", async () => {
  const postsModule = await import("../convex/posts");
  const publish = postsModule.publish as unknown as {
    handler: (ctx: unknown, args: { title: string; body: string }) => Promise<unknown>;
  };
  const { ctx } = createPublishCtx([]);

  await expect(publish.handler(ctx, { title: "   ", body: "body" })).rejects.toThrow("Posts need a title.");
  await expect(publish.handler(ctx, { title: "Title", body: "   " })).rejects.toThrow("Posts need body content.");
});

test("posts publish creates unique slugs with the by_slug index", async () => {
  vi.setSystemTime(new Date("2026-01-02T03:04:05.000Z"));
  const postsModule = await import("../convex/posts");
  const publish = postsModule.publish as unknown as {
    handler: (ctx: unknown, args: { title: string; body: string }) => Promise<unknown>;
  };
  const { collect, ctx, insert, query, slugLookups, unique, withIndex } = createPublishCtx(["hello-world", "hello-world-2"]);

  await expect(
    publish.handler(ctx, {
      title: "  Hello World  ",
      body: "First line\r\nsecond line"
    })
  ).resolves.toEqual({
    slug: "hello-world-3",
    title: "Hello World",
    body: "First line\nsecond line",
    excerpt: "First line second line",
    publishedAt: Date.now(),
    readingTimeMinutes: 1
  });

  expect(query).toHaveBeenCalledWith("posts");
  expect(withIndex).toHaveBeenCalledWith("by_slug", expect.any(Function));
  expect(unique).toHaveBeenCalledTimes(3);
  expect(slugLookups).toEqual(["hello-world", "hello-world-2", "hello-world-3"]);
  expect(collect).not.toHaveBeenCalled();
  expect(insert).toHaveBeenCalledWith("posts", {
    slug: "hello-world-3",
    title: "Hello World",
    body: "First line\nsecond line",
    excerpt: "First line second line",
    publishedAt: Date.now(),
    readingTimeMinutes: 1
  });
});

test("posts updateById and deleteById update and delete existing posts", async () => {
  const postsModule = await import("../convex/posts");
  const updateById = postsModule.updateById as unknown as {
    handler: (ctx: unknown, args: { id: string; title: string; body: string; publishedAt: number }) => Promise<unknown>;
  };
  const deleteById = postsModule.deleteById as unknown as {
    handler: (ctx: unknown, args: { id: string }) => Promise<unknown>;
  };

  let storedPost: Record<string, unknown> | null = {
    _id: "post-1",
    slug: "hello-world",
    title: "Hello World",
    body: "Old body",
    excerpt: "Old body",
    publishedAt: 100,
    readingTimeMinutes: 1
  };
  const patch = vi.fn(async (_id: string, next: Record<string, unknown>) => {
    storedPost = { ...(storedPost || {}), ...next };
  });
  const del = vi.fn(async () => {
    storedPost = null;
  });
  const get = vi.fn(async () => storedPost);
  const ctx = { db: { get, patch, delete: del } };

  await expect(
    updateById.handler(ctx, {
      id: "post-1",
      title: "  Updated Title  ",
      body: "Updated\r\nbody text",
      publishedAt: 500
    })
  ).resolves.toEqual({
    id: "post-1",
    slug: "hello-world",
    title: "Updated Title",
    body: "Updated\nbody text",
    excerpt: "Updated body text",
    publishedAt: 500,
    readingTimeMinutes: 1
  });

  expect(patch).toHaveBeenCalledWith("post-1", {
    title: "Updated Title",
    body: "Updated\nbody text",
    excerpt: "Updated body text",
    publishedAt: 500,
    readingTimeMinutes: 1
  });

  await expect(deleteById.handler(ctx, { id: "post-1" })).resolves.toEqual({ ok: true, id: "post-1" });
  expect(del).toHaveBeenCalledWith("post-1");
  await expect(deleteById.handler(ctx, { id: "post-1" })).rejects.toThrow("The post could not be found.");
});
