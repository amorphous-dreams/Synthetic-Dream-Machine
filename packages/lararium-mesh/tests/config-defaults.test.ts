/**
 * config-defaults — one table ships every `$:/config/lares/…` default, and one pure reader turns a tiddler's text into
 * the standing value: blank leaves the default, unreadable text falls to it and names the title.
 */
import { describe, expect, test } from "vitest";
import {
  BROKER_MAX_GB_TITLE, CARRIAGE_RADIUS_TITLE, CONFIG_DEFAULTS, DISK_MIN_C_GB_TITLE, MEMORY_PREWARM_TITLE, PERSONA_SLOTS_TITLE,
  SIBLING_HERMS_TITLE, TALOS_ERA_TITLE, configFileName, configList, configNumber, configOn, configShadowBody, configValue, talosEra,
  FORGE_KIND, FORGE_LINES, FORGE_REPO_KIND, FORGE_REPOS, FORGE_SETTINGS, HOUSE_REPO, NODE_FORGE, TrunkUnnamed, forgeLineShadow, forgeRepoShadow, forgeRepoTitle, forgeSettingShadow,
  forgeTrunk, repoNameOf, seatOfFields, sameSeat, seatUnder, shippedForgeRecord, trunkFactTitle,
} from "../src/config-defaults.js";

