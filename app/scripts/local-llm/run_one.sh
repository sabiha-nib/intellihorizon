#!/bin/bash
# Runs the benchmark for one GGUF model with llama.cpp's llama-server on loopback. Resumable (re-run to continue).
# Usage: run_one.sh <llama-server dir> <model.gguf> <label> <results dir> [threads] [extra bench.py args]
# Refuses to start if something already listens on port 8080, and checks the server reports the expected model,
# so results can never be recorded against the wrong model.
set -u
DIR=$1; MODEL=$2; LABEL=$3; OUT=$4; THREADS=${5:-4}; EXTRA=${6:-}
HERE=$(cd "$(dirname "$0")" && pwd)
if curl -sf http://127.0.0.1:8080/health >/dev/null 2>&1; then echo "port 8080 busy: refusing"; exit 3; fi
cd "$DIR"
LD_LIBRARY_PATH=. ./llama-server -m "$MODEL" --jinja -c 2048 -t "$THREADS" --host 127.0.0.1 --port 8080 --no-webui > /tmp/llama-$LABEL.log 2>&1 &
PID=$!
trap 'kill $PID 2>/dev/null; wait $PID 2>/dev/null' EXIT
for i in $(seq 1 120); do curl -sf http://127.0.0.1:8080/health >/dev/null && break; sleep 1; done
GOT=$(curl -sf http://127.0.0.1:8080/v1/models | python3 -c "import sys,json; print(json.load(sys.stdin)['data'][0]['id'])")
case "$GOT" in *"$(basename "$MODEL")"*) ;; *) echo "server reports $GOT, expected $(basename "$MODEL")"; exit 4;; esac
python3 "$HERE/bench.py" --server http://127.0.0.1:8080 --label "$LABEL" --out "$OUT" --pid $PID --budget 700 $EXTRA
