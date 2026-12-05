import { useTranslation } from "react-i18next";
import Badge, { type BadgeTone } from "@/components/ui/badge";

/**
 * Every status-like value the API sends, with a tone. Unknown values still
 * render, as themselves, in a neutral badge — the doc's enums are not final.
 */
const TONES: Record<string, BadgeTone> = {
	// publish lifecycle
	Draft: "neutral",
	Published: "success",
	Archived: "neutral",
	Ended: "neutral",
	// trips
	Planned: "neutral",
	Scheduled: "neutral",
	Ready: "primary",
	InProgress: "success",
	Paused: "warning",
	Completed: "neutral",
	Cancelled: "danger",
	Aborted: "danger",
	// assignments
	Assigned: "warning",
	Accepted: "success",
	Released: "neutral",
	// GPS / ETA
	Live: "success",
	Stale: "warning",
	Offline: "neutral",
	ScheduledOnly: "neutral",
	Unavailable: "neutral",
	// severity / impact
	Info: "primary",
	Warning: "warning",
	Critical: "danger",
	Low: "neutral",
	Medium: "warning",
	High: "danger",
	// people & fleet
	Active: "success",
	Disabled: "danger",
	Pending: "warning",
	Suspended: "danger",
	Inactive: "neutral",
	Available: "success",
	InService: "primary",
	Maintenance: "warning",
	Retired: "neutral",
};

export default function StatusBadge({
	status,
}: {
	status: string | null | undefined;
}) {
	const { t } = useTranslation();
	if (!status) return null;
	return (
		<Badge
			label={t(`status.${status}`, { defaultValue: status })}
			tone={TONES[status] ?? "neutral"}
		/>
	);
}
