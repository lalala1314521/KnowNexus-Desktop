export type PageKey = "home" | "materials" | "knowledge" | "galaxy" | "ask" | "review";

export type WeatherLocation = {
  id: string;
  name: string;
  admin1: string;
  country: string;
  country_code: string;
  latitude: number;
  longitude: number;
  timezone: string;
};

export type CurrentWeather = {
  condition: "clear" | "cloudy" | "rain" | "snow" | "fog" | "neutral";
  description: string;
  weather_code: number | null;
  temperature_c: number | null;
  relative_humidity_percent: number | null;
  wind_speed_kmh: number | null;
  is_day: boolean | null;
  timezone: string;
  updated_at: string;
  fetched_at: string;
  stale: boolean;
  cache_state: "fresh" | "stale";
  notice?: string;
  attribution: string;
};

export type GraphNode = {
  id: string;
  graph_id?: string;
  label: string;
  note?: string;
  node_type?: string;
  order_index?: number;
  parent_id?: string | null;
  related_nodes?: string[];
  concept_id?: string | null;
  concept_label?: string | null;
  evidence?: string;
  relation_type?: string;
  relation_status?: string;
};

export type Graph = {
  excluded_from_galaxy?: boolean;
  id: string;
  title: string;
  description?: string;
  graph_type?: string;
  source_name?: string;
  source_id?: string | null;
  source_version_id?: string | null;
  source_type?: string;
  tags?: string[];
  archived_at?: string | null;
  mermaid_code?: string;
  markdown_outline?: string;
  created_at?: string;
  updated_at?: string;
};

export type GraphDetail = {
  graph: Graph;
  nodes: GraphNode[];
  relations?: GraphRelation[];
  content_contract?: GraphContentContract | null;
  concept_links?: ConceptLink[];
  links?: Array<{ id: string; from_node_id: string; to_node_id: string; relation_type?: string; note?: string }>;
  structure?: { version: string; edges?: Array<{ id: string; from: string; to: string; relation_type?: string; directed?: boolean; status?: string; evidence?: string; cross_graph?: boolean }>; view?: { selected_node_id?: string | null; layout?: string } };
};

export type GraphRelation = {
  id: string;
  graph_id: string;
  from_node_id: string;
  to_node_id: string;
  relation_type: string;
  directed: boolean;
  review_status: "pending" | "confirmed" | "rejected";
  evidence: Array<{ quote: string; start?: number | null; end?: number | null; valid?: boolean }>;
  review_note?: string;
  audit_suggestion?: {
    run_id: string;
    decision: "accept" | "reject";
    reason: string;
    model: string;
    prompt_sha256: string;
    source_sha256: string;
    created_at: string;
  } | null;
};

export type RelationAuditResult = {
  graph_id: string;
  audit_status: "advisory";
  reviewed_count: number;
  reviews: Array<{
    candidate_id: string;
    from_node_id: string;
    from_label: string;
    to_node_id: string;
    to_label: string;
    relation_type: string;
    directed: boolean;
    review_status: "pending" | "confirmed" | "rejected";
    decision: "accept" | "reject";
    reason: string;
    audit_suggestion?: GraphRelation["audit_suggestion"];
  }>;
};

export type GraphContentContract = {
  graph_id: string;
  schema_version: string;
  main_question: string;
  key_points: Array<{ id: string; kind: string; text: string; importance_reason: string; evidence: Array<{ quote: string; start?: number | null; end?: number | null; valid?: boolean }> }>;
  sources: Array<{ source_id?: string; source_version_id?: string }>;
  quality_issues: Array<{ code: string; path: string; message: string; severity: string }>;
  review_status: "pending" | "confirmed" | "rejected";
};

export type MemorySnapshot = {
  id: string;
  graph_id?: string | null;
  summary: string;
  key_points?: string[];
  created_at?: string;
};

export type ContentChunk = {
  id: string;
  graph_id: string;
  chunk_index: number;
  text: string;
  char_start?: number | null;
  char_end?: number | null;
  locator_status?: string;
};

export type SourceSummary = {
  id: string;
  title: string;
  type: string;
  source_name?: string;
  version: number;
  version_count: number;
  retention?: string;
  original_file_present?: boolean | null;
  size?: number;
  chunks?: number;
  graph_count?: number;
  archived_at?: string | null;
  summary?: string;
  captured_at?: string;
  latest_version_id?: string;
  latest_hash?: string;
  parse_status?: string;
  index_state?: SourceIndexStateSummary;
};

