from __future__ import annotations

import json
import os
from pathlib import Path
import tempfile
import unittest
from unittest import mock

os.environ["STORAGE_BACKEND"] = "json"
os.environ.setdefault("CHATGPT2API_AUTH_KEY", "announcement-admin-key-123456")

from fastapi import FastAPI
from fastapi.testclient import TestClient

import api.support as api_support
import api.system as api_system
from services.auth_service import AuthService
from services.config import ConfigStore
from services.storage.database_storage import DatabaseStorageBackend
from services.storage.json_storage import JSONStorageBackend


class SystemAnnouncementApiTests(unittest.TestCase):
    def test_public_announcement_api_and_admin_settings_flow(self) -> None:
        with tempfile.TemporaryDirectory() as tmp_dir:
            root = Path(tmp_dir)
            config_path = root / "config.json"
            config_path.write_text(
                json.dumps({"auth-key": "announcement-admin-key-123456"}),
                encoding="utf-8",
            )
            store = ConfigStore(config_path)
            db_storage = DatabaseStorageBackend(f"sqlite:///{(root / 'ann.db').as_posix()}")
            store._storage_backend = db_storage
            auth = AuthService(JSONStorageBackend(root / "accounts.json"))
            _, user_token = auth.create_user(email="viewer@example.com", password="password123", quota=1)

            app = FastAPI()
            app.include_router(api_system.create_router("1.0.0"))

            audit_mock = mock.Mock()
            try:
                with (
                    mock.patch.dict(os.environ, {"CHATGPT2API_AUTH_KEY": "announcement-admin-key-123456"}),
                    mock.patch.object(api_system, "config", store),
                    mock.patch.object(api_support, "config", store),
                    mock.patch.object(api_support, "auth_service", auth),
                    mock.patch.object(api_system, "audit_service", audit_mock),
                ):
                    client = TestClient(app)
                    admin_headers = {"Authorization": "Bearer announcement-admin-key-123456"}
                    user_headers = {"Authorization": f"Bearer {user_token}"}

                    # Unauthenticated visitors can read /api/announcement
                    initial = client.get("/api/announcement")
                    self.assertEqual(initial.status_code, 200, initial.text)
                    self.assertEqual(
                        initial.json()["announcement"],
                        {"enabled": False, "title": "", "content": "", "updated_at": "", "version": ""},
                    )

                    # Non-admin user cannot update announcement settings
                    denied = client.post(
                        "/api/settings",
                        headers=user_headers,
                        json={
                            "system_announcement_enabled": True,
                            "system_announcement_content": "unauthorized",
                        },
                    )
                    self.assertEqual(denied.status_code, 403, denied.text)

                    # Admin saves draft while disabled -> not exposed publicly
                    draft_resp = client.post(
                        "/api/settings",
                        headers=admin_headers,
                        json={
                            "system_announcement_enabled": False,
                            "system_announcement_title": "维护草稿",
                            "system_announcement_content": "暂不公开",
                        },
                    )
                    self.assertEqual(draft_resp.status_code, 200, draft_resp.text)
                    self.assertEqual(audit_mock.add.call_count, 1)
                    hidden_public = client.get("/api/announcement")
                    self.assertEqual(hidden_public.status_code, 200)
                    self.assertFalse(hidden_public.json()["announcement"]["enabled"])
                    self.assertEqual(hidden_public.json()["announcement"]["content"], "")

                    # Admin enables announcement with Markdown content
                    markdown_body = "## 系统维护通知\n\n- 支持 **Markdown** 展示\n- 详情见 [文档](https://example.com)"
                    publish_resp = client.post(
                        "/api/settings",
                        headers=admin_headers,
                        json={
                            "system_announcement_enabled": True,
                            "system_announcement_title": "四月版本更新",
                            "system_announcement_content": markdown_body,
                        },
                    )
                    self.assertEqual(publish_resp.status_code, 200, publish_resp.text)
                    self.assertEqual(audit_mock.add.call_count, 2)

                    # Unauthenticated visitor immediately sees published Markdown announcement
                    public_resp = client.get("/api/announcement")
                    self.assertEqual(public_resp.status_code, 200, public_resp.text)
                    ann = public_resp.json()["announcement"]
                    self.assertTrue(ann["enabled"])
                    self.assertEqual(ann["title"], "四月版本更新")
                    self.assertEqual(ann["content"], markdown_body)
                    self.assertTrue(ann["version"])
                    self.assertTrue(ann["updated_at"])

                    # Saving unrelated settings does not emit announcement audit log or bump version
                    other_resp = client.post(
                        "/api/settings",
                        headers=admin_headers,
                        json={
                            "image_retention_days": 14,
                            "system_announcement_enabled": True,
                            "system_announcement_title": "四月版本更新",
                            "system_announcement_content": markdown_body,
                        },
                    )
                    self.assertEqual(other_resp.status_code, 200, other_resp.text)
                    self.assertEqual(audit_mock.add.call_count, 2)
                    after_other = client.get("/api/announcement").json()["announcement"]
                    self.assertEqual(after_other["version"], ann["version"])

                    # Oversize content returns 400
                    too_long = client.post(
                        "/api/settings",
                        headers=admin_headers,
                        json={"system_announcement_content": "x" * 20001},
                    )
                    self.assertEqual(too_long.status_code, 400, too_long.text)
            finally:
                db_storage.close()


if __name__ == "__main__":
    unittest.main()
