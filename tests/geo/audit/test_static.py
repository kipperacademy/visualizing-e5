"""Exercise the same mounted dist as ./start without starting a model session."""

from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from app import app


@pytest.mark.skipif(not Path('dist/index.html').exists(), reason='run npm run build first')
def test_lab_documents_and_discovery():
    client = TestClient(app)
    for path in ('/', '/training/', '/inference/', '/full-training/', '/methodology/'):
        document = client.get(path)
        assert document.status_code == 200 and document.text.count('<h1>') == 1
        assert 'href="/guides.css"' in document.text
        assert ('type="module"' in document.text) == (path == '/')
        if path != '/':
            redirect = client.get(path.rstrip('/'), follow_redirects=False)
            assert redirect.status_code in (301, 307, 308)
            assert redirect.headers['location'].endswith(path)
    for path, mime in [('/guides.css', 'text/css'), ('/social/e5-lab.png', 'image/png'),
                       ('/robots.txt', 'text/plain'), ('/sitemap.xml', 'application/xml')]:
        response = client.get(path)
        assert response.status_code == 200 and response.content
        assert response.headers['content-type'].startswith(mime)
    for path in ('/pt-br/', '/nonexistent/', '/api/missing', '/docs/geo/production-baseline.json'):
        assert client.get(path).status_code == 404