export type SourceIndexStateSummary = {
  active: boolean;
  building: boolean;
  status: "pending" | "building" | "ready" | "failed" | "needs_rebuild" | string;
  chunk_count: number;
  needs_rebuild: boolean;
  error?: string | null;
};

export type SourceIndexStatus = {
  source_version_id: string;
  parse_status?: string | null;
  status: "pending" | "building" | "ready" | "failed" | "needs_rebuild" | string;
  active_generation_id?: string | null;
  building_generation_id?: string | null;
  active_content_sha256?: string | null;
  current_content_sha256?: string | null;
  active_matches_current: boolean;
  error?: string | null;
  needs_rebuild: boolean;
  lexical_backend?: string;
  semantic_status?: string | null;
  semantic_available?: boolean;
  semantic_error?: string | null;
};

export type PdfLayoutBox = [number, number, number, number];
export type PdfLayoutLine = {
  start: number;
  end: number;
  text: string;
  rect: PdfLayoutBox;
  glyphs?: (PdfLayoutBox | null)[];
};

export type SourceStructure = {
  layout?: {
    version_id: string;
    original: {
      status: string;
      pages?: { page: number; lines: PdfLayoutLine[] }[];
    };
  };
  id: string;
  chapters: {
    title: string;
    level: number;
    heading_index?: number | null;
    char_start: number;
    char_end: number;
    subtree_end: number;
  }[];
};

export type SourceVersion = {
  structure?: SourceStructure;
  parent_version_id?: string | null;
  original_version_id?: string | null;
  original_content_hash?: string | null;
  body_sha256?: string | null;
  version_kind?: "original" | "edit" | "reparse";
  id: string;
  source_id: string;
  version_number: number;
  content_hash: string;
  original_filename?: string;
  mime_type?: string;
  original_size?: number;
  object_key?: string;
  original_file_present?: boolean | null;
  parsed_content?: string;
  parse_status?: string;
  parse_error?: string;
  captured_at?: string;
};

export type SourceVersionChunk = {
  source_version_id: string;
  legacy_chunk_id: string;
  graph_id: string;
  chunk_index: number;
  text: string;
  char_start: number | null;
  char_end: number | null;
  locator_status: string;
};

export type SourceVersionChunkPage = {
  items: SourceVersionChunk[];
  next_cursor: string | null;
};

export type SourceDetail = {
  current_version_id?: string | null;
  revision?: number;
  id: string;
  title: string;
  canonical_key?: string;
  source_type: string;
  source_name?: string;
  tags?: string[];
  versions: SourceVersion[];
  created_at?: string;
  updated_at?: string;
};

export type Concept = {
  id: string;
  canonical_label: string;
  description?: string;
  summary?: string;
  domain_id?: string | null;
  source_graph_id?: string | null;
  source_graph_title?: string | null;
  mention_count?: number;
  mastery?: { mastery?: string; retrievability?: number | null; review_count?: number };
};

export type ConceptMention = {
  node_id: string;
  label: string;
  note?: string | null;
  graph_id: string;
  graph_title: string;
  source_name?: string | null;
  source_id?: string | null;
  source_version_id?: string | null;
};

export type ConceptDetail = {
  concept: Concept;
  mentions: ConceptMention[];
  links: ConceptLink[];
  links_truncated?: boolean;
};

export type ConceptAlignmentReviewState = "pending" | "needs_refresh" | "confirmed" | "rejected" | "superseded";
export type ConceptAlignmentReviewAction = "confirm" | "reject" | "create";

export type ConceptAlignmentReviewCreatePreview = {
  canonical_label: string;
  summary: string;
  domain_id: null;
  name_candidates: Array<{
    concept_id: string;
    canonical_label: string;
    summary: string | null;
    domain_id: string | null;
    domain_name: string | null;
  }>;
};

export type ConceptAlignmentReviewListItem = {
  review_id: string;
  graph_id: string;
  graph_title: string;
  node_id: string;
  label: string;
  note: string | null;
  reason: string;
  policy_version: string;
  state: ConceptAlignmentReviewState;
  created_at: string;
  candidate_count: number | null;
};

export type ConceptAlignmentReviewPage = {
  items: ConceptAlignmentReviewListItem[];
  limit: number;
  next_after_id: string | null;
};

