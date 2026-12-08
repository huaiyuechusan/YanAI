from __future__ import annotations

import argparse
from datetime import datetime, timezone
import json
import os
from pathlib import Path
from typing import Any

from sqlalchemy import create_engine, inspect, text

from services.config import SYSTEM_SETTING_SECRET_KEYS
from services.repositories.sqlalchemy import Base, SQLAlchemyRepositoryProvider
from services.storage.factory import _mask_password, _normalize_database_url

SECURITY_MIGRATION_VERSION = "005_security_hardening"
MAX_PERSONAL_CHANNEL_TIMEOUT = 60


def _resolve_database_url(explicit_url: str = "") -> str:
    candidate = str(explicit_url or os.getenv("DATABASE_URL") or "").strip()
    if not candidate:
        config_path = Path("config.json")
        if config_path.exists():
            data = json.loads(config_path.read_text(encoding="utf-8"))
            if isinstance(data, dict):
                candidate = str(data.get("DATABASE_URL") or data.get("database_url") or "").strip()
    if not candidate:
        raise ValueError("DATABASE_URL is required via --database-url, env, or config.json")
    return _normalize_database_url(candidate)


def _now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


def _parse_iso(value: object) -> datetime | None:
    text_val = str(value or "").strip()
    if not text_val:
        return None
    try:
        parsed = datetime.fromisoformat(text_val.replace("Z", "+00:00"))
    except ValueError:
        return None
    if parsed.tzinfo is None:
        parsed = parsed.replace(tzinfo=timezone.utc)
    return parsed.astimezone(timezone.utc)


