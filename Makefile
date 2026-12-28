PY=.venv/bin/python
.PHONY: setup dev test build seed benchmark mojo smoke init
setup:
	uv venv --allow-existing -p 3.12
	uv pip install -r backend/requirements.txt
	npm ci --prefix frontend
init:
	$(PY) -m backend.storage
mojo:
	uv pip install mojo==1.3.0
	sh mojo/build.sh
dev:
	@$(PY) -m uvicorn backend.main:app & server=$$!; trap 'kill $$server 2>/dev/null || true' EXIT INT TERM; npm --prefix frontend run dev -- -H localhost
test:
	$(PY) -m pytest -q
	npm --prefix frontend test
build:
	$(PY) -m compileall -q backend
	npm --prefix frontend run build
benchmark:
	$(PY) -m backend.bench
seed:
	$(PY) scripts/seed.py
smoke:
	cd frontend && npx playwright test tests/smoke.spec.ts
