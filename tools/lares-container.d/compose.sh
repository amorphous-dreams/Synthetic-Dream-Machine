# DAM: selects the existing env file and carries compose calls across the host boundary.
ENV_ARGS=""
if [ -f "$ENV_FILE" ]; then ENV_ARGS=yes; fi

compose() {
  if [ -n "$ENV_ARGS" ]; then
    docker compose --env-file "$ENV_FILE" -f "$COMPOSE_FILE_PATH" "$@"
  else
    docker compose --env-file /dev/null -f "$COMPOSE_FILE_PATH" "$@"
  fi
}
