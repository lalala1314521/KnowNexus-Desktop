"""Offline contracts for token-offset semantic windows; no model files are loaded."""

import hashlib
import os
import tempfile
import unittest
from unittest.mock import Mock, patch


_IMPORT_SCOPE = tempfile.TemporaryDirectory(prefix="knownexus-embedding-window-import-")
os.environ["PYTHON_DOTENV_DISABLED"] = "1"
os.environ["DATABASE_PATH"] = os.path.join(_IMPORT_SCOPE.name, "bootstrap.sqlite3")
for _key in (
    "DEEPSEEK_API_KEY", "MOONSHOT_API_KEY", "TAVILY_API_KEY", "MODEL_VAULT_KEY",
    "OPENAI_API_KEY", "ANTHROPIC_API_KEY", "OPEN_METEO_API_KEY",
):
    os.environ[_key] = ""

from app.memory import embeddings  # noqa: E402
from app.services import source_index  # noqa: E402


def tearDownModule():
    _IMPORT_SCOPE.cleanup()


class _CharFastTokenizer:
    is_fast = True
    name_or_path = "fixture/char-fast"

    def __call__(self, text, *, add_special_tokens=True, truncation=False, return_offsets_mapping=False):
        if truncation is not False:
            raise AssertionError("candidate must disable tokenizer truncation")
        ids = [ord(char) + 1 for char in text]
        offsets = [(index, index + 1) for index in range(len(text))]
        if add_special_tokens:
            ids = [101, *ids, 102]
            offsets = [(0, 0), *offsets, (0, 0)]
        result = {"input_ids": ids}
        if return_offsets_mapping:
            result["offset_mapping"] = offsets
        return result


class _SlowTokenizer(_CharFastTokenizer):
    is_fast = False

    def __call__(self, text, *, add_special_tokens=True, truncation=False, return_offsets_mapping=False):
        if return_offsets_mapping:
            raise NotImplementedError("slow tokenizer has no offsets")
        return super().__call__(
            text, add_special_tokens=add_special_tokens, truncation=truncation,
            return_offsets_mapping=False,
        )


class _ExpandedEmojiTokenizer(_CharFastTokenizer):
    """Fixture where one source codepoint maps to two tokens at the same span."""

    def __call__(self, text, *, add_special_tokens=True, truncation=False, return_offsets_mapping=False):
        if truncation is not False:
            raise AssertionError("candidate must disable tokenizer truncation")
        ids = []
        offsets = []
        for index, char in enumerate(text):
            if char == "😀":
                ids.extend([700, 701])
                offsets.extend([(index, index + 1), (index, index + 1)])
            else:
                ids.append(ord(char) + 1)
                offsets.append((index, index + 1))
        if add_special_tokens:
            ids = [101, *ids, 102]
            offsets = [(0, 0), *offsets, (0, 0)]
        result = {"input_ids": ids}
        if return_offsets_mapping:
            result["offset_mapping"] = offsets
        return result


class _BoundaryTokenCountTokenizer(_CharFastTokenizer):
    """Fixture where a substring is independently retokenized to fewer IDs."""

    def __call__(self, text, *, add_special_tokens=True, truncation=False, return_offsets_mapping=False):
        if truncation is not False:
            raise AssertionError("candidate must disable tokenizer truncation")
        if text == "abcdefgh":
            ids = [11, 12, 13, 14]
            offsets = [(0, 2), (2, 4), (4, 6), (6, 8)]
        elif text == "abcdef":
            ids = [21, 22]
            offsets = [(0, 3), (3, 6)]
        elif text == "gh":
            ids = [31]
            offsets = [(0, 2)]
        else:
            ids = [ord(char) + 1 for char in text]
            offsets = [(index, index + 1) for index in range(len(text))]
        if add_special_tokens:
            ids = [101, *ids, 102]
            offsets = [(0, 0), *offsets, (0, 0)]
        result = {"input_ids": ids}
        if return_offsets_mapping:
            result["offset_mapping"] = offsets
        return result


