import { FormEvent, useCallback, useEffect, useState } from "react";
import { useLocation } from "wouter";
import { Plus, Trash2, X } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@studio/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@studio/components/ui/card";
import { EditorDialog } from "@studio/components/ui/editor-dialog";
import { Input } from "@studio/components/ui/input";
import { Textarea } from "@studio/components/ui/textarea";
import { cn, formatDateTimeLocal, parseDateTimeLocal } from "@studio/lib/utils";
import { useStudio } from "@studio/providers/studio-context";
import { formatDate } from "@shared/text";
import type { StudioAiResearchRecord } from "@shared/types";

export function AiResearchPage() {
  const { status } = useStudio();
  const canManage = status.convexConfigured && status.deployKeyConfigured;
  return <ResearchList key={`${status.activeEnvironment}:${status.convexUrl}:${canManage}`} canManage={canManage} />;
}

function ResearchList({ canManage }: { canManage: boolean }) {
  const { bridge, status, refreshStatus } = useStudio();
  const [, setLocation] = useLocation();
  const [editor, setEditor] = useState<"new" | StudioAiResearchRecord | null>(null);
  const [entries, setEntries] = useState<StudioAiResearchRecord[]>([]);
  const [openedEntryId, setOpenedEntryId] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [listError, setListError] = useState("");
  const envLabel = status.activeEnvironment === "prod" ? "Prod" : "Dev";

  const loadEntries = useCallback(async () => {
    if (!canManage) return;
    setIsLoading(true);
    setListError("");
    try {
      setEntries(await bridge.listAiResearch());
    } catch (error) {
      setListError(error instanceof Error ? error.message : "Failed to load AI research entries.");
    } finally {
      setIsLoading(false);
    }
  }, [bridge, canManage]);

  useEffect(() => {
    void loadEntries();
  }, [loadEntries]);

  function handleOpenEdit(entry: StudioAiResearchRecord) {
    setOpenedEntryId(entry.id);
    setEditor(entry);
  }

  return (
    <>
      <div className="mx-auto flex w-full min-w-0 max-w-4xl flex-col gap-6 fade-up">
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            <h2 className="text-2xl font-semibold text-foreground">AI Research</h2>
            <p className="mt-1 text-sm text-muted-foreground">Publish, edit, and remove AI research markdown files.</p>
          </div>
          <Button type="button" className="shrink-0" onClick={() => setEditor("new")} disabled={!canManage}>
            <Plus className="h-4 w-4" />
            New Research
          </Button>
        </div>

        {!canManage ? (
          <div className="rounded-xl border border-warning/20 bg-warning/8 p-3 text-sm text-warning">
            Save a {envLabel} Convex URL and studio write key in{" "}
            <button type="button" className="underline" onClick={() => setLocation("/settings")}>Settings</button>{" "}
            before managing AI research files.
          </div>
        ) : null}

        <Card className="border border-border bg-card/80">
          <CardHeader>
            <CardTitle>Published Research</CardTitle>
            <CardDescription>Double-click a row or use Open to edit or delete an AI research entry.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {listError ? (
              <div className="rounded-xl border border-destructive/20 bg-destructive/10 p-3 text-sm text-destructive">
                {listError}
              </div>
            ) : null}

            {isLoading ? (
              <div className="rounded-xl border border-border bg-muted/20 p-4 text-sm text-muted-foreground">
                Loading AI research entries...
              </div>
            ) : null}

            {canManage && !listError && !isLoading && !entries.length ? (
              <div className="rounded-xl border border-dashed border-border bg-muted/10 p-6 text-sm text-muted-foreground">
                No AI research files published yet.
              </div>
            ) : null}

            {!isLoading && entries.length ? (
              <div className="space-y-2">
                {entries.map((entry) => {
                  const isOpened = entry.id === openedEntryId;

                  return (
                    <div
                      key={entry.id}
                      onDoubleClick={() => handleOpenEdit(entry)}
                      className={cn(
                        "rounded-2xl border bg-card/72 p-3.5 transition-colors",
                        isOpened ? "border-primary/40 bg-card/88" : "border-border hover:bg-card/82"
                      )}
                    >
                      <div className="flex items-start justify-between gap-4">
                        <div className="min-w-0 flex-1">
                          <div className="flex min-w-0 items-center gap-3">
                            <p className="truncate text-sm font-medium text-foreground">{entry.title}</p>
                            <span className="shrink-0 rounded-full border border-border px-2 py-0.5 text-[10px] tracking-[0.08em] text-muted-foreground">
                              {entry.model}
                            </span>
                          </div>
                          <p className="mt-1 truncate text-xs text-muted-foreground">#research/{entry.slug}</p>
                          <p className="mt-2 line-clamp-2 text-xs text-muted-foreground">{entry.excerpt}</p>
                        </div>
                        <div className="flex shrink-0 items-center gap-3">
                          <span className="hidden text-[11px] text-muted-foreground sm:block">
                            {formatDate(entry.publishedAt)} · {entry.readingTimeMinutes} min
                          </span>
                          <Button type="button" variant="outline" size="sm" onClick={() => handleOpenEdit(entry)}>
                            Open
                          </Button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : null}
          </CardContent>
        </Card>
      </div>

      {editor && (
        <ResearchEditor
          editingEntry={editor === "new" ? null : editor}
          onClose={() => setEditor(null)}
          onSaved={(id) => {
            setOpenedEntryId(id);
            setEditor(null);
            void loadEntries();
            void refreshStatus();
          }}
        />
      )}
    </>
  );
}

interface ResearchEditorProps {
  editingEntry: StudioAiResearchRecord | null;
  onClose: () => void;
  onSaved: (id: string | null) => void;
}

function ResearchEditor({ editingEntry, onClose, onSaved }: ResearchEditorProps) {
  const { bridge, settings } = useStudio();
  const [formError, setFormError] = useState("");
  const [pending, setPending] = useState<"save" | "delete" | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const isSaving = pending === "save";
  const isDeleting = pending === "delete";
  const defaultModel = [settings.opencodeProviderId, settings.opencodeModelId].filter(Boolean).join("/");

  function closeModal() {
    if (!pending) onClose();
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending || confirmDelete) return;

    const data = new FormData(event.currentTarget);
    const fields = {
      title: String(data.get("title")),
      model: String(data.get("model")),
      prompt: String(data.get("prompt")),
      body: String(data.get("body"))
    };

    setPending("save");
    setFormError("");
    try {
      if (editingEntry) {
        const publishedAt = parseDateTimeLocal(String(data.get("publishedAt")), editingEntry.publishedAt);
        if (publishedAt === null) throw new Error("Choose a valid publish date and time.");
        const updated = await bridge.updateAiResearch({ id: editingEntry.id, ...fields, publishedAt });
        toast.success("AI research updated", { description: updated.title });
        onSaved(updated.id);
      } else {
        const result = await bridge.publishAiResearch(fields);
        toast.success("AI research published", { description: result.entry.title });
        onSaved(null);
      }
    } catch (error) {
      setFormError(error instanceof Error ? error.message : "Failed to save AI research entry.");
      setPending(null);
    }
  }

  async function handleDelete() {
    if (!editingEntry || pending) return;
    setPending("delete");
    setFormError("");
    try {
      await bridge.deleteAiResearch({ id: editingEntry.id });
      toast.success("AI research deleted", { description: editingEntry.title });
      onSaved(null);
    } catch (error) {
      setFormError(error instanceof Error ? error.message : "Failed to delete AI research entry.");
      setPending(null);
    }
  }

  return (
    <EditorDialog labelledBy="research-modal-title" onDismiss={closeModal}>
      <div className="flex items-start justify-between gap-4 border-b border-border px-6 py-5">
        <div className="min-w-0">
          <h3 id="research-modal-title" className="text-xl font-semibold text-foreground">
            {!editingEntry ? "New AI Research" : "Edit AI Research"}
          </h3>
          <p className="mt-1 text-sm text-muted-foreground">
            {!editingEntry
              ? "Publish a new AI research markdown entry to Convex."
              : `Editing #research/${editingEntry.slug}.`}
          </p>
        </div>
        <Button type="button" variant="ghost" size="icon" onClick={closeModal} disabled={isSaving || isDeleting} aria-label="Close">
          <X className="h-4 w-4" />
        </Button>
      </div>

      <div className="overflow-y-auto px-6 py-5">
        <form onSubmit={(event) => void handleSubmit(event)} className="space-y-4">
          <div className="space-y-2">
            <label htmlFor="research-title" className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Title</label>
            <Input
              id="research-title"
              placeholder="Local Inference + Speech Stack"
              name="title"
              defaultValue={editingEntry?.title ?? ""}
              required
              disabled={isSaving || isDeleting}
            />
          </div>

          <div className={cn("grid gap-4", editingEntry ? "sm:grid-cols-2" : "grid-cols-1")}>
            <div className="space-y-2">
              <label htmlFor="research-model" className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Model</label>
              <Input
                id="research-model"
                placeholder="openai/gpt-5.4"
                name="model"
                defaultValue={editingEntry?.model ?? defaultModel}
                required
                disabled={isSaving || isDeleting}
              />
            </div>

            {editingEntry ? (
              <div className="space-y-2">
                <label htmlFor="research-published-at" className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Published At</label>
                <Input
                  id="research-published-at"
                  type="datetime-local"
                  name="publishedAt"
                  defaultValue={formatDateTimeLocal(editingEntry.publishedAt)}
                  required
                  disabled={isSaving || isDeleting}
                />
              </div>
            ) : null}
          </div>

          <div className="space-y-2">
            <label htmlFor="research-prompt" className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Prompt</label>
            <Textarea
              id="research-prompt"
              placeholder="Prompt used to generate the research"
              rows={4}
              name="prompt"
              defaultValue={editingEntry?.prompt ?? ""}
              required
              disabled={isSaving || isDeleting}
            />
          </div>

          <div className="space-y-2">
            <label htmlFor="research-body" className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Markdown Body</label>
            <Textarea
              id="research-body"
              placeholder="# Findings..."
              rows={12}
              className="font-mono text-sm"
              name="body"
              defaultValue={editingEntry?.body ?? ""}
              required
              disabled={isSaving || isDeleting}
            />
          </div>

          {formError ? (
            <div className="rounded-xl border border-destructive/20 bg-destructive/10 p-3 text-sm text-destructive">
              {formError}
            </div>
          ) : null}

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              {editingEntry ? (
                confirmDelete ? (
                  <>
                    <Button
                      type="button"
                      variant="destructive"
                      onClick={() => void handleDelete()}
                      disabled={isDeleting || isSaving}
                    >
                      <Trash2 className="h-4 w-4" />
                      {isDeleting ? "Deleting..." : "Confirm Delete"}
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      onClick={() => setConfirmDelete(false)}
                      disabled={isDeleting}
                    >
                      Keep
                    </Button>
                  </>
                ) : (
                  <Button
                    type="button"
                    variant="destructive"
                    onClick={() => setConfirmDelete(true)}
                    disabled={isDeleting || isSaving}
                  >
                    <Trash2 className="h-4 w-4" />
                    Delete Research
                  </Button>
                )
              ) : null}
            </div>

            <div className="flex items-center gap-3">
              <Button type="button" variant="ghost" onClick={closeModal} disabled={isSaving || isDeleting}>
                Cancel
              </Button>
              <Button type="submit" disabled={isSaving || isDeleting || confirmDelete}>
                {!editingEntry
                  ? isSaving
                    ? "Publishing..."
                    : "Publish Research"
                  : isSaving
                    ? "Saving..."
                    : "Save Changes"}
              </Button>
            </div>
          </div>
        </form>
      </div>
    </EditorDialog>
  );
}
