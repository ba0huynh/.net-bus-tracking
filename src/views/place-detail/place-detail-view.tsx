import { goBackOrHome } from "@/hooks/useDefaultScreenOptions";
import { ImageIcon, MapPinOff } from "lucide-react-native";
import { ScrollView, StyleSheet } from "react-native";
import PlaceForm from "@/components/place-form/place-form";
import LoadingScreen from "@/components/screens/Loading";
import Section from "@/components/section";
import { Button } from "@/components/ui/button";
import Image from "@/components/ui/image";
import Text from "@/components/ui/text";
import View from "@/components/ui/view";
import { useTheme } from "@/hooks/contexts/theme.context";
import useTranslate from "@/hooks/translate.hook";
import usePlaceDetailView from "./place-detail-view.hook";

export default function PlaceDetailView() {
	const { place, isLoading, notFound, handleSubmitted } = usePlaceDetailView();
	const { t } = useTranslate("screens.places.");

	if (isLoading) return <LoadingScreen />;
	if (notFound || !place) return <PlaceNotFound />;

	// Only the editable fields go into the form: the upsert endpoint rejects
	// unknown keys, so `images` must not ride along in the payload.
	return (
		<PlaceForm
			initialValue={{
				id: place.id,
				name: place.name,
				address: place.address,
				location: place.location,
			}}
			onSubmitted={handleSubmitted}
		>
			{/* Detail-only: images live on the place but are not editable here. */}
			{place.images.length > 0 && (
				<Section title={t("images")} Icon={ImageIcon}>
					<ScrollView
						horizontal
						showsHorizontalScrollIndicator={false}
						contentContainerStyle={styles.imageRow}
					>
						{place.images.map((image) => (
							<Image
								key={image.id}
								enablePreview
								source={image.url}
								style={styles.image}
							/>
						))}
					</ScrollView>
				</Section>
			)}
		</PlaceForm>
	);
}

function PlaceNotFound() {
	const { t } = useTranslate("screens.places.");
	const { colors } = useTheme();
	return (
		<View style={styles.notFound}>
			<MapPinOff size={32} color={colors.textMuted} />
			<Text variant="subheading">{t("notFound")}</Text>
			<Button
				variant="outline"
				onPress={() =>
					goBackOrHome("/places/detail")
				}
				label={t("translation:common.back")}
				style={styles.notFoundBtn}
			/>
		</View>
	);
}

const styles = StyleSheet.create({
	imageRow: { gap: 8 },
	image: { width: 140, height: 100, borderRadius: 12 },
	notFound: {
		flex: 1,
		alignItems: "center",
		justifyContent: "center",
		gap: 12,
		padding: 32,
	},
	notFoundBtn: { paddingHorizontal: 24 },
});
