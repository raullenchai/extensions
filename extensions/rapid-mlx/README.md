# Rapid-MLX

[Rapid-MLX](https://github.com/raullenchai/Rapid-MLX) is a fast local LLM inference server for Apple Silicon with an OpenAI-compatible API. This extension talks to a running Rapid-MLX server.

## Setup

1. Install Rapid-MLX: `brew install raullenchai/rapid-mlx/rapid-mlx` (or `pip install rapid-mlx`).
2. Start a model: `rapid-mlx serve qwen3.5-4b-4bit` (serves `http://localhost:8000/v1`).
3. Open the extension preferences if you use a different port or started the server with `--api-key`.

## Commands

- **Ask Rapid-MLX**: ask a question and stream the answer from a local model. Set **Model for Ask** to pick a model, otherwise the first served model is used.
- **Search Models**: list the models the server reports at `/v1/models`, with capabilities and context window.

## Raycast AI

Models served by Rapid-MLX also show up as local AI providers in Raycast AI Chat while the server is running. Vision-capable models accept image attachments.
