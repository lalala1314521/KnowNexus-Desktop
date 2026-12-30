"""配置管理：从 .env 读取环境变量，提供全局配置访问。"""

import os
from pathlib import Path
from dotenv import load_dotenv

PROJECT_ROOT = Path(__file__).resolve().parent.parent
load_dotenv(PROJECT_ROOT / ".env")


def _as_bool(value: str | None, default: bool = False) -> bool:
    if value is None:
        return default
    return value.strip().lower() in ("1", "true", "yes", "on")


def resolve_data_dir() -> Path | None:
    """Return resolved OS user data dir when running in desktop / Sidecar mode."""
    cfg_obj = globals().get("config")
    cfg_dir = getattr(cfg_obj, "KNOWNEXUS_DATA_DIR", "") if cfg_obj is not None else ""
    raw = (os.getenv("KNOWNEXUS_DATA_DIR", "") or cfg_dir).strip()
    if not raw:
        return None
    return Path(raw).expanduser().resolve()


def resolve_database_path() -> Path:
    """Resolve SQLite database path with explicit override > OS data dir > repo data."""
    explicit = os.getenv("DATABASE_PATH", "").strip()
    if explicit:
        return Path(explicit).expanduser()
    data_dir = resolve_data_dir()
    if data_dir is not None:
        return data_dir / "learning_agent.db"
    return PROJECT_ROOT / "data" / "learning_agent.db"


def resolve_vault_key_path() -> Path:
    """Resolve encrypted model-vault key path inside the user data directory."""
    data_dir = resolve_data_dir()
    base = data_dir if data_dir is not None else Path(config.DATABASE_PATH).expanduser().resolve().parent
    return base / "secrets" / "vault.key"


def resolve_log_dir() -> Path | None:
    """Resolve persistent rotating log directory: explicit KNOWNEXUS_LOG_DIR > data_dir/logs."""
    cfg_obj = globals().get("config")
    cfg_log = getattr(cfg_obj, "KNOWNEXUS_LOG_DIR", "") if cfg_obj is not None else ""
    raw = (os.getenv("KNOWNEXUS_LOG_DIR", "") or cfg_log).strip()
    if raw:
        return Path(raw).expanduser().resolve()
    data_dir = resolve_data_dir()
    if data_dir is None:
        return None
    return data_dir / "logs"


def is_sidecar_mode() -> bool:
    """Return True when the backend is running as an authenticated desktop Sidecar."""
    return bool((os.getenv("KNOWNEXUS_SIDECAR_TOKEN", "") or config.SIDECAR_TOKEN).strip())


