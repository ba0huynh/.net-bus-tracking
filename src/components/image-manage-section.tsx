import * as ImagePicker from "expo-image-picker";
import { Eye, ImageIcon, Trash2, Upload } from "lucide-react-native";
import { useRef, useState } from "react";
import type { ViewInstance } from "react-native";
import {
	Image,
	PanResponder,
	Platform,
	View as RNView,
	StyleSheet,
	TouchableOpacity,
} from "react-native";
import { keepMedia } from "@/common/functions/keep-media";
import { shadow } from "@/common/styles/shadow";
import { useTheme } from "@/hooks/contexts/theme.context";
import BodyPortal from "./body-portal";
import { ImagePreviewModal } from "./image-preview-modal";
import Section from "./section";
import Text from "./ui/text";
import View from "./ui/view";

const MAX_IMAGES = 8;
const TILE_MAX_WIDTH = 220;
const GAP = 12;
/** Held this long before a touch becomes a drag, so scrolling still works. */
const HOLD_MS = Platform.OS === "web" ? 150 : 250;
/** Moving more than this before the hold ends means the finger is scrolling. */
const SCROLL_SLOP = 10;

type Drag = { from: number; hover: number; dx: number; dy: number };

export default function ImageManageSection({
	images,
	onAdd,
	onDelete,
	onMove,
}: {
	images: string[];
	onAdd: (images: ImagePicker.ImagePickerAsset[]) => void;
	onDelete: (index: number) => void;
	/** Hold a picture and drag it to a new place: `from` and `to` are indexes. */
	onMove?: (from: number, to: number) => void;
}) {
	const { colors, isDark } = useTheme();
	const [previewImage, setPreviewImage] = useState<string | null>(null);
	const [width, setWidth] = useState(0);
	const [drag, setDrag] = useState<Drag | null>(null);

	const pickImages = async () => {
		if (images.length >= MAX_IMAGES) return;

		const result = await ImagePicker.launchImageLibraryAsync({
			// iOS: JPEG rather than HEIC, which the server does not take.
			preferredAssetRepresentationMode:
				ImagePicker.UIImagePickerPreferredAssetRepresentationMode.Compatible,
			mediaTypes: ["images"],
			allowsMultipleSelection: true,
			quality: 0.8,
			base64: true,
		});

		if (result.canceled) return;

		const remainingSlots = MAX_IMAGES - images.length;
		const selected = keepMedia(result.assets).slice(0, remainingSlots);
		if (selected.length === 0) return;
		onAdd(selected);
	};

	// Tiles sit on a grid worked out here (two to a row on a phone, as many as
	// fit on a wide screen) so each one can be moved by position while dragged.
	const showUpload = images.length < MAX_IMAGES;
	// As many columns as it takes for tiles to stay within TILE_MAX_WIDTH, then
	// the tiles share the whole width, so a wide screen has no empty strip.
	const columns = Math.max(
		2,
		Math.ceil((width + GAP) / (TILE_MAX_WIDTH + GAP)),
	);
	const tile = Math.max(0, (width - GAP * (columns - 1)) / columns);
	const slotCount = images.length + (showUpload ? 1 : 0);
	const rows = Math.max(1, Math.ceil(slotCount / columns));
	const at = (slot: number) => ({
		left: (slot % columns) * (tile + GAP),
		top: Math.floor(slot / columns) * (tile + GAP),
	});
	const offset = showUpload ? 1 : 0;
	const gridHeight = rows * (tile + GAP) - GAP;
	// A dragged picture stays inside the grid: past its edge the page would clip it.
	const clamp = (n: number, min: number, max: number) =>
		Math.min(Math.max(n, min), Math.max(min, max));

	// While dragging, the others make room: the dragged picture leaves the
	// list and re-enters where it would land.
	const order = images.map((_, i) => i);
	if (drag) {
		order.splice(drag.from, 1);
		order.splice(drag.hover, 0, drag.from);
	}
	const slotOf = (index: number) => order.indexOf(index) + offset;

	const hoverFor = (from: number, dx: number, dy: number) => {
		const origin = at(from + offset);
		const cx = origin.left + dx + tile / 2;
		const cy = origin.top + dy + tile / 2;
		const col = Math.min(
			columns - 1,
			Math.max(0, Math.floor(cx / (tile + GAP))),
		);
		const row = Math.max(0, Math.floor(cy / (tile + GAP)));
		const slot = row * columns + col - offset;
		return Math.min(images.length - 1, Math.max(0, slot));
	};

	const finish = (from: number, dx: number, dy: number) => {
		const to = hoverFor(from, dx, dy);
		setDrag(null);
		if (to !== from) onMove?.(from, to);
	};

	const occurrences = new Map<string, number>();

	return (
		<Section title="Images" Icon={ImageIcon}>
			<View surface="transparent" style={styles.container}>
				<View
					surface="transparent"
					style={{ height: gridHeight, minHeight: 1 }}
					onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
				>
					{width > 0 && showUpload && (
						<TouchableOpacity
							onPress={pickImages}
							style={[
								styles.uploadTile,
								{
									...at(0),
									width: tile,
									height: tile,
									borderColor: isDark ? colors.border : "#d1d5db",
									backgroundColor: colors.surface,
								},
							]}
							activeOpacity={0.7}
						>
							<View
								surface="transparent"
								style={[
									styles.badgeTL,
									{ backgroundColor: colors.primarySubtle },
								]}
							>
								<Text style={[styles.badgeText, { color: colors.primary }]}>
									Image {images.length + 1}
								</Text>
							</View>
							<Upload size={32} color={colors.primary} />
							<Text style={[styles.uploadTitle, { color: colors.text }]}>
								Tap to select
							</Text>
							<Text variant="muted" style={styles.uploadSub}>
								Support JPG, PNG (Max 5MB)
							</Text>
						</TouchableOpacity>
					)}

					{width > 0 &&
						images.map((uri, index) => {
							const seen = occurrences.get(uri) ?? 0;
							occurrences.set(uri, seen + 1);
							const isDragged = drag?.from === index;
							// On a phone the dragged picture itself follows the pointer from where
							// it was picked up. On the web a copy in the page body does, and the
							// one here stays in the slot it would land in, like the others.
							const place = at(
								isDragged && Platform.OS !== "web"
									? index + offset
									: slotOf(index),
							);
							return (
								<DraggableTile
									key={`${uri}#${seen}`}
									canDrag={!!onMove && images.length > 1}
									isDragged={isDragged}
									left={
										isDragged && Platform.OS !== "web"
											? clamp(place.left + drag.dx, 0, width - tile)
											: place.left
									}
									top={
										isDragged && Platform.OS !== "web"
											? clamp(place.top + drag.dy, 0, gridHeight - tile)
											: place.top
									}
									dx={isDragged ? drag.dx : 0}
									dy={isDragged ? drag.dy : 0}
									size={tile}
									onStart={() =>
										setDrag({ from: index, hover: index, dx: 0, dy: 0 })
									}
									onMove={(dx, dy) =>
										setDrag({
											from: index,
											hover: hoverFor(index, dx, dy),
											dx,
											dy,
										})
									}
									onEnd={(dx, dy) => finish(index, dx, dy)}
									style={[
										styles.imageTile,
										{
											backgroundColor: colors.surface,
											borderColor: colors.border,
										},
									]}
								>
									<Image
										source={{ uri }}
										style={styles.image}
										resizeMode="cover"
									/>
									<View surface="transparent" style={styles.imageControls}>
										<TouchableOpacity
											onPress={() => setPreviewImage(uri)}
											style={[
												styles.imageBtn,
												{ backgroundColor: colors.surface + "EE" },
											]}
										>
											<Eye size={16} color={colors.text} />
										</TouchableOpacity>
										<TouchableOpacity
											onPress={() => onDelete(index)}
											style={[
												styles.imageBtn,
												{ backgroundColor: colors.surface + "EE" },
											]}
										>
											<Trash2 size={16} color={colors.danger} />
										</TouchableOpacity>
									</View>
									<View surface="transparent" style={styles.badgeBL}>
										<Text style={styles.badgeBLText}>
											{order.indexOf(index) === 0
												? "Main Image"
												: `Image ${order.indexOf(index) + 1}`}
										</Text>
									</View>
								</DraggableTile>
							);
						})}
				</View>

				{!!onMove && images.length > 1 && (
					<Text variant="muted" style={styles.dragHint}>
						Hold a picture and drag it to change the order. The first is the
						main image.
					</Text>
				)}

				{/* Fullscreen Preview Modal */}
				<ImagePreviewModal
					uri={previewImage}
					onClose={() => setPreviewImage(null)}
				/>
			</View>
		</Section>
	);
}

