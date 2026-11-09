import { router, useLocalSearchParams } from "expo-router";
import {
	Check,
	ChevronRight,
	Clock,
	CreditCard,
	MessageSquare,
	Pencil,
	RotateCcw,
	ShieldAlert,
	ShieldCheck,
	ShieldEllipsis,
	Trash2,
	X } from "lucide-react-native";
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import {
	ActivityIndicator, 
	ScrollView,
	StyleSheet,
	TextInput,
	TouchableOpacity,
	useWindowDimensions } from "react-native";
import useResponsive from "@/hooks/responsive.hook";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { IdVerificationStatusTypes } from "@/common/types/entity.type";
import Header from "@/components/Header";
import MascotLoading from "@/components/mascot/mascot-loading";
import DeleteAccountModal from "@/components/modals/DeleteAccountModal";
import { Switch, useSwitchValue } from "@/components/ui/switch";
import Text from "@/components/ui/text";
import View from "@/components/ui/view";
import API_ROUTES from "@/constants/route";
import AdBanner from "@/features/ads/components/ad-banner";
import { useAuth } from "@/features/auth/hooks/auth.context";
import { patchProfiles } from "@/features/profile/profile.keys";
import { useProfile } from "@/features/profile/profile.query";
import { useTheme } from "@/hooks/contexts/theme.context";
import api from "@/utils/api";
import ProfileHeader from "@/views/profile/components/Header";