def sync_postgres_database(database_url: str, *, dry_run: bool = False) -> dict[str, Any]:
    normalized_url = _normalize_database_url(database_url)
    summary: dict[str, Any] = {
        "database_url": _mask_password(normalized_url),
        "dry_run": dry_run,
        "created_indexes": [],
        "deleted_secret_settings": [],
        "clamped_user_channel_timeouts": 0,
        "purged_expired_sessions": 0,
        "migration_stamped": False,
    }

    if not dry_run:
        # Ensure all ORM tables, legacy columns, and base migration stamp exist.
        provider = SQLAlchemyRepositoryProvider(normalized_url)
        provider.engine.dispose()

    engine = create_engine(normalized_url, future=True)
    try:
        ins = inspect(engine)
        existing_tables = set(ins.get_table_names())
        missing_tables = sorted(set(Base.metadata.tables.keys()) - existing_tables)
        summary["missing_tables_before"] = missing_tables

        with engine.begin() as conn:
            # 1. Check & add security-hardening unique indexes on PostgreSQL
            existing_user_indexes = {ix["name"] for ix in ins.get_indexes("users")} if "users" in existing_tables else set()
            existing_session_indexes = {ix["name"] for ix in ins.get_indexes("sessions")} if "sessions" in existing_tables else set()

            if "users" in existing_tables and "uq_users_lower_email" not in existing_user_indexes:
                dups = conn.execute(
                    text("SELECT lower(email), count(*) FROM users WHERE email IS NOT NULL AND email <> '' GROUP BY lower(email) HAVING count(*) > 1")
                ).fetchall()
                if dups:
                    raise RuntimeError(f"cannot create uq_users_lower_email due to duplicate emails: {dups}")
                summary["created_indexes"].append("uq_users_lower_email")
                if not dry_run:
                    conn.execute(
                        text(
                            "CREATE UNIQUE INDEX IF NOT EXISTS uq_users_lower_email "
                            "ON users (lower(email)) WHERE email IS NOT NULL AND email <> ''"
                        )
                    )

            if "sessions" in existing_tables and "uq_sessions_token_hash" not in existing_session_indexes:
                dups = conn.execute(
                    text("SELECT token_hash, count(*) FROM sessions WHERE token_hash IS NOT NULL AND token_hash <> '' GROUP BY token_hash HAVING count(*) > 1")
                ).fetchall()
                if dups:
                    raise RuntimeError(f"cannot create uq_sessions_token_hash due to duplicate token hashes: {len(dups)}")
                summary["created_indexes"].append("uq_sessions_token_hash")
                if not dry_run:
                    conn.execute(
                        text(
                            "CREATE UNIQUE INDEX IF NOT EXISTS uq_sessions_token_hash "
                            "ON sessions (token_hash) WHERE token_hash IS NOT NULL AND token_hash <> ''"
                        )
                    )

            # 2. Remove leaked secret/infra settings from system_settings
            if "system_settings" in existing_tables:
                rows = conn.execute(text("SELECT setting_key FROM system_settings")).fetchall()
                to_delete = sorted(
                    str(r[0]) for r in rows if str(r[0] or "").strip().lower() in SYSTEM_SETTING_SECRET_KEYS
                )
                summary["deleted_secret_settings"] = to_delete
                if to_delete and not dry_run:
                    for key in to_delete:
                        conn.execute(
                            text("DELETE FROM system_settings WHERE setting_key = :setting_key"),
                            {"setting_key": key},
                        )

            # 3. Clamp personal image channel timeouts > 60s in users.data JSONB
            if "users" in existing_tables:
                user_rows = conn.execute(text("SELECT id, data FROM users")).fetchall()
                clamped = 0
                for row_id, data in user_rows:
                    if not isinstance(data, dict):
                        continue
                    channel = data.get("image_channel_config")
                    if not isinstance(channel, dict):
                        continue
                    raw_timeout = channel.get("timeout")
                    try:
                        timeout_val = int(raw_timeout)
                    except (TypeError, ValueError):
                        continue
                    if timeout_val > MAX_PERSONAL_CHANNEL_TIMEOUT:
                        clamped += 1
                        if not dry_run:
                            next_data = dict(data)
                            next_channel = dict(channel)
                            next_channel["timeout"] = MAX_PERSONAL_CHANNEL_TIMEOUT
                            next_data["image_channel_config"] = next_channel
                            conn.execute(
                                text("UPDATE users SET data = CAST(:payload AS jsonb) WHERE id = :row_id"),
                                {"payload": json.dumps(next_data, ensure_ascii=False), "row_id": row_id},
                            )
                summary["clamped_user_channel_timeouts"] = clamped

            # 4. Purge expired sessions
            if "sessions" in existing_tables:
                now = datetime.now(timezone.utc)
                sess_rows = conn.execute(text("SELECT id, expires_at FROM sessions")).fetchall()
                expired_ids = [
                    row_id
                    for row_id, expires_at in sess_rows
                    if (parsed := _parse_iso(expires_at)) is not None and parsed < now
                ]
                summary["purged_expired_sessions"] = len(expired_ids)
                if expired_ids and not dry_run:
                    for row_id in expired_ids:
                        conn.execute(text("DELETE FROM sessions WHERE id = :row_id"), {"row_id": row_id})

            # 5. Record security hardening migration stamp (idempotent)
            if "schema_migrations" in existing_tables:
                existing_stamp = conn.execute(
                    text("SELECT version FROM schema_migrations WHERE version = :version"),
                    {"version": SECURITY_MIGRATION_VERSION},
                ).scalar_one_or_none()
                if existing_stamp is None:
                    summary["migration_stamped"] = True
                    if not dry_run:
                        conn.execute(
                            text(
                                "INSERT INTO schema_migrations (version, applied_at) "
                                "VALUES (:version, :applied_at) ON CONFLICT (version) DO NOTHING"
                            ),
                            {"version": SECURITY_MIGRATION_VERSION, "applied_at": _now_iso()},
                        )
    finally:
        engine.dispose()

    return summary


def main() -> None:
    parser = argparse.ArgumentParser(description="Synchronize PostgreSQL schema and security-hardening data adaptations.")
    parser.add_argument("--database-url", default="", help="Override DATABASE_URL")
    parser.add_argument("--dry-run", action="store_true", help="Inspect changes without writing")
    args = parser.parse_args()
    url = _resolve_database_url(args.database_url)
    result = sync_postgres_database(url, dry_run=args.dry_run)
    print(json.dumps(result, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
