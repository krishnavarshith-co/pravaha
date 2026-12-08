import asyncio
import os
import re
import shutil
import tempfile
import time
from typing import Dict, Optional, Tuple

from fastapi import HTTPException, Request as FastAPIRequest
from jose import JWTError, jwt
from sqlalchemy.ext.asyncio import AsyncEngine, AsyncSession, async_sessionmaker, create_async_engine
from sqlalchemy.orm import DeclarativeBase

from app.config import get_settings

settings = get_settings()
engine = create_async_engine(
    settings.DATABASE_URL,
    echo=False,
    connect_args={"timeout": 30} if "sqlite" in settings.DATABASE_URL else {},
)
async_session = async_sessionmaker(engine, class_=AsyncSession, expire_on_commit=False)

_DEMO_SID_RE = re.compile(r"^[a-f0-9]{16,64}$")
DEMO_SESSION_TTL_SEC = 6 * 3600
_DEMO_ENGINE_CACHE_TTL_SEC = 1800
_MAX_DEMO_ENGINES = 24
_MAX_DEMO_SESSION_FILES = 64
_demo_engines: Dict[str, Tuple[AsyncEngine, async_sessionmaker, float]] = {}
operational_lock = asyncio.Lock()


class Base(DeclarativeBase):
    pass


def get_demo_sessions_dir() -> str:
    url = settings.DATABASE_URL
    if "sqlite" in url and "///" in url:
        db_part = url.split("///", 1)[1]
        base_dir = os.path.dirname(os.path.abspath(db_part))
    else:
        base_dir = tempfile.gettempdir()
    demo_dir = os.path.abspath(os.path.join(base_dir, "demo_sessions"))
    os.makedirs(demo_dir, exist_ok=True)
    return demo_dir


def validate_demo_sid(demo_sid: Optional[str]) -> Optional[str]:
    if not demo_sid or not _DEMO_SID_RE.match(demo_sid):
        return None
    return demo_sid


def get_demo_db_file(demo_sid: str) -> str:
    valid_sid = validate_demo_sid(demo_sid)
    if not valid_sid:
        raise ValueError("Invalid demo session identifier.")
    demo_dir = get_demo_sessions_dir()
    candidate = os.path.abspath(os.path.join(demo_dir, f"{valid_sid}.db"))
    if not candidate.startswith(demo_dir + os.sep):
        raise ValueError("Resolved demo DB path escapes isolated directory.")
    return candidate


async def get_demo_session_maker(demo_sid: str, create_if_missing: bool = False) -> async_sessionmaker:
    db_file = get_demo_db_file(demo_sid)
    now = time.time()
    cached = _demo_engines.get(demo_sid)
    if cached is not None:
        eng, maker, _ = cached
        if not os.path.exists(db_file) and not create_if_missing:
            await dispose_demo_session(demo_sid, remove_files=False)
            raise HTTPException(
                status_code=401,
                detail="Demonstration session has expired or was reset. Launch a fresh Presentation Demo.",
            )
        _demo_engines[demo_sid] = (eng, maker, now)
        return maker

    if not create_if_missing and not os.path.exists(db_file):
        raise HTTPException(
            status_code=401,
            detail="Demonstration session has expired or was reset. Launch a fresh Presentation Demo.",
        )

    if len(_demo_engines) >= _MAX_DEMO_ENGINES:
        oldest_sid = min(_demo_engines.items(), key=lambda item: item[1][2])[0]
        await dispose_demo_session(oldest_sid, remove_files=False)

    demo_url = f"sqlite+aiosqlite:///{db_file}"
    demo_engine = create_async_engine(demo_url, echo=False, connect_args={"timeout": 30})
    async with demo_engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
    maker = async_sessionmaker(demo_engine, class_=AsyncSession, expire_on_commit=False)
    _demo_engines[demo_sid] = (demo_engine, maker, now)
    await prune_stale_demo_engines(now)
    return maker


async def dispose_demo_session(demo_sid: str, remove_files: bool = False):
    entry = _demo_engines.pop(demo_sid, None)
    if entry is not None:
        eng, _, _ = entry
        await eng.dispose()
    if remove_files:
        try:
            db_file = get_demo_db_file(demo_sid)
            for suffix in ("", "-wal", "-shm"):
                p = f"{db_file}{suffix}"
                if os.path.exists(p):
                    os.remove(p)
            upload_demo_dir = os.path.abspath(os.path.join(settings.UPLOAD_DIR, "demo", demo_sid))
            upload_root = os.path.abspath(settings.UPLOAD_DIR)
            if upload_demo_dir.startswith(upload_root + os.sep) and os.path.exists(upload_demo_dir):
                shutil.rmtree(upload_demo_dir, ignore_errors=True)
        except ValueError:
            pass


