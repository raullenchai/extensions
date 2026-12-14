import { getPreferenceValues } from "@raycast/api";

export type RapidModel = {
  id: string;
  owned_by?: string;
  context_window?: number | null;
  capabilities?: string[];
};

export type ChatMessage = {
  role: "system" | "user" | "assistant";
  content: string | Array<Record<string, unknown>>;
};

export type Delta = { type: "text" | "reasoning"; text: string };

function config() {
  const { serverUrl, apiKey } = getPreferenceValues<Preferences>();
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (apiKey) headers.Authorization = `Bearer ${apiKey}`;
  return { baseUrl: serverUrl.replace(/\/+$/, ""), headers };
}

async function request(path: string, init?: RequestInit) {
  const { baseUrl, headers } = config();
  let response: Response;
  try {
    response = await fetch(`${baseUrl}${path}`, { ...init, headers });
  } catch {
    throw new Error(`Cannot reach Rapid-MLX at ${baseUrl}. Start it with: rapid-mlx serve qwen3.5-4b-4bit`);
  }
  if (!response.ok) {
    throw new Error(`Rapid-MLX ${response.status}: ${(await response.text()).slice(0, 200)}`);
  }
  return response;
}

/** Models from /v1/models that can serve chat (rerankers, embedders, etc. are skipped). */
export async function listChatModels(): Promise<RapidModel[]> {
  const body = (await (await request("/models")).json()) as { data?: RapidModel[] };
  return (body.data ?? []).filter((m) => !m.capabilities || m.capabilities.includes("text"));
}

/** Streams a chat completion, yielding content and reasoning deltas. */
export async function* streamChat(
  model: string,
  messages: ChatMessage[],
  options: { temperature?: number; signal?: AbortSignal } = {},
): AsyncGenerator<Delta> {
  const body: Record<string, unknown> = { model, messages, stream: true };
  if (options.temperature != null) body.temperature = options.temperature;
  const response = await request("/chat/completions", {
    method: "POST",
    body: JSON.stringify(body),
    signal: options.signal,
  });
  if (!response.body) throw new Error("Rapid-MLX returned an empty response");

  const decoder = new TextDecoder();
  let buffer = "";
  for await (const chunk of response.body as unknown as AsyncIterable<Uint8Array>) {
    buffer += decoder.decode(chunk, { stream: true });
    const lines = buffer.split("\n");
    buffer = lines.pop() ?? "";
    for (const line of lines) {
      if (!line.startsWith("data:")) continue;
      const data = line.slice(5).trim();
      if (data === "[DONE]") return;
      const event = JSON.parse(data);
      if (event.error) throw new Error(`Rapid-MLX: ${event.error.message ?? JSON.stringify(event.error)}`);
      const delta = event.choices?.[0]?.delta ?? {};
      const reasoning = delta.reasoning_content ?? delta.reasoning;
      if (reasoning) yield { type: "reasoning", text: reasoning };
      if (delta.content) yield { type: "text", text: delta.content };
    }
  }
}
