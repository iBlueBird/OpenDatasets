"""Shared offline category matching, aligned with frontend matchesCategory."""

from __future__ import annotations

from typing import Any

RESEARCH_CATEGORIES = [
    "computer-vision",
    "natural-language-processing",
    "audio-speech",
    "tabular-time-series",
    "multimodal-generative",
    "evaluation-benchmarks",
    "graph",
]

BENCHMARK_TAGS = {
    "benchmark", "evaluation", "eval", "benchmark-dataset", "gold-standard",
    "leaderboard", "ogb", "ogb-benchmark", "ogb-lsc",
}


def derive_dataset_categories(dataset: dict[str, Any]) -> list[str]:
    """Return all categories matched by the same rules as the browser."""
    def strings(field: str) -> list[str]:
        value = dataset.get(field)
        return [item for item in value if isinstance(item, str)] if isinstance(value, list) else []

    modalities = strings("modalities")
    tags = strings("tags")
    tasks = strings("tasks")
    matches = {
        "computer-vision": "vision" in modalities or "3d" in modalities,
        "natural-language-processing": "nlp" in modalities,
        "audio-speech": (
            "audio" in modalities
            or any(any(term in task for term in ("music", "audio", "midi")) for task in tasks)
            or any(tag in ("music", "midi", "symbolic-music") for tag in tags)
        ),
        "tabular-time-series": "tabular" in modalities or "time-series" in modalities,
        "multimodal-generative": "multimodal" in modalities,
        "evaluation-benchmarks": (
            any(tag.lower() in BENCHMARK_TAGS or tag.lower().endswith(("-benchmark", "-challenge"))
                or tag.lower().startswith("benchmark-") for tag in tags)
            or any(task.lower() in ("benchmark", "evaluation")
                   or task.lower().endswith(("-benchmark", "-evaluation")) for task in tasks)
        ),
        "graph": (
            "graph" in modalities
            or any("graph" in task or task in ("node-classification", "link-prediction") for task in tasks)
            or any(tag in ("graph", "knowledge-graph", "gnn", "network") for tag in tags)
        ),
    }
    return [category for category in RESEARCH_CATEGORIES if matches[category]]
