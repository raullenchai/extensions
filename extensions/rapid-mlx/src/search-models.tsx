import { Action, ActionPanel, Icon, List } from "@raycast/api";
import { useEffect, useState } from "react";
import { listChatModels, RapidModel } from "./lib/rapid-mlx";

export default function Command() {
  const [models, setModels] = useState<RapidModel[]>();
  const [error, setError] = useState<Error>();

  useEffect(() => {
    listChatModels()
      .then(setModels)
      .catch((e) => setError(e instanceof Error ? e : new Error(String(e))));
  }, []);
  const isLoading = !models && !error;

  return (
    <List isLoading={isLoading} searchBarPlaceholder="Filter models">
      {error ? (
        <List.EmptyView icon={Icon.WifiDisabled} title="Rapid-MLX is not reachable" description={error.message} />
      ) : null}
      {models?.map((model) => (
        <List.Item
          key={model.id}
          icon={Icon.ComputerChip}
          title={model.id}
          accessories={[
            ...(model.capabilities ?? []).map((capability) => ({ tag: capability })),
            ...(model.context_window ? [{ text: `${Math.round(model.context_window / 1024)}K ctx` }] : []),
          ]}
          actions={
            <ActionPanel>
              <Action.CopyToClipboard title="Copy Model ID" content={model.id} />
            </ActionPanel>
          }
        />
      ))}
    </List>
  );
}
