"""DataFlow's Gugu stdio server. The HTTP routes run via ASGI, inside this process."""
import asyncio
import base64
import fcntl
from concurrent.futures import ThreadPoolExecutor, wait
from functools import cache
import hashlib
import json
import os
from pathlib import Path
import re
import secrets
import sys
import time
import uuid

import httpx

BUNDLE = Path(__file__).resolve().parent
sys.path.insert(0, str(BUNDLE / "backend"))
# Library imports and worker processes may print. Reserve the original stdout
# descriptor exclusively for MCP. Never forward dependency logs over stdio.
protocol = os.fdopen(os.dup(1), "w", encoding="utf-8", buffering=1)
null = os.open(os.devnull, os.O_WRONLY)
os.dup2(null, 1)
os.close(null)

from app.gugu_policy import AGENT_SERVING, APP_SERVING, LLM_OPERATORS, OPERATORS, ModelSettingsError, model_settings

from app.gugu_storage import write_json

DATA_DIR = Path(os.environ["GUGU_EXTENSION_DATA_DIR"]).resolve()
RUNTIME = DATA_DIR / "webui"
DATA = RUNTIME / "data"
DATA.mkdir(parents=True, exist_ok=True, mode=0o700)
os.chdir(RUNTIME)
os.environ["PYTHONPATH"] = str(BUNDLE / "backend")
settings_paths = {
    "BASE_DIR": RUNTIME, "RESOURCE_DIR": DATA, "DATAFLOW_CORE_DIR": DATA / "dataflow_core",
    "DATA_REGISTRY": DATA / "data_registry.yaml", "TASK_REGISTRY": DATA / "task_registry.json",
    "PIPELINE_REGISTRY": DATA / "pipeline_registry.json", "SERVING_REGISTRY": DATA / "serving_registry.yaml",
    "TEXT2SQL_DATABASE_REGISTRY": DATA / "text2sql_database_registry.yaml",
    "TEXT2SQL_DATABASE_MANAGER_REGISTRY": DATA / "text2sql_database_manager_registry.yaml",
    "OPS_JSON_PATH": DATA / "ops.json", "PREFERENCES_PATH": DATA / "user_preferences.json",
    "SQLITE_DB_DIR": DATA / "text2sql_dbs", "CACHE_DIR": RUNTIME / "cache_local",
}
os.environ.update({key: str(value) for key, value in settings_paths.items()})
SESSIONS = DATA / "jobs"
CACHE = Path(settings_paths["CACHE_DIR"])
ACTIVE = {"queued", "pending", "running"}
SESSIONS.mkdir(exist_ok=True, mode=0o700)
MAX_DATA = 25 * 1024 * 1024
MAX_MESSAGE = 840_000
ID = re.compile(r"[a-f0-9]{32}")
FILE = re.compile(r"[^/\\\x00]{1,140}\.(?:jsonl|json)", re.I)
ray_available = None
ray_fallback_reason = None
jobs = ThreadPoolExecutor(max_workers=1)


class UserError(Exception):
    pass


def load_backend():
    from app.main import app as candidate, startup_refresh_ops_cache
    startup_refresh_ops_cache()
    return candidate


@cache
def startup():
    return jobs.submit(load_backend)


def app():
    return startup().result()


async def request(method, path, query=None, body=None):
    transport = httpx.ASGITransport(app=app(), raise_app_exceptions=False)
    async with httpx.AsyncClient(transport=transport, base_url="http://dataflow.internal") as client:
        response = await client.request(method, path, params=query, json=body)
        if response.headers.get("content-type", "").startswith("application/json"):
            payload = response.json()
        else:
            payload = {"code": response.status_code, "message": "DataFlow backend request failed."}
        return {"status": response.status_code, "data": payload}


def asgi(method, path, query=None, body=None):
    app()
    return asyncio.run(request(method, path, query, body))


def checked(response):
    value = response["data"]
    if response["status"] >= 400 or value.get("code") != 200:
        raise UserError(value.get("message") or "DataFlow request failed.")
    return value.get("data")


def envelope(data, status=200):
    return {"status": status, "data": {"success": status == 200, "data": data, "code": status}}


def owner(meta):
    if meta.get("gugu/caller") == "app":
        return "app"
    return str(meta.get("gugu/agent") or "local")


