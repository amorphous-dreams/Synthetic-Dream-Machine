/** File browser device documents and held homes in their local books. */
import { deviceDaemonDocs } from "@lararium/mesh/device-daemon-docs";
import { vesselHeldHomes } from "@lararium/mesh/secret-home";

export function browserDeviceFiling() {
  return { deviceDocs: deviceDaemonDocs(), secretHomes: vesselHeldHomes() };
}
