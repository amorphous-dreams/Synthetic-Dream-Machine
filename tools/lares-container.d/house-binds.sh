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
  # The forge's own home dir, bound at /home/forge/.lares: a letter a dark house could not take outlives the forge's container.
  mkdir -p -- "$HOUSE/run/forge-home" || die "cannot make $HOUSE/run/forge-home"
  # A host directory at pulama/socket mounts nowhere (the socket rides a named volume); the shim names it and never removes it.
  if [ -e "$HOUSE/pulama/socket" ]; then
    printf 'lares-container: %s mounts nowhere (the pūlama'"'"'s socket rides a named volume); remove it by hand: rm -r -- %s\n' "$HOUSE/pulama/socket" "$HOUSE/pulama/socket" >&2
  fi
}
