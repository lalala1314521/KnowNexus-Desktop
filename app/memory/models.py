"""数据模型定义与建表 SQL。"""

CONCEPT_REVIEW_DECISIONS_DDL = """
    CREATE TABLE IF NOT EXISTS concept_alignment_review_decisions (
        review_id TEXT PRIMARY KEY REFERENCES concept_alignment_reviews(id) ON DELETE CASCADE,
        decision_action TEXT NOT NULL CHECK(decision_action IN ('confirm', 'reject', 'create')),
        candidate_concept_id TEXT,
        created_concept_id TEXT,
        preview_token TEXT NOT NULL CHECK(length(preview_token) = 64 AND preview_token NOT GLOB '*[^0-9a-f]*'),
        decided_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        CHECK (
            (decision_action = 'confirm' AND candidate_concept_id IS NOT NULL AND created_concept_id IS NULL)
            OR (decision_action = 'reject' AND candidate_concept_id IS NULL AND created_concept_id IS NULL)
            OR (decision_action = 'create' AND candidate_concept_id IS NULL AND created_concept_id IS NOT NULL)
        )
    )
"""

WORKSPACE_SEARCH_FTS_DDL = """
    CREATE VIRTUAL TABLE IF NOT EXISTS workspace_search_fts USING fts5(
        entity_type UNINDEXED,
        entity_id UNINDEXED,
        title_tokens,
        body_tokens,
        tokenize='unicode61'
    )
"""