export type ConceptAlignmentReviewDetail = {
  review_id: string;
  state: ConceptAlignmentReviewState;
  graph_id: string;
  graph_title: string;
  node_id: string;
  semantic_sha256: string;
  source: { concept_id: string | null; label: string; note: string | null; semantic_sha256: string; matches_review: boolean };
  candidate_ids: string[];
  reason: string;
  policy_version: string;
  candidates: Array<{
    concept_id: string;
    canonical_label: string;
    summary: string | null;
    domain_id: string | null;
    domain_name: string | null;
    available: boolean;
  }>;
  can_confirm: boolean;
  can_reject: boolean;
  can_create: boolean;
  preview_token: string | null;
  blocked_reason: string | null;
  create_preview: ConceptAlignmentReviewCreatePreview | null;
  create_preview_token: string | null;
  create_blocked_reason: string | null;
  decision: {
    action: ConceptAlignmentReviewAction;
    candidate_concept_id: string | null;
    created_concept_id: string | null;
    decided_at: string;
  } | null;
};

export type ResolveConceptAlignmentReviewInput = {
  action: ConceptAlignmentReviewAction;
  candidate_concept_id?: string | null;
  preview_token: string;
};

export type ResolveConceptAlignmentReviewResult = {
  review_id: string;
  state: "confirmed" | "rejected";
  action: ConceptAlignmentReviewAction;
  candidate_concept_id: string | null;
  created_concept_id?: string | null;
  decided_at: string;
  idempotent: boolean;
};

export type ConceptLink = {
  id: string;
  from_concept: string;
  to_concept: string;
  relation_type?: string;
  directed?: boolean | 0 | 1;
  confidence?: number | null;
  status?: string;
  evidence?: string;
  source?: string;
};

export type ConceptLinkSourceEvidence = {
  graph_id: string;
  graph_title: string;
  relation_id: string;
  relation_type: string;
  directed: boolean;
  review_status: "pending" | "confirmed" | "rejected";
  source_id: string;
  source_name: string;
  source_version_id: string;
  version_number: number;
  quote: string;
  start: number;
  end: number;
  chunk_id: string;
  chunk_index: number;
  locator_status: "exact";
};

export type ConceptLinkSourceEvidenceResult = {
  link_id: string;
  status: "found" | "not_found";
  items: ConceptLinkSourceEvidence[];
};

export type SourceAnnotationColor = "amber" | "emerald" | "sky" | "rose";

export type PdfAnnotationRect = {
  x: number;
  y: number;
  w: number;
  h: number;
};

export type SourceAnnotation = {
  id: string;
  source_id: string;
  source_version_id: string;
  quote: string;
  note: string;
  color: SourceAnnotationColor;
  char_start?: number | null;
  char_end?: number | null;
  page?: number | null;
  rects?: PdfAnnotationRect[] | null;
  created_at: string;
  updated_at: string;
};

export type ConceptPath = {
  path: Array<{ id: string; canonical_label: string; description?: string }>;
  relations: ConceptLink[];
  explanation: string;
  truncated?: boolean;
};

export type Domain = { id: string; name: string; color?: string; concept_count?: number };
export type GalaxyLayer = { id: string; label: string; scope: string; status: string; count?: number | null; note?: string };

export type GalaxyData = {
  merged_into?: Record<string, string>;
  concepts: Concept[];
  links: ConceptLink[];
  domains: Domain[];
  layers?: GalaxyLayer[];
  totals?: { outdated_graph_count?: number };
  snapshot?: { data_revision: number; token?: string };
};

export type GalaxyReviewStatus = "pending" | "confirmed" | "rejected";
export type GalaxyReviewLink = Omit<ConceptLink, "status"> & {
  from_label: string;
  to_label: string;
  graph_id: string | null;
  status: string | null;
};
export type GalaxyMergePair = { winner_id: string; loser_id: string; snapshot_token: string };
export type GalaxyMergePreview = {
  winner: Pick<GalaxySnapshotConcept, "id" | "canonical_label" | "summary" | "aliases">;
  loser: GalaxyMergePreview["winner"];
  ready: boolean;
  preview_token: string;
  effects: {
    graph_node_count: number;
    graph_relation_count: number;
    mapped_links: { id: string }[];
    self_links_to_collapse: { id: string }[];
    self_link_support_count: number;
    link_collisions: { link_ids: string[] }[];
    quiz_question_count: number;
    alignment_review_count: number;
  };
};
export type GalaxyMergeRecord = {
  merge_id: string; state: "applied" | "undone"; merged_at: string;
  winner_id: string; loser_id: string; winner_label: string; loser_label: string;
};

