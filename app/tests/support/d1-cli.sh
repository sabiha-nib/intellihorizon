#!/bin/bash
# Test-only: see d1-cli.ts. Ignores "d1 execute DB --local --config X".
exec bun "$(dirname "$0")/d1-cli.ts" "$@"
