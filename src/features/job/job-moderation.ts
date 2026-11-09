import Toast from "react-native-toast-message";
import type { JobType } from "@/entities/job.entity";
import i18n from "@/i18n";

export type ModerationStatus = NonNullable<JobType["moderationStatus"]>;

/**
 * After a job is created, copied or saved: a job the server's automatic
 * screening held back (`flagged`) is not in search until an admin reviews it,
 * and the employer is told so rather than wondering why nobody applies.
 */
export function notifyIfFlagged(status: JobType["moderationStatus"]) {
	if (status !== "flagged") return;
	Toast.show({
		type: "info",
		text1: i18n.t("moderation.flaggedAfterSaveTitle"),
		text2: i18n.t("moderation.flaggedAfterSave"),
		visibilityTime: 8000,
	});
}
