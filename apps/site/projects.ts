// Only public repositories selected for the homepage. GitHub requests never use credentials.
const selected = new Set(["Blog", "ProjectTrishula", "dots", "Control"]);
const owner = "NarukeAlpha";

export interface Project {
  name: string;
  url: string;
  commits: number;
  lastCommit: string | null;
  status: "Active" | "Quiet" | "Archived" | "New";
}

async function github(path: string) {
  const response = await fetch(`https://api.github.com/${path}`, {
    headers: { "User-Agent": "NarukeAlpha-Blog", Accept: "application/vnd.github+json" },
    signal: AbortSignal.timeout(6000),
    redirect: "manual"
  });
  if (response.status === 409 && path.includes("/commits?")) {
    const { message } = await response.json();
    if (message === "Git Repository is empty.") return Response.json([]);
  }
  if (!response.ok) throw new Error(`GitHub returned ${response.status}`);
  return response;
}

async function activity(name: string, archived: boolean, since: string): Promise<Project> {
  const path = `repos/${owner}/${name}/commits?per_page=1`;
  const response = await github(`${path}&since=${since}`);
  const recent = await response.json();
  if (!Array.isArray(recent)) throw new Error("Invalid commit list");

  // One commit per page makes the last page number the total, even for busy repositories.
  const links = response.headers.get("link") ?? "";
  const lastPage = links.match(/[?&]page=(\d+)>; rel="last"/);
  if (!lastPage && links.includes('rel="next"')) throw new Error("Missing commit count");
  const commits = lastPage ? Number(lastPage[1]) : recent.length;
  const history = recent.length ? recent : await (await github(path)).json();
  if (!Array.isArray(history)) throw new Error("Invalid commit history");
  const latest = history[0];
  const lastCommit = latest?.commit?.committer?.date ?? null;
  if (latest && !Number.isFinite(Date.parse(lastCommit))) throw new Error("Invalid commit date");

  return {
    name,
    url: `https://github.com/${owner}/${name}`,
    commits,
    lastCommit,
    status: archived ? "Archived" : commits ? "Active" : lastCommit ? "Quiet" : "New"
  };
}

export async function listProjects(): Promise<Project[]> {
  const response = await github(`users/${owner}/repos?type=owner&sort=pushed&per_page=100`);
  const repos = await response.json();
  if (!Array.isArray(repos)) throw new Error("Invalid repository list");
  const since = new Date(Date.now() - 30 * 86400000).toISOString();
  const projects = await Promise.all(
    repos.filter((repo) => repo.private === false && selected.has(repo.name))
      .map((repo) => activity(repo.name, repo.archived, since))
  );
  return projects.sort((a, b) => (b.lastCommit ?? "").localeCompare(a.lastCommit ?? ""));
}