/**
 * A picture that becomes draggable after being held for a moment. Moving
 * sooner than that is the person scrolling, so the touch is handed back.
 */
function DraggableTile({
	canDrag,
	isDragged,
	left,
	top,
	dx,
	dy,
	size,
	onStart,
	onMove,
	onEnd,
	style,
	children,
}: {
	canDrag: boolean;
	isDragged: boolean;
	left: number;
	top: number;
	/** How far the pointer has moved since the picture was picked up. */
	dx: number;
	dy: number;
	size: number;
	onStart: () => void;
	onMove: (dx: number, dy: number) => void;
	onEnd: (dx: number, dy: number) => void;
	style: object;
	children: React.ReactNode;
}) {
	// The responder is made once, so it reads the latest props through a ref.
	const latest = useRef({ canDrag, onStart, onMove, onEnd });
	latest.current = { canDrag, onStart, onMove, onEnd };
	const active = useRef(false);
	const node = useRef<ViewInstance>(null);
	// Where the picture was on screen when picked up (web only, see below).
	const pickedUpAt = useRef<{ left: number; top: number } | null>(null);
	const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

	const clear = () => {
		if (timer.current) clearTimeout(timer.current);
		timer.current = null;
	};

	const responder = useRef(
		PanResponder.create({
			onStartShouldSetPanResponder: () => latest.current.canDrag,
			onPanResponderGrant: () => {
				active.current = false;
				clear();
				timer.current = setTimeout(() => {
					active.current = true;
					if (Platform.OS === "web") {
						const rect = (
							node.current as unknown as HTMLElement | null
						)?.getBoundingClientRect?.();
						pickedUpAt.current = rect
							? { left: rect.left, top: rect.top }
							: null;
					}
					latest.current.onStart();
				}, HOLD_MS);
			},
			onPanResponderMove: (_, g) => {
				if (active.current) latest.current.onMove(g.dx, g.dy);
				else if (Math.abs(g.dx) + Math.abs(g.dy) > SCROLL_SLOP) clear();
			},
			// Until the hold is over the scroll view may take the touch back.
			onPanResponderTerminationRequest: () => !active.current,
			onPanResponderRelease: (_, g) => {
				clear();
				if (active.current) latest.current.onEnd(g.dx, g.dy);
				active.current = false;
			},
			onPanResponderTerminate: (_, g) => {
				clear();
				if (active.current) latest.current.onEnd(g.dx, g.dy);
				active.current = false;
			},
		}),
	).current;

	// The page clips whatever leaves the grid, so on the web the picture being
	// dragged is drawn a second time in the page body, against the window, and
	// follows the pointer anywhere. The one in the grid stays put, faded, as
	// the place it came from. A phone's screen is the grid's width: no such need.
	const floating =
		Platform.OS === "web" && isDragged && pickedUpAt.current !== null;

	return (
		<>
			<RNView
				ref={node}
				{...responder.panHandlers}
				style={[
					style,
					{
						position: "absolute",
						left,
						top,
						width: size,
						height: size,
						zIndex: isDragged ? 10 : 0,
						opacity: floating ? 0.25 : isDragged ? 0.9 : 1,
						transform: [{ scale: isDragged && !floating ? 1.05 : 1 }],
					},
					Platform.OS === "web" && canDrag
						? ({ cursor: isDragged ? "grabbing" : "grab" } as object)
						: null,
				]}
			>
				{children}
			</RNView>
			{floating && pickedUpAt.current && (
				<BodyPortal>
					<RNView
						pointerEvents="none"
						style={[
							style,
							{
								position: "fixed" as "absolute",
								left: pickedUpAt.current.left + dx,
								top: pickedUpAt.current.top + dy,
								width: size,
								height: size,
								zIndex: 100000,
								opacity: 0.92,
								transform: [{ scale: 1.05 }],
							},
						]}
					>
						{children}
					</RNView>
				</BodyPortal>
			)}
		</>
	);
}

