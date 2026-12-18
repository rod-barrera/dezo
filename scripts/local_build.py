"""Servidor de prueba de la compilación de Dezo en un puerto local efímero."""
from contextlib import contextmanager
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from threading import Thread


class Handler(SimpleHTTPRequestHandler):
    def do_GET(self):
        if not self.path.startswith("/dezo/"):
            self.send_error(404)
            return
        self.path = self.path[len("/dezo"):]
        super().do_GET()

    def log_message(self, *_):
        pass


@contextmanager
def serve(path):
    if not (path / "index.html").is_file():
        raise FileNotFoundError(f"No hay compilación en {path}. Ejecuta npm run build.")
    with ThreadingHTTPServer(("127.0.0.1", 0), partial(Handler, directory=path)) as server:
        thread = Thread(target=server.serve_forever, daemon=True)
        thread.start()
        try:
            yield f"http://127.0.0.1:{server.server_port}/dezo/"
        finally:
            server.shutdown()
            thread.join()
