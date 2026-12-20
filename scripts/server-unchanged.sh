#!/bin/sh
# Succeeds when nothing the server's image is made of differs between two commits. Fails
# when something does, and when a commit isn't there to compare with.
exec git diff --quiet "$1" "$2" -- \
  apps/server packages/core package.json package-lock.json .npmrc .dockerignore \
  docker-compose.yml
