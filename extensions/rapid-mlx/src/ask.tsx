import { Action, ActionPanel, Detail, getPreferenceValues, LaunchProps, showToast, Toast } from "@raycast/api";
import { useEffect, useState } from "react";
import { listChatModels, streamChat } from "./lib/rapid-mlx";

export default function Command(props: LaunchProps<{ arguments: Arguments.Ask }>) {
  const { prompt } = props.arguments;
  const [model, setModel] = useState<string>();
  const [answer, setAnswer] = useState("");
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const controller = new AbortController();
    (async () => {
      try {
        const preferred = getPreferenceValues<Preferences.Ask>().model?.trim();
        const modelId = preferred || (await listChatModels())[0]?.id;
        if (!modelId) throw new Error("Rapid-MLX is not serving any chat model");
        setModel(modelId);
        let text = "";
        const stream = streamChat(modelId, [{ role: "user", content: prompt }], { signal: controller.signal });
        for await (const delta of stream) {
          if (delta.type !== "text") continue;
          text += delta.text;
          setAnswer(text);
        }
      } catch (error) {
        if (controller.signal.aborted) return;
        await showToast({ style: Toast.Style.Failure, title: "Request failed", message: String(error) });
      } finally {
        setIsLoading(false);
      }
    })();
    return () => controller.abort();
  }, [prompt]);

  return (
    <Detail
      isLoading={isLoading}
      markdown={`**${prompt}**\n\n${answer}`}
      metadata={
        model ? (
          <Detail.Metadata>
            <Detail.Metadata.Label title="Model" text={model} />
          </Detail.Metadata>
        ) : undefined
      }
      actions={
        <ActionPanel>
          <Action.CopyToClipboard title="Copy Answer" content={answer} />
          <Action.Paste title="Paste Answer" content={answer} />
        </ActionPanel>
      }
    />
  );
}
