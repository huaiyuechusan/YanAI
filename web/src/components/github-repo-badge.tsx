"use client";

import { useEffect, useState } from "react";

import webConfig from "@/constants/common-env";
import { fetchGithubRepoInfo, type GithubRepoInfo } from "@/lib/api";
import { cn } from "@/lib/utils";

const CACHE_STORAGE_KEY = "yanai_github_repo_cache_v1";
const CACHE_TTL_MS = 15 * 60 * 1000;
const ERROR_RETRY_TTL_MS = 2 * 60 * 1000;
const DIRECT_FETCH_TIMEOUT_MS = 5000;

type CachedRepoState = {
  repo: string;
  url: string;
  stars: number | null;
  fetchedAt: number;
};

let memoryCache: CachedRepoState | null = null;
let inflightPromise: Promise<CachedRepoState> | null = null;

function isValidStarCount(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value) && value >= 0;
}

function readStoredCache(): CachedRepoState | null {
  if (memoryCache) {
    return memoryCache;
  }
  if (typeof window === "undefined") {
    return null;
  }
  try {
    const raw = window.localStorage.getItem(CACHE_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<CachedRepoState>;
    if (typeof parsed.repo !== "string" || typeof parsed.url !== "string" || typeof parsed.fetchedAt !== "number") {
      return null;
    }
    const normalized: CachedRepoState = {
      repo: parsed.repo,
      url: parsed.url,
      stars: isValidStarCount(parsed.stars) ? parsed.stars : null,
      fetchedAt: parsed.fetchedAt,
    };
    memoryCache = normalized;
    return normalized;
  } catch {
    return null;
  }
}

function writeStoredCache(next: CachedRepoState) {
  memoryCache = next;
  if (typeof window === "undefined") {
    return;
  }
  try {
    window.localStorage.setItem(CACHE_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage quota or private browsing errors.
  }
}

async function fetchDirectFromGithub(repo: string): Promise<number | null> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), DIRECT_FETCH_TIMEOUT_MS);
  try {
    const response = await fetch(`https://api.github.com/repos/${repo}`, {
      headers: { Accept: "application/vnd.github+json" },
      signal: controller.signal,
    });
    if (!response.ok) return null;
    const data = (await response.json()) as { stargazers_count?: unknown };
    return isValidStarCount(data?.stargazers_count) ? data.stargazers_count : null;
  } catch {
    return null;
  } finally {
    window.clearTimeout(timer);
  }
}

async function resolveGithubRepoState(): Promise<CachedRepoState> {
  const existing = readStoredCache();
  const now = Date.now();
  if (existing) {
    const ttl = existing.stars !== null ? CACHE_TTL_MS : ERROR_RETRY_TTL_MS;
    if (now - existing.fetchedAt < ttl) {
      return existing;
    }
  }
  if (inflightPromise) {
    return inflightPromise;
  }

  inflightPromise = (async () => {
    let repo = existing?.repo || webConfig.githubRepo;
    let url = existing?.url || webConfig.githubUrl;
    let stars: number | null = null;

    try {
      const serverData: GithubRepoInfo = await fetchGithubRepoInfo();
      if (serverData?.repo) repo = serverData.repo;
      if (serverData?.url) url = serverData.url;
      if (isValidStarCount(serverData?.stars)) {
        stars = serverData.stars;
      }
    } catch {
      // Fall back to direct GitHub REST API below.
    }

    if (stars === null) {
      stars = await fetchDirectFromGithub(repo);
    }

    const resolved: CachedRepoState = {
      repo,
      url,
      stars: stars !== null ? stars : existing?.stars ?? null,
      fetchedAt: Date.now(),
    };
    writeStoredCache(resolved);
    return resolved;
  })().finally(() => {
    inflightPromise = null;
  });

  return inflightPromise;
}

function formatStarCount(count: number): string {
  if (count >= 100_000) {
    return `${Math.round(count / 1000)}k`;
  }
  if (count >= 1000) {
    const value = (count / 1000).toFixed(1).replace(/\.0$/, "");
    return `${value}k`;
  }
  return String(count);
}

function GithubMarkIcon({ className }: { className?: string }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
      className={cn("shrink-0", className)}
    >
      <path d="M12 .297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61C4.422 18.07 3.633 17.7 3.633 17.7c-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332-5.466-5.93 0-1.31.465-2.38 1.235-3.22-.135-.303-.54-1.523.105-3.176 0 0 1.005-.322 3.3 1.23.96-.267 1.98-.399 3-.405 1.02.006 2.04.138 3 .405 2.28-1.552 3.285-1.23 3.285-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92.42.36.81 1.096.81 2.22 0 1.606-.015 2.896-.015 3.286 0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12" />
    </svg>
  );
}

function StarFilledIcon({ className }: { className?: string }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
      className={cn("shrink-0", className)}
    >
      <path d="M11.48 3.499a.562.562 0 0 1 1.04 0l2.125 5.111a.563.563 0 0 0 .475.345l5.518.442c.499.04.701.663.321.988l-4.204 3.602a.563.563 0 0 0-.182.557l1.285 5.385a.562.562 0 0 1-.84.61l-4.725-2.885a.562.562 0 0 0-.586 0L6.982 20.54a.562.562 0 0 1-.84-.61l1.285-5.386a.562.562 0 0 0-.182-.557l-4.204-3.602a.562.562 0 0 1 .321-.988l5.518-.442a.563.563 0 0 0 .475-.345L11.48 3.5Z" />
    </svg>
  );
}

type GithubRepoBadgeProps = {
  className?: string;
};

export function GithubRepoBadge({ className }: GithubRepoBadgeProps) {
  const [repoInfo, setRepoInfo] = useState<{ repo: string; url: string; stars: number | null }>({
    repo: webConfig.githubRepo,
    url: webConfig.githubUrl,
    stars: null,
  });

  useEffect(() => {
    let active = true;

    const cached = readStoredCache();
    if (cached) {
      setRepoInfo({ repo: cached.repo, url: cached.url, stars: cached.stars });
    }

    void resolveGithubRepoState().then((resolved) => {
      if (!active) return;
      setRepoInfo({ repo: resolved.repo, url: resolved.url, stars: resolved.stars });
    });

    return () => {
      active = false;
    };
  }, []);

  const hasStars = repoInfo.stars !== null;
  const formattedStars = hasStars ? formatStarCount(repoInfo.stars as number) : null;
  const label = hasStars
    ? `访问 GitHub 项目仓库 ${repoInfo.repo}（${repoInfo.stars} Stars）`
    : `访问 GitHub 项目仓库 ${repoInfo.repo}`;

  return (
    <a
      href={repoInfo.url}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={label}
      title={label}
      className={cn(
        "group inline-flex h-8 shrink-0 items-center rounded-full border border-border bg-card text-[13px] font-medium text-foreground shadow-[var(--yan-shadow-rest)] transition-colors duration-150 hover:border-[var(--yan-border-strong)] hover:bg-secondary/60 focus-visible:ring-2 focus-visible:ring-primary/35 focus-visible:outline-none",
        formattedStars !== null ? "gap-1.5 px-2.5" : "w-8 justify-center px-0",
        className,
      )}
    >
      <GithubMarkIcon className="size-4 text-foreground transition-transform duration-150 group-hover:scale-105" />
      {formattedStars !== null ? (
        <span className="inline-flex items-center gap-1 leading-none font-semibold tabular-nums text-[#3b5bdb] dark:text-[#748ffc]">
          <StarFilledIcon className="size-3.5" />
          <span>{formattedStars}</span>
        </span>
      ) : null}
    </a>
  );
}
