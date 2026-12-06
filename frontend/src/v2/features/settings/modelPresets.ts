export type PresetProtocol = "deepseek" | "moonshot" | "openai_compatible" | "anthropic_compatible";

export type ProtocolOption = {
  value: PresetProtocol;
  label: string;
  shortLabel: string;
  defaultModel: string;
  hint: string;
  requiresEndpoint: boolean;
};

export const PROTOCOL_OPTIONS: ProtocolOption[] = [
  {
    value: "openai_compatible",
    label: "OpenAI 兼容 (/chat/completions)",
    shortLabel: "OpenAI 兼容",
    defaultModel: "gpt-4.1-mini",
    hint: "通用标准协议，适配 OpenCode Go、OpenAI、OpenRouter、硅基流动、Ollama 等",
    requiresEndpoint: true,
  },
  {
    value: "anthropic_compatible",
    label: "Anthropic 兼容 (/messages)",
    shortLabel: "Anthropic 兼容",
    defaultModel: "claude-sonnet-4-5",
    hint: "适配 Claude 官方、OpenCode Go Anthropic 路由模型及中转站",
    requiresEndpoint: true,
  },
  {
    value: "deepseek",
    label: "DeepSeek 官方",
    shortLabel: "DeepSeek",
    defaultModel: "deepseek-chat",
    hint: "DeepSeek 官方接口，支持自动关闭结构提取思考链以提速",
    requiresEndpoint: false,
  },
  {
    value: "moonshot",
    label: "Moonshot / Kimi",
    shortLabel: "Moonshot",
    defaultModel: "kimi-k3",
    hint: "月之暗面原生接口（填自定义地址时按 OpenAI 兼容调用）",
    requiresEndpoint: false,
  },
];

export type ModelPreset = {
  id: string;
  name: string;
  badge?: string;
  provider: PresetProtocol;
  endpointUrl: string;
  defaultModel: string;
  recommendedModels: string[];
  hint: string;
  keyOptional?: boolean;
};