def agent_directory(meta):
    name = hashlib.sha256(owner(meta).encode()).hexdigest()[:24]
    path = DATA / "imports" / name
    path.mkdir(parents=True, exist_ok=True, mode=0o700)
    return path


def valid_dataset_name(name):
    if not isinstance(name, str) or not FILE.fullmatch(name):
        raise UserError("Select a .jsonl or .json text dataset.")
    return name


def register_dataset(path, name):
    return checked(asgi("POST", "/api/v1/datasets/", body={
        "name": name, "root": str(path), "pipeline": "core_text", "meta": {}
    }))


def import_chunk(args, meta):
    if owner(meta) != "app":
        raise UserError("Dataset upload is only available in the App.")
    root = agent_directory(meta)
    name = valid_dataset_name(args.get("name"))
    transfer = args.get("transfer", "")
    if not isinstance(transfer, str) or not ID.fullmatch(transfer):
        raise UserError("Invalid dataset transfer identifier.")
    folder = root / transfer
    folder.mkdir(exist_ok=True, mode=0o700)
    target = folder / name
    partial = folder / ".upload"
    try:
        raw = base64.b64decode(args.get("bytes", ""), validate=True)
    except (ValueError, TypeError):
        raise UserError("Invalid dataset chunk.") from None
    if target.exists() and args.get("finish"):
        return register_dataset(target, args.get("label") or name)
    start = args.get("offset")
    actual = partial.stat().st_size if partial.exists() else 0
    if start != actual or len(raw) > 480_000 or actual + len(raw) > MAX_DATA:
        raise UserError("Dataset chunk offset or size is invalid.")
    with partial.open("ab") as stream:
        stream.write(raw)
    if args.get("finish"):
        partial.chmod(0o600)
        partial.replace(target)
        return register_dataset(target, args.get("label") or name)
    return {"offset": actual + len(raw)}


def normalize_operator(op, serving):
    if not isinstance(op, dict) or op.get("name") not in OPERATORS:
        raise UserError("This release supports the text operators listed on the DataFlow canvas.")
    name = op["name"]
    allowed_init, allowed_run = OPERATORS[name]
    params = op.get("params") or {}
    output = {"name": name, "location": op.get("location", [0, 0]), "params": {}}
    for part, allowed in (("init", allowed_init), ("run", allowed_run)):
        values = []
        for item in params.get(part, []):
            if not isinstance(item, dict):
                raise UserError("Invalid operator argument.")
            key = item.get("name")
            flexible_text_key = (name == "FormatStrPromptedGenerator" and part == "run"
                                 and isinstance(key, str) and re.fullmatch(r"input_[A-Za-z0-9_]+", key))
            if key not in allowed and not flexible_text_key:
                if key in {"llm_serving", "storage"}:
                    continue
                raise UserError(f"{name}: unsupported {part} argument {key}.")
            value = item.get("value")
            if value is None:
                value = item.get("default_value")
            if value is None:
                continue
            if key == "prompt_template" and (
                not isinstance(value, dict)
                or value.get("cls_name", "FormatStrPrompt") != "FormatStrPrompt"
            ):
                raise UserError("Use a FormatStrPrompt text template.")
            values.append({"name": key, "value": value})
        output["params"][part] = values
    if name in LLM_OPERATORS:
        output["params"]["init"].append({"name": "llm_serving", "value": serving})
    return output


def normalized_config(config, serving):
    result = dict(config)
    operators = result.get("operators", [])
    if not isinstance(operators, list) or not 1 <= len(operators) <= 25:
        raise UserError("Choose between 1 and 25 operators.")
    result["operators"] = [normalize_operator(op, serving) for op in operators]
    result["file_path"] = ""
    return result


def job_path(task_id):
    if not isinstance(task_id, str) or not ID.fullmatch(task_id):
        raise UserError("Invalid DataFlow task identifier.")
    return SESSIONS / f"{task_id}.json"


def indexed_outputs(upstream_id, step_count):
    if not re.fullmatch(r"[a-f0-9]{12}", upstream_id):
        raise UserError("Invalid DataFlow execution identifier.")
    return [f"{upstream_id}_output/dataflow_cache_step_step{step + 1}.jsonl"
            for step in range(step_count)]


