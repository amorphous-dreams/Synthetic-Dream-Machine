"""Does a house hold every page of the folders it was fed? usage: pages-read-back.py <copy> <house>     env LARES: the house's CLI, words split

Two readings, one answer. THE DISK: each fed file still stands under the house, or went, or changed. THE STORE: each page reads back through the
house's own CLI, word for word and field for field, a wiki's pages and its bag's beneath; and each page a mark takes away stays away. An old draft folder empties into the `personal/` beside it, so its files count apart.
Exit 1 where a page went from the disk, reads back as nothing, reads other words, or came back over its mark."""
import collections, filecmp, json, os, re, shlex, subprocess, sys, time, urllib.parse
copy, house = (os.path.abspath(p) for p in sys.argv[1:3])
LARES, STEP = shlex.split(os.environ.get("LARES", "lares")), 60
# A save stamps these, and the layer names itself: none of them carries a person's words.
STAMPS = {"title", "text", "bag", "revision", "created", "modified", "creator", "modifier"}
SKIP = {".git", "repos", "shelves", "recovery"}
# WHAT THE HOUSE DRAWS AGAIN FOR ITSELF, and so may read otherwise with nobody's words lost: the forge's list of one repository's files, a
# page rendered from another, and TiddlyWiki's own book of where its files lie.
OURS = re.compile(r"/forge/[^/]+/(shard/|manifest)|^\$:/config/OriginalTiddler|\$__config_OriginalTiddler")
drawn = lambda title, said: bool(OURS.search(title)) or "rendered-from" in said
# A page calls its own section by `#/slot` in a file, and by the whole address in the store, where a rename can follow it.
short_calls = lambda title, text: text.replace("slot=`" + title + "#/", "slot=`#/")
AHU = re.compile(r"\s*(<<~ ?/?ahu|<<\^|<<!DOCTYPE|```|\"\$[a-z-]+\"\s*=)")

def files(root):
    for at, dirs, names in os.walk(root):
        dirs[:] = [d for d in dirs if d not in SKIP]
        for name in names:
            if not os.path.islink(os.path.join(at, name)): yield os.path.relpath(os.path.join(at, name), root)

def disk():
    seen = collections.Counter(); gone = []
    for rel in files(copy):
        parts, there = rel.split(os.sep), os.path.join(house, rel)
        if "draft" in parts[:-1]:
            i = parts.index("draft"); moved = os.path.exists(os.path.join(house, *parts[:i], "personal", *parts[i + 1:])); waits = os.path.exists(there)
            word = "in personal" if moved and not waits else "waiting" if waits else "NOWHERE"
            seen["old draft " + word] += 1
            if word == "NOWHERE": gone.append(rel)
        elif not os.path.exists(there) and OURS.search(rel): seen["the house's own list, moved on"] += 1
        elif not os.path.exists(there): seen["gone"] += 1; gone.append(rel)
        else: seen["same" if filecmp.cmp(os.path.join(copy, rel), there, shallow=False) else "changed"] += 1
    return seen, gone

def fields(head): return {m[1]: m[2] for m in (re.match(r"([^:]+): ?(.*)$", line) for line in head.split("\n")) if m}
def page(path):
    """A file as its page: title, body, fields, and whether it holds a meme whole; None where it names no title."""
    try: text = open(path, encoding="utf-8", newline="").read()
    except UnicodeDecodeError: return None
    if path.endswith(".mem"):
        title = re.search(r'^title\s*=\s*"(.*)"$', text, re.M)
        return (title[1], re.sub(r"```toml meta\n.*?\n```\n", "", text, flags=re.S), {}, True) if title else None
    if path.endswith(".tid"): head, _, body = text.partition("\n\n"); said = fields(head)
    elif path.endswith(".json") and not os.path.exists(path + ".meta"):
        try: held = json.loads(text)
        except ValueError: return None
        said = held[0] if isinstance(held, list) and len(held) == 1 else held
        if not isinstance(said, dict) or not all(isinstance(v, str) for v in said.values()): return None
        body = said.get("text", ""); said = {k: v for k, v in said.items() if k != "text"}
    elif os.path.exists(path + ".meta"): said, body = fields(open(path + ".meta", encoding="utf-8").read()), text
    else: return None
    return (said["title"], body, said, False) if said.get("title") else None

def ask(*words):
    """The house's answer, asked again where it came back unread: a house still pouring answers late."""
    for turn in range(3):
        ran = subprocess.run([*LARES, "get", *words], capture_output=True, text=True, stdin=subprocess.DEVNULL, timeout=120)
        if "form=text" in words and ran.returncode == 0: return ran.stdout
        try: return json.loads(ran.stdout)["data"]["entries"]
        except (ValueError, KeyError, TypeError): time.sleep(2 * turn)
    raise SystemExit(f"pages-read-back: no answer to {words[1][:120]}: {(ran.stdout + ran.stderr)[-300:]}")

