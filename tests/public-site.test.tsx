import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { PostRecord } from "../packages/shared/src/types";
import { beforeEach, expect, test, vi } from "vitest";

const { api, useQuery, useProjects } = vi.hoisted(() => ({
  api: {
    public: {
      listPosts: Symbol("listPosts"),
      listAiResearch: Symbol("listAiResearch"),
      listBookmarks: Symbol("listBookmarks"),
      getAiResearchBySlug: Symbol("getAiResearchBySlug")
    }
  },
  useQuery: vi.fn(),
  useProjects: vi.fn()
}));

vi.mock("@convex/_generated/api", () => ({
  api
}));

vi.mock("convex/react", () => ({
  useQuery
}));

vi.mock("../apps/site/src/components/use-projects", () => ({ useProjects }));

import { PublicSite } from "../apps/site/src/components/public-site";

const posts: PostRecord[] = [
  {
    slug: "latest-post",
    title: "Latest Post",
    body: "## Latest heading\n\nThis is the **latest** post body.",
    excerpt: "Latest excerpt",
    publishedAt: Date.UTC(2026, 0, 5),
    readingTimeMinutes: 4
  },
  {
    slug: "older-post",
    title: "Older Post",
    body: "Older body copy.",
    excerpt: "Older excerpt",
    publishedAt: Date.UTC(2025, 11, 31),
    readingTimeMinutes: 2
  }
];

const project = {
  name: "Example",
  url: "https://github.com/NarukeAlpha/Example",
  commits: 7,
  lastCommit: new Date(Date.now() - 2 * 86400000).toISOString(),
  status: "Active"
};

function mockQueries(nextPosts: PostRecord[] = posts) {
  useQuery.mockImplementation((query, args) => {
    if (query === api.public.listPosts) return nextPosts;
    if (query === api.public.listAiResearch) return nextPosts;
    if (query === api.public.getAiResearchBySlug && args !== "skip") {
      return { ...nextPosts.find((post) => post.slug === args.slug), prompt: "Research prompt" };
    }
    return undefined;
  });
}

beforeEach(() => {
  useQuery.mockReset();
  useProjects.mockReset().mockReturnValue([project]);
  window.history.replaceState(null, "", "/");
});

test("public site falls back to empty states when no content exists", () => {
  mockQueries([]);
  useProjects.mockReturnValue([]);

  render(<PublicSite />);

  expect(screen.getByText(/No posts yet/i)).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: /unfiltered thoughts/i }));
  expect(screen.getByText(/No thoughts yet/i)).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: /projects/i }));
  expect(screen.getByText("No public projects yet.")).toBeInTheDocument();
  expect(window.location.hash).toBe("#projects");
});

test("public site selects the first post and keeps the hash in sync", async () => {
  mockQueries();

  render(<PublicSite />);

  await waitFor(() => expect(window.location.hash).toBe("#post/latest-post"));
  expect(screen.getByRole("heading", { name: "Latest Post" })).toBeInTheDocument();
  expect(
    screen.getByText((_, element) => element?.textContent === "This is the latest post body.")
  ).toBeInTheDocument();
  expect(screen.getByText((_, element) => element?.textContent === "2 posts")).toBeInTheDocument();
  expect(screen.getByText((_, element) => element?.textContent === "1 project")).toBeInTheDocument();
  expect(screen.getByText(/4 min read/i)).toBeInTheDocument();

  fireEvent.click(screen.getByRole("button", { name: /Older Post/i }));

  await waitFor(() => expect(window.location.hash).toBe("#post/older-post"));
  expect(screen.getByRole("heading", { name: "Older Post" })).toBeInTheDocument();
});

test("direct links keep the requested post while Convex loads", () => {
  window.history.replaceState(null, "", "#post/older-post");
  const view = render(<PublicSite />);
  mockQueries();
  view.rerender(<PublicSite />);
  expect(screen.getByRole("heading", { name: "Older Post" })).toBeInTheDocument();
  expect(window.location.hash).toBe("#post/older-post");
});

test("public site replaces invalid hashes with the latest valid post", async () => {
  window.history.replaceState(null, "", "#post/missing-post");
  mockQueries();

  render(<PublicSite />);

  await waitFor(() => expect(window.location.hash).toBe("#post/latest-post"));
  expect(screen.getByRole("heading", { name: "Latest Post" })).toBeInTheDocument();
});

test.each(["#research/older-post", "#thoughts/older-post"])("loads %s without displaying the prompt", (hash) => {
  window.history.replaceState(null, "", hash);
  mockQueries();
  render(<PublicSite />);

  expect(screen.getByRole("heading", { name: "Older Post" })).toBeInTheDocument();
  expect(screen.getByText("Older body copy.")).toBeInTheDocument();
  expect(screen.queryByText("Research prompt")).not.toBeInTheDocument();
  expect(window.location.hash).toBe("#thoughts/older-post");
  fireEvent.click(screen.getByRole("button", { name: /Latest Post/ }));
  expect(window.location.hash).toBe("#thoughts/latest-post");
});

test.each(["#bookmarks", "#projects"])("shows project activity at %s without loading bookmarks", (hash) => {
  window.history.replaceState(null, "", hash);
  mockQueries();
  render(<PublicSite />);

  expect(screen.getByRole("link", { name: project.name })).toHaveAttribute("href", project.url);
  expect(screen.getByText("Active")).toBeInTheDocument();
  expect(screen.getByText(/7 commits/)).toBeInTheDocument();
  expect(screen.getByText("2 days ago")).toHaveAttribute("datetime", project.lastCommit);
  expect(screen.queryByText(/reading list/i)).not.toBeInTheDocument();
  expect(useQuery).not.toHaveBeenCalledWith(api.public.listBookmarks, expect.anything());
  expect(window.location.hash).toBe("#projects");
});

test("distinguishes loading from unavailable projects", () => {
  window.history.replaceState(null, "", "#projects");
  useProjects.mockReturnValue(undefined);
  const view = render(<PublicSite />);
  expect(screen.getByRole("status")).toHaveTextContent("Loading projects");
  useProjects.mockReturnValue(null);
  view.rerender(<PublicSite />);
  expect(screen.getByRole("link", { name: "View projects on GitHub" })).toHaveAttribute("href", "https://github.com/NarukeAlpha");
});

test("keeps navigation text-only, including after opening the mobile drawer from a collapsed sidebar", () => {
  mockQueries();
  render(<PublicSite />);
  expect(screen.getByRole("link", { name: "Naruke Alpha" })).toHaveAttribute("href", "https://alphadevahjin.com/");
  expect(screen.getByRole("complementary").querySelector("svg, img")).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Collapse sidebar" }));
  expect(screen.queryByRole("navigation")).not.toBeInTheDocument();
  fireEvent.click(screen.getByLabelText("Open menu"));
  fireEvent.click(screen.getByRole("button", { name: "projects" }));
  expect(screen.getByLabelText("Open menu")).toHaveAttribute("aria-expanded", "false");
  expect(screen.getByRole("heading", { name: "Projects" })).toBeInTheDocument();
});
