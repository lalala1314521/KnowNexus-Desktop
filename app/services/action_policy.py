"""伴读权限表。未知能力默认禁止，工具名与提案名不共享授权。"""
from enum import StrEnum


class Level(StrEnum):
    READ = "L0"
    SCOPED = "L1"
    CONFIRM = "L2"
    DENY = "L3"


MODEL_READS = frozenset({"tool_list_graphs", "tool_get_graph", "tool_search_graphs", "tool_ask_knowledge"})
PROPOSALS = frozenset({"save_note", "save_annotation", "create_cards", "organize_answer"})


def permission(name: str) -> Level:
    if name in MODEL_READS:
        return Level.READ
    if name in {"tool_web_search", "tool_generate_graph"}:
        # 仅宿主按本轮用户指令发起，不能接受模型参数或批次。
        return Level.SCOPED
    if name in PROPOSALS:
        return Level.CONFIRM
    return Level.DENY