def task_error(message, cause=None):
    def first_line(text):
        if not isinstance(text, str):
            return ""
        return next((line.strip() for line in text.splitlines() if line.strip()), "")

    summary, reason = first_line(message), first_line(cause)
    if "has no attribute 'endswith'" in reason:
        reason = f"输入列应是文本（{reason}）"
    detail = f"{summary}。{reason}" if summary and reason and reason not in summary else summary or reason
    detail = detail.replace(str(DATA_DIR), "[App data]")
    return (detail or "DataFlow worker failed.")[:300]


def execution_error(record):
    output = record.get("output") or {}
    failed = next((entry for entry in (output.get("operators_detail") or {}).values()
                   if entry.get("status") == "failed"), {})
    message = output.get("error") or output.get("error_message") or record.get("error_message")
    if not message and failed.get("name"):
        message = f"执行Operator失败: {failed['name']}"
    return task_error(message, output.get("original_error") or failed.get("error"))


def recover_job(path, job):
    lock_path = path.with_suffix(".lock")
    if job["status"] not in ACTIVE or not lock_path.exists():
        return job
    with lock_path.open("rb") as lock:
        try:
            fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
        except BlockingIOError:
            return job
        # A live worker holds the lock until its final snapshot is on disk.
        job = json.loads(path.read_text(encoding="utf-8"))
        if job["status"] not in ACTIVE:
            return job
        upstream_id = job.get("upstream_id")
        registry_path = Path(settings_paths["TASK_REGISTRY"])
        execution = {}
        if upstream_id and registry_path.exists():
            execution = json.loads(registry_path.read_text(encoding="utf-8")).get("tasks", {}).get(upstream_id, {})
        if execution.get("status") in {"success", "completed", "failed", "cancelled"}:
            job["status"] = execution["status"]
            if job["status"] == "failed":
                job["error"] = execution_error(execution)
        else:
            job.update(status="failed", error="DataFlow stopped before the task finished. Submit a new run to retry.")
        write_json(path, job)
        return job


def read_job(task_id, meta):
    path = job_path(task_id)
    try:
        result = json.loads(path.read_text(encoding="utf-8"))
    except FileNotFoundError:
        raise UserError("DataFlow task not found.") from None
    caller = owner(meta)
    # An unlisted, random agent task ID is the share link across local sessions.
    # App runs and legacy private runs retain their original scope.
    shareable = caller != "app" and result["owner"] != "app" and result.get("share_with_task_id")
    if result["owner"] != caller and not shareable:
        raise UserError("DataFlow task not found.")
    return recover_job(path, result)


def ray_start_failure(error):
    if isinstance(error, ImportError):
        return "The Ray runtime could not be imported."
    detail = str(error).casefold()
    explanations = (
        (("auth", "token"), "Ray could not authenticate its local cluster."),
        (("address already in use", "port is already"), "A local port needed by Ray was already in use."),
        (("timed out", "timeout"), "The local Ray cluster did not become ready before its startup deadline."),
        (("permission denied", "operation not permitted"), "Ray lacked permission to start a local worker or socket."),
        (("memory", "plasma"), "Ray could not allocate local worker memory."),
    )
    for fragments, explanation in explanations:
        if any(fragment in detail for fragment in fragments):
            return explanation
    return f"Ray local cluster failed to start ({type(error).__name__})."


def init_ray():
    global ray_available, ray_fallback_reason
    if ray_available is None:
        try:
            import ray
            # This local cluster uses a token generated only for this process.
            os.environ.pop("RAY_AUTH_TOKEN_PATH", None)
            os.environ["RAY_AUTH_TOKEN"] = secrets.token_hex(32)
            ray.init(address="local", num_cpus=1, include_dashboard=False,
                     _node_ip_address="127.0.0.1", log_to_driver=False)
        except Exception as error:
            ray_available = False
            ray_fallback_reason = ray_start_failure(error)
        else:
            ray_available = True
    return ray_available


def execute(job, pipeline_id, lock):
    try:
        with (SESSIONS / ".execution.lock").open("ab") as execution_lock:
            fcntl.flock(execution_lock, fcntl.LOCK_EX)
            execute_pipeline(job, pipeline_id)
    finally:
        lock.close()


