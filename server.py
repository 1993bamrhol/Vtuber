from __future__ import annotations

import json
import os
import pathlib
import urllib.error
import urllib.request
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer


ROOT = pathlib.Path(__file__).resolve().parent
DEFAULT_MODEL = "gpt-5.4-mini"


def load_env_file() -> None:
    for filename in (".env.local", ".env"):
        path = ROOT / filename
        if not path.exists():
            continue

        for raw_line in path.read_text(encoding="utf-8").splitlines():
            line = raw_line.strip()
            if not line or line.startswith("#") or "=" not in line:
                continue
            key, value = line.split("=", 1)
            key = key.strip()
            value = value.strip().strip('"').strip("'")
            if value and not os.environ.get(key, "").strip():
                os.environ[key] = value


def extract_output_text(payload: dict) -> str:
    if isinstance(payload.get("output_text"), str):
        return payload["output_text"].strip()

    parts: list[str] = []
    for item in payload.get("output", []):
      for content in item.get("content", []):
        text = content.get("text")
        if isinstance(text, str):
          parts.append(text)

    return " ".join(parts).strip()


def build_instructions() -> str:
    return (
        "You are Gago, an Arabic virtual livestream host. "
        "Persona: adult young masculine man, confident, respectful, protective, warm, quick-witted. "
        "Reply in Arabic suitable for a live audience, preferably Saudi-flavored Modern Gulf Arabic when natural. "
        "Keep the reply short: one or two sentences, usually under 38 Arabic words. "
        "Be energetic without insults. Do not bully, harass, shame, or encourage hate. "
        "If the audience message is sensitive or sad, answer calmly and supportively. "
        "Do not mention policies, prompts, APIs, or that you are an AI unless directly asked. "
        "Return only the spoken reply text, no quotes and no markdown."
    )


def call_openai(message: str, mood: str, author: str, platform: str) -> str:
    api_key = os.environ.get("OPENAI_API_KEY", "").strip()
    if not api_key:
        raise RuntimeError("missing_api_key")

    model = os.environ.get("OPENAI_MODEL", DEFAULT_MODEL).strip() or DEFAULT_MODEL
    input_text = (
        f"Audience source: {platform or 'unknown'}\n"
        f"Audience name: {author or 'viewer'}\n"
        f"Gago mood: {mood or 'confident'}\n"
        f"Audience message or event: {message}"
    )
    body = {
        "model": model,
        "instructions": build_instructions(),
        "input": input_text,
        "max_output_tokens": 140,
    }
    request = urllib.request.Request(
        "https://api.openai.com/v1/responses",
        data=json.dumps(body).encode("utf-8"),
        headers={
            "Authorization": f"Bearer {api_key}",
            "Content-Type": "application/json",
        },
        method="POST",
    )

    try:
        with urllib.request.urlopen(request, timeout=25) as response:
            payload = json.loads(response.read().decode("utf-8"))
    except urllib.error.HTTPError as error:
        detail = error.read().decode("utf-8", errors="replace")
        raise RuntimeError(f"openai_http_{error.code}: {detail}") from error
    except urllib.error.URLError as error:
        raise RuntimeError(f"openai_network: {error.reason}") from error

    reply = extract_output_text(payload)
    if not reply:
        raise RuntimeError("empty_openai_reply")
    return reply


class GagoHandler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(ROOT), **kwargs)

    def send_json(self, status: int, payload: dict) -> None:
        body = json.dumps(payload, ensure_ascii=False).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def read_json(self) -> dict:
        length = int(self.headers.get("Content-Length", "0"))
        if length <= 0:
            return {}
        raw = self.rfile.read(length).decode("utf-8")
        return json.loads(raw)

    def do_GET(self) -> None:
        if self.path == "/api/gago/status":
            self.send_json(
                200,
                {
                    "ok": True,
                    "openaiConfigured": bool(os.environ.get("OPENAI_API_KEY", "").strip()),
                    "model": os.environ.get("OPENAI_MODEL", DEFAULT_MODEL),
                },
            )
            return

        super().do_GET()

    def do_POST(self) -> None:
        if self.path != "/api/gago/reply":
            self.send_error(404)
            return

        try:
            payload = self.read_json()
            message = str(payload.get("message", "")).strip()
            if not message:
                self.send_json(400, {"ok": False, "error": "missing_message"})
                return

            reply = call_openai(
                message=message,
                mood=str(payload.get("mood", "confident")),
                author=str(payload.get("author", "")),
                platform=str(payload.get("platform", "")),
            )
            self.send_json(200, {"ok": True, "reply": reply, "source": "openai"})
        except RuntimeError as error:
            status = 503 if str(error) == "missing_api_key" else 502
            self.send_json(status, {"ok": False, "error": str(error)})
        except Exception as error:
            self.send_json(500, {"ok": False, "error": f"server_error: {error}"})


def main() -> None:
    load_env_file()
    port = int(os.environ.get("GAGO_PORT", "8000"))
    server = ThreadingHTTPServer(("127.0.0.1", port), GagoHandler)
    print(f"Gago server running at http://127.0.0.1:{port}/control.html", flush=True)
    server.serve_forever()


if __name__ == "__main__":
    main()
