"""DataFlow operations supported by the Gugu text-dataset integration."""
import json
import os
from urllib.parse import urlsplit
from pathlib import Path

# Match the reviewed DataFlow entry points. In particular, don't run operators
# which accept Python source, arbitrary local paths, or remote destinations.
OPERATORS = {
    "PromptedGenerator": ({"system_prompt", "user_prompt", "json_schema"}, {"input_key", "output_key"}),
    "PromptedFilter": ({"system_prompt", "min_score", "max_score"}, {"input_key", "output_key"}),
    "Text2MultiHopQAGenerator": ({"seed", "lang", "num_q"}, {"input_key", "output_key", "output_meta_key"}),
    "FormatStrPromptedGenerator": ({"system_prompt", "prompt_template", "json_schema"}, {"output_key"}),
    "ColonEndFilter": (set(), {"input_key", "output_key"}),
    "RemoveRepeatSentenceFilter": (set(), {"input_key", "output_key"}),
}
LLM_OPERATORS = {name for name in OPERATORS if name not in {"ColonEndFilter", "RemoveRepeatSentenceFilter"}}
DEFAULT_BASE_URL = "https://api.openai.com/v1"
DEFAULT_MODEL = "gpt-4o-mini"
APP_SERVING = "gugu-openai"
AGENT_SERVING = "gugu-agent-openai"

class ModelSettingsError(ValueError):
    pass


def completion_url(base_url: str) -> str:
    base_url = base_url.strip().rstrip("/")
    try:
        url = urlsplit(base_url)
        url.port
    except ValueError:
        raise ModelSettingsError("Enter a valid OpenAI-compatible base URL.") from None
    loopback = url.hostname in {"localhost", "127.0.0.1", "::1"}
    if (len(base_url) > 2048 or any(c.isspace() or c == "\\" for c in base_url)
            or not url.hostname or url.username is not None or url.password is not None
            or url.query or url.fragment
            or not (url.scheme == "https" or url.scheme == "http" and loopback)):
        raise ModelSettingsError("Use an HTTPS base URL, or HTTP for a local loopback endpoint.")
    if base_url.endswith("/chat/completions"):
        return base_url
    return f"{base_url}/chat/completions"


def model_settings(serving_id: str) -> tuple[str, str, str]:
    if serving_id == AGENT_SERVING:
        base_url = os.environ.get("OPENAI_BASE_URL", DEFAULT_BASE_URL)
        model = os.environ.get("OPENAI_MODEL", DEFAULT_MODEL)
        key = os.environ.get("OPENAI_API_KEY", "")
    else:
        data_dir = Path(os.environ["GUGU_EXTENSION_DATA_DIR"])
        config_file = data_dir / "model-settings.json"
        if config_file.is_file():
            try:
                config_file.chmod(0o600)
                config = json.loads(config_file.read_text(encoding="utf-8"))
                base_url, model, key = (config[field] for field in ("baseUrl", "model", "key"))
            except (OSError, ValueError, TypeError, KeyError):
                raise ModelSettingsError("Save the endpoint and key again in DataFlow Model Settings.") from None
        else:
            key_file = data_dir / "model-key.txt"
            key = ""
            if key_file.is_file():
                key_file.chmod(0o600)
                key = key_file.read_text(encoding="utf-8")
            base_url, model = DEFAULT_BASE_URL, DEFAULT_MODEL
    if not all(isinstance(value, str) for value in (base_url, model, key)):
        raise ModelSettingsError("Save the endpoint and key again in DataFlow Model Settings.")
    if not model.strip() or len(model) > 256 or any(ord(c) < 32 for c in model):
        raise ModelSettingsError("Enter a valid model ID in DataFlow Model Settings.")
    key = key.strip()
    if len(key) > 4096 or any(ord(c) < 33 or ord(c) > 126 for c in key):
        raise ModelSettingsError("Enter a valid API key in DataFlow Model Settings.")
    return key, completion_url(base_url), model.strip()
