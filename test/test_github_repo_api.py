from __future__ import annotations

import os
import unittest
from unittest import mock

from fastapi import FastAPI
from fastapi.testclient import TestClient

import api.system as api_system
from services.github_service import DEFAULT_GITHUB_REPO, GithubRepoService


class GithubRepoApiTests(unittest.TestCase):
    def test_service_caches_success_and_preserves_stale_value_on_error(self) -> None:
        service = GithubRepoService(success_ttl_seconds=60.0, error_ttl_seconds=10.0)
        with (
            mock.patch.object(service, "_fetch_stars_remote", side_effect=[42, None]) as fetch_mock,
            mock.patch("services.github_service.time.monotonic", side_effect=[100.0, 100.0, 120.0, 200.0, 200.0]),
        ):
            first = service.get_repo_info()
            self.assertEqual(first["repo"], DEFAULT_GITHUB_REPO)
            self.assertEqual(first["url"], f"https://github.com/{DEFAULT_GITHUB_REPO}")
            self.assertEqual(first["stars"], 42)
            self.assertEqual(fetch_mock.call_count, 1)

            cached = service.get_repo_info()
            self.assertEqual(cached["stars"], 42)
            self.assertEqual(fetch_mock.call_count, 1)

            stale = service.get_repo_info()
            self.assertEqual(stale["stars"], 42)
            self.assertEqual(fetch_mock.call_count, 2)

    def test_public_endpoint_returns_repo_info_and_ignores_invalid_env_slug(self) -> None:
        service = GithubRepoService(success_ttl_seconds=60.0, error_ttl_seconds=10.0)
        app = FastAPI()
        app.include_router(api_system.create_router("1.0.0"))

        with (
            mock.patch.dict(os.environ, {"YANAI_GITHUB_REPO": "https://evil.example/a/b"}),
            mock.patch.object(api_system, "github_repo_service", service),
            mock.patch.object(service, "_fetch_stars_remote", return_value=22),
        ):
            client = TestClient(app)
            response = client.get("/api/github/repo")
            self.assertEqual(response.status_code, 200, response.text)
            self.assertEqual(
                response.json(),
                {
                    "repo": DEFAULT_GITHUB_REPO,
                    "url": f"https://github.com/{DEFAULT_GITHUB_REPO}",
                    "stars": 22,
                },
            )

    def test_falls_back_to_direct_when_proxy_fails(self) -> None:
        service = GithubRepoService(success_ttl_seconds=60.0, error_ttl_seconds=10.0)
        with (
            mock.patch(
                "services.github_service.proxy_settings.build_session_kwargs",
                return_value={"verify": True, "proxy": "http://127.0.0.1:3067"},
            ),
            mock.patch.object(service, "_fetch_stars_with_kwargs", side_effect=[None, 302]) as fetch_mock,
        ):
            info = service.get_repo_info()
            self.assertEqual(info["stars"], 302)
            self.assertEqual(fetch_mock.call_count, 2)
            self.assertEqual(fetch_mock.call_args_list[0].args[2], {"verify": True, "proxy": "http://127.0.0.1:3067"})
            self.assertEqual(fetch_mock.call_args_list[1].args[2], {"verify": True})


if __name__ == "__main__":
    unittest.main()
