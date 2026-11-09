import { MapPin, Search, X } from "lucide-react-native";
import {
	type Ref,
	useEffect,
	useImperativeHandle,
	useRef,
	useState,
} from "react";
import {
	ActivityIndicator,
	Keyboard,
	Pressable,
	StyleSheet,
} from "react-native";
import { isUsableCoordinate } from "@/common/constants/map";
import { addressDetail, addressTitle } from "@/common/functions/address-label";
import type AutoCompleteAddress from "@/common/interfaces/AutoCompleteAddress";
import type { Coordinate } from "@/common/interfaces/Location";
import { shadow } from "@/common/styles/shadow";
import { Input } from "@/components/ui/input";
import Text from "@/components/ui/text";
import View from "@/components/ui/view";
import { useTheme } from "@/hooks/contexts/theme.context";
import useTranslate from "@/hooks/translate.hook";
import { PlaceServices } from "@/services/Place";

/** Fewer letters than this is not a search worth sending. */
const MIN_QUERY_LENGTH = 3;
const MAX_RESULTS = 5;
/** Waits for a pause in typing, so each letter is not a request. */
const DEBOUNCE_MS = 400;

export type MapAddressSearchHandle = {
	/** Hides the suggestions and the keyboard — when the map is tapped instead. */
	close: () => void;
};

/**
 * A box to find a place on the map by its address: type, pick a suggestion, and
 * `onSelect` gets it with its coordinates.
 *
 * Meant to float over a map. The suggestions open under the box while it is
 * being used and close once one is picked, or `close()` is called.
 */
export default function MapAddressSearch({
	initialQuery = "",
	suggestOnOpen = false,
	near,
	onSelect,
	ref,
}: {
	/** What the box starts with — an address the person already wrote elsewhere. */
	initialQuery?: string;
	/** Whether suggestions for `initialQuery` show straight away, not once typing starts. */
	suggestOnOpen?: boolean;
	/** Where the person is looking — suggestions closer to it come first. */
	near?: Coordinate | null;
	onSelect: (address: AutoCompleteAddress) => void;
	ref?: Ref<MapAddressSearchHandle>;
}) {
	const { colors } = useTheme();
	const { t } = useTranslate("comp:mapSelect.");
	const [query, setQuery] = useState(initialQuery);
	const [isOpen, setIsOpen] = useState(suggestOnOpen);
	const [results, setResults] = useState<AutoCompleteAddress[]>([]);
	const [isSearching, setIsSearching] = useState(false);
	/** Which search is the latest, so a slow answer to an old one is thrown away. */
	const latestSearch = useRef(0);
	// Read when a search is sent, not a reason to send one: the pin moves with
	// every tap on the map.
	const nearRef = useRef(near);
	nearRef.current = near;

	useImperativeHandle(
		ref,
		() => ({
			close: () => {
				setIsOpen(false);
				Keyboard.dismiss();
			},
		}),
		[],
	);

	const text = query.trim();
	const isSearchable = isOpen && text.length >= MIN_QUERY_LENGTH;

	useEffect(() => {
		const search = ++latestSearch.current;
		if (!isSearchable) {
			setResults([]);
			setIsSearching(false);
			return;
		}
		setIsSearching(true);
		const timer = setTimeout(async () => {
			const found = await PlaceServices.autocompleteAddress(text, {
				near: isUsableCoordinate(nearRef.current) ? nearRef.current : null,
			});
			if (search !== latestSearch.current) return;
			setResults(found.slice(0, MAX_RESULTS));
			setIsSearching(false);
		}, DEBOUNCE_MS);
		return () => clearTimeout(timer);
	}, [isSearchable, text]);

	const pick = (address: AutoCompleteAddress) => {
		setQuery(addressTitle(address));
		setIsOpen(false);
		setResults([]);
		Keyboard.dismiss();
		onSelect(address);
	};

	return (
		<View surface="transparent" style={styles.container}>
			<Input
				value={query}
				onChangeText={(value) => {
					setQuery(value);
					setIsOpen(true);
				}}
				onFocus={() => setIsOpen(true)}
				placeholder={t("searchPlaceholder")}
				returnKeyType="search"
				autoCorrect={false}
				leftIcon={<Search size={16} color={colors.textMuted} />}
				rightIcon={query ? <X size={16} color={colors.textMuted} /> : undefined}
				onRightIconPress={() => {
					setQuery("");
					setIsOpen(false);
				}}
				containerStyle={styles.input}
			/>

			{isSearchable && (
				<View
					surface="surface"
					style={[styles.dropdown, { borderColor: colors.border }]}
				>
					{results.length > 0 ? (
						results.map((address, index) => (
							<Pressable
								key={`${address.formattedAddress}|${address.latitude}|${address.longitude}`}
								onPress={() => pick(address)}
								accessibilityRole="button"
								style={({ pressed }) => [
									styles.row,
									index > 0 && {
										borderTopWidth: StyleSheet.hairlineWidth,
										borderTopColor: colors.border,
									},
									pressed && { backgroundColor: colors.border },
								]}
							>
								<MapPin size={16} color={colors.primary} style={styles.pin} />
								<View surface="transparent" style={styles.rowText}>
									<Text style={styles.address} numberOfLines={2}>
										{addressTitle(address)}
									</Text>
									{!!addressDetail(address) && (
										<Text
											variant="muted"
											style={styles.detail}
											numberOfLines={1}
										>
											{addressDetail(address)}
										</Text>
									)}
								</View>
							</Pressable>
						))
					) : (
						<View surface="transparent" style={styles.status}>
							{isSearching ? (
								<ActivityIndicator size="small" color={colors.primary} />
							) : (
								<Text variant="muted" style={styles.statusText}>
									{t("noResults")}
								</Text>
							)}
						</View>
					)}
				</View>
			)}
		</View>
	);
}

const styles = StyleSheet.create({
	// Over the map, along its top edge.
	container: {
		position: "absolute",
		top: 12,
		left: 12,
		right: 12,
		zIndex: 20,
		gap: 6,
	},
	input: {
		...shadow({
			color: "#000",
			offsetX: 0,
			offsetY: 2,
			opacity: 0.15,
			blur: 6,
			elevation: 4,
		}),
	},
	dropdown: {
		borderWidth: 1,
		borderRadius: 12,
		overflow: "hidden",
		...shadow({
			color: "#000",
			offsetX: 0,
			offsetY: 4,
			opacity: 0.18,
			blur: 10,
			elevation: 6,
		}),
	},
	row: {
		flexDirection: "row",
		alignItems: "flex-start",
		gap: 10,
		paddingHorizontal: 14,
		paddingVertical: 12,
	},
	// In line with the first line of an address that runs to two.
	pin: { marginTop: 2 },
	rowText: { flex: 1 },
	address: { fontSize: 14, lineHeight: 20 },
	detail: { fontSize: 12, lineHeight: 17 },
	status: {
		paddingVertical: 16,
		alignItems: "center",
	},
	statusText: { fontSize: 13 },
});
