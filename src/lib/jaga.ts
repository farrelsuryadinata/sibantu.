import { redirect } from "@tanstack/react-router";

import { bolehAkses, type JalurMenu } from "./akses";
import type { Peran } from "./status";

/** Route-level role gate for pages under the signed-in area; data itself is protected in the database. */
export function jaga(jalur: JalurMenu) {
  return ({ context }: { context: { role: Peran } }) => {
    if (!bolehAkses(context.role, jalur)) throw redirect({ to: "/dashboard" });
  };
}
