import { Data, Effect, Either } from "effect";
import { v } from "convex/values";
import { internalMutation, internalQuery } from "./_generated/server";

import { createExcerpt, estimateReadingTimeMinutes } from "../packages/shared/src/site";
import { slugify } from "../packages/shared/src/slug";
import { normalizeBody } from "../packages/shared/src/text";
import { ConvexDatabase } from "./effects";
import { serializePostFull, serializeStudioPost } from "./mappers";

class PostValidationError extends Data.TaggedError("PostValidationError")<{ message: string }> {}
class PostCreationError extends Data.TaggedError("PostCreationError")<{ message: string }> {}
class PostNotFoundError extends Data.TaggedError("PostNotFoundError")<{ message: string }> {}
type PostMutationError = PostValidationError | PostCreationError | PostNotFoundError;

type PublishInput = {
  title: string;
  body: string;
};

function validatePublishInput(args: PublishInput) {
  const title = args.title.trim();
  const body = normalizeBody(args.body);

  if (!title) {
    return Effect.fail(new PostValidationError({ message: "Posts need a title." }));
  }

  if (!body) {
    return Effect.fail(new PostValidationError({ message: "Posts need body content." }));
  }

  return Effect.succeed({ title, body });
}

function postSlugExists(slug: string) {
  return Effect.gen(function* () {
    const db = yield* ConvexDatabase;
    const existingPost = yield* Effect.promise(() =>
      db.query("posts").withIndex("by_slug", (queryBuilder) => queryBuilder.eq("slug", slug)).unique()
    );

    return existingPost !== null;
  });
}

function createUniquePostSlug(title: string) {
  return Effect.gen(function* () {
    const seed = slugify(title);

    if (!(yield* postSlugExists(seed))) {
      return seed;
    }

    let counter = 2;
    while (yield* postSlugExists(`${seed}-${counter}`)) {
      counter += 1;
    }

    return `${seed}-${counter}`;
  });
}

export const list = internalQuery({
  args: {},
  handler: async (ctx) => {
    const posts = await ctx.db.query("posts").withIndex("by_publishedAt").order("desc").collect();
    return posts.map(serializePostFull);
  }
});

export const listForStudio = internalQuery({
  args: {},
  handler: async (ctx) => {
    const posts = await ctx.db.query("posts").withIndex("by_publishedAt").order("desc").collect();
    return posts.map(serializeStudioPost);
  }
});

export const publish = internalMutation({
  args: {
    title: v.string(),
    body: v.string()
  },
  handler: async (ctx, args) => {
    const program = Effect.gen(function* () {
      const input = yield* validatePublishInput(args);
      const db = yield* ConvexDatabase;
      const slug = yield* createUniquePostSlug(input.title);
      const publishedAt = Date.now();

      const postId = yield* Effect.promise(() =>
        db.insert("posts", {
          slug,
          title: input.title,
          body: input.body,
          excerpt: createExcerpt(input.body),
          publishedAt,
          readingTimeMinutes: estimateReadingTimeMinutes(input.body)
        })
      );

      const created = yield* Effect.promise(() => db.get(postId));

      if (!created) {
        return yield* Effect.fail(new PostCreationError({ message: "The post could not be created." }));
      }

      return serializePostFull(created);
    });

    const result = await Effect.runPromise(Effect.either(Effect.provideService(program, ConvexDatabase, ctx.db)));

    if (Either.isLeft(result)) {
      const error: PostMutationError = result.left;
      throw new Error(error.message);
    }

    return result.right;
  }
});

export const updateById = internalMutation({
  args: {
    id: v.id("posts"),
    title: v.string(),
    body: v.string(),
    publishedAt: v.number()
  },
  handler: async (ctx, args) => {
    const program = Effect.gen(function* () {
      const input = yield* validatePublishInput(args);

      if (!Number.isFinite(args.publishedAt)) {
        return yield* Effect.fail(new PostValidationError({ message: "Posts need a valid publish date." }));
      }

      const db = yield* ConvexDatabase;
      const existing = yield* Effect.promise(() => db.get(args.id));

      if (!existing) {
        return yield* Effect.fail(new PostNotFoundError({ message: "The post could not be found." }));
      }

      yield* Effect.promise(() =>
        db.patch(args.id, {
          title: input.title,
          body: input.body,
          excerpt: createExcerpt(input.body),
          publishedAt: args.publishedAt,
          readingTimeMinutes: estimateReadingTimeMinutes(input.body)
        })
      );

      const updated = yield* Effect.promise(() => db.get(args.id));

      if (!updated) {
        return yield* Effect.fail(new PostCreationError({ message: "The post could not be updated." }));
      }

      return serializeStudioPost(updated);
    });

    const result = await Effect.runPromise(Effect.either(Effect.provideService(program, ConvexDatabase, ctx.db)));

    if (Either.isLeft(result)) {
      const error: PostMutationError = result.left;
      throw new Error(error.message);
    }

    return result.right;
  }
});

export const deleteById = internalMutation({
  args: {
    id: v.id("posts")
  },
  handler: async (ctx, args) => {
    const program = Effect.gen(function* () {
      const db = yield* ConvexDatabase;
      const existing = yield* Effect.promise(() => db.get(args.id));

      if (!existing) {
        return yield* Effect.fail(new PostNotFoundError({ message: "The post could not be found." }));
      }

      yield* Effect.promise(() => db.delete(args.id));

      return {
        ok: true,
        id: args.id
      };
    });

    const result = await Effect.runPromise(Effect.either(Effect.provideService(program, ConvexDatabase, ctx.db)));

    if (Either.isLeft(result)) {
      const error: PostMutationError = result.left;
      throw new Error(error.message);
    }

    return result.right;
  }
});
