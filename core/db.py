from typing import Any, Optional
from django.db import connection


def fetch_all(sql: str, params: Optional[list | tuple] = None) -> list[dict[str, Any]]:
    """Execute a SELECT query and return rows as a list of dictionaries."""
    with connection.cursor() as cursor:
        cursor.execute(sql, params or [])
        columns = [col[0] for col in cursor.description]
        return [dict(zip(columns, row)) for row in cursor.fetchall()]


def fetch_one(sql: str, params: Optional[list | tuple] = None) -> Optional[dict[str, Any]]:
    """Execute a SELECT query and return the first row as a dictionary, or None."""
    with connection.cursor() as cursor:
        cursor.execute(sql, params or [])
        row = cursor.fetchone()
        if row is None:
            return None
        columns = [col[0] for col in cursor.description]
        return dict(zip(columns, row))


def fetch_scalar(sql: str, params: Optional[list | tuple] = None, default: Any = None) -> Any:
    """Execute a query returning a single scalar value."""
    with connection.cursor() as cursor:
        cursor.execute(sql, params or [])
        row = cursor.fetchone()
        return row[0] if row else default


def execute(sql: str, params: Optional[list | tuple] = None) -> int:
    """Execute an INSERT/UPDATE/DELETE statement and return affected row count."""
    with connection.cursor() as cursor:
        cursor.execute(sql, params or [])
        return cursor.rowcount


def execute_returning_id(sql: str, params: Optional[list | tuple] = None) -> Optional[int]:
    """Execute an INSERT ... RETURNING id statement and return the new ID."""
    with connection.cursor() as cursor:
        cursor.execute(sql, params or [])
        row = cursor.fetchone()
        return int(row[0]) if row else None