DDL_STATEMENTS = [
    """
    CREATE TABLE IF NOT EXISTS model_profiles (
        id TEXT PRIMARY KEY,
        label TEXT NOT NULL,
        provider TEXT NOT NULL,
        model TEXT NOT NULL,
        endpoint_url TEXT,
        encrypted_key TEXT NOT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )
    """,
    """
    CREATE TABLE IF NOT EXISTS model_selection (
        id INTEGER PRIMARY KEY CHECK(id = 1),
        profile_id TEXT NOT NULL
    )
    """,
    """
    CREATE TABLE IF NOT EXISTS knowledge_graphs (
        id               TEXT PRIMARY KEY,
        title            TEXT NOT NULL,
        description      TEXT,
        graph_type       TEXT DEFAULT 'auto',
        mermaid_code     TEXT,
        markdown_outline TEXT,
        raw_content      TEXT,
        source_type      TEXT,
        source_name      TEXT,
        source_id        TEXT,
        source_version_id TEXT,
        tags             TEXT,
        archived_at      TIMESTAMP,
        deleted_at       TIMESTAMP,
        source_detached_at TIMESTAMP,
        created_at       TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at       TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )
    """,
    """
    CREATE TABLE IF NOT EXISTS graph_nodes (
        id            TEXT PRIMARY KEY,
        graph_id      TEXT NOT NULL REFERENCES knowledge_graphs(id) ON DELETE CASCADE,
        parent_id     TEXT REFERENCES graph_nodes(id) ON DELETE SET NULL,
        label         TEXT NOT NULL,
        note          TEXT,
        node_type     TEXT DEFAULT 'concept',
        relation_type TEXT DEFAULT 'related',
        relation_status TEXT DEFAULT 'pending',
        evidence      TEXT,
        related_nodes TEXT,
        order_index   INTEGER DEFAULT 0,
        created_by    TEXT DEFAULT 'agent',
        created_at    TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )
    """,
    """
    CREATE TABLE IF NOT EXISTS graph_relations (
        id              TEXT PRIMARY KEY,
        graph_id        TEXT NOT NULL REFERENCES knowledge_graphs(id) ON DELETE CASCADE,
        from_node_id    TEXT NOT NULL REFERENCES graph_nodes(id) ON DELETE CASCADE,
        to_node_id      TEXT NOT NULL REFERENCES graph_nodes(id) ON DELETE CASCADE,
        relation_type   TEXT NOT NULL,
        directed        INTEGER NOT NULL DEFAULT 1,
        review_status   TEXT NOT NULL DEFAULT 'pending',
        evidence        TEXT NOT NULL DEFAULT '[]',
        review_note     TEXT NOT NULL DEFAULT '',
        created_at      TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at      TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        UNIQUE(graph_id, from_node_id, to_node_id, relation_type, directed)
    )
    """,
    "CREATE INDEX IF NOT EXISTS idx_graph_relations_graph ON graph_relations(graph_id, review_status)",
    "CREATE INDEX IF NOT EXISTS idx_graph_relations_from ON graph_relations(from_node_id)",
    "CREATE INDEX IF NOT EXISTS idx_graph_relations_to ON graph_relations(to_node_id)",
    """
    CREATE TABLE IF NOT EXISTS graph_relation_audits (
        id              TEXT PRIMARY KEY,
        run_id          TEXT NOT NULL,
        graph_id        TEXT NOT NULL REFERENCES knowledge_graphs(id) ON DELETE CASCADE,
        relation_id     TEXT NOT NULL REFERENCES graph_relations(id) ON DELETE CASCADE,
        decision        TEXT NOT NULL CHECK(decision IN ('accept', 'reject')),
        reason          TEXT NOT NULL,
        model           TEXT NOT NULL DEFAULT '',
        prompt_sha256   TEXT NOT NULL,
        source_sha256   TEXT NOT NULL,
        created_at      TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )
    """,
    "CREATE INDEX IF NOT EXISTS idx_graph_relation_audits_relation ON graph_relation_audits(relation_id, created_at)",
    "CREATE INDEX IF NOT EXISTS idx_graph_relation_audits_graph_run ON graph_relation_audits(graph_id, run_id)",
    """
    CREATE TABLE IF NOT EXISTS graph_content_contracts (
        graph_id       TEXT PRIMARY KEY REFERENCES knowledge_graphs(id) ON DELETE CASCADE,
        schema_version TEXT NOT NULL,
        main_question  TEXT NOT NULL DEFAULT '',
        key_points     TEXT NOT NULL DEFAULT '[]',
        sources        TEXT NOT NULL DEFAULT '[]',
        quality_issues TEXT NOT NULL DEFAULT '[]',
        review_status  TEXT NOT NULL DEFAULT 'pending',
        updated_at     TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )
    """,
    """
    CREATE TABLE IF NOT EXISTS concepts (
        id              TEXT PRIMARY KEY,
        canonical_label TEXT NOT NULL,
        summary         TEXT,
        domain_id       TEXT,
        embedding       BLOB,
        embedding_space TEXT,
        embedding_text_sha256 TEXT,
        mention_count   INTEGER DEFAULT 0,
        created_at      TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at      TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )
    """,
    "CREATE INDEX IF NOT EXISTS idx_concepts_canonical_lookup ON concepts(canonical_label COLLATE NOCASE, id)",
    """
    CREATE TABLE IF NOT EXISTS concept_aliases (
        id         TEXT PRIMARY KEY,
        concept_id TEXT NOT NULL REFERENCES concepts(id) ON DELETE CASCADE,
        alias      TEXT NOT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        UNIQUE(concept_id, alias)
    )
    """,
    "CREATE INDEX IF NOT EXISTS idx_concept_aliases_alias ON concept_aliases(alias)",
    """
    CREATE TABLE IF NOT EXISTS concept_links (
        id            TEXT PRIMARY KEY,
        from_concept  TEXT NOT NULL REFERENCES concepts(id) ON DELETE CASCADE,
        to_concept    TEXT NOT NULL REFERENCES concepts(id) ON DELETE CASCADE,
        relation_type TEXT DEFAULT 'related',
        confidence    REAL DEFAULT 0.6,
        evidence      TEXT,
        source        TEXT DEFAULT 'llm',
        status        TEXT DEFAULT 'pending',
        created_at    TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        UNIQUE(from_concept, to_concept, relation_type)
    )
    """,
    "CREATE INDEX IF NOT EXISTS idx_concept_links_from ON concept_links(from_concept)",
    "CREATE INDEX IF NOT EXISTS idx_concept_links_to ON concept_links(to_concept)",
    """
    CREATE TABLE IF NOT EXISTS concept_merges (
        id        TEXT PRIMARY KEY,
        winner_id TEXT NOT NULL,
        loser_id  TEXT NOT NULL,
        merged_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        state TEXT NOT NULL DEFAULT 'legacy',
        preview_sha256 TEXT,
        before_snapshot_json TEXT,
        after_sha256 TEXT,
        undone_at TIMESTAMP
    )
    """,
    """
    CREATE TABLE IF NOT EXISTS concept_alignment_reviews (
        id TEXT PRIMARY KEY,
        graph_id TEXT NOT NULL REFERENCES knowledge_graphs(id) ON DELETE CASCADE,
        node_id TEXT NOT NULL REFERENCES graph_nodes(id) ON DELETE CASCADE,
        policy_version TEXT NOT NULL,
        semantic_sha256 TEXT NOT NULL CHECK(length(semantic_sha256) = 64 AND semantic_sha256 NOT GLOB '*[^0-9a-f]*'),
        payload_sha256 TEXT NOT NULL CHECK(length(payload_sha256) = 64 AND payload_sha256 NOT GLOB '*[^0-9a-f]*'),
        reason TEXT NOT NULL,
        candidate_ids_json TEXT NOT NULL DEFAULT '[]',
        state TEXT NOT NULL DEFAULT 'pending',
        created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        UNIQUE(graph_id, node_id, policy_version, payload_sha256)
    )
    """,
    "CREATE INDEX IF NOT EXISTS idx_concept_alignment_reviews_source ON concept_alignment_reviews(graph_id, node_id, policy_version, state)",
    CONCEPT_REVIEW_DECISIONS_DDL,
    """
    CREATE TABLE IF NOT EXISTS domains (
        id            TEXT PRIMARY KEY,
        name          TEXT NOT NULL,
        color         TEXT,
        concept_count INTEGER DEFAULT 0,
        created_at    TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )
    """,
    """
    CREATE TABLE IF NOT EXISTS content_chunks (
        id          TEXT PRIMARY KEY,
        graph_id    TEXT NOT NULL REFERENCES knowledge_graphs(id) ON DELETE CASCADE,
        chunk_index INTEGER NOT NULL,
        text        TEXT NOT NULL,
        embedding   BLOB,
        char_start  INTEGER,
        char_end    INTEGER,
        created_at  TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )
    """,
    "CREATE INDEX IF NOT EXISTS idx_content_chunks_graph ON content_chunks(graph_id)",
    """
    CREATE TABLE IF NOT EXISTS memory_snapshots (
        id         TEXT PRIMARY KEY,
        graph_id   TEXT REFERENCES knowledge_graphs(id) ON DELETE SET NULL,
        summary    TEXT NOT NULL,
        key_points TEXT,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )
    """,
    """
    CREATE TABLE IF NOT EXISTS ask_threads (
        thread_id   TEXT PRIMARY KEY,
        turns       TEXT NOT NULL,
        updated_at  TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )
    """,
    "CREATE INDEX IF NOT EXISTS idx_graph_nodes_graph ON graph_nodes(graph_id)",
    "CREATE INDEX IF NOT EXISTS idx_memory_snapshots_graph ON memory_snapshots(graph_id)",
    "CREATE INDEX IF NOT EXISTS idx_ask_threads_updated ON ask_threads(updated_at)",
    """
    CREATE TABLE IF NOT EXISTS vault_import_runs (
        source_version_id TEXT PRIMARY KEY REFERENCES source_versions(id) ON DELETE CASCADE,
        source_id TEXT NOT NULL REFERENCES source_documents(id) ON DELETE CASCADE,
        graph_id TEXT,
        status TEXT NOT NULL CHECK(status IN ('in_progress', 'failed', 'complete')),
        error TEXT NOT NULL DEFAULT '',
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )
    """,
    """
    CREATE TABLE IF NOT EXISTS graph_links (
        id            TEXT PRIMARY KEY,
        from_graph_id TEXT REFERENCES knowledge_graphs(id) ON DELETE CASCADE,
        from_node_id  TEXT REFERENCES graph_nodes(id) ON DELETE CASCADE,
        to_graph_id   TEXT REFERENCES knowledge_graphs(id) ON DELETE CASCADE,
        to_node_id    TEXT REFERENCES graph_nodes(id) ON DELETE CASCADE,
        relation_type TEXT DEFAULT 'related',
        note          TEXT,
        created_at    TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )
    """,
    "CREATE INDEX IF NOT EXISTS idx_graph_links_from ON graph_links(from_graph_id)",
    "CREATE INDEX IF NOT EXISTS idx_graph_links_to ON graph_links(to_graph_id)",
    """
    CREATE TABLE IF NOT EXISTS quiz_questions (
        id            TEXT PRIMARY KEY,
        graph_id      TEXT REFERENCES knowledge_graphs(id) ON DELETE CASCADE,
        node_id       TEXT REFERENCES graph_nodes(id) ON DELETE CASCADE,
        question      TEXT NOT NULL,
        answer        TEXT NOT NULL,
        question_type TEXT DEFAULT 'short_answer',
        difficulty    INTEGER DEFAULT 1,
        created_at    TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )
    """,
    "CREATE INDEX IF NOT EXISTS idx_quiz_graph ON quiz_questions(graph_id)",
    """
    CREATE TABLE IF NOT EXISTS review_progress (
        id                TEXT PRIMARY KEY,
        graph_id          TEXT REFERENCES knowledge_graphs(id) ON DELETE CASCADE,
        node_id           TEXT REFERENCES graph_nodes(id) ON DELETE CASCADE,
        quiz_id           TEXT REFERENCES quiz_questions(id) ON DELETE CASCADE,
        cycle_id          TEXT,
        status            TEXT DEFAULT 'new',
        repetitions       INTEGER DEFAULT 0,
        interval_days     INTEGER DEFAULT 1,
        ease_factor       REAL DEFAULT 2.5,
        difficulty        REAL DEFAULT 5.0,
        stability         REAL DEFAULT 1.0,
        retrievability    REAL DEFAULT 1.0,
        due_at            TIMESTAMP,
        last_reviewed_at  TIMESTAMP,
        updated_at        TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )
    """,
    "CREATE INDEX IF NOT EXISTS idx_review_due ON review_progress(due_at)",
    """
    CREATE TABLE IF NOT EXISTS review_history (
        id                 TEXT PRIMARY KEY,
        concept_id         TEXT,
        review_progress_id TEXT,
        cycle_id           TEXT,
        rating             INTEGER,
        retrievability     REAL,
        stability          REAL,
        difficulty         REAL,
        reviewed_at        TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )
    """,
    "CREATE INDEX IF NOT EXISTS idx_review_history_concept ON review_history(concept_id)",
    """
    CREATE TABLE IF NOT EXISTS learning_time_activity (
        id               TEXT PRIMARY KEY,
        route            TEXT,
        duration_seconds INTEGER NOT NULL,
        started_at       TIMESTAMP NOT NULL,
        ended_at         TIMESTAMP NOT NULL,
        created_at       TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )
    """,
    "CREATE INDEX IF NOT EXISTS idx_learning_time_started ON learning_time_activity(started_at)",
    """
    CREATE TABLE IF NOT EXISTS review_sessions (
        session_id  TEXT PRIMARY KEY,
        mode        TEXT NOT NULL,
        payload     TEXT NOT NULL,
        created_at  TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at  TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )
    """,
    "CREATE INDEX IF NOT EXISTS idx_review_sessions_updated ON review_sessions(updated_at)",
    """
    CREATE TABLE IF NOT EXISTS source_documents (
        id             TEXT PRIMARY KEY,
        canonical_key  TEXT NOT NULL UNIQUE,
        current_version_id   TEXT,
        revision             INTEGER NOT NULL DEFAULT 0,
        title          TEXT NOT NULL,
        source_type    TEXT NOT NULL,
        source_name    TEXT,
        tags           TEXT,
        archived_at    TIMESTAMP,
        deleted_at     TIMESTAMP,
        created_at     TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at     TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )
    """,
    "CREATE INDEX IF NOT EXISTS idx_source_documents_updated ON source_documents(updated_at)",
    """
    CREATE TABLE IF NOT EXISTS source_versions (
        id                TEXT PRIMARY KEY,
        source_id         TEXT NOT NULL REFERENCES source_documents(id) ON DELETE CASCADE,
        version_number    INTEGER NOT NULL,
        parent_version_id    TEXT,
        original_version_id  TEXT,
        version_kind         TEXT NOT NULL DEFAULT 'original',
        body_sha256          TEXT,
        content_hash      TEXT NOT NULL,
        original_filename TEXT,
        mime_type         TEXT,
        original_size     INTEGER DEFAULT 0,
        object_key        TEXT,
        parsed_content    TEXT,
        parse_status      TEXT NOT NULL DEFAULT 'received',
        parse_error       TEXT,
        captured_at       TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        UNIQUE(source_id, content_hash),
        UNIQUE(source_id, version_number)
    )
    """,
    "CREATE INDEX IF NOT EXISTS idx_source_versions_source ON source_versions(source_id, version_number DESC)",
    """
    CREATE TABLE IF NOT EXISTS source_index_generations (
        id TEXT PRIMARY KEY,
        source_version_id TEXT NOT NULL REFERENCES source_versions(id) ON DELETE CASCADE,
        content_sha256 TEXT NOT NULL,
        chunk_spec TEXT NOT NULL,
        chunk_count          INTEGER,
        status TEXT NOT NULL CHECK (status IN ('building', 'ready', 'failed')),
        error TEXT,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        completed_at TIMESTAMP,
        UNIQUE (source_version_id, id)
    )
    """,
    "CREATE INDEX IF NOT EXISTS idx_source_index_generations_version ON source_index_generations(source_version_id, created_at DESC)",
    """
    CREATE TABLE IF NOT EXISTS source_index_states (
        source_version_id TEXT PRIMARY KEY REFERENCES source_versions(id) ON DELETE CASCADE,
        status TEXT NOT NULL DEFAULT 'pending'
            CHECK (status IN ('pending', 'building', 'ready', 'failed', 'needs_rebuild')),
        current_content_sha256 TEXT,
        active_generation_id TEXT REFERENCES source_index_generations(id) ON DELETE SET NULL,
        building_generation_id TEXT REFERENCES source_index_generations(id) ON DELETE SET NULL,
        error TEXT,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )
    """,
    "CREATE INDEX IF NOT EXISTS idx_source_index_states_status ON source_index_states(status, updated_at)",
    """
    CREATE TABLE IF NOT EXISTS source_index_chunks (
        id TEXT PRIMARY KEY,
        source_version_id TEXT NOT NULL,
        generation_id TEXT NOT NULL,
        chunk_index INTEGER NOT NULL,
        text TEXT NOT NULL,
        lexical_tokens TEXT NOT NULL,
        char_start INTEGER NOT NULL,
        char_end INTEGER NOT NULL,
        locator_status TEXT NOT NULL DEFAULT 'exact' CHECK (locator_status = 'exact'),
        CHECK (char_start >= 0 AND char_end > char_start),
        UNIQUE (source_version_id, generation_id, chunk_index),
        FOREIGN KEY (source_version_id, generation_id)
            REFERENCES source_index_generations(source_version_id, id) ON DELETE CASCADE
    )
    """,
    "CREATE INDEX IF NOT EXISTS idx_source_index_chunks_generation ON source_index_chunks(source_version_id, generation_id, chunk_index)",
    """
    CREATE TABLE IF NOT EXISTS source_version_chunks (
        source_version_id TEXT NOT NULL REFERENCES source_versions(id) ON DELETE CASCADE,
        legacy_chunk_id TEXT NOT NULL,
        graph_id TEXT NOT NULL,
        chunk_index INTEGER NOT NULL,
        text TEXT NOT NULL,
        char_start INTEGER,
        char_end INTEGER,
        locator_status TEXT NOT NULL,
        schema_version TEXT NOT NULL DEFAULT 'source-chunk/v1',
        PRIMARY KEY (source_version_id, legacy_chunk_id)
    )
    """,
    """
    CREATE TABLE IF NOT EXISTS legacy_source_migrations (
        graph_id          TEXT PRIMARY KEY REFERENCES knowledge_graphs(id) ON DELETE CASCADE,
        source_id         TEXT REFERENCES source_documents(id) ON DELETE SET NULL,
        source_version_id TEXT REFERENCES source_versions(id) ON DELETE SET NULL,
        content_hash      TEXT,
        status            TEXT NOT NULL,
        note              TEXT,
        migrated_at       TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )
    """,
    "CREATE INDEX IF NOT EXISTS idx_legacy_source_migrations_status ON legacy_source_migrations(status)",
    """
    CREATE TABLE IF NOT EXISTS graph_source_spans (
        graph_id TEXT PRIMARY KEY REFERENCES knowledge_graphs(id) ON DELETE CASCADE,
        source_version_id TEXT NOT NULL REFERENCES source_versions(id) ON DELETE CASCADE,
        char_start INTEGER NOT NULL,
        char_end INTEGER NOT NULL,
        CHECK (char_start >= 0 AND char_end > char_start)
    )
    """,
    """
    CREATE TABLE IF NOT EXISTS embedding_spaces (
        id TEXT PRIMARY KEY,
        provider TEXT NOT NULL,
        model TEXT NOT NULL,
        verified_revision TEXT,
        session_nonce TEXT,
        actual_dim INTEGER NOT NULL CHECK (actual_dim > 0),
        preprocess_fingerprint TEXT NOT NULL,
        normalized INTEGER NOT NULL CHECK (normalized IN (0, 1)),
        identity_fingerprint TEXT NOT NULL UNIQUE,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        CHECK (
            (verified_revision IS NOT NULL AND session_nonce IS NULL) OR
            (verified_revision IS NULL AND session_nonce IS NOT NULL)
        )
    )
    """,
    """
    CREATE TABLE IF NOT EXISTS source_index_vector_generations (
        id TEXT PRIMARY KEY,
        source_version_id TEXT NOT NULL REFERENCES source_versions(id) ON DELETE CASCADE,
        lexical_generation_id TEXT NOT NULL,
        content_sha256 TEXT NOT NULL,
        embedding_space_id TEXT NOT NULL REFERENCES embedding_spaces(id),
        state TEXT NOT NULL CHECK (state IN ('building', 'ready', 'failed')),
        expected_chunk_count INTEGER NOT NULL DEFAULT 0 CHECK (expected_chunk_count >= 0),
        indexed_chunk_count INTEGER NOT NULL DEFAULT 0 CHECK (indexed_chunk_count >= 0),
        error TEXT,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        activated_at TIMESTAMP,
        FOREIGN KEY (source_version_id, lexical_generation_id)
            REFERENCES source_index_generations(source_version_id, id) ON DELETE CASCADE
    )
    """,
    "CREATE INDEX IF NOT EXISTS idx_source_vector_generations_version ON source_index_vector_generations(source_version_id, created_at DESC)",
    "CREATE INDEX IF NOT EXISTS idx_source_vector_generations_lexical ON source_index_vector_generations(lexical_generation_id, state)",
    """
    CREATE TABLE IF NOT EXISTS source_index_vectors (
        vector_generation_id TEXT NOT NULL REFERENCES source_index_vector_generations(id) ON DELETE CASCADE,
        chunk_id TEXT NOT NULL REFERENCES source_index_chunks(id) ON DELETE CASCADE,
        vector_blob BLOB NOT NULL,
        ordinal INTEGER NOT NULL CHECK (ordinal >= 0),
        PRIMARY KEY (vector_generation_id, chunk_id)
    )
    """,
    "CREATE INDEX IF NOT EXISTS idx_source_index_vectors_ordinal ON source_index_vectors(vector_generation_id, ordinal)",
    """
    CREATE TABLE IF NOT EXISTS source_index_vector_states (
        source_version_id TEXT PRIMARY KEY REFERENCES source_versions(id) ON DELETE CASCADE,
        active_generation_id TEXT REFERENCES source_index_vector_generations(id) ON DELETE SET NULL,
        building_generation_id TEXT REFERENCES source_index_vector_generations(id) ON DELETE SET NULL,
        last_lexical_generation_id TEXT REFERENCES source_index_generations(id) ON DELETE SET NULL,
        semantic_status TEXT NOT NULL DEFAULT 'pending'
            CHECK (semantic_status IN ('pending', 'building', 'ready', 'failed', 'unavailable')),
        semantic_error TEXT,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )
    """,
    """
    CREATE TABLE IF NOT EXISTS content_chunk_embedding_spaces (
        chunk_id TEXT PRIMARY KEY REFERENCES content_chunks(id) ON DELETE CASCADE,
        embedding_space_id TEXT NOT NULL REFERENCES embedding_spaces(id),
        vector_blob BLOB NOT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )
    """,
    """
    CREATE TABLE IF NOT EXISTS source_scopes (
        id TEXT PRIMARY KEY,
        mode TEXT NOT NULL DEFAULT 'all_latest' CHECK (mode = 'all_latest'),
        fingerprint TEXT NOT NULL UNIQUE,
        source_count INTEGER NOT NULL DEFAULT 0 CHECK (source_count >= 0),
        version_count INTEGER NOT NULL DEFAULT 0 CHECK (version_count >= 0),
        parse_ready_count INTEGER NOT NULL DEFAULT 0 CHECK (parse_ready_count >= 0),
        index_ready_count INTEGER NOT NULL DEFAULT 0 CHECK (index_ready_count >= 0),
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )
    """,
    """
    CREATE TABLE IF NOT EXISTS source_scope_members (
        scope_id TEXT NOT NULL REFERENCES source_scopes(id) ON DELETE CASCADE,
        source_version_id TEXT NOT NULL,
        source_id TEXT NOT NULL,
        version_number INTEGER NOT NULL CHECK (version_number > 0),
        PRIMARY KEY (scope_id, source_version_id)
    )
    """,
    "CREATE INDEX IF NOT EXISTS idx_source_scope_members_version ON source_scope_members(source_version_id, scope_id)",
    """
    CREATE TABLE IF NOT EXISTS ask_thread_scopes (
        thread_id TEXT PRIMARY KEY,
        scope_fingerprint TEXT NOT NULL
    )
    """,
    """
    CREATE TABLE IF NOT EXISTS generation_jobs (
        job_id TEXT PRIMARY KEY,
        kind TEXT NOT NULL,
        payload_version INTEGER NOT NULL,
        payload_json TEXT NOT NULL,
        title TEXT NOT NULL DEFAULT '',
        status TEXT NOT NULL DEFAULT 'queued'
            CHECK (status IN ('queued', 'running', 'done', 'error', 'cancelled', 'timeout', 'interrupted')),
        stage TEXT NOT NULL DEFAULT 'queued',
        progress INTEGER NOT NULL DEFAULT 0,
        result_json TEXT,
        error TEXT,
        error_code TEXT,
        trace_json TEXT NOT NULL DEFAULT '[]',
        total_tokens INTEGER,
        elapsed_ms INTEGER,
        timeout_seconds REAL,
        attempt INTEGER NOT NULL DEFAULT 1,
        retry_of TEXT UNIQUE REFERENCES generation_jobs(job_id) ON DELETE SET NULL,
        retryable INTEGER NOT NULL DEFAULT 1,
        cancel_requested INTEGER NOT NULL DEFAULT 0,
        commit_started INTEGER NOT NULL DEFAULT 0,
        save_completed INTEGER NOT NULL DEFAULT 0,
        persisted_graph_id TEXT,
        owner_token TEXT,
        runtime_id TEXT NOT NULL,
        lease_expires_at REAL,
        created_at REAL NOT NULL,
        started_at REAL,
        finished_at REAL,
        updated_at REAL NOT NULL,
        payload_expires_at REAL NOT NULL,
        terminal_expires_at REAL,
        deadline_at REAL
    )
    """,
    "CREATE INDEX IF NOT EXISTS idx_generation_jobs_status_lease ON generation_jobs(status, lease_expires_at)",
    "CREATE INDEX IF NOT EXISTS idx_generation_jobs_terminal_expiry ON generation_jobs(terminal_expires_at)",
    """
    CREATE TABLE IF NOT EXISTS generation_job_graphs (
        job_id TEXT PRIMARY KEY REFERENCES generation_jobs(job_id) ON DELETE CASCADE,
        graph_id TEXT NOT NULL UNIQUE REFERENCES knowledge_graphs(id) ON DELETE CASCADE,
        attempt INTEGER NOT NULL,
        owner_token TEXT NOT NULL,
        created_at REAL NOT NULL
    )
    """,
    """
    CREATE TABLE IF NOT EXISTS generation_job_core_facts (
        job_id TEXT PRIMARY KEY REFERENCES generation_jobs(job_id) ON DELETE CASCADE,
        manifest_json TEXT NOT NULL,
        manifest_sha256 TEXT NOT NULL CHECK(length(manifest_sha256) = 64),
        saved_at REAL NOT NULL
    )
    """,
    """
    CREATE TABLE IF NOT EXISTS generation_job_phases (
        job_id TEXT NOT NULL REFERENCES generation_jobs(job_id) ON DELETE CASCADE,
        graph_id TEXT NOT NULL REFERENCES knowledge_graphs(id) ON DELETE CASCADE,
        phase_key TEXT NOT NULL CHECK(phase_key IN ('alignment', 'memory', 'auto_link', 'quiz')),
        version INTEGER NOT NULL,
        input_sha256 TEXT NOT NULL,
        status TEXT NOT NULL CHECK(status IN ('running', 'done', 'failed', 'needs_review')),
        result_json TEXT,
        error TEXT,
        attempt INTEGER NOT NULL,
        owner_token TEXT,
        runtime_id TEXT,
        started_at REAL,
        completed_at REAL,
        updated_at REAL NOT NULL,
        PRIMARY KEY(job_id, graph_id, phase_key, version, input_sha256)
    )
    """,
    "CREATE INDEX IF NOT EXISTS idx_generation_job_phases_lookup ON generation_job_phases(job_id, graph_id, phase_key)",
    """
    CREATE TABLE IF NOT EXISTS generation_job_attempts (
        job_id TEXT NOT NULL REFERENCES generation_jobs(job_id) ON DELETE CASCADE,
        attempt INTEGER NOT NULL CHECK(attempt > 0),
        mode TEXT NOT NULL CHECK(mode IN ('generate', 'post_save')),
        request_id TEXT,
        phase_plan_json TEXT NOT NULL DEFAULT '[]',
        metrics_json TEXT NOT NULL DEFAULT '{}',
        created_at REAL NOT NULL,
        PRIMARY KEY(job_id, attempt),
        UNIQUE(job_id, request_id)
    )
    """,
    """
    CREATE TABLE IF NOT EXISTS generation_alignment_mentions (
        graph_id TEXT NOT NULL REFERENCES knowledge_graphs(id) ON DELETE CASCADE,
        node_id TEXT NOT NULL REFERENCES graph_nodes(id) ON DELETE CASCADE,
        policy_version TEXT NOT NULL,
        semantic_sha256 TEXT NOT NULL CHECK(length(semantic_sha256) = 64 AND semantic_sha256 NOT GLOB '*[^0-9a-f]*'),
        concept_id TEXT REFERENCES concepts(id) ON DELETE SET NULL,
        new_concept INTEGER NOT NULL CHECK(new_concept IN (0, 1)),
        applied_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        PRIMARY KEY(graph_id, node_id, policy_version)
    )
    """,
    "CREATE INDEX IF NOT EXISTS idx_generation_alignment_mentions_concept ON generation_alignment_mentions(concept_id)",
    """
    CREATE TABLE IF NOT EXISTS source_annotations (
        id                TEXT PRIMARY KEY,
        source_id         TEXT NOT NULL REFERENCES source_documents(id) ON DELETE CASCADE,
        source_version_id TEXT NOT NULL REFERENCES source_versions(id) ON DELETE CASCADE,
        quote             TEXT NOT NULL,
        note              TEXT NOT NULL DEFAULT '',
        color             TEXT NOT NULL DEFAULT 'amber'
            CHECK(color IN ('amber', 'emerald', 'sky', 'rose')),
        char_start        INTEGER,
        char_end          INTEGER,
        page              INTEGER,
        rects_json        TEXT,
        created_at        TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at        TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        deleted_at        TIMESTAMP,
        CHECK (
            (char_start IS NULL AND char_end IS NULL)
            OR (char_start >= 0 AND char_end > char_start)
        )
    )
    """,
    "CREATE INDEX IF NOT EXISTS idx_source_annotations_doc ON source_annotations(source_id, source_version_id, created_at DESC)",
    "CREATE INDEX IF NOT EXISTS idx_source_annotations_version ON source_annotations(source_version_id, updated_at DESC)",
    """
    CREATE TABLE IF NOT EXISTS organization_inbox (
        id          TEXT PRIMARY KEY,
        signature   TEXT NOT NULL UNIQUE,
        scope_json  TEXT,
        snapshot    TEXT NOT NULL,
        state       TEXT NOT NULL CHECK(state IN ('pending','dismissed','applied','undone')),
        batch_id    TEXT,
        applied_at  INTEGER,
        undone_at   INTEGER,
        effect_json TEXT
    )
    """,
    "CREATE INDEX IF NOT EXISTS idx_organization_batch ON organization_inbox(batch_id)",
    """
    CREATE TABLE IF NOT EXISTS organization_features (
        kind        TEXT NOT NULL,
        object_id   TEXT NOT NULL,
        features    TEXT NOT NULL,
        PRIMARY KEY(kind, object_id)
    )
    """,
    """
    CREATE TABLE IF NOT EXISTS ai_action_receipts (
        id            TEXT PRIMARY KEY,
        thread_id     TEXT NOT NULL,
        turn_id       TEXT NOT NULL,
        action        TEXT NOT NULL,
        intent_key    TEXT NOT NULL,
        title         TEXT NOT NULL,
        destination   TEXT NOT NULL,
        summary       TEXT NOT NULL,
        effects_json  TEXT NOT NULL,
        created_at    INTEGER NOT NULL,
        undone_at     INTEGER
    )
    """,
    "CREATE INDEX IF NOT EXISTS idx_ai_receipts_thread ON ai_action_receipts(thread_id, created_at DESC)",
    "CREATE INDEX IF NOT EXISTS idx_ai_receipts_intent ON ai_action_receipts(intent_key)",
    """
    CREATE TABLE IF NOT EXISTS spaces (
        id          TEXT PRIMARY KEY,
        name        TEXT NOT NULL,
        icon        TEXT NOT NULL DEFAULT 'folder',
        color       TEXT NOT NULL DEFAULT 'amber',
        description TEXT NOT NULL DEFAULT '',
        sort_order  INTEGER NOT NULL DEFAULT 0,
        created_at  TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at  TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        deleted_at  TIMESTAMP
    )
    """,
    """
    CREATE TABLE IF NOT EXISTS space_items (
        space_id    TEXT NOT NULL REFERENCES spaces(id) ON DELETE CASCADE,
        item_type   TEXT NOT NULL CHECK(item_type IN ('source', 'graph', 'note', 'annotation')),
        item_id     TEXT NOT NULL,
        added_at    TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        PRIMARY KEY (space_id, item_type, item_id)
    )
    """,
    "CREATE INDEX IF NOT EXISTS idx_space_items_lookup ON space_items(item_type, item_id)",
    """
    CREATE TABLE IF NOT EXISTS standalone_notes (
        id          TEXT PRIMARY KEY,
        title       TEXT NOT NULL DEFAULT '',
        content     TEXT NOT NULL DEFAULT '',
        color       TEXT NOT NULL DEFAULT 'amber'
            CHECK(color IN ('amber', 'emerald', 'sky', 'rose')),
        tags_json   TEXT NOT NULL DEFAULT '[]',
        pinned      INTEGER NOT NULL DEFAULT 0 CHECK(pinned IN (0, 1)),
        source_id   TEXT REFERENCES source_documents(id) ON DELETE SET NULL,
        created_at  TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at  TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        deleted_at  TIMESTAMP
    )
    """,
    "CREATE INDEX IF NOT EXISTS idx_standalone_notes_updated ON standalone_notes(pinned DESC, updated_at DESC)",
    """
    CREATE TABLE IF NOT EXISTS agent_runs (
        request_id TEXT PRIMARY KEY,
        task_id TEXT NOT NULL,
        thread_id TEXT NOT NULL,
        owner TEXT NOT NULL,
        db_epoch TEXT NOT NULL,
        revision INTEGER NOT NULL,
        goal_hash TEXT NOT NULL,
        checkpoint_json TEXT,
        state TEXT NOT NULL,
        started_at INTEGER NOT NULL
    )
    """,
    "CREATE UNIQUE INDEX IF NOT EXISTS idx_agent_active ON agent_runs(thread_id) WHERE state='active'",
    "CREATE INDEX IF NOT EXISTS idx_agent_thread ON agent_runs(thread_id)",
    "CREATE INDEX IF NOT EXISTS idx_agent_task ON agent_runs(task_id, revision DESC)",
    """
    CREATE TABLE IF NOT EXISTS agent_action_receipts (
        id TEXT PRIMARY KEY,
        request_id TEXT NOT NULL REFERENCES agent_runs(request_id),
        task_id TEXT NOT NULL,
        thread_id TEXT NOT NULL,
        slot TEXT NOT NULL,
        payload_hash TEXT NOT NULL,
        format_version INTEGER NOT NULL DEFAULT 1,
        summary TEXT NOT NULL,
        effects_json TEXT NOT NULL,
        created_at INTEGER NOT NULL,
        undone_at INTEGER,
        undo_request TEXT,
        UNIQUE(task_id, slot)
    )
    """,
    "CREATE INDEX IF NOT EXISTS idx_agent_history ON agent_action_receipts(thread_id,created_at DESC)",
    """
    CREATE TABLE IF NOT EXISTS note_source_refs (
        note_id TEXT NOT NULL REFERENCES standalone_notes(id) ON DELETE CASCADE,
        source_id TEXT NOT NULL REFERENCES source_documents(id) ON DELETE CASCADE,
        version_id TEXT NOT NULL REFERENCES source_versions(id) ON DELETE CASCADE,
        PRIMARY KEY(note_id,source_id,version_id)
    )
    """,
    "CREATE INDEX IF NOT EXISTS idx_note_source_ref ON note_source_refs(source_id,version_id)",
    """
    CREATE TRIGGER IF NOT EXISTS note_source_version_owner BEFORE INSERT ON note_source_refs
    WHEN NOT EXISTS (SELECT 1 FROM source_versions WHERE id=NEW.version_id AND source_id=NEW.source_id)
    BEGIN
        SELECT RAISE(ABORT, 'note source version mismatch');
    END
    """,
    """
    CREATE TRIGGER IF NOT EXISTS note_source_ref_immutable BEFORE UPDATE ON note_source_refs
    BEGIN
        SELECT RAISE(ABORT, 'replace a note reference by removing and inserting it');
    END
    """,
    """
    CREATE TABLE IF NOT EXISTS annotation_extensions (
        annotation_id TEXT PRIMARY KEY REFERENCES source_annotations(id) ON DELETE CASCADE,
        style         TEXT NOT NULL DEFAULT 'highlight'
            CHECK(style IN ('highlight', 'solid-underline', 'wavy-underline', 'dashed-underline')),
        tags_json     TEXT NOT NULL DEFAULT '[]',
        pinned        INTEGER NOT NULL DEFAULT 0 CHECK(pinned IN (0, 1)),
        updated_at    TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
    )
    """,
    """
    CREATE TABLE IF NOT EXISTS note_links (
        id             TEXT PRIMARY KEY,
        from_type      TEXT NOT NULL CHECK(from_type IN ('annotation', 'note', 'concept', 'source', 'graph')),
        from_id        TEXT NOT NULL,
        to_type        TEXT NOT NULL CHECK(to_type IN ('annotation', 'note', 'concept', 'source', 'graph')),
        to_id          TEXT NOT NULL,
        relation_label TEXT NOT NULL DEFAULT '',
        created_at     TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        UNIQUE(from_type, from_id, to_type, to_id)
    )
    """,
    "CREATE INDEX IF NOT EXISTS idx_note_links_from ON note_links(from_type, from_id)",
    "CREATE INDEX IF NOT EXISTS idx_note_links_to ON note_links(to_type, to_id)",
    """
    CREATE TABLE IF NOT EXISTS board_overlays (
        graph_id     TEXT PRIMARY KEY,
        payload_json TEXT NOT NULL,
        version      INTEGER NOT NULL DEFAULT 1 CHECK(version >= 1),
        updated_at   TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
    )
    """,
    """
    CREATE TABLE IF NOT EXISTS window_layouts (
        layout_key   TEXT PRIMARY KEY,
        payload_json TEXT NOT NULL,
        updated_at   TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
    )
    """,
    """
    CREATE TABLE IF NOT EXISTS ask_ui_sessions (
        thread_id     TEXT PRIMARY KEY,
        title         TEXT NOT NULL DEFAULT '',
        scope_json    TEXT NOT NULL DEFAULT '{}',
        messages_json TEXT NOT NULL DEFAULT '[]',
        updated_at    TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
    )
    """,
    """
    CREATE TRIGGER IF NOT EXISTS organization_version_changed
    AFTER UPDATE OF parsed_content,content_hash ON source_versions BEGIN
        DELETE FROM organization_features WHERE kind='source' AND object_id=OLD.id;
    END
    """,
    """
    CREATE TRIGGER IF NOT EXISTS organization_version_removed
    AFTER DELETE ON source_versions BEGIN
        DELETE FROM organization_features WHERE kind='source' AND object_id=OLD.id;
    END
    """,
    """
    CREATE TRIGGER IF NOT EXISTS organization_note_changed
    AFTER UPDATE OF content,deleted_at ON standalone_notes
    WHEN OLD.content IS NOT NEW.content OR OLD.deleted_at IS NOT NEW.deleted_at BEGIN
        DELETE FROM organization_features WHERE kind='note' AND object_id=OLD.id;
    END
    """,
    """
    CREATE TRIGGER IF NOT EXISTS organization_note_removed
    AFTER DELETE ON standalone_notes BEGIN
        DELETE FROM organization_features WHERE kind='note' AND object_id=OLD.id;
    END
    """,
    """
    CREATE TABLE IF NOT EXISTS watched_vaults (
        id              TEXT PRIMARY KEY,
        folder_path     TEXT NOT NULL UNIQUE,
        enabled         INTEGER NOT NULL DEFAULT 1 CHECK(enabled IN (0, 1)),
        last_scanned_at TIMESTAMP,
        created_at      TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
    )
    """,
]

# Purges include single-version deletion, automatic expiry and clearing the trash.
# A partially recoverable group cannot be undone. Discard its inverse payload too.
for _table, _field in (
    ("standalone_notes", "note_id"), ("spaces", "space_id"),
    ("source_documents", "source_id"), ("source_versions", "source_version_id"),
    ("knowledge_graphs", "graph_id"),
):
    DDL_STATEMENTS.append(f"""
        CREATE TRIGGER IF NOT EXISTS agent_forget_{_table} AFTER DELETE ON {_table}
        BEGIN
            UPDATE agent_action_receipts SET format_version=0, effects_json='[]',
                summary='关联对象已永久清理，无法撤销'
            WHERE instr(effects_json, OLD.id)>0 AND EXISTS (
                SELECT 1 FROM json_each(effects_json)
                WHERE json_extract(value, '$.{_field}')=OLD.id
            );
        END
    """)