def execute_pipeline(job, pipeline_id):
    path = job_path(job["task_id"])
    try:
        write_json(path, {**job, "status": "running"})
        asynchronous = init_ray()
        job.update(status="running", executor="ray" if asynchronous else "sync")
        if not asynchronous:
            job["fallback_reason"] = ray_fallback_reason
        write_json(path, job)
        endpoint = "/api/v1/tasks/execute-async" if asynchronous else "/api/v1/tasks/execute"
        result = checked(asgi("POST", endpoint, {"pipeline_id": pipeline_id}))
        upstream_id = result["task_id"]
        job.update(upstream_id=upstream_id, outputs=indexed_outputs(upstream_id, job["step_count"]))
        write_json(path, job)
        if asynchronous:
            while True:
                time.sleep(0.75)
                result = checked(asgi("GET", f"/api/v1/tasks/execution/{upstream_id}/status"))
                if result["status"] not in ACTIVE:
                    break
        job["status"] = result["status"]
        if job["status"] == "failed":
            from app.core.container import container
            record = container.task_registry._read().get("tasks", {}).get(upstream_id, {})
            job["error"] = execution_error(record)

    except UserError as error:
        job.update(status="failed", error=task_error(str(error)))
    except Exception:
        job.update(status="failed", error="DataFlow worker failed.")
    write_json(path, job)


def launch(config, meta):
    is_app = owner(meta) == "app"
    serving = APP_SERVING if is_app else AGENT_SERVING
    config = normalized_config(config, serving)
    if any(op["name"] in LLM_OPERATORS for op in config["operators"]):
        try:
            key, _, _ = model_settings(serving)
        except ModelSettingsError as error:
            raise UserError(str(error)) from None
        if not key:
            source = "DataFlow Model Settings" if is_app else "the OPENAI_API_KEY environment variable"
            raise UserError(f"Configure the API key in {source}.")
    pipeline = checked(asgi("POST", "/api/v1/pipelines/", body={
        "name": f"Run {uuid.uuid4().hex[:12]}", "config": config, "tags": ["gugu-run"]
    }))
    task_id = uuid.uuid4().hex
    job = {"task_id": task_id, "owner": owner(meta), "status": "queued",
           "step_count": len(config["operators"]), "share_with_task_id": not is_app}
    path = job_path(task_id)
    lock = path.with_suffix(".lock").open("xb")
    try:
        fcntl.flock(lock, fcntl.LOCK_EX)
        write_json(path, job)
        jobs.submit(execute, job, pipeline["id"], lock)
    except BaseException:
        lock.close()
        raise
    return {"task_id": task_id, "status": "queued"}


def run_pipeline(args, meta):
    config = args.get("config")
    if not isinstance(config, dict):
        raise UserError("Supply a pipeline config with an operators array and input rows.")
    rows = args.get("rows")
    if not isinstance(rows, list) or not rows or any(not isinstance(row, dict) for row in rows):
        raise UserError("Supply at least one JSON object in rows.")
    folder = agent_directory(meta) / uuid.uuid4().hex
    folder.mkdir(mode=0o700)
    path = folder / "input.jsonl"
    path.write_text("".join(json.dumps(row, ensure_ascii=False) + "\n" for row in rows), encoding="utf-8")
    path.chmod(0o600)
    label = "Gugu agent input"
    # Agent inputs are registered for execution and kept out of the App's dataset picker.
    dataset = register_dataset(path, label)
    return launch({**config, "input_dataset": dataset["id"]}, meta)


def status(args, meta):
    job = read_job(args["task_id"], meta)
    return {key: job[key] for key in ("task_id", "status", "error", "executor", "fallback_reason") if key in job}


def display_log(line):
    marker = "Storage initialized with dataset: "
    if marker in line:
        head, _, path = line.partition(marker)
        return head + marker + Path(path).name
    return line.replace(str(DATA_DIR), "[App data]")


def display_logs(lines):
    return [display_log(line) for line in (lines or []) if isinstance(line, str)]


