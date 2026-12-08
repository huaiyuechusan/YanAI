from __future__ import annotations

import base64
from concurrent.futures import ThreadPoolExecutor
from io import BytesIO
import json
import os
from pathlib import Path
import tempfile
import threading
import time
from types import SimpleNamespace
import unittest
from unittest import mock

os.environ["STORAGE_BACKEND"] = "json"
os.environ.setdefault("CHATGPT2API_AUTH_KEY", "original-secret-key-123456")

from fastapi import FastAPI
from fastapi.testclient import TestClient
from PIL import Image

import api.ai as api_ai
import api.app as api_app
import api.prompts as api_prompts
import api.support as api_support
import api.system as api_system
import api.users as api_users
from services.auth_service import AuthService
from services.channel_service import ChannelService
from services.config import ConfigStore, config
from services import linuxdo_oauth_service
from services.openai_backend_api import OpenAIBackendAPI
from services.prompt_service import PromptLibraryService
from services import registration_security
from services.storage.database_storage import DatabaseStorageBackend
from services.storage.json_storage import JSONStorageBackend
from services import webdav_service
from utils.rate_limit import rate_limiter

def _make_png_bytes() -> bytes:
    buf = BytesIO()
    Image.new("RGB", (1, 1), (255, 255, 255)).save(buf, format="PNG")
    return buf.getvalue()


VALID_PNG_BYTES = _make_png_bytes()
VALID_PNG_B64 = base64.b64encode(VALID_PNG_BYTES).decode("ascii")


