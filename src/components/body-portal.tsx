import type { ReactNode } from "react";

/** Phones have no page to escape, so there the children are not drawn twice. */
export default function BodyPortal(_: { children: ReactNode }) {
	return null;
}
