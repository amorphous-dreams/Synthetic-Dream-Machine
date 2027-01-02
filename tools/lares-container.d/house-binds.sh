# DAM: makes the host house bind directories and names the unused socket path.
# Make every bound class as the operator, so the engine never makes one owned by root.
ensure_house() {
  for class in $HOUSE_CLASSES; do
    mkdir -p -- "$HOUSE/$class" || die "cannot make $HOUSE/$class — make it as the operator, then run again"
  done
  mkdir -p -- "$HOUSE/forge/benches" || die "cannot make $HOUSE/forge/benches"
  # The pūlama's state rests inside the hearth (a founding clears it); the keeper binds it at /pulama/state.
  mkdir -p -- "$HOUSE/hearth/pulama" || die "cannot make $HOUSE/hearth/pulama"
  # The one lock directory: the host's hands lock here and the forge binds it at /lar/lock (floor.lock).
  mkdir -p -- "$HOUSE/lock" || die "cannot make $HOUSE/lock"
  # The ewer's run dir: every body's seat socket, the forge's bound at /lar/run/ewer.
  mkdir -p -- "$HOUSE/run/ewer" || die "cannot make $HOUSE/run/ewer"
  mkdir -p -- "$HOUSE/run/ssh" || die "cannot make $HOUSE/run/ssh"
  chmod 700 "$HOUSE/run/ssh" || die "cannot chmod $HOUSE/run/ssh"
  # The forge's letter tray, bound at /lar/run/outbox: a letter a dark house could not take outlives the forge's container.
  mkdir -p -- "$HOUSE/run/forge-outbox" || die "cannot make $HOUSE/run/forge-outbox"
  # The helper service's rooms, intake, letter tray, and the words no door took (docker-compose.surface.yml `agathodaemon`).
  for eh_dir in realms/herm sensoriums/intake run/helper-outbox run/porch/unlanded; do mkdir -p -- "$HOUSE/$eh_dir" || die "cannot make $HOUSE/$eh_dir"; done
  # A host directory at pulama/socket mounts nowhere (the socket rides a named volume); the shim names it and never removes it.
  if [ -e "$HOUSE/pulama/socket" ]; then
    printf 'lares-container: %s mounts nowhere (the pūlama'"'"'s socket rides a named volume); remove it by hand: rm -r -- %s\n' "$HOUSE/pulama/socket" "$HOUSE/pulama/socket" >&2
  fi
}
