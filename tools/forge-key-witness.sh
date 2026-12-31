#!/usr/bin/env bash
# forge-key-witness: a forge container restarts whatever happened to the login agent, because it binds a FOLDER and never a socket.
#
# Run it from a seat that reaches docker. It stands its own throwaway containers under its own name, with no network, off the forge's
# image as it rests here (image=<name> names another), and a key made on the spot. It touches no standing house and no person's key.
# Exit 0: every leg passed. 1: a leg fell. 2: this seat lacks something the witness needs.
set -u
image=lares-forge:local
for arg do case "$arg" in image=*) image=${arg#image=} ;; *) echo "forge-key-witness: use [image=<name>]" >&2; exit 2 ;; esac; done
for need in docker ssh-agent ssh-add ssh-keygen; do command -v "$need" >/dev/null || { echo "forge-key-witness: no $need here" >&2; exit 2; }; done
docker image inspect "$image" >/dev/null 2>&1 || { echo "forge-key-witness: no image $image rests here" >&2; exit 2; }
me=forge-key-witness-$$; tmp=$(mktemp -d /tmp/fkw.XXXXXX) || exit 2; agent=; fell=0
stop_agent() { [ -n "$agent" ] && { kill "$agent"; wait "$agent"; } 2>/dev/null; agent=; }
clear_all() { stop_agent; docker rm -f "$me-file" "$me-dir" "$me-link" >/dev/null 2>&1; rm -rf -- "$tmp"; }
trap clear_all EXIT; trap 'exit 1' INT TERM
leg() { if [ "$1" = 0 ]; then echo "PASS  $2"; else echo "FAIL  $2"; fell=1; fi; }
is() { [ "$1" = "$2" ]; leg $? "$3 (read $1, wanted $2)"; }
start_agent() { rm -f -- "$1"; ssh-agent -D -a "$1" >/dev/null 2>&1 & agent=$!; until [ -S "$1" ]; do kill -0 "$agent" 2>/dev/null || return 1; done; }
make() { # name, mount
  docker create --name "$1" --network none --user "$(id -u):$(id -g)" --mount "$2" -e SSH_AUTH_SOCK=/run/house-ssh/agent.sock --entrypoint sleep "$image" infinity >/dev/null
}
key_in() { docker exec "$me-dir" timeout 5 ssh-add -l >/dev/null 2>&1; echo $?; }
ssh-keygen -q -t ed25519 -N '' -f "$tmp/k" || exit 2
load() { SSH_AUTH_SOCK=$dir/agent.sock ssh-add -q "$tmp/k" 2>/dev/null; }

# THE FAULT, so a pass below means something: a container bound to the socket itself cannot start once that socket left.
mkdir "$tmp/file"; start_agent "$tmp/file/s" || { echo "forge-key-witness: no agent stands here" >&2; exit 2; }
make "$me-file" "type=bind,source=$tmp/file/s,target=/run/house-ssh/agent.sock" && docker start "$me-file" >/dev/null 2>&1; leg $? "a container bound to a socket starts while the socket stands"
docker stop -t 0 "$me-file" >/dev/null 2>&1; stop_agent; rm -f "$tmp/file/s"
if docker start "$me-file" >/dev/null 2>&1; then leg 1 "control: the same container falls once its socket left"; else leg 0 "control: the same container falls once its socket left"; fi

dir=$tmp/dir; mkdir "$dir"
make "$me-dir" "type=bind,source=$dir,target=/run/house-ssh,readonly" && docker start "$me-dir" >/dev/null 2>&1; leg $? "a container bound to the folder starts with no agent"
is "$(key_in)" 2 "no agent: ssh-add answers that none stands"
start_agent "$dir/agent.sock"; load; is "$(key_in)" 0 "an agent with a key reaches the running container, with no restart"
stop_agent; is "$(key_in)" 2 "the agent dies: the container sees none"
start_agent "$dir/agent.sock"; is "$(key_in)" 1 "a new agent stands with no key"
load; is "$(key_in)" 0 "its key loads: the container has it, still with no restart"
kill -KILL "$agent"; wait "$agent" 2>/dev/null; agent=; [ -S "$dir/agent.sock" ]; leg $? "a killed agent leaves its dead socket behind"
docker restart -t 0 "$me-dir" >/dev/null 2>&1; leg $? "the container restarts over the dead socket"
start_agent "$dir/agent.sock"; load; is "$(key_in)" 0 "after that restart a new agent's key reaches it"
if docker exec "$me-dir" touch /run/house-ssh/x 2>/dev/null; then leg 1 "the container cannot write the folder"; else leg 0 "the container cannot write the folder"; fi

# A QUESTION, not a leg: does a container bound through a link follow the link to a new place at its next start?
mkdir "$tmp/a" "$tmp/b"; ln -s "$tmp/a" "$tmp/link"; make "$me-link" "type=bind,source=$tmp/link,target=/seen,readonly" && docker start "$me-link" >/dev/null 2>&1; docker stop -t 0 "$me-link" >/dev/null 2>&1
ln -sfn "$tmp/b" "$tmp/link"; rmdir "$tmp/a"; echo here > "$tmp/b/word"
if ! docker start "$me-link" >/dev/null 2>&1; then echo "NOTE  a bind through a link does not start once the link moved"
elif [ "$(docker exec "$me-link" cat /seen/word 2>/dev/null)" = here ]; then echo "NOTE  a bind through a link follows it at the next start"
else echo "NOTE  a bind through a link starts, and does not follow it"; fi
exit $fell