export type GalaxySnapshotIdentity = {
  token: string;
  db_uuid: string;
  data_revision: number;
  semantic_revision: number;
  domain_input_revision: number;
  as_of: string;
  expires_at: string;
};

export type GalaxySnapshotConcept = {
  id: string;
  canonical_label: string;
  summary: string | null;
  domain_id: string | null;
  mention_count: number | null;
  domain_name: string | null;
  domain_color: string | null;
  owner_kind: "legacy" | "custom" | "generated" | null;
  domain_state: "unassigned" | "dangling" | "generated" | "protected";
  is_explorable: boolean;
  clustering_eligible: boolean;
  aliases: string[];
  mastery: Record<string, unknown>;
};

export type GalaxySnapshotLink = {
  id: string;
  from_concept: string;
  to_concept: string;
  relation_type: string | null;
  confidence: number | null;
  evidence: string | null;
  source: string | null;
  status: string | null;
  created_at: string | null;
  from_label: string;
  to_label: string;
  from_domain_id: string | null;
  to_domain_id: string | null;
  from_domain_owner_kind: "legacy" | "custom" | "generated" | null;
  to_domain_owner_kind: "legacy" | "custom" | "generated" | null;
  explorable: boolean;
  clustering_eligible: boolean;
};

export type GalaxySnapshotDomain = {
  id: string;
  name: string;
  color: string | null;
  owner_kind: "legacy" | "custom" | "generated";
  assigned_concept_count: number;
};

export type GalaxySnapshotTotals = {
  stored_concepts: number;
  explorable_concepts: number;
  clustering_eligible_concepts: number;
  unassigned_concepts: number;
  dangling_domain_concepts: number;
  protected_concepts: number;
  stored_links: number;
  rejected_links: number;
  pending_links: number;
  confirmed_links: number;
  unknown_status_links: number;
  explorable_links: number;
  links_below_min_confidence: number;
  stored_domains: number;
  link_coverage: {
    min_confidence: number;
    stored_all: number;
    visible_after_cutoff: number;
    rejected_stored: number;
    below_cutoff_with_valid_endpoints: number;
    missing_endpoint_stored: number;
    unknown_status_stored: number;
    stored_status_counts: Array<{ status: string | null; count: number }>;
    visible_status_counts: Array<{ status: string | null; count: number }>;
    stored_relation_type_counts: Array<{ relation_type: string | null; count: number }>;
    visible_relation_type_counts: Array<{ relation_type: string | null; count: number }>;
  };
  [key: string]: unknown;
};

export type GalaxySnapshotOverview = {
  snapshot: GalaxySnapshotIdentity;
  overview: { domains: GalaxySnapshotDomain[] };
  totals: GalaxySnapshotTotals;
  coverage: { domains_returned: number; stored_domains: number; complete: true };
  next_cursor: null;
};

export type GalaxySnapshotPage<T> = {
  snapshot: GalaxySnapshotIdentity;
  items: T[];
  totals: GalaxySnapshotTotals & Record<string, unknown>;
  coverage: Record<string, unknown>;
  next_cursor: string | null;
};

export type GalaxySnapshotPathRelation = GalaxySnapshotLink & {
  stored_from: string;
  stored_to: string;
  traversed_from: string;
  traversed_to: string;
  traversal_direction: string;
  symmetric: boolean;
};

export type GalaxySnapshotPath = {
  snapshot: GalaxySnapshotIdentity;
  path: GalaxySnapshotConcept[];
  relations: GalaxySnapshotPathRelation[];
  explanation: string;
  budget: {
    visited_nodes: number;
    examined_edges: number;
    max_nodes: number;
    max_edges: number;
    max_depth: number;
    incomplete: boolean;
  };
  coverage: Record<string, unknown>;
};

export type GalaxySnapshotFocus = {
  snapshot: GalaxySnapshotIdentity;
  concept: GalaxySnapshotConcept | null;
  concepts: GalaxySnapshotConcept[];
  links: GalaxySnapshotLink[];
  totals: GalaxySnapshotTotals & Record<string, unknown>;
  coverage: Record<string, unknown>;
  budget: Record<string, unknown> & { incomplete: boolean };
  next_cursor: null;
};

