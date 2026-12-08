from __future__ import annotations

from dataclasses import dataclass
from datetime import datetime, timezone
import hashlib
import json
import os
import sys
from pathlib import Path
import time
from urllib.parse import urlparse

from services.storage.base import StorageBackend
from services.repositories.base import RepositoryProvider

BASE_DIR = Path(__file__).resolve().parents[1]
DATA_DIR = BASE_DIR / "data"
CONFIG_FILE = BASE_DIR / "config.json"
VERSION_FILE = BASE_DIR / "VERSION"
DEFAULT_ADMIN_EMAIL = "admin@163.com"
DEFAULT_SYSTEM_ANNOUNCEMENT_TITLE = "系统公告"
MAX_SYSTEM_ANNOUNCEMENT_TITLE_LENGTH = 120
MAX_SYSTEM_ANNOUNCEMENT_CONTENT_LENGTH = 20000
MAX_DEFAULT_IMAGE_MODEL_LENGTH = 128
SYSTEM_SETTING_SECRET_KEYS = {
    "auth-key",
    "smtp_password",
    "linuxdo_client_secret",
    "image_webdav_config",
    "database_url",
    "git_token",
    "storage_backend",
    "git_repo_url",
    "git_branch",
    "git_file_path",
    "git_auth_keys_file_path",
    "git_users_file_path",
    "git_sessions_file_path",
    "git_redeem_codes_file_path",
    "git_channels_file_path",
    "git_prompt_library_file_path",
    "git_image_records_file_path",
}
SYSTEM_SETTING_TRANSIENT_KEYS = {"smtp_password_set", "linuxdo_client_secret_set", "image_webdav_password_set"}
ALLOWED_SETTINGS_UPDATE_KEYS = {
    "proxy",
    "base_url",
    "allow_user_registration",
    "new_user_initial_quota",
    "email_verification_enabled",
    "email_domain_whitelist_enabled",
    "email_alias_restriction_enabled",
    "email_domain_whitelist",
    "smtp_host",
    "smtp_port",
    "smtp_username",
    "smtp_password",
    "smtp_from_email",
    "smtp_use_ssl",
    "smtp_use_starttls",
    "smtp_force_auth_login",
    "linuxdo_oauth_enabled",
    "linuxdo_client_id",
    "linuxdo_client_secret",
    "linuxdo_minimum_trust_level",
    "default_image_model",
    "image_model_mappings",
    "refresh_account_interval_minute",
    "account_lease_ttl_seconds",
    "image_generation_poll_timeout_seconds",
    "image_retention_days",
    "internal_pool_enabled",
    "internal_pool_weight",
    "internal_pool_priority",
    "auto_remove_invalid_accounts",
    "auto_remove_rate_limited_accounts",
    "log_levels",
    "model_pricing",
    "system_announcement_enabled",
    "system_announcement_title",
    "system_announcement_content",
}
FORBIDDEN_SETTINGS_UPDATE_KEYS = {
    "auth-key",
    "database_url",
    "git_token",
    "storage_backend",
    "image_webdav_config",
    "git_repo_url",
    "git_branch",
    "git_file_path",
    "git_auth_keys_file_path",
    "git_users_file_path",
    "git_sessions_file_path",
    "git_redeem_codes_file_path",
    "git_channels_file_path",
    "git_prompt_library_file_path",
    "git_image_records_file_path",
}


def _is_secret_or_infra_key(key: object) -> bool:
    return str(key or "").strip().lower() in SYSTEM_SETTING_SECRET_KEYS


def _is_transient_key(key: object) -> bool:
    return str(key or "").strip().lower() in SYSTEM_SETTING_TRANSIENT_KEYS


@dataclass(frozen=True)
class LoadedSettings:
    auth_key: str
    refresh_account_interval_minute: int


def _normalize_auth_key(value: object) -> str:
    return str(value or "").strip()


def _is_invalid_auth_key(value: object) -> bool:
    return _normalize_auth_key(value) == ""


def _bool(value: object, default: bool = False) -> bool:
    if value is None:
        return default
    if isinstance(value, str):
        return value.strip().lower() in {"1", "true", "yes", "on"}
    return bool(value)


