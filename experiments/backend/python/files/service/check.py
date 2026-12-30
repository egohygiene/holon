"""Run the generated service on an ephemeral loopback port with no external I/O."""

from http.client import HTTPConnection
import json
from pathlib import Path
from runpy import run_path
from threading import Thread
import unittest

ROOT = Path(__file__).resolve().parent
listen = run_path(str(ROOT / "server.py"))["listen"]


class SmokeTest(unittest.TestCase):
    def test_contract_and_isolation(self):
        api = json.loads((ROOT / "openapi.json").read_bytes())
        self.assertEqual(api["openapi"], "3.1.0")
        self.assertEqual(list(api["paths"]), ["/health"])
        operation = api["paths"]["/health"]["get"]
        schema = operation["responses"]["200"]["content"]["application/json"]["schema"]
        self.assertEqual(schema, {
            "type": "object", "additionalProperties": False, "required": ["status"],
            "properties": {"status": {"type": "string", "const": "ok"}},
        })
        with listen() as server:
            host, port = server.server_address
            self.assertEqual(host, "127.0.0.1")
            self.assertGreater(port, 0)
            worker = Thread(target=server.serve_forever, kwargs={"poll_interval": 0.05}, daemon=True)
            worker.start()
            try:
                for path in ("/health", "/", "/server.py", "/.env", "/health?sample=1"):
                    connection = HTTPConnection(host, port, timeout=3)
                    try:
                        connection.request("GET", path)
                        reply = connection.getresponse()
                        body = reply.read()
                        self.assertEqual(reply.getheader("Content-Type"), "application/json")
                        self.assertEqual(reply.getheader("Cache-Control"), "no-store")
                        self.assertEqual(reply.getheader("Content-Length"), str(len(body)))
                        if path == "/health":
                            self.assertEqual(reply.status, 200)
                            self.assertEqual(json.loads(body), {"status": schema["properties"]["status"]["const"]})
                        else:
                            self.assertEqual(reply.status, 404)
                            self.assertEqual(json.loads(body), {"error": "not-found"})
                    finally:
                        connection.close()
            finally:
                server.shutdown()
                worker.join(timeout=3)
                self.assertFalse(worker.is_alive())

    def test_port_range(self):
        for port in (-1, 65536):
            with self.assertRaises(ValueError):
                listen(port)


if __name__ == "__main__":
    unittest.main()
