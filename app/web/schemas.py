"""API 请求 / 响应模型。"""

from typing import Annotated, Any, Optional

from pydantic import BaseModel, Field, StrictInt, field_validator, model_validator


class GenerateRequest(BaseModel):
    content: str = Field(..., min_length=1, max_length=2000000)
    output_format: str = Field("both", pattern="^(auto|both|mermaid|markdown)$")
    web_search_enabled: bool = False
    auto_link: bool = True
    selected_chapters: list[StrictInt] | None = Field(None, min_length=1)
    structure_id: str | None = Field(None, min_length=1, max_length=64)
    learning_goal: str = Field("理解主线", max_length=120)
    generation_depth: str = Field("standard", pattern="^(overview|standard|deep)$")
    # 可选会话 ID：用于多轮对话状态隔离（缺省时每次请求为独立会话）
    thread_id: Optional[str] = None
    # 若材料来自资料库，生成结果固定回链到该资料及不可变版本。
    source_id: Optional[str] = Field(None, min_length=1, max_length=64)
    source_version_id: Optional[str] = Field(None, min_length=1, max_length=64)

    @field_validator("selected_chapters")
    @classmethod
    def selected_chapter_indices_are_unique_and_nonnegative(cls, value: list[int] | None) -> list[int] | None:
        if value is None:
            return None
        if any(index < 0 for index in value):
            raise ValueError("selected_chapters索引必须为非负整数")
        if len(set(value)) != len(value):
            raise ValueError("selected_chapters索引不能重复")
        return value


class ResumeRequest(BaseModel):
    graph_id: str = Field(..., min_length=1, max_length=64)
    request_id: str = Field(
        ...,
        min_length=1,
        max_length=64,
        pattern=r"^[A-Za-z0-9_-]+$",
    )


class NodeCreate(BaseModel):
    graph_id: str
    label: str = Field(..., min_length=1, max_length=200)
    parent_id: Optional[str] = None
    note: str = ""
    node_type: str = "concept"
    related_nodes: list[str] = []
    order_index: int = 0


class NodeUpdate(BaseModel):
    label: Optional[str] = None
    note: Optional[str] = None
    node_type: Optional[str] = None
    related_nodes: Optional[list[str]] = None
    order_index: Optional[int] = None


class GraphRelationCreate(BaseModel):
    from_node_id: str = Field(..., min_length=1, max_length=64)
    to_node_id: str = Field(..., min_length=1, max_length=64)
    relation_type: str = Field(..., min_length=1, max_length=40)
    directed: Optional[bool] = None
    evidence: list[dict[str, Any]] = Field(default_factory=list)


class GraphRelationReviewUpdate(BaseModel):
    review_status: str = Field(..., pattern="^(pending|confirmed|rejected)$")
    review_note: Optional[str] = Field(None, max_length=4000)
    evidence: Optional[list[dict[str, Any]]] = None


class GraphContentContractUpdate(BaseModel):
    main_question: Optional[str] = Field(None, max_length=2000)
    key_points: Optional[list[dict[str, Any]]] = None
    review_status: Optional[str] = Field(None, pattern="^(pending|confirmed|rejected)$")


class GraphLinkCreate(BaseModel):
    from_graph_id: str
    from_node_id: str
    to_graph_id: str
    to_node_id: str
    relation_type: str = "related"
    note: str = ""


class GraphUpdate(BaseModel):
    title: Optional[str] = None
    description: Optional[str] = None


class LearningTimeRecord(BaseModel):
    duration_seconds: int = Field(..., ge=1, le=86400)
    route: str = Field("", max_length=120)


class WeatherCurrentRequest(BaseModel):
    latitude: float = Field(..., ge=-90, le=90)
    longitude: float = Field(..., ge=-180, le=180)
    timezone: str = Field("auto", min_length=1, max_length=80)


class AskFocus(BaseModel):
    source_version_id: str = Field(..., min_length=1, max_length=64)
    char_start: int | None = Field(None, ge=0)
    quote: str = Field(..., min_length=1, max_length=2_000_000)


class AgentTarget(BaseModel, extra="forbid"):
    """A locator from the active window. No user instructions or object text."""
    kind: str = Field(pattern="^(note|space|concept|annotation|board)$")
    id: str = Field(min_length=1, max_length=128, pattern=r"^[a-zA-Z0-9._:-]+$")