def wikis():
    """Each fed wiki, its bag's folder beneath it, and the address both read back at."""
    for kind in ("faces", "realms"):
        for name in sorted(os.listdir(os.path.join(copy, kind))) if os.path.isdir(os.path.join(copy, kind)) else ():
            shelves = [os.path.join(copy, kind, name, shelf) for shelf in ("wikis", "bags")]
            for wiki in sorted({w for shelf in shelves if os.path.isdir(shelf) for w in os.listdir(shelf)}):
                yield [os.path.join(shelf, wiki) for shelf in shelves], f"{name}:lar:///" if kind == "faces" else f"lar://{name}/" if wiki == name else f"{name}:lar://{wiki}/"

def store(roots, address):
    seen, found, held, marks = collections.Counter(), collections.defaultdict(list), {}, set()
    for root, rel in ((root, rel) for root in roots for rel in files(root)):
        if rel.endswith(".kapae"):
            mark = json.load(open(os.path.join(root, rel), encoding="utf-8"))
            if mark.get("kapae") == "raised" and mark.get("title"): marks.add(mark["title"])
            continue
        if rel.endswith(".meta") or "draft" in rel.split(os.sep)[:-1]: continue
        read = page(os.path.join(root, rel))
        if read is None: found["a file that names no page"].append(rel); continue
        if read[0] in held:
            # The wiki's own page stands over its bag's, so the first one read answers.
            if root == roots[0]: found["two files, one title"].append(read[0])
            else: seen["a bag's page beneath the wiki's own"] += 1; continue
        held[read[0]] = read
    short, squeeze = lambda t: re.sub(r"^[a-z0-9-]+:(?=lar:)", "", t), lambda s: re.sub(r"\s+", " ", s)
    titles = sorted(t for t in held if "]" not in t); found["a bracket in the title, unasked"] = sorted(t for t in held if "]" in t)
    # A page another layer writes over the mark stands by right; any other title a mark names answers nothing.
    away = sorted(t for t in marks if t not in held and "]" not in t); seen["a mark"] += len(marks)
    for k in range(0, len(away), STEP):
        for e in ask("title=" + address, "filter=" + " ".join(f"[title[{t}]is[tiddler]]" for t in away[k:k + STEP]), "json=true", "all=true", "fields=title"):
            found["CAME BACK OVER ITS MARK"].append(short(e["fields"].get("title", e["title"])))
    for k in range(0, len(titles), STEP):
        part = titles[k:k + STEP]; memes = [t for t in part if held[t][3]]
        names = ",".join(sorted({"title", "text", "draft.of"} | {n for t in part for n in held[t][2] if re.fullmatch(r"[^,\s]+", n)}))
        asks = [" ".join(f"[title[{t}]is[tiddler]]" for t in part)] + [" ".join(f"[all[tiddlers]prefix[{t}#/]]" for t in memes[i:i + 20]) for i in range(0, len(memes), 20)]
        got = {short(e["fields"].get("title", e["title"])): e for a in asks for e in ask("title=" + address, "filter=" + a, "json=true", "all=true", "fields=" + names)}
        for t in part:
            _, body, said, meme = held[t]
            if drawn(t, said): seen["drawn by the house"] += 1; continue
            if t not in got: found["READS BACK AS NOTHING"].append(t); continue
            family = [e for u, e in got.items() if u == t or (meme and u.startswith(t + "#/"))]
            if any(e.get("omitted") for e in family):
                if meme: found["a meme too long for one answer, unread"].append(t); continue
                # A page too long for a list reads alone, at its own address.
                got[t]["fields"]["text"] = ask("title=" + address + (t[len("lar:///"):] if t.startswith("lar:///") else "#" + urllib.parse.quote(t, safe="/$")), "form=text")
            seen["meme" if meme else "page"] += 1
            if meme:
                text = squeeze(" ".join(e["fields"].get("text") or "" for e in family))
                if [line for line in body.splitlines() if line.strip() and not AHU.match(line) and squeeze(line.strip()) not in text]: found["a meme's line stands on disk alone"].append(t)
                continue
            now = got[t]["fields"]; text = short_calls(t, now.get("text") or ""); body = short_calls(t, body)
            if text != body: found["blank space differs" if text.split() == body.split() else "OTHER WORDS"].append(t)
            for name, value in said.items():
                if name not in STAMPS and str(now.get(name, "")) != value: found["field differs: " + name].append(t)
    return seen, {k: v for k, v in found.items() if v}

def main():
    red = 0; seen, gone = disk()
    print("disk:", dict(seen)); red += len(gone)
    for rel in gone[:12]: print("  GONE", rel)
    for roots, address in wikis():
        seen, found = store(roots, address)
        print(f"{address} {os.path.relpath(roots[0], copy)}:", dict(seen), {k: len(v) for k, v in found.items()})
        for word, titles in found.items():
            if word.isupper(): red += len(titles); print(*(f"  {word} {t}" for t in titles[:12]), sep="\n")
    print("every page came through" if red == 0 else f"{red} did not come through")
    return 1 if red else 0
sys.exit(main())
