import { Stack } from "expo-router";
import { ArrowLeft, ChevronLeft, Sparkles } from "lucide-react-native";
import { useState } from "react";
import { Platform, Pressable, ScrollView, StyleSheet } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import BottomStickyContainer from "@/components/bottom-sticky-container";
import { ConfirmModal } from "@/components/modals/Confirm";
import { Button } from "@/components/ui/button";
import View from "@/components/ui/view";
import Regex from "@/constants/regex";
import { useTheme } from "@/hooks/contexts/theme.context";
import useTranslate from "@/hooks/translate.hook";
import { goBackOrHome } from "@/hooks/useDefaultScreenOptions";
import AnalyzingStep from "./components/analyzing-step";
import InputStep from "./components/input-step";
import ReviewStep from "./components/review-step";
import useJobAiView from "./job-ai-view.hook";

/**
 * The AI job assistant: dump everything in, get a job and its shifts back to
 * check, then post it.
 *
 * Three steps on one screen — input, analyzing, review — rather than three
 * routes, so going back to fix the input keeps what was typed and added.
 */
export default function JobAiView() {
	const state = useJobAiView();
	const { t, step, draft } = state;
	const { colors } = useTheme();
	const insets = useSafeAreaInsets();
	const [footerHeight, setFooterHeight] = useState(0);
	const showFooter = step !== "analyzing";
	const { t: tJob } = useTranslate("comp:jobForm.");
	const [showNoPlace, setShowNoPlace] = useState(false);

	const handleBack = () => {
		if (step === "review") {
			state.backToInput();
		} else {
			goBackOrHome("/employer/jobs/ai");
		}
	};

	// The job form's own check: with no location, nearby workers cannot be found
	// or notified. A place the address search could not pin does not count, as
	// it is left out when the job is created.
	const hasPlace = !!draft?.places.some((p) => p.placeId || p.location);
	const submit = () => {
		if (!hasPlace) setShowNoPlace(true);
		else state.create();
	};

	return (
		<View surface="background" style={styles.container}>
			<Stack.Screen
				options={{
					headerLeft: () => (
						<Pressable
							onPress={handleBack}
							hitSlop={{ top: 15, bottom: 15, left: 15, right: 150 }}
							accessibilityRole="button"
							accessibilityLabel={t("common:back")}
							style={
								Platform.OS === "web" ? { paddingHorizontal: 12 } : undefined
							}
						>
							<ChevronLeft color={colors.primary} />
						</Pressable>
					),
				}}
			/>

			<ScrollView
				keyboardShouldPersistTaps="handled"
				contentContainerStyle={[
					styles.content,
					{
						paddingBottom: (showFooter ? footerHeight : 0) + insets.bottom + 16,
					},
				]}
			>
				{step === "input" && <InputStep {...state} />}
				{step === "analyzing" && <AnalyzingStep t={t} />}
				{step === "review" && draft && <ReviewStep {...state} draft={draft} />}
			</ScrollView>

			<BottomStickyContainer
				onHeightChange={setFooterHeight}
				visible={showFooter}
				handlePadding={false}
				liftWithKeyboard={false}
			>
				<View surface="transparent" style={styles.footer}>
					{step === "input" ? (
						<>
							<Button
								variant="outline"
								style={styles.footerBtn}
								onPress={handleBack}
							>
								{t("common:back")}
							</Button>
							<Button
								style={styles.footerBtnMain}
								disabled={!state.canAnalyze}
								onPress={state.analyze}
								icon={<Sparkles size={18} color="#fff" />}
							>
								{t("analyze")}
							</Button>
						</>
					) : (
						<>
							<Button
								variant="outline"
								style={styles.footerBtn}
								onPress={state.backToInput}
								icon={<ArrowLeft size={18} />}
							>
								{t("editInput")}
							</Button>
							<Button
								style={styles.footerBtnMain}
								loading={state.isCreating}
								disabled={
									!draft?.title.trim() ||
									(!!draft?.contactNumber &&
										!Regex.isPhoneVN(draft.contactNumber))
								}
								onPress={submit}
							>
								{draft && draft.shifts.length > 0
									? t("createWithShifts", { count: draft.shifts.length })
									: t("createJob")}
							</Button>
						</>
					)}
				</View>
			</BottomStickyContainer>
			<ConfirmModal
				visible={showNoPlace}
				title={tJob("noLocation.title")}
				description={tJob("noLocation.description")}
				confirmLabel={t("common:continue")}
				cancelLabel={t("common:cancel")}
				onConfirm={() => {
					setShowNoPlace(false);
					state.create();
				}}
				onCancel={() => setShowNoPlace(false)}
			/>
		</View>
	);
}

const styles = StyleSheet.create({
	container: { flex: 1 },
	// A centered column on a wide screen; the page itself stays full width.
	content: {
		padding: 16,
		gap: 24,
		width: "100%",
		maxWidth: 880,
		alignSelf: "center",
	},
	footer: {
		flexDirection: "row",
		gap: 12,
		width: "100%",
		maxWidth: 880,
		alignSelf: "center",
	},
	footerBtn: { flex: 1 },
	footerBtnMain: { flex: 1.6 },
});