def preview(args, meta, ui=False):
    job = read_job(args["task_id"], meta)
    step = args.get("step")
    limit = args.get("limit", 5)
    if isinstance(limit, bool) or not isinstance(limit, int) or not 1 <= limit <= 50:
        raise UserError("Preview limit must be between 1 and 50.")
    if step is not None and (isinstance(step, bool) or not isinstance(step, int) or not 0 <= step < 25):
        raise UserError("Step must be a zero-based operator index.")
    if not job.get("upstream_id"):
        return {"task_id": job["task_id"], "status": job["status"], "sample_data": []}
    if not ui and "outputs" in job:
        return preview_files(job, step, limit)
    path = f"/api/v1/tasks/execution/{job['upstream_id']}/result"
    result = checked(asgi("GET", path, {"limit": limit, **({"step": step} if step is not None else {})}))
    if not ui:
        result = {k: result[k] for k in ("sample_data", "total_count", "step", "operator_status") if k in result}
    else:
        result.pop("cache_file", None)
        result["logs"] = display_logs(result.get("logs"))
        result["operator_logs"] = {key: display_logs(lines)
                                   for key, lines in (result.get("operator_logs") or {}).items()}
    result.update(task_id=job["task_id"], status=job["status"])
    return result


def preview_files(job, step, limit):
    paths = job["outputs"]
    if step is not None and step >= len(paths):
        raise UserError("The requested step is not part of this task.")
    if step is None:
        step = next((i for i in reversed(range(len(paths))) if (CACHE / paths[i]).is_file()), 0)
    path = CACHE / paths[step]
    rows, count = [], 0
    try:
        with path.open(encoding="utf-8") as stream:
            for line in stream:
                try:
                    row = json.loads(line)
                except json.JSONDecodeError:
                    continue
                if len(rows) < limit:
                    rows.append(row)
                count += 1
    except FileNotFoundError:
        pass
    return {"task_id": job["task_id"], "status": job["status"], "step": step,
            "sample_data": rows, "total_count": count}


def app_dataset_allowed(row, meta):
    root = Path(row["root"]).resolve()
    return root.is_relative_to(agent_directory(meta)) or root.is_relative_to(DATA / "dataflow_core" / "example_data")


def require_app_dataset(dataset_id, meta):
    from app.core.container import container
    row = container.dataset_registry.get(dataset_id)
    if not row or not app_dataset_allowed(row, meta):
        raise UserError("Dataset not found.")


def require_app_pipeline(pipeline_id):
    pipeline = checked(asgi("GET", f"/api/v1/pipelines/{pipeline_id}"))
    if "gugu-run" in pipeline.get("tags", []):
        raise UserError("Pipeline not found.")
    return pipeline


def output_chunk(task_id, step, offset, meta):
    job = read_job(task_id, meta)
    if job["status"] not in {"completed", "success"}:
        raise UserError("Wait for the DataFlow task to complete before exporting.")
    if isinstance(step, bool) or not isinstance(step, int) or not 0 <= step < 25:
        raise UserError("Step must be a zero-based operator index.")
    if isinstance(offset, bool) or not isinstance(offset, int) or offset < 0:
        raise UserError("Invalid output offset.")
    paths = job.get("outputs", [])
    if paths and step >= len(paths):
        raise UserError("The requested step is not part of this task.")
    path = CACHE / (paths[step] if paths else indexed_outputs(job["upstream_id"], step + 1)[step])
    try:
        with path.open("rb") as stream:
            stream.seek(offset)
            chunk = stream.read(384_000)
            more = bool(stream.read(1))
    except FileNotFoundError:
        raise UserError("This step has no output file.") from None
    return {"bytes": base64.b64encode(chunk).decode(), "next_offset": offset + len(chunk) if more else None}


