import { router } from "expo-router";
import type { PlaceType } from "@/entities/place.entity";
import { addPlace } from "@/features/place/place.keys";
import PlaceForm from "../../components/place-form/place-form";

export default function PlaceCreateView() {
	function handleSubmit(place: PlaceType) {
		addPlace(place);
		router.back();
	}
	return <PlaceForm onSubmitted={handleSubmit} />;
}