export type GalaxySnapshotMention = {
  node_id: string;
  label: string;
  graph_id: string;
  graph_title: string;
  note: string | null;
  node_type: string | null;
  relation_type: string | null;
  relation_status: string | null;
  order_index: number;
  source_name: string | null;
  source_id: string | null;
  source_version_id: string | null;
  version_number: number | null;
  locator: Record<string, unknown>;
};

export type GalaxySnapshotConceptDetail = {
  snapshot: GalaxySnapshotIdentity;
  concept: GalaxySnapshotConcept;
  mentions: GalaxySnapshotMention[];
  links: GalaxySnapshotLink[];
  coverage: Record<string, unknown>;
};

export type GalaxySnapshotSourceEvidenceItem = {
  graph_id: string;
  graph_title: string;
  relation_id: string;
  relation_type: string;
  directed: boolean;
  review_status: "pending" | "confirmed" | "rejected";
  source_id: string;
  source_name: string;
  source_version_id: string;
  version_number: number;
  quote: string;
  start: number;
  end: number;
  chunk_id: string;
  chunk_index: number;
  locator_status: "exact";
};

export type GalaxySnapshotSourceEvidence = {
  snapshot: GalaxySnapshotIdentity;
  link_id: string;
  items: GalaxySnapshotSourceEvidenceItem[];
  status: "exact" | "no_exact_evidence";
  coverage: Record<string, unknown>;
};

export type GalaxyDomainRefreshRun = {
  run_id: string;
  status: string;
  db_uuid: string;
  domain_input_revision: number;
  // Durable job timestamps are Unix seconds; GalaxySnapshotIdentity keeps ISO strings.
  created_at: number;
  started_at: number | null;
  finished_at: number | null;
  cancel_requested: boolean;
  error_code: string | null;
  error: string | null;
  result: Record<string, unknown> | null;
};

export type JobPhaseSnapshot = {
  graph_id?: string | null;
  phase_key: string;
  version?: number;
  input_sha256?: string;
  status: string;
  attempt?: number;
  started_at?: string | null;
  completed_at?: string | null;
  duration_seconds?: number | null;
  updated_at?: string | null;
};

export type GenerationJobMetricsSnapshot = {
  schema_version?: number;
  observed_model_calls?: {
    attempted?: number | null;
    succeeded?: number | null;
    failed?: number | null;
    in_flight?: number | null;
    unknown_completion_count?: number | null;
    elapsed_ms?: number | null;
  };
  provider_tokens?: {
    input_tokens?: number | null;
    input_known_call_count?: number | null;
    output_tokens?: number | null;
    output_known_call_count?: number | null;
    total_tokens?: number | null;
    total_known_call_count?: number | null;
    unknown_call_count?: number | null;
  };
  estimated_trace_tokens?: number | null;
  phases?: Record<string, {
    status?: string;
    elapsed_ms?: number | null;
    attempt_count?: number | null;
    completed_attempts?: number | null;
    failed_attempts?: number | null;
    interrupted_attempts?: number | null;
  }>;
};

export type AskReasoningEffort = "off" | "low" | "medium" | "high";

export type AskTraceStep = {
  type?: string;
  tool?: string;
  tool_name?: string;
  text?: string;
  detail?: string;
  items?: string[];
  hits?: number;
  duration_ms?: number;
  tokens?: number;
  model_calls?: number;
  usage_complete?: boolean;
  ms?: number;
  tool_args?: Record<string, unknown>;
  steps?: Array<{
    title: string;
    status: "pending" | "in_progress" | "completed" | "skipped";
  }>;
  plan_version?: number;
  areas?: string[];
  ok?: boolean;
  status?: "read" | "committed" | "undone" | "unchanged" | "failed";
  summary?: string;
};

export type AskContextUsage = {
  model: string;
  provider: string;
  reasoning_effort?: AskReasoningEffort | string;
  context_window: number;
  /** Latest model turn. total_tokens includes all calls made by this task. */
  context_tokens?: number;
  model_calls?: number;
  prompt_tokens: number;
  completion_tokens: number;
  reasoning_tokens?: number;
  total_tokens: number;
  usage_ratio: number;
  estimated?: boolean;
  breakdown?: {
    system_tokens?: number;
    history_tokens?: number;
    evidence_tokens?: number;
    question_tokens?: number;
    history_turns?: number;
    retrieved_sources?: number;
    context_chars?: number;
  };
};