const Screen = () => {
	const { colors } = useTheme();
	const { t } = useTranslation();
	const { username } = useLocalSearchParams<{ username: string }>();
	const {
		state: { auth, isLoading: isPendingAuth },
		updateUser } = useAuth();
	const insets = useSafeAreaInsets();
	const { isDesktop } = useResponsive();
	const isOwner = auth?.user.username === username;
	const { data: user } = useProfile(username);
	// Set with the tap, so iOS does not snap the switch back while the cached
	// profile catches up — see useSwitchValue.
	const [allowDMValue, setAllowDMValue] = useSwitchValue(
		user?.allowDirectMessages ?? false,
	);
	const allowDMDebounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
	const [showDeleteModal, setShowDeleteModal] = useState(false);
	const [isEditingName, setIsEditingName] = useState(false);
	const [nameInput, setNameInput] = useState("");
	const [isSavingName, setIsSavingName] = useState(false);

	const handleDeleteAccount = async () => {
		if (!auth) return;
		await api.fetch(API_ROUTES.users.route, {
			method: "DELETE",
			token: auth.session.token });
		patchProfiles(
			(u) => u.username === username,
			() => ({ deletedAt: new Date().toISOString() }),
		);
		setShowDeleteModal(false);
	};

	const handleCancelDeleteAccount = async () => {
		if (!auth) return;
		await api.fetch(API_ROUTES.users.delete, {
			method: "DELETE",
			token: auth.session.token });
		patchProfiles(
			(u) => u.username === username,
			() => ({ deletedAt: null }),
		);
	};

	const handleToggleAllowDM = (checked: boolean) => {
		setAllowDMValue(checked);
		patchProfiles(
			(u) => u.username === username,
			() => ({ allowDirectMessages: checked }),
		);

		if (allowDMDebounceRef.current) clearTimeout(allowDMDebounceRef.current);

		allowDMDebounceRef.current = setTimeout(async () => {
			try {
				await updateUser({ allowDirectMessages: checked });
			} catch (e) {
				console.error("Failed to update allowDirectMessages", e);
			}
		}, 1000);
	};

	useEffect(() => {
		if (!auth) return;
		patchProfiles(
			(u) => u.id === auth.user.id,
			() => ({ image: auth.user.image, name: auth.user.name }),
		);
	}, [auth]);

	const handleStartEditName = () => {
		setNameInput(user?.name ?? "");
		setIsEditingName(true);
	};

	const handleCancelEditName = () => {
		setIsEditingName(false);
		setNameInput("");
	};

	const handleSaveName = async () => {
		const name = nameInput.trim();
		if (!name || !auth) return;
		setIsSavingName(true);
		await updateUser({ name });
		setIsSavingName(false);
		setIsEditingName(false);
	};

	if (isPendingAuth || !user) {
		const loader = (
			<View surface="background" style={styles.centered}>
				<MascotLoading />
			</View>
		);
		return loader;
	}

	const content = (
		<>
			<ScrollView
				style={[styles.container, { backgroundColor: colors.background }]}
				contentContainerStyle={[
					styles.content,
					{
						paddingBottom: insets.bottom + 24,
						paddingTop: isDesktop ? 24 : insets.top },
				]}
			>
				<Header />
				{/* Avatar */}
				<ProfileHeader user={user} />

				{/* Info card */}
				<View
					surface="background"
					style={[styles.card, { borderColor: colors.border }]}
				>
					{/* Name row */}
					<View
						surface="transparent"
						style={[styles.row, { borderBottomColor: colors.border }]}
					>
						<Text variant="muted" style={styles.rowLabel}>
							{t("screens.userProfile.name")}
						</Text>
						{isOwner && isEditingName ? (
							<View surface="transparent" style={styles.editRow}>
								<TextInput
									style={[
										styles.nameInput,
										{ color: colors.text, borderBottomColor: colors.primary },
									]}
									value={nameInput}
									onChangeText={setNameInput}
									autoFocus
									returnKeyType="done"
									onSubmitEditing={handleSaveName}
								/>
								<TouchableOpacity
									onPress={handleSaveName}
									disabled={isSavingName || !nameInput.trim()}
									hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
								>
									{isSavingName ? (
										<ActivityIndicator size="small" color={colors.primary} />
									) : (
										<Check size={18} color={colors.primary} />
									)}
								</TouchableOpacity>
								<TouchableOpacity
									onPress={handleCancelEditName}
									hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
								>
									<X size={18} color={colors.textMuted} />
								</TouchableOpacity>
							</View>
						) : (
							<View surface="transparent" style={styles.editRow}>
								<Text variant="default" style={styles.rowValue}>
									{user.name}
								</Text>
								{isOwner && (
									<TouchableOpacity
										onPress={handleStartEditName}
										hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
									>
										<Pencil size={15} color={colors.textMuted} />
									</TouchableOpacity>
								)}
							</View>
						)}
					</View>

					{/* ID Verification row */}
					{user.idVerificationStatus === IdVerificationStatusTypes.Pending ? (
						// Already submitted: nothing to press, and no prompt to verify —
						// they have done their part and are waiting on a reviewer.
						<View
							surface="transparent"
							style={[styles.row, { borderBottomColor: colors.border }]}
						>
							<View surface="transparent" style={styles.rowLabelRow}>
								<ShieldEllipsis size={15} color={colors.primary} />
								<Text variant="muted" style={styles.rowLabel}>
									{t("screens.userProfile.idVerification")}
								</Text>
							</View>
							<View
								surface="transparent"
								style={[
									styles.badgeAmber,
									{ backgroundColor: colors.primary + "1A" },
								]}
							>
								<Text
									style={[styles.badgeAmberText, { color: colors.primary }]}
								>
									{t("screens.userProfile.verificationPending")}
								</Text>
							</View>
						</View>
					) : user.idVerificationStatus !==
						IdVerificationStatusTypes.Verified ? (
						<TouchableOpacity
							style={[styles.row, { borderBottomColor: colors.border }]}
							onPress={() => isOwner && router.push("/verification")}
							activeOpacity={0.7}
						>
							<View surface="transparent" style={styles.rowLabelRow}>
								<ShieldAlert size={15} color={colors.textMuted} />
								<Text variant="muted" style={styles.rowLabel}>
									{t("screens.userProfile.idVerification")}
								</Text>
							</View>
							<View surface="transparent" style={styles.rowLabelRow}>
								<View surface="transparent" style={styles.badgeAmber}>
									<Text style={styles.badgeAmberText}>
										{t("screens.userProfile.notVerified")}
									</Text>
								</View>
								<ChevronRight size={16} color={colors.textMuted} />
							</View>
						</TouchableOpacity>
					) : (
						<View
							surface="transparent"
							style={[styles.row, { borderBottomColor: colors.border }]}
						>
							<View surface="transparent" style={styles.rowLabelRow}>
								<ShieldCheck size={15} color="#16A34A" />
								<Text variant="muted" style={styles.rowLabel}>
									{t("screens.userProfile.idVerification")}
								</Text>
							</View>
							<View surface="transparent" style={styles.badgeGreen}>
								<Text style={styles.badgeGreenText}>
									{t("screens.userProfile.verified")}
								</Text>
							</View>
						</View>
					)}

					{/* Job History row */}
					<TouchableOpacity
						style={[styles.row, { borderBottomColor: colors.border }]}
						onPress={() => router.push(`/user/${username}/history`)}
						activeOpacity={0.7}
					>
						<View surface="transparent" style={styles.rowLabelRow}>
							<Clock size={15} color={colors.textMuted} />
							<Text variant="muted" style={styles.rowLabel}>
								{t("screens.userProfile.jobHistory")}
							</Text>
						</View>
						<ChevronRight size={16} color={colors.textMuted} />
					</TouchableOpacity>

					{/* Bank Accounts row */}
					{isOwner && (
						<TouchableOpacity
							style={[styles.row, { borderBottomColor: colors.border }]}
							onPress={() => router.push("/bank-accounts")}
							activeOpacity={0.7}
						>
							<View surface="transparent" style={styles.rowLabelRow}>
								<CreditCard size={15} color={colors.textMuted} />
								<Text variant="muted" style={styles.rowLabel}>
									{t("screens.userProfile.bankAccounts")}
								</Text>
							</View>
							<ChevronRight size={16} color={colors.textMuted} />
						</TouchableOpacity>
					)}

					{/* Allow Direct Messages row */}
					{isOwner && (
						<View
							surface="transparent"
							style={[styles.row, { borderBottomColor: colors.border }]}
						>
							<View surface="transparent" style={styles.rowLabelRow}>
								<MessageSquare size={15} color={colors.textMuted} />
								<Text variant="muted" style={styles.rowLabel}>
									{t("screens.userProfile.allowDirectMessages")}
								</Text>
							</View>
							<Switch
								checked={allowDMValue}
								onCheckedChange={handleToggleAllowDM}
							/>
						</View>
					)}

					{/* Delete Account row */}
					{isOwner &&
						(user.deletedAt ? (
							<TouchableOpacity
								style={[styles.row, { borderBottomColor: colors.border }]}
								onPress={handleCancelDeleteAccount}
								activeOpacity={0.7}
							>
								<View surface="transparent" style={styles.rowLabelRow}>
									<RotateCcw size={15} color={colors.primary} />
									<Text
										variant="muted"
										style={[styles.rowLabel, { color: colors.primary }]}
									>
										{t("screens.userProfile.cancelDelete")}
									</Text>
								</View>
								<ChevronRight size={16} color={colors.primary} />
							</TouchableOpacity>
						) : (
							<TouchableOpacity
								style={[styles.row, { borderBottomColor: colors.border }]}
								onPress={() => setShowDeleteModal(true)}
								activeOpacity={0.7}
							>
								<View surface="transparent" style={styles.rowLabelRow}>
									<Trash2 size={15} color={colors.danger} />
									<Text
										variant="muted"
										style={[styles.rowLabel, { color: colors.danger }]}
									>
										{t("screens.userProfile.deleteAccount")}
									</Text>
								</View>
								<ChevronRight size={16} color={colors.danger} />
							</TouchableOpacity>
						))}
				</View>

				{/* Someone else's profile only. Your own ends in the account rows —
            delete account among them — and an ad is not going next to that;
            the Profile tab already carries one for your own account. */}
				{!isOwner && <AdBanner style={styles.ad} />}
			</ScrollView>

			<DeleteAccountModal
				visible={showDeleteModal}
				onVisibleChange={setShowDeleteModal}
				onConfirm={handleDeleteAccount}
			/>

			{/* Block confirm — rendered outside ScrollView to avoid Android stacking issues */}
		</>
	);

	return content;
};

