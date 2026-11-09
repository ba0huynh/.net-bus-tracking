import type { ReactNode } from "react";
import type { PlaceType } from "@/entities/place.entity";
import type PlaceApiTypes from "@/features/place/api/place.api.type";
import type { PartialBy } from "@/services/type.helper";

type PlacePayload = PlaceApiTypes["upsert"]["payload"];
export type PlaceForm = PartialBy<
	Omit<PlacePayload, "token">,
	"location" | "address"
>;

export type PlaceFormProps = {
	initialValue?: PlaceForm;
	onSubmitted: (place: PlaceType) => void;
	/** Extra content rendered above the form sections (e.g. edit-only details). */
	children?: ReactNode;
};

export type PlaceFormErrors = {
	location?: string;
	address?: string;
};
