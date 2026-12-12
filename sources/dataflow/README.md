# DataFlow for Gugu

The app packages a Gugu-adapted DataFlow-WebUI canvas and the Apache-2.0 backend from OpenDCAI/DataFlow-WebUI at commit `2e95d40ad504a6b4ba9e71d335ad85e3b12a92b6`. This release provides supported text operators and uses OpenDCAI/DataFlow as the underlying engine.

## Runtime setup

Run `./setup-runtime.sh` from this directory with `uv` installed. It creates a Python 3.12 environment under `~/.cache/gugu-dataflow/.venv` and installs the declared runtime requirements. The desktop App program starts with this Python executable. Set `GUGU_DATAFLOW_PYTHON` to use another compatible environment. On Linux it downloads about 3.6 GB and takes 7 GB on disk. The script ends by starting the program once, which checks it and fills the compiled-file cache in `~/.cache/gugu-dataflow/pycache`. The canvas waits for startup before loading its panels. On a slow computer, the first launch can take several minutes. If the runtime is missing, the canvas shows the command to run on this computer; click Retry after setup or reopen the canvas. Up to two automatic retries are allowed while the page stays mounted. The Retry button remains available after a failed attempt.

Open the canvas from a Gugu chat or group to select a JSONL or JSON file from that chat's files. For generation or scoring, open Model Settings and enter your provider’s OpenAI-compatible base URL, model ID, and API key. The default endpoint is `https://api.openai.com/v1`. Use HTTPS for remote endpoints. Agent calls use `OPENAI_API_KEY` and optionally `OPENAI_BASE_URL` and `OPENAI_MODEL` from the local program environment.

The app program reads only the configured model endpoint and the selected chat file contents. Text sent through model operators is passed to the configured model provider. Task output files, the App key and imported datasets are stored in the local App data directory. An agent task ID gives other local agent sessions read access to that task's status and output. Share it only with intended recipients.

The Python server uses stdio and runs the FastAPI application in-process. It uses local Ray if available and reports the reason when falling back to the synchronous backend.

## Upstream source

- [OpenDCAI/DataFlow](https://github.com/OpenDCAI/DataFlow)
- [OpenDCAI/DataFlow-WebUI](https://github.com/OpenDCAI/DataFlow-WebUI/tree/2e95d40ad504a6b4ba9e71d335ad85e3b12a92b6)

The Gugu frontend changes are recorded in `frontend.patch`. See `rebuild-web.sh` for the upstream revision and build commands. The packaged backend is editable Python source in `backend/app`.