describe("config-defaults", () => {
  test("every tiddler sits under $:/config/lares/ and its own default reads under its kind", () => {
    for (const title of Object.keys(CONFIG_DEFAULTS)) {
      expect(title.startsWith("$:/config/lares/")).toBe(true);
      expect(configValue(title, CONFIG_DEFAULTS[title]!.text)).toEqual({ text: CONFIG_DEFAULTS[title]!.text, source: "default", note: null });
    }
  });

  test("blank or absent text leaves the default standing; a live value reads live", () => {
    expect(configValue(CARRIAGE_RADIUS_TITLE, undefined)).toEqual({ text: "1", source: "default", note: null });
    expect(configValue(CARRIAGE_RADIUS_TITLE, "  \n")).toEqual({ text: "1", source: "default", note: null });
    expect(configValue(CARRIAGE_RADIUS_TITLE, " 3\n")).toEqual({ text: "3", source: "live", note: null });
    expect(configNumber(configValue(DISK_MIN_C_GB_TITLE, "12.5"))).toBe(12.5);
  });

  test("text the kind cannot read falls to the default and the note names the title", () => {
    const whole = configValue(CARRIAGE_RADIUS_TITLE, "1.5");
    expect(whole).toMatchObject({ text: "1", source: "default" });
    expect(whole.note).toContain(CARRIAGE_RADIUS_TITLE);
    expect(configValue(BROKER_MAX_GB_TITLE, "lots").note).toContain(BROKER_MAX_GB_TITLE);
    expect(configValue(DISK_MIN_C_GB_TITLE, "-1").source).toBe("default");
  });

  test("an unset numeric setting reads no number; a set one reads its number", () => {
    expect(configNumber(configValue(PERSONA_SLOTS_TITLE, undefined))).toBeUndefined();
    expect(configNumber(configValue(PERSONA_SLOTS_TITLE, "4"))).toBe(4);
  });

  test("a list parts on lines and commas; empty names nothing", () => {
    expect(configList(configValue(SIBLING_HERMS_TITLE, undefined))).toEqual([]);
    expect(configList(configValue(SIBLING_HERMS_TITLE, "wss://a.example\n wss://b.example , wss://c.example\n"))).toEqual(["wss://a.example", "wss://b.example", "wss://c.example"]);
  });

  test("the memory pre-warm switch ships off, and `on` alone lights it", () => {
    expect(configOn(configValue(MEMORY_PREWARM_TITLE, undefined))).toBe(false);
    expect(configOn(configValue(MEMORY_PREWARM_TITLE, " ON \n"))).toBe(true);
    expect(configOn(configValue(MEMORY_PREWARM_TITLE, "yes"))).toBe(false);
    expect(configFileName(MEMORY_PREWARM_TITLE)).toBe("config-sensorium-memory-prewarm.tid");
  });

  test("the talos era rides the forge wiki alone: no house-config entry and no config-home file name it; `beta` alone flips it", () => {
    expect(TALOS_ERA_TITLE in CONFIG_DEFAULTS).toBe(false);
    expect(() => configValue(TALOS_ERA_TITLE, "beta")).toThrow(/names no shipped setting/);
    expect(FORGE_SETTINGS[TALOS_ERA_TITLE]).toBe("alpha");
    expect(talosEra(undefined)).toBe("alpha");
    expect(talosEra(" Beta \n")).toBe("beta");
    expect(talosEra("gamma")).toBe("alpha");
    expect(forgeSettingShadow(TALOS_ERA_TITLE).body).toBe("title: $:/config/lares/talos/era\ntype: text/vnd.tiddlywiki\n\nalpha\n");
  });

  test("the shipped layer answers each forge record the plugin ships, as the forge wiki's shadow answers it; nothing else", () => {
    const at = { forge: NODE_FORGE, repo: HOUSE_REPO };
    expect(shippedForgeRecord(forgeRepoTitle(at))).toMatchObject({ kind: FORGE_REPO_KIND, forge: NODE_FORGE, repo: HOUSE_REPO, trunk: "develop" });
    expect(shippedForgeRecord(TALOS_ERA_TITLE)).toEqual({ title: TALOS_ERA_TITLE, text: "alpha" });
    expect(shippedForgeRecord(forgeRepoTitle({ forge: NODE_FORGE, repo: "someone-else" }))).toBeNull();
  });

  test("a record's seat reads its forge and repo fields; each seat keys its own trunk fact", () => {
    expect(seatOfFields({ forge: "node", repo: "a-b" })).toEqual({ forge: "node", repo: "a-b" });
    expect(seatOfFields({ forge: "node" })).toBeNull();
    expect(seatOfFields(undefined)).toBeNull();
    expect(sameSeat({ forge: "node", repo: "a-b" }, { forge: "node", repo: "a-b" })).toBe(true);
    expect(sameSeat({ forge: "node", repo: "a-b" }, null)).toBe(false);
    expect(trunkFactTitle({ forge: "node", repo: "a-b" })).toBe("$:/state/lares/vulcan/trunk/node/a-b");
    expect(FORGE_KIND).toBe("forge");
  });

  test("each (forge, repo) names its trunk in one entry: the forge's prefix, then `repo/<repo>`, its `trunk` field", () => {
    const at = { forge: NODE_FORGE, repo: HOUSE_REPO };
    expect(forgeRepoTitle(at)).toBe("$:/config/lares/forge/node/repo/amorphous-dreams-Synthetic-Dream-Machine");
    expect(forgeTrunk({ title: forgeRepoTitle(at), trunk: " main \nstray" }, at)).toBe("main");
    // NO FALLBACK: an absent entry, or one naming no trunk, refuses by its title, so no repo lands on a guessed branch.
    expect(() => forgeTrunk(undefined, at)).toThrow(TrunkUnnamed);
    expect(() => forgeTrunk({ title: forgeRepoTitle(at), trunk: "  " }, at)).toThrow(/forge\/node\/repo\/amorphous-dreams-Synthetic-Dream-Machine/);
  });

  test("a repo's name reads off its origin's owner and repo, whatever the spelling", () => {
    expect(repoNameOf("git@github.com:amorphous-dreams/Synthetic-Dream-Machine.git")).toBe(HOUSE_REPO);
    expect(repoNameOf("https://github.com/amorphous-dreams/Synthetic-Dream-Machine/")).toBe(HOUSE_REPO);
  });

  test("RED the house ships the TiddlyWiki5 fork's entry on the node forge, trunk develop, origin its mirror clones; only the repos the operator named ship", () => {
    const tw5 = { forge: NODE_FORGE, repo: "amorphous-dreams-TiddlyWiki5" };
    expect(shippedForgeRecord(forgeRepoTitle(tw5))).toMatchObject({ ...tw5, trunk: "develop", origin: "git@github.com:amorphous-dreams/TiddlyWiki5.git" });
    expect(repoNameOf(shippedForgeRecord(forgeRepoTitle(tw5))!.origin as string)).toBe(tw5.repo);
    expect(forgeRepoShadow(FORGE_REPOS.find((e) => e.repo === tw5.repo)!).file).toBe("config-forge-node-repo-amorphous-dreams-TiddlyWiki5.tid");
    expect(FORGE_REPOS.map((e) => e.repo).sort()).toEqual([tw5.repo, HOUSE_REPO, "joshuafontany-VSCode-TW5-Syntax", "amorphous-dreams-mempalace"].sort());
  });

  test("RED the node-forge dependency repos ship with their trunks: the syntax extension on dev, the mempalace mirror on develop", () => {
    for (const [repo, trunk, origin] of [
      ["joshuafontany-VSCode-TW5-Syntax", "dev", "git@github.com:joshuafontany/VSCode-TW5-Syntax.git"],
      ["amorphous-dreams-mempalace", "develop", "git@github.com:amorphous-dreams/mempalace.git"],
    ] as const) {
      const at = { forge: NODE_FORGE, repo };
      expect(shippedForgeRecord(forgeRepoTitle(at))).toMatchObject({ ...at, trunk, origin });
      expect(repoNameOf(origin)).toBe(repo);
      expect(forgeTrunk(shippedForgeRecord(forgeRepoTitle(at)), at)).toBe(trunk);
      const entry = FORGE_REPOS.find((e) => e.repo === repo)!;
      expect(forgeRepoShadow(entry).body).toContain(`\ntrunk: ${trunk}\n`);
      expect(trunkFactTitle(at)).toBe(`$:/state/lares/vulcan/trunk/node/${repo}`);
    }
  });

  test("the house ships the SDM repo's entry on the node forge, trunk develop, and its shadow carries the fields", () => {
    const sdm = FORGE_REPOS.find((e) => e.forge === NODE_FORGE && e.repo === HOUSE_REPO)!;
    expect(sdm.trunk).toBe("develop");
    const shadow = forgeRepoShadow(sdm);
    expect(shadow.file).toBe("config-forge-node-repo-amorphous-dreams-Synthetic-Dream-Machine.tid");
    expect(shadow.body).toMatch(/^title: \$:\/config\/lares\/forge\/node\/repo\/amorphous-dreams-Synthetic-Dream-Machine\n/);
    expect(shadow.body).toMatch(/\ntrunk: develop\n/);
    expect(shadow.body).toMatch(/\nkind: forge-repo\nforge: node\nrepo: amorphous-dreams-Synthetic-Dream-Machine\n/);
    expect(shadow.body).toMatch(/\norigin: git@github.com:amorphous-dreams\/Synthetic-Dream-Machine.git\n/);
  });

  test("an unreadable source leaves the default and carries the cause", () => {
    expect(configValue(CARRIAGE_RADIUS_TITLE, "7", "the herm did not answer")).toEqual({ text: "1", source: "default", note: "the herm did not answer" });
  });

  test("a title outside the table refuses, and each tiddler names one flat file", () => {
    expect(() => configValue("$:/config/lares/nowhere", "1")).toThrow(/names no shipped setting/);
    expect(configFileName(DISK_MIN_C_GB_TITLE)).toBe("config-disk-min-c-gb.tid");
    expect(configShadowBody(CARRIAGE_RADIUS_TITLE)).toBe("title: $:/config/lares/carriage/radius\ntype: text/vnd.tiddlywiki\n\n1\n");
    expect(configShadowBody(PERSONA_SLOTS_TITLE)).toBe("title: $:/config/lares/persona/slots\ntype: text/vnd.tiddlywiki\n");
  });
});
  test("a line titles beneath its seat, on its own trunk and its own fact, and never reads as the seat", () => {
    const line = FORGE_LINES.find((l) => l.repo === HOUSE_REPO && l.line === "founding")!;
    const seat = seatUnder(line);
    expect(forgeRepoTitle(line)).toBe(`${forgeRepoTitle(seat)}/line/founding`);
    expect(trunkFactTitle(line)).toBe(`${trunkFactTitle(seat)}/line/founding`);
    expect(sameSeat(line, seat)).toBe(false);
    expect(seatOfFields(shippedForgeRecord(forgeRepoTitle(line)))).toEqual({ ...seat, line: "founding" });
    expect(forgeTrunk(shippedForgeRecord(forgeRepoTitle(line)), line)).toBe(line.trunk);
    expect(forgeLineShadow(line).body).toContain(`\ntrunk: ${line.trunk}\n`);
  });

