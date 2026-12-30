"""A local health endpoint for the Holon service experiment. Never expose it."""

import argparse
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

HOST = "127.0.0.1"


def response(path: str) -> tuple[int, bytes]:
    if path == "/health":
        return 200, b'{"status":"ok"}\n'
    return 404, b'{"error":"not-found"}\n'


class Handler(BaseHTTPRequestHandler):
    server_version = "HolonFixture"
    sys_version = ""
    timeout = 3

    def log_message(self, format, *args):
        # The fixture needs no request paths, query text or headers in logs.
        pass

    def do_GET(self):
        status, body = response(self.path)
        self.send_response(status)
        self.send_header("Content-Type", "application/json")
        self.send_header("Cache-Control", "no-store")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)


def listen(port: int = 0) -> ThreadingHTTPServer:
    if not 0 <= port <= 65535:
        raise ValueError("port out of range")
    return ThreadingHTTPServer((HOST, port), Handler)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--port", type=int, default=0, help="Loopback port. Zero selects a free port.")
    args = parser.parse_args()
    if not 0 <= args.port <= 65535:
        parser.error("port out of range")
    with listen(args.port) as server:
        print(f"http://{HOST}:{server.server_port}/health", flush=True)
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass


if __name__ == "__main__":
    main()
