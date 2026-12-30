import test from "node:test";
import assert from "node:assert/strict";
import {
  computeSessionContextSummary,
  describeTraceStep,
  formatCompactTokens,
  getReasoningEffortMeta,
  inferContextWindowTokens,
  resolveAskSessionTitle,
  sanitizeAskTurnRecord,
} from "../src/v2/lib/askTelemetry.ts";
import { groupSourcesByFolder, matchesFuzzySourceQuery } from "../src/v2/lib/format.ts";

test("inferContextWindowTokens and formatCompactTokens produce readable desktop telemetry", () => {
  assert.equal(inferContextWindowTokens("anthropic_compatible", "claude-sonnet-4"), 200_000);
  assert.equal(inferContextWindowTokens("deepseek", "deepseek-reasoner"), 64_000);
  assert.equal(inferContextWindowTokens("deepseek", "deepseek-chat"), 128_000);
  assert.equal(inferContextWindowTokens("openai_compatible", "gemini-2.5-pro"), 1_000_000);

  assert.equal(formatCompactTokens(420), "420");
  assert.equal(formatCompactTokens(3240), "3.2k");
  assert.equal(formatCompactTokens(128000), "128k");
  assert.equal(formatCompactTokens(1_000_000), "1.0M");
});

test("computeSessionContextSummary prefers live/turn telemetry and classifies pressure levels", () => {
  const empty = computeSessionContextSummary({
    turns: [],
    draft: "",
    activeModel: { model: "deepseek-chat", provider: "deepseek" },
  });
  assert.equal(empty.usedTokens, 0);
  assert.equal(empty.contextWindow, 128_000);
  assert.equal(empty.level, "ok");

  const populated = computeSessionContextSummary({
    turns: [
      { role: "user", text: "解释模块初始化" },
      {
        role: "assistant",
        text: "单阶段与多阶段初始化。",
        contextUsage: {
          model: "deepseek-reasoner",
          provider: "deepseek",
          context_window: 64_000,
          prompt_tokens: 50_000,
          completion_tokens: 4_000,
          reasoning_tokens: 1_500,
          total_tokens: 54_000,
          usage_ratio: 0.8438,
          estimated: false,
          breakdown: {
            history_turns: 3,
            retrieved_sources: 5,
            history_tokens: 12_000,
            evidence_tokens: 36_000,
          },
        },
      },
    ],
    draft: "继续展开",
  });
  assert.equal(populated.level, "high");
  assert.equal(populated.estimated, false);
  assert.equal(populated.reasoningTokens, 1_500);
  assert.equal(populated.retrievedSources, 5);
  assert.equal(getReasoningEffortMeta("high").label, "深度思考");
  assert.equal(describeTraceStep({ tool_name: "search_source_chunks" }).badge, "原文检索");
  assert.equal(describeTraceStep({ tool_name: "model_reasoning" }).kind, "reasoning");
});

test("groupSourcesByFolder and matchesFuzzySourceQuery handle full library pickers without truncation", () => {
  const sources = Array.from({ length: 55 }, (_, i) => ({
    id: `s-${i}`,
    title: `文档 ${i}`,
    source_name: i < 30 ? `c-api/file_${i}.txt` : `builtins/mod_${i}.txt`,
    type: "txt",
  }));
  const groups = groupSourcesByFolder(sources);
  assert.equal(groups.length, 2);
  const totalCount = groups.reduce((acc, g) => acc + g.items.length, 0);
  assert.equal(totalCount, 55);
  assert.ok(matchesFuzzySourceQuery(sources[12], "c-api file_12"));
  assert.ok(!matchesFuzzySourceQuery(sources[12], "nonexistent_xyz"));
});

test("sanitizeAskTurnRecord, resolveAskSessionTitle and context summary tolerate legacy or malformed turns", () => {
  const legacyUser = sanitizeAskTurnRecord({ role: "user", content: "  老版本持久化提问  " }, 0);
  assert.equal(legacyUser?.role, "user");
  assert.equal(legacyUser?.text, "  老版本持久化提问  ");
  assert.ok(legacyUser?.id.startsWith("u-legacy-"));

  const missingText = sanitizeAskTurnRecord({ id: "t2", role: "assistant", citations: [{ title: "引用A" }] }, 1);
  assert.equal(missingText?.text, "");
  assert.equal(missingText?.citations?.[0]?.snippet, "");
  assert.equal(sanitizeAskTurnRecord(null, 2), null);

  assert.equal(
    resolveAskSessionTitle({
      turns: [{ role: "user", text: undefined }, { role: "user", content: " 回退标题 " }],
      scope: { label: "文档A" },
    }),
    "回退标题",
  );
  assert.equal(resolveAskSessionTitle({ turns: [], scope: undefined }), "全部资料 · 新会话");

  const safeSummary = computeSessionContextSummary({
    turns: [{ role: "user", text: undefined }],
    draft: undefined,
  });
  assert.equal(safeSummary.historyTokens, 0);
});