class _OverlappingOffsetsTokenizer(_CharFastTokenizer):
    """Fixture where global adjacent token spans overlap without being identical."""

    def __call__(self, text, *, add_special_tokens=True, truncation=False, return_offsets_mapping=False):
        if truncation is not False:
            raise AssertionError("candidate must disable tokenizer truncation")
        if text == "abcde":
            ids = [41, 42, 43]
            offsets = [(0, 3), (1, 4), (4, 5)]
        elif text == "abcd":
            ids = [51]
            offsets = [(0, 4)]
        elif text == "e":
            ids = [52]
            offsets = [(0, 1)]
        else:
            ids = [ord(char) + 1 for char in text]
            offsets = [(index, index + 1) for index in range(len(text))]
        if add_special_tokens:
            ids = [101, *ids, 102]
            offsets = [(0, 0), *offsets, (0, 0)]
        result = {"input_ids": ids}
        if return_offsets_mapping:
            result["offset_mapping"] = offsets
        return result


class _NoOffsetsTokenizer(_CharFastTokenizer):
    def __call__(self, text, *, add_special_tokens=True, truncation=False, return_offsets_mapping=False):
        result = super().__call__(
            text, add_special_tokens=add_special_tokens, truncation=truncation,
            return_offsets_mapping=False,
        )
        if return_offsets_mapping:
            return {"input_ids": result["input_ids"]}
        return result


class InputFormatter:
    """Shape-compatible text-only formatter used by the static preprocessing gate."""

    message_format = "structured"

    def parse_inputs(self, inputs):
        return "text", {"text": inputs}, {}

    def prepend_prompt_to_texts(self, texts, prompt):
        return [prompt + text for text in texts]


InputFormatter.__module__ = "sentence_transformers.base.modality"


class _FakeTransformerModule:
    def __init__(self, owner):
        self.owner = owner
        self.max_seq_length_override = None
        self.tokenizer = owner.tokenizer
        self.processor = owner.tokenizer
        self.modality_config = {"text": {"method": "forward"}}
        self.processing_kwargs = {}
        self.input_formatter = InputFormatter()

    @property
    def max_seq_length(self):
        if self.max_seq_length_override is not None:
            return self.max_seq_length_override
        return self.owner.max_seq_length


class _FakeModel:
    def __init__(self, *, max_seq_length=32, tokenizer=None, prompt=""):
        self.max_seq_length = max_seq_length
        self.tokenizer = tokenizer or _CharFastTokenizer()
        self.default_prompt_name = "document" if prompt else None
        self.prompts = {"document": prompt} if prompt else {}
        self.calls = []
        self.effective_inputs = []
        self.module = _FakeTransformerModule(self)

    def __getitem__(self, index):
        if index != 0:
            raise IndexError(index)
        return self.module

    def encode(self, texts, normalize_embeddings=True):
        texts = list(texts)
        self.calls.append((texts, normalize_embeddings))
        prefix = self.prompts[self.default_prompt_name] if self.default_prompt_name else ""
        self.effective_inputs.extend(prefix + text for text in texts)
        return [[0.0, 1.0] if "TAIL" in text else [3.0, 4.0] for text in texts]


def _record(model, nonce="fixture-load"):
    return {
        "model": model,
        "provider": "sentence_transformers_local",
        "model_name": "fixture/model",
        "verified_revision": None,
        "session_nonce": nonce,
    }


