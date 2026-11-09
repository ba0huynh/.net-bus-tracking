import { FlashList } from "@shopify/flash-list";
import { useEffect, useEffectEvent, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import type { TextInputInstance } from "react-native";
import {
	ActivityIndicator,
	Keyboard,
	Pressable,
	type TextInput as RNTextInput,
	StyleSheet,
} from "react-native";
import { addressTitle } from "@/common/functions/address-label";
import type AutoCompleteAddress from "@/common/interfaces/AutoCompleteAddress";
import { useTheme } from "@/hooks/contexts/theme.context";
import { PlaceServices } from "@/services/Place";
import { Input } from "./ui/input";
import ModalUI from "./ui/modal";
import Text from "./ui/text";
import View from "./ui/view";

interface AutoCompleteAddressInputProps {
	onAddressSelect: (address: AutoCompleteAddress) => void;
	onCoordinateExtract: (c: { latitude: number; longitude: number }) => void;
	onChangeText?: (t: string) => void;
	value?: string | null;
}

const AutoCompleteAddressInput = ({
	onAddressSelect,
	onChangeText,
	value,
	onCoordinateExtract,
}: AutoCompleteAddressInputProps) => {
	const { colors } = useTheme();
	const { t } = useTranslation();
	const [addressQuery, setAddressQuery] = useState(value || "");
	const [modalQuery, setModalQuery] = useState("");
	const [addresses, setAddresses] = useState<AutoCompleteAddress[]>([]);
	const [isLoading, setIsLoading] = useState(false);
	const [isModalVisible, setIsModalVisible] = useState(false);
	const debounceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
	const modalInputRef = useRef<TextInputInstance>(null);

	const closeModal = () => {
		setIsModalVisible(false);
		setModalQuery("");
		setAddresses([]);
		Keyboard.dismiss();
	};

	const handleClearText = () => {
		setModalQuery("");
		if (onChangeText) onChangeText("");
		modalInputRef.current?.focus();
	};

	const fetchAddresses = useEffectEvent(async (query: string) => {
		const isMapsUrl =
			/!3d(-?\d+(\.\d+)?)!4d(-?\d+(\.\d+)?)/.test(query) ||
			/@(-?\d+(\.\d+)?),(-?\d+(\.\d+)?)/.test(query) ||
			query.includes("maps.google.com") ||
			query.includes("maps.app.goo.gl") ||
			query.includes("goo.gl/maps");

		if (isMapsUrl) {
			const coords = await extractCoordinates(query);
			if (coords) {
				onCoordinateExtract(coords);
				setAddresses([]);
				closeModal();
			} else {
				setAddresses([]);
				setIsLoading(false);
			}
			return;
		}

		const results = await PlaceServices.autocompleteAddress(query);
		setAddresses(results);
		setIsLoading(false);
	});

	useEffect(() => {
		(async () => {
			if (!modalQuery.trim()) {
				setAddresses([]);
				setIsLoading(false);
				return;
			}
			setIsLoading(true);
			if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);

			debounceTimerRef.current = setTimeout(() => {
				fetchAddresses(modalQuery);
			}, 500);
		})();
		return () => {
			if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);
		};
	}, [modalQuery]);

	const openModal = () => {
		setModalQuery(addressQuery);
		setAddresses([]);
		setIsModalVisible(true);
		setTimeout(() => modalInputRef.current?.focus(), 400);
	};

	const handleAddressSelect = (item: AutoCompleteAddress) => {
		setAddressQuery(addressTitle(item));
		closeModal();
		onAddressSelect(item);
	};

	return (
		<>
			{/* Tappable trigger input — read-only, opens modal on press */}
			<Pressable onPress={openModal} style={styles.triggerWrapper}>
				<View
					surface="transparent"
					style={[
						styles.input,
						{
							borderColor: colors.border,
							backgroundColor: colors.background,
							pointerEvents: "none",
						},
					]}
				>
					<Text
						style={[
							styles.inputText,
							{ color: addressQuery ? colors.text : colors.textMuted },
						]}
						numberOfLines={1}
					>
						{addressQuery || t("autoCompleteAddress.searchPlaceholder")}
					</Text>
				</View>
			</Pressable>

			{isModalVisible && (
				<ModalUI
					visible={isModalVisible}
					onVisibleChange={(v) => {
						if (!v) closeModal();
						setIsLoading(false);
					}}
					mode="fullscreen"
				>
					<View surface="background" style={styles.modalContent}>
						{/* Search bar layout leveraging your custom Input component */}
						<View
							surface="background"
							style={[styles.searchRow, { borderBottomColor: colors.border }]}
						>
							<Input
								ref={modalInputRef}
								containerStyle={styles.inputContainer}
								value={modalQuery}
								onChangeText={(t) => {
									if (onChangeText) onChangeText(t);
									setModalQuery(t);
								}}
								placeholder={t("autoCompleteAddress.searchPlaceholder")}
								autoCapitalize="none"
								autoCorrect={false}
								rightIcon={
									modalQuery.length > 0 ? (
										<Text style={{ color: colors.textMuted, fontSize: 16 }}>
											✕
										</Text>
									) : undefined
								}
								onRightIconPress={handleClearText}
							/>
							<Pressable onPress={closeModal} style={styles.cancelButton}>
								<Text variant="primary" style={styles.cancelText}>
									{t("autoCompleteAddress.cancel")}
								</Text>
							</Pressable>
						</View>

						{/* Loading */}
						{isLoading && (
							<View surface="transparent" style={styles.loadingContainer}>
								<ActivityIndicator size="small" color={colors.primary} />
								<Text variant="muted" style={styles.loadingText}>
									{t("autoCompleteAddress.searching")}
								</Text>
							</View>
						)}

						{/* Results */}
						{!isLoading && addresses.length > 0 && (
							<FlashList
								data={addresses}
								keyboardShouldPersistTaps="handled"
								keyExtractor={(item, index) =>
									`${item.latitude}-${item.longitude}-${index}`
								}
								renderItem={({ item, index }) => (
									<Pressable
										onPress={() => handleAddressSelect(item)}
										style={({ pressed }) => [
											{
												backgroundColor: pressed
													? colors.surface
													: colors.background,
											},
										]}
									>
										<View surface="transparent" style={styles.addressItemInner}>
											<View surface="transparent" style={styles.addressContent}>
												{item.placeLabel && (
													<Text variant="default" style={styles.cityText}>
														{item.placeLabel}
													</Text>
												)}
												{item.city && (
													<Text variant="default" style={styles.cityText}>
														{item.city}
													</Text>
												)}
												<Text
													variant="muted"
													style={styles.formattedAddress}
													numberOfLines={2}
												>
													{item.formattedAddress}
												</Text>
												{item.state && (
													<Text variant="caption">{item.state}</Text>
												)}
											</View>
											{index < addresses.length - 1 && (
												<View
													surface="transparent"
													style={[
														styles.separator,
														{ backgroundColor: colors.border },
													]}
												/>
											)}
										</View>
									</Pressable>
								)}
							/>
						)}

						{/* Empty state */}
						{!isLoading &&
							modalQuery.trim().length > 0 &&
							addresses.length === 0 && (
								<View surface="transparent" style={styles.emptyContainer}>
									<Text variant="muted" style={styles.emptyText}>
										{t("autoCompleteAddress.noAddressesFound")}
									</Text>
									<Text variant="caption" style={styles.emptySubtext}>
										{t("autoCompleteAddress.tryDifferentSearch")}
									</Text>
								</View>
							)}
					</View>
				</ModalUI>
			)}
		</>
	);
};