export type JobSnapshot = {
  id: string;
  status: string;
  timeout_seconds?: number;
  stage?: string;
  progress?: number;
  error?: string;
  error_code?: string | null;
  warning?: string;
  retryable?: boolean;
  cancellation_blocked?: boolean;
  attempt?: number;
  request_id?: string | null;
  core_saved?: boolean;
  save_completed?: boolean;
  persisted_graph_id?: string | null;
  resumable?: boolean;
  phase_status_unavailable?: boolean;
  attempt_mode?: string;
  total_tokens?: number | null;
  elapsed_ms?: number | null;
  phases?: JobPhaseSnapshot[];
  metrics?: GenerationJobMetricsSnapshot | null;
  trace?: AskTraceStep[];
  partial_answer?: string;
  partial_reasoning?: string;
  context_usage?: AskContextUsage | null;
  result?: {
    id?: string;
    complete?: boolean;
    retryable?: boolean;
    core_saved?: boolean;
    resumable?: boolean;
    warnings?: string[];
    [key: string]: unknown;
  } | null;
};

export type WeeklyReport = {
  week_end: string;
  new_concepts: number;
  new_links: number;
  total_concepts: number;
  mastery_top5: Array<{ concept_id: string; label: string; retrievability?: number | null; mastery?: string }>;
  active_domains: Array<{
    id: string;
    name: string;
    concept_count?: number;
    mastered_count?: number | null;
    mastery_known_count?: number;
    mastery_ratio?: number | null;
    mastery_rule?: string;
  }>;
  next_week_review_pressure: number;
  review_events?: number | null;
  learning_minutes?: number | null;
  activity?: Array<{ date: string; new_concepts: number; new_links: number; review?: number | null; minutes?: number | null }>;
};

export type Achievement = {
  id: string;
  name: string;
  unlocked: boolean;
  progress: number;
};

export type AskScopePreview = {
  mode: "all_latest";
  source_count: number;
  version_count: number;
  parse_ready_count: number;
  index_ready_count: number;
};

export type AskScope = AskScopePreview & {
  id: string;
  fingerprint: string;
  created_at: string;
  reused?: boolean;
};

export type AskRetrievalDiagnostics = {
  retrieval_mode?: string;
  lexical_backend?: string;
  semantic_available?: boolean;
  query_space_id?: string | null;
  degraded_reasons?: string[];
  candidate_counts?: Record<string, number>;
  scope_versions?: number | null;
  indexed_versions?: number;
  semantic_versions?: number;
  legacy_diagnostics?: {
    retrieval_mode?: string | null;
    lexical_backend?: string | null;
    semantic_available?: boolean | null;
    query_space_id?: string | null;
    scope_versions?: number | null;
    indexed_versions?: number | null;
    semantic_versions?: number | null;
    degraded_reasons?: string[] | null;
  };
  legacy_coverage?: {
    scope_versions?: number | null;
    indexed_versions?: number | null;
    semantic_versions?: number | null;
  };
  legacy_candidate_counts?: Record<string, number>;
};

export type AskFocus = {
  source_version_id: string;
  char_start?: number;
  quote: string;
};

export type AgentReceipt = {
  id: string;
  summary: string;
  undone: boolean;
};

export type AgentTarget = {
  kind: "note" | "annotation" | "space" | "concept" | "board";
  id: string;
};

export type AskResumeCandidate = {
  agent_target?: AgentTarget;
  request_id: string;
  agent_task_id: string;
  thread_id: string;
  question: string;
  amendments: string[];
  source_version_ids: string[] | null;
  source_scope_id: string | null;
  web_search_enabled: boolean;
  reasoning_effort: AskReasoningEffort | string | null;
  steps: Array<{
    title: string;
    status: "pending" | "in_progress" | "completed" | "skipped";
  }>;
  receipts: AgentReceipt[];
};

