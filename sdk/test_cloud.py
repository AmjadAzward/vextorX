import httpx
import pytest
from .vectorx import Client


def test_cloud_transfer(monkeypatch):
    seen = []

    def respond(req):
        assert "X-API-Key" not in req.headers
        seen.append((req.method, req.content))
        return httpx.Response(200, content=b"Cloud sample")

    with httpx.Client(transport=httpx.MockTransport(respond)) as cloud:
        monkeypatch.setattr(httpx, "stream", cloud.stream)
        monkeypatch.setattr(httpx, "put", cloud.put)
        client = Client(key="local-only")
        monkeypatch.setattr(client, "upload", lambda cid, name, data: (cid, name, data))
        url = "https://objects.example.test/doc?signature=example"
        assert client.import_object(1, "doc.txt", url) == (
            1,
            "doc.txt",
            b"Cloud sample",
        )
        client.export_results(url, {"hits": []})
        assert seen == [("GET", b""), ("PUT", b'{"hits":[]}')]
        with pytest.raises(ValueError):
            client.import_object(1, "doc.txt", "http://example.test/file")
