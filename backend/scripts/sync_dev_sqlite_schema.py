"""Bring a stale local SQLite dev database up to the current models (additively).

Why this exists
--------------
`create_all()` creates *missing tables* but never alters existing ones. A local
`nitya_dev.db` created before a migration therefore keeps the old columns, and
queries fail with "no such column" even though the models and the MySQL
migrations are correct.

This utility only ever **adds** missing columns and creates missing tables. It
never drops a column, a table or a row. SQLite can only add nullable columns
without a literal default, so NOT NULL columns are added as nullable here — that
is acceptable for a throw-away dev database; MySQL/Postgres use Alembic.

Usage:
    cd backend
    .\venv\Scripts\python.exe scripts\sync_dev_sqlite_schema.py [--dry-run]
"""
from __future__ import annotations

import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from sqlalchemy import inspect, text  # noqa: E402

import app.models  # noqa: F401,E402  (register every table)
from app.core.config import settings  # noqa: E402
from app.core.db import Base, engine  # noqa: E402


def main(dry_run: bool = False) -> int:
    if not settings.DATABASE_URL.startswith("sqlite"):
        print("Refusing to run: DATABASE_URL is not SQLite.")
        return 2

    inspector = inspect(engine)
    existing = set(inspector.get_table_names())
    dialect = engine.dialect
    changes: list[str] = []

    with engine.begin() as conn:
        for table in Base.metadata.sorted_tables:
            if table.name not in existing:
                changes.append(f"CREATE TABLE {table.name}")
                if not dry_run:
                    table.create(bind=conn)
                continue

            columns = {column["name"] for column in inspector.get_columns(table.name)}
            for column in table.columns:
                if column.name in columns:
                    continue
                column_type = column.type.compile(dialect=dialect)
                changes.append(f"ALTER TABLE {table.name} ADD COLUMN {column.name} {column_type}")
                if not dry_run:
                    conn.execute(
                        text(
                            f'ALTER TABLE "{table.name}" '
                            f'ADD COLUMN "{column.name}" {column_type}'
                        )
                    )
            if not dry_run:
                # Column list changed; refresh before the next table.
                inspector = inspect(engine)

    if not changes:
        print("Schema already in sync.")
        return 0

    print(("DRY RUN - would apply:" if dry_run else "Applied:"))
    for change in changes:
        print("  " + change)
    return 0


if __name__ == "__main__":
    raise SystemExit(main(dry_run="--dry-run" in sys.argv))
