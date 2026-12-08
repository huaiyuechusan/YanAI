from __future__ import annotations


INTERNAL_IMAGE_MODELS = (
    "gpt-image-2",
    "codex-gpt-image-2",
)

NEW_API_OPENAI_MODELS = (
    "gpt-5",
    "gpt-5-1",
    "gpt-5-2",
    "gpt-5-3",
    "gpt-5-3-mini",
    "gpt-5-5",
    "gpt-5-mini",
    *INTERNAL_IMAGE_MODELS,
)

DEFAULT_INTERNAL_MODELS = (*NEW_API_OPENAI_MODELS, "auto")

