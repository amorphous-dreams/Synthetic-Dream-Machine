/**
 * founded-daemon-fixture — a founded daemon document as the founding leaves it: the vessel's secret home minted beside it
 * (its custody record names the home), so every fence read (a lease epoch, an admission's price) reads the vessel's
 * fixed-title state and refuses where none stands.
 */
import type { Repo } from "@automerge/automerge-repo";
import { seedDaemonDoc } from "@lararium/mesh/social-seed";
import { standVesselSecretHome } from "../src/secret-home-store.js";

export async function seedFoundedDaemonDoc(repo: Repo): Promise<ReturnType<typeof seedDaemonDoc>> {
  const handle = seedDaemonDoc(repo);
  await standVesselSecretHome(repo);
  await repo.flush();
  return handle;
}