def _clean_list(value: object) -> list[str]:
    if isinstance(value, str):
        raw_items = value.replace(";", "\n").replace(",", "\n").splitlines()
    elif isinstance(value, list):
        raw_items = value
    else:
        raw_items = []
    seen: set[str] = set()
    items: list[str] = []
    for item in raw_items:
        text = str(item or "").strip().lower().lstrip("@")
        if not text or text in seen:
            continue
        seen.add(text)
        items.append(text)
    return items


def _parse_timestamp(value: object) -> float | None:
    text = str(value or "").strip()
    if not text:
        return None
    try:
        parsed = datetime.fromisoformat(text.replace("Z", "+00:00"))
    except ValueError:
        return None
    if parsed.tzinfo is None:
        parsed = parsed.replace(tzinfo=timezone.utc)
    return parsed.timestamp()


def _image_relative_path(url: object) -> str:
    parsed_path = urlparse(str(url or "").strip()).path
    if not parsed_path.startswith("/images/"):
        return ""
    return parsed_path.removeprefix("/images/").strip("/")


def _read_json_object(path: Path, *, name: str) -> dict[str, object]:
    if not path.exists():
        return {}
    if path.is_dir():
        print(
            f"Warning: {name} at '{path}' is a directory, ignoring it and falling back to other configuration sources.",
            file=sys.stderr,
        )
        return {}
    try:
        data = json.loads(path.read_text(encoding="utf-8"))
    except Exception:
        return {}
    return data if isinstance(data, dict) else {}


def _load_settings() -> LoadedSettings:
    DATA_DIR.mkdir(parents=True, exist_ok=True)
    raw_config = _read_json_object(CONFIG_FILE, name="config.json")
    auth_key = _normalize_auth_key(os.getenv("CHATGPT2API_AUTH_KEY") or raw_config.get("auth-key"))
    if _is_invalid_auth_key(auth_key):
        raise ValueError(
            "❌ auth-key 未设置！\n"
            "请在环境变量 CHATGPT2API_AUTH_KEY 中设置，或者在 config.json 中填写 auth-key。"
        )

    try:
        refresh_interval = int(raw_config.get("refresh_account_interval_minute", 5))
    except (TypeError, ValueError):
        refresh_interval = 5

    return LoadedSettings(
        auth_key=auth_key,
        refresh_account_interval_minute=refresh_interval,
    )


