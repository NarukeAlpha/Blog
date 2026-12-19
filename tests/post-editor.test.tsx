import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import { PostEditorPage } from "@studio/pages/post-editor";
import { StudioProvider } from "@studio/providers/studio-context";
import { createStudioBridge } from "./studio-test-helpers";

const resizeObserver = window.ResizeObserver;

afterEach(() => {
  delete (window as Window & { studio?: unknown }).studio;
  localStorage.clear();
});

function openEditor() {
  vi.stubGlobal("ResizeObserver", resizeObserver);
  const studio = createStudioBridge();
  window.studio = studio;
  const view = render(<StudioProvider><PostEditorPage /></StudioProvider>);
  return { ...view, studio };
}

test("new drafts and edits survive switching posts and leaving the editor", async () => {
  localStorage.setItem("studio:post-draft", JSON.stringify({ title: "Old draft", body: "First" }));
  const view = openEditor();
  expect(await screen.findByLabelText("Post title")).toHaveValue("Old draft");
  fireEvent.change(screen.getByLabelText("Post body"), { target: { value: "New draft" } });
  fireEvent.click(await screen.findByRole("button", { name: /Latest Post/ }));
  fireEvent.change(screen.getByLabelText("Post body"), { target: { value: "Local edit" } });
  fireEvent.change(screen.getByLabelText("Published At"), { target: { value: "2026-01-06T01:02" } });
  fireEvent.click(screen.getByRole("button", { name: "New" }));
  expect(screen.getByLabelText("Post body")).toHaveValue("New draft");
  view.unmount();
  openEditor();
  fireEvent.click(await screen.findByRole("button", { name: /Latest Post/ }));
  expect(screen.getByLabelText("Post body")).toHaveValue("Local edit");
  expect(screen.getByLabelText("Published At")).toHaveValue("2026-01-06T01:02");
  vi.spyOn(window, "confirm").mockReturnValue(true);
  fireEvent.click(screen.getByRole("button", { name: "Discard edits" }));
  expect(screen.getByLabelText("Post body")).not.toHaveValue("Local edit");
  expect(screen.getByRole("button", { name: "Save Changes" })).toBeDisabled();
});

test("formatting, view switches, and publishing preserve the draft text", async () => {
  const { studio } = openEditor();
  const body = await screen.findByLabelText<HTMLTextAreaElement>("Post body");
  fireEvent.change(screen.getByLabelText("Post title"), { target: { value: "Title" } });
  fireEvent.change(body, { target: { value: "Hello" } });
  body.select();
  fireEvent.keyDown(body, { key: "b", metaKey: true });
  expect(body).toHaveValue("**Hello**");
  fireEvent.click(screen.getByRole("button", { name: "Split" }));
  expect(await screen.findByText("Hello", { selector: "strong" })).toBeVisible();
  fireEvent.click(screen.getByRole("button", { name: "Preview" }));
  expect(screen.queryByLabelText("Post body")).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Write" }));
  expect(screen.getByLabelText("Post body")).toHaveValue("**Hello**");
  fireEvent.keyDown(window, { key: "Enter", ctrlKey: true });
  await waitFor(() => expect(studio.publishPost).toHaveBeenCalledWith({ title: "Title", body: "**Hello**" }));
  await waitFor(() => expect(localStorage.getItem("studio:post-draft")).toBeNull());
});
