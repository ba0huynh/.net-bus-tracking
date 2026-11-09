import { MapPin } from "lucide-react-native";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import MapSelectScreen from "@/components/screens/MapSelect";
import { useJobSearchStore } from "@/features/job-search/search-job.store";
import useTranslate from "@/hooks/translate.hook";
import { FilterButton } from "./FilterButton";
import LocationRadiusModal from "./location-radius-modal";

/** What a newly picked spot searches around, until the person changes it. */
const DEFAULT_RADIUS_KM = 5;

type Spot = { latitude: number; longitude: number };

/**
 * The job search's location filter. With no location yet it opens the map to
 * pick one, then asks for the radius; with one, it opens the radius straight
 * away, from where the spot can be changed on the map or the filter cleared.
 */
const LocationFilter = () => {
	const { t } = useTranslation();
	const { t: tRadius } = useTranslate("view:locationRadius.");
	const onChange = useJobSearchStore((state) => state.onChange);
	const filterLocation = useJobSearchStore((state) => state.filters.location);

	// closed → (map →) radius. `spot` is the spot being worked on, which only
	// becomes the filter on "Áp dụng".
	const [step, setStep] = useState<"closed" | "map" | "radius">("closed");
	const [spot, setSpot] = useState<Spot | null>(null);
	const [radiusKm, setRadiusKm] = useState(DEFAULT_RADIUS_KM);

	const open = () => {
		if (filterLocation) {
			setSpot({
				latitude: filterLocation.latitude,
				longitude: filterLocation.longitude,
			});
			setRadiusKm(filterLocation.radius / 1000);
			setStep("radius");
		} else {
			setSpot(null);
			setRadiusKm(DEFAULT_RADIUS_KM);
			setStep("map");
		}
	};

	const apply = (km: number) => {
		if (!spot) return;
		onChange({
			location: { ...spot, radius: Math.round(km * 1000) },
		});
		setStep("closed");
	};

	const clear = () => {
		onChange({ location: null });
		setStep("closed");
	};

	return (
		<>
			<FilterButton
				label={t("filters.location")}
				isOpen={step !== "closed"}
				isFilterActive={!!filterLocation}
				onToggle={open}
				icon={MapPin}
			/>
			{step === "map" && (
				<MapSelectScreen
					visible
					initialLocation={spot}
					// Back out: to the radius if there is a spot to keep, else nothing.
					onCancel={() => setStep(spot ? "radius" : "closed")}
					onConfirm={(coord) => {
						setSpot({ latitude: coord.latitude, longitude: coord.longitude });
						setStep("radius");
					}}
					confirmButtonLabel={tRadius("next")}
				/>
			)}
			<LocationRadiusModal
				visible={step === "radius"}
				location={spot}
				radiusKm={radiusKm}
				onClose={() => setStep("closed")}
				onPickOnMap={() => setStep("map")}
				onApply={apply}
				onClear={filterLocation ? clear : undefined}
			/>
		</>
	);
};

export default LocationFilter;
