export default interface AutoCompleteAddress {
	formattedAddress: string;
	latitude: number;
	longitude: number;
	state: string;
	city: string;
	googleMapsUrl?: string;
	/** `address`, `place` or `locality` — what kind of result it is. */
	layer?: string;
	/** The name of a `place` (a café, a market). Its `formattedAddress` can be as vague as "Southeast Vietnam". */
	placeLabel?: string;
}