export default AutoCompleteAddressInput;

const styles = StyleSheet.create({
	triggerWrapper: {
		width: "100%",
	},
	input: {
		height: 48,
		borderWidth: 1,
		borderRadius: 8,
		paddingHorizontal: 16,
		justifyContent: "center",
	},
	inputText: {
		fontSize: 16,
	},
	modalContent: {
		flex: 1,
	},
	searchRow: {
		flexDirection: "row",
		alignItems: "center",
		paddingHorizontal: 16,
		paddingVertical: 12,
		gap: 12,
		borderBottomWidth: 1,
	},
	inputContainer: {
		flex: 1,
		height: 44, // Matches the height specifications used previously
	},
	cancelButton: {
		paddingVertical: 8,
		paddingHorizontal: 4,
	},
	cancelText: {
		fontSize: 15,
		fontWeight: "500",
	},
	loadingContainer: {
		flexDirection: "row",
		alignItems: "center",
		justifyContent: "center",
		padding: 20,
		gap: 12,
	},
	loadingText: {
		fontSize: 14,
		fontWeight: "500",
	},
	addressItemInner: {
		paddingHorizontal: 16,
		paddingVertical: 14,
	},
	addressContent: {
		gap: 4,
	},
	cityText: {
		fontSize: 16,
		fontWeight: "600",
	},
	formattedAddress: {
		fontSize: 14,
		lineHeight: 20,
	},
	separator: {
		height: 1,
		marginTop: 14,
	},
	emptyContainer: {
		padding: 24,
		alignItems: "center",
		marginTop: 16,
	},
	emptyText: {
		fontSize: 16,
		fontWeight: "600",
		marginBottom: 4,
	},
	emptySubtext: {
		fontSize: 13,
		textAlign: "center",
	},
});