class EmbeddingTokenWindowTests(unittest.TestCase):
    def _encode(self, model, texts, *, batch_size=128):
        with patch.object(embeddings, "_load_model_record", return_value=(_record(model), None)):
            return embeddings.embed_texts_detailed(texts, semantic_only=True, batch_size=batch_size)

    def test_short_input_preserves_one_encode_vector_and_diagnostic_shape(self):
        model = _FakeModel(max_seq_length=32)
        result = self._encode(model, ["short"])
        self.assertTrue(result["semantic_available"])
        self.assertEqual(result["vectors"], [[0.6, 0.8]])
        self.assertEqual(model.calls, [(["short"], True)])
        encoding = result["encoding"]
        self.assertEqual(encoding["policy"]["policy_version"], "token-offset-windows-v1")
        self.assertEqual(encoding["inputs"][0]["raw_token_count"], 7)  # two specials plus five body chars
        self.assertEqual(encoding["inputs"][0]["body_token_count"], 5)
        self.assertEqual(encoding["inputs"][0]["window_count"], 1)
        self.assertEqual(encoding["inputs"][0]["windows"][0]["new_token_weight"], 5)

    def test_default_prompt_and_special_tokens_are_in_exact_fit_budget(self):
        model = _FakeModel(max_seq_length=12, prompt="DOC:")
        result = self._encode(model, ["abc"])
        policy = result["encoding"]["policy"]
        self.assertEqual(policy["special_token_count"], 2)
        self.assertEqual(policy["default_prompt_sha256"], hashlib.sha256(b"DOC:").hexdigest())
        item = result["encoding"]["inputs"][0]
        self.assertEqual(item["raw_token_count"], 9)  # prompt + body + two specials
        self.assertEqual(item["body_token_count"], 3)
        self.assertEqual(item["windows"][0]["encoded_token_count"], 9)
        self.assertEqual(model.effective_inputs, ["DOC:abc"])

    def test_custom_processor_length_override_fails_closed_before_encode(self):
        model = _FakeModel(max_seq_length=32)
        model.module.processing_kwargs = {"text": {"max_length": 8}}
        result = self._encode(model, ["short"])
        self.assertFalse(result["semantic_available"])
        self.assertEqual(result["error"], "custom_processing_kwargs_unsupported")
        self.assertEqual(model.calls, [])

    def test_message_or_multimodal_preprocessing_fails_closed(self):
        model = _FakeModel(max_seq_length=32)
        model.module.modality_config["message"] = {"method": "forward"}
        result = self._encode(model, ["short"])
        self.assertFalse(result["semantic_available"])
        self.assertEqual(result["error"], "non_text_or_message_preprocessor_unsupported")
        self.assertEqual(model.calls, [])

    def test_tail_only_signal_is_in_a_real_original_text_window(self):
        model = _FakeModel(max_seq_length=14, prompt="D:")
        text = "a" * 38 + "TAIL"
        result = self._encode(model, [text])
        self.assertTrue(result["semantic_available"])
        item = result["encoding"]["inputs"][0]
        self.assertGreater(item["window_count"], 1)
        spans = item["windows"]
        self.assertTrue(any(text[w["char_start"]:w["char_end"]].endswith("TAIL") for w in spans))
        self.assertEqual(sum(w["new_token_weight"] for w in spans), item["body_token_count"])
        self.assertEqual(spans[0]["char_start"], 0)
        self.assertEqual(spans[-1]["char_end"], len(text))
        for left, right in zip(spans, spans[1:]):
            self.assertLessEqual(right["char_start"], left["char_end"])
            self.assertLessEqual(right["char_start"], right["char_end"])
        self.assertTrue(all(w["encoded_token_count"] <= model.max_seq_length for w in spans))
        self.assertGreater(result["vectors"][0][0], 0.0)
        self.assertGreater(result["vectors"][0][1], 0.8)
        self.assertEqual(len(model.effective_inputs), len(spans))
        self.assertTrue(all(
            embeddings._token_count(model.tokenizer, value, add_special_tokens=True)
            <= model.max_seq_length
            for value in model.effective_inputs
        ))

    def test_emoji_and_repeated_char_offsets_slice_exact_original_codepoints(self):
        model = _FakeModel(max_seq_length=4, tokenizer=_ExpandedEmojiTokenizer())
        text = "a😀bb😀"
        result = self._encode(model, [text])
        self.assertTrue(result["semantic_available"])
        item = result["encoding"]["inputs"][0]
        spans = item["windows"]
        reconstructed_positions = set()
        for window in spans:
            start, end = window["char_start"], window["char_end"]
            self.assertTrue(0 <= start < end <= len(text))
            reconstructed_positions.update(range(start, end))
            self.assertEqual(len(text[start:end]), end - start)
        self.assertEqual(reconstructed_positions, set(range(len(text))))
        self.assertEqual(sum(w["new_token_weight"] for w in spans), item["body_token_count"])

    def test_shared_emoji_offset_group_is_covered_as_a_whole(self):
        model = _FakeModel(max_seq_length=4, tokenizer=_ExpandedEmojiTokenizer())
        text = "a😀bc"
        result = self._encode(model, [text])
        self.assertTrue(result["semantic_available"])
        spans = result["encoding"]["inputs"][0]["windows"]
        self.assertGreaterEqual(len(spans), 3)
        self.assertEqual(text[spans[1]["char_start"]:spans[1]["char_end"]], "😀")
        self.assertEqual(spans[1]["new_token_weight"], 2)
        self.assertEqual(sum(window["new_token_weight"] for window in spans), 5)
        self.assertEqual(spans[0]["char_end"], spans[1]["char_start"])

    def test_shared_emoji_overlap_is_counted_but_not_reweighted_as_new(self):
        model = _FakeModel(max_seq_length=10, tokenizer=_ExpandedEmojiTokenizer())
        text = "abcdef😀ghijkl"
        result = self._encode(model, [text])
        self.assertTrue(result["semantic_available"])
        item = result["encoding"]["inputs"][0]
        first, second = item["windows"]
        self.assertEqual(text[first["char_start"]:first["char_end"]], "abcdef😀")
        self.assertEqual(text[second["char_start"]:second["char_end"]], "😀ghijkl")
        self.assertEqual(second["overlap_from_previous_tokens"], 2)
        self.assertEqual(first["new_token_weight"], 8)
        self.assertEqual(second["new_token_weight"], 6)
        self.assertEqual(sum(window["new_token_weight"] for window in item["windows"]), 14)

    def test_nonidentical_overlapping_token_offsets_expand_slice_without_partial_token(self):
        model = _FakeModel(max_seq_length=3, tokenizer=_OverlappingOffsetsTokenizer())
        result = self._encode(model, ["abcde"])
        self.assertTrue(result["semantic_available"])
        item = result["encoding"]["inputs"][0]
        self.assertEqual(item["body_token_count"], 3)
        self.assertEqual(item["windows"][0]["char_start"], 0)
        self.assertEqual(item["windows"][0]["char_end"], 4)
        self.assertEqual(item["windows"][0]["encoded_token_count"], 3)
        self.assertEqual(item["windows"][0]["new_token_weight"], 2)
        self.assertEqual("abcde"[item["windows"][1]["char_start"]:item["windows"][1]["char_end"]], "e")
        self.assertEqual(sum(window["new_token_weight"] for window in item["windows"]), 3)

    def test_processor_limit_mismatch_fails_closed(self):
        model = _FakeModel(max_seq_length=32)
        model.module.max_seq_length_override = 16
        result = self._encode(model, ["short"])
        self.assertFalse(result["semantic_available"])
        self.assertEqual(result["error"], "text_processor_limit_mismatch")
        self.assertEqual(model.calls, [])

    def test_substring_retokenization_may_differ_from_global_token_weight(self):
        model = _FakeModel(max_seq_length=5, tokenizer=_BoundaryTokenCountTokenizer())
        result = self._encode(model, ["abcdefgh"])
        self.assertTrue(result["semantic_available"])
        item = result["encoding"]["inputs"][0]
        first = item["windows"][0]
        self.assertEqual(item["body_token_count"], 4)
        self.assertEqual(first["new_token_weight"], 3)
        self.assertEqual(first["encoded_token_count"], 4)
        self.assertEqual(sum(window["new_token_weight"] for window in item["windows"]), 4)
        self.assertLessEqual(first["encoded_token_count"], model.max_seq_length)

    def test_missing_fast_offsets_degrades_the_whole_batch_before_encode(self):
        model = _FakeModel(max_seq_length=8, tokenizer=_SlowTokenizer())
        result = self._encode(model, ["a" * 20])
        self.assertFalse(result["semantic_available"])
        self.assertIsNone(result["space"])
        self.assertEqual(result["vectors"], [])
        self.assertEqual(result["error"], "long_input_requires_fast_offsets")
        self.assertEqual(model.calls, [])

    def test_fast_tokenizer_without_valid_offset_mapping_degrades_before_encode(self):
        model = _FakeModel(max_seq_length=8, tokenizer=_NoOffsetsTokenizer())
        result = self._encode(model, ["a" * 20])
        self.assertFalse(result["semantic_available"])
        self.assertIsNone(result["space"])
        self.assertEqual(model.calls, [])

    def test_single_codepoint_that_cannot_fit_is_not_silently_truncated(self):
        model = _FakeModel(max_seq_length=3, tokenizer=_ExpandedEmojiTokenizer())
        result = self._encode(model, ["😀"])
        self.assertFalse(result["semantic_available"])
        self.assertIsNone(result["space"])
        self.assertEqual(result["vectors"], [])
        self.assertEqual(model.calls, [])

    def test_more_than_256_windows_fails_closed_before_any_encode(self):
        model = _FakeModel(max_seq_length=6)
        result = self._encode(model, ["x" * 1100])
        self.assertFalse(result["semantic_available"])
        self.assertEqual(result["error"], "max_windows_exceeded")
        self.assertEqual(model.calls, [])

    def test_policy_change_changes_embedding_space_identity(self):
        model = _FakeModel(max_seq_length=32)
        policy_before = embeddings._encoding_policy(model)
        record = _record(model, nonce="same-load")
        space_before = embeddings._space_identity(record, 2, policy_before)
        model.max_seq_length = 33
        policy_after = embeddings._encoding_policy(model)
        space_after = embeddings._space_identity(record, 2, policy_after)
        self.assertNotEqual(embeddings._policy_fingerprint(policy_before), embeddings._policy_fingerprint(policy_after))
        self.assertNotEqual(space_before["id"], space_after["id"])
        self.assertIsNone(policy_after["tokenizer_verified_revision"])

    def test_encode_batch_never_exceeds_safe_batch_size(self):
        model = _FakeModel(max_seq_length=12)
        result = self._encode(model, ["a" * 15, "b" * 16, "c" * 17], batch_size=2)
        self.assertTrue(result["semantic_available"])
        self.assertEqual(len(result["vectors"]), 3)
        self.assertTrue(model.calls)
        self.assertTrue(all(len(texts) <= 2 for texts, _normalized in model.calls))

    def test_unavailable_semantic_batch_never_starts_vector_generation(self):
        model = _FakeModel(max_seq_length=8, tokenizer=_SlowTokenizer())
        manifest = {
            "parse_status": "ready",
            "lexical_generation_status": "ready",
            "lexical_generation_id": "lexical-fixture",
            "chunk_spec": source_index.CHUNK_SPEC,
            "content_sha256": "same-sha",
            "current_content_sha256": "same-sha",
        }
        chunk_batch = [{"id": "chunk-fixture", "chunk_index": 0, "text": "q" * 24}]
        with patch.object(embeddings, "_load_model_record", return_value=(_record(model), None)), \
             patch.object(source_index.source_index_repo, "get_active_index_manifest", return_value=manifest), \
             patch.object(source_index.source_index_repo, "get_generation_chunk_batch", return_value=chunk_batch), \
             patch.object(source_index.source_index_repo, "record_vector_unavailable") as record_unavailable, \
             patch.object(source_index.source_index_repo, "get_vector_status", return_value={"status": "unavailable"}), \
             patch.object(source_index.source_index_repo, "begin_vector_generation") as begin_generation:
            result = source_index.ensure_source_vector_index("version-fixture")
        self.assertFalse(result["started"])
        self.assertEqual(result["error"], "long_input_requires_fast_offsets")
        record_unavailable.assert_called_once()
        begin_generation.assert_not_called()
        self.assertEqual(model.calls, [])


if __name__ == "__main__":
    unittest.main()
