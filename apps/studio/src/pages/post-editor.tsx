import { useCallback, useEffect, useEffectEvent, useState } from "react";
import { useLocation } from "wouter";
import { PanelLeft, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Input } from "@studio/components/ui/input";
import { Button } from "@studio/components/ui/button";
import { MarkdownEditor } from "@studio/components/editor/markdown-editor";
import { cn, formatDateTimeLocal, parseDateTimeLocal } from "@studio/lib/utils";
import { useStudio } from "@studio/providers/studio-context";
import { usePublish } from "@studio/hooks/use-publish";
import { formatDate } from "@shared/text";
import type { PostPublishResult, StudioPostRecord } from "@shared/types";

const DRAFT_KEY = "studio:post-draft";

interface Draft {
  title: string;
  body: string;
}

interface EditSession {
  post: StudioPostRecord | null;
  draft: Draft & { publishedAtInput: string };
  key: string;
  error: string;
  storageFailed: boolean;
  confirmDelete: boolean;
}

function openSession(post: StudioPostRecord | null, target: string): EditSession {
  const session: EditSession = {
    post,
    key: post ? `${DRAFT_KEY}:${target}:${post.id}` : DRAFT_KEY,
    draft: {
      title: post?.title ?? "",
      body: post?.body ?? "",
      publishedAtInput: post ? formatDateTimeLocal(post.publishedAt) : ""
    },
    error: "",
    storageFailed: false,
    confirmDelete: false
  };
  try {
    const raw = localStorage.getItem(session.key);
    if (raw) {
      const saved = JSON.parse(raw);
      if (typeof saved.title !== "string" || typeof saved.body !== "string") throw new Error();
      session.draft.title = saved.title;
      session.draft.body = saved.body;
      if (post && typeof saved.publishedAtInput === "string") session.draft.publishedAtInput = saved.publishedAtInput;
    }
  } catch {
    session.error = "Could not recover the local draft.";
  }
  return session;
}

function clearSubmittedDraft({ key, draft }: EditSession) {
  try {
    // A new editor may have opened and written a newer draft during the request.
    const raw = localStorage.getItem(key);
    if (!raw) return;
    const saved = JSON.parse(raw);
    if (saved.title === draft.title && saved.body === draft.body && (saved.publishedAtInput ?? "") === draft.publishedAtInput) {
      localStorage.removeItem(key);
    }
  } catch {
    toast.warning("Could not remove the local draft.");
  }
}

interface PublishedPostsSidebarProps {
  posts: StudioPostRecord[];
  selectedPostId: string | null;
  isLoading: boolean;
  isBusy: boolean;
  canPublish: boolean;
  listError: string;
  onSelectNew: () => void;
  onSelectPost: (post: StudioPostRecord) => void;
}

function PublishedPostsSidebar({
  posts,
  selectedPostId,
  isLoading,
  isBusy,
  canPublish,
  listError,
  onSelectNew,
  onSelectPost
}: PublishedPostsSidebarProps) {
  return (
    <aside className="flex max-h-44 w-full shrink-0 lg:max-h-none lg:w-60 flex-col gap-3 rounded-2xl border border-border bg-card/70 p-3">
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Published Posts</p>
        <Button type="button" variant="outline" size="sm" onClick={onSelectNew} disabled={isBusy || !selectedPostId}>
          <Plus className="h-3.5 w-3.5" />
          New
        </Button>
      </div>

      {listError ? (
        <div className="rounded-xl border border-destructive/20 bg-destructive/10 p-2.5 text-xs text-destructive">
          {listError}
        </div>
      ) : null}

      <div className="flex min-h-0 flex-1 flex-col gap-1.5 overflow-y-auto">
        {isLoading ? (
          <p className="px-2 py-3 text-xs text-muted-foreground">Loading posts...</p>
        ) : posts.length ? (
          posts.map((post) => {
            const selected = selectedPostId === post.id;
            return (
              <button
                key={post.id}
                type="button"
                aria-current={selected}
                disabled={isBusy || selected}
                onClick={() => onSelectPost(post)}
                className={cn(
                  "rounded-xl border px-3 py-2.5 text-left transition-colors",
                  selected
                    ? "border-primary/40 bg-accent/12 text-foreground"
                    : "border-transparent bg-muted/20 text-muted-foreground hover:border-border hover:bg-muted/40 hover:text-foreground"
                )}
              >
                <p className="truncate text-sm font-medium text-foreground">{post.title}</p>
                <p className="mt-1 text-[11px] text-muted-foreground">
                  {formatDate(post.publishedAt)} · {post.readingTimeMinutes} min
                </p>
              </button>
            );
          })
        ) : (
          <p className="px-2 py-3 text-xs text-muted-foreground">
            {canPublish ? "No published posts yet." : "Connect Convex to load posts."}
          </p>
        )}
      </div>
    </aside>
  );
}

