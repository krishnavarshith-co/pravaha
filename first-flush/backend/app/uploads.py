import os
import uuid
import aiofiles
from fastapi import HTTPException, UploadFile
from app.config import get_settings

settings = get_settings()

ALLOWED_MIME_TYPES = {"image/jpeg", "image/png", "image/webp"}
MAX_FILE_BYTES = 10 * 1024 * 1024  # 10 MB

MAGIC_SIGNATURES = {
    "image/jpeg": [b"\xff\xd8\xff"],
    "image/png": [b"\x89PNG\r\n\x1a\n"],
    "image/webp": [b"RIFF"],
}


def _matches_magic_bytes(content: bytes, content_type: str) -> bool:
    sigs = MAGIC_SIGNATURES.get(content_type, [])
    if content_type == "image/webp":
        return len(content) >= 12 and content[:4] == b"RIFF" and content[8:12] == b"WEBP"
    return any(content.startswith(sig) for sig in sigs)


async def save_validated_image(file: UploadFile, subdir: str, prefix: str) -> str:
    if file.content_type not in ALLOWED_MIME_TYPES:
        raise HTTPException(
            status_code=400,
            detail=f"Unsupported image type '{file.content_type}'. Allowed: JPEG, PNG, WEBP.",
        )

    content = await file.read()
    if not content:
        raise HTTPException(status_code=400, detail="Uploaded file is empty.")
    if len(content) > MAX_FILE_BYTES:
        raise HTTPException(status_code=400, detail="File size exceeds 10 MB limit.")
    if not _matches_magic_bytes(content, file.content_type):
        raise HTTPException(
            status_code=400,
            detail="File signature does not match declared image content type.",
        )

    ext_map = {"image/jpeg": "jpg", "image/png": "png", "image/webp": "webp"}
    ext = ext_map[file.content_type]
    safe_filename = f"{prefix}_{uuid.uuid4().hex[:10]}.{ext}"

    target_dir = os.path.join(settings.UPLOAD_DIR, subdir)
    os.makedirs(target_dir, exist_ok=True)
    target_path = os.path.join(target_dir, safe_filename)

    async with aiofiles.open(target_path, "wb") as f:
        await f.write(content)

    return f"/uploads/{subdir}/{safe_filename}"
