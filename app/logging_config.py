"""全局日志配置：统一格式、级别与 handler。"""

import logging
from logging.handlers import RotatingFileHandler
import sys

from app.config import resolve_log_dir

_ROOT_NAME = "learning_agent"


def setup_logging(level: int = logging.INFO, *, force_reconfigure: bool = False) -> logging.Logger:
    """初始化并返回根 logger。入口模块（server / CLI / Sidecar）启动时调用一次。"""
    logger = logging.getLogger(_ROOT_NAME)
    if getattr(logger, "_lca_configured", False) and not force_reconfigure:
        return logger
    logger.setLevel(level)
    formatter = logging.Formatter(
        "%(asctime)s | %(levelname)-7s | %(name)s | %(message)s",
        datefmt="%Y-%m-%d %H:%M:%S",
    )
    handler = logging.StreamHandler(sys.stderr)
    handler.setFormatter(formatter)
    # 避免重复 handler（reload 场景），同时关闭旧文件句柄避免 Windows 文件锁
    for existing in list(logger.handlers):
        logger.removeHandler(existing)
        if isinstance(existing, logging.FileHandler):
            try:
                existing.close()
            except OSError:
                pass
    logger.addHandler(handler)

    log_dir = resolve_log_dir()
    if log_dir is not None:
        try:
            log_dir.mkdir(parents=True, exist_ok=True)
            file_handler = RotatingFileHandler(
                log_dir / "backend.log",
                maxBytes=5 * 1024 * 1024,
                backupCount=3,
                encoding="utf-8",
            )
            file_handler.setFormatter(formatter)
            logger.addHandler(file_handler)
        except OSError:
            pass

    logger.propagate = False
    logger._lca_configured = True  # type: ignore[attr-defined]
    return logger


def get_logger(name: str) -> logging.Logger:
    """模块级 logger，例如 get_logger(__name__)。"""
    return logging.getLogger(f"{_ROOT_NAME}.{name}")
