import { Ionicons } from "@expo/vector-icons";
import { ExternalLink, MapPin } from "lucide-react-native";
import { useTranslation } from "react-i18next";
import { ScrollView, StyleSheet, TouchableOpacity } from "react-native";
import { openInMaps } from "@/common/functions/open-in-maps";
import ModalUI from "@/components/ui/modal";
import Text from "@/components/ui/text";
import View from "@/components/ui/view";
import { useTheme } from "@/hooks/contexts/theme.context";
import { isValidPlaceName } from "@/services/Place";

export interface JobPlaceItem {
	id?: string;
	placeId?: string;
	name?: string | null;
	address: string;
	location?: {
		latitude: number;
		longitude: number;
	} | null;
	// What a job search result carries instead of `location`.
	latitude?: number | null;
	longitude?: number | null;
}

interface JobPlacesModalProps {
	visible: boolean;
	onClose: () => void;
	places: JobPlaceItem[];
	selectedIndex?: number;
	onSelectPlace?: (index: number) => void;
}

export default function JobPlacesModal({
	visible,
	onClose,
	places,
	selectedIndex,
	onSelectPlace,
}: JobPlacesModalProps) {
	const { t } = useTranslation();
	const { colors } = useTheme();

	return (
		<ModalUI visible={visible} onVisibleChange={onClose}>
			<View surface="transparent" style={styles.container}>
				<View surface="transparent" style={styles.modalHeader}>
					<View surface="transparent" style={styles.modalHeaderLeft}>
						<View
							surface="transparent"
							style={[
								styles.modalIcon,
								{ backgroundColor: colors.primarySubtle },
							]}
						>
							<MapPin size={20} color={colors.primary} />
						</View>
						<View surface="transparent">
							<Text
								variant="subheading"
								style={{ fontWeight: "700", fontSize: 18 }}
							>
								{t("screens.shiftDetails.workplace", {
									defaultValue: "Địa điểm làm việc",
								})}
							</Text>
							<Text variant="caption">
								{places.length}{" "}
								{t("screens.jobDetail.placesUnit", {
									defaultValue: "địa điểm",
								})}
							</Text>
						</View>
					</View>
					<TouchableOpacity style={styles.closeButton} onPress={onClose}>
						<Ionicons name="close" size={20} color={colors.textMuted} />
					</TouchableOpacity>
				</View>

				<ScrollView
					style={styles.placesList}
					contentContainerStyle={styles.placesListContent}
				>
					<View
						surface="transparent"
						style={[styles.placesGroup, { borderColor: colors.border }]}
					>
						{places.map((place, idx) => {
							const isSelected = selectedIndex === idx;
							const hasValidName = isValidPlaceName(place.name);
							const title = hasValidName ? place.name!.trim() : place.address;
							const subtitle =
								hasValidName && place.address ? place.address : null;
							return (
								<TouchableOpacity
									key={
										place.id ??
										place.placeId ??
										`${place.name ?? ""}_${place.address}_${idx}`
									}
									activeOpacity={onSelectPlace ? 0.7 : 0.9}
									onPress={() => {
										if (onSelectPlace) {
											onSelectPlace(idx);
											onClose();
										} else {
											openInMaps(place);
										}
									}}
									style={[
										styles.placeItem,
										idx < places.length - 1 && {
											borderBottomWidth: 1,
											borderBottomColor: colors.border,
										},
										isSelected && {
											backgroundColor: colors.primary + "10",
										},
									]}
								>
									<View
										surface="transparent"
										style={[
											styles.placeIconWrap,
											{
												backgroundColor: isSelected
													? colors.primary + "20"
													: colors.primarySubtle,
											},
										]}
									>
										<MapPin size={16} color={colors.primary} />
									</View>
									<View surface="transparent" style={styles.placeTextWrap}>
										<Text
											style={[
												styles.placeTitle,
												{
													color: isSelected ? colors.primary : colors.text,
													fontWeight: isSelected ? "700" : "600",
												},
											]}
										>
											{title}
										</Text>
										{subtitle ? (
											<Text variant="muted" style={styles.placeAddress}>
												{subtitle}
											</Text>
										) : null}
									</View>
									<TouchableOpacity
										activeOpacity={0.7}
										onPress={() => openInMaps(place)}
										hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
										style={[
											styles.mapActionBtn,
											{ backgroundColor: colors.primary + "12" },
										]}
									>
										<ExternalLink size={15} color={colors.primary} />
									</TouchableOpacity>
								</TouchableOpacity>
							);
						})}
					</View>
				</ScrollView>

				<View
					surface="transparent"
					style={[styles.modalFooter, { borderTopColor: colors.border }]}
				>
					<TouchableOpacity
						style={[
							styles.modalCloseButton,
							{ backgroundColor: colors.primary },
						]}
						onPress={onClose}
					>
						<Text style={{ fontSize: 14, fontWeight: "600", color: "#ffffff" }}>
							{t("jobShiftModal.close", { defaultValue: "Đóng" })}
						</Text>
					</TouchableOpacity>
				</View>
			</View>
		</ModalUI>
	);
}

const styles = StyleSheet.create({
	container: { padding: 24 },
	modalHeader: {
		flexDirection: "row",
		justifyContent: "space-between",
		alignItems: "center",
		marginBottom: 16,
	},
	modalHeaderLeft: {
		flexDirection: "row",
		alignItems: "center",
		gap: 12,
		flex: 1,
	},
	modalIcon: {
		width: 40,
		height: 40,
		borderRadius: 20,
		justifyContent: "center",
		alignItems: "center",
	},
	closeButton: {
		width: 32,
		height: 32,
		borderRadius: 16,
		justifyContent: "center",
		alignItems: "center",
	},
	placesList: { maxHeight: 380 },
	placesListContent: { flexGrow: 1 },
	placesGroup: {
		borderWidth: 1,
		borderRadius: 12,
		overflow: "hidden",
	},
	placeItem: {
		flexDirection: "row",
		alignItems: "center",
		gap: 12,
		paddingHorizontal: 14,
		paddingVertical: 12,
	},
	placeIconWrap: {
		width: 32,
		height: 32,
		borderRadius: 16,
		alignItems: "center",
		justifyContent: "center",
	},
	placeTextWrap: {
		flex: 1,
		gap: 2,
	},
	placeTitle: {
		fontSize: 14,
	},
	placeAddress: {
		fontSize: 12,
		lineHeight: 17,
	},
	mapActionBtn: {
		width: 32,
		height: 32,
		borderRadius: 8,
		alignItems: "center",
		justifyContent: "center",
	},
	modalFooter: {
		borderTopWidth: 1,
		paddingTop: 16,
		marginTop: 16,
	},
	modalCloseButton: {
		width: "100%",
		paddingVertical: 12,
		borderRadius: 12,
		alignItems: "center",
	},
});