class AskRequest(BaseModel):
    agent_mode: bool = False
    agent_target: AgentTarget | None = None
    resume_request_id: str | None = Field(None, min_length=1, max_length=80, pattern=r"^[A-Za-z0-9_-]+$")
    agent_task_id: str | None = Field(None, min_length=1, max_length=80, pattern=r"^[A-Za-z0-9_-]+$")
    amendments: list[Annotated[str, Field(min_length=1, max_length=2000, pattern=r"\S")]] = Field(
        default_factory=list, max_length=8,
    )
    focus: AskFocus | None = None
    question: str = Field(..., min_length=1, max_length=2000)
    use_database: bool = True
    web_search_enabled: bool = False
    # 可选思考强度：关闭 / 轻度 / 标准 / 深度（向后兼容，缺省按模型默认行为）。
    reasoning_effort: Optional[str] = Field(None, pattern="^(off|low|medium|high)$")
    # 稳定的客户端请求身份，用于启动响应丢失时按 request key 取消。
    request_id: Optional[str] = Field(None, min_length=1, max_length=80, pattern=r"^[A-Za-z0-9_-]+$")
    # 可选会话 ID：用于多轮对话状态隔离
    thread_id: Optional[str] = Field(None, min_length=1, max_length=80, pattern=r"^[A-Za-z0-9._:-]+$")
    # 固定全库快照与显式版本范围互斥；空数组表示明确的空资料范围。
    source_scope_id: Optional[str] = Field(None, min_length=1, max_length=80)
    source_version_ids: Optional[list[str]] = Field(None, max_length=200)

    @model_validator(mode="after")
    def validate_target(self):
        if self.agent_target and (not self.agent_mode or not self.use_database or self.focus
                                  or self.source_version_ids == []):
            raise ValueError("当前问答范围不支持工作区定位。")
        return self


class AskScopeCreateRequest(BaseModel):
    mode: str = Field("all_latest", pattern="^all_latest$")


class ConceptLinkStatusUpdate(BaseModel):
    status: str = Field(..., pattern="^(pending|confirmed|rejected)$")


class GalaxyRelationReview(BaseModel):
    snapshot_token: str = Field(..., min_length=1, max_length=4096)
    concept_id: str = Field(..., min_length=1, max_length=256)
    expected_status: str = Field(..., pattern="^(pending|confirmed|rejected)$")
    status: str = Field(..., pattern="^(pending|confirmed|rejected)$")


class ConceptMergePreviewRequest(BaseModel):
    winner_id: str
    loser_id: str
    snapshot_token: str | None = Field(None, min_length=1, max_length=4096)


class ConceptMergeRequest(ConceptMergePreviewRequest):
    preview_token: str = Field(..., min_length=64, max_length=64, pattern=r"^[0-9a-f]{64}$")


class ConceptAlignmentReviewResolveRequest(BaseModel):
    action: str = Field(..., pattern="^(confirm|reject|create)$")
    candidate_concept_id: Optional[str] = Field(None, min_length=1, max_length=64)
    preview_token: str = Field(..., min_length=64, max_length=64, pattern=r"^[0-9a-f]{64}$")

    @model_validator(mode="after")
    def candidate_matches_action(self):
        if self.action == "confirm" and not self.candidate_concept_id:
            raise ValueError("confirm requires candidate_concept_id")
        if self.action in {"reject", "create"} and self.candidate_concept_id is not None:
            raise ValueError("reject/create cannot include candidate_concept_id")
        return self


class VaultImportRequest(BaseModel):
    path: str
    limit: Optional[int] = None
    generate_graphs: bool = True


class SourceUpdateRequest(BaseModel):
    title: str = Field(..., min_length=1, max_length=240)


class LegacyMigrationRequest(BaseModel):
    dry_run: bool = True
    limit: int = Field(500, ge=1, le=5000)
    after_id: str = Field("", max_length=64)
    expected_hashes: Optional[dict[str, str]] = Field(None, max_length=100)


class VideoSubtitleRequest(BaseModel):
    url: str


class ImportStagedRequest(BaseModel):
    staged_id: str = Field(..., min_length=1, max_length=128)
    original_name: Optional[str] = Field(None, max_length=255)


class PdfAnnotationRect(BaseModel):
    x: float = Field(..., ge=0.0, le=1.0)
    y: float = Field(..., ge=0.0, le=1.0)
    w: float = Field(..., gt=0.0, le=1.0)
    h: float = Field(..., gt=0.0, le=1.0)

    @model_validator(mode="after")
    def within_normalized_page(self):
        if self.x + self.w > 1.001 or self.y + self.h > 1.001:
            raise ValueError("标注矩形坐标超出归一化页面范围 [0, 1]")
        return self


class SourceAnnotationCreate(BaseModel):
    source_version_id: str = Field(..., min_length=1, max_length=64)
    quote: str = Field("", max_length=4000)
    note: str = Field("", max_length=4000)
    color: str = Field("amber", pattern="^(amber|emerald|sky|rose)$")
    char_start: Optional[int] = Field(None, ge=0)
    char_end: Optional[int] = Field(None, ge=1)
    page: Optional[int] = Field(None, ge=1, le=50000)
    rects: Optional[list[PdfAnnotationRect]] = Field(None, max_length=200)

    @model_validator(mode="after")
    def offsets_consistent(self):
        if (self.char_start is None) != (self.char_end is None):
            raise ValueError("char_start 和 char_end 必须同时提供或同时省略")
        if self.char_start is not None and self.char_end is not None and self.char_end <= self.char_start:
            raise ValueError("char_end 必须大于 char_start")
        if self.rects is not None:
            if len(self.rects) == 0:
                raise ValueError("rects 不能为空数组")
            if self.page is None:
                raise ValueError("提供 rects 时必须同时指定 page")
        if not (self.quote or "").strip() and not self.rects:
            raise ValueError("划线摘录不能为空")
        return self


