from concurrent.futures import ThreadPoolExecutor

import httpx
from dataflow.core import LLMServingABC


class GuguModelError(RuntimeError):
    pass


def run_operator(operator, run_params, servings):
    # Some upstream operators catch serving failures and return empty output.
    # Preserve the model error at the pipeline boundary even in that case.
    try:
        return operator.run(**run_params)
    finally:
        for serving in servings.values():
            if serving.failure is not None:
                raise serving.failure from None


class GuguOpenAIServing(LLMServingABC):
    def __init__(self, key, url, model):
        self.url = url
        self.model = model
        self.failure = None
        self.client = httpx.Client(
            headers={"Authorization": f"Bearer {key}"}, timeout=25, follow_redirects=False
        )

    def start_serving(self):
        pass

    def cleanup(self):
        self.client.close()

    def generate_from_input(self, user_inputs, system_prompt="", json_schema=None):
        return self.generate_from_conversations([
            [{"role": "system", "content": system_prompt}, {"role": "user", "content": text}]
            for text in user_inputs
        ], json_schema=json_schema)

    def generate_from_conversations(self, conversations, json_schema=None):
        def generate(messages):
            payload = {"model": self.model, "messages": messages, "temperature": 0}
            if json_schema:
                payload["response_format"] = {
                    "type": "json_schema",
                    "json_schema": {"name": "dataflow", "strict": True, "schema": json_schema},
                }
            try:
                response = self.client.post(self.url, json=payload)
            except httpx.HTTPError:
                raise GuguModelError("OpenAI request failed. Check the network and try again.") from None
            if response.status_code in {401, 403}:
                raise GuguModelError("OpenAI refused the configured API key or project access.")
            if response.status_code == 429:
                try:
                    code = response.json()["error"]["code"]
                except (ValueError, KeyError, TypeError):
                    code = None
                if code in {"insufficient_quota", "credit_balance_exhausted"}:
                    raise GuguModelError("OpenAI API credits are exhausted (429).")
                raise GuguModelError("OpenAI API rate limit reached (429).")
            if not response.is_success:
                raise GuguModelError(f"OpenAI request failed (HTTP {response.status_code}).")
            try:
                content = response.json()["choices"][0]["message"]["content"]
            except (ValueError, IndexError, KeyError, TypeError):
                raise GuguModelError("OpenAI returned an invalid text response.") from None
            if not isinstance(content, str) or not content.strip():
                raise GuguModelError("OpenAI returned an empty text response.")
            return content

        try:
            with ThreadPoolExecutor(max_workers=4) as workers:
                return list(workers.map(generate, conversations))
        except GuguModelError as error:
            self.failure = error
            raise
