import json
import os
import tempfile
import time
import unittest
from datetime import datetime, timezone
from pathlib import Path
from types import SimpleNamespace


ROOT_DIR = Path(__file__).resolve().parents[1]
ROOT_CONFIG_FILE = ROOT_DIR / "config.json"


class ConfigLoadingTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls) -> None:
        cls._created_root_config = False
        if not ROOT_CONFIG_FILE.exists():
            ROOT_CONFIG_FILE.write_text(json.dumps({"auth-key": "test-auth"}), encoding="utf-8")
            cls._created_root_config = True

        from services import config as config_module

        cls.config_module = config_module

    @classmethod
    def tearDownClass(cls) -> None:
        if cls._created_root_config and ROOT_CONFIG_FILE.exists():
            ROOT_CONFIG_FILE.unlink()

    def test_load_settings_ignores_directory_config_path(self) -> None:
        with tempfile.TemporaryDirectory() as tmp_dir:
            base_dir = Path(tmp_dir)
            data_dir = base_dir / "data"
            config_dir = base_dir / "config.json"
            os_auth_key = "env-auth"

            config_dir.mkdir()

            module = self.config_module
            old_base_dir = module.BASE_DIR
            old_data_dir = module.DATA_DIR
            old_config_file = module.CONFIG_FILE
            old_env_auth_key = module.os.environ.get("CHATGPT2API_AUTH_KEY")
            try:
                module.BASE_DIR = base_dir
                module.DATA_DIR = data_dir
                module.CONFIG_FILE = config_dir
                module.os.environ["CHATGPT2API_AUTH_KEY"] = os_auth_key

                settings = module._load_settings()

                self.assertEqual(settings.auth_key, os_auth_key)
                self.assertEqual(settings.refresh_account_interval_minute, 5)
            finally:
                module.BASE_DIR = old_base_dir
                module.DATA_DIR = old_data_dir
                module.CONFIG_FILE = old_config_file
                if old_env_auth_key is None:
                    module.os.environ.pop("CHATGPT2API_AUTH_KEY", None)
                else:
                    module.os.environ["CHATGPT2API_AUTH_KEY"] = old_env_auth_key

    def test_image_model_mappings_default_and_override(self) -> None:
        module = self.config_module
        with tempfile.TemporaryDirectory() as tmp_dir:
            config_path = Path(tmp_dir) / "config.json"
            config_path.write_text(json.dumps({"auth-key": "test-auth"}), encoding="utf-8")
            store = module.ConfigStore(config_path)

            self.assertEqual(store.image_model_mappings["gpt-image-2"], "gpt-5-5")
            self.assertEqual(store.image_model_mappings["codex-gpt-image-2"], "codex-gpt-image-2")

            store.update({"image_model_mappings": {"gpt-image-2": "auto", "custom-image": "gpt-5-3-mini"}})

            self.assertEqual(store.image_model_mappings["gpt-image-2"], "auto")
            self.assertEqual(store.image_model_mappings["custom-image"], "gpt-5-3-mini")
            self.assertEqual(store.get()["image_model_mappings"]["codex-gpt-image-2"], "codex-gpt-image-2")

    def test_default_image_model_setting_and_validation(self) -> None:
        module = self.config_module
        with tempfile.TemporaryDirectory() as tmp_dir:
            config_path = Path(tmp_dir) / "config.json"
            config_path.write_text(json.dumps({"auth-key": "test-auth"}), encoding="utf-8")
            store = module.ConfigStore(config_path)

            self.assertEqual(store.default_image_model, "")
            self.assertEqual(store.get()["default_image_model"], "")

            store.update({"default_image_model": "  gpt-image-2.6-sunburst  "})
            self.assertEqual(store.default_image_model, "gpt-image-2.6-sunburst")
            self.assertEqual(store.get()["default_image_model"], "gpt-image-2.6-sunburst")

            with self.assertRaisesRegex(ValueError, "default_image_model"):
                store.update({"default_image_model": "m" * (module.MAX_DEFAULT_IMAGE_MODEL_LENGTH + 1)})

    def test_sensitive_registration_settings_are_not_returned_and_blank_updates_preserve_them(self) -> None:
        module = self.config_module
        with tempfile.TemporaryDirectory() as tmp_dir:
            config_path = Path(tmp_dir) / "config.json"
            config_path.write_text(
                json.dumps(
                    {
                        "auth-key": "test-auth",
                        "smtp_password": "smtp-secret",
                        "linuxdo_client_secret": "linuxdo-secret",
                    }
                ),
                encoding="utf-8",
            )
            store = module.ConfigStore(config_path)

            public = store.get()
            self.assertNotIn("smtp_password", public)
            self.assertNotIn("linuxdo_client_secret", public)
            self.assertTrue(public["smtp_password_set"])
            self.assertTrue(public["linuxdo_client_secret_set"])

            store.update({"smtp_password": "", "linuxdo_client_secret": ""})

            self.assertEqual(store.smtp_password, "smtp-secret")
            self.assertEqual(store.linuxdo_client_secret, "linuxdo-secret")

    def test_cleanup_old_images_keeps_recent_recorded_files_and_removes_old_orphans(self) -> None:
        module = self.config_module
        with tempfile.TemporaryDirectory() as tmp_dir:
            base_dir = Path(tmp_dir)
            data_dir = base_dir / "data"
            config_path = base_dir / "config.json"
            config_path.write_text(json.dumps({"auth-key": "test-auth", "image_retention_days": 30}), encoding="utf-8")
            old_data_dir = module.DATA_DIR
            try:
                module.DATA_DIR = data_dir
                store = module.ConfigStore(config_path)
                keep = data_dir / "images" / "2026" / "05" / "29" / "keep.png"
                orphan = data_dir / "images" / "2026" / "05" / "01" / "orphan.png"
                keep.parent.mkdir(parents=True)
                orphan.parent.mkdir(parents=True)
                keep.write_bytes(b"keep")
                orphan.write_bytes(b"orphan")
                old_timestamp = time.time() - 40 * 86400
                os.utime(keep, (old_timestamp, old_timestamp))
                os.utime(orphan, (old_timestamp, old_timestamp))
                store._storage_backend = SimpleNamespace(
                    load_image_records=lambda: [
                        {
                            "url": "http://127.0.0.1:8000/images/2026/05/29/keep.png",
                            "created_at": datetime.now(timezone.utc).isoformat(),
                        }
                    ]
                )

                removed = store.cleanup_old_images()

                self.assertEqual(removed, 1)
                self.assertTrue(keep.exists())
                self.assertFalse(orphan.exists())
            finally:
                module.DATA_DIR = old_data_dir

    def test_system_announcement_lifecycle_versioning_and_validation(self) -> None:
        module = self.config_module
        with tempfile.TemporaryDirectory() as tmp_dir:
            config_path = Path(tmp_dir) / "config.json"
            config_path.write_text(json.dumps({"auth-key": "test-auth"}), encoding="utf-8")
            store = module.ConfigStore(config_path)

            # Default disabled state
            self.assertFalse(store.system_announcement_enabled)
            self.assertEqual(
                store.get_public_announcement(),
                {"enabled": False, "title": "", "content": "", "updated_at": "", "version": ""},
            )

            # Draft content while disabled must not leak through public payload
            store.update(
                {
                    "system_announcement_enabled": False,
                    "system_announcement_title": "未发布草稿",
                    "system_announcement_content": "## 内部草稿",
                }
            )
            self.assertEqual(
                store.get_public_announcement(),
                {"enabled": False, "title": "", "content": "", "updated_at": "", "version": ""},
            )

            # Enabling publishes announcement with version and fallback title when empty
            store.update(
                {
                    "system_announcement_enabled": True,
                    "system_announcement_title": "",
                    "system_announcement_content": "**欢迎使用**\r\n\r\n- 支持 Markdown",
                    "system_announcement_updated_at": "1999-01-01T00:00:00+00:00",
                }
            )
            published = store.get_public_announcement()
            self.assertTrue(published["enabled"])
            self.assertEqual(published["title"], "系统公告")
            self.assertEqual(published["content"], "**欢迎使用**\n\n- 支持 Markdown")
            self.assertTrue(published["updated_at"])
            self.assertNotEqual(published["updated_at"], "1999-01-01T00:00:00+00:00")
            self.assertEqual(len(str(published["version"])), 16)

            # Updating unrelated settings keeps announcement updated_at and version unchanged
            store.update(
                {
                    "proxy": "http://127.0.0.1:7890",
                    "system_announcement_enabled": True,
                    "system_announcement_title": "",
                    "system_announcement_content": "**欢迎使用**\n\n- 支持 Markdown",
                }
            )
            unchanged = store.get_public_announcement()
            self.assertEqual(unchanged["updated_at"], published["updated_at"])
            self.assertEqual(unchanged["version"], published["version"])

            # Updating announcement content generates a new version
            store.update({"system_announcement_content": "## 更新内容\n\n维护已完成"})
            updated_pub = store.get_public_announcement()
            self.assertNotEqual(updated_pub["version"], published["version"])

            # Validation limits
            with self.assertRaisesRegex(ValueError, "system_announcement_title"):
                store.update({"system_announcement_title": "a" * (module.MAX_SYSTEM_ANNOUNCEMENT_TITLE_LENGTH + 1)})
            with self.assertRaisesRegex(ValueError, "system_announcement_content"):
                store.update({"system_announcement_content": "b" * (module.MAX_SYSTEM_ANNOUNCEMENT_CONTENT_LENGTH + 1)})


if __name__ == "__main__":
    unittest.main()