export const MODEL_PRESETS: ModelPreset[] = [
  {
    id: "opencode-go",
    name: "OpenCode Go",
    badge: "编程订阅",
    provider: "openai_compatible",
    endpointUrl: "https://opencode.ai/zen/go/v1",
    defaultModel: "glm-5",
    recommendedModels: ["glm-5", "kimi-k2.5", "minimax-m2.5"],
    hint: "填入 OpenCode API Key 后可点「拉取模型列表」查看全部可用 ID；若某模型走 Anthropic 协议（如 MiniMax/Qwen），可切换为 Anthropic 兼容或点「测试连接」一键识别。",
  },
  {
    id: "opencode-zen",
    name: "OpenCode Zen",
    provider: "openai_compatible",
    endpointUrl: "https://opencode.ai/zen/v1",
    defaultModel: "gpt-4.1-mini",
    recommendedModels: ["gpt-4.1-mini", "claude-sonnet-4-5", "deepseek-chat"],
    hint: "OpenCode 按量计费统一网关，支持拉取实时模型列表与 OpenAI / Anthropic 双协议。",
  },
  {
    id: "deepseek",
    name: "DeepSeek",
    provider: "deepseek",
    endpointUrl: "",
    defaultModel: "deepseek-chat",
    recommendedModels: ["deepseek-chat", "deepseek-reasoner"],
    hint: "DeepSeek 官方 API，留空地址即自动使用 https://api.deepseek.com。",
  },
  {
    id: "openai",
    name: "OpenAI",
    provider: "openai_compatible",
    endpointUrl: "https://api.openai.com/v1",
    defaultModel: "gpt-4.1-mini",
    recommendedModels: ["gpt-4.1-mini", "gpt-4.1", "gpt-4o-mini", "o4-mini"],
    hint: "OpenAI 官方接口（支持自动适配推理模型 temperature 规则）。",
  },
  {
    id: "anthropic",
    name: "Anthropic Claude",
    provider: "anthropic_compatible",
    endpointUrl: "https://api.anthropic.com/v1",
    defaultModel: "claude-sonnet-4-5",
    recommendedModels: ["claude-sonnet-4-5", "claude-haiku-4-5", "claude-opus-4-1"],
    hint: "Anthropic 原生 Messages API，支持流式伴读与工具调用。",
  },
  {
    id: "gemini",
    name: "Google Gemini",
    provider: "openai_compatible",
    endpointUrl: "https://generativelanguage.googleapis.com/v1beta/openai",
    defaultModel: "gemini-2.5-flash",
    recommendedModels: ["gemini-2.5-flash", "gemini-2.5-pro"],
    hint: "Google AI Studio OpenAI 兼容入口，直接填写 Gemini API Key。",
  },
  {
    id: "openrouter",
    name: "OpenRouter",
    provider: "openai_compatible",
    endpointUrl: "https://openrouter.ai/api/v1",
    defaultModel: "openai/gpt-4.1-mini",
    recommendedModels: [
      "openai/gpt-4.1-mini",
      "anthropic/claude-sonnet-4",
      "google/gemini-2.5-flash",
      "deepseek/deepseek-chat-v3-0324",
    ],
    hint: "多模型聚合平台，模型标识通常含厂商前缀（如 anthropic/claude-sonnet-4）。",
  },
  {
    id: "siliconflow",
    name: "硅基流动 SiliconFlow",
    provider: "openai_compatible",
    endpointUrl: "https://api.siliconflow.cn/v1",
    defaultModel: "Qwen/Qwen2.5-72B-Instruct",
    recommendedModels: [
      "deepseek-ai/DeepSeek-V3",
      "deepseek-ai/DeepSeek-R1",
      "Qwen/Qwen2.5-72B-Instruct",
    ],
    hint: "国内高速开源模型推理平台，支持一键拉取全部上线模型。",
  },
  {
    id: "dashscope",
    name: "阿里百炼 / 通义千问",
    provider: "openai_compatible",
    endpointUrl: "https://dashscope.aliyuncs.com/compatible-mode/v1",
    defaultModel: "qwen-plus",
    recommendedModels: ["qwen-plus", "qwen-max", "qwen-turbo", "qwq-plus"],
    hint: "阿里云百炼 OpenAI 兼容模式。",
  },
  {
    id: "zhipu",
    name: "智谱 BigModel",
    provider: "openai_compatible",
    endpointUrl: "https://open.bigmodel.cn/api/paas/v4",
    defaultModel: "glm-4-plus",
    recommendedModels: ["glm-4-plus", "glm-4-air", "glm-4-flash"],
    hint: "智谱开放平台 GLM 系列接口。",
  },
  {
    id: "moonshot",
    name: "Moonshot / Kimi",
    provider: "openai_compatible",
    endpointUrl: "https://api.moonshot.cn/v1",
    defaultModel: "kimi-k2-0711-preview",
    recommendedModels: ["kimi-k2-0711-preview", "moonshot-v1-32k", "moonshot-v1-128k"],
    hint: "月之暗面 OpenAI 兼容接口（如需 Responses 原生协议可切换下方协议为 Moonshot）。",
  },
  {
    id: "ark",
    name: "火山方舟 Ark",
    provider: "openai_compatible",
    endpointUrl: "https://ark.cn-beijing.volces.com/api/v3",
    defaultModel: "doubao-1-5-pro-32k-250115",
    recommendedModels: ["doubao-1-5-pro-32k-250115", "deepseek-v3-250324"],
    hint: "火山引擎方舟平台，模型标识可填模型名或推理接入点 ID（ep-...）。",
  },
  {
    id: "ollama",
    name: "Ollama 本机",
    badge: "免密钥",
    provider: "openai_compatible",
    endpointUrl: "http://127.0.0.1:11434/v1",
    defaultModel: "qwen2.5:14b",
    recommendedModels: ["qwen2.5:14b", "deepseek-r1:14b", "llama3.1:8b"],
    hint: "本机或局域网 Ollama 服务，API Key 可留空；点击「拉取模型列表」可自动读取本机已下载模型。",
    keyOptional: true,
  },
  {
    id: "lmstudio",
    name: "LM Studio 本机",
    badge: "免密钥",
    provider: "openai_compatible",
    endpointUrl: "http://127.0.0.1:1234/v1",
    defaultModel: "local-model",
    recommendedModels: ["local-model"],
    hint: "本机 LM Studio Local Server，API Key 可留空。",
    keyOptional: true,
  },
  {
    id: "custom",
    name: "自定义中转 / 代理",
    provider: "openai_compatible",
    endpointUrl: "",
    defaultModel: "",
    recommendedModels: [],
    hint: "适配任意 NewAPI、OneAPI、vLLM 或自建网关；即使误粘贴了 /chat/completions 或 /messages 后缀也会自动规范化。",
  },
];

export function protocolShortLabel(provider: PresetProtocol): string {
  return PROTOCOL_OPTIONS.find((p) => p.value === provider)?.shortLabel ?? provider;
}

export function isLocalEndpointUrl(rawUrl: string): boolean {
  const trimmed = rawUrl.trim();
  if (!trimmed) return false;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== "http:") return false;
    const host = parsed.hostname.toLowerCase();
    if (host === "localhost" || host === "127.0.0.1" || host === "::1" || host.endsWith(".local")) {
      return true;
    }
    if (/^10\.\d{1,3}\.\d{1,3}\.\d{1,3}$/.test(host)) return true;
    if (/^192\.168\.\d{1,3}\.\d{1,3}$/.test(host)) return true;
    const m172 = /^172\.(\d{1,3})\.\d{1,3}\.\d{1,3}$/.exec(host);
    if (m172) {
      const second = Number(m172[1]);
      if (second >= 16 && second <= 31) return true;
    }
    return false;
  } catch {
    return false;
  }
}