function DeletePost({
  confirming, disabled, deleting, onConfirm, onDelete
}: {
  confirming: boolean;
  disabled: boolean;
  deleting: boolean;
  onConfirm: (confirmed: boolean) => void;
  onDelete: () => void;
}) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Button
        type="button"
        variant="destructive"
        size="sm"
        onClick={confirming ? onDelete : () => onConfirm(true)}
        disabled={disabled}
      >
        <Trash2 className="h-4 w-4" />
        {deleting ? "Deleting..." : confirming ? "Confirm Delete" : "Delete Post"}
      </Button>
      {confirming && (
        <Button type="button" variant="ghost" size="sm" onClick={() => onConfirm(false)} disabled={deleting}>
          Keep
        </Button>
      )}
    </div>
  );
}

export function PostEditorPage() {
  const { status } = useStudio();
  const target = `${status.activeEnvironment}:${status.convexUrl}`;
  return <PostWorkspace key={target} target={target} />;
}

function PostWorkspace({ target }: { target: string }) {
  const { bridge, status, refreshStatus } = useStudio();
  const [, setLocation] = useLocation();
  const [showPosts, setShowPosts] = useState(true);
  const [session, setSession] = useState(() => openSession(null, target));
  const { post: editingPost, draft } = session;
  const originalDate = editingPost ? formatDateTimeLocal(editingPost.publishedAt) : "";
  function hasChanges(value: EditSession["draft"]) {
    return value.title !== (editingPost?.title ?? "") ||
      value.body !== (editingPost?.body ?? "") || value.publishedAtInput !== originalDate;
  }
  const dirty = hasChanges(draft);

  function changeDraft(patch: Partial<EditSession["draft"]>) {
    const next = { ...draft, ...patch };
    let storageFailed = false;
    try {
      if (hasChanges(next)) localStorage.setItem(session.key, JSON.stringify(next));
      else localStorage.removeItem(session.key);
    } catch {
      storageFailed = true;
    }
    setSession({ ...session, draft: next, storageFailed, confirmDelete: false, error: "" });
  }

  const [postsState, setPostsState] = useState<{ items: StudioPostRecord[]; isLoading: boolean; error: string }>({
    items: [],
    isLoading: false,
    error: ""
  });
  const [mutationState, setMutationState] = useState<"idle" | "updating" | "deleting">("idle");

  const canPublish = status.convexConfigured && status.deployKeyConfigured;
  const envLabel = status.activeEnvironment === "prod" ? "Prod" : "Dev";

  const loadPosts = useCallback(async () => {
    if (!canPublish) {
      setPostsState({ items: [], isLoading: false, error: "" });
      return [];
    }

    setPostsState((prev) => ({ ...prev, isLoading: true, error: "" }));

    try {
      const nextPosts = await bridge.listPosts();
      setPostsState({ items: nextPosts, isLoading: false, error: "" });
      return nextPosts;
    } catch (error) {
      setPostsState((prev) => ({
        ...prev,
        isLoading: false,
        error: error instanceof Error ? error.message : "Failed to load posts."
      }));
      return [];
    }
  }, [bridge, canPublish]);

  useEffect(() => {
    void loadPosts();
  }, [loadPosts]);

  const { execute, isBusy: isPublishing } = usePublish<Draft, PostPublishResult>(
    (payload) => bridge.publishPost(payload),
    {
      successTitle: "Post published",
      errorTitle: "Post failed",
      onSuccess: (result) => {
        toast.success(`${result.post.title} is live on ${envLabel}`);
        clearSubmittedDraft(session);
        setLocation("/");
        void refreshStatus();
      }
    }
  );

  const isUpdating = mutationState === "updating";
  const isDeleting = mutationState === "deleting";
  const isBusy = isPublishing || isUpdating || isDeleting;
  const canSubmit = canPublish && !isBusy && !session.confirmDelete && !!draft.title.trim() && !!draft.body.trim() && dirty;

  async function handleUpdate() {
    if (!editingPost) return;
    const publishedAt = parseDateTimeLocal(draft.publishedAtInput, editingPost.publishedAt);
    if (publishedAt === null) {
      setSession({ ...session, error: "Choose a valid publish date and time." });
      return;
    }

    setMutationState("updating");
    try {
      const updated = await bridge.updatePost({
        id: editingPost.id,
        title: draft.title,
        body: draft.body,
        publishedAt
      });

      toast.success("Post updated", { description: updated.title });
      clearSubmittedDraft(session);
      setSession(openSession(updated, target));
      await loadPosts();
      void refreshStatus();
    } catch (error) {
      const message = error instanceof Error ? error.message : "Failed to update post.";
      setSession({ ...session, error: message });
      toast.error("Post update failed", { description: message });
    } finally {
      setMutationState("idle");
    }
  }

  async function handleDelete() {
    if (!canPublish || !editingPost || isBusy) return;

    setMutationState("deleting");
    try {
      await bridge.deletePost({ id: editingPost.id });
      toast.success("Post deleted", { description: editingPost.title });
      clearSubmittedDraft(session);
      setSession(openSession(null, target));
      await loadPosts();
      void refreshStatus();
    } catch (error) {
      const message = error instanceof Error ? error.message : "Failed to delete post.";
      setSession({ ...session, error: message, confirmDelete: false });
      toast.error("Post delete failed", { description: message });
    } finally {
      setMutationState("idle");
    }
  }

  function submit() {
    if (!canSubmit) return;
    if (editingPost) void handleUpdate();
    else void execute({ title: draft.title, body: draft.body });
  }

  const onSubmitShortcut = useEffectEvent(submit);
  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key === "Enter" && !e.isComposing && !e.repeat) {
        e.preventDefault();
        onSubmitShortcut();
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-4 lg:flex-row fade-up">
      {showPosts && (
        <PublishedPostsSidebar
          posts={postsState.items}
          selectedPostId={editingPost?.id ?? null}
          isLoading={postsState.isLoading}
          isBusy={isBusy || session.storageFailed}
          canPublish={canPublish}
          listError={postsState.error}
          onSelectNew={() => setSession(openSession(null, target))}
          onSelectPost={(post) => setSession(openSession(post, target))}
        />
      )}

      <div className="flex min-h-0 min-w-0 flex-1 flex-col gap-3">
        <div className="flex shrink-0 flex-wrap items-center gap-3">
          <Button
            type="button"
            size="icon"
            variant="outline"
            aria-expanded={showPosts}
            aria-label={showPosts ? "Hide published posts" : "Show published posts"}
            title={showPosts ? "Hide published posts" : "Show published posts"}
            onClick={() => setShowPosts(!showPosts)}
          >
            <PanelLeft className="h-4 w-4" />
          </Button>
          <div className="min-w-0 flex-1">
            <h2 className="text-sm font-semibold text-foreground">{editingPost ? "Edit Post" : "New Post"}</h2>
            <p className="truncate text-xs text-muted-foreground">
              {editingPost ? `#post/${editingPost.slug}` : "Markdown"}
            </p>
          </div>
          {session.storageFailed ? (
            <p role="alert" className="text-xs text-warning">Local save failed. Copy your text before leaving.</p>
          ) : dirty ? (
            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              Draft saved locally
              {editingPost && (
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  disabled={isBusy}
                  onClick={() => {
                    if (window.confirm("Discard local edits and restore the published version?")) {
                      changeDraft({ title: editingPost.title, body: editingPost.body, publishedAtInput: originalDate });
                    }
                  }}
                >
                  Discard edits
                </Button>
              )}
            </div>
          ) : null}
        </div>

        {!canPublish ? (
          <div className="shrink-0 rounded-xl border border-warning/20 bg-warning/8 p-3 text-sm text-warning">
            Save a {envLabel} Convex URL and studio write key in Settings before publishing.
          </div>
        ) : null}

        {session.error ? (
          <div role="alert" className="shrink-0 rounded-xl border border-destructive/20 bg-destructive/10 p-3 text-sm text-destructive">
            {session.error}
          </div>
        ) : null}

        <div className="flex min-h-0 flex-1 flex-col gap-3">
          <div className={cn("grid shrink-0 gap-3", editingPost && "xl:grid-cols-[minmax(0,1fr)_220px]")}>
            <input
              className="min-w-0 bg-transparent py-2 text-3xl font-semibold tracking-tight text-foreground placeholder:text-muted-foreground focus:outline-none focus-visible:border-b focus-visible:border-primary"
              placeholder="Post title"
              aria-label="Post title"
              value={draft.title}
              onChange={(e) => changeDraft({ title: e.target.value })}
              disabled={isBusy}
            />
            {editingPost && (
              <Input
                type="datetime-local"
                aria-label="Published At"
                value={draft.publishedAtInput}
                onChange={(e) => changeDraft({ publishedAtInput: e.target.value })}
                disabled={isBusy}
              />
            )}
          </div>

          <MarkdownEditor
            key={session.key}
            value={draft.body}
            disabled={isBusy}
            onChange={(body) => changeDraft({ body })}
          />

          <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-t border-border pt-3">
            {editingPost ? (
              <DeletePost
                confirming={session.confirmDelete}
                disabled={isBusy || !canPublish}
                deleting={isDeleting}
                onConfirm={(confirmDelete) => setSession({ ...session, confirmDelete })}
                onDelete={() => void handleDelete()}
              />
            ) : (
              <p className="text-xs text-muted-foreground">⌘ / Ctrl + Enter to publish</p>
            )}

            <Button type="button" onClick={submit} disabled={!canSubmit}>
              {editingPost
                ? isUpdating
                  ? "Saving..."
                  : "Save Changes"
                : isPublishing
                  ? "Publishing..."
                  : "Publish to Convex"}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
