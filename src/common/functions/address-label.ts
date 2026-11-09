import type AutoCompleteAddress from "@/common/interfaces/AutoCompleteAddress";

/**
 * What to call a search result: a place goes by its name — its address line can
 * be as vague as "Southeast Vietnam" — and a plain address by the address.
 */
export function addressTitle(
	address: Pick<AutoCompleteAddress, "placeLabel" | "formattedAddress">,
) {
	return address.placeLabel || address.formattedAddress;
}

/**
 * The line under the title: where a named place is. Nothing for an address,
 * which is already its own title.
 */
export function addressDetail(
	address: Pick<AutoCompleteAddress, "placeLabel" | "formattedAddress">,
) {
	return address.placeLabel ? address.formattedAddress : null;
}
