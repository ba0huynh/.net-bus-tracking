import { Text as RNText, StyleSheet, TouchableOpacity } from "react-native";
import Toast, {
	BaseToast,
	ErrorToast,
	InfoToast,
	SuccessToast,
	type ToastConfig,
	type ToastConfigParams,
} from "react-native-toast-message";
import { FONT } from "@/common/styles/font";

/**
 * The library's defaults cap `text1` at one line inside a fixed 60pt box, so
 * anything longer than a few words is cut off with an ellipsis. Server messages
 * are full sentences — and a validation failure arrives as several joined with
 * newlines — so the box grows to the text instead.
 *
 * These are plain functions, not components: the library calls them rather than
 * rendering them, so hooks are not safe here. Hence the library's own light
 * colours rather than the theme's.
 */
const styles = StyleSheet.create({
	toast: {
		// `auto`, not the library's fixed 60: the height follows the message.
		height: "auto",
		minHeight: 60,
		// Percentage rather than the library's fixed 340pt, which overflows a
		// small phone and wastes room on a large one.
		width: "92%",
		maxWidth: 420,
		paddingVertical: 12,
	},
	content: { paddingHorizontal: 16 },
	// `fontWeight: "normal"` overrides the library's own bold, which on Android
	// would bold the already-semibold file a second time.
	text1: {
		fontSize: 13,
		lineHeight: 18,
		fontFamily: FONT.semiBold,
		fontWeight: "normal",
	},
	text2: {
		fontSize: 12,
		lineHeight: 16,
		fontFamily: FONT.regular,
		fontWeight: "normal",
	},
	action: { paddingHorizontal: 16, paddingVertical: 8 },
	actionText: { fontSize: 13, fontFamily: FONT.bold, color: "#2563EB" },
	// The stripe down the left edge says what kind of toast it is at a glance.
	// Set here because `shared.style` replaces the library's own style — the
	// one that carried these colours — so every type had lost its stripe.
	success: { borderLeftColor: "#16A34A" },
	error: { borderLeftColor: "#EF4444" },
	info: { borderLeftColor: "#3B82F6" },
});

const shared = {
	style: styles.toast,
	contentContainerStyle: styles.content,
	text1Style: styles.text1,
	text2Style: styles.text2,
	// 0 is React Native's "no limit", not "no lines".
	text1NumberOfLines: 0,
	text2NumberOfLines: 0,
} as const;

/**
 * What an undoable action reports: the sentence, plus the one tap that takes
 * it back. Used where the change is optimistic and the row is already gone —
 * without the action there is no way back to it.
 */
export type UndoToastProps = {
	actionLabel: string;
	onUndo: () => void;
};

export const toastConfig: ToastConfig = {
	success: (params: ToastConfigParams<any>) => (
		<SuccessToast
			{...params}
			{...shared}
			style={[styles.toast, styles.success]}
		/>
	),
	error: (params: ToastConfigParams<any>) => (
		<ErrorToast {...params} {...shared} style={[styles.toast, styles.error]} />
	),
	info: (params: ToastConfigParams<any>) => (
		<InfoToast {...params} {...shared} style={[styles.toast, styles.info]} />
	),
	// Undo lives in `renderTrailingIcon` rather than in the message: the
	// library owns the layout, and a hit target of its own is what makes this a
	// snackbar rather than a notice that happens to mention undo.
	undo: (params: ToastConfigParams<UndoToastProps>) => (
		<BaseToast
			{...params}
			{...shared}
			renderTrailingIcon={() => (
				<TouchableOpacity
					style={styles.action}
					onPress={() => {
						params.props.onUndo();
						Toast.hide();
					}}
					hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
				>
					<RNText style={styles.actionText}>{params.props.actionLabel}</RNText>
				</TouchableOpacity>
			)}
		/>
	),
	// Anything that asks for a type we have not listed still gets the same
	// treatment rather than falling back to the truncating default.
	base: (params: ToastConfigParams<any>) => (
		<BaseToast {...params} {...shared} />
	),
};
