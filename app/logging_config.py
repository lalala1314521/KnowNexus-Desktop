"""全局日志配置：统一格式、级别与 handler。"""

import logging
from logging.handlers import RotatingFileHandler
import sys

from app.config import resolve_log_dir

_ROOT_NAME = "learning_agent"
_APP_NAMESPACE = "app"


def setup_logging(level: int = logging.INFO, *, force_reconfigure: bool = False) -> logging.Logger:
    """初始化并返回根 logger，同时为 ``app`` 命名空间挂载共享滚动文件 Handler。"""
    logger = logging.getLogger(_ROOT_NAME)
    app_logger = logging.getLogger(_APP_NAMESPACE)
    if (
        getattr(logger, "_lca_configured", False)
        and getattr(app_logger, "_lca_configured", False)
        and not force_reconfigure
    ):
        return logger

    formatter = logging.Formatter(
        "%(asctime)s | %(levelname)-7s | %(name)s | %(message)s",
        datefmt="%Y-%m-%d %H:%M:%S",
    )

    # 避免重复 handler（reload 场景），同时关闭旧文件句柄避免 Windows 文件锁
    closed_ids: set[int] = set()
    for target_logger in (logger, app_logger):
        for existing in list(target_logger.handlers):
            target_logger.removeHandler(existing)
            if isinstance(existing, logging.FileHandler) and id(existing) not in closed_ids:
                closed_ids.add(id(existing))
                try:
                    existing.close()
                except OSError:
                    pass

    stream_handler = logging.StreamHandler(sys.stderr)
    stream_handler.setFormatter(formatter)

    file_handler: RotatingFileHandler | None = None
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
        except OSError:
            file_handler = None

    # 共享同一个 RotatingFileHandler 实例，避免 Windows 下双句柄轮转冲突，且不向上传播避免重复输出
    for target_logger in (logger, app_logger):
        target_logger.setLevel(level)
        target_logger.addHandler(stream_handler)
        if file_handler is not None:
            target_logger.addHandler(file_handler)
        target_logger.propagate = False
        target_logger._lca_configured = True  # type: ignore[attr-defined]

    return logger


def get_logger(name: str) -> logging.Logger:
    """模块级 logger，例如 get_logger(__name__)。"""
    return logging.getLogger(f"{_ROOT_NAME}.{name}")