export default Screen;
const styles = StyleSheet.create({
	container: {
		flex: 1 },
	rowLabelRow: {
		flexDirection: "row",
		alignItems: "center",
		gap: 6 },
	content: {
		padding: 24,
		gap: 20,
		maxWidth: 720,
		width: "100%",
		alignSelf: "center" },
	// Full width: cancels the content's 24px side padding.
	ad: { marginHorizontal: -24 },
	centered: {
		flex: 1,
		alignItems: "center",
		justifyContent: "center" },

	card: {
		borderRadius: 16,
		borderWidth: 1,
		overflow: "hidden" },
	badgeGreen: {
		flexDirection: "row",
		alignItems: "center",
		backgroundColor: "#DCFCE7",
		paddingHorizontal: 10,
		paddingVertical: 3,
		borderRadius: 999,
		gap: 5 },
	badgeGreenText: {
		fontSize: 12,
		color: "#15803D",
		fontWeight: "600" },
	badgeAmber: {
		flexDirection: "row",
		alignItems: "center",
		backgroundColor: "#FEF9C3",
		paddingHorizontal: 10,
		paddingVertical: 3,
		borderRadius: 999,
		gap: 5 },
	badgeAmberText: {
		fontSize: 12,
		color: "#A16207",
		fontWeight: "600" },
	row: {
		flexDirection: "row",
		justifyContent: "space-between",
		alignItems: "center",
		paddingVertical: 14,
		paddingHorizontal: 16,
		borderBottomWidth: 1 },
	rowLabel: {
		fontSize: 14,
		fontWeight: "500" },
	rowValue: {
		fontSize: 14,
		fontWeight: "600" },
	editRow: {
		flexDirection: "row",
		alignItems: "center",
		gap: 10 },
	nameInput: {
		fontSize: 14,
		fontWeight: "600",
		borderBottomWidth: 1.5,
		minWidth: 120,
		paddingVertical: 2 } });
