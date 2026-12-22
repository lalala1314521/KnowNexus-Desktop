"""Repository 按实体拆分后的聚合导出。

各子模块职责：
- graph_repo：脉络图 / 节点 / 跨脉络链接
- memory_repo：长期记忆快照
- review_repo：测验 / 复习进度（纯数据）
- concept_repo：概念本体 / 别名 / 提及
- concept_link_repo：概念链接 / 领域 / 合并 / 掌握度
- chunk_repo：原文分块与向量检索
"""

from app.memory.repos.activity_repo import (
    list_learning_time_activity,
    record_learning_time,
)
from app.memory.repos.annotation_repo import (
    create_source_annotation,
    delete_source_annotation,
    get_source_annotation,
    list_deleted_source_annotations,
    list_source_annotations,
    purge_expired_source_annotations,
    purge_source_annotation,
    restore_source_annotation,
    search_source_annotations,
    update_source_annotation,
)

from app.memory.repos.chunk_repo import (
    list_content_chunks,
    save_content_chunks,
    search_content_chunks,
)
from app.memory.repos.concept_link_repo import (
    count_concept_links_created_since,
    count_review_history,
    create_concept_link,
    create_domain,
    delete_concept_link,
    get_concept_mastery,
    list_concept_links,
    list_concept_link_activity,
    list_concept_links_for_concept,
    list_concept_link_source_evidence,
    list_domains,
    merge_concepts,
    record_concept_merge,
    update_concept_link_status,
    update_domain_count,
)
from app.memory.repos.concept_repo import (
    add_concept_alias,
    count_concepts_created_since,
    create_concept,
    delete_concept,
    find_concept_by_alias,
    get_concept,
    get_concepts_for_graph,
    list_concept_mentions,
    list_concept_creation_activity,
    list_concepts,
    search_concepts,
    update_concept,
)
from app.memory.repos.graph_repo import (
    add_node,
    add_graph_relation,
    save_graph_structure,
    save_graph_relation_audit,
    list_graph_relation_audits,
    archive_graph,
    create_graph,
    create_link,
    delete_graph,
    trash_graph,
    delete_link,
    delete_node,
    find_graph_by_source_version,
    get_graph,
    get_graph_relation,
    get_graph_content_contract,
    get_nodes,
    get_outline,
    list_graphs,
    list_graph_relations,
    list_links,
    search_graphs,
    search_nodes,
    restore_graph,
    update_graph,
    update_graph_relation,
    update_node,
    save_graph_content_contract,
)
from app.memory.repos.memory_repo import (
    get_memory_snapshots,
    save_memory_snapshot,
    search_memories,
)
from app.memory.repos.migration_repo import (
    get_legacy_source_migration,
    record_legacy_source_migration,
)
from app.memory.repos.review_repo import (
    add_quiz_question,
    add_review_history,
    apply_review_once,
    ensure_review,
    get_review_session,
    get_due_review,
    get_review,
    has_review_cycle_history,
    has_review_history,
    has_review_history_after,
    get_review_stats,
    list_quiz,
    list_review_activity,
    list_review_history,
    save_review_session,
    update_review_state,
)
from app.memory.repos.source_repo import (
    archive_source,
    create_version,
    find_version_by_hash,
    get_library_overview,
    get_or_create_source,
    get_source,
    get_version,
    list_archived_sources,
    list_source_object_references,
    list_sources,
    purge_archived_source,
    purge_expired_archived_sources,
    restore_archived_source,
    restore_source,
    source_object_is_referenced,
    update_source_title,
    update_version,
)
from app.memory.repos.workspace_repo import (
    BoardVersionConflictError,
    create_note_link,
    create_space,
    create_standalone_note,
    delete_annotation_extension,
    delete_ask_ui_session,
    delete_note_link,
    delete_space,
    delete_standalone_note,
    delete_watched_vault,
    get_board_overlay,
    get_window_layout,
    get_workspace_snapshot,
    list_annotation_extensions,
    list_ask_ui_sessions,
    list_board_overlays,
    list_deleted_spaces,
    list_deleted_standalone_notes,
    list_note_links,
    list_spaces,
    list_standalone_notes,
    list_watched_vaults,
    list_window_layouts,
    migrate_local_payload,
    purge_expired_spaces,
    purge_expired_standalone_notes,
    purge_space,
    purge_standalone_note,
    reorder_spaces,
    replace_space_items,
    restore_space,
    restore_standalone_note,
    update_space,
    update_standalone_note,
    upsert_annotation_extension,
    upsert_ask_ui_session,
    upsert_board_overlay,
    upsert_watched_vault,
    upsert_window_layout,
)

__all__ = [name for name in globals() if not name.startswith("_")]