class Config:
    KNOWNEXUS_DATA_DIR: str = os.getenv("KNOWNEXUS_DATA_DIR", "").strip()
    KNOWNEXUS_LOG_DIR: str = os.getenv("KNOWNEXUS_LOG_DIR", "").strip()
    SIDECAR_TOKEN: str = os.getenv("KNOWNEXUS_SIDECAR_TOKEN", "").strip()
    DEEPSEEK_API_KEY: str = os.getenv("DEEPSEEK_API_KEY", "")
    MOONSHOT_API_KEY: str = os.getenv("MOONSHOT_API_KEY", "")
    MOONSHOT_RESPONSES_URL: str = "https://api.moonshot.cn/v1/responses"
    MOONSHOT_MODEL: str = os.getenv("MOONSHOT_MODEL", "kimi-k3")
    MOONSHOT_REQUEST_TIMEOUT: int = int(os.getenv("MOONSHOT_REQUEST_TIMEOUT", "300"))
    MODEL_VAULT_KEY: str = os.getenv("MODEL_VAULT_KEY", "")
    TAVILY_API_KEY: str = os.getenv("TAVILY_API_KEY", "")

    # Weather requests are user-triggered. The free Open-Meteo endpoint is only
    # valid for non-commercial use; commercial deployments must configure a key.
    OPEN_METEO_MODE: str = os.getenv("OPEN_METEO_MODE", "non_commercial")
    OPEN_METEO_API_KEY: str = os.getenv("OPEN_METEO_API_KEY", "")

    DEEPSEEK_CHAT_MODEL: str = os.getenv("DEEPSEEK_CHAT_MODEL", "deepseek-flash")
    DEEPSEEK_REASONER_MODEL: str = os.getenv("DEEPSEEK_REASONER_MODEL", "deepseek-flash")
    DEEPSEEK_BASE_URL: str = "https://api.deepseek.com"
    AGENT_ENABLED: bool = os.getenv("KNOWNEXUS_AGENT_ENABLED", "1").strip().lower() not in {"0", "off", "false"}
    AGENT_WRITES: bool = os.getenv("KNOWNEXUS_AGENT_WRITES", "1").strip().lower() not in {"0", "off", "false"}
    # 0 uses model defaults. Explicit limits also apply to compatible endpoints.
    LLM_CONTEXT_WINDOW: int = int(os.getenv("LLM_CONTEXT_WINDOW", "0"))
    LLM_OUTPUT_TOKENS: int = int(os.getenv("LLM_OUTPUT_TOKENS", "0"))
    LLM_TOKENIZER_MODEL: str = os.getenv("LLM_TOKENIZER_MODEL", "").strip()
    LLM_TOKENIZER_PATH: str = os.getenv("LLM_TOKENIZER_PATH", "").strip()
    # Exact served model IDs. Unassessed deployments keep the previous protocol.
    NATIVE_EXTRACTION_MODELS = frozenset(filter(None, map(
        str.strip, os.getenv("NATIVE_EXTRACTION_MODELS", "").split(",")
    )))
    OBJECT_EXTRACTION_MODELS = frozenset(filter(None, map(
        str.strip, os.getenv("OBJECT_EXTRACTION_MODELS", "").split(",")
    )))
    QUESTION_VERIFICATION_MODELS = frozenset(filter(None, map(
        str.strip, os.getenv("QUESTION_VERIFICATION_MODELS", "").split(",")
    )))
    LLM_REQUEST_TIMEOUT: int = int(os.getenv("LLM_REQUEST_TIMEOUT", "120"))

    DATABASE_PATH: str = str(resolve_database_path())

    MAX_CONTENT_LENGTH: int = int(os.getenv("MAX_CONTENT_LENGTH", "80000"))
    # ReAct 代理相关
    REACT_MAX_ITERATIONS: int = int(os.getenv("REACT_MAX_ITERATIONS", "8"))
    LLM_MAX_CONCURRENCY: int = int(os.getenv("LLM_MAX_CONCURRENCY", "4"))
    CONVERSATION_TRIM_THRESHOLD: int = int(
        os.getenv("CONVERSATION_TRIM_THRESHOLD", "20")
    )
    SINGLE_LLM_CHUNK_LIMIT: int = int(os.getenv("SINGLE_LLM_CHUNK_LIMIT", "20000"))
    LONG_TEXT_THRESHOLD: int = int(os.getenv("LONG_TEXT_THRESHOLD", "30000"))
    BOOK_TEXT_THRESHOLD: int = int(os.getenv("BOOK_TEXT_THRESHOLD", "150000"))
    CHUNK_OVERLAP_RATIO: float = float(os.getenv("CHUNK_OVERLAP_RATIO", "0.1"))
    TAVILY_MAX_RESULTS: int = 5

    SEMANTIC_ALIGN_ENABLED: bool = _as_bool(
        os.getenv("SEMANTIC_ALIGN_ENABLED"), True
    )
    CONCEPT_LLM_DISAMBIGUATION: bool = _as_bool(
        os.getenv("CONCEPT_LLM_DISAMBIGUATION"), True
    )
    EMBEDDING_PROVIDER: str = os.getenv("EMBEDDING_PROVIDER", "auto")
    EMBEDDING_MODEL: str = os.getenv("EMBEDDING_MODEL", "bge-small-zh-v1.5")
    EMBEDDING_DIM: int = int(os.getenv("EMBEDDING_DIM", "256"))
    CONCEPT_LINK_MIN_CONFIDENCE: float = float(
        os.getenv("CONCEPT_LINK_MIN_CONFIDENCE", "0.6")
    )
    MAX_CONCEPT_LINKS_PER_GRAPH: int = int(
        os.getenv("MAX_CONCEPT_LINKS_PER_GRAPH", "20")
    )

    @classmethod
    def validate(cls) -> None:
        if not cls.DEEPSEEK_API_KEY:
            raise ValueError("DEEPSEEK_API_KEY not set in .env")
        if not cls.TAVILY_API_KEY:
            raise ValueError("TAVILY_API_KEY not set in .env")


config = Config()
