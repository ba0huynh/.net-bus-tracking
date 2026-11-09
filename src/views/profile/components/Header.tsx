import { Ionicons } from "@expo/vector-icons";
import * as ImagePicker from "expo-image-picker";
import { router } from "expo-router";
import { Camera, MessageCircleMore, Star } from "lucide-react-native";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import {
	ActivityIndicator,
	Pressable,
	StyleSheet,
	TouchableOpacity,
} from "react-native";
import { keepMedia } from "@/common/functions/keep-media";
import { IdVerificationStatusTypes } from "@/common/types/entity.type";
import { ConfirmModal } from "@/components/modals/Confirm";
import ReportModal from "@/components/modals/Report";
import StarRating from "@/components/star-rating";
import { Button } from "@/components/ui/button";
import Image from "@/components/ui/image";
import Text from "@/components/ui/text";
import View from "@/components/ui/view";
import { useAuth } from "@/features/auth/hooks/auth.context";
import { patchProfiles } from "@/features/profile/profile.keys";
import type { ProfileType } from "@/features/profile/profile.type";
import { useTheme } from "@/hooks/contexts/theme.context";
import UserService from "@/services/user.service";

// ─── Star Rating Display ────────────────────────────────────────────────────

const ProfileHeader = ({ user }: { user: ProfileType }) => {
	const { colors } = useTheme();
	const isMuted = user?.isMuted ?? false;
	const [isFollowing, setIsFollowing] = useState(false);
	const [isMuting, setIsMuting] = useState(false);
	const [isBlocking, setIsBlocking] = useState(false);

	const {
		state: { auth },
		showAuthModal,
		updateUser,
	} = useAuth();
	const isOwner = auth?.user.id === user.id;
	const { t } = useTranslation();
	const [isUploadingImage, setIsUploadingImage] = useState(false);
	const isBlocked = user?.isBlocked ?? false;
	const [showBlockConfirm, setShowBlockConfirm] = useState(false);
	const [showReportModal, setShowReportModal] = useState(false);

	const handlePickImage = async () => {
		const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
		if (!permission.granted || !auth) return;
		const result = await ImagePicker.launchImageLibraryAsync({
			// iOS: JPEG rather than HEIC, which the server does not take.
			preferredAssetRepresentationMode:
				ImagePicker.UIImagePickerPreferredAssetRepresentationMode.Compatible,
			mediaTypes: ["images"],
			allowsEditing: true,
			aspect: [1, 1],
			quality: 0.8,
			base64: false,
		});
		if (result.canceled) return;
		const [picked] = keepMedia(result.assets);
		if (!picked) return;
		setIsUploadingImage(true);
		await updateUser({
			image: picked,
		});
		setIsUploadingImage(false);
	};

	return (
		<>
			<View surface="transparent" style={styles.avatarSection}>
				<View surface="transparent" style={styles.avatarWrapper}>
					<View style={styles.employerImageWrapper}>
						<Image source={user.image} style={styles.avatar} />
					</View>
					{isOwner && (
						<TouchableOpacity
							style={[
								styles.cameraButton,
								{
									backgroundColor: colors.primary,
									borderColor: colors.background,
								},
							]}
							onPress={handlePickImage}
							disabled={isUploadingImage}
							activeOpacity={0.8}
						>
							{isUploadingImage ? (
								<ActivityIndicator size="small" color="#fff" />
							) : (
								<Camera size={16} color="#fff" />
							)}
						</TouchableOpacity>
					)}
				</View>

				{/* Grouped so the username sits right under the name, not a full
            section gap below it. */}
				<View style={styles.nameBlock}>
					<View style={styles.nameRow}>
						<Text variant="heading" style={styles.name}>
							{user.name}
						</Text>
						{!isOwner && (
							<Pressable
								onPress={() =>
									auth ? router.push(`/chat/join/${user.id}`) : showAuthModal()
								}
							>
								<MessageCircleMore
									size={24}
									color="#666"
									style={styles.chatIcon}
								/>
							</Pressable>
						)}
					</View>
					{!!user.username && (
						<Text style={[styles.username, { color: colors.textMuted }]}>
							@{user.username}
						</Text>
					)}
				</View>

				{/* Rating pill — shown when rating exists */}
				{user.rating != null && (
					<TouchableOpacity
						style={[
							styles.ratingPill,
							{ backgroundColor: colors.surface, borderColor: colors.border },
						]}
						onPress={() => router.push(`/reviews/${user.id}`)}
						activeOpacity={0.75}
					>
						<StarRating rating={Math.round(user.rating)} size={13} />
						<Text style={[styles.ratingText, { color: colors.text }]}>
							{user.rating.toFixed(1)}
						</Text>
						<Text style={[styles.ratingChevron, { color: colors.textMuted }]}>
							›
						</Text>
					</TouchableOpacity>
				)}

				{/* No rating yet — still tappable to leave one if not owner */}
				{user.rating == null && !isOwner && (
					<TouchableOpacity
						style={[
							styles.ratingPill,
							{ backgroundColor: colors.surface, borderColor: colors.border },
						]}
						onPress={() => router.push(`/reviews/${user.id}`)}
						activeOpacity={0.75}
					>
						<Star size={13} color={colors.textMuted} />
						<Text style={[styles.ratingText, { color: colors.textMuted }]}>
							{t("screens.userProfile.noRatingYet")}
						</Text>
					</TouchableOpacity>
				)}
			</View>

			{/* Follow + Mute + Block + Report — only for other users */}
			{!isOwner && (
				<View surface="transparent" style={styles.actionRow}>
					<Button
						onPress={async () => {
							if (!auth) return showAuthModal();
							setIsFollowing(true);
							await UserService.handleRelationship({
								token: auth!.session.token,
								userId: user.id,
								isFollowing: !isFollowing,
							});
							setIsFollowing(false);
						}}
						style={styles.followButton}
						disabled={isFollowing}
					>
						{isFollowing ? (
							<ActivityIndicator size="small" color="#ffffff" />
						) : (
							<Text style={styles.followButtonText}>
								{user.isFollowing
									? t("screens.userProfile.following")
									: t("screens.userProfile.follow")}
							</Text>
						)}
					</Button>

					<TouchableOpacity
						style={[
							styles.iconButton,
							{
								borderColor: isMuted ? colors.warning : colors.border,
								backgroundColor: isMuted
									? colors.warning + "15"
									: "transparent",
							},
						]}
						onPress={async () => {
							if (!auth) return showAuthModal();
							setIsMuting(true);
							await UserService.handleRelationship({
								token: auth!.session.token,
								userId: user.id,
								isMuted: !isMuted,
							});
							setIsMuting(false);
						}}
						disabled={isMuting}
					>
						{isMuting ? (
							<ActivityIndicator size="small" color={colors.warning} />
						) : (
							<Ionicons
								name={
									isMuted ? "notifications-off" : "notifications-off-outline"
								}
								size={18}
								color={isMuted ? colors.warning : colors.textMuted}
							/>
						)}
					</TouchableOpacity>

					<TouchableOpacity
						style={[
							styles.iconButton,
							{
								borderColor: isBlocked ? colors.danger : colors.border,
								backgroundColor: isBlocked
									? colors.danger + "15"
									: "transparent",
							},
						]}
						onPress={() => {
							if (!auth) return showAuthModal();
							setShowBlockConfirm(true);
						}}
						disabled={isBlocking}
					>
						{isBlocking ? (
							<ActivityIndicator size="small" color={colors.danger} />
						) : (
							<Ionicons
								name={isBlocked ? "ban" : "ban-outline"}
								size={18}
								color={isBlocked ? colors.danger : colors.textMuted}
							/>
						)}
					</TouchableOpacity>

					<TouchableOpacity
						style={[styles.iconButton, { borderColor: colors.border }]}
						onPress={() => {
							if (!auth) return showAuthModal();
							setShowReportModal(true);
						}}
					>
						<Ionicons name="flag-outline" size={18} color={colors.textMuted} />
					</TouchableOpacity>
				</View>
			)}

			{auth && (
				<ConfirmModal
					visible={showBlockConfirm}
					variant={isBlocked ? "default" : "destructive"}
					title={t(
						isBlocked
							? "screens.userProfile.unblockUserTitle"
							: "screens.userProfile.blockUserTitle",
					)}
					description={t(
						isBlocked
							? "screens.userProfile.unblockUserDescription"
							: "screens.userProfile.blockUserDescription",
					)}
					onConfirm={async () => {
						setShowBlockConfirm(false);
						setIsBlocking(true);
						await UserService.handleRelationship({
							token: auth.session.token,
							userId: user.id,
							isBlocked: !isBlocked,
						});
						setIsBlocking(false);
					}}
					onCancel={() => setShowBlockConfirm(false)}
				/>
			)}

			<ReportModal
				visible={showReportModal}
				onVisibleChange={setShowReportModal}
				reportUserId={user.id}
				onSubmit={async (v) => {
					if (!v) return;
					const { isBlocked, isMuted } = v;
					patchProfiles(
						(u) => u.username === user.username,
						(u) => ({
							isBlocked: isBlocked || u.isBlocked,
							isMuted: isMuted || u.isMuted,
						}),
					);
				}}
			/>
		</>
	);
};

