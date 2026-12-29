# Contributing

Run `make setup` and optionally `make mojo`. Use a separate local database for experiments. Include a reproducing test for fixes. Check `make test build` and the Playwright workflow described in the README. Format Python with Ruff and frontend sources with Prettier.

For kernel changes, include the CPU, compiler version, input shape, metric, seed, warmups, repetitions and accuracy comparison. Keep generated libraries, model weights, private documents and local databases out of commits.

The API acceptance test reads the required route list from Info.md. It runs in the regular backend suite and can also target a hosted test instance with WORKSPACE_DIR enabled via `.venv/bin/python scripts/acceptance.py https://your-test-host`. The script creates a fresh workspace key, updates settings, indexes text, searches, benchmarks and deletes its collection and benchmark. A workspace file and activity records remain.

Run the UI checks in frontend with `npx playwright test`. Set UI_URL for a separate console and DEMO_URL for the browser-only demo. The suite writes temporary test data. Use a disposable environment.
