import { FormEvent, useCallback, useEffect, useState } from "react";
import { useLocation } from "wouter";
import { Plus, Trash2, X } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@studio/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@studio/components/ui/card";
import { Input } from "@studio/components/ui/input";
import { Textarea } from "@studio/components/ui/textarea";
import { cn, formatDateTimeLocal, parseDateTimeLocal } from "@studio/lib/utils";
import { useStudio } from "@studio/providers/studio-context";
import { formatDate } from "@shared/text";
import type { StudioAiResearchRecord } from "@shared/types";

type ModalMode = "new" | "edit" | null;

export function AiResearchPage() {
  const { bridge, settings, status, refreshStatus } = useStudio();
  const [, setLocation] = useLocation();
  const [modalMode, setModalMode] = useState<ModalMode>(null);
  const [entries, setEntries] = useState<StudioAiResearchRecord[]>([]);
  const [openedEntryId, setOpenedEntryId] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [listError, setListError] = useState("");
  const [formError, setFormError] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const [editingEntry, setEditingEntry] = useState<StudioAiResearchRecord | null>(null);
  const [title, setTitle] = useState("");
  const [model, setModel] = useState("");
  const [prompt, setPrompt] = useState("");
  const [body, setBody] = useState("");
  const [publishedAtInput, setPublishedAtInput] = useState("");

  const canManage = status.convexConfigured && status.deployKeyConfigured;
  const envLabel = status.activeEnvironment === "prod" ? "Prod" : "Dev";
  const defaultModel = [settings.opencodeProviderId, settings.opencodeModelId].filter(Boolean).join("/");

  const resetModalState = useCallback(() => {
    setModalMode(null);
    setEditingEntry(null);
    setTitle("");
    setModel("");
    setPrompt("");
    setBody("");
    setPublishedAtInput("");
    setFormError("");
    setConfirmDelete(false);
  }, []);

  const closeModal = useCallback(() => {
    if (isSaving || isDeleting) {
      return;
    }

    resetModalState();
  }, [isDeleting, isSaving, resetModalState]);

  useEffect(() => {
    if (!modalMode) {
      return;
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        closeModal();
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [closeModal, modalMode]);

  const loadEntries = useCallback(async () => {
    if (!canManage) {
      setEntries([]);
      setListError("");
      return [];
    }

    setIsLoading(true);
    setListError("");

    try {
      const nextEntries = await bridge.listAiResearch();
      setEntries(nextEntries);
      return nextEntries;
    } catch (error) {
      setListError(error instanceof Error ? error.message : "Failed to load AI research entries.");
      return [];
    } finally {
      setIsLoading(false);
    }
  }, [bridge, canManage]);

  useEffect(() => {
    if (!canManage) {
      setEntries([]);
      setListError("");
      setOpenedEntryId(null);
      resetModalState();
      return;
    }

    void loadEntries();
  }, [canManage, loadEntries, resetModalState, status.activeEnvironment, status.convexUrl]);

  const handleOpenNew = useCallback(() => {
    setEditingEntry(null);
    setTitle("");
    setModel(defaultModel);
    setPrompt("");
    setBody("");
    setPublishedAtInput("");
    setFormError("");
    setConfirmDelete(false);
    setModalMode("new");
  }, [defaultModel]);

  const handleOpenEdit = useCallback((entry: StudioAiResearchRecord) => {
    setOpenedEntryId(entry.id);
    setEditingEntry(entry);
    setTitle(entry.title);
    setModel(entry.model);
    setPrompt(entry.prompt);
    setBody(entry.body);
    setPublishedAtInput(formatDateTimeLocal(entry.publishedAt));
    setFormError("");
    setConfirmDelete(false);
    setModalMode("edit");
  }, []);

  const handleSubmit = useCallback(async (event: FormEvent) => {
    event.preventDefault();

    if (!canManage || isSaving || isDeleting) {
      return;
    }

    setIsSaving(true);
    setFormError("");

    try {
      if (modalMode === "new") {
        const result = await bridge.publishAiResearch({
          title,
          model,
          prompt,
          body
        });

        toast.success("AI research published", { description: result.entry.title });
        resetModalState();
        await loadEntries();
        void refreshStatus();
        return;
      }

      if (!editingEntry) {
        return;
      }

      const publishedAt = parseDateTimeLocal(publishedAtInput, editingEntry.publishedAt);

      if (publishedAt === null) {
        setFormError("Choose a valid publish date and time.");
        return;
      }

      const updated = await bridge.updateAiResearch({
        id: editingEntry.id,
        title,
        model,
        prompt,
        body,
        publishedAt
      });

      toast.success("AI research updated", { description: updated.title });
      setOpenedEntryId(updated.id);
      resetModalState();
      await loadEntries();
      void refreshStatus();
    } catch (error) {
      const message = error instanceof Error ? error.message : "Failed to save AI research entry.";
      setFormError(message);
    } finally {
      setIsSaving(false);
    }
  }, [body, bridge, canManage, editingEntry, isDeleting, isSaving, loadEntries, modalMode, model, prompt, publishedAtInput, refreshStatus, resetModalState, title]);

  const handleDelete = useCallback(async () => {
    if (!canManage || !editingEntry || isSaving || isDeleting) {
      return;
    }

    setIsDeleting(true);
    setFormError("");

    try {
      await bridge.deleteAiResearch({ id: editingEntry.id });
      toast.success("AI research deleted", { description: editingEntry.title });
      setOpenedEntryId((current) => (current === editingEntry.id ? null : current));
      resetModalState();
      await loadEntries();
      void refreshStatus();
    } catch (error) {
      setFormError(error instanceof Error ? error.message : "Failed to delete AI research entry.");
    } finally {
      setIsDeleting(false);
    }
  }, [bridge, canManage, editingEntry, isDeleting, isSaving, loadEntries, refreshStatus, resetModalState]);

  return (
    <>
      <div className="mx-auto flex w-full min-w-0 max-w-4xl flex-col gap-6 fade-up">
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            <h2 className="text-2xl font-semibold text-foreground">AI Research</h2>
            <p className="mt-1 text-sm text-muted-foreground">Publish, edit, and remove AI research markdown files.</p>
          </div>
          <Button type="button" className="shrink-0" onClick={handleOpenNew} disabled={!canManage}>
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

            {!isLoading && !entries.length ? (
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

      {modalMode ? (
        <div className="fixed inset-0 z-40 bg-background/70 p-4 backdrop-blur-sm">
          <div className="mx-auto flex h-full w-full max-w-4xl items-start justify-center">
            <div
              role="dialog"
              aria-modal="true"
              aria-labelledby="research-modal-title"
              className="titlebar-no-drag glass-heavy flex max-h-full w-full max-w-3xl flex-col overflow-hidden rounded-3xl border border-border bg-card/90"
            >
              <div className="flex items-start justify-between gap-4 border-b border-border px-6 py-5">
                <div className="min-w-0">
                  <h3 id="research-modal-title" className="text-xl font-semibold text-foreground">
                    {modalMode === "new" ? "New AI Research" : "Edit AI Research"}
                  </h3>
                  <p className="mt-1 text-sm text-muted-foreground">
                    {modalMode === "new"
                      ? "Publish a new AI research markdown entry to Convex."
                      : editingEntry
                        ? `Editing #research/${editingEntry.slug}.`
                        : ""}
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
                      value={title}
                      onChange={(event) => setTitle(event.target.value)}
                      required
                      disabled={isSaving || isDeleting}
                    />
                  </div>

                  <div className={cn("grid gap-4", modalMode === "edit" ? "sm:grid-cols-2" : "grid-cols-1")}>
                    <div className="space-y-2">
                      <label htmlFor="research-model" className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Model</label>
                      <Input
                        id="research-model"
                        placeholder="openai/gpt-5.4"
                        value={model}
                        onChange={(event) => setModel(event.target.value)}
                        required
                        disabled={isSaving || isDeleting}
                      />
                    </div>

                    {modalMode === "edit" ? (
                      <div className="space-y-2">
                        <label htmlFor="research-published-at" className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Published At</label>
                        <Input
                          id="research-published-at"
                          type="datetime-local"
                          value={publishedAtInput}
                          onChange={(event) => setPublishedAtInput(event.target.value)}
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
                      value={prompt}
                      onChange={(event) => setPrompt(event.target.value)}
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
                      value={body}
                      onChange={(event) => setBody(event.target.value)}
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
                      {modalMode === "edit" && editingEntry ? (
                        confirmDelete ? (
                          <>
                            <Button
                              type="button"
                              variant="destructive"
                              onClick={() => void handleDelete()}
                              disabled={isDeleting || isSaving || !canManage}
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
                            disabled={isDeleting || isSaving || !canManage}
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
                      <Button type="submit" disabled={isSaving || isDeleting || !canManage}>
                        {modalMode === "new"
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
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
