#!/bin/sh
set -eu

# Read-only discovery for external CLI backends (Codex live; Claude reserved).
# Never reads auth.json or credential files. Prints valid JSON and exits 0.

codex_bin="${PSTACK_CODEX_BIN:-codex}"
codex_home="${PSTACK_CODEX_HOME:-${CODEX_HOME:-$HOME/.codex}}"

run_json_probe() {
  if command -v node >/dev/null 2>&1; then
    node -e '
const fs = require("fs");
const path = require("path");

const codexInstalled = process.env.PROBE_CODEX_INSTALLED === "1";
const codexVersion = process.env.PROBE_CODEX_VERSION || "";
const codexHome = process.env.PROBE_CODEX_HOME || "";

function parseConfigToml(filePath) {
  const out = { model: null, model_reasoning_effort: null };
  try {
    const raw = fs.readFileSync(filePath, "utf8");
    for (const line of raw.split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith("#")) continue;
      if (trimmed.startsWith("[")) break; // top-level only
      const m = trimmed.match(/^(model|model_reasoning_effort)\s*=\s*"([^"]+)"/);
      if (m) out[m[1]] = m[2];
    }
  } catch (_) {}
  return out;
}

function parseModelsCache(filePath) {
  try {
    const data = JSON.parse(fs.readFileSync(filePath, "utf8"));
    if (!data || !Array.isArray(data.models)) return null;
    const list = data.models
      .filter((m) => m && m.visibility === "list" && typeof m.slug === "string")
      .sort((a, b) => (a.priority ?? 9999) - (b.priority ?? 9999))
      .map((m) => ({
        slug: m.slug,
        display_name: m.display_name || m.slug,
        description: m.description || "",
        default_reasoning_level: m.default_reasoning_level || "medium",
        supported_reasoning_levels: Array.isArray(m.supported_reasoning_levels)
          ? m.supported_reasoning_levels
              .map((r) => (typeof r === "string" ? r : r && r.effort))
              .filter(Boolean)
          : [],
      }));
    return list;
  } catch (_) {
    return null;
  }
}

let codex;
if (!codexInstalled) {
  codex = {
    status: "unavailable",
    installed: false,
    models: [],
  };
} else {
  const cfg = parseConfigToml(path.join(codexHome, "config.toml"));
  let models = parseModelsCache(path.join(codexHome, "models_cache.json"));
  let source = "models_cache";
  if (models === null) {
    source = "config_fallback";
    models = cfg.model
      ? [
          {
            slug: cfg.model,
            display_name: cfg.model,
            description: "Configured default from config.toml (models_cache.json unavailable)",
            default_reasoning_level: cfg.model_reasoning_effort || "medium",
            supported_reasoning_levels: ["low", "medium", "high", "xhigh"],
          },
        ]
      : [];
  }
  codex = {
    status: "available",
    installed: true,
    version: codexVersion || null,
    default_model: cfg.model,
    default_reasoning_effort: cfg.model_reasoning_effort,
    source,
    models,
  };
}

const result = {
  backends: {
    codex,
    claude: {
      status: "planned",
      installed: false,
      note: "Reserved external CLI slot; probe and bridge dispatch not yet implemented.",
      models: [],
    },
  },
};

process.stdout.write(JSON.stringify(result, null, 2) + "\n");
'
  elif command -v python3 >/dev/null 2>&1; then
    python3 - <<'PY'
import json
import os
import re

codex_installed = os.environ.get("PROBE_CODEX_INSTALLED") == "1"
codex_version = os.environ.get("PROBE_CODEX_VERSION") or ""
codex_home = os.environ.get("PROBE_CODEX_HOME") or ""

def parse_config_toml(path):
    out = {"model": None, "model_reasoning_effort": None}
    try:
        with open(path, "r", encoding="utf-8") as f:
            for line in f:
                s = line.strip()
                if not s or s.startswith("#"):
                    continue
                if s.startswith("["):
                    break
                m = re.match(r'^(model|model_reasoning_effort)\s*=\s*"([^"]+)"', s)
                if m:
                    out[m.group(1)] = m.group(2)
    except OSError:
        pass
    return out

def parse_models_cache(path):
    try:
        with open(path, "r", encoding="utf-8") as f:
            data = json.load(f)
        raw = data.get("models")
        if not isinstance(raw, list):
            return None
        items = [m for m in raw if isinstance(m, dict) and m.get("visibility") == "list" and isinstance(m.get("slug"), str)]
        items.sort(key=lambda m: m.get("priority", 9999))
        out = []
        for m in items:
            efforts = []
            for r in m.get("supported_reasoning_levels") or []:
                if isinstance(r, str):
                    efforts.append(r)
                elif isinstance(r, dict) and r.get("effort"):
                    efforts.append(r["effort"])
            out.append({
                "slug": m["slug"],
                "display_name": m.get("display_name") or m["slug"],
                "description": m.get("description") or "",
                "default_reasoning_level": m.get("default_reasoning_level") or "medium",
                "supported_reasoning_levels": efforts,
            })
        return out
    except (OSError, ValueError, TypeError):
        return None

if not codex_installed:
    codex = {"status": "unavailable", "installed": False, "models": []}
else:
    cfg = parse_config_toml(os.path.join(codex_home, "config.toml"))
    models = parse_models_cache(os.path.join(codex_home, "models_cache.json"))
    source = "models_cache"
    if models is None:
        source = "config_fallback"
        if cfg["model"]:
            models = [{
                "slug": cfg["model"],
                "display_name": cfg["model"],
                "description": "Configured default from config.toml (models_cache.json unavailable)",
                "default_reasoning_level": cfg["model_reasoning_effort"] or "medium",
                "supported_reasoning_levels": ["low", "medium", "high", "xhigh"],
            }]
        else:
            models = []
    codex = {
        "status": "available",
        "installed": True,
        "version": codex_version or None,
        "default_model": cfg["model"],
        "default_reasoning_effort": cfg["model_reasoning_effort"],
        "source": source,
        "models": models,
    }

result = {
    "backends": {
        "codex": codex,
        "claude": {
            "status": "planned",
            "installed": False,
            "note": "Reserved external CLI slot; probe and bridge dispatch not yet implemented.",
            "models": [],
        },
    }
}
print(json.dumps(result, indent=2))
PY
  else
    printf '%s\n' '{"backends":{"codex":{"status":"unavailable","installed":false,"models":[]},"claude":{"status":"planned","installed":false,"note":"Reserved external CLI slot; probe and bridge dispatch not yet implemented.","models":[]}}}'
  fi
}

codex_installed=0
codex_version=""
if command -v "$codex_bin" >/dev/null 2>&1; then
  codex_installed=1
  codex_version=$("$codex_bin" --version 2>/dev/null | head -n 1 || true)
elif [ -z "${PSTACK_CODEX_BIN:-}" ] && [ -x "$HOME/.local/bin/codex" ]; then
  codex_bin="$HOME/.local/bin/codex"
  codex_installed=1
  codex_version=$("$codex_bin" --version 2>/dev/null | head -n 1 || true)
fi

PROBE_CODEX_INSTALLED="$codex_installed" \
PROBE_CODEX_VERSION="$codex_version" \
PROBE_CODEX_HOME="$codex_home" \
run_json_probe
