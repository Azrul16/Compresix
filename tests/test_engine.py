import pytest
from fastapi.testclient import TestClient

from engine.constraints import graph, repair, verify
from engine.pipeline import compress
from server.app import create_app


def test_api():
    key = "a" * 48
    origin = "chrome-extension://" + "b" * 32
    with TestClient(
        create_app(key, origin), base_url="http://127.0.0.1:8765"
    ) as client:
        assert client.get("/v1/health").status_code == 403
        client.headers.update({"authorization": "Bearer " + key, "origin": origin})
        assert (
            client.get(
                "/v1/health", headers={"origin": "https://example.org"}
            ).status_code
            == 403
        )
        assert (
            client.post("/v1/tokenize", json={"text": "a" * 66000}).status_code == 413
        )
        assert (
            client.post("/v1/compress", json={"text": "Do not use JWT."}).json()[
                "saved"
            ]
            == 0
        )
        assert (
            client.post("/v1/verify", json={"text": "A", "candidate": "B"}).json()[
                "valid"
            ]
            is False
        )
        assert client.get("/v1/stats").json()["requests"] == 1


@pytest.mark.parametrize(
    "bad",
    [
        "Use JWT.",
        "Do not use JWT 2.",
        "If offline use JWT.",
        "",
        "Do not use JWT. Add OAuth.",
    ],
)
def test_repair(bad):
    a = "I would like you to build a site.\nDo not use JWT."
    b = "Build a site.\n" + bad
    assert verify(a, b)
    result, n = repair(a, b)
    assert n <= 2 and not verify(a, result)


def test_scope():
    t = "Build a Django application with PostgreSQL. Do not use JWT. Use session authentication instead."
    g = graph(t)
    assert g[1]["polarity"] == "negative" and g[2]["dependencies"] == [1]
    assert compress("I would like you to build a site.", neural=False)["saved"] > 0
    assert compress("বাংলা লিখুন", neural=False)["saved"] == 0


def test_json():
    a = '[    123456789123456789,   -0,   "    "  ]'
    result = compress(a, neural=False)
    assert result["text"] == '[123456789123456789,-0,"    "]'
    assert not verify(a, result["text"])
    assert verify(a, '[123456789123456789,0," "]')


def test_neural():
    from engine.runtime import MODEL, nli

    if not MODEL.exists():
        pytest.skip("optional model not installed")
    a = "Explain cats.\nExplain cats."
    result = compress(a, budget=5000)
    assert "NLI" in result["method"] and not verify(a, result["text"])
    assert nli.score("The door is open.", "The door is not open.") < 0.85
    nli.unload()
    assert nli.session is None


def test_userscript_pairing_requires_key_and_rejects_site_origin():
    key = "u" * 40
    with TestClient(
        create_app(key, "userscript"), base_url="http://127.0.0.1:8765"
    ) as client:
        assert client.get("/v1/health").status_code == 403
        auth = {"Authorization": f"Bearer {key}"}
        assert client.get("/v1/health", headers=auth).status_code == 200
        assert (
            client.get(
                "/v1/health", headers={**auth, "Origin": "https://chatgpt.com"}
            ).status_code
            == 403
        )