export default ProfileHeader;

// ─── Styles ──────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
	name: { fontSize: 20 },
	chatIcon: { width: 28 },
	avatarSection: { alignItems: "center", gap: 14 },
	nameRow: { flexDirection: "row", alignItems: "center", gap: 12 },
	nameBlock: { alignItems: "center", gap: 2 },
	username: { fontSize: 13 },
	followButton: { flex: 1 },
	followButtonText: { color: "#ffffff", fontWeight: "600" },
	avatarWrapper: { position: "relative" },
	employerImageWrapper: { position: "relative" },
	actionRow: { flexDirection: "row", gap: 8, alignItems: "center" },
	verifiedBadge: {
		position: "absolute",
		top: -4,
		right: -4,
		backgroundColor: "#fff",
		borderRadius: 99,
		padding: 1,
	},
	iconButton: {
		width: 40,
		height: 40,
		borderRadius: 10,
		borderWidth: 1,
		alignItems: "center",
		justifyContent: "center",
	},
	avatar: { width: 100, height: 100, borderRadius: 50 },
	cameraButton: {
		position: "absolute",
		bottom: 0,
		right: 0,
		width: 32,
		height: 32,
		borderRadius: 16,
		alignItems: "center",
		justifyContent: "center",
		borderWidth: 2,
	},
	ratingPill: {
		flexDirection: "row",
		alignItems: "center",
		gap: 6,
		paddingHorizontal: 12,
		paddingVertical: 6,
		borderRadius: 99,
		borderWidth: 1,
	},
	ratingText: { fontSize: 13, fontWeight: "600" },
	ratingChevron: { fontSize: 16, marginLeft: 2 },
});