export type AskResult = {
  finish_reason?: string | null;
  partial?: boolean;
  question: string;
  answer: string;
  reasoning?: string;
  reasoning_effort?: AskReasoningEffort;
  context_usage?: AskContextUsage | null;
  trace?: AskTraceStep[];
  sources: Array<{ type?: string; id?: string; graph_id?: string; source_id?: string; source_version_id?: string; version_number?: number; title?: string; label?: string; snippet?: string; source_name?: string; summary?: string; url?: string; node_id?: string; concept_id?: string | null; generation_id?: string; locator?: { kind?: string; graph_id?: string; node_id?: string; memory_id?: string; url?: string; chunk_id?: string; generation_id?: string; locator_status?: string; chunk_index?: number; char_start?: number | null; char_end?: number | null } }>;
  has_sources: boolean;
  web_fallback_used?: boolean;
  thread_id?: string;
  turn_count?: number;
  retrieval_queries?: string[];
  source_version_ids?: string[] | null;
  source_scope_id?: string | null;
  retrieval_diagnostics?: AskRetrievalDiagnostics;
  agent_receipts?: AgentReceipt[];
};

export type ModelProvider = "moonshot" | "deepseek" | "openai_compatible" | "anthropic_compatible";

export type ModelProbeResult = {
  ok: boolean;
  models?: string[];
  endpoint?: string;
  latency_ms?: number;
  reply_preview?: string;
  provider?: ModelProvider;
  model?: string;
  error?: string;
  suggested_provider?: ModelProvider | null;
};

export type ModelProfileInput = {
  label: string;
  provider: ModelProvider;
  model: string;
  endpoint_url?: string | null;
  api_key?: string;
};

export type NewModelProfileInput = ModelProfileInput & { api_key: string };

export type ModelProfile = {
  id: string;
  label: string;
  provider: ModelProvider;
  model: string;
  endpoint_url?: string | null;
  configured: boolean;
  source: "environment" | "encrypted";
};

export type ModelProfileState = { profiles: ModelProfile[]; active_id: string };

export type SearchSnippetMatchSource = "body" | "context" | "mixed";

export type SearchSnippet = {
  text: string;
  ranges: Array<[number, number]>;
  source_id?: string;
  version_id?: string;
  chunk_id?: string;
  start?: number;
  end?: number;
  page?: number;
  context_label?: string | null;
  matched_in?: SearchSnippetMatchSource | null;
};

export type SearchItem = {
  id: string;
  title: string;
  subtitle?: string;
  score: number;
  updated_at?: string | null;
  snippets: SearchSnippet[];
};

export type SearchGroup = {
  type: "source" | "note" | "annotation" | "graph" | "space";
  items: SearchItem[];
};

export type SearchScanMode = "fts" | "short_query" | "fallback";

export type SearchResponse = {
  query: string;
  took_ms: number;
  total: number;
  counts: Record<string, number>;
  degraded: boolean;
  scan_mode?: SearchScanMode;
  indexing_count: number;
  groups: SearchGroup[];
};

export type BackupRecord = {
  id: string;
  path: string;
  created_at: string;
  size_bytes: number;
  verified_at: string | null;
  label?: string | null;
  object_count?: number;
};

export type BackupCreateResult = {
  id: string;
  path: string;
  created_at: string;
  database_bytes: number;
  object_count: number;
  manifest_sha256: string;
  label?: string | null;
};

export type BackupVerifyResult = {
  id: string;
  path: string;
  ok: boolean;
  errors: string[];
  checked_files: number;
  object_count: number;
  database_bytes: number;
  created_at: string;
  manifest_sha256: string;
  verified_at?: string | null;
};

export type SystemRuntimeInfo = {
  runtime: "sidecar" | "web";
  protocol: string;
  data_dir: string | null;
  database_path: string;
  app_version?: string;
  python_version?: string;
  platform?: string;
  sidecar_pid?: number;
  started_at?: number;
  database_bytes?: number;
  object_count?: number;
  log_dir?: string | null;
  backup_dir?: string | null;
};

export type SystemDiagnostics = {
  app_version: string;
  runtime: "sidecar" | "web";
  python_version: string;
  python_executable: string;
  platform: string;
  sidecar_pid: number;
  started_at: number;
  data_dir: string | null;
  backup_dir: string;
  log_dir: string | null;
  database_bytes: number;
  object_count: number;
  recent_logs: string[];
};

export type WorkspaceSpaceItem = {
  item_type: "source" | "graph" | "note" | "annotation";
  item_id: string;
  added_at?: string;
};

export type WorkspaceSpaceRecord = {
  id: string;
  name: string;
  icon: string;
  color: string;
  description: string;
  sort_order: number;
  items: WorkspaceSpaceItem[];
  created_at: string;
  updated_at: string;
};

