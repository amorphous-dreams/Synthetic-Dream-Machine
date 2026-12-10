/**
 * THE HOUSE'S OWN CUSTODY SIGNAL, read from the house itself.
 */
import { existsSync } from "node:fs";
import { join } from "node:path";
import { larHearthHome } from "@lararium/node";

/**
 * Does a pūlama keep this house's custody? Inside the vessel, compose sets `LAR_PULAMA_SOCKET` (empty when no pūlama
 * stands). On the host the house answers: a pūlama keeps its signed records under `$LAR_ROOT/hearth/pulama/records`, so
 * that directory standing reads as a pūlama's custody. An unnamed house root refuses (`HouseRootUnnamed`).
 */
export function pulamaStands(): boolean {
  if ((process.env["LAR_PULAMA_SOCKET"] ?? "") !== "") return true;
  return existsSync(join(larHearthHome(), "pulama", "records"));
}
