import { Image } from "expo-image";
import { Film, Play } from "lucide-react-native";
import { useEffect, useState } from "react";
import { type StyleProp, StyleSheet, type ViewStyle } from "react-native";
import View from "@/components/ui/view";
import { useTheme } from "@/hooks/contexts/theme.context";

/**
 * expo-video, if this build has it.
 *
 * The frame comes from the player's own `generateThumbnailsAsync` rather than
 * expo-video-thumbnails: that package is deprecated in favour of this API and
 * dropped from SDK 56, and adding it to this SDK 56 app broke the iOS build.
 *
 * Still a guarded require — a native module only exists in binaries built
 * after it was added, and a static import would throw on load in an older dev
 * build. Without it the tile falls back to the filmstrip icon.
 */
let ExpoVideo: typeof import("expo-video") | null = null;
try {
	ExpoVideo = require("expo-video");
} catch {
	ExpoVideo = null;
}

type Frame = import("expo-video").VideoThumbnail;
type Player = import("expo-video").VideoPlayer;

/** How long a clip gets to load before the tile gives up on a frame. */
const LOAD_TIMEOUT_MS = 10_000;

/**
 * Resolves once the player has the clip loaded.
 *
 * Needed before asking for a frame: on iOS a new player attaches its item
 * asynchronously, and `generateThumbnailsAsync` called before that quietly
 * returns an empty list — which is exactly how every tile stayed on the
 * filmstrip icon.
 */
function waitUntilLoaded(player: Player): Promise<void> {
	if (player.status === "readyToPlay") return Promise.resolve();
	return new Promise((resolve, reject) => {
		const done = (settle: () => void) => {
			clearTimeout(timer);
			loaded.remove();
			status.remove();
			settle();
		};
		const loaded = player.addListener("sourceLoad", () => done(resolve));
		const status = player.addListener("statusChange", ({ status, error }) => {
			if (status === "readyToPlay") done(resolve);
			else if (status === "error")
				done(() => reject(error ?? new Error("video failed to load")));
		});
		const timer = setTimeout(
			() => done(() => reject(new Error("video load timed out"))),
			LOAD_TIMEOUT_MS,
		);
	});
}

/**
 * First frames already pulled, by video uri.
 *
 * Decoding a frame reads the file and costs a noticeable moment, and the tile
 * re-mounts whenever the list around it changes — removing another file, or
 * scrolling the row. Without this every one of those would decode again.
 */
const frameCache = new Map<string, Frame>();

/**
 * A video shown as its first frame, with a play badge.
 *
 * Works for a clip just picked on the device and for a stored url alike, since
 * the player accepts both.
 */
export default function VideoFrameThumbnail({
	uri,
	style,
	onSize,
}: {
	uri: string;
	style?: StyleProp<ViewStyle>;
	/** The clip's shape, from its first frame, once known. */
	onSize?: (size: { width: number; height: number }) => void;
}) {
	const { colors } = useTheme();
	const [frame, setFrame] = useState<Frame | null>(
		() => frameCache.get(uri) ?? null,
	);

	useEffect(() => {
		if (!ExpoVideo) return;
		const cached = frameCache.get(uri);
		if (cached) {
			setFrame(cached);
			onSize?.({ width: cached.width, height: cached.height });
			return;
		}
		// Ignored once the tile is gone or points at another clip, so a slow
		// decode cannot land on the wrong tile.
		let isCurrent = true;
		// A throwaway player: it is never shown or played, only asked for a frame,
		// and released as soon as it has answered.
		const player = ExpoVideo.createVideoPlayer(uri);
		waitUntilLoaded(player)
			.then(() =>
				player.generateThumbnailsAsync(0, { maxWidth: 240, maxHeight: 240 }),
			)
			.then(([first]) => {
				if (!first) return;
				frameCache.set(uri, first);
				onSize?.({ width: first.width, height: first.height });
				if (isCurrent) setFrame(first);
			})
			.catch(() => {
				// An unreadable or unsupported clip keeps the filmstrip icon.
			})
			.finally(() => player.release());
		return () => {
			isCurrent = false;
		};
	}, [uri]);

	return (
		<View
			surface="transparent"
			style={[styles.tile, { backgroundColor: colors.surface }, style]}
		>
			{frame ? (
				<Image
					source={frame}
					style={StyleSheet.absoluteFill}
					contentFit="cover"
				/>
			) : (
				<Film size={20} color={colors.textMuted} />
			)}
			<View
				surface="transparent"
				style={[styles.playBadge, { backgroundColor: colors.primary }]}
			>
				<Play size={10} color="#fff" fill="#fff" />
			</View>
		</View>
	);
}

const styles = StyleSheet.create({
	tile: {
		alignItems: "center",
		justifyContent: "center",
		overflow: "hidden",
	},
	playBadge: {
		position: "absolute",
		bottom: 6,
		left: 6,
		width: 18,
		height: 18,
		borderRadius: 9,
		alignItems: "center",
		justifyContent: "center",
	},
});
