from typing import Any, Optional
from pydantic import BaseModel


class SuccessResponse(BaseModel):
    message: str
    details: Optional[Any] = None


class ErrorResponse(BaseModel):
    error: str
    details: Optional[Any] = None
