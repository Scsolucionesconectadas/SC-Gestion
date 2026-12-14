"""Loopback server for concurrent browser tests of the static application."""
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer


class TestServer(ThreadingHTTPServer):
    request_queue_size = 128


class SiteHandler(SimpleHTTPRequestHandler):
    # Reuse loopback sockets when parallel browsers load the ERP's ES modules.
    protocol_version = "HTTP/1.1"
    timeout = 10

    def send_head(self):
        path = self.path.split("?", 1)[0]
        if path not in ("/", "/index.html", "/404.html", "/agents.html", "/portal.html", "/activar.html", "/prototipo.html") and (
            not path.startswith("/assets/") or "%" in path or ".." in path or "\\" in path
        ):
            return self.send_error(404)
        return super().send_head()

    def list_directory(self, path):
        return self.send_error(404)


with TestServer(("127.0.0.1", 4173), SiteHandler) as server:
    server.serve_forever()
