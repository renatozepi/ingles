"""Servidor de prueba sin caché: python3 herramientas/servidor.py 8795"""
import sys, os
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
class S(SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header('Cache-Control', 'no-store'); super().end_headers()
ThreadingHTTPServer(('127.0.0.1', int(sys.argv[1])), S).serve_forever()