export type WorkspaceStandaloneNoteRecord = {
  id: string;
  title: string;
  content: string;
  color: SourceAnnotationColor;
  tags: string[];
  pinned: boolean;
  source_id?: string | null;
  created_at: string;
  updated_at: string;
};

export type WorkspaceAnnotationExtensionRecord = {
  annotation_id: string;
  style: "highlight" | "solid-underline" | "wavy-underline" | "dashed-underline";
  tags: string[];
  pinned: boolean;
  updated_at: string;
};

export type WorkspaceNoteLinkRecord = {
  id: string;
  from_type: "annotation" | "note" | "concept" | "source" | "graph";
  from_id: string;
  to_type: "annotation" | "note" | "concept" | "source" | "graph";
  to_id: string;
  relation_label: string;
  created_at: string;
};

export type WorkspaceBoardOverlayRecord = {
  graph_id: string;
  payload: Record<string, unknown>;
  version: number;
  updated_at: string | null;
};

export type WorkspaceWindowLayoutRecord = {
  layout_key: string;
  payload: Record<string, unknown>;
  updated_at: string | null;
};

export type WorkspaceAskSessionRecord = {
  thread_id: string;
  title: string;
  scope: Record<string, unknown>;
  messages: Array<Record<string, unknown>>;
  updated_at: string;
};

export type WorkspaceWatchedVaultRecord = {
  id: string;
  folder_path: string;
  enabled: boolean;
  last_scanned_at: string | null;
  created_at: string;
};

export type TrashItemType = "note" | "annotation" | "space" | "source" | "graph";

export type TrashItem = {
  type: TrashItemType;
  id: string;
  title: string;
  preview: string;
  subtitle: string;
  deleted_at: string | null;
  source_id?: string;
  source_version_id?: string;
};

export type TrashList = {
  items: TrashItem[];
  total: number;
  retention_days?: number;
};

export type LibraryOverview = {
  sources: number;
  archived_sources: number;
  notes: number;
  annotations: number;
  graphs: number;
};

export type TrashSettings = {
  retention_days: number;
  allowed_days: number[];
};

export type WorkspaceSnapshot = {
  spaces: WorkspaceSpaceRecord[];
  standalone_notes: WorkspaceStandaloneNoteRecord[];
  annotation_extensions: Record<string, WorkspaceAnnotationExtensionRecord>;
  note_links: WorkspaceNoteLinkRecord[];
  board_overlays: Record<string, WorkspaceBoardOverlayRecord>;
  window_layouts: Record<string, WorkspaceWindowLayoutRecord>;
  ask_ui_sessions: WorkspaceAskSessionRecord[];
  watched_vaults: WorkspaceWatchedVaultRecord[];
};

export type WorkspaceMigrateLocalPayload = {
  spaces?: Array<{
    id: string;
    name: string;
    icon?: string;
    color?: string;
    description?: string;
    sort_order?: number;
    items?: Array<{ item_type: WorkspaceSpaceItem["item_type"]; item_id: string }>;
  }>;
  standalone_notes?: Array<{
    id: string;
    title: string;
    content: string;
    color?: SourceAnnotationColor;
    tags?: string[];
    pinned?: boolean;
    source_id?: string | null;
    created_at?: string;
    updated_at?: string;
  }>;
  annotation_extensions?: Record<
    string,
    {
      style?: WorkspaceAnnotationExtensionRecord["style"];
      tags?: string[];
      pinned?: boolean;
    }
  >;
  note_links?: Array<{
    id?: string;
    from_type: WorkspaceNoteLinkRecord["from_type"];
    from_id: string;
    to_type: WorkspaceNoteLinkRecord["to_type"];
    to_id: string;
    relation_label?: string;
  }>;
  board_overlays?: Record<string, Record<string, unknown>>;
  window_layouts?: Record<string, Record<string, unknown>>;
  ask_ui_sessions?: Array<{
    thread_id: string;
    title?: string;
    scope?: Record<string, unknown>;
    messages?: Array<Record<string, unknown>>;
  }>;
};

export type AppUpdateCheckResult = {
  current_version: string;
  latest_version: string | null;
  has_update: boolean;
  release_url: string;
  download_url: string | null;
  release_notes: string;
  published_at: string | null;
  error: string | null;
};

export type RelatedSourceItem = {
  id: string;
  title: string;
  subtitle: string;
  latest_version_id: string;
  shared_terms: string[];
  score: number;
  snippet: string;
  updated_at?: string | null;
};