const styles = StyleSheet.create({
	container: { gap: 16, width: "100%" },
	uploadTile: {
		position: "absolute",
		borderWidth: 2,
		borderStyle: "dashed",
		borderRadius: 16,
		alignItems: "center",
		justifyContent: "center",
		gap: 8,
	},
	uploadTitle: { fontSize: 12, fontWeight: "700", textAlign: "center" },
	uploadSub: { fontSize: 11, textAlign: "center" },
	badgeTL: {
		position: "absolute",
		top: 10,
		left: 10,
		paddingHorizontal: 8,
		paddingVertical: 4,
		borderRadius: 12,
	},
	badgeText: { fontSize: 10, fontWeight: "800" },
	imageTile: {
		borderRadius: 16,
		overflow: "hidden",
		borderWidth: 1,
	},
	image: { width: "100%", height: "100%" },
	imageControls: {
		position: "absolute",
		top: 8,
		right: 8,
		flexDirection: "row",
		gap: 6,
	},
	imageBtn: {
		height: 32,
		width: 32,
		borderRadius: 10,
		alignItems: "center",
		justifyContent: "center",
		elevation: 2,
		...shadow({ color: "#000", offsetX: 0, offsetY: 1, opacity: 0.2, blur: 2 }),
	},
	badgeBL: {
		position: "absolute",
		bottom: 8,
		left: 8,
		backgroundColor: "rgba(0,0,0,0.7)",
		paddingHorizontal: 8,
		paddingVertical: 4,
		borderRadius: 12,
	},
	badgeBLText: { fontSize: 10, color: "#ffffff", fontWeight: "700" },
	dragHint: { fontSize: 12 },
});
