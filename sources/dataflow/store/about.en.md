Lay out on a canvas every step that turns raw text into data you can use. If one step is throwing away good rows, open that step and see.

Pick a JSONL or JSON file from the chat's folder and connect operators after it: **generate** questions, answers and new text, **filter** out rows that fall short, **refine** what is there, and **score** the results. After a run, each operator's output can be previewed and downloaded on its own.

If you would rather not connect things yourself, ask an agent: it looks up the operators, submits the run for you and comes back later for the results.

The operators and engine come from the open-source OpenDCAI DataFlow, and the canvas is adapted from DataFlow-WebUI (Apache-2.0).

**What you need**

- A computer. Before first use, set up the Python 3.12 runtime: the canvas shows the command. On Linux it downloads about 3.6 GB and takes 7 GB on disk, over an hour on a slow connection.
- Your own model for operators that use one, such as generating and scoring: enter an OpenAI-compatible endpoint, model ID and API key in Model Settings. The text being processed is sent to that endpoint.
- No key for operators that do not use a model, such as rule-based filters.