class SourceAnnotationUpdate(BaseModel):
    note: Optional[str] = Field(None, max_length=4000)
    color: Optional[str] = Field(None, pattern="^(amber|emerald|sky|rose)$")


class SpaceCreateRequest(BaseModel):
    id: Optional[str] = Field(None, max_length=64)
    name: str = Field(..., min_length=1, max_length=80)
    icon: str = Field("folder", max_length=32)
    color: str = Field("amber", max_length=32)
    description: str = Field("", max_length=500)
    sort_order: int = 0


class SpaceUpdateRequest(BaseModel):
    name: Optional[str] = Field(None, min_length=1, max_length=80)
    icon: Optional[str] = Field(None, max_length=32)
    color: Optional[str] = Field(None, max_length=32)
    description: Optional[str] = Field(None, max_length=500)
    sort_order: Optional[int] = None


class SpaceItemRef(BaseModel):
    item_type: str = Field(..., pattern="^(source|graph|note|annotation)$")
    item_id: str = Field(..., min_length=1, max_length=128)


class SpaceItemsReplaceRequest(BaseModel):
    items: list[SpaceItemRef] = Field(default_factory=list, max_length=2000)


class SpaceOrderUpdateRequest(BaseModel):
    space_ids: list[str] = Field(default_factory=list, max_length=500)


class StandaloneNoteCreateRequest(BaseModel):
    id: Optional[str] = Field(None, max_length=64)
    title: str = Field("", max_length=200)
    content: str = Field("", max_length=50000)
    color: str = Field("amber", pattern="^(amber|emerald|sky|rose)$")
    tags: list[str] = Field(default_factory=list, max_length=64)
    pinned: bool = False
    source_id: Optional[str] = Field(None, max_length=64)
    space_id: Optional[str] = Field(None, max_length=64)


class StandaloneNoteFields(BaseModel):
    title: Optional[str] = Field(None, max_length=200)
    content: Optional[str] = Field(None, max_length=50000)
    color: Optional[str] = Field(None, pattern="^(amber|emerald|sky|rose)$")
    tags: Optional[list[str]] = Field(None, max_length=64)
    pinned: Optional[bool] = None


class StandaloneNoteExpected(StandaloneNoteFields, extra="forbid", strict=True):
    """The last observed values, restricted to the fields being changed."""


class StandaloneNoteUpdateRequest(StandaloneNoteFields):
    expected: StandaloneNoteExpected | None = None

    @model_validator(mode="after")
    def check_expected_fields(self):
        if "expected" in self.model_fields_set:
            expected = self.expected
            keys = self.model_fields_set - {"expected"}
            if (not keys or expected is None or keys != expected.model_fields_set
                    or any(getattr(expected, k) is None or getattr(self, k) is None for k in keys)):
                raise ValueError("笔记原值必须与本次修改的字段一一对应")
        return self


class AnnotationExtensionUpsertRequest(BaseModel):
    style: Optional[str] = Field(
        None,
        pattern="^(highlight|solid-underline|wavy-underline|dashed-underline)$",
    )
    tags: Optional[list[str]] = Field(None, max_length=64)
    pinned: Optional[bool] = None


class NoteLinkCreateRequest(BaseModel):
    from_type: str = Field(..., pattern="^(annotation|note|concept|source|graph)$")
    from_id: str = Field(..., min_length=1, max_length=128)
    to_type: str = Field(..., pattern="^(annotation|note|concept|source|graph)$")
    to_id: str = Field(..., min_length=1, max_length=128)
    relation_label: str = Field("", max_length=80)


class BoardOverlayUpsertRequest(BaseModel):
    payload: dict[str, Any] = Field(default_factory=dict)
    expected_version: Optional[int] = Field(None, ge=0)


class WindowLayoutUpsertRequest(BaseModel):
    payload: dict[str, Any] = Field(default_factory=dict)


class AskUiSessionUpsertRequest(BaseModel):
    title: str = Field("", max_length=200)
    scope: dict[str, Any] = Field(default_factory=dict)
    messages: list[dict[str, Any]] = Field(default_factory=list, max_length=500)


class WatchedVaultCreateRequest(BaseModel):
    folder_path: str = Field(..., min_length=1, max_length=1000)
    enabled: bool = True


class WorkspaceMigrateLocalRequest(BaseModel):
    spaces: list[dict[str, Any]] = Field(default_factory=list)
    standalone_notes: list[dict[str, Any]] = Field(default_factory=list)
    annotation_extensions: dict[str, Any] = Field(default_factory=dict)
    note_links: list[dict[str, Any]] = Field(default_factory=list)
    board_overlays: dict[str, Any] = Field(default_factory=dict)
    window_layouts: dict[str, Any] = Field(default_factory=dict)
    ask_ui_sessions: list[dict[str, Any]] = Field(default_factory=list)


class ApiResponse(BaseModel):
    ok: bool
    data: Any = None
    error: Optional[str] = None