def proxy(args, meta):
    if owner(meta) != "app":
        raise UserError("The WebUI bridge is only available in the App.")
    method, path = args.get("method", "").upper(), args.get("path", "")
    query, body = args.get("query") or {}, args.get("body")
    if not re.fullmatch(r"/api/v1/[A-Za-z0-9_/-]+", path):
        raise UserError("Invalid WebUI route.")
    group = path.split("/")[3]
    if method == "POST" and path == "/api/v1/tasks/execute-async":
        pipeline_id = query.get("pipeline_id", "")
        if not re.fullmatch(r"[A-Za-z0-9_-]{1,100}", pipeline_id):
            raise UserError("Select a saved pipeline.")
        pipeline = require_app_pipeline(pipeline_id)
        dataset = pipeline["config"].get("input_dataset")
        dataset_id = dataset.get("id") if isinstance(dataset, dict) else dataset
        if not isinstance(dataset_id, str):
            raise UserError("Select a dataset.")
        require_app_dataset(dataset_id, meta)
        return envelope(launch(pipeline["config"], meta))
    matched = re.fullmatch(r"/api/v1/tasks/execution/([a-f0-9]{32})/(status|result|log|download)", path)
    if method == "GET" and matched:
        task_id, action = matched.groups()
        job = read_job(task_id, meta)
        if action == "download":
            return envelope(output_chunk(task_id, query.get("step"), query.get("offset", 0), meta))
        if action == "result":
            return envelope(preview({**query, "task_id": task_id}, meta, ui=True))
        if action == "status":
            details = {}
            if job.get("upstream_id"):
                details = checked(asgi("GET", f"/api/v1/tasks/execution/{job['upstream_id']}/status"))
            return envelope({**details, **status({"task_id": task_id}, meta)})
        if not job.get("upstream_id"):
            return envelope([])
        result = checked(asgi("GET", f"/api/v1/tasks/execution/{job['upstream_id']}/log", query))
        return envelope(display_logs(result))
    if method == "GET" and group in {"text2sql_database", "text2sql_database_manager"}:
        return envelope([])
    if group == "serving":
        models = [{"id": APP_SERVING, "name": "OpenAI-compatible model",
                   "cls_name": "APILLMServing_request", "params": []}]
        if method == "GET" and path.rstrip("/") == "/api/v1/serving":
            return envelope(models)
        if method == "GET" and path == f"/api/v1/serving/{APP_SERVING}":
            return envelope(models[0])
        raise UserError("Set your model key in the DataFlow App Settings tab.")
    if group == "tasks" and method == "GET" and path in {"/api/v1/tasks/stats", "/api/v1/tasks/executions"}:
        records = [read_job(p.stem, meta) for p in SESSIONS.glob("*.json")
                   if json.loads(p.read_text(encoding="utf-8")).get("owner") == owner(meta)]
        if path.endswith("/stats"):
            return envelope({state: sum(j["status"] == state for j in records)
                             for state in ("queued", "running", "completed", "failed", "cancelled")})
        return envelope([{k: j[k] for k in ("task_id", "status")} for j in records])
    if group == "datasets":
        if method == "GET" and path.rstrip("/") == "/api/v1/datasets":
            response = asgi(method, path, query)
            if response["status"] == 200:
                response["data"]["data"] = [
                    row for row in response["data"]["data"] if app_dataset_allowed(row, meta)
                ]
            return response
        selected = re.fullmatch(r"/api/v1/datasets/(?:(?:pandas_type_sample|preview|columns)/)?([A-Za-z0-9_-]+)", path)
        if method in {"GET", "DELETE"} and selected and selected[1] != "list_dir":
            app()
            require_app_dataset(selected[1], meta)
            return asgi(method, path, query)
    if group == "pipelines" and method in {"GET", "POST", "PUT", "DELETE"}:
        if path.rstrip("/") not in {"/api/v1/pipelines", "/api/v1/pipelines/templates", "/api/v1/pipelines/validate"}:
            require_app_pipeline(path.rsplit("/", 1)[-1])
        if method in {"POST", "PUT"} and isinstance(body, dict) and isinstance(body.get("config"), dict):
            body["config"]["file_path"] = ""
            body["tags"] = [tag for tag in (body.get("tags") or []) if tag != "gugu-run"]
        response = asgi(method, path, query, body)
        if method == "GET" and path.rstrip("/") == "/api/v1/pipelines" and response["status"] == 200:
            response["data"]["data"] = [p for p in response["data"]["data"] if "gugu-run" not in p.get("tags", [])]
        return response
    if group == "operators" and method == "GET":
        return asgi(method, path, query)
    # The canvas reads preferences before mounting. Let that read report progress during
    # a slow import without spending the page's entire request timeout in Python.
    if method == "GET" and group == "preferences" and not wait([startup()], timeout=3).done:
        return envelope(None, status=202)
    if group in {"preferences", "prompts", "json_schemas"} and method in {"GET", "POST", "PUT", "DELETE"}:
        return asgi(method, path, query, body)
    raise UserError("This WebUI route is unavailable in the Gugu App.")


def list_skills(_args, _meta):
    return sorted(p.parent.name for p in (BUNDLE / "skills").glob("*/SKILL.md"))


def get_skill(args, _meta):
    name = args.get("name")
    if name not in list_skills({}, {}):
        raise UserError("Unknown DataFlow skill.")
    return (BUNDLE / "skills" / name / "SKILL.md").read_text(encoding="utf-8")


