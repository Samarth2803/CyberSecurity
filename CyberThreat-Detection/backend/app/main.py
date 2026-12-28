import os
import logging
from contextlib import asynccontextmanager
from fastapi import FastAPI, Depends
from fastapi.middleware.cors import CORSMiddleware
from starlette.middleware.base import BaseHTTPMiddleware

from .database import Base, get_engine
from .models import User, DetectionConfig
from .auth import hash_password, get_current_user, IS_PRODUCTION
from .services.threat_detector import ThreatDetector
from .services.live_stream import simulator
from .routes import auth_routes, dashboard, logs, detection, alerts, reports, settings, blocklist, live

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(name)s: %(message)s"
)
logger = logging.getLogger("cyberthreat")


class SecurityHeadersMiddleware(BaseHTTPMiddleware):
    async def dispatch(self, request, call_next):
        response = await call_next(request)
        response.headers.setdefault("X-Content-Type-Options", "nosniff")
        response.headers.setdefault("X-Frame-Options", "DENY")
        response.headers.setdefault("Referrer-Policy", "strict-origin-when-cross-origin")
        response.headers.setdefault("Permissions-Policy", "geolocation=(), microphone=(), camera=()")
        return response


@asynccontextmanager
async def lifespan(_app: FastAPI):
    yield
    await simulator.stop()


app = FastAPI(
    title="CYBERGLASS — CyberThreat Detection & Security Log Analyzer API",
    description="Security Operations Center (SOC) threat detection, live streaming, log ingestion, containment, and alert management API.",
    version="1.2.0",
    lifespan=lifespan,
)

app.add_middleware(SecurityHeadersMiddleware)

# Explicit origin allowlist from ALLOWED_ORIGINS (comma-separated); never combine "*" with credentials
_raw_origins = os.getenv(
    "ALLOWED_ORIGINS",
    "http://localhost:5173,http://127.0.0.1:5173,http://localhost:3000,http://127.0.0.1:3000"
)
origins = [o.strip().rstrip("/") for o in _raw_origins.split(",") if o.strip() and o.strip() != "*"]

app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allow_headers=["Authorization", "Content-Type"],
)


def init_db():
    """Create all database tables, optionally seed an initial user from env vars, and load persisted config."""
    try:
        engine = get_engine()
        Base.metadata.create_all(bind=engine)
        logger.info("Database tables initialized successfully.")

        from .database import SessionLocal
        if SessionLocal:
            db = SessionLocal()
            try:
                seed_enabled = os.getenv("SEED_DEMO_USER", "false").strip().lower() in {"1", "true", "yes"}
                seed_email = os.getenv("SEED_USER_EMAIL", "").strip()
                seed_password = os.getenv("SEED_USER_PASSWORD", "")
                seed_name = os.getenv("SEED_USER_NAME", "SOC Lead Analyst").strip()

                if seed_enabled and seed_email and seed_password:
                    existing = db.query(User).filter(User.email == seed_email).first()
                    if not existing:
                        db.add(User(
                            name=seed_name,
                            email=seed_email,
                            password_hash=hash_password(seed_password),
                            role="admin"
                        ))
                        db.commit()
                        logger.info(f"Initial user seeded for {seed_email}.")
                elif seed_enabled:
                    logger.warning("SEED_DEMO_USER is enabled but SEED_USER_EMAIL / SEED_USER_PASSWORD are unset; skipping seed.")

                persisted_cfg = db.query(DetectionConfig).order_by(DetectionConfig.id.asc()).first()
                if persisted_cfg:
                    ThreatDetector.apply_config(persisted_cfg)
                    logger.info("Loaded persisted detection thresholds from database.")
            finally:
                db.close()
    except Exception as e:
        logger.error(f"Error initializing database: {e}")
        if IS_PRODUCTION:
            raise


init_db()

# Public routes (health + auth)
app.include_router(auth_routes.router)

# Protected SOC routes (require valid Bearer JWT)
_protected = [Depends(get_current_user)]
app.include_router(dashboard.router, dependencies=_protected)
app.include_router(logs.router, dependencies=_protected)
app.include_router(detection.router, dependencies=_protected)
app.include_router(alerts.router, dependencies=_protected)
app.include_router(reports.router, dependencies=_protected)
app.include_router(settings.router, dependencies=_protected)
app.include_router(blocklist.router, dependencies=_protected)
app.include_router(live.router, dependencies=_protected)


@app.get("/", tags=["Health"])
def health_check():
    """Public system health check endpoint for load balancers and hosting probes."""
    return {
        "system": "CYBERGLASS — CyberThreat Detection & Security Log Analyzer",
        "status": "OPERATIONAL",
        "version": "1.2.0",
        "docs_url": "/docs",
        "openapi_url": "/openapi.json"
    }


@app.get("/health", tags=["Health"])
def health_alias():
    """Health check alias."""
    return {"status": "ok"}


if __name__ == "__main__":
    import uvicorn
    port = int(os.getenv("BACKEND_PORT", os.getenv("PORT", "8000")))
    host = os.getenv("BACKEND_HOST", "0.0.0.0" if IS_PRODUCTION else "127.0.0.1")
    uvicorn.run("app.main:app", host=host, port=port, reload=not IS_PRODUCTION)
