"""Bounded compression regressions for the HTTP transport."""
from __future__ import annotations

import gzip
import io
import random
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from threading import Event, Thread

import pytest

from bluebird_opendatasets import IntegrityError, NetworkError
from bluebird_opendatasets._http import Transport


class Response(io.BytesIO):
    status = 200

    def __init__(self, wire, length=True, encoding="gzip"):
        super().__init__(wire)
        self.headers = {"Content-Encoding": encoding}
        if length:
            self.headers["Content-Length"] = str(len(wire))


def test_gzip_transport_roundtrip(monkeypatch):
    raw = b"{}" * 100000
    wire = gzip.compress(raw, mtime=0)
    transport = Transport("https://example.org/", 1, 0)
    requests = []

    def open_(request, timeout):
        requests.append((request.get_header("Accept-encoding"), timeout))
        return Response(wire)

    monkeypatch.setattr(transport._opener, "open", open_)
    assert transport.get("data/catalog.json", len(raw)) == raw
    assert requests == [("gzip, identity", 1)]


@pytest.mark.parametrize("raw", [b"", b"x", b"x" * 100000, random.Random(1).randbytes(100000)],
                         ids=["empty", "one-byte", "compressible", "incompressible"])
@pytest.mark.parametrize("with_length", [True, False])
def test_exact_uncompressed_limits_and_gzip_overhead(raw, with_length, monkeypatch):
    transport = Transport("https://example.org/", 1, 0)
    wire = gzip.compress(raw, mtime=0)
    monkeypatch.setattr(transport._opener, "open", lambda *args, **kwargs: Response(wire, with_length))
    assert transport.get("data/catalog.json", len(raw)) == raw


@pytest.mark.parametrize("chunk_size", [1, 7, 65536])
def test_concatenated_gzip_members(chunk_size, monkeypatch):
    wire = gzip.compress(b"hello") + gzip.compress(b"") + gzip.compress(b" world")
    transport = Transport("https://example.org/", 1, 0)
    class FragmentedResponse(Response):
        def read1(self, size):
            return super().read1(min(size, chunk_size))

    monkeypatch.setattr(transport._opener, "open", lambda *args, **kwargs: FragmentedResponse(wire))
    assert transport.get("a.json", 11) == b"hello world"


@pytest.mark.parametrize("change", ["malformed", "truncated", "checksum", "trailing", "partial-member", "empty"])
def test_malformed_gzip_is_permanent_integrity_failure(change, monkeypatch):
    wire = gzip.compress(b"hello")
    wire = {
        "malformed": b"not gzip",
        "truncated": wire[:-1],
        "checksum": wire[:-8] + bytes([wire[-8] ^ 1]) + wire[-7:],
        "trailing": wire + b"junk",
        "partial-member": wire + wire[:3],
        "empty": b"",
    }[change]
    transport = Transport("https://example.org/", 1, 2)
    attempts = []

    def open_(*args, **kwargs):
        attempts.append(1)
        return Response(wire, length=False)

    monkeypatch.setattr(transport._opener, "open", open_)
    with pytest.raises(IntegrityError, match="gzip"):
        transport.get("a.json", 100)
    assert len(attempts) == 1


@pytest.mark.parametrize("with_length", [True, False])
def test_decoded_limit_enforced(with_length, monkeypatch):
    wire = gzip.compress(b"x" * 1000000, mtime=0)
    transport = Transport("https://example.org/", 1, 0)
    monkeypatch.setattr(transport._opener, "open", lambda *args, **kwargs: Response(wire, with_length))
    with pytest.raises(IntegrityError, match="size limit"):
        transport.get("a.json", 32)


@pytest.mark.parametrize("with_length", [True, False])
def test_encoded_limit_enforced(with_length, monkeypatch):
    # A legal gzip optional filename can consume wire bytes without producing
    # any decoded bytes. The encoded bound must hold without Content-Length.
    wire = gzip.compress(b"hello")
    wire = wire[:3] + bytes([wire[3] | 8]) + wire[4:10] + b"x" * 70000 + b"\0" + wire[10:]
    transport = Transport("https://example.org/", 1, 0)
    monkeypatch.setattr(transport._opener, "open", lambda *args, **kwargs: Response(wire, with_length))
    with pytest.raises(IntegrityError, match="size limit"):
        transport.get("a.json", 5)


def test_gzip_stall_obeys_retry_limit():
    requests = []
    done = Event()

    class Stall(BaseHTTPRequestHandler):
        def do_GET(self):
            requests.append(self.path)
            self.send_response(200)
            self.send_header("Content-Encoding", "gzip")
            self.send_header("Content-Length", "25")
            self.end_headers()
            done.wait(5)

        def log_message(self, *_):
            pass

    server = ThreadingHTTPServer(("127.0.0.1", 0), Stall)
    thread = Thread(target=server.serve_forever, daemon=True)
    thread.start()
    try:
        transport = Transport(f"http://127.0.0.1:{server.server_port}/", 0.25, 1)
        with pytest.raises(NetworkError, match="timeout"):
            transport.get("a.json", 100)
        assert requests == ["/a.json", "/a.json"]
    finally:
        done.set()
        server.shutdown()
        server.server_close()
        thread.join()


@pytest.mark.parametrize("encoding", ["br", "deflate", "gzip, identity", "gzip, gzip"])
def test_other_encodings_still_rejected(encoding, monkeypatch):
    transport = Transport("https://example.org/", 1, 0)
    wire = gzip.compress(b"hello")
    monkeypatch.setattr(transport._opener, "open", lambda *args, **kwargs: Response(wire, encoding=encoding))
    with pytest.raises(IntegrityError, match="Unsupported metadata content encoding"):
        transport.get("a.json", 100)


