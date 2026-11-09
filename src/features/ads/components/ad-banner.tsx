import { useRef, useState } from "react";
import { type StyleProp, StyleSheet, type ViewStyle } from "react-native";
import {
	BannerAd,
	BannerAdSize,
	useForeground,
} from "react-native-google-mobile-ads";
import View from "@/components/ui/view";
import { bannerUnitId, isAdsSupported } from "@/features/ads/ads.config";
import { useAdsStore } from "@/features/ads/ads.store";
import { useTheme } from "@/hooks/contexts/theme.context";

type Props = {
	/** Defaults to an anchored adaptive banner, which sizes itself to the device. */
	size?: BannerAdSize | string;
	style?: StyleProp<ViewStyle>;
};

/**
 * A banner that takes up no space unless it has an ad to show.
 *
 * Every reason not to render one — the platform has no app ID, consent was
 * refused, the platform has no unit yet, the request came back empty — ends
 * as `null` rather than as an empty box or a spinner. An unfilled slot is the
 * normal case, not an error, and reserving room for it would leave a hole in
 * the layout on every no-fill.
 */
const AdBanner = ({ size, style }: Props) => {
	const { colors } = useTheme();
	const bannerRef = useRef<BannerAd>(null);
	const canRequestAds = useAdsStore((state) => state.canRequestAds);
	const isInitialized = useAdsStore((state) => state.isInitialized);
	const nonPersonalizedOnly = useAdsStore((state) => state.nonPersonalizedOnly);
	const [hasAd, setHasAd] = useState(false);
	const [hasFailed, setHasFailed] = useState(false);

	// iOS pauses a backgrounded banner's refresh cycle and does not resume it;
	// without this the slot goes stale after the first return to the app.
	useForeground(() => bannerRef.current?.load());

	const unitId = bannerUnitId();

	// Dev only: every reason below ends in a silent null, which is right for
	// users and useless when working out why a slot is empty.
	if (__DEV__) {
		const blockedBy = !isAdsSupported
			? "no AdMob app ID for this platform"
			: !isInitialized
				? "SDK not initialised yet (or consent failed)"
				: !canRequestAds
					? "consent says ads cannot be requested"
					: !unitId
						? "no unit ID for this platform"
						: hasFailed
							? "ad request failed (see error above)"
							: null;
		if (blockedBy) console.log("[AdBanner] hidden:", blockedBy);
	}

	if (
		!isAdsSupported ||
		!isInitialized ||
		!canRequestAds ||
		!unitId ||
		hasFailed
	) {
		return null;
	}

	return (
		<View
			surface="transparent"
			style={[
				styles.container,
				// Only once something is actually there, so a no-fill leaves no trace.
				hasAd && [styles.loaded, { borderTopColor: colors.border }],
				style,
			]}
		>
			<BannerAd
				ref={bannerRef}
				unitId={unitId}
				size={size ?? BannerAdSize.LARGE_ANCHORED_ADAPTIVE_BANNER}
				requestOptions={{ requestNonPersonalizedAdsOnly: nonPersonalizedOnly }}
				onAdLoaded={() => {
					if (__DEV__) console.log("[AdBanner] ad loaded");
					setHasAd(true);
				}}
				onAdFailedToLoad={(error) => {
					if (__DEV__) console.log("[AdBanner] failed to load:", error);
					// No retry: the SDK refreshes on its own schedule, and a manual loop
					// against a no-fill just burns requests.
					setHasAd(false);
					setHasFailed(true);
				}}
			/>
		</View>
	);
};

export default AdBanner;

const styles = StyleSheet.create({
	container: { alignItems: "center", justifyContent: "center" },
	loaded: { paddingVertical: 8, borderTopWidth: StyleSheet.hairlineWidth },
});