class SecurityRegressionTests(unittest.TestCase):
    def setUp(self) -> None:
        rate_limiter.clear()
        registration_security.clear_verification_codes()

    def tearDown(self) -> None:
        rate_limiter.clear()
        registration_security.clear_verification_codes()

    # 1. Quota reservation reuse bypass (JSON + SQLite + HTTP API)
    def test_quota_reservation_rejects_duplicate_request_id_in_json_and_db_modes(self) -> None:
        with tempfile.TemporaryDirectory() as tmp_dir:
            root = Path(tmp_dir)
            json_storage = JSONStorageBackend(root / "accounts.json")
            auth = AuthService(json_storage)
            user, _ = auth.create_user(email="quota-json@example.com", password="password123", quota=2)
            user_id = str(user["id"])

            auth.reserve_quota(user_id, 1, "dup-req-1")
            auth.confirm_quota("dup-req-1", 1)
            with self.assertRaisesRegex(ValueError, "already exists"):
                auth.reserve_quota(user_id, 1, "dup-req-1")

            db_storage = DatabaseStorageBackend(f"sqlite:///{(root / 'quota.db').as_posix()}")
            try:
                db_storage.save_users([
                    {
                        "id": "user-db",
                        "email": "quota-db@example.com",
                        "role": "user",
                        "status": "active",
                        "quota": 2,
                        "quota_used": 0,
                    }
                ])
                repo = db_storage.repository_provider.quota_reservations
                repo.reserve("user-db", 1, "dup-db-1")
                repo.confirm("dup-db-1", amount=1)
                with self.assertRaisesRegex(ValueError, "already exists"):
                    repo.reserve("user-db", 1, "dup-db-1")
            finally:
                db_storage.close()

    def test_reusing_x_request_id_header_cannot_bypass_image_quota(self) -> None:
        with tempfile.TemporaryDirectory() as tmp_dir:
            root = Path(tmp_dir)
            storage = JSONStorageBackend(root / "accounts.json")
            auth = AuthService(storage)
            user, token = auth.create_user(email="replay@example.com", password="password123", quota=1)
            channels = mock.Mock()
            channels.has_usable_personal_channel.return_value = False
            channels.call_generation.return_value = (
                {"created": 1, "data": [{"url": "https://cdn.example/out.png"}]},
                "External",
            )
            channels.call_edit.return_value = (
                {"created": 1, "data": [{"url": "https://cdn.example/edit.png"}]},
                "External",
            )

            app = FastAPI()
            app.include_router(api_ai.create_router())

            with (
                mock.patch.object(api_support, "auth_service", auth),
                mock.patch.object(api_ai, "auth_service", auth),
                mock.patch.object(api_ai, "channel_service", channels),
                mock.patch.object(api_ai, "record_image_result"),
                mock.patch.object(api_ai.LoggedCall, "log"),
            ):
                client = TestClient(app)
                headers = {
                    "Authorization": f"Bearer {token}",
                    "X-Request-Id": "attacker-reused-id-001",
                }
                first = client.post(
                    "/v1/images/generations",
                    headers=headers,
                    json={"model": "gpt-image-2", "prompt": "portrait", "n": 1},
                )
                second = client.post(
                    "/v1/images/generations",
                    headers=headers,
                    json={"model": "gpt-image-2", "prompt": "portrait", "n": 4},
                )
                third = client.post(
                    "/v1/images/edits",
                    headers=headers,
                    data={"model": "gpt-image-2", "prompt": "edit", "n": "1"},
                    files={"image": ("a.png", VALID_PNG_BYTES, "image/png")},
                )

            self.assertEqual(first.status_code, 200, first.text)
            self.assertEqual(second.status_code, 429, second.text)
            self.assertEqual(third.status_code, 429, third.text)
            self.assertEqual(auth.get_user(str(user["id"]))["quota"], 0)  # type: ignore[index]

    # 2. SVG Stored XSS rejection, Pillow validation, upload size cap, CSP headers, and email stripping
    def test_prompt_asset_rejects_svg_and_disguised_html_and_sets_static_csp(self) -> None:
        with tempfile.TemporaryDirectory() as tmp_dir:
            root = Path(tmp_dir)
            service = PromptLibraryService(
                JSONStorageBackend(root / "accounts.json"),
                bootstrap_paths=(),
                assets_dir=root / "assets",
            )
            app = FastAPI()
            app.include_router(api_prompts.create_router())

            with (
                mock.patch.object(api_prompts, "prompt_library_service", service),
                mock.patch.object(
                    api_prompts,
                    "require_identity",
                    return_value={"id": "user-1", "name": "User", "role": "user"},
                ),
                mock.patch.object(
                    api_prompts,
                    "require_admin",
                    return_value={"id": "admin", "name": "管理员", "role": "admin"},
                ),
            ):
                client = TestClient(app)
                svg_payload = b'<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>'
                svg_resp = client.post(
                    "/api/me/prompt-assets",
                    files={"file": ("evil.svg", svg_payload, "image/svg+xml")},
                )
                disguised_resp = client.post(
                    "/api/me/prompt-assets",
                    files={"file": ("evil.png", svg_payload, "image/png")},
                )
                admin_svg_resp = client.post(
                    "/api/admin/prompt-assets",
                    files={"file": ("evil.svg", svg_payload, "image/svg+xml")},
                )
                valid_resp = client.post(
                    "/api/me/prompt-assets",
                    files={"file": ("ok.png", VALID_PNG_BYTES, "image/png")},
                )
                oversize_resp = client.post(
                    "/api/me/prompt-assets",
                    files={"file": ("huge.png", b"A" * (10 * 1024 * 1024 + 1), "image/png")},
                )

            self.assertEqual(svg_resp.status_code, 400, svg_resp.text)
            self.assertEqual(disguised_resp.status_code, 400, disguised_resp.text)
            self.assertEqual(admin_svg_resp.status_code, 400, admin_svg_resp.text)
            self.assertEqual(valid_resp.status_code, 200, valid_resp.text)
            self.assertEqual(oversize_resp.status_code, 413, oversize_resp.text)

            # Verify public/shared prompts strip owner_email for other users
            owner = {"id": "u-owner", "name": "Owner", "email": "secret-owner@example.com", "role": "user"}
            other = {"id": "u-other", "name": "Other", "email": "other@example.com", "role": "user"}
            created = service.create_user_prompt({"title": "T", "prompt": "P"}, owner)
            service.submit_user_prompt(created["id"], owner)
            service.approve_prompt(created["id"], {"id": "admin", "name": "管理员", "role": "admin"})
            share = service.create_share({"title": "S", "prompt": "P"}, owner)

            available_for_other = service.list_available_prompts(other)
            self.assertEqual(len(available_for_other), 1)
            self.assertNotIn("owner_email", available_for_other[0])
            shared_item = service.get_shared_prompt(share["share_id"])
            self.assertIsNotNone(shared_item)
            self.assertNotIn("owner_email", shared_item or {})

    def test_app_middleware_adds_security_headers_and_static_sandbox_csp(self) -> None:
        with tempfile.TemporaryDirectory() as tmp_dir:
            root = Path(tmp_dir)
            images_dir = root / "images"
            assets_dir = root / "prompt-assets"
            images_dir.mkdir()
            assets_dir.mkdir()
            (images_dir / "sample.png").write_bytes(VALID_PNG_BYTES)
            (assets_dir / "sample.png").write_bytes(VALID_PNG_BYTES)

            fake_config = SimpleNamespace(
                app_version="1.0.0",
                images_dir=images_dir,
                prompt_assets_dir=assets_dir,
                cleanup_old_images=lambda: 0,
            )
            with (
                mock.patch.object(api_app, "config", fake_config),
                mock.patch.object(api_app, "start_account_refresh_watcher", return_value=mock.Mock(join=lambda **_: None)),
                mock.patch.object(api_app, "start_quota_reservation_watcher", return_value=mock.Mock(join=lambda **_: None)),
            ):
                app = api_app.create_app()
                with TestClient(app) as client:
                    asset_resp = client.get("/prompt-assets/sample.png")
                    image_resp = client.get("/images/sample.png")

            self.assertEqual(asset_resp.status_code, 200)
            self.assertEqual(asset_resp.headers.get("x-content-type-options"), "nosniff")
            self.assertEqual(asset_resp.headers.get("x-frame-options"), "DENY")
            self.assertIn("sandbox", asset_resp.headers.get("content-security-policy", ""))
            self.assertIn("script-src 'none'", asset_resp.headers.get("content-security-policy", ""))
            self.assertEqual(image_resp.status_code, 200)
            self.assertIn("sandbox", image_resp.headers.get("content-security-policy", ""))
            self.assertTrue(image_resp.headers.get("cache-control", "").startswith("private,"))

    # 3. Personal channel & WebDAV SSRF, timeout cap, proxy isolation, and admin WebDAV isolation
    def test_personal_image_channel_blocks_ssrf_clamps_timeout_and_isolates_proxy_and_webdav(self) -> None:
        with tempfile.TemporaryDirectory() as tmp_dir:
            root = Path(tmp_dir)
            storage = JSONStorageBackend(root / "accounts.json")
            auth = AuthService(storage)
            user, _ = auth.create_user(email="ssrf@example.com", password="password123", quota=0)
            user_id = str(user["id"])

            for bad_url in (
                "http://127.0.0.1:8000",
                "http://localhost:80",
                "http://169.254.169.254/latest/meta-data",
                "http://postgres:5432",
                "http://10.0.0.5/v1",
                "https://api.example.com/v1?x=1",
                "https://api.example.com/v1#frag",
                "file:///etc/passwd",
            ):
                with self.subTest(bad_url=bad_url):
                    with self.assertRaises(ValueError):
                        auth.save_user_image_channel_config(
                            user_id,
                            {"enabled": True, "base_url": bad_url, "api_key": "sk-test"},
                        )

            saved = auth.save_user_image_channel_config(
                user_id,
                {
                    "enabled": True,
                    "base_url": "https://api.public-example.com/v1",
                    "api_key": "sk-test",
                    "timeout": 99999,
                },
            )
            self.assertEqual(saved["timeout"], 60)

            channels = ChannelService(storage)
            with mock.patch("utils.url_security.socket.getaddrinfo", return_value=[(2, 1, 6, "", ("127.0.0.1", 443))]):
                test_res = channels.test_personal_channel_models(
                    {
                        "enabled": True,
                        "base_url": "https://rebind.public-example.com/v1",
                        "api_key": "sk-test",
                    },
                    owner_user_id=user_id,
                )
            self.assertFalse(test_res["ok"])
            self.assertIn("restricted", str(test_res["error"]).lower())

            # Personal channel session must not inherit admin proxy
            with mock.patch("services.channel_service.proxy_settings.build_session_kwargs") as proxy_kwargs:
                personal_session = channels._session({"_personal_channel": True, "api_key": "sk-test"})
                personal_session.close()
            proxy_kwargs.assert_not_called()

            # Personal channel response capped to n items and never uploaded to admin WebDAV
            fake_response = SimpleNamespace(
                ok=True,
                status_code=200,
                text="",
                json=lambda: {
                    "created": 1,
                    "data": [{"b64_json": VALID_PNG_B64} for _ in range(10)],
                },
            )
            with (
                mock.patch("services.protocol.conversation.save_image_bytes", return_value="http://site/images/x.png"),
                mock.patch("services.webdav_service.upload_generated_image_bytes") as admin_webdav_upload,
            ):
                normalized = ChannelService._normalize_response(
                    fake_response,
                    {"prompt": "p", "n": 1, "_image_storage_identity": {"id": user_id, "role": "user"}},
                    is_personal_channel=True,
                )
            self.assertEqual(len(normalized["data"]), 1)
            admin_webdav_upload.assert_not_called()

            # Personal channel error body must not be echoed back
            error_response = SimpleNamespace(ok=False, status_code=500, text="INTERNAL_SECRET_BODY")
            with self.assertRaises(RuntimeError) as ctx:
                ChannelService._normalize_response(error_response, {"prompt": "p", "n": 1}, is_personal_channel=True)
            self.assertNotIn("INTERNAL_SECRET_BODY", str(ctx.exception))

    def test_user_webdav_blocks_ssrf_and_redirects(self) -> None:
        users = [{"id": "user-a", "email": "a@example.com", "role": "user", "status": "active", "webdav_config": {}}]

        class FakeStorage:
            def load_users(self):
                return users

            def save_users(self, next_users):
                users[:] = next_users

        fake_config = SimpleNamespace(
            get_repository_provider=lambda: None,
            get_storage_backend=lambda: FakeStorage(),
        )
        with mock.patch.object(webdav_service, "config", fake_config):
            for bad_url in (
                "http://127.0.0.1:8080/dav",
                "http://169.254.169.254/latest",
                "http://localhost/dav",
                "http://postgres:5432/dav",
                "http://192.168.1.1/dav",
            ):
                with self.subTest(bad_url=bad_url):
                    with self.assertRaises(ValueError):
                        webdav_service.save_webdav_config("user", {"enabled": True, "url": bad_url}, user_id="user-a")

        with mock.patch("utils.url_security.socket.getaddrinfo", return_value=[(2, 1, 6, "", ("169.254.169.254", 80))]):
            with self.assertRaisesRegex(ValueError, "restricted"):
                webdav_service._request_public("PUT", "https://rebind.example.com/dav/a.png")

    def test_openai_backend_blocks_local_file_read_and_private_image_url(self) -> None:
        backend = object.__new__(OpenAIBackendAPI)
        backend.user_agent = "test"
        backend.fp = {"impersonate": "edge101"}

        with self.assertRaisesRegex(ValueError, "not allowed"):
            backend._decode_image_base64("file:///etc/passwd")
        with self.assertRaises(Exception):
            backend._decode_image_base64(str(Path(__file__).resolve()))
        with self.assertRaisesRegex(ValueError, "private|restricted|local"):
            backend._decode_image_base64("http://127.0.0.1:8000/secret.png")

    # 4. Fixed admin login (admin@163.com + original auth-key), reserved email protection, brute-force lockout, session revocation
    def test_fixed_admin_account_login_lockout_and_reserved_email_protection(self) -> None:
        with tempfile.TemporaryDirectory() as tmp_dir:
            root = Path(tmp_dir)
            storage = JSONStorageBackend(root / "accounts.json")
            auth = AuthService(storage)

            # Regular users cannot register or take admin@163.com
            self.assertTrue(auth.email_exists("admin@163.com"))
            with self.assertRaisesRegex(ValueError, "already exists"):
                auth.create_user(email="admin@163.com", password="password123")

            app = FastAPI()
            app.include_router(api_system.create_router("1.0.0"))
            app.include_router(api_users.create_router())

            fake_cfg = SimpleNamespace(
                auth_key="original-secret-key-123456",
                admin_email="admin@163.com",
                allow_user_registration=True,
                email_verification_enabled=False,
                email_domain_whitelist_enabled=False,
                email_alias_restriction_enabled=False,
                get=lambda: {},
                update=lambda data: data,
                get_storage_backend=lambda: storage,
                get_proxy_settings=lambda: "",
            )

            with (
                mock.patch.object(api_system, "auth_service", auth),
                mock.patch.object(api_users, "auth_service", auth),
                mock.patch.object(api_support, "auth_service", auth),
                mock.patch("services.auth_service.config", fake_cfg),
                mock.patch.object(api_support, "config", fake_cfg),
                mock.patch.object(api_system, "config", fake_cfg),
                mock.patch.object(api_users, "config", fake_cfg),
            ):
                client = TestClient(app)

                # Empty email + Bearer key on /auth/login is rejected (no direct key login endpoint)
                bearer_login = client.post(
                    "/auth/login",
                    json={},
                    headers={"Authorization": "Bearer original-secret-key-123456"},
                )
                self.assertEqual(bearer_login.status_code, 400, bearer_login.text)

                # Successful admin login with admin@163.com + original auth-key returns a session token (not raw auth-key)
                ok_resp = client.post(
                    "/auth/login",
                    json={"email": "admin@163.com", "password": "original-secret-key-123456"},
                )
                self.assertEqual(ok_resp.status_code, 200, ok_resp.text)
                payload = ok_resp.json()
                self.assertEqual(payload["role"], "admin")
                self.assertEqual(payload["email"], "admin@163.com")
                self.assertTrue(str(payload["token"]).startswith("yai-"))
                self.assertNotEqual(payload["token"], "original-secret-key-123456")

                # Session token grants admin access
                admin_users_resp = client.get(
                    "/api/admin/users",
                    headers={"Authorization": f"Bearer {payload['token']}"},
                )
                self.assertEqual(admin_users_resp.status_code, 200, admin_users_resp.text)

                # Brute-force lockout after 5 wrong passwords
                for _ in range(5):
                    bad = client.post(
                        "/auth/login",
                        json={"email": "admin@163.com", "password": "wrong-password"},
                    )
                    self.assertEqual(bad.status_code, 401, bad.text)
                locked = client.post(
                    "/auth/login",
                    json={"email": "admin@163.com", "password": "original-secret-key-123456"},
                )
                self.assertEqual(locked.status_code, 429, locked.text)
                self.assertIn("retry-after", {k.lower() for k in locked.headers})

                # Password reset and user disable revoke existing user sessions
                normal_user, normal_token = auth.create_user(email="u1@example.com", password="password123")
                self.assertIsNotNone(auth.authenticate(normal_token))
                auth.reset_password(str(normal_user["id"]), "newpassword123")
                self.assertIsNone(auth.authenticate(normal_token))

                _, new_token = auth.login_user(email="u1@example.com", password="newpassword123")
                self.assertIsNotNone(auth.authenticate(new_token))
                auth.update_user(str(normal_user["id"]), {"status": "disabled"})
                self.assertIsNone(auth.authenticate(new_token))

    # 5. Registration email verification TOCTOU race condition & rate limit
    def test_email_verification_concurrent_cooldown_prevents_duplicate_sends(self) -> None:
        old_config = dict(config.data)
        try:
            config.data.update(
                {
                    "email_verification_enabled": True,
                    "email_domain_whitelist_enabled": False,
                    "email_alias_restriction_enabled": False,
                    "smtp_host": "smtp.example.com",
                    "smtp_from_email": "notice@example.com",
                }
            )
            send_count = 0
            count_lock = threading.Lock()

            def slow_send(*_args, **_kwargs) -> None:
                nonlocal send_count
                time.sleep(0.05)
                with count_lock:
                    send_count += 1

            def trigger(_: int) -> bool:
                try:
                    registration_security.send_registration_verification_code("race@example.com")
                    return True
                except ValueError:
                    return False

            with mock.patch.object(registration_security, "_send_email", side_effect=slow_send):
                with ThreadPoolExecutor(max_workers=6) as executor:
                    results = list(executor.map(trigger, range(6)))

            self.assertEqual(sum(1 for item in results if item), 1)
            self.assertEqual(send_count, 1)
        finally:
            config.data = old_config

    # 6. Config sensitive keys (DATABASE_URL, GIT_TOKEN, auth-key) never leaked or writable via settings API
    def test_config_hides_database_url_and_git_token_and_blocks_forbidden_updates(self) -> None:
        with tempfile.TemporaryDirectory() as tmp_dir:
            root = Path(tmp_dir)
            config_path = root / "config.json"
            config_path.write_text(
                json.dumps(
                    {
                        "auth-key": "super-secret-auth-key",
                        "DATABASE_URL": "postgresql://yanai:secretpass@db.internal:5432/yanai",
                        "GIT_TOKEN": "ghp_secret_token",
                        "STORAGE_BACKEND": "postgres",
                        "smtp_password": "smtp-secret",
                    }
                ),
                encoding="utf-8",
            )
            store = ConfigStore(config_path)
            db_storage = DatabaseStorageBackend(f"sqlite:///{(root / 'settings.db').as_posix()}")
            try:
                store._storage_backend = db_storage
                public = store.get()
                for forbidden in ("auth-key", "DATABASE_URL", "database_url", "GIT_TOKEN", "git_token", "STORAGE_BACKEND", "smtp_password"):
                    self.assertNotIn(forbidden, public)

                persisted = db_storage.repository_provider.system_config.list_settings()
                self.assertNotIn("DATABASE_URL", persisted)
                self.assertNotIn("GIT_TOKEN", persisted)
                self.assertNotIn("auth-key", persisted)

                for key in ("auth-key", "DATABASE_URL", "GIT_TOKEN", "STORAGE_BACKEND", "image_webdav_config"):
                    with self.subTest(forbidden_key=key):
                        with self.assertRaisesRegex(ValueError, "cannot be modified"):
                            store.update({key: "hijacked"})

                # Allowed key still updates cleanly
                updated = store.update({"image_retention_days": 20, "unknown_arbitrary_key": "ignored"})
                self.assertEqual(updated["image_retention_days"], 20)
                self.assertNotIn("unknown_arbitrary_key", store.data)
            finally:
                db_storage.close()

    # 7. Public /health does not expose storage internals; OAuth checks state cookie and base_url
    def test_public_health_is_minimal_and_oauth_enforces_state_cookie_and_base_url(self) -> None:
        with tempfile.TemporaryDirectory() as tmp_dir:
            root = Path(tmp_dir)
            db_storage = DatabaseStorageBackend(f"sqlite:///{(root / 'health.db').as_posix()}")
            try:
                app = FastAPI()
                app.include_router(api_system.create_router("1.0.0"))
                fake_cfg = SimpleNamespace(
                    get_storage_backend=lambda: db_storage,
                    auth_key="original-secret-key-123456",
                    admin_email="admin@163.com",
                )
                with (
                    mock.patch.object(api_system, "config", fake_cfg),
                    mock.patch.object(api_support, "config", fake_cfg),
                ):
                    client = TestClient(app)
                    public_health = client.get("/health")
                    admin_health = client.get(
                        "/api/health",
                        headers={"Authorization": "Bearer original-secret-key-123456"},
                    )

                self.assertEqual(public_health.status_code, 200)
                self.assertEqual(public_health.json(), {"status": "healthy"})
                self.assertEqual(admin_health.status_code, 200)
                self.assertIn("storage", admin_health.json())
            finally:
                db_storage.close()

        # OAuth ignores untrusted X-Forwarded-Host and enforces state cookie
        old_config = dict(config.data)
        try:
            config.data.update(
                {
                    "base_url": "https://trusted.example.com",
                    "linuxdo_oauth_enabled": True,
                    "linuxdo_client_id": "cid",
                    "linuxdo_client_secret": "csec",
                }
            )
            fake_req = SimpleNamespace(
                headers={"x-forwarded-host": "evil.attacker.com", "host": "evil.attacker.com"},
                url=SimpleNamespace(scheme="http", netloc="127.0.0.1:8000"),
                cookies={},
            )
            self.assertEqual(linuxdo_oauth_service.request_base_url(fake_req), "https://trusted.example.com")  # type: ignore[arg-type]
            _, state = linuxdo_oauth_service.start_authorization(fake_req)  # type: ignore[arg-type]
            with self.assertRaisesRegex(ValueError, "cookie mismatch"):
                linuxdo_oauth_service.authenticate_callback(fake_req, "code-123", state)  # type: ignore[arg-type]
        finally:
            config.data = old_config

    def test_redeem_rate_limit_and_image_edits_upload_bounds(self) -> None:
        with tempfile.TemporaryDirectory() as tmp_dir:
            root = Path(tmp_dir)
            storage = JSONStorageBackend(root / "accounts.json")
            auth = AuthService(storage)
            _, token = auth.create_user(email="limiter@example.com", password="password123", quota=5)

            app = FastAPI()
            app.include_router(api_users.create_router())
            app.include_router(api_ai.create_router())

            with (
                mock.patch.object(api_support, "auth_service", auth),
                mock.patch.object(api_users, "auth_service", auth),
                mock.patch.object(api_ai, "auth_service", auth),
            ):
                client = TestClient(app)
                headers = {"Authorization": f"Bearer {token}"}
                for _ in range(10):
                    resp = client.post("/api/me/redeem", headers=headers, json={"code": "INVALID-CODE"})
                    self.assertEqual(resp.status_code, 400, resp.text)
                throttled = client.post("/api/me/redeem", headers=headers, json={"code": "INVALID-CODE"})
                self.assertEqual(throttled.status_code, 429, throttled.text)

                # Too many reference images on /v1/images/edits
                too_many_files = [
                    ("image", (f"img-{i}.png", VALID_PNG_BYTES, "image/png"))
                    for i in range(api_ai.MAX_EDIT_UPLOAD_FILES + 1)
                ]
                edit_resp = client.post(
                    "/v1/images/edits",
                    headers=headers,
                    data={"model": "gpt-image-2", "prompt": "edit", "n": "1"},
                    files=too_many_files,
                )
                self.assertEqual(edit_resp.status_code, 400, edit_resp.text)


if __name__ == "__main__":
    unittest.main()
