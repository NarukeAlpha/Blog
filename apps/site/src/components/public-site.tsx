import { useEffect, useState } from "react";
import { useQuery } from "convex/react";
import { Menu } from "lucide-react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

import { api } from "@convex/_generated/api";
import { formatDate } from "@shared/text";
import { useProjects } from "./use-projects";
import "./public-site.css";

const github = "https://github.com/NarukeAlpha";
const formatter = new Intl.RelativeTimeFormat("en");
const sections = [
  { tab: "post", label: "journal entries" },
  { tab: "thoughts", label: "unfiltered thoughts" },
  { tab: "projects", label: "projects" }
] as const;
type Tab = typeof sections[number]["tab"];

function parseHash(): { tab: Tab; slug: string } {
  const [prefix, slug = ""] = window.location.hash.slice(1).split("/");
  if (prefix === "research" || prefix === "thoughts") return { tab: "thoughts", slug };
  if (prefix === "projects" || prefix === "bookmarks") return { tab: "projects", slug: "" };
  return { tab: "post", slug: prefix === "post" ? slug : "" };
}

function relativeCommit(iso: string) {
  const minutes = Math.floor((Date.now() - Date.parse(iso)) / 60000);
  if (minutes < 1) return "just now";
  if (minutes < 60) return formatter.format(-minutes, "minute");
  if (minutes < 1440) return formatter.format(-Math.floor(minutes / 60), "hour");
  return formatter.format(-Math.floor(minutes / 1440), "day");
}

function Projects({ projects }: { projects: ReturnType<typeof useProjects> }) {
  return (
    <article className="pub-article">
      <header className="pub-article-header">
        <p className="pub-article-meta">Default branch · Last 30 days</p>
        <h2 className="pub-article-title">Projects</h2>
      </header>
      {projects === undefined ? (
        <p role="status">Loading projects…</p>
      ) : projects === null ? (
        <p>Project activity is unavailable. <a href={github}>View projects on GitHub</a></p>
      ) : projects.length === 0 ? (
        <p>No public projects yet.</p>
      ) : (
        <ul>
          {projects.map(({ name, url, commits, lastCommit, status }) => (
            <li key={url} className="pub-project">
              <div>
                <a href={url}>{name}</a>
                <p>
                  {commits} {commits === 1 ? "commit" : "commits"} · {lastCommit ? (
                    <>Last commit <time dateTime={lastCommit} title={formatDate(lastCommit)}>{relativeCommit(lastCommit)}</time></>
                  ) : "No commits yet"}
                </p>
              </div>
              <span data-status={status}>{status}</span>
            </li>
          ))}
        </ul>
      )}
    </article>
  );
}

