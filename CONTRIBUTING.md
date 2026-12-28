# Contributing

Run `make setup` and optionally `make mojo`. Use a separate local database for experiments. Include a reproducing test for fixes. Check `make test build` and the Playwright workflow described in the README. Format Python with Ruff and frontend sources with Prettier.

For kernel changes, include the CPU, compiler version, input shape, metric, seed, warmups, repetitions and accuracy comparison. Keep generated libraries, model weights, private documents and local databases out of commits.