def test_wrong_encoded_content_length_is_rejected(monkeypatch):
    transport = Transport("https://example.org/", 1, 0)
    wire = gzip.compress(b"hello")
    response = Response(wire)
    response.headers["Content-Length"] = str(len(wire) + 5)
    monkeypatch.setattr(transport._opener, "open", lambda *args, **kwargs: response)
    with pytest.raises(IntegrityError, match="Content-Length"):
        transport.get("a.json", 100)


def test_concatenated_members_share_decoded_limit(monkeypatch):
    transport = Transport("https://example.org/", 1, 0)
    wire = gzip.compress(b"first") + gzip.compress(b"second")
    monkeypatch.setattr(transport._opener, "open", lambda *args, **kwargs: Response(wire))
    with pytest.raises(IntegrityError, match="size limit"):
        transport.get("a.json", 6)


def test_progress_does_not_reset_attempt_deadline(monkeypatch):
    transport = Transport("https://example.org/", 1, 1)
    wire = gzip.compress(b"hello")
    tick = 0.0
    attempts = []

    def clock():
        return tick

    class SlowResponse(Response):
        def read1(self, size):
            nonlocal tick
            tick += 0.6
            return super().read1(min(size, 3))

    def open_(*args, **kwargs):
        attempts.append(1)
        return SlowResponse(wire, length=False)

    monkeypatch.setattr("bluebird_opendatasets._http.time.monotonic", clock)
    monkeypatch.setattr("bluebird_opendatasets._http.time.sleep", lambda _: None)
    monkeypatch.setattr(transport._opener, "open", open_)
    with pytest.raises(NetworkError, match="timeout"):
        transport.get("a.json", 100)
    assert len(attempts) == 2


@pytest.mark.parametrize("headers,match", [
    ([("Content-Encoding", "gzip"), ("content-encoding", "br")], "content encoding"),
    ([("Content-Encoding", "gzip"), ("Content-Encoding", "gzip")], "content encoding"),
    ([("Content-Encoding", "identity"), ("Content-Encoding", "gzip")], "content encoding"),
    ([("Content-Encoding", "gzip, identity")], "content encoding"),
    ([("Content-Encoding", "\xa0gzip\xa0")], "content encoding"),
    ([("Content-Length", "25"), ("content-length", "26")], "Content-Length"),
    ([("Content-Length", "25, 26")], "Content-Length"),
    ([("Content-Length", "25, 25")], "Content-Length"),
    ([("Content-Length", "+25")], "Content-Length"),
    ([("Content-Length", "2_5")], "Content-Length"),
    ([("Content-Length", "²")], "Content-Length"),
])
def test_ambiguous_or_malformed_headers_fail_before_body(headers, match):
    requests = []
    done = Event()

    class InvalidHeaders(BaseHTTPRequestHandler):
        def do_GET(self):
            requests.append(self.path)
            self.send_response(200)
            for name, value in headers:
                self.send_header(name, value)
            self.end_headers()
            # No payload at all: a body read is a timeout, not a valid
            # header-integrity failure. The caller must reject immediately.
            done.wait(5)

        def log_message(self, *_):
            pass

    server = ThreadingHTTPServer(("127.0.0.1", 0), InvalidHeaders)
    thread = Thread(target=server.serve_forever, daemon=True)
    thread.start()
    try:
        transport = Transport(f"http://127.0.0.1:{server.server_port}/", 0.1, 1)
        with pytest.raises(IntegrityError, match=match):
            transport.get("a.json", 100)
        assert requests == ["/a.json"]
    finally:
        done.set()
        server.shutdown()
        server.server_close()
        thread.join()


@pytest.mark.parametrize("compressed", [False, True])
def test_identical_numeric_content_lengths_accepted(compressed):
    raw = b"hello"
    wire = gzip.compress(raw) if compressed else raw

    class EqualLengths(BaseHTTPRequestHandler):
        def do_GET(self):
            self.send_response(200)
            self.send_header("Content-Encoding", "gzip" if compressed else "identity")
            self.send_header("Content-Length", str(len(wire)))
            self.send_header("content-length", "00" + str(len(wire)))
            self.end_headers()
            self.wfile.write(wire)

        def log_message(self, *_):
            pass

    server = ThreadingHTTPServer(("127.0.0.1", 0), EqualLengths)
    thread = Thread(target=server.serve_forever, daemon=True)
    thread.start()
    try:
        transport = Transport(f"http://127.0.0.1:{server.server_port}/", 1, 0)
        assert transport.get("a.json", len(raw)) == raw
    finally:
        server.shutdown()
        server.server_close()
        thread.join()



@pytest.mark.parametrize("encoding,compressed", [
    (" \tGZip\t ", True),
    (" \tIdEnTiTy\t ", False),
])
def test_http_content_encoding_allows_space_and_tab(encoding, compressed):
    raw = b"hello"
    wire = gzip.compress(raw) if compressed else raw

    class ValidEncoding(BaseHTTPRequestHandler):
        def do_GET(self):
            self.send_response(200)
            self.send_header("Content-Encoding", encoding)
            self.send_header("Content-Length", str(len(wire)))
            self.end_headers()
            self.wfile.write(wire)

        def log_message(self, *_):
            pass

    server = ThreadingHTTPServer(("127.0.0.1", 0), ValidEncoding)
    thread = Thread(target=server.serve_forever, daemon=True)
    thread.start()
    try:
        transport = Transport(f"http://127.0.0.1:{server.server_port}/", 1, 0)
        assert transport.get("a.json", len(raw)) == raw
    finally:
        server.shutdown()
        server.server_close()
        thread.join()