export function PublicSite() {
  const posts = useQuery(api.public.listPosts, {});
  const thoughts = useQuery(api.public.listAiResearch, {});
  const projects = useProjects();
  const [{ tab, slug }, setRoute] = useState(parseHash);
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  const entries = tab === "post" ? posts : tab === "thoughts" ? thoughts : undefined;
  const selected = entries?.find((entry) => entry.slug === slug) ?? entries?.[0];
  const thought = useQuery(
    api.public.getAiResearchBySlug,
    tab === "thoughts" && selected ? { slug: selected.slug } : "skip"
  );
  const article = tab === "thoughts" ? thought : posts?.find((post) => post.slug === selected?.slug);

  useEffect(() => {
    const syncRoute = () => setRoute(parseHash());
    window.addEventListener("hashchange", syncRoute);
    return () => window.removeEventListener("hashchange", syncRoute);
  }, []);

  // Keep deep links intact until the matching list arrives.
  const hash = tab === "projects" ? "#projects" : `#${tab}/${selected?.slug ?? slug}`;
  useEffect(() => {
    if (window.location.hash !== hash) window.history.replaceState(null, "", hash);
  }, [hash]);

  function select(nextTab: Tab, nextSlug = "") {
    setRoute({ tab: nextTab, slug: nextSlug });
    setMobileOpen(false);
  }

  const stats = [
    { name: posts?.length === 1 ? "post" : "posts", count: posts?.length, color: "purple" },
    { name: thoughts?.length === 1 ? "thought" : "thoughts", count: thoughts?.length, color: "cyan" },
    { name: projects?.length === 1 ? "project" : "projects", count: projects?.length, color: "amber" }
  ];

  return (
    <div className="site-shell pub-shell">
      <div className="stardust-overlay" />
      {/* ── floating twinkle particles ── */}
      <div className="pub-twinkle-layer" aria-hidden>
        {[...Array(14)].map((_, i) => (
            <span
                key={i}
                className="pub-twinkle"
                style={{
                  width: `${2 + (i % 3)}px`,
                  height: `${2 + (i % 3)}px`,
                  top: `${8 + (i * 7.3) % 85}%`,
                  left: `${5 + (i * 8.7) % 90}%`,
                  animation: `twinkle ${2 + (i % 4) * 0.8}s ease-in-out ${i * 0.4}s infinite`,
                  filter:
                      i % 3 === 0
                          ? "drop-shadow(0 0 4px rgba(120,80,255,0.8))"
                          : i % 3 === 1
                              ? "drop-shadow(0 0 4px rgba(0,210,230,0.7))"
                              : "drop-shadow(0 0 3px rgba(255,255,255,0.6))",
                }}
            />
        ))}
      </div>

      <button
        type="button"
        className="pub-mobile-menu-btn"
        onClick={() => {
          setCollapsed(false);
          setMobileOpen(true);
        }}
        aria-controls="sidebar"
        aria-expanded={mobileOpen}
        aria-label="Open menu"
      >
        <Menu size={22} />
      </button>
      <div className="pub-layout">
        {mobileOpen && (
          <button type="button" className="pub-mobile-overlay" aria-label="Dismiss menu" onClick={() => setMobileOpen(false)} />
        )}
        <aside
          id="sidebar"
          className={`pub-sidebar ${collapsed ? "pub-sidebar--collapsed" : ""} ${mobileOpen ? "pub-sidebar--mobile-open" : ""}`}
          onKeyDown={(event) => { if (event.key === "Escape") setMobileOpen(false); }}
        >
          <div className="pub-sidebar-header">
            <a className="pub-sidebar-brand" href="https://alphadevahjin.com/">Naruke Alpha</a>
            <button
              type="button"
              className="pub-sidebar-toggle"
              onClick={() => mobileOpen ? setMobileOpen(false) : setCollapsed(!collapsed)}
              aria-label={mobileOpen ? "Close menu" : collapsed ? "Expand sidebar" : "Collapse sidebar"}
            >
              {collapsed ? "▸" : "◂"}
            </button>
          </div>
          {!collapsed && (
            <>
              <nav className="pub-sidebar-nav" aria-label="Sections">
                {sections.map((section) => (
                  <button
                    key={section.tab}
                    type="button"
                    onClick={() => select(section.tab, section.tab === tab ? slug : "")}
                    aria-current={section.tab === tab ? "page" : undefined}
                    className={`pub-sidebar-tab ${section.tab === tab ? "pub-sidebar-tab--active" : ""}`}
                  >
                    {section.label}
                  </button>
                ))}
              </nav>
              {tab !== "projects" && (
                <div className="pub-sidebar-items">
                  <div className="pub-sidebar-items-divider" />
                  <div className="pub-sidebar-items-scroll">
                    {entries?.map((entry) => (
                      <button
                        key={entry.slug}
                        type="button"
                        onClick={() => select(tab, entry.slug)}
                        aria-current={entry === selected ? "true" : undefined}
                        className={`pub-sidebar-item ${entry === selected ? "pub-sidebar-item--active" : ""}`}
                      >
                        <span className="pub-sidebar-item-label">{entry.title}</span>
                        <span className="pub-sidebar-item-meta">{entry.readingTimeMinutes}m</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
              <a href={github} className="pub-sidebar-github">github.com/NarukeAlpha ↗</a>
              <div className="pub-sidebar-stats">
                {stats.map(({ name, count, color }) => (
                  <div key={name} className="pub-sidebar-stat">
                    <span className={`pub-stat-value pub-stat-value--${color}`}>{count ?? "—"}</span>
                    <span className="pub-sidebar-stat-label">{name}</span>
                  </div>
                ))}
              </div>
            </>
          )}
        </aside>

        <main className="pub-main">
          <header className="pub-reveal pub-hero">
            <h1 className="pub-title">Naruke Alpha</h1>
            <p className="pub-subtitle">
              <span className="pub-subtitle-prefix">~/</span>ADA
              <span className="pub-cursor">▌</span>
            </p>
            <div className="pub-divider" />
            <div className="pub-reveal pub-reveal-1 pub-stats">
              {stats.map(({ name, count, color }) => (
                <span key={name}><strong className={`pub-stat-value pub-stat-value--${color}`}>{count ?? "—"}</strong> {name}</span>
              ))}
            </div>
          </header>
          <div className="pub-reveal pub-reveal-2 pub-content-section" key={hash}>
            {tab === "projects" ? (
              <Projects projects={projects} />
            ) : (
              <article className="pub-article">
                {article ? (
                  <>
                    <header className="pub-article-header">
                      <p className="pub-article-meta">
                        {formatDate(article.publishedAt)} · {article.readingTimeMinutes} min read
                      </p>
                      <h2 className="pub-article-title">{article.title}</h2>
                    </header>
                    <div className="ink-prose pub-article-body">
                      <ReactMarkdown remarkPlugins={[remarkGfm]}>{article.body}</ReactMarkdown>
                    </div>
                  </>
                ) : (
                  <p className="pub-article-empty" role="status">
                    {entries === undefined || (selected && article === undefined) ? "Loading…"
                      : selected ? "This entry is unavailable."
                      : tab === "post" ? "No posts yet." : "No thoughts yet."}
                  </p>
                )}
              </article>
            )}
          </div>
        </main>
      </div>
    </div>
  );
}
