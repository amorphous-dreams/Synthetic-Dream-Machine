/**
 * a-late-guest-reads-the-realm: somebody who joins a realm opens what others made in it, while the maker's devices sleep.
 *
 * Ana's realm stands as a group. Ben makes a shed in it and his laptop goes dark. Ana lets Cara in a month later. The shed's lock seats the
 * realm and not its people one by one, so Ana's act alone reaches it, and the words Ben left there open too.
 */
import { expect, test } from "vitest";
import { deviceHive, said, wordRead } from "./hive-fixture.js";

test.each(["read", "edit"] as const)("a guest seated to %s opens a shed whose maker sleeps, and nothing kept outside the realm", async (power) => {
  const [ana, ben, cara, dov] = await Promise.all([deviceHive(21), deviceHive(22), deviceHive(23), deviceHive(24)]), hives = [ana, ben, cara, dov];
  for (const one of hives) for (const other of hives) if (one !== other) await one.meet(await other.card());
  const realm = await ana.circleBorn(ana.id);
  await ana.seat(realm, ben.id, "edit");
  await ben.hear(await ana.eventsFor(ben.id));

  const shed = await ben.storeBorn(realm), desk = await ben.storeBorn();
  const spade = await ben.seal(shed, said("spade")), diary = await ben.seal(desk, said("diary"));
  for (const one of [ana, cara, dov]) await one.hear(await ben.eventsFor(one.id));
  await ben.close();
  expect(await wordRead(cara, shed, spade.bytes), "CONTROL: before Ana lets her in, the shed stays shut").toBeNull();

  await ana.seat(realm, cara.id, power);
  for (const one of [cara, dov]) await one.hear(await ana.eventsFor(one.id));
  expect(await cara.power(shed, cara.id)).toBe(power);
  expect(await wordRead(cara, shed, spade.bytes), "she opens what Ben left").toBe("spade");
  expect(await wordRead(dov, shed, spade.bytes), "nobody outside the realm does").toBeNull();
  expect(await wordRead(cara, desk, diary.bytes), "and what Ben kept to himself stays his").toBeNull();
  await Promise.all([ana, cara, dov].map((one) => one.close()));
}, 60_000);