async function extractCoordinates(url: string): Promise<{
	latitude: number;
	longitude: number;
} | null> {
	if (!url) return null;

	let finalUrl = url;

	const hasCoords =
		/!3d(-?\d+(\.\d+)?)!4d(-?\d+(\.\d+)?)/.test(url) ||
		/@(-?\d+(\.\d+)?),(-?\d+(\.\d+)?)/.test(url) ||
		/[?&]q=(-?\d+(\.\d+)?),(-?\d+(\.\d+)?)/.test(url);

	if (!hasCoords) {
		try {
			const response = await fetch(url, {
				method: "GET",
				redirect: "follow",
				headers: { "User-Agent": "Mozilla/5.0" },
			});
			finalUrl = response.url || url;
			const stillNoCoords =
				!/!3d(-?\d+(\.\d+)?)!4d(-?\d+(\.\d+)?)/.test(finalUrl) &&
				!/@(-?\d+(\.\d+)?),(-?\d+(\.\d+)?)/.test(finalUrl);

			if (stillNoCoords) {
				const response2 = await fetch(finalUrl, {
					method: "GET",
					redirect: "follow",
					headers: { "User-Agent": "Mozilla/5.0" },
				});
				finalUrl = response2.url || finalUrl;
			}
		} catch (err) {
			console.error("Failed to resolve URL:", err);
			return null;
		}
	}

	let match = finalUrl.match(/!3d(-?\d+(\.\d+)?)!4d(-?\d+(\.\d+)?)/);
	if (match)
		return { latitude: parseFloat(match[1]), longitude: parseFloat(match[3]) };

	match = finalUrl.match(/@(-?\d+(\.\d+)?),(-?\d+(\.\d+)?)/);
	if (match)
		return { latitude: parseFloat(match[1]), longitude: parseFloat(match[3]) };

	match = finalUrl.match(/[?&]q=(-?\d+(\.\d+)?),(-?\d+(\.\d+)?)/);
	if (match)
		return { latitude: parseFloat(match[1]), longitude: parseFloat(match[3]) };

	match = finalUrl.match(/\/place\/[^@]*@(-?\d+\.\d+),(-?\d+\.\d+)/);
	if (match)
		return { latitude: parseFloat(match[1]), longitude: parseFloat(match[2]) };

	return null;
}
