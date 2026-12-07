import logging
from contextlib import asynccontextmanager
from pathlib import Path
from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from fastapi.exceptions import RequestValidationError
from slowapi import Limiter, _rate_limit_exceeded_handler
from slowapi.util import get_remote_address
from slowapi.errors import RateLimitExceeded
from starlette.middleware.base import BaseHTTPMiddleware

from app.core.config import settings
from app.core.database import DatabaseManager
from app.core.errors import (
    AppException,
    app_exception_handler,
    general_exception_handler,
    validation_exception_handler,
)
from app.jobs.scheduler import start_scheduler, stop_scheduler

# Configure clean logging and suppress noisy internal drivers
logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(name)s: %(message)s",
    datefmt="%H:%M:%S",
)

# Silence noisy third-party debug/connection loggers and repetitive request/heartbeat noise
for noisy_logger in [
    "pymongo",
    "pymongo.client",
    "pymongo.command",
    "pymongo.connection",
    "pymongo.serverSelection",
    "pymongo.topology",
    "motor",
    "motor.motor_asyncio",
    "watchfiles",
    "watchfiles.main",
    "watchfiles.watcher",
    "asyncio",
    "urllib3",
    "apscheduler",
    "apscheduler.scheduler",
    "apscheduler.executors",
    "apscheduler.jobstores",
    "passlib",
    "uvicorn.access",
]:
    logging.getLogger(noisy_logger).setLevel(logging.WARNING)



# Security headers middleware
class SecurityHeadersMiddleware(BaseHTTPMiddleware):
    async def dispatch(self, request: Request, call_next):
        response = await call_next(request)
        response.headers["X-Content-Type-Options"] = "nosniff"
        response.headers["X-Frame-Options"] = "DENY"
        response.headers["X-XSS-Protection"] = "1; mode=block"
        response.headers["Strict-Transport-Security"] = "max-age=31536000; includeSubDomains"
        return response


# Rate limiter for sensitive endpoints
limiter = Limiter(key_func=get_remote_address)


@asynccontextmanager
async def lifespan(app: FastAPI):
    # Startup: Connect to Mongo & Initialize Beanie
    try:
        await DatabaseManager.connect_and_init()
    except Exception as e:
        print(f"Warning: Could not connect to primary MongoDB at startup: {e}")

    # Startup: Start APScheduler cron jobs if enabled
    if settings.ENABLE_SCHEDULER:
        start_scheduler()

    # Ensure uploads directory exists
    Path(settings.UPLOAD_DIR).mkdir(parents=True, exist_ok=True)

    yield

    # Shutdown
    if settings.ENABLE_SCHEDULER:
        stop_scheduler()
    await DatabaseManager.close_connection()


def create_app() -> FastAPI:
    app = FastAPI(
        title="PG & Hostel Management API",
        version="1.0.0",
        description="Comprehensive PG/Hostel operations API with billing, complaints, occupancy & Razorpay payments",
        lifespan=lifespan,
    )

    # Attach rate limiter
    app.state.limiter = limiter
    app.add_exception_handler(RateLimitExceeded, _rate_limit_exceeded_handler)

    # Exception Handlers
    app.add_exception_handler(AppException, app_exception_handler)
    app.add_exception_handler(RequestValidationError, validation_exception_handler)
    app.add_exception_handler(Exception, general_exception_handler)

    # Middlewares
    app.add_middleware(SecurityHeadersMiddleware)
    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.CORS_ORIGINS,
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    # Static files for file uploads
    uploads_dir = Path(settings.UPLOAD_DIR)
    uploads_dir.mkdir(parents=True, exist_ok=True)
    app.mount("/uploads", StaticFiles(directory=str(uploads_dir)), name="uploads")

    # Health check route
    @app.get("/health", tags=["Health"])
    async def health_check():
        return {"status": "ok", "app": "PG Manager API", "env": settings.ENVIRONMENT}

    # Include routers (will be added as we write routers)
    from app.routers import (
        auth,
        properties,
        rooms,
        tenants,
        invoices,
        payments,
        complaints,
        notices,
        dashboard,
        me,
        attendance,
    )

    app.include_router(auth.router, prefix="/api/auth", tags=["Auth"])
    app.include_router(properties.router, prefix="/api/properties", tags=["Properties"])
    app.include_router(rooms.router, prefix="/api", tags=["Rooms & Beds"])
    app.include_router(tenants.router, prefix="/api", tags=["Tenants & Tenancies"])
    app.include_router(invoices.router, prefix="/api/invoices", tags=["Invoices"])
    app.include_router(me.router, prefix="/api/me", tags=["Tenant Self"])
    app.include_router(payments.router, prefix="/api/payments", tags=["Payments"])
    app.include_router(complaints.router, prefix="/api/complaints", tags=["Complaints"])
    app.include_router(notices.router, prefix="/api/notices", tags=["Notices"])
    app.include_router(dashboard.router, prefix="/api/dashboard", tags=["Dashboard"])
    app.include_router(attendance.router, prefix="/api/attendance", tags=["Attendance"])

    return app


app = create_app()
