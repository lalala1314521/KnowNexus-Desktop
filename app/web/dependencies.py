"""依赖注入：数据库初始化与 LangGraph 图实例。"""

import logging
import threading

from app.graph.builder import build_graph
from app.memory.database import get_checkpointer, init_db

logger = logging.getLogger(__name__)

_graph_lock = threading.Lock()
_graph = None
_checkpointer = None


def ensure_database() -> None:
    init_db()


def get_graph():
    """惰性创建并复用编译后的 LangGraph 图（带 SQLite checkpointer，支持多轮会话）。

    Web 端按 thread_id 维护会话状态；前端未传 thread_id 时由端点生成，
    此时每次调用为独立会话。
    """
    global _graph, _checkpointer
    with _graph_lock:
        if _graph is None:
            ensure_database()
            _checkpointer = get_checkpointer()
            _graph = build_graph(checkpointer=_checkpointer)
        return _graph


def close_graph_runtime() -> bool:
    """显式关闭 LangGraph checkpointer 内部的 SQLite 连接并清空缓存图实例。"""
    global _graph, _checkpointer
    with _graph_lock:
        graph = _graph
        checkpointer = _checkpointer
        _graph = None
        _checkpointer = None

    if checkpointer is None and graph is not None:
        checkpointer = getattr(graph, "checkpointer", None)

    closed = False
    conn = getattr(checkpointer, "conn", None) if checkpointer is not None else None
    if conn is not None and hasattr(conn, "close"):
        try:
            conn.close()
            closed = True
        except Exception:
            logger.exception("关闭 LangGraph SqliteSaver 连接失败")
    elif checkpointer is not None and hasattr(checkpointer, "close"):
        try:
            checkpointer.close()
            closed = True
        except Exception:
            logger.exception("关闭 LangGraph checkpointer 失败")
    return closed