def cleanup_expired_demo_files(now: Optional[float] = None):
    """Delete inactive on-disk demo DBs/uploads older than DEMO_SESSION_TTL_SEC or exceeding _MAX_DEMO_SESSION_FILES."""
    ts_now = now or time.time()
    demo_dir = get_demo_sessions_dir()
    upload_root = os.path.abspath(settings.UPLOAD_DIR)
    candidates: list[tuple[str, float, str]] = []

    try:
        names = os.listdir(demo_dir)
    except OSError:
        return

    for fname in names:
        if not fname.endswith(".db"):
            continue
        sid = fname[:-3]
        if not validate_demo_sid(sid):
            continue
        fpath = os.path.abspath(os.path.join(demo_dir, fname))
        try:
            mtime = os.path.getmtime(fpath)
        except OSError:
            continue
        candidates.append((sid, mtime, fpath))

    remaining: list[tuple[str, float, str]] = []
    for sid, mtime, fpath in sorted(candidates, key=lambda c: c[1]):
        is_expired = (ts_now - mtime) > DEMO_SESSION_TTL_SEC and sid not in _demo_engines
        if is_expired:
            for suffix in ("", "-wal", "-shm"):
                p = f"{fpath}{suffix}"
                if os.path.exists(p):
                    try:
                        os.remove(p)
                    except OSError:
                        pass
            upload_demo_dir = os.path.abspath(os.path.join(upload_root, "demo", sid))
            if upload_demo_dir.startswith(upload_root + os.sep) and os.path.exists(upload_demo_dir):
                shutil.rmtree(upload_demo_dir, ignore_errors=True)
        else:
            remaining.append((sid, mtime, fpath))

    overflow = max(0, len(remaining) - _MAX_DEMO_SESSION_FILES)
    for sid, _, fpath in remaining:
        if overflow <= 0:
            break
        if sid in _demo_engines:
            continue
        for suffix in ("", "-wal", "-shm"):
            p = f"{fpath}{suffix}"
            if os.path.exists(p):
                try:
                    os.remove(p)
                except OSError:
                    pass
        upload_demo_dir = os.path.abspath(os.path.join(upload_root, "demo", sid))
        if upload_demo_dir.startswith(upload_root + os.sep) and os.path.exists(upload_demo_dir):
            shutil.rmtree(upload_demo_dir, ignore_errors=True)
        overflow -= 1


async def prune_stale_demo_engines(now: Optional[float] = None):
    ts_now = now or time.time()
    cutoff = ts_now - _DEMO_ENGINE_CACHE_TTL_SEC
    stale = [sid for sid, (_, _, ts) in list(_demo_engines.items()) if ts < cutoff]
    for sid in stale:
        expired_file = (ts_now - _demo_engines[sid][2]) > DEMO_SESSION_TTL_SEC
        await dispose_demo_session(sid, remove_files=expired_file)
    cleanup_expired_demo_files(ts_now)


async def close_all_demo_engines():
    for sid in list(_demo_engines.keys()):
        await dispose_demo_session(sid, remove_files=False)


def _extract_demo_sid_from_request(request: Optional[FastAPIRequest]) -> Tuple[bool, Optional[str]]:
    if request is None:
        return False, None
    auth_header = request.headers.get("Authorization") or ""
    token = None
    if auth_header.lower().startswith("bearer "):
        token = auth_header[7:].strip()
    elif "ff_session" in request.cookies:
        token = request.cookies.get("ff_session")
    if not token:
        return False, None
    try:
        payload = jwt.decode(token, settings.SECRET_KEY, algorithms=[settings.ALGORITHM])
    except JWTError:
        return False, None
    if payload.get("is_demo") is True:
        return True, validate_demo_sid(payload.get("demo_sid"))
    return False, None


async def get_db(request: FastAPIRequest):
    is_demo_token, demo_sid = _extract_demo_sid_from_request(request)
    if is_demo_token:
        if not demo_sid:
            raise HTTPException(status_code=401, detail="Invalid demonstration session token.")
        maker = await get_demo_session_maker(demo_sid, create_if_missing=False)
        async with maker() as session:
            try:
                yield session
            finally:
                await session.close()
        return

    async with async_session() as session:
        try:
            yield session
        finally:
            await session.close()


async def init_db():
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
    cleanup_expired_demo_files()