def list_operators(args, _meta):
    app()
    from app.core.container import container
    registry = container.operator_registry
    name = args.get("name")
    lang = "en" if args.get("lang") == "en" else "zh"
    if name:
        result = registry.get_op_details(name, lang=lang)
        if result is None:
            raise UserError("Unknown or unavailable DataFlow operator.")
        return result
    return [{"name": op, "parameter": registry.get_op_details(op, lang=lang)["parameter"]}
            for op in registry.op_obj_map]


def define(description, properties=None, required=(), visibility=None):
    schema = {"type": "object", "properties": properties or {}, "required": list(required),
              "additionalProperties": False}
    return {"description": description, "inputSchema": schema,
            **({"_meta": {"ui": {"visibility": [visibility]}}} if visibility else {})}


string = {"type": "string"}
integer = {"type": "integer"}
obj = {"type": "object"}
tools = {
    "list_skills": (define("List the bundled DataFlow skills."), list_skills),
    "get_skill": (define("Read a bundled SKILL.md file.", {"name": string}, ("name",)), get_skill),
    "list_operators": (define("List supported operator parameters or inspect one operator.",
                              {"name": string, "lang": {"enum": ["zh", "en"]}}), list_operators),
    "run_pipeline": (define("Queue a DataFlow text pipeline. The task ID grants read access to its status and results to other local agent sessions. Share it only with intended recipients. Operator params use init/run lists of name/value pairs.",
                            {"config": obj, "rows": {"type": "array", "items": obj}},
                            ("config", "rows")), run_pipeline),
    "pipeline_status": (define("Check a queued DataFlow task.", {"task_id": string},
                               ("task_id",)), status),
    "preview_step": (define("Read the first N rows of a task's zero-based operator output.",
                            {"task_id": string, "step": integer, "limit": integer},
                            ("task_id",)), preview),
    "webui_request": (define("Internal DataFlow WebUI request.",
                              {"method": string, "path": string, "query": obj, "body": {}},
                              ("method", "path"), "app"), proxy),
    "import_dataset_chunk": (define("Import a user-selected Gugu chat dataset chunk.",
                                    {"name": string, "label": string, "transfer": string, "offset": integer,
                                     "bytes": string, "finish": {"type": "boolean"}},
                                    ("name", "transfer", "offset", "bytes", "finish"), "app"), import_chunk),
}


def result_for(message):
    method = message.get("method")
    params = message.get("params") or {}
    if method == "initialize":
        return {"protocolVersion": params.get("protocolVersion", "2024-11-05"),
                "capabilities": {"tools": {}}, "serverInfo": {"name": "dataflow", "version": "0.2.0"}}
    if method == "ping":
        return {}
    if method == "tools/list":
        return {"tools": [dict(name=name, **schema) for name, (schema, _) in tools.items()]}
    if method == "tools/call":
        entry = tools.get(params.get("name"))
        if not entry:
            return {"content": [{"type": "text", "text": "Unknown DataFlow tool."}], "isError": True}
        try:
            value = entry[1](params.get("arguments") or {}, params.get("_meta") or {})
            encoded = value if isinstance(value, str) else json.dumps(value, ensure_ascii=False)
            if len(encoded.encode()) > MAX_MESSAGE:
                raise UserError("Response is too large. Request fewer preview rows or one operator.")
            if params["name"] in {"webui_request", "import_dataset_chunk"}:
                return {"content": [], "structuredContent": value}
            return {"content": [{"type": "text", "text": encoded}]}
        except UserError as error:
            return {"content": [{"type": "text", "text": str(error)}], "isError": True}
        except Exception:
            return {"content": [{"type": "text", "text": "DataFlow could not complete the request."}], "isError": True}
    return None


if __name__ == "__main__":
    for line in sys.stdin:
        try:
            message = json.loads(line)
            if "id" not in message:
                continue
            response = {"jsonrpc": "2.0", "id": message["id"]}
            result = result_for(message)
            if result is None:
                response["error"] = {"code": -32601, "message": "Method not found"}
            else:
                response["result"] = result
            print(json.dumps(response, ensure_ascii=False), file=protocol)
        except (ValueError, TypeError) as error:
            print(json.dumps({"jsonrpc": "2.0", "id": None,
                              "error": {"code": -32700, "message": "Invalid MCP request."}}), file=protocol)
