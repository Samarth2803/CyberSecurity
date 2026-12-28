import os
import logging
from sqlalchemy import create_engine
from sqlalchemy.orm import declarative_base, sessionmaker
from dotenv import load_dotenv

load_dotenv()

logger = logging.getLogger(__name__)

ENVIRONMENT = os.getenv("ENVIRONMENT", "development").strip().lower()
IS_PRODUCTION = ENVIRONMENT == "production"
ALLOW_SQLITE_FALLBACK = os.getenv(
    "ALLOW_SQLITE_FALLBACK",
    "false" if IS_PRODUCTION else "true"
).strip().lower() in {"1", "true", "yes"}

DB_USER = os.getenv("POSTGRES_USER", "postgres")
DB_PASSWORD = os.getenv("POSTGRES_PASSWORD", "postgres")
DB_HOST = os.getenv("POSTGRES_HOST", "localhost")
DB_PORT = os.getenv("POSTGRES_PORT", "5432")
DB_NAME = os.getenv("POSTGRES_DB", "cyberthreat_db")

DEFAULT_PG_URL = f"postgresql://{DB_USER}:{DB_PASSWORD}@{DB_HOST}:{DB_PORT}/{DB_NAME}"
DATABASE_URL = os.getenv("DATABASE_URL", DEFAULT_PG_URL)

engine = None
SessionLocal = None


def get_engine():
    global engine, SessionLocal
    if engine is not None:
        return engine

    target_url = DATABASE_URL
    try:
        if target_url.startswith("postgres://"):
            target_url = target_url.replace("postgres://", "postgresql+psycopg2://", 1)
        elif target_url.startswith("postgresql://"):
            target_url = target_url.replace("postgresql://", "postgresql+psycopg2://", 1)

        connect_args = {}
        if "postgresql" in target_url:
            connect_args = {"connect_timeout": 5}
        elif target_url.startswith("sqlite"):
            connect_args = {"check_same_thread": False}

        temp_engine = create_engine(
            target_url,
            pool_pre_ping=True,
            connect_args=connect_args,
        )
        with temp_engine.connect():
            pass
        engine = temp_engine
        target_label = target_url.split("@")[-1] if "@" in target_url else target_url
        logger.info(f"Connected to database successfully: {target_label}")
    except Exception as e:
        if not ALLOW_SQLITE_FALLBACK:
            logger.critical(
                f"Failed to connect to database ({e}) and ALLOW_SQLITE_FALLBACK is disabled."
            )
            raise
        logger.warning(
            f"Could not connect to PostgreSQL ({e}). "
            "Falling back to local SQLite database (sqlite:///./cyberthreat.db)."
        )
        fallback_url = "sqlite:///./cyberthreat.db"
        engine = create_engine(fallback_url, connect_args={"check_same_thread": False})

    SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
    return engine


get_engine()

Base = declarative_base()


def get_db():
    global SessionLocal
    if SessionLocal is None:
        get_engine()
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
