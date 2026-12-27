import { useEffect, useState } from "react";
import type { Project } from "../../projects";

export function useProjects() {
  const [projects, setProjects] = useState<Project[] | null>();

  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/projects", { signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) throw new Error("Could not fetch projects");
        const data = await response.json();
        if (!Array.isArray(data)) throw new Error("Invalid project list");
        setProjects(data);
      })
      .catch(() => {
        if (!controller.signal.aborted) setProjects(null);
      });
    return () => controller.abort();
  }, []);

  return projects;
}
