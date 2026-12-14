import { AI } from "@raycast/api";
import { ChatMessage, listChatModels, streamChat } from "./lib/rapid-mlx";

type RequestMessage = NonNullable<Parameters<AI.StreamCompletion>[1]["messages"]>[number];

export const getModels: AI.GetModels = async () => {
  let models;
  try {
    models = await listChatModels();
  } catch {
    return []; // Server not running: offer no models instead of failing registration.
  }
  return models.map((model) => ({
    id: model.id,
    title: model.id,
    description: "Rapid-MLX",
    isLocal: true,
    contextWindow: model.context_window ?? undefined,
    capabilities: {
      systemMessage: { supported: true },
      temperature: { supported: true },
      streaming: { supported: true },
      ...(model.capabilities?.includes("vision")
        ? { vision: { mediaTypes: ["image/png" as const, "image/jpeg" as const, "image/webp" as const] } }
        : {}),
    },
  }));
};

function toBase64(data: unknown): string | undefined {
  if (typeof data === "string") return data;
  if (data instanceof Uint8Array) return Buffer.from(data).toString("base64");
  if (data instanceof ArrayBuffer) return Buffer.from(new Uint8Array(data)).toString("base64");
  return undefined;
}

function convertMessage(message: RequestMessage): ChatMessage | undefined {
  if (message.role === "system") return message;
  if (message.role === "assistant") {
    const text = message.content.map((part) => (part.type === "text" ? part.text : "")).join("");
    return { role: "assistant", content: text };
  }
  if (message.role === "user") {
    const content = message.content.map((part): Record<string, unknown> => {
      if (part.type === "text") return { type: "text", text: part.text };
      const base64 = toBase64(part.data);
      const url = base64 ? `data:${part.mediaType};base64,${base64}` : String(part.data);
      return { type: "image_url", image_url: { url } };
    });
    return { role: "user", content };
  }
  return undefined; // Tool messages are not used: tools are not declared as a capability.
}

export const streamCompletion: AI.StreamCompletion = async function* (model, request) {
  const messages: ChatMessage[] = request.system ? [{ role: "system", content: request.system }] : [];
  for (const message of request.messages ?? []) {
    const converted = convertMessage(message);
    if (converted) messages.push(converted);
  }
  for await (const delta of streamChat(model.id, messages, { temperature: request.temperature })) {
    yield delta.type === "text"
      ? { type: "text-delta", text: delta.text }
      : { type: "reasoning-delta", text: delta.text };
  }
  yield { type: "finish", finishReason: "stop" };
};
