import json
import tempfile
import threading
import unittest
from http.server import BaseHTTPRequestHandler,HTTPServer
from pathlib import Path
from wattbench import Meter,benchmark,workload


class CollectorTests(unittest.TestCase):
    def test_package_counter_wrap(self):
        with tempfile.TemporaryDirectory() as tmp:
            path=Path(tmp)/"energy";path.write_text("90")
            with Meter([(path,100)]) as m:path.write_text("12")
            self.assertAlmostEqual(m.joules,.000022)
    def test_real_loopback_http_and_no_fictitious_energy(self):
        class Fixture(BaseHTTPRequestHandler):
            def do_POST(self):
                request=json.loads(self.rfile.read(int(self.headers["Content-Length"])))
                if self.path!="/api/generate" or request["stream"]:self.send_error(400);return
                self.send_response(200);self.end_headers();self.wfile.write(b'{"done":true,"response":"transport"}')
            def log_message(self,*args):pass
        w=workload(Path(__file__).parents[1]/"public/workload.json")
        with HTTPServer(("127.0.0.1",0),Fixture) as server:
            thread=threading.Thread(target=server.serve_forever);thread.start()
            try:r=benchmark(w,["protocol-fixture"],1,server.server_port,[])
            finally:server.shutdown();thread.join()
        self.assertEqual(r["rows"][0]["count"],len(w["test"]))
        self.assertEqual(r["rows"][0]["correct"],sum(x["label"]=="transport" for x in w["test"]))
        self.assertIsNone(r["rows"][0]["joules"])
        self.assertNotIn(w["test"][0]["text"],json.dumps(r))
