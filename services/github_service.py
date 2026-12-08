"""Cached GitHub repository metadata lookup for the web header badge."""

from __future__ import annotations

import os
import re
import threading
import time
from typing import Any

from curl_cffi.requests import Session

from services.proxy_service import proxy_settings

DEFAULT_GITHUB_REPO = "huaiyuechusan/YanAI"
_REPO_SLUG_RE = re.compile(r"^[A-Za-z0-9_.-]+/[A-Za-z0-9_.-]+$")
_SUCCESS_CACHE_TTL_SECONDS = 900.0
_ERROR_CACHE_TTL_SECONDS = 120.0
_REQUEST_TIMEOUT_SECONDS = 6.0


def resolve_github_repo_slug() -> str:
    candidate = str(os.getenv("YANAI_GITHUB_REPO") or "").strip()
    if candidate and _REPO_SLUG_RE.match(candidate):
        return candidate
    return DEFAULT_GITHUB_REPO


class GithubRepoService:
    def __init__(
        self,
        *,
        success_ttl_seconds: float = _SUCCESS_CACHE_TTL_SECONDS,
        error_ttl_seconds: float = _ERROR_CACHE_TTL_SECONDS,
        timeout_seconds: float = _REQUEST_TIMEOUT_SECONDS,
    ) -> None:
        self._success_ttl = float(success_ttl_seconds)
        self._error_ttl = float(error_ttl_seconds)
        self._timeout = float(timeout_seconds)
        self._lock = threading.Lock()
        self._cache_repo: str = ""
        self._cached_stars: int | None = None
        self._expires_at: float = 0.0

    def reset_cache(self) -> None:
        with self._lock:
            self._cache_repo = ""
            self._cached_stars = None
            self._expires_at = 0.0

    def _fetch_stars_with_kwargs(
        self,
        api_url: str,
        headers: dict[str, str],
        session_kwargs: dict[str, Any],
    ) -> int | None:
        session = Session(**session_kwargs)
        try:
            response = session.get(api_url, headers=headers, timeout=self._timeout)
            if response.status_code != 200:
                return None
            payload: Any = response.json()
            if not isinstance(payload, dict):
                return None
            raw_stars = payload.get("stargazers_count")
            if isinstance(raw_stars, bool) or not isinstance(raw_stars, int) or raw_stars < 0:
                return None
            return raw_stars
        except Exception:
            return None
        finally:
            session.close()

    def _fetch_stars_remote(self, repo: str) -> int | None:
        api_url = f"https://api.github.com/repos/{repo}"
        headers = {
            "Accept": "application/vnd.github+json",
            "User-Agent": "YanAI-Web/1.0",
        }
        token = str(os.getenv("GITHUB_TOKEN") or "").strip()
        if token:
            headers["Authorization"] = f"Bearer {token}"

        primary_kwargs = proxy_settings.build_session_kwargs(verify=True)
        attempts: list[dict[str, Any]] = [primary_kwargs]
        if primary_kwargs.get("proxy"):
            attempts.append({"verify": True})

        for kwargs in attempts:
            stars = self._fetch_stars_with_kwargs(api_url, headers, kwargs)
            if stars is not None:
                return stars
        return None

    def get_repo_info(self, *, force_refresh: bool = False) -> dict[str, Any]:
        repo = resolve_github_repo_slug()
        url = f"https://github.com/{repo}"
        now = time.monotonic()

        with self._lock:
            if not force_refresh and self._cache_repo == repo and now < self._expires_at:
                return {
                    "repo": repo,
                    "url": url,
                    "stars": self._cached_stars,
                }
            previous_stars = self._cached_stars if self._cache_repo == repo else None

        fetched_stars = self._fetch_stars_remote(repo)
        now = time.monotonic()
        with self._lock:
            if fetched_stars is not None:
                self._cache_repo = repo
                self._cached_stars = fetched_stars
                self._expires_at = now + self._success_ttl
                stars = fetched_stars
            else:
                self._cache_repo = repo
                self._cached_stars = previous_stars
                self._expires_at = now + self._error_ttl
                stars = previous_stars

        return {
            "repo": repo,
            "url": url,
            "stars": stars,
        }


github_repo_service = GithubRepoService()
