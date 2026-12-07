import uuid
from pathlib import Path
from fastapi import UploadFile
from app.core.config import settings
from app.core.errors import BadRequestException

ALLOWED_MIME_TYPES = {
    "image/jpeg": ".jpg",
    "image/png": ".png",
    "image/webp": ".webp",
    "application/pdf": ".pdf",
}

MAX_FILE_SIZE = settings.MAX_UPLOAD_SIZE_MB * 1024 * 1024  # 5 MB in bytes


class StorageService:
    def __init__(self, base_dir: str = settings.UPLOAD_DIR):
        self.base_dir = Path(base_dir)
        self.base_dir.mkdir(parents=True, exist_ok=True)

    async def save_file(self, file: UploadFile, subfolder: str = "") -> str:
        # Validate content type
        content_type = file.content_type or ""
        if content_type not in ALLOWED_MIME_TYPES:
            raise BadRequestException(
                f"Unsupported file format '{content_type}'. Only JPEG, PNG, WEBP, and PDF files are allowed."
            )

        # Read content and validate size
        content = await file.read()
        if len(content) > MAX_FILE_SIZE:
            raise BadRequestException(
                f"File size exceeds maximum allowed limit of {settings.MAX_UPLOAD_SIZE_MB} MB"
            )

        extension = ALLOWED_MIME_TYPES[content_type]
        unique_filename = f"{uuid.uuid4().hex}{extension}"

        target_dir = self.base_dir / subfolder
        target_dir.mkdir(parents=True, exist_ok=True)

        target_path = target_dir / unique_filename

        with open(target_path, "wb") as f:
            f.write(content)

        # Return public URL path
        sub_part = f"{subfolder}/" if subfolder else ""
        return f"/uploads/{sub_part}{unique_filename}"


storage_service = StorageService()