class ConfigStore:
    def __init__(self, path: Path):
        self.path = path
        DATA_DIR.mkdir(parents=True, exist_ok=True)
        self.data = self._load()
        self._storage_backend: StorageBackend | None = None
        self._system_settings_seeded = False
        if _is_invalid_auth_key(self.auth_key):
            raise ValueError(
                "❌ auth-key 未设置！\n"
                "请按以下任意一种方式解决：\n"
                "1. 在 Render 的 Environment 变量中添加：\n"
                "   CHATGPT2API_AUTH_KEY = your_real_auth_key\n"
                "2. 或者在 config.json 中填写：\n"
                '   "auth-key": "your_real_auth_key"'
            )

    def _load(self) -> dict[str, object]:
        return _read_json_object(self.path, name="config.json")

    def _save(self) -> None:
        self.path.write_text(json.dumps(self.data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")

    def _provider_if_initialized(self) -> RepositoryProvider | None:
        if self._storage_backend is None:
            return None
        provider = getattr(self._storage_backend, "repository_provider", None)
        if not isinstance(provider, RepositoryProvider):
            return None
        self._ensure_system_settings_seeded(provider)
        return provider

    def _ensure_system_settings_seeded(self, provider: RepositoryProvider) -> None:
        if self._system_settings_seeded:
            return
        try:
            existing = provider.system_config.list_settings()
            for key, value in self.data.items():
                if _is_secret_or_infra_key(key) or _is_transient_key(key):
                    continue
                if key not in existing:
                    provider.system_config.set_setting(key, value)
            self._system_settings_seeded = True
        except Exception:
            return

    def _effective_data(self) -> dict[str, object]:
        data = dict(self.data)
        provider = self._provider_if_initialized()
        if provider is None:
            return data
        try:
            for key, value in provider.system_config.list_settings().items():
                if _is_secret_or_infra_key(key) or _is_transient_key(key):
                    continue
                data[key] = value
        except Exception:
            pass
        return data

    def _get_config_value(self, key: str, default: object = None) -> object:
        return self._effective_data().get(key, default)

    @property
    def auth_key(self) -> str:
        return _normalize_auth_key(os.getenv("CHATGPT2API_AUTH_KEY") or self.data.get("auth-key"))

    @property
    def admin_email(self) -> str:
        raw = os.getenv("CHATGPT2API_ADMIN_EMAIL") or DEFAULT_ADMIN_EMAIL
        normalized = str(raw or "").strip().lower()
        return normalized or DEFAULT_ADMIN_EMAIL

    @property
    def accounts_file(self) -> Path:
        return DATA_DIR / "accounts.json"

    @property
    def refresh_account_interval_minute(self) -> int:
        try:
            return int(self._get_config_value("refresh_account_interval_minute", 5))
        except (TypeError, ValueError):
            return 5

    @property
    def account_lease_ttl_seconds(self) -> int:
        try:
            return max(60, int(self._get_config_value("account_lease_ttl_seconds", 1800)))
        except (TypeError, ValueError):
            return 1800

    @property
    def image_generation_poll_timeout_seconds(self) -> int:
        try:
            return max(60, min(900, int(self._get_config_value("image_generation_poll_timeout_seconds", 300))))
        except (TypeError, ValueError):
            return 300

    @property
    def image_retention_days(self) -> int:
        try:
            return max(1, int(self._get_config_value("image_retention_days", 30)))
        except (TypeError, ValueError):
            return 30

    @property
    def internal_pool_enabled(self) -> bool:
        return _bool(self._get_config_value("internal_pool_enabled"), True)

    @property
    def internal_pool_weight(self) -> int:
        try:
            return max(1, int(self._get_config_value("internal_pool_weight", 1)))
        except (TypeError, ValueError):
            return 1

    @property
    def internal_pool_priority(self) -> int:
        try:
            return int(self._get_config_value("internal_pool_priority", -1000))
        except (TypeError, ValueError):
            return -1000

    @property
    def auto_remove_invalid_accounts(self) -> bool:
        return _bool(self._get_config_value("auto_remove_invalid_accounts"), False)

    @property
    def auto_remove_rate_limited_accounts(self) -> bool:
        return _bool(self._get_config_value("auto_remove_rate_limited_accounts"), False)

    @property
    def log_levels(self) -> list[str]:
        levels = self._get_config_value("log_levels")
        if not isinstance(levels, list):
            return []
        allowed = {"debug", "info", "warning", "error"}
        return [level for item in levels if (level := str(item or "").strip().lower()) in allowed]

    @property
    def allow_user_registration(self) -> bool:
        return _bool(self._get_config_value("allow_user_registration"), True)

    @property
    def new_user_initial_quota(self) -> int:
        try:
            return max(0, int(self._get_config_value("new_user_initial_quota", 0)))
        except (TypeError, ValueError):
            return 0

    @property
    def email_verification_enabled(self) -> bool:
        return _bool(self._get_config_value("email_verification_enabled"), False)

    @property
    def email_domain_whitelist_enabled(self) -> bool:
        return _bool(self._get_config_value("email_domain_whitelist_enabled"), False)

    @property
    def email_alias_restriction_enabled(self) -> bool:
        return _bool(self._get_config_value("email_alias_restriction_enabled"), False)

    @property
    def email_domain_whitelist(self) -> list[str]:
        return _clean_list(self._get_config_value("email_domain_whitelist"))

    @property
    def smtp_host(self) -> str:
        return str(os.getenv("CHATGPT2API_SMTP_HOST") or self._get_config_value("smtp_host") or "").strip()

    @property
    def smtp_port(self) -> int:
        try:
            return max(1, int(os.getenv("CHATGPT2API_SMTP_PORT") or self._get_config_value("smtp_port") or 587))
        except (TypeError, ValueError):
            return 587

    @property
    def smtp_username(self) -> str:
        return str(os.getenv("CHATGPT2API_SMTP_USERNAME") or self._get_config_value("smtp_username") or "").strip()

    @property
    def smtp_password(self) -> str:
        return str(os.getenv("CHATGPT2API_SMTP_PASSWORD") or self.data.get("smtp_password") or "").strip()

    @property
    def smtp_from_email(self) -> str:
        return str(os.getenv("CHATGPT2API_SMTP_FROM") or self._get_config_value("smtp_from_email") or self.smtp_username).strip()

    @property
    def smtp_use_ssl(self) -> bool:
        return _bool(self._get_config_value("smtp_use_ssl"), self.smtp_port == 465)

    @property
    def smtp_use_starttls(self) -> bool:
        return _bool(self._get_config_value("smtp_use_starttls"), not self.smtp_use_ssl)

    @property
    def smtp_force_auth_login(self) -> bool:
        return _bool(self._get_config_value("smtp_force_auth_login"), False)

    @property
    def linuxdo_oauth_enabled(self) -> bool:
        return _bool(self._get_config_value("linuxdo_oauth_enabled"), False)

    @property
    def linuxdo_client_id(self) -> str:
        return str(os.getenv("LINUX_DO_CLIENT_ID") or self._get_config_value("linuxdo_client_id") or "").strip()

    @property
    def linuxdo_client_secret(self) -> str:
        return str(os.getenv("LINUX_DO_CLIENT_SECRET") or self.data.get("linuxdo_client_secret") or "").strip()

    @property
    def linuxdo_minimum_trust_level(self) -> int:
        try:
            return max(0, min(4, int(self._get_config_value("linuxdo_minimum_trust_level", 0))))
        except (TypeError, ValueError):
            return 0

    @property
    def system_announcement_enabled(self) -> bool:
        return _bool(self._get_config_value("system_announcement_enabled"), False)

    @property
    def system_announcement_title(self) -> str:
        return str(self._get_config_value("system_announcement_title") or "").strip()

    @property
    def system_announcement_content(self) -> str:
        return str(self._get_config_value("system_announcement_content") or "").replace("\r\n", "\n")

    @property
    def system_announcement_updated_at(self) -> str:
        return str(self._get_config_value("system_announcement_updated_at") or "").strip()

    def get_public_announcement(self) -> dict[str, object]:
        content = self.system_announcement_content.strip()
        if not self.system_announcement_enabled or not content:
            return {
                "enabled": False,
                "title": "",
                "content": "",
                "updated_at": "",
                "version": "",
            }
        title = self.system_announcement_title or DEFAULT_SYSTEM_ANNOUNCEMENT_TITLE
        updated_at = self.system_announcement_updated_at
        version = hashlib.sha256(f"{title}\0{content}\0{updated_at}".encode("utf-8")).hexdigest()[:16]
        return {
            "enabled": True,
            "title": title,
            "content": content,
            "updated_at": updated_at,
            "version": version,
        }

    @property
    def images_dir(self) -> Path:
        path = DATA_DIR / "images"
        path.mkdir(parents=True, exist_ok=True)
        return path

    @property
    def prompt_assets_dir(self) -> Path:
        path = DATA_DIR / "prompt-assets"
        path.mkdir(parents=True, exist_ok=True)
        return path

    def cleanup_old_images(self) -> int:
        cutoff = time.time() - self.image_retention_days * 86400
        record_times = self._image_record_file_times()
        removed = 0
        for path in self.images_dir.rglob("*"):
            if not path.is_file():
                continue
            try:
                rel = path.relative_to(self.images_dir).as_posix()
                stat = path.stat()
            except OSError:
                continue
            record_time = None if record_times is None else record_times.get(rel)
            if record_times is not None and rel in record_times:
                should_remove = (record_time if record_time is not None else stat.st_mtime) < cutoff
            else:
                should_remove = stat.st_mtime < cutoff
            if should_remove:
                path.unlink()
                removed += 1
        for path in sorted((p for p in self.images_dir.rglob("*") if p.is_dir()), key=lambda p: len(p.parts), reverse=True):
            try:
                path.rmdir()
            except OSError:
                pass
        return removed

    def _image_record_file_times(self) -> dict[str, float | None] | None:
        try:
            provider = self.get_repository_provider()
            records = provider.image_records.list() if provider is not None else self.get_storage_backend().load_image_records()
        except Exception:
            return None
        result: dict[str, float | None] = {}
        for record in records:
            if not isinstance(record, dict):
                continue
            rel = _image_relative_path(record.get("url"))
            if not rel:
                continue
            timestamp = _parse_timestamp(record.get("created_at"))
            current = result.get(rel)
            if current is None or (timestamp is not None and timestamp > current):
                result[rel] = timestamp
        return result

    @property
    def base_url(self) -> str:
        return str(
            os.getenv("CHATGPT2API_BASE_URL")
            or self._get_config_value("base_url")
            or ""
        ).strip().rstrip("/")

    @property
    def default_image_model(self) -> str:
        return str(self._get_config_value("default_image_model") or "").strip()

    @property
    def image_model_mappings(self) -> dict[str, str]:
        defaults = {
            "gpt-image-2": "gpt-5-5",
            "codex-gpt-image-2": "codex-gpt-image-2",
        }
        raw = self._get_config_value("image_model_mappings")
        if not isinstance(raw, dict):
            return defaults
        mappings = dict(defaults)
        for key, value in raw.items():
            source_model = str(key or "").strip()
            target_model = str(value or "").strip()
            if source_model and target_model:
                mappings[source_model] = target_model
        return mappings

    @property
    def app_version(self) -> str:
        try:
            value = VERSION_FILE.read_text(encoding="utf-8").strip()
        except FileNotFoundError:
            return "0.0.0"
        return value or "0.0.0"

    def get(self) -> dict[str, object]:
        data = self._effective_data()
        data["refresh_account_interval_minute"] = self.refresh_account_interval_minute
        data["account_lease_ttl_seconds"] = self.account_lease_ttl_seconds
        data["image_generation_poll_timeout_seconds"] = self.image_generation_poll_timeout_seconds
        data["image_retention_days"] = self.image_retention_days
        data["internal_pool_enabled"] = self.internal_pool_enabled
        data["internal_pool_weight"] = self.internal_pool_weight
        data["internal_pool_priority"] = self.internal_pool_priority
        data["auto_remove_invalid_accounts"] = self.auto_remove_invalid_accounts
        data["auto_remove_rate_limited_accounts"] = self.auto_remove_rate_limited_accounts
        data["log_levels"] = self.log_levels
        data["allow_user_registration"] = self.allow_user_registration
        data["new_user_initial_quota"] = self.new_user_initial_quota
        data["email_verification_enabled"] = self.email_verification_enabled
        data["email_domain_whitelist_enabled"] = self.email_domain_whitelist_enabled
        data["email_alias_restriction_enabled"] = self.email_alias_restriction_enabled
        data["email_domain_whitelist"] = self.email_domain_whitelist
        data["smtp_host"] = self.smtp_host
        data["smtp_port"] = self.smtp_port
        data["smtp_username"] = self.smtp_username
        data["smtp_from_email"] = self.smtp_from_email
        data["smtp_use_ssl"] = self.smtp_use_ssl
        data["smtp_use_starttls"] = self.smtp_use_starttls
        data["smtp_force_auth_login"] = self.smtp_force_auth_login
        data["smtp_password_set"] = bool(self.smtp_password)
        data["linuxdo_oauth_enabled"] = self.linuxdo_oauth_enabled
        data["linuxdo_client_id"] = self.linuxdo_client_id
        data["linuxdo_minimum_trust_level"] = self.linuxdo_minimum_trust_level
        data["linuxdo_client_secret_set"] = bool(self.linuxdo_client_secret)
        data["default_image_model"] = self.default_image_model
        data["image_model_mappings"] = self.image_model_mappings
        data["system_announcement_enabled"] = self.system_announcement_enabled
        data["system_announcement_title"] = self.system_announcement_title
        data["system_announcement_content"] = self.system_announcement_content
        data["system_announcement_updated_at"] = self.system_announcement_updated_at
        for key in list(data.keys()):
            if _is_secret_or_infra_key(key):
                data.pop(key, None)
        return data

    def get_proxy_settings(self) -> str:
        return str(self._get_config_value("proxy") or "").strip()

    def update(self, data: dict[str, object]) -> dict[str, object]:
        raw_updates = dict(data or {})
        updates: dict[str, object] = {}
        for key, value in raw_updates.items():
            lowered = str(key or "").strip().lower()
            if _is_transient_key(key):
                continue
            if lowered in FORBIDDEN_SETTINGS_UPDATE_KEYS:
                raise ValueError(f"setting '{key}' cannot be modified via settings API")
            if key not in ALLOWED_SETTINGS_UPDATE_KEYS:
                continue
            updates[key] = value
        for secret_key in ("smtp_password", "linuxdo_client_secret"):
            if secret_key in updates and not str(updates.get(secret_key) or "").strip():
                updates.pop(secret_key, None)
        if "email_domain_whitelist" in updates:
            updates["email_domain_whitelist"] = _clean_list(updates.get("email_domain_whitelist"))
        if "default_image_model" in updates:
            default_image_model = str(updates.get("default_image_model") or "").strip()
            if len(default_image_model) > MAX_DEFAULT_IMAGE_MODEL_LENGTH:
                raise ValueError(
                    f"default_image_model cannot exceed {MAX_DEFAULT_IMAGE_MODEL_LENGTH} characters"
                )
            updates["default_image_model"] = default_image_model
        prev_announcement_enabled = self.system_announcement_enabled
        prev_announcement_title = self.system_announcement_title
        prev_announcement_content = self.system_announcement_content
        if "system_announcement_enabled" in updates:
            updates["system_announcement_enabled"] = _bool(updates.get("system_announcement_enabled"), False)
        if "system_announcement_title" in updates:
            announcement_title = str(updates.get("system_announcement_title") or "").strip()
            if len(announcement_title) > MAX_SYSTEM_ANNOUNCEMENT_TITLE_LENGTH:
                raise ValueError(
                    f"system_announcement_title cannot exceed {MAX_SYSTEM_ANNOUNCEMENT_TITLE_LENGTH} characters"
                )
            updates["system_announcement_title"] = announcement_title
        if "system_announcement_content" in updates:
            announcement_content = str(updates.get("system_announcement_content") or "").replace("\r\n", "\n")
            if len(announcement_content) > MAX_SYSTEM_ANNOUNCEMENT_CONTENT_LENGTH:
                raise ValueError(
                    f"system_announcement_content cannot exceed {MAX_SYSTEM_ANNOUNCEMENT_CONTENT_LENGTH} characters"
                )
            updates["system_announcement_content"] = announcement_content
        next_announcement_enabled = bool(updates.get("system_announcement_enabled", prev_announcement_enabled))
        next_announcement_title = str(updates.get("system_announcement_title", prev_announcement_title))
        next_announcement_content = str(updates.get("system_announcement_content", prev_announcement_content))
        if (
            next_announcement_title != prev_announcement_title
            or next_announcement_content != prev_announcement_content
            or (next_announcement_enabled and not prev_announcement_enabled)
        ):
            updates["system_announcement_updated_at"] = datetime.now(timezone.utc).isoformat()
        provider = self._provider_if_initialized()
        if provider is not None:
            for key, value in updates.items():
                if _is_secret_or_infra_key(key) or _is_transient_key(key):
                    continue
                provider.system_config.set_setting(key, value)
        next_data = dict(self.data)
        next_data.update(updates)
        self.data = next_data
        self._save()
        return self.get()

    def get_storage_backend(self) -> StorageBackend:
        """获取存储后端实例（单例）"""
        if self._storage_backend is None:
            from services.storage.factory import create_storage_backend
            self._storage_backend = create_storage_backend(DATA_DIR, self.data)
        return self._storage_backend

    def get_repository_provider(self) -> RepositoryProvider | None:
        """获取数据库 repository provider；非数据库后端返回 None。"""
        storage = self.get_storage_backend()
        provider = getattr(storage, "repository_provider", None)
        return provider if isinstance(provider, RepositoryProvider) else None


config = ConfigStore(CONFIG_FILE)
