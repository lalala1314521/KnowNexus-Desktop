"""Provider subclasses loaded only on first model use."""
from langchain_core.messages import AIMessage
from langchain_deepseek import ChatDeepSeek
from langchain_openai import ChatOpenAI


class _ReasoningFields:
    """Keep the provider field for the immediate tool continuation only."""
    def _convert_chunk_to_generation_chunk(self, chunk, default_chunk_class, base_generation_info):
        result = super()._convert_chunk_to_generation_chunk(chunk, default_chunk_class, base_generation_info)
        choices = chunk.get("choices")
        if result and choices:
            delta = choices[0].get("delta") or {}
            value = delta.get("reasoning_content") or delta.get("reasoning")
            if isinstance(value, str) and value:
                result.message.additional_kwargs["reasoning_content"] = value
        return result

    def _get_request_payload(self, input_, *, stop=None, **kwargs):
        payload = super()._get_request_payload(input_, stop=stop, **kwargs)
        messages = self._convert_input(input_).to_messages()
        for source, dest in zip(messages, payload.get("messages", [])):
            if dest.get("tool_calls") and isinstance(source, AIMessage):
                value = source.additional_kwargs.get("reasoning_content")
                if value:
                    dest["reasoning_content"] = value
        return payload


class CompatibleAgentChat(_ReasoningFields, ChatOpenAI):
    pass


class DeepSeekAgentChat(_ReasoningFields, ChatDeepSeek):
    pass
