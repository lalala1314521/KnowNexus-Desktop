# 脉络 Nexus（KnowNexus）维护手册

本手册用于快速定位代码、保护本机资料边界并复用已验证的维护经验。它是工程导航，不是第二份产品方案或进度表。

## 先读什么

- 已发布预发布快照：[v0.1.0-alpha.2（`3dc0629e846f5f07dc778a01df62d626bf5d1ce8`）](https://github.com/lalala1314521/KnowNexus/commit/3dc0629e846f5f07dc778a01df62d626bf5d1ce8)；[预发布说明](releases/v0.1.0-alpha.2.md)记录该发布版本的范围、验证和已知限制。当前开发情况按当前 HEAD 与工作区源码 pins 判断；alpha.2 不是当前工作树的源码基线。
- 仓库协作和数据边界：[AGENTS.md](../AGENTS.md)
- 工程约定、验证分流：[项目规范](PROJECT_STANDARDS.md)，重点看第2–8节
- 唯一产品范围、执行次序和当前状态：[统一重构方案第14、15节](UNIFIED_REDESIGN_PLAN.md)
- 历史整体审查（2026-09-26）：[项目审查记录](evidence/project-review-2026-09-26.md)；[隔离行为探针 JSON](evidence/project-review-probes-2026-09-26.json) 保存当时的底层记录。
- 面向用户的页面操作：[用户操作指南](USER_GUIDE.md)

需求状态和验收结论只更新统一重构方案第15节。审查或验证记录按规范放入 evidence 并注明范围；不要在本手册追加版本流水、任务清单或整体完成百分比。

## 架构导航

    CLI app/main.py ──> app/graph/ ──> app/tools/ and app/services/
                                         │
    Web app/web/server.py ──> app/web/routers/ ──┤
                                                 └──> app/services/
                                                        └──> app/memory/repos/
                                                             └──> SQLite + source_objects/

    Browser frontend/src/main.tsx
        └──> frontend/src/study-ui/app/App.tsx
                 └──> frontend/src/study-ui/scenes/
                          └──> frontend/src/api.ts ──> /api/v1

主要职责：

- app/main.py 是交互式 CLI 入口；LangGraph 组装在 app/graph/builder.py，节点和工具规则在 app/graph/、app/tools/ 与 app/prompts/。
- app/web/server.py 装配 FastAPI、生命周期和静态前端；app/web/routers/ 按图谱、资料、问答、复习、报告、天气和模型设置分域。
- app/services/ 承载生成、关系审核、检索、复习、资料版本、备份、模型和 provider 逻辑。路由负责验证参数和调用服务，不应自行复制业务规则。
- app/memory/repos/ 是按实体拆分的数据访问；表结构和 SQLite 连接分别由 app/memory/models.py 与 app/memory/database.py 管理。
- frontend/src/main.tsx 实际挂载 study-ui/app/App.tsx 并启用 HashRouter；study-ui/app/App.tsx 管理主路由和应用壳，study-ui/scenes/ 承载当前页面。
- frontend/src/api.ts 与 src/types.ts 统一 API 请求和数据形状；study-ui/integration/ 负责场景数据适配。frontend/src/App.tsx 与 src/components/ 属于旧壳代码；修改前先沿 main.tsx 的实际导入关系确认代码是否被当前 UI 使用。
- API 基路径为 /api/v1，普通 JSON 接口使用 ok/data/error 包装。修改响应时同步服务输出、schema、前端类型和相关行为验证。
- 生成任务、attempt、图谱映射、核心保存事实和阶段回执写入 SQLite；执行队列与 worker 仍由 `app/services/jobs.py` 在当前服务进程管理。持久记录不等于多 worker 安全调度，也不表示进程启动后会自动恢复；保存后的续跑走显式 `post_save` 路径并先核验核心事实。

### 当前业务链路（源码导航）

| 环节 | 当前代码路径与行为 |
| --- | --- |
| 资料导入与脉络生成 | 普通资料经 [`graphs.py` 的 `parse_source`](../app/web/routers/graphs.py) 和 [`source_storage.py` 的 `persist_source`](../app/services/source_storage.py) 保存原件与固定来源版本；ready 版本由 `persist_source` 内的 `_index_ready_source_version` 调用 [`source_index.ensure_source_index`](../app/services/source_index.py) 建立或复用独立原文索引。索引失败不撤销来源版本；当前状态可由 [`sources.py`](../app/web/routers/sources.py) 的 `get_source_version_index_status` 读取，并用 `rebuild_source_version_index` 显式重建；如果旧活动索引仍匹配当前正文，重建失败时会保留它。材料页通过 [`MaterialsScene.generate`](../frontend/src/study-ui/scenes/MaterialsScene.tsx) 调用 [`api.generateAsync`](../frontend/src/api.ts)，提交到 `graphs.py` 的 `generate_graph_async` 持久化任务；[`graph_generation._generate_graph_fields_impl`](../app/services/graph_generation.py) 按 S 单次生成、M `map_reduce`、L `prepare_book_payload` 分支，并由 `_generate_source_bound_relation_candidates` 另行生成待审核关系候选。`save_generated_graph` 保存图谱、章节、结构、关系和内容分块；持久化异步路径核验并记录 core manifest 后由 [`generation_postprocess.py`](../app/services/generation_postprocess.py) 的 `run_postprocess` 执行 alignment（根图及章节图）→ memory → 可选 auto-link → quiz。歧义概念对齐会创建独立待审核记录，由 [`concepts.py`](../app/web/routers/concepts.py) 的 `list_alignment_reviews`、`resolve_alignment_review` 供用户查看和明确处理；关系候选的审核与概念对齐审核是两条路径。生成数据通过 [`galaxy.py`](../app/web/routers/galaxy.py) 的 `get_galaxy_overview` 打开 [`galaxy_snapshot.py`](../app/services/galaxy_snapshot.py) 的 `open_overview` snapshot，再用同一 snapshot token 分页读取概念和关系。普通已索引来源无需先生成图谱即可供问答检索；Vault 导入仍是独立 map-reduce 路径，见 [`vault_importer.import_vault`](../app/tools/vault_importer.py)。核心保存、失败保留和显式 post-save 恢复边界见下文“生成任务的保存事实与恢复边界”；同步 `/graphs/generate` 是另一条入口，不要把持久化异步任务的恢复状态套用到所有生成调用。 |
| 书架问答 | [`BookAsk.submit`](../frontend/src/study-ui/scenes/BookAsk.tsx) 提交固定 `source_scope_id`（全部资料在打开时冻结为 `all_latest`）或显式版本 ID；服务端 [`knowledge.py`](../app/web/routers/knowledge.py) 的 `_resolve_request_scope` 与 [`source_scope_repo.py`](../app/memory/repos/source_scope_repo.py) 的 `bind_ask_thread_scope` 通过 scope fingerprint 绑定会话并拒绝范围冲突或变化。 [`knowledge.py`](../app/services/knowledge.py) 的 `answer_question` 为每题最多生成 5 个检索查询，依次调用 [`source_index.py`](../app/services/source_index.py) 的 `search_source_index_chunks_detailed` 和 [`chunk_repo.py`](../app/memory/repos/chunk_repo.py) 的 `search_content_chunks_detailed`（每路最多 10 条），再按倒数排名融合并加轻量 query-signal bonus；之后依次补充图谱、节点和记忆命中，不宣称两路并行检索。`build_knowledge_context_detailed` 在 8,000 字符的库内 context 预算中挑选非空摘录，后续子问题各预留 720 字符、单条原文/旧分块最多 1,600 字符；回答证据 context 总预算为 14,000 字符，联网结果只能使用剩余额度。只有实际送入本轮 prompt 的来源摘录进入 `sources`；精确原文索引 locator 绑定版本、索引代次、分块及截取后字符范围，图谱、节点和记忆定位可能较粗。图节点上下文去重按 `graph_id`、`node_id`、`concept_id` 与正文区分身份，节点摘录头和来源元数据保留真实节点/概念 ID。2026-10-24两项隔离合同仅覆盖节点检索与上下文预算/引用，不含 `answer_question`、真实模型或回答质量验收，见[节点身份上下文证据](evidence/knowledge-node-identity-2026-10-24.json)。`answer_question` 仅在用户开启联网、库内覆盖少于 300 字符且 `TAVILY_API_KEY` 可用时尝试联网；`ask_llm` 在模型不可用或调用失败时返回本地证据型回退。已完成且未取消的问答轮次由 `_remember_ask_turn` 写入 SQLite `ask_threads`（最多 6 轮、6,000 字符）；浏览器会话另存 localStorage。上述来源进入 prompt 不表示系统逐句核验了回答主张；回答质量和检索规模仍按唯一方案验收。问答 job 使用进程内 `start_job`，不是可重启续跑的持久生成 job。|
| 星图与路径 | [galaxy.py](../app/web/routers/galaxy.py) 提供同一snapshot下的分页、搜索、focus/path/详情/证据和显式领域刷新API；新前端由 [galaxySnapshot.ts](../frontend/src/study-ui/integration/galaxySnapshot.ts)、[galaxySnapshotStore.ts](../frontend/src/study-ui/integration/galaxySnapshotStore.ts) 与 [snapshot-broker.ts](../frontend/src/study-ui/scenes/galaxy/snapshot-broker.ts) 协调，再交给 [Galaxy.tsx](../frontend/src/study-ui/scenes/Galaxy.tsx)、[layout-controller.ts](../frontend/src/study-ui/scenes/galaxy/layout-controller.ts)、[layout.worker.ts](../frontend/src/study-ui/scenes/galaxy/layout.worker.ts) 和 [engine.ts](../frontend/src/study-ui/scenes/galaxy/engine.ts)。legacy /api/v1/galaxy仍是有coverage/truncation信息的兼容快照，不是完整分页来源；旧路径服务[knowledge_path.py](../app/services/knowledge_path.py)按已存关系方向遍历，rejected关系不进path。学习路径请求路由与目标解析分别见 [`reports.py`](../app/web/routers/reports.py) 和 [`learning_path.py`](../app/services/learning_path.py)。待审核候选不是事实；source evidence按固定资料版本及实际locator回源。|

两条业务主链速览：

```mermaid
flowchart LR
    A[BookAsk.submit] --> B[冻结资料范围并绑定 fingerprint]
    B --> C[source_index 检索]
    C --> D[legacy chunks 检索]
    D --> E[两路候选倒数排名融合]
    E --> F[图谱、节点、记忆依序补充]
    F --> G[按预算交付实际摘录]
    G --> H{联网开关、覆盖阈值、provider 均满足?}
    H -->|是| I[补入已进入 prompt 的网页摘录]
    H -->|否| J[调用模型]
    I --> J
    J --> K{模型不可用或失败?}
    K -->|是| L[本地证据型回答]
    K -->|否| M[回答与实际来源]
    L --> N[保存已完成轮次]
    M --> N
```

```mermaid
flowchart LR
    A[parse_source + persist_source] --> B[持久化资料版本]
    B --> C[独立建立或复用原文索引]
    B --> D[用户可另行提交 generate_graph_async]
    D --> E[S 单次 / M map-reduce / L book]
    E --> F[保存图谱与 core manifest]
    F --> G[alignment → memory → 可选 auto-link → quiz]
    G --> H{概念对齐有歧义?}
    H -->|是| I[独立待审核记录；用户可处理]
    F -. 用户可独立发起读取 .-> J[GET galaxy/overview 新 snapshot]
    G -. 用户可独立发起读取 .-> J
    H -->|否| N[无待审核歧义]
    I -. 审核前后均可独立读取 .-> J
    N -. 用户可独立发起读取 .-> J
    J --> K[同一 snapshot 分页读取已提交的概念与关系]
```

虚线表示用户可独立发起 snapshot 读取，只读取服务端已提交结果，不以前置完成索引、后处理或人工审核为条件。关系候选仍须走关系审核，不因自动生成或概念对齐结果而成为已确认事实。若 post-save 阶段失败，保留已保存图谱并按下文恢复章节的显式入口处理；`core_saved` 与 Job 终态都不等同于全部阶段完成。

`GET /api/v1/learning-path` 接受 `target` 名称或显式 `concept_id`：唯一名称成功并保持原有 `data.target/path`；多条精确 alias 或多个模糊候选返回 409，`error.code=ambiguous_learning_target`，`error.details` 包含 `candidates`（最多 50 项）与 `has_more`，可按候选 `concept_id` 重试。`target` 为空且 `concept_id` 也为空/未提供时返回 400；非空显式 ID 不存在返回 404 且不回退名称；无匹配返回 404。

维护注意：

- 普通资料解析 ready 后会同步建立或复用独立原文索引；图谱生成和图谱分块是另一条路径。只有存在与当前正文匹配的可用索引时，原文才可检索；重建失败不会移除仍匹配当前正文的旧活动索引。已保存的图谱、节点、记忆或图谱分块仍属于单独的问答来源。
- 来源摘录进入模型上下文，不等于系统逐句核验了回答中的断言；graph、node 和 memory 来源可能只有粗粒度定位，不能一概承诺精确原文跳转。
- Review 的 `_socratic_items` 保留旧 `neighbors` 字符串、`answer`、图/节点来源 ID 与 `review_id`/`cycle_id`；另加 `neighbor_concepts` 和 `meta.neighbor_concept_ids`。邻居按概念 ID 去重后最多取 3 个，rejected 关系跳过，pending 关系保留并标为“待核对关联”；这些候选不等于已确认关系，也不证明内容质量通过。
- Review 的 `cross_doc` 题目构造由 [`review.py`](../app/services/review.py) 按端点稳定概念 ID、来源图 ID/标题和有界定义区分同名概念；`pending` 与 legacy `accepted` 关系都作为待核对候选而非已确认事实呈现，新生成的review target和session identity经SQLite保存/读回保持。两项选定后端selector在合成隔离范围受限通过，见[cross_doc限定证据（SHA-256 AF78039FCAFAD13663D2F536838E3FA3E0545D36F81B369543116EEF9BC4AC8C）](evidence/cross-doc-identity-2026-10-24.json)。既有已保存题面未迁移；材料缺依据时明确说明，不强迫补写应用；`llm=None`仅返回自查要点及`not_evaluated`，允许回答说明证据不足。该限定检查不证明模型评分、FSRS/复习写入、HTTP/API、练习UI或整体质量通过。
- `tests/test_concept_consumer_identity.py` 只在专用 source-pinned runner 下执行；普通发现会在导入应用代码前触发 `SkipTest`，这不是该 suite 通过的证据。该合成隔离 consumer 检查不代表 UI 或 HTTP/API 验收；摘要见 [consumer identity summary](evidence/concept-consumer-identity-2026-10-24.json)。
- 书架资料列表仍有200项显示边界；“全部”问答通过 `api.createAskScope` 固定服务端 `all_latest` 范围并在请求中使用 `source_scope_id`，不受列表截断影响。倒数排名融合、预算和候选数只是当前代码行为，不代表检索排序质量、回答质量或规模已验收。
- 材料页 `sessionStorage` 只帮助找回持久生成 job id；任务状态应按当前 `DATABASE_PATH` 从 SQLite 读回。该规则不适用于书架问答：`/ask/async` 使用进程内 `start_job`，进程重启后不能续跑该 job；问答会话界面另由 localStorage 保存，成功完成且未取消的轮次才写入 SQLite `ask_threads`。不要把另一数据库的同名生成 job 当作当前状态，也不要把问答历史或 job 状态当作生成内容质量。
- 旧图谱内容分块的向量检索仍最多按分块顺序载入20,000行再评分，向量未记录模型空间身份；这与固定版本原文索引分开。旧 /api/v1/galaxy GET目前走只读兼容snapshot并返回真实总量/coverage/truncation，不应当作可完整翻页的新接口，也不应假定其重算领域。新星图读取统一走 /api/v1/galaxy/* snapshot API；规模与排名承诺只看方案中的真实HTTP/浏览器门槛。

以上是当前源码行为与限制，不代表规模验收完成。优化顺序和当前需求状态只见[统一重构方案第14.4与第15节](UNIFIED_REDESIGN_PLAN.md)。

### 概念对齐、待审核与合并维护

概念候选读取位于[`concept_repo.py`](../app/memory/repos/concept_repo.py)，对齐策略位于[`concept_alignment.py`](../app/services/concept_alignment.py)。候选按稳定ID返回且有界；同名候选、未验证的向量线索或无法核实的定义应进入独立待审核记录，不得因候选顺序或mention_count默认合并。精确别名只有在提及定义和候选summary均非空、空白规范化后完全一致时才构成自动绑定依据；选定候选还要在同一写事务中核对canonical_label、summary与domain_id快照。待审核记录的candidate IDs、原因及语义/payload标识是审计输入，不应以覆盖旧记录来“刷新”新的判断。

`concept_alignment.py`的消费路径对持久化数值异常作防御：snapshot/top候选读取拒绝非有限、零范数或溢出范数向量及维度不一致；无效query返回空结果，缓存向量与最终分数也做有限性检查。该处理不写数据库、不删除概念或alias，也不修复旧blob；仓储写入口的数值校验不在本次范围，静态检查显示仍可能接受异常数值。两项固定向量合成SQLite selector在一次既有资源guard下2/2通过、31个源码pin匹配；仅覆盖选定消费路径，不代表全资料库排序、真实语义质量、性能或N05通过。[数值边界限定证据（SHA-256 62A8389819994FF7076604F510F9737A41E02E9D09625E4D2B35571BDAF39033）](evidence/concept-candidate-numeric-2026-10-24.json)

跨图概念链接候选采用 `alignment-concept-links/v2`：准备阶段按稳定 `concept_id` 读取规范标签与完整summary，以完整表示计算向量；summary为空时不生成语义向量，只保留待审核的词法线索。每个端点保存独立的表示SHA-256，提交时在同一写事务内重读定义并比较摘要；定义改变、改名或删除均拒绝写入，旧v1或缺失/畸形摘要的prepared payload fail closed，不自动升级或重新编码。选定的四项隔离合同以受控fake encoder通过，不是实际语义质量或所有消费者验收，见[概念表示CAS证据](evidence/concept-link-representation-2026-10-24.json)。代码fingerprint变化使旧checkpoint输入不匹配时，系统只追加新的 `needs_review` 冲突记录；原 `running` 行与工作负载保持，不会被自动消费或重算。此兼容行为为静态边界记录，本轮未重跑Stage 4恢复运行。

多稳定ID仍按[统一方案](UNIFIED_REDESIGN_PLAN.md)§14.4.6分包实施。当前`create_concept`默认仅在label/alias候选唯一且两边定义非空、空白规范化后完全一致时复用；显式ID重试还校验label、原始summary与domain，不静默换ID。`distinct_meaning`须有明确意图和非空定义才可创建独立ID；审核resolve的显式create API路径及配套审核UI源码已实现并经主审、独立审查静态通过。绑定75个源码pins的TypeScript步骤通过一次；后续两次Vite尝试失败，原六文件静态bundle已恢复并核验，未运行浏览器，审核UI构建仍未验收，详见下方构建记录；`find_concept_by_alias`遇到多个稳定ID会抛`GeneratedAlignmentConflict`，不会取首项。`init_db`现以`BEGIN IMMEDIATE`保护旧索引转换和DDL失败回滚，并创建普通NOCASE/ID lookup索引；本迁移未在用户库执行。回滚仍须配对匹配代码与隔离数据库快照，不得自动删除或合并同名概念。

对外合并接口位于[`concepts.py`](../app/web/routers/concepts.py)与[`concept_merge_repo.py`](../app/memory/repos/concept_merge_repo.py)：先调用只读`POST /api/v1/concepts/merge/preview`取得`preview_token`，再将该token提交给`POST /api/v1/concepts/merge`。原先只提交winner/loser的HTTP请求现在不兼容；预览后身份或引用变化、关系唯一键冲突都应显式返回409。完成的merge由`POST /api/v1/concepts/merges/{merge_id}/undo`按受影响后状态执行CAS；有后续编辑时拒绝覆盖并返回409，缺少可逆快照的历史merge不可假装撤销。合并遇到`concept_alignment_reviews.candidate_ids_json`仍引用loser的待审核行时，会把state置为`needs_refresh`并更新updated_at，但保留candidate IDs与payload SHA作为历史身份；该状态不是人工已确认/拒绝，undo只在相关行未被后续改动时还原before状态。

2026-10-23的同名多稳定ID增量分包受限接受：第1包基础身份/仓储6项与merge-consumer 3项分次通过，不合并为9/9；v2 undo隔离无关同名ID并在安全边界恢复原loser，winner变化时冲突且不恢复loser。旧merge hash兼容仅覆盖合成的无marker策略快照及旧算法静态保持，不是历史生产audit回放；未知或未来identity policy fail closed。见[基础身份/仓储证据](evidence/concept-identity-2026-10-23.json)与[merge identity证据](evidence/concept-merge-identity-2026-10-23.json)（SHA-256 69B987C2EB4EA880060F403DBA49D7D73E5F37B6AFAC3F8ABF68E4FD739D10D9）。第2包显式审核create动作在fresh合成SQLite仓储/schema范围5项一次5/5通过，见[审核创建证据](evidence/concept-review-creation-2026-10-23.json) SHA-256 DD2618DAF6AA78C56CEE47C91C13721858F7BA764889FE4CDF696917D179394B；结果不证明真实HTTP/API、审核UI、浏览器、历史生产审计回放或全链路多ID迁移。第3包审核create用户端源码已实现并经主审及独立审查静态通过。三次受限TypeScript运行均以exit 134结束，诊断分别为MarkCompact young object promotion、ineffective mark-compacts和Zone Allocation failed；产品TypeScript错误未建立。Vite未运行、browser操作0、测试0，默认静态bundle未更新，仍待build/browser验收。见[create UI未完成摘要](evidence/concept-review-create-ui-2026-10-23.json) SHA-256 547F52AFCCD14A4A0CE35E4018819D3558F23A7ECF704C4A2910C0ECB8CCC578；三次guard Job均清空、源码前后hash一致。

用户端待审核入口由[`ConceptAlignmentReviews.tsx`](../frontend/src/study-ui/components/ConceptAlignmentReviews.tsx)及配套CSS实现，并从[`Galaxy.tsx`](../frontend/src/study-ui/scenes/Galaxy.tsx)的Galaxy工具区打开；契约类型与请求适配分别在[`types.ts`](../frontend/src/types.ts)和[`api.ts`](../frontend/src/api.ts)。它是独立模态，不直接更改源节点。列表`GET /api/v1/concept-alignment-reviews`默认只返回`pending`与`needs_refresh`，`limit`范围为1–50（默认50），用稳定`after_id`续页；可用`graph_id`及`state`筛选，状态还包括`confirmed`、`rejected`和`superseded`。详情`GET /api/v1/concept-alignment-reviews/{review_id}`返回源节点语义摘要、候选稳定ID、当前审核状态、`can_confirm`/`can_reject`、阻断原因和`preview_token`。确认必须由用户明确选择本条记录`candidate_ids`内且仍可用的`candidate_concept_id`；拒绝的target必须省略或为null。action=create使用独立的create_preview_token，普通preview_token不能授权创建；详情通过can_create、create_blocked_reason和create_preview展示规范标签、完整note.strip()摘要、null领域和当前同名alias候选，source中仍保留原始label/note及concept_id。定义为空、候选缺失、原候选或当前同名候选达到51项，或记录原因含overflow时阻止创建；源变化、记录不可操作或已有绑定/决策时也阻止创建。确认创建后，概念、alias、source node绑定、new_concept=1 ledger、带created_concept_id的decision、review confirmed状态及同语义peer supersede在一个BEGIN IMMEDIATE事务内提交；响应的candidate ID为null。相同review/action/token重试只有在创建概念、源绑定及唯一ledger仍匹配时幂等返回；任何不一致冲突，写入中途失败则整笔回滚。此路径不调用模型。create仓储/schema合同5/5仅为限定接受，不表示HTTP或UI通过。

2026-10-24显式审核 `action=create` 的 HTTP 路径有三项限定合同受限通过：详情→创建→详情保留新概念ID；禁止 create 携带候选ID时返回422且不进入resolver/写入；预览后源变化返回409且不绑定。测试使用 [专用HTTP合同](../tests/test_concept_review_creation_http.py) 与固定源码 pins 的 [runner](../.scratch/concept-review-create-http-2026-10-24/runner.py)，只装配选定的生产 concepts 路由/schema，并复用 `server.py` 中 `ApiError` 与 `RequestValidationError` 两个嵌套处理器函数体；使用合成SQLite和ASGITransport，不导入完整server、不启动app lifespan或TCP服务。普通 `unittest discover` 在应用导入前会因marker触发 `SkipTest`，这不是通过证据。范围不含完整API装配、真实浏览器/UI、用户数据库、模型/provider或N05/Stage 3/Stage 6整体验收。摘要与raw归档见[HTTP限定证据](evidence/concept-review-create-http-2026-10-24.json)。

生产 [`server.py`](../app/web/server.py) 的 `RequestValidationError` 处理器以 `detail=jsonable_encoder(exc.errors())` 返回422；它也处理Pydantic模型校验错误的 `ctx.error` 值，防止未经编码的异常对象进入 `JSONResponse`。原处理器可能序列化失败只是静态识别的风险，未有修复前运行复现；本次实际3项测试只证明修复后选定create校验路径返回422。后续浏览器夹具须使用同样编码；live夹具 [`fixture_server.py`](../.scratch/concept-review-create-browser-2026-10-23/fixture_server.py) 的对应修正仅经静态复核，不构成浏览器通过，也不改写旧恢复准备摘要中的历史hash。

#### 审核创建 UI 的后续构建与浏览器夹具

原[恢复准备摘要](evidence/concept-review-create-resume-preparation-2026-10-23.json)记录的是10月23日的`--check-only`资源预检及旧resume/浏览器夹具入口，属历史材料；其归档README只供审阅，`docs/evidence/raw`里的脚本不能直接运行。旧resume的`--typescript`与`--vite`步骤及其输出均已消耗。

2026-10-24授权构建结果：TypeScript在75个源码pins下通过一次（29.443s；guard 29.326s）。首次Vite在`--jitless`下因`WebAssembly`未定义而于启动时报错（3.293s）。另获准的Vite-only入口只移除`--jitless`、保留其它Node参数；它完成918个模块转换及render chunks后，esbuild Go报`VirtualAlloc` 704512、errno 1455，child/wrapper exit 1（runner 11.446s；guard 11.327s）。这证明本次出现内存分配失败，不足以把原因单独归结为512 MiB Job限额或物理RAM。[原综合构建摘要](evidence/concept-review-create-ui-build-2026-10-24.json)与[Vite-only摘要](evidence/concept-review-create-ui-vite-only-2026-10-24.json)分别记录两次尝试。

该失败没有配套的Job峰值或系统commit时间序列，原因仍未知。Windows `PhysicalAvailable`（可复用物理页）与 `CommitTotal`/`CommitLimit`（系统commit统计）不是同一指标；Job Object还有独立的限制配置，参见Microsoft [`PERFORMANCE_INFORMATION`](https://learn.microsoft.com/en-us/windows/win32/api/psapi/ns-psapi-performance_information)、[`JOBOBJECT_BASIC_LIMIT_INFORMATION`](https://learn.microsoft.com/en-us/windows/win32/api/winnt/ns-winnt-jobobject_basic_limit_information)与[`JOBOBJECT_EXTENDED_LIMIT_INFORMATION`](https://learn.microsoft.com/en-us/windows/win32/api/winnt/ns-winnt-jobobject_extended_limit_information)。Go GC指南也说明运行时内存软限制不保证峰值上界，收紧GC可能增加CPU开销（[Go GC guide](https://go.dev/doc/gc-guide)）；此前未应用Go或Node调参；10月25日新入口已获一次用户授权，但只在resources_not_ready资源预检阶段中止，真实内存观测与Vite均未启动；任何后续Vite仍需单独授权执行，见下文。现有守卫与资源限额保持不变。

失败后静态输出目录为空；旧六文件静态bundle已恢复，并经主代理按字节hash和size核验。没有候选或已接受构建manifest，也没有运行浏览器；当前静态包仍是旧bundle，TypeScript通过不等于审核UI已构建或验收。旧resume入口与新增Vite-only入口均已用完，保留所有结果，禁止删除结果、强制重跑或复用旧输出。未来若75个输入pins仍一致，可重新核验并复用已通过的TypeScript结果，不重复类型检查；源码变化时需单独准备TypeScript步骤。任何未来Vite构建都须使用新的attempt标识和输出路径，重新审查源码与资源方案，并取得单独用户授权；“继续”不隐含新的构建许可。

2026-10-25只新增了隔离诊断副本与one-shot准备入口，经主审和独立审查。原资源守卫下两个fake诊断selector受限通过（2/2）；`run.py`仅做语法编译，没有导入或执行。检查使用fake PSAPI/Job查询与fake child，未调用新诊断守卫的真实WinAPI；也未运行新Vite、浏览器、恢复演练或生成候选manifest。先前TypeScript的75个输入pins仍匹配，旧六文件静态包与备份/current目录对照6/6一致；只有pins仍完全匹配时才复用TypeScript结果，不重复运行。未来Vite依然需要新的用户授权；精确资源边界见[统一方案第15节](UNIFIED_REDESIGN_PLAN.md)。若获准后构建失败，只在child退出、守卫清空和cleanup证据一致时恢复原静态包；证据不一致或出现额外文件时保留所有内容并标记恢复未完成，不删除额外文件。[本轮诊断准备摘要（SHA-256 9D4053A89185BDB47C4ED9A355DA10B9861B3F8B61B28515AB9D8420E573230D）](evidence/concept-review-create-ui-retry-preparation-2026-10-25.json)

2026-10-25用户授权的一次性入口因available-memory预检未达门槛而中止，未启动新guard、Vite或TSC，也未运行测试/浏览器。这是resources_not_ready预检中止，不是Vite构建失败；入口结果已封存，不重跑。原六文件静态包未改变且与备份匹配，无需恢复；没有候选manifest，也未调整守卫、系统设置或防火墙。详细边界和本次资源记录见[唯一方案第15节](UNIFIED_REDESIGN_PLAN.md)及[Vite预检摘要（SHA-256 303E5EF52B795B03F9EF71A31061EE49D7110CAE30C2FFF6A202682381481372）](evidence/concept-review-create-ui-vite-preflight-2026-10-25.json)。

2026-10-26 attempt-3受管Vite-only构建成功，六项静态产物及provenance来源链经主审与独立审查限定接受（[摘要](evidence/concept-review-create-ui-vite-attempt-3-2026-10-26.json) SHA-256 5D1E37F4FC46335ED1067E485E1A2C8CED6334BAFE4BCDE61FCEBC8493676EDA）；本次一次授权已用尽，未重跑全应用TSC/业务测试，也未作浏览器/UI验收。下一次构建入口须以届时已接受的当前产物另设恢复基线；旧六文件备份只对应其构建前历史版本。
2026-10-26审核创建UI受管入口两次均在UI操作前失败：入口语法错误已作harness-only修正并通过AST解析，随后Edge DevTools启动被拒。Fixture正常退出/读回/数据库清理只证明合成夹具，不算UI验收；Edge启动报告仍有两个owned process，外层guard清空不证明profile已删除。当前记为受管Edge启动兼容性阻塞，不把它归因于产品UI或盲目重试；公开Chromium/Microsoft材料仅是候选解释，未确认本机Edge原因。见[UI尝试摘要](evidence/concept-review-create-ui-browser-2026-10-26.json)。
CfT离线解压只准备了便携浏览器候选，不代表UI验收；归档包本地SHA是来源记录，不是官方checksum。继续使用原4 GiB预检和资源守卫；启动异常暂按环境/浏览器诊断处理，不推断产品缺陷、OOM或宿主根因，等待普通PowerShell对比后再决定。见[CfT UI摘要](evidence/concept-review-create-ui-browser-cft-2026-10-26.json)。

详情中的候选名称、定义和领域来自当前概念记录，不是生成待审核项时的历史定义快照。待审核行保留候选ID及其payload/语义摘要用于身份与一致性检查，但界面不能据此声称展示了当时的candidate definition；候选被改动或删除后必须重新读取当前详情，不能用旧文案推断原意。向量相似度当前只用于检索候选线索：历史概念向量没有可核验的embedding-space身份，匹配内部将vector score标为`unverified`且space为`unknown`，不可单凭分数自动绑定或宣称跨模型语义相同。新概念向量身份与表示文本构造位于[`concept_embeddings.py`](../app/services/concept_embeddings.py)：规范化空间身份包含provider、model、actual_dim、preprocess_fingerprint与normalized；存在verified_revision时才标为verified，否则必须有session_nonce并仅形成runtime identity，不能据此跨进程或重启比较。存储的`embedding_space`须与`embedding_text_sha256`共同对应当前canonical label/summary表示。自动reinforce以聚合后的表示重新编码；若手工更新选择保留旧BLOB，旧`embedding_text_sha256`与新表示失配时该向量不参与候选比较，后续重新编码后才恢复可用。`encode_concept_representations`批量调用`embed_texts_detailed(..., semantic_only=True)`；该参数明确禁止ngram降级。若真实语义provider不可用、维度/空间身份缺失或批量结果不完整，应返回空向量/不可用身份，不能把ngram字符向量当语义向量。相同维度不代表相同空间，legacy无空间字段的向量不参与已验证空间的语义比较。模型消歧若要绑定，必须返回候选集合内唯一且明确的稳定ID；精确别名自动绑定仍要求提及说明和候选summary均非空，并在空白规范化后完全相同。仅凭候选歧义、定义缺失/不一致、未验证向量线索或无效模型选择时，记录仍待审核；不按候选顺序或mention_count猜选。

`POST /api/v1/concept-alignment-reviews/{review_id}/resolve`必须携带详情预览的64个小写十六进制字符`preview_token`。它绑定本次读取的源语义、候选当前内容、审核状态和既有关联；确认在SQLite写事务内再次核对源节点与候选的`canonical_label`、`summary`、`domain_id`，再写关联账本、审核状态与决定记录，并保留已有候选embedding。相同action、target、token的原样重放仅在当前source仍匹配且节点绑定/ledger与决定记录仍一致时幂等；token过期、来源/候选改变、候选缺失、已有不同决定或当前关联状态冲突返回结构化409，未找到记录返回404，参数错误由422拒绝。客户端遇到409须读回详情并让用户重新核对，不能自动换token或重发；网络中断或5xx先用GET读回确认结果，确认仍待处理后才允许用户按相同action/target/token显式重试。写入已确认但星图快照刷新失败时，只重试读取/刷新，不重复提交决定。

拒绝只记录决定，不删除源节点或候选概念；同一graph/node/policy/semantic下其它活动待审项会标记为`superseded`。相同来源语义与策略已有拒绝时，后续对齐把它视为最终拒绝，不重新生成待审项或自动绑定。来源语义改变后，只有重新运行对齐并在可信的新pending/绑定写事务成功时，旧active review才会一并标为`superseded`；只编辑源节点而未重新对齐时，旧review仍因`source_changed`被阻止，不会自动清理。`needs_refresh`不能确认；来源仍匹配且未绑定、无账本/重复拒绝时才可拒绝。关闭或卸载模态会使旧列表/详情响应失效；UI更新同时核验会话和review身份，当前提交期间阻止重复操作和Escape/关闭，避免迟到响应污染新会话。阶段验收状态仍以[唯一方案第15节](UNIFIED_REDESIGN_PLAN.md)为准。

本轮待审核闭环的验收边界见[后端汇总](evidence/stage6-alignment-reviews-backend-2026-10-08.json)（SHA-256 AA20C885F7C124619AE608F19F91E7978A1E2F52B4AB465B29187A25F53D4D53）：confirm、列表/详情、stale-preview与reject由4个独立attempt分别对1个selector验证通过，不合并为单次4/4。汇总保留permission/loader/setup/timeout/helper-assertion失败尝试；这些记录不能被覆盖，也不应一概解释为产品失败。隔离运行关闭dotenv、清空provider keys、使用ngram并阻断非loopback/provider连接；没有网络attempt计数，因此不声称0次外部尝试。已通过运行的owned TEMP已清理。前端默认构建结果见[构建报告](evidence/concept-alignment-reviews-ui-build-2026-10-08-attempt-3.json)（SHA-256 37A472FE385F08D2AAE7B60B2B01533842AC758EC8143ADD81FB3A46ACAC84EB）和[构建输出manifest](evidence/raw/concept-alignment-reviews-ui-build-2026-10-08-attempt-3/build-output-manifest.json)（SHA-256 D0B29CD8897328D226A8986BB40EB1B44D58751C76BB2C5FD5E409E31A6CF14D）；[浏览器覆盖汇总](evidence/stage6-alignment-reviews-browser-2026-10-08.json)（SHA-256 BC0973A7B4D4BDA824609DEA28A8FDB14B4D45F1C4696729192388AFD06E73DA）显示：confirm/reject/409主要路径按分次覆盖限定接受，不是单次完整flow。run1 cursor gate失败；run2总体失败于stale UI gate，但其cursor/list、close/reopen后B仍选中、busy Escape、confirm 200/GET confirmed及DB mention_count=2/ledger=1/audit=1、reject 200/GET rejected且源unbound/ledger=0/audit=1的正向子步骤保留；释放迟到A响应触发RuntimeError，不能声称late-body reducer安全。run2实际POST 409、GET 200和SQLite无写已确认；run3 stale-only验证最终notice、radio清空、notbusy/disabled及pending/unbound/no decision/ledger/audit，22 pins无变化、复用build bundle的JS/CSS hashes匹配且Edge/profile清理完成。run3 wrapper child exit=null、报告读取unreadable、外层exit 1；JSON独立报告5项gates passed，不能写作命令exit 0。证据范围限Microsoft Edge单视口1440×1000、每次fresh synthetic SQLite与本地服务，复用已接受bundle；0 model calls、dotenv disabled、provider keys blank、ngram，browser日志未见外部请求且非loopback/provider guard计数为0。没有单次完整flow结果只是覆盖证据限制，不应为此重跑已接受路径；late-body reducer及更广UI/设备/恢复行为仍未覆盖。

概念embedding隔离合同的最新汇总见[summary](evidence/stage6-concept-embeddings-2026-10-08.json)（SHA-256 7DA34FB5507233052442233AD7CD12436840BE073A67C212627F043CC8468BD8）。5个唯一用例分attempt2的3项和attempt3的2项接受；这不是一次5/5，也没有真实语义模型/质量结论。真实1k语义诊断attempt2安全暂停在首个查询前，无Recall/P95样本；不要把它写成质量失败或通过。checkpoint 14194上的[late-body与load-more有限浏览器summary](evidence/stage6-minimal-functionality-2026-10-08.json)（SHA-256 7215AD05C64D5F170810CC099E027CD9636139BD3CB1EAB991972CEA04B852EA）不绑定当前concept schema，也不是触摸或规模验收。
v3.74单次调用exact-text dedup限定合同见[summary](evidence/concept-embedding-dedup-2026-10-23.json)（SHA-256 25B7EF2FC8263FE662FAAFFBD21021AF2D8470801D5670389BE672294326E8A1）：mock encoder下4个唯一selector一次4/4；完整表示文本稳定去重后只编码unique文本，再按原顺序映射为独立ConceptVector并保留逐项文本SHA。此结果不代表真实模型质量、HTTP/SQLite或规模验收，N05与Stage 3/6仍partial。

本轮限定的普通alignment异常传播路径会将已观察到的pending摘要放入Job的error result：`pending_count=null`，另带`pending_observed_count`和`pending_completeness=partial|unknown`，失败摘要独立于done phase receipts。普通成功builder以及旧/缺失receipt的兼容默认行为没有改变；因此旧响应里的`0`或空列表仍不能证明持久待审核记录不存在。本轮证据分两次运行： [attempt 1摘要](evidence/stage6-pending-receipt-2026-10-08-attempt-1.json)有4项、2通过/2因测试夹具使用保存前node ID而失败；修正为读回实际保存ID后，[attempt 2摘要](evidence/stage6-pending-receipt-2026-10-08-attempt-2.json)只重跑这2项并2/2通过。分次覆盖不能称为一次4/4。hard-kill/历史缺失receipt恢复、非alignment phase错误汇总及相关router端到端行为仍未覆盖；阶段状态和其余范围以[统一方案第15节](UNIFIED_REDESIGN_PLAN.md)为准。首个概念安全包先前的分次摘要见[首例诊断](evidence/concept-stage3-first-case-diagnostic-2026-10-08.json)与[其余15项](evidence/concept-stage3-safety-remaining-2026-10-08.json)。

v3.66普通后处理失败传播边界：generation_postprocess.py、generation_result.py与graphs.py将memory/auto_link/quiz普通后处理异常中已知的pending摘要随JobPartialFailure持久到error终态结果。有限专项同一attempt 3/3通过：memory和quiz路径以fresh SQLite读回Job结果与已有done receipts；第三项通过stub生成器/stream实际调用generate_graph和_graph_generation_runner_factory(...)(None)验证函数入口字段转发，未覆盖HTTP。auto_link仅静态审核。结果中的pending_count=null表示总量未知；pending_observed_count只数已观察条目，pending_completeness为partial或unknown。postprocess_failures.status='failed'描述本次失败事件，不代表phase表状态；持久phase及resume校验仍是checkpoint权威。旧/缺失receipt的兼容0或[]不能证明无pending。历史缺失receipt、checkpoint needs_review、hard-kill、auto_link运行注入及router HTTP端到端仍待验收；不重跑此前已接受的alignment专项。证据见[专项summary](evidence/stage6-postprocess-pending-2026-10-08-attempt-1.json)（SHA-256 2C3B711A44845C211A8A6298A5F2B15F0DA29323FE844C0C044DA3C4C502DA66）、[post-run review](evidence/stage6-postprocess-pending-2026-10-08-attempt-1-post-run-review.json)（SHA-256 3B828C1ECA179F71DEAD72FD5D2CD888D6CA8594F254DF4030596B74BBCEC1CD）。本轮直接PowerShell命令exit 0，备用supervisor未运行；F:\python定位warning保留在outer record，origin unknown且未追因。

Wrapper验证只运行了合成诊断脚本：4个child场景outer code为0/7/1/1，baseline未复现原浏览器的child exit=null/报告不可读，根因未知，因此不能宣称原问题已修复。该结果见[wrapper summary](evidence/stage6-wrapper-check-2026-10-08.json)（SHA-256 1F4CD87FD524ADF09CBE6059FDC3BFAC7870A9B5330E66A500A9802EEBECCE4A）；未重跑产品浏览器路径。
### 星图快照、分页、Worker与领域任务维护

运行入口：frontend/src/main.tsx挂载study-ui/app/App.tsx；Galaxy、CommandPalette、Review和Report经study-ui/integration/galaxySnapshot.ts及galaxySnapshotStore.ts共享可释放的snapshot store，不依赖全局不可释放Provider。传输与请求协调位于frontend/src/study-ui/scenes/galaxy/snapshot-broker.ts，统一HTTP适配在frontend/src/api.ts、字段定义在frontend/src/types.ts。Galaxy场景通过layout-controller.ts调用layout.worker.ts，再由engine.ts增量更新Canvas。不要从旧frontend/src/App.tsx判断当前页面是否接线；先沿main.tsx导入确认。

新星图服务入口是[app/web/routers/galaxy.py](../app/web/routers/galaxy.py)，核心读逻辑在[galaxy_snapshot.py](../app/services/galaxy_snapshot.py)及app/memory/repos/galaxy_snapshot_repo.py。GET /api/v1/galaxy/overview创建当前快照；响应中的token位于data.snapshot.token，后续/concepts、/links、/search、/focus、/path、/concepts/{id}和/links/{id}/source-evidence请求都用snapshot_token参数携带该值，返回ok/data/error包。token是签名的短期乐观快照，不保存历史数据库副本；游标绑定快照与排序身份。当token或cursor过期、跨库，或底层数据/语义/领域输入修订变化时返回409；缺失ID返回404，非法查询返回422。页上限是500 concepts/1500 links；cursor续页按ID升序。响应coverage和budget的incomplete要原样呈现，不能把当前页当作全库；evidence的exact与no_exact_evidence也保留。全库alias search、focus和path由服务端读取，不要拿当前加载数组代替搜索或路径。

Legacy /api/v1/galaxy与/api/v1/experience/overview仅保留兼容响应，必须检查真实total、coverage和truncation；旧GET不应承担重算领域或无限加载。新消费者不要退回legacy全集读取。详细DTO、cursor和行为以[唯一方案§14.4.3](UNIFIED_REDESIGN_PLAN.md)为准；范围状态和退出门槛只见[唯一方案§14.4.5及§15](UNIFIED_REDESIGN_PLAN.md)。

前端GalaxySnapshotStore的2000 concepts、64 pinned identities、6000 links是客户端活动缓存上限，不是服务端数据上限。详情、搜索和focus pin只维持有界活动集；分页须由用户操作继续，不自动拉全库。刷新或409会切换snapshot代并丢弃迟到旧响应；CommandPalette在新snapshot token ready后为当前非空query最多自动恢复一次，二次失效显示手动重试入口。场景订阅按lease释放，最后一个consumer退出时取消请求并销毁store。Engine对数据增量调用updateData，结构身份与相机身份分开；mastery-only变化不重做结构布局，结构/领域分组变更才发Worker布局请求。卸载时终止Worker、停止RAF并释放监听器；Worker错误必须表现为可见有限降级，不伪装布局成功。阶段验收结果与运行历史只见统一方案§15及对应evidence文件。

真实浏览器验收应先重置到目标路由并确认前序对话框、列表或其他遮罩已关闭；对要点击的目标记录可见性、滚动位置/视口、实际命中元素与命中区域，再核对请求是否发出、响应状态及业务结果读回。异步轮询期间要持续pump CDP事件；浏览器CDP请求与Python HTTP helper观测是不同来源，汇总时应保留source。Python receiver记录的是事件被pump/接收的时钟，不是browser request start；跨时钟不可直接比较，须使用同一browser时间轴上的requestWillBeSent、response和loadingFinished数据。每条关键请求保留requestId、method、实际path、status及loadingFinished/encoded length；derived matcher为空不否定raw CDP记录。构造endpoint时核对prefix：API_PREFIX=/api/v1/galaxy已经包含/galaxy，搜索只追加/search，避免重复路径。搜索用例需确认query A响应与UI状态后再执行query B即时Enter并核验最终选择；测试若在B之前终止，B、ResourceTiming顺序和竞态均保持unknown。POST 202只证明接收/排队，需继续轮询GET并读回终态持久结果，才能判断CAS或写入。Canvas/按需绘制用例须先断言Galaxy路由与Canvas就绪，并采集实际draw事件；timer归属须绑定创建调用栈、唯一source/AST归属及实际加载bundle SHA-256；缺少这些绑定时结论保持unknown。多轮帧门槛应逐轮记录动作、候选数、实际draw样本和完整时长；候选为0表示该轮无可用样本、原因待查，不能直接归因产品或harness故障，也不能用一轮成功代替全部规定轮次。隐藏页停绘用例应在新tab创建且确认document.hidden后读取draw基线，再记录至少10秒的visibilitychange/Target生命周期及前后计数；Target.closeTarget与恢复可见性放finally，并在断言前落盘。

Stage 5基础功能limited exit与Stage 6完整规模/性能验收范围不同，不得互相替代。v6/v7已执行targeted `--functional-only` selectors；每次只证明所选case，不代表完整套件或Stage 6门槛。操作可访问列表前确认它已打开且输入框可见可用；若前序步骤关闭了列表，先重开并等待，再清空或搜索。Canvas候选点只表示几何位置，点击前用`elementFromPoint`核对实际命中确为Canvas；记录并跳过被`.galaxy-tools`等正常浮层遮挡的点，在有界候选中继续尝试。无有效候选时记录为harness setup失败/零测量样本，不将其写成产品帧性能失败，也不能用零样本宣称性能通过。

按用户要求不重复已接受路径。v3.61 Stage 5 basic limited exit按v5/v6/v7分次证据的覆盖映射通过：v5的8个成功case之外，A/B race是其失败第4 case中已通过的前缀；v6单独通过列表重开/清空、500 concepts/1000 links页面数据、节点与关系曲线点选，详见[v6 summary](evidence/raw/galaxy-stage5-browser-acceptance-2026-10-07/attempt-v6-g5a-glu10dpj/summary.json)与[v6 manifest](evidence/raw/galaxy-stage5-browser-acceptance-2026-10-07/attempt-v6-g5a-glu10dpj/manifest.json)；v7 camera-only case单独通过保存相机与overview-reset。禁止把不同attempt的case数相加并称为单次10/10。v6的列表页面已显示500概念/1000关系，但load-more按钮点击计数为0，不声称该按钮实测；用户级load-more操作留Stage 6。v6相机断言曾因保存坐标delta=0报错，不能仅凭该次归因产品故障；v7另一次实际通过已补足本轮camera/reset功能覆盖。v7单次CDP移动26×12屏幕像素后保存world delta约(-1298.3454,-607.0308)，只证明该次会话保存/重置路径；不代表自然手势惯性、长期无漂移或连续帧P95。其80 browser RAF reset是有限功能回归，不能外推性能门槛。v7未build，复用已核验v5六文件tree SHA-256 5F6D67B82F8E853A526745AC61D7D878B3215928306F697FA22B9B0F02B3209C，三项served asset SHA均匹配且197 source pins mismatch=0；不可变归档已接受：[summary](evidence/raw/galaxy-stage5-browser-acceptance-2026-10-07/attempt-v7-g5a-twwjnf0t/summary.json)（SHA-256 D4D333A7692006554742FD3CF81C63D2038682C175583C85FF6BB96FD082474D）、[manifest](evidence/raw/galaxy-stage5-browser-acceptance-2026-10-07/attempt-v7-g5a-twwjnf0t/archive-manifest.json)（SHA-256 49F3C134079670FC665BA01A5C80071F4E629C7740BF410D618DFFA9DB320F51）。Stage 6规模/正式性能、回答质量/语义检索、QA/排序和全局交付仍开放，N07/N11广义仍部分实现。

领域聚类只有用户显式操作才提交POST /api/v1/galaxy/domains/refresh?timeout_seconds=180（上限1800秒），页面进入、GET或刷新snapshot都不能隐式触发。202表示请求已入队；队列满/派发失败为503，不能显示成功。按GET /api/v1/galaxy/domains/refresh/{run_id}轮询；未知任务404。done是成功终态，之后刷新snapshot；created_at、started_at、finished_at是Unix epoch秒，snapshot as_of则是ISO UTC字符串。通用jobs queue当前是进程内调度，持久run行不是重启恢复队列；lease失效后显示interrupted/runtime_lease_expired，不自动重放，只有新的显式请求会生成新runtime身份。一次隔离集成压力记录观察到4个worker与64个pending同时占用，满队列持久化queue_full并返回503；该实测配置不是跨部署容量承诺。保持SQLite写事务有界，长事务可能阻塞30秒runtime lease的heartbeat；若重启后任务中断，先核对当前DATABASE_PATH和run状态，不手动改owner/lease字段。

兼容的 `POST /api/v1/domains/refresh` 由 [`domains.py`](../app/services/domains.py) 同步调用 `domain_refresh.capture_domain_input` → `compute_domain_plan` → `apply_domain_plan`；成功仍返回旧式 list，每行只有 `id`、`name`、`color`、`concept_count` 四键。输入变化或数据库身份/路径冲突由路由映射为 409。该适配器只刷新可生成域与未分配概念；manual 和历史 `owner_kind` 未知的域不参与，也不会按显示名猜测身份、自动补标或迁移历史域。新调用优先使用上面的 `/api/v1/galaxy/domains/refresh` 显式任务 API，并遵循其持久 run 状态与进程内 worker 边界。

2026-10-25对兼容同步 `POST /api/v1/domains/refresh` 的选定生产路由增加两个受管ASGI合同，合成SQLite中单次2/2受限通过（test 0.766s、runner 1.861s、guard 3.048s；exit 0、cleanup完成、35个源码pins mismatch=0）：200响应返回两个独立领域ID，与SQLite中同名不同ID概念的归属一致；compute后受控提交label/revision变化，真实apply抛`DomainInputChanged`并映射409，三表无半写。见[领域刷新HTTP限定证据（SHA-256 F479C81CE55A80CA401FD3018F208ED3502D95F9EC48BC11E047A7374EF3087E）](evidence/domain-refresh-http-identity-2026-10-25.json)。该切片不覆盖`DomainDatabaseMismatch`（仍仅静态复核）、`/api/v1/galaxy/domains/refresh`异步任务API、完整server/create_app/TCP服务、UI/设备、语义或规模验收；未重跑旧5项consumer或旧3项create HTTP selector，生产代码未改。

维护和回滚：只在经授权的fresh TEMP合成库上验收并使用其owned marker；不得以个人旧库、.env或既有5187服务验收。若将来对授权库执行schema升级，先备份同一时点的SQLite主库和source_objects/并验证可恢复性。代码回滚不能自动撤销数据库schema；未有单独迁移方案前不要手工删新增表/metadata，也不要用旧版本打开已升级库。stage状态和历史结果不写在本手册，统一回到方案§15和对应evidence文件。

### 生成任务的保存事实与恢复边界

- `source_versions.content_hash`绑定原件字节（有原件时），提取正文另按UTF-8正文计算SHA。验证时核对固定source/version归属、`parse_status=ready`和正文逐字一致；不要为了让两种hash相同而重写原件hash，也不要为恢复任务重新读取原件对象。
- 高层[`save_generated_graph`](../app/services/graph_generation.py#L1040)完整保存根图、声明章节、结构、分块和来源定位后，才由[`record_generation_saved`](../app/services/jobs.py#L190)写入含内容/身份摘要的持久core manifest（[`mark_core_saved`](../app/memory/repos/generation_phase_repo.py#L591)）。只看到root graph、局部结构或旧`save_completed`字段不足以推断核心保存完成。缺少或校验失败的marker进入人工核对；不要猜测/重建图、章节、chunk或span ID。
- 生成核心写入与后处理都通过同一SQLite连接核对捕获数据库路径、root/child不可变映射、attempt、owner/runtime、lease、取消/截止及核心成员资格（[`generation_write_guard.py`](../app/memory/repos/generation_write_guard.py)；[`assert_job_owner`](../app/memory/repos/generation_phase_repo.py#L801)）。在保存提交后，只允许对已核验manifest声明的阶段走显式[`post_save`恢复入口](../app/web/routers/graphs.py#L564)；payload过期后按manifest保留的`auto_link`选项执行，不能改变用户当时的选择。
- 每个阶段先校验稳定输入摘要，再用[`begin_phase`](../app/memory/repos/generation_phase_repo.py#L1033)读取和验证checkpoint；checkpoint是write-once安全JSON，含版本和`work_sha256`。相同工作内容可幂等重放，摘要冲突或工件损坏应停在`needs_review`，不得覆盖原工件。失败或新attempt可保留已验证checkpoint，完成阶段不能再写checkpoint。
- 后处理按副作用边界恢复：alignment的mention计数逐项短事务提交，不是整阶段原子；memory snapshot使用稳定身份；auto-link以幂等ensure方式写入；quiz和review在同一事务创建/补齐，完成回执也与对应副作用同事务。公开job JSON不应带SQLite BLOB、embedding向量、provider对象、owner token或runtime私有字段。
- 队列满、TTL、取消、过期owner必须保留明确状态；队列满不能伪装已排队成功，超时/取消后的旧owner不得再提交。核心保存开始前的取消与提交在同一任务锁下裁定；完整核心保存后通过显式post-save续跑恢复。外部模型调用与本地checkpoint不是同一事务，进程在请求前后崩溃时无法保证费用exactly-once；候选在首次持久checkpoint前也可能随输入变化而重新计算。
- 持久生成的初始路径与显式`post_save`续跑共用后处理dispatcher；可信core marker写入后，已保存图可在任务仍运行、阶段回执未完成时读回。只有计划内阶段均有可信完成回执才表示任务完整完成；core_saved不能代替全部阶段完成。
- job GET不清理过期payload，但会在SQLite事务中核验租约/截止时间，并在必要时持久化过期终态；它不会自动重新入队。payload TTL清理由`create_job`/`create_retry`生命周期触发，不是定时清理，也不保证精确24小时触发。续跑提交结果丢失、超时或响应体无效时，用同一`request_id`重新GET核对，不盲目再POST；明确409保留已保存图身份，只有用户发起新的明确意图才使用新request ID。
- 旧chunk/span的偏移精度问题仍未修复；不要把某条引用范围通过core manifest哈希描述成已逐字定位正确。Stage 4现行证据范围和未完成验收只见[统一重构方案](UNIFIED_REDESIGN_PLAN.md#144-资料检索生成与星图规模优化流程)及[限定证据摘要](evidence/generation-stage4-recovery-contracts-2026-10-03.json)。

## 运行数据与敏感边界

app/config.py 默认把 DATABASE_PATH 指向仓库内 data/learning_agent.db。资料对象目录 source_objects、上传临时目录 uploads 和 Vault 导入锁目录均从数据库所在目录派生。新试运行应先选一个全新的独立数据目录，再将 DATABASE_PATH 指向其中的数据库，并让数据库和对象目录保持成套。确认该目录由本项目本次创建且用途明确后，后续启动可复用；来源不明的已有目录不能当作隔离环境。

Web 服务启动时，app/web/server.py 的生命周期会调用 init_db() 和 reconcile_source_objects()。前者创建结构并执行兼容性列升级，后者会扫描对象目录并尝试恢复暂存原件。启动服务本身因此可能改变数据库或本地原件目录。当前明确禁止读取、预览、导出、迁移、恢复或用用户旧资料库影响实现；不要以“只启动看看”为由把 DATABASE_PATH 指向旧库。资料库操作只在用户明确允许的隔离副本或合成夹具上进行。

其他边界：

- 根目录 .env 保存本机配置和密钥，不提交到 Git。浏览器包不得包含任何服务端密钥。
- 自定义模型凭据以加密形式存入数据库，解密需要环境变量 MODEL_VAULT_KEY。数据库备份若含此配置，要同时保存其密钥；失去密钥时不能恢复明文配置。
- SQLite 数据库与 source_objects 对象目录一起构成资料备份。复制或恢复其中一部分不等于完整恢复；备份/恢复按统一方案和项目规范在独立新目录核验。
- 原件字节、解析正文、来源版本与图谱引用是不同数据。使用稳定 source/version/locator 身份，不按名称猜测历史绑定，也不把“只存正文”写成“原件已保留”。
- 检查 Git 差异时关注 data、uploads、source_objects、日志、缓存、node_modules 和静态构建产物；只提交本轮授权的源码与文档。不要使用会把用户资料或环境文件一并加入的宽泛暂存命令。
- 服务绑定 127.0.0.1 且没有登录。保持本机使用；外部部署前需要另行设计身份验证、访问控制、密钥、限流和任务存储。

## 资料库联合备份与隔离恢复

备份工具读取当前进程配置中的 `DATABASE_PATH`，把 SQLite 在线快照、数据库引用的 `source_objects` 原件及 SHA-256 清单写入新目录。执行前确认该变量指向已授权的数据源；不要为了试运行或排障改指向用户旧资料库。示例路径需替换成实际可用、尚不存在的目录：

    $env:DATABASE_PATH = 'F:\Data\KnowNexus-sandbox\learning_agent.db'
    uv run python -m app.services.source_backup create F:\Backups\KnowNexus-sandbox
    uv run python -m app.services.source_backup restore F:\Backups\KnowNexus-sandbox F:\Restores\KnowNexus-verify

创建和恢复命令都拒绝覆盖已有目标。恢复会在全新目录内校验数据库、对象和散列；若要启动恢复副本，先把服务进程的 `DATABASE_PATH` 指向新目录中的数据库文件，其同级 `source_objects` 必须保留。隔离恢复只验证该副本，不会切换或回滚其他数据。

联合备份不会额外打包 `.env`、明文服务密钥或解密用的 `MODEL_VAULT_KEY`，但数据库快照可能含有加密模型配置。应在受控位置单独保管与数据库匹配的 `MODEL_VAULT_KEY`；没有原密钥无法解开既有密文。备份与恢复的项目验收边界见[项目规范第7.1节](PROJECT_STANDARDS.md#71-已有工程命令)。

## 改动时的维护边界

- 知识事实和来源证据优先于展示便利。节点、全局概念、资料版本、关系和视图状态有不同身份；关系需要真实端点、方向、类型、审核状态和证据。拒绝边不进入普通学习路径。
- 来源引用必须指向真正参与生成或回答的版本和片段。正文裁剪、跨块合并或问答范围变化时，同步校验 citation/locator，不能补入模型常识或只因名称相似而展示来源。
- 有副作用的 API 返回“成功”前应确认实际写入成功，并定义重复提交、重试和失败保留行为。SQLite 与文件对象不是单一原子事务；文件阶段状态和恢复逻辑需成对维护。
- 长任务必须区分排队、运行、成功、失败、取消和超时。当前前端的运行百分比有些来自实际事件估算，不能解释为剩余时间或 token 比例。失败重试建立新 attempt，旧响应不能覆盖当前材料、会话或页面意图。
- 组件切换或卸载要清理请求、计时器、监听器、Worker 与动画帧。静态和系统减少动效模式仍须保留操作反馈和最终状态。
- Canvas、图布局、动效和 DOM 页面状态应分开维护。视觉叠层不能变成第二套键盘/读屏交互；渲染失败应有保留数据和等价列表操作的路径。
- 前后端字段含义、标识和默认值必须一致。区分缺失、空集合、0 与 false；类型转换或默认值不能静默改变业务状态。
- 选用验证按项目规范第7节执行。隔离测试、mock、编译、桌面截图分别只证明其实际覆盖范围；它们不能互相替代，更不能证明用户旧库已安全迁移。

## 可复用的故障经验

- 短时夹具浏览器流程先预编译动作并以受限协调文件衔接READY，避免在有效窗口内编写脚本；保留原host、脚本状态与实际UI/HTTP/SQL观察分别评审。2026-10-28的分次范围见[概念审核UI摘要](evidence/concept-review-ui-completion-2026-10-28.json)。
- 内容评测在请求前持久化请求及模型、来源、提示词身份和恢复所需元数据；工具mock通过不等于真实内容质量通过。12份基线与新core离线重放的版本及请求匹配边界见[本轮生产评测摘要](evidence/n05-production-quality-2026-10-28.json)，旧工具快照见[质量工具摘要](evidence/quality-evaluation-tooling-2026-10-28.json)。
- 模型评测显式记录thinking模式：普通工厂不覆盖provider默认，`provider_default`传None；client请求温度不等于已证实生效值。中断续接先复用已完成响应，记录未知请求及可能重复计费，不把Job清空等同隔离目录已清理。 默认模式九份独立AI语义复核的逐ID汇总见[AI复核摘要](evidence/n05-default-review-2026-10-28/ai-review-summary.json)，生成快照与未知请求恢复边界见[生产评测摘要](evidence/n05-production-quality-2026-10-28.json)；收集中checkpoint不等于完成。
- 超时诊断应分开记录外层 wall-clock 上限与 HTTPX read timeout：DeepSeek 文档说明非流式响应等待期间可能连续返回空行；HTTPX 将 read timeout 定义为等待下一块响应数据的最长时间。这些语义不能证明 ke05/ke10 两条历史 unknown 请求实际收到保活，也不能判断其未知结果原因；不据此调整生产默认超时。[DeepSeek API 文档](https://api-docs.deepseek.com/quick_start/rate_limit/)；[HTTPX timeout 文档](https://www.python-httpx.org/advanced/timeouts/)

- 异步意图可能过期：地理定位返回期间用户可以选择其他城市，旧回调必须被忽略。类似地，快速切换资料、问答会话或图谱时，取消或丢弃不再属于当前意图的响应。
- 浏览器 requestAnimationFrame 返回值 0 是合法帧 ID；“无帧”应由 null 这类独立哨兵表示。静止界面应停止帧循环，后台、卸载和减少动效时释放资源。
- HashRouter 中以 #scene-root 形式编写的跳转链接可能被当成路由；原生滚动区也可能被页面滚轮接管。验证键盘跳转时检查 URL、当前页面、焦点和后续 Tab 顺序；嵌套滚动区明确由哪个容器持有滚动。
- 同一端点对可能同时存在旧邻接索引和带类型的显式关系。读取时避免把显式边再扩成一条泛化 related 边；保存、查询、审核和展示应使用同一关系身份。
- Base64url篡改夹具必须验证解码后的payload或signature字节确实改变；末字符可能只改变未使用位，A→B仍可能解码为同一字节串。构造真实篡改时改变有效编码字符/字节，并断言解码结果不同；除非契约明确要求canonical文本，不因无效别名样本返回200就改后端。
- 点击/绘制失败应先核对真实按钮命中、遮挡层和截图；截图确认详情面板覆盖缩放工具时，这是布局缺陷。局部CSS修复要在绑定新production build的实际浏览器操作后再验收，旧build的0样本不能证明修复后的帧性能。
- 浏览器验收误入相邻路由属于执行偏差，不是产品缺陷；先核对目标按钮及记录的DOM文本/ID，只有到达目标路径并观察真实结果后才写checkpoint。
- 页面阶段文字不等于任务完成。仅在服务端持久化确认后触发保存成功；启动/重试失败时清掉上一次任务的进度和状态。
- 复习卡片身份会跨周期复用，不能把 `review_progress_id` 当作永久幂等键。会话需固定本次 `cycle_id`，同周期重试返回已有结果，新周期才推进调度；周期轮换、历史写入和调度更新必须在同一事务中完成。旧会话不能在恢复时自动认领已经轮换的新周期。
- 调用直接复习接口时，从 `/api/v1/review` 队列项读取并保留 `cycle_id`，在本次请求的所有重试中复用同一个值；超时后不要重新读取当前周期再重发旧评分。省略 `cycle_id` 仅提供兼容行为：卡片未到期时按重放处理，到期后允许新周期评分；如果无键的旧重试恰好跨过到期边界，服务无法辨认它是迟到重试还是新评分。新调用方应始终带周期键。
- 生成取消与保存要在同一任务锁下裁定先后：取消先被接受时不得进入保存；保存阶段先开始时应明确拒绝取消。部分保存失败仍须返回已保存的脉络身份并禁止直接重试；可选后处理失败不能隐藏已保存结果。不能只在 LangGraph 节点返回后检查取消。
- 材料正文、名称、来源和版本应作为一个状态整体切换。新文件读取失败后不能只清掉来源身份却保留旧正文；离页后停止轮询和自动导航。复习的迟到响应在合并统计前核验会话身份，同一会话的其他题目结果仍应正常保留。
- 字幕直链与网页抓取共用公开地址校验、每一跳重定向校验和流式响应大小限制。专项测试使用 mock 公网地址，不再以允许 localhost 抓取作为成功条件；外部 YouTube 客户端的网络行为仍需另行验收。
- Vite 的构建清空其 outDir。构建前先确认当前差异并从受控源码生成；不要在 app/web/static/app 放手工维护文件，也不要把一次 build 当作 UI 或真实内容验收。
- 当前 Vite build-only hook 只关闭未请求的 esbuild 中间 sourcemap；`build.sourcemap=false` 本身不表示 esbuild 内部 transform 没有 map。配置专检仅覆盖 `tsconfig.node.json` 中的 `vite.config.ts`，不能代替应用 TSC 或构建；React Babel map 仍可能存在；attempt-3 的单次默认构建与产物已受限验收，但不能据此推断稳定内存裕度或浏览器/UI行为通过。[配置准备快照](evidence/vite-intermediate-sourcemap-config-2026-10-25.json) [本次构建结果](evidence/concept-review-create-ui-vite-attempt-3-2026-10-26.json)
- Stage 6 的1k语义诊断 attempt 3 在模型 encode 的计时范围内同步追加并 flush JSONL进度事件，也 flush stdout；API热P95与查询encoder P95包含这部分观测开销，只能作为受污染诊断值。search-only cached query-vector使用另一计时边界，不能合并比较。P95未达既定100ms门槛时保留失败结果，不放宽阈值；10k/50k仍按方案暂停。CPU约90%后冻结并重启的根因没有直接证据，保持未知；详见[语义诊断证据](evidence/stage6-semantic-1k-2026-10-08.json)。

- Stage 6 source-vector cache 是进程内快照，不进入SQLite/对象备份；恢复到新数据库目录后按新的数据库身份重建缓存，不宣称备份恢复了缓存。缓存证据限4个生产文件与1个测试文件，3个唯一selector分attempt分别通过而非单次3/3；attempt1的两个夹具身份准备错误（verified_revision与session_nonce同设触发identity CHECK）与attempt2的2/2修正运行都保留，query selector未重跑。复用[cache summary](evidence/stage6-source-cache-2026-10-09.json)（SHA-256 49072CC4E7666EE884D2E2404297E52CDA62ED5600291C37E6B7EDEE60C683F6）及[archive manifest](evidence/raw/stage6-source-cache-2026-10-09/archive-manifest.json)（SHA-256 296E30E1EB6E5FB19099DFCA6D952F6C2EA1ECDB771314155798FA649A281C90），不要重复已通过selector。
- Windows资源保护证据只覆盖Job Object配置读回和一个短标准库child的退出/清理：前两次在child创建前失败，第三次limited pass，11个归档附件SHA/size已核对；10%是配置的Job CPU配额，不是在持续负载下验证的全机上限。未测持续高CPU、timeout、内存压力或多层后代终止，也不能据此解释先前约90% CPU卡顿/重启。详见[resource-guard summary](evidence/stage6-resource-guard-2026-10-09.json)（SHA-256 1DEAD685EB972ABF23D08A6EB6E76C8C41AF4756117589686BE12872503C53CE）。
- Stage 6进程恢复三个selector是跨attempt的限定覆盖，不是同次3/3；首项只证明保存的receipt能在硬中断后复用，Job仍为error且可resume，另两项使用mock模型检查postprocess/Job行为。按摘要复用已接受结果，不重跑已通过项；整体恢复、真实模型、硬崩溃窗口与交付门槛仍开放。详见[process-recovery summary](evidence/stage6-process-recovery-2026-10-09.json)（SHA-256 A884201B1445DC6E70C3ED41B4EA90AEFC3791A7F823B1AA3E6D46E2C62E122B）。
- 2026-10-09联合代码/数据恢复为limited_pass：[summary](evidence/stage6-rollback-joint-2026-10-09.json) SHA-256 C0343A3FAE5444443F5A7570D0363ECA068058B2DE5E311C8FEA05F684AB1F6D，[raw manifest](evidence/raw/stage6-rollback-joint-2026-10-09/manifest.json) SHA-256 5ECD337D3C4C36FD1582A6AF85E4A486DB9A85165E28E04BDA34F1F20DDB4CFB（20附件、251543 bytes）。默认sandbox预启动失败；长路径首次attempt在271字符的合成pending路径失败，未做backup/restore；短owned临时根下current和14194 snapshot均exit 0，恢复库integrity ok/FK 0且原件SHA一致。该合成兼容读不代表完整部署回滚或旧lifespan零写入；TestClient为进程内调用，不是TCP/浏览器。Job配置10% CPU配额、单核、低优先级及372647936字节内存限制；观测整机CPU 11.67–20.89%、Job峰值占整机2.916%，未测持续压力/超时/内存压力/多层后代终止。Windows备份/恢复演练优先短owned临时路径；长路径支持和MAX_PATH根因均未证实。记录中的Starlette TestClient弃用警告保留，本轮不改依赖；CPU卡顿重启根因未知。
- N05历史输出绑定审查仍为partial：[provenance摘要](evidence/stage6-n05-dataset-provenance-2026-10-09.json) SHA-256 22F81AA21D75E06C1C3DA8ED8E5B8F7ACB3F8286994CAFBEF45C997867D4E911，[raw manifest](evidence/raw/stage6-n05-dataset-provenance-2026-10-09/manifest.json) SHA-256 C88A6BE751DB7A8E6337E22C54FADAA84B4F391D5D9B2BDBF13AAC858A6904CC。11个已存输出仅为条件性离线重评候选，ke-12无输出；原文与当前gold-v3相同但部分节点/关系标注及标注策略变化，且无历史runner/code pin或逐请求输入绑定。不要据此宣称N05当前质量通过或重复已完成模型请求。2026-10-21受限AI辅助离线比较仍为partial：[summary](evidence/stage6-n05-offline-comparison-2026-10-21.json) SHA-256 97D3F6944B6439873AEB278BFEC465306ABEB8A1B7702A08384172ABA678EC00，[raw manifest](evidence/raw/stage6-n05-offline-comparison-2026-10-21/manifest.json) SHA-256 8006DE13E4C68EF924D1168AFD7DD494C86F3086D3CA7E10B27ABF48B0A76B46；仅为11/12份历史输出对gold-v3的条件性比较，44/50=.88为参考，完整gold组21/28，ke12未运行，不代表盲核、当前生产质量或N05通过。归档runner依赖原.scratch布局并以parents[2]定位仓库根；归档供审计，如需复现应按freeze记录恢复scratch路径并核SHA，不要直接从raw目录运行。

- N05默认模式质量评测经验：同一来源锚点和原节点可能形成语义重复边，即使关系主键唯一、结构检查为零问题也不代表去重正确；候选关系正确率与金标关系覆盖应分开报告。`可`、`可能`、`通常`等限定词及节点 note 中的条件都承载语义，不能只看短 label 或句法判断。显式关闭 thinking 的历史基线不能外推到生产默认 thinking 策略；重复运行前冻结参数、来源绑定并复用已接受的原始响应，避免重复调用。请求结果unknown时保留unknown，不改记为`not_sent`。

### 模型配置维护

- 顶部“更多设置 → 模型配置”打开 Web UI 配置面板，入口在 [NavBar](../frontend/src/study-ui/app/NavBar.tsx)；配置实现见[配置界面](../frontend/src/study-ui/app/ModelSettings.tsx)、[前端 API](../frontend/src/api.ts)、[模型路由](../app/web/routers/models.py)和[模型服务](../app/services/model_profiles.py)。由服务端环境变量提供的 DeepSeek、Kimi 项只读展示，可选为当前模型，但不能经此界面编辑或删除；本地配置可添加、编辑、选择和删除。编辑时 `api_key` 留空或省略表示保留现密钥；只有明确提交新密钥才会替换。`endpoint_url` 只适用于 OpenAI 兼容配置。删除是数据库记录删除，不承诺安全擦除 SQLite 页面或备份中的密文。Web 设置不改写显式指定模型的 Agent/工具调用；CLI 仍按 `.env` 中的 `DEEPSEEK_API_KEY` 和 `TAVILY_API_KEY` 运行。
- 当前模型优先采用仍可用的显式选择；否则按已配置的 DeepSeek 环境项、Kimi 环境项、本地配置（按 `created_at, id` 排序；旧表缺少 `created_at` 时按 `id`）顺序选第一项，跳过未配置项。没有可用配置时 `active_id` 为空，运行时模型不可用。
- 配置对话框只在打开时提升自定义光标层级，关闭时清理局部标记。若前端改动后页面仍显示旧表现，在 `frontend/` 重新运行 `npm run build` 并刷新页面；本地独立Chromium的适用范围与硬件指针限制见[alpha.2预发布说明](releases/v0.1.0-alpha.2.md)及[指针复验记录](evidence/model-settings-pointer-2026-09-30.json)。
- 模型 API 客户端截止时间为 20 秒。写操作超时、连接中断或响应无法确认时，服务端可能已经完成写入；将结果视为未知，不要立即重发。界面会阻止继续写入并通过 `no-store` 的列表 GET 刷新核对；确认实际状态后再决定是否重试。关闭面板会清除临时状态，重开时重新读取列表。后端路由更新后需重启目标服务加载新 API；前端源码有改动时先按前端说明构建，部署后刷新浏览器加载新静态包。
- 自定义密钥以密文保存在数据库，解密需要与数据库匹配的 `MODEL_VAULT_KEY`（由服务端配置，通常保存在项目 `.env`）。备份数据库时应安全保管匹配的 vault key；不要把密钥打印到终端、日志、截图或提交。列表 GET 和运行时读取既有配置不会初始化数据库，也不会在 vault 缺失时生成替代密钥；读取既有密文需要 vault 时会明确报错。只有显式凭据写入流程可创建新 vault：首次添加且没有已保存的本地配置，或为唯一已保存本地配置明确换钥；满足条件时才会把 key 写入服务端 `.env`。若还有其他已保存的本地配置记录则拒绝创建替代密钥，以保护其既有密文。仅编辑元数据或留空 `api_key` 不会触发密钥创建。已有加密配置无法解密时，应先恢复匹配的 vault key；若已丢失，不要删除配置试图重建，重新添加新配置能否创建新 vault 也受上述条件限制。

## 常见故障定位

| 现象 | 先检查 |
| --- | --- |
| Web 页面显示前端未构建 | 在 frontend/ 安装锁定依赖并运行 npm run build；确认 app/web/static/app/index.html 已生成。 |
| 页面显示服务离线或 API 失败 | 确认 FastAPI 地址和 Vite 代理端口一致；检查浏览器实际请求是否在 /api/v1 下。 |
| 资料列表与预期不一致 | 先核对进程使用的 DATABASE_PATH、归档筛选和资料范围；不要改用旧库排障。 |
| 模型请求失败 | 检查已选服务端模型、模型端点和密钥；区分应用离线与 provider 返回错误。不要在终端输出或提交密钥。 |
| 模型写操作提示结果待确认 | 先刷新列表并核对配置是否已改变；刷新失败时不要重发原写操作。 |
| 加密模型配置无法读取 | 先恢复与数据库匹配的 MODEL_VAULT_KEY；正常读取不会生成替代密钥。若原密钥已丢失，不要删除既有配置；按模型配置维护中的有限条件判断是否能显式创建新 vault。 |
| Anki 导出不可用 | `genanki` 为可选依赖；缺失时 `build_apkg_bytes` 抛出 `RuntimeError`，导出路由返回 501。确认当前环境已安装 pyproject.toml 的 v2 extra；不能将依赖缺失误报为导出成功。 |
| 异步任务轮询不到状态 | 先确认当前 `DATABASE_PATH`，再从持久job记录核对attempt、owner、deadline和graph映射；worker仍是进程内执行。不要因job行或root图存在就自动重跑，按核心manifest判断是显式post-save恢复还是needs-review。 |

Anki 导出路由只生成并返回 `.apkg`，不读取或修改用户的 Anki collection。 [`anki_export.py`](../app/services/anki_export.py) 最多读取 `repository.list_concepts(limit=500)` 返回的500条概念，要求每条都有非空字符串 ID；note GUID 使用 `genanki.guid_for("knownexus-concept/v1", concept_id)`，概念 ID 不变时修改标题或摘要不会改变 GUID。Front/Back 两字段以及 model ID `1607392319`、deck ID `2059400110` 保持不变。卡面字段按 HTML 转义并把换行转成 `<br>`；这与 genanki 的 [Note GUID 说明](https://github.com/kerrickstaley/genanki#note-guids)及[字段 HTML FAQ](https://github.com/kerrickstaley/genanki#my-field-data-is-getting-garbled)一致。旧导出未传显式 ID GUID，沿用 genanki 默认按字段值生成的 GUID；新旧包之间不承诺自动匹配或更新。真实 genanki 打包和 Anki 导入尚未验证。

服务命令、依赖安装和完整验证清单见[根目录 README](../README.md)、[项目规范第7节](PROJECT_STANDARDS.md#7-开发命令与验证要求)及[前端说明](../frontend/README.md)。
