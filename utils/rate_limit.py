from __future__ import annotations

from collections import deque
import math
import os
from threading import RLock
import time

from fastapi import HTTPException, Request, UploadFile


def _trust_proxy_headers() -> bool:
    return os.getenv("CHATGPT2API_TRUST_PROXY_HEADERS", "").strip().lower() in {"1", "true", "yes", "on"}


def client_ip_from_request(request: Request | None) -> str:
    if request is None:
        return "unknown"
    if _trust_proxy_headers():
        forwarded_for = str(request.headers.get("x-forwarded-for") or "").strip()
        if forwarded_for:
            first_hop = forwarded_for.split(",", 1)[0].strip()
            if first_hop:
                return first_hop
        real_ip = str(request.headers.get("x-real-ip") or "").strip()
        if real_ip:
            return real_ip
    client = getattr(request, "client", None)
    host = str(getattr(client, "host", "") or "").strip()
    return host or "unknown"


class RateLimiter:
    def __init__(self, *, max_buckets: int = 8192) -> None:
        self._lock = RLock()
        self._buckets: dict[str, deque[float]] = {}
        self._max_buckets = max(256, int(max_buckets))

    def _prune_bucket(self, bucket: deque[float], cutoff: float) -> None:
        while bucket and bucket[0] <= cutoff:
            bucket.popleft()

    def _evict_if_needed(self, now: float) -> None:
        if len(self._buckets) < self._max_buckets:
            return
        stale_keys = [
            key
            for key, bucket in self._buckets.items()
            if not bucket or (now - bucket[-1]) > 3600
        ]
        for key in stale_keys:
            self._buckets.pop(key, None)
        if len(self._buckets) >= self._max_buckets:
            oldest_keys = sorted(
                self._buckets.keys(),
                key=lambda k: self._buckets[k][-1] if self._buckets[k] else 0.0,
            )[: len(self._buckets) - self._max_buckets // 2]
            for key in oldest_keys:
                self._buckets.pop(key, None)

    def hit(self, key: str, *, limit: int, window_seconds: int) -> tuple[bool, int]:
        now = time.monotonic()
        cutoff = now - max(1, int(window_seconds))
        with self._lock:
            self._evict_if_needed(now)
            bucket = self._buckets.get(key)
            if bucket is None:
                bucket = deque()
                self._buckets[key] = bucket
            else:
                self._prune_bucket(bucket, cutoff)
            if len(bucket) >= max(1, int(limit)):
                retry_after = max(1, int(math.ceil(bucket[0] + window_seconds - now)))
                return False, retry_after
            bucket.append(now)
            return True, 0

    def check_blocked(self, key: str, *, limit: int, window_seconds: int) -> tuple[bool, int]:
        now = time.monotonic()
        cutoff = now - max(1, int(window_seconds))
        with self._lock:
            bucket = self._buckets.get(key)
            if bucket is None:
                return False, 0
            self._prune_bucket(bucket, cutoff)
            if not bucket:
                self._buckets.pop(key, None)
                return False, 0
            if len(bucket) >= max(1, int(limit)):
                retry_after = max(1, int(math.ceil(bucket[0] + window_seconds - now)))
                return True, retry_after
            return False, 0

    def record(self, key: str, *, window_seconds: int) -> int:
        now = time.monotonic()
        cutoff = now - max(1, int(window_seconds))
        with self._lock:
            self._evict_if_needed(now)
            bucket = self._buckets.get(key)
            if bucket is None:
                bucket = deque()
                self._buckets[key] = bucket
            else:
                self._prune_bucket(bucket, cutoff)
            bucket.append(now)
            return len(bucket)

    def reset(self, key: str) -> None:
        with self._lock:
            self._buckets.pop(key, None)

    def clear(self) -> None:
        with self._lock:
            self._buckets.clear()


rate_limiter = RateLimiter()


def enforce_rate_limit(
    key: str,
    *,
    limit: int,
    window_seconds: int,
    detail: str = "too many requests, please try again later",
) -> None:
    allowed, retry_after = rate_limiter.hit(key, limit=limit, window_seconds=window_seconds)
    if not allowed:
        raise HTTPException(
            status_code=429,
            detail={"error": detail},
            headers={"Retry-After": str(retry_after)},
        )


def enforce_not_locked(
    key: str,
    *,
    limit: int,
    window_seconds: int,
    detail: str = "too many failed attempts, please try again later",
) -> None:
    blocked, retry_after = rate_limiter.check_blocked(key, limit=limit, window_seconds=window_seconds)
    if blocked:
        raise HTTPException(
            status_code=429,
            detail={"error": detail},
            headers={"Retry-After": str(retry_after)},
        )


async def read_upload_bytes_limited(
    upload: UploadFile,
    *,
    max_bytes: int,
    chunk_size: int = 65536,
) -> bytes:
    chunks: list[bytes] = []
    total = 0
    while True:
        chunk = await upload.read(chunk_size)
        if not chunk:
            break
        total += len(chunk)
        if total > max_bytes:
            raise HTTPException(
                status_code=413,
                detail={"error": f"file size exceeds limit ({max_bytes} bytes)"},
            )
        chunks.append(chunk)
    return b"".join(chunks)
