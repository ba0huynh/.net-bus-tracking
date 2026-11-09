import { StyleSheet } from "react-native";
import {
	type ShiftUserExitType,
	ShiftUserExitTypes,
} from "@/common/types/entity.type";
import Text from "@/components/ui/text";
import View from "@/components/ui/view";
import { useTheme } from "@/hooks/contexts/theme.context";
import useTranslate from "@/hooks/translate.hook";
import { toDayjs } from "@/services/date.service";

/**
 * The three exit timestamps as they come off any employer-facing endpoint.
 *
 * Written this loosely on purpose: the shift queue, the job queue and the
 * hidden list all carry the same three columns, and every one of them types
 * them as optional because the active side of the list never sets them.
 */
export type WorkerExitTimestamps = {
	leftAt?: string | null;
	deniedAt?: string | null;
	kickAt?: string | null;
};

/**
 * Which column records which kind of exit, in the order the section lists them:
 * the worker's own decision first, then the employer's two.
 */
const EXIT_FIELDS = [
	[ShiftUserExitTypes.Left, "leftAt"],
	[ShiftUserExitTypes.Denied, "deniedAt"],
	[ShiftUserExitTypes.Kicked, "kickAt"],
] as const satisfies readonly (readonly [
	ShiftUserExitType,
	keyof WorkerExitTimestamps,
])[];

/** "14:30 05/09/2026" — 24-hour, and the same shape in every locale. */
export const formatExitAt = (at: string) =>
	toDayjs(at).format("HH:mm DD/MM/YYYY");

/** The exits that actually happened. Empty for a worker who is still on. */
export const exitEntriesOf = (worker: WorkerExitTimestamps) =>
	EXIT_FIELDS.flatMap(([exit, field]) => {
		const at = worker[field];
		return at ? [{ exit, at }] : [];
	});

/**
 * `left` was the worker's own call, so it stays neutral — only the two the
 * employer made get a tone, matching the pills on the hidden-workers screen.
 */
function useExitColor(exit: ShiftUserExitType) {
	const { colors } = useTheme();
	switch (exit) {
		case ShiftUserExitTypes.Denied:
			return colors.warning;
		case ShiftUserExitTypes.Kicked:
			return colors.danger;
		default:
			return colors.textMuted;
	}
}

function ExitLine({ exit, at }: { exit: ShiftUserExitType; at: string }) {
	const { t } = useTranslate("components.workerExit.");
	const { colors } = useTheme();
	const color = useExitColor(exit);
	return (
		<View surface="transparent" style={styles.line}>
			<View
				surface="transparent"
				style={[styles.dot, { backgroundColor: color }]}
			/>
			<Text style={[styles.exitLabel, { color }]} numberOfLines={1}>
				{t(`exit.${exit}`)}
			</Text>
			<Text style={[styles.exitAt, { color: colors.textMuted }]}>
				{formatExitAt(at)}
			</Text>
		</View>
	);
}

/**
 * When a worker came off this job or shift, and how.
 *
 * Only the exits that were actually recorded — a kind that never happened is
 * left out rather than shown as an empty line. It reads as a list because the
 * payload carries all three columns, so a row somehow holding more than one is
 * shown as it is rather than reduced to whichever the client checked first; in
 * practice the server clears the other two when it writes one, so this is
 * normally a single line, and nothing at all for a worker who is still on.
 */
export default function WorkerExitHistory({
	worker,
	showTitle = false,
}: {
	worker: WorkerExitTimestamps;
	/** For a card-level section; off inside a worker row, where it would shout. */
	showTitle?: boolean;
}) {
	const { t } = useTranslate("components.workerExit.");
	const { colors } = useTheme();
	const entries = exitEntriesOf(worker);
	if (!entries.length) return null;

	return (
		<View surface="transparent" style={styles.container}>
			{showTitle && (
				<Text style={[styles.title, { color: colors.textMuted }]}>
					{t("title")}
				</Text>
			)}
			{entries.map(({ exit, at }) => (
				<ExitLine key={exit} exit={exit} at={at} />
			))}
		</View>
	);
}

const styles = StyleSheet.create({
	container: { gap: 2, paddingTop: 2 },
	title: { fontSize: 11, fontWeight: "700", textTransform: "uppercase" },
	line: { flexDirection: "row", alignItems: "center", gap: 6 },
	dot: { width: 6, height: 6, borderRadius: 3 },
	// A floor rather than a fixed width: the label still grows for a longer
	// translation, but the timestamps line up when a row carries more than one.
	exitLabel: { fontSize: 11, fontWeight: "600", minWidth: 58 },
	exitAt: { fontSize: 11, fontWeight: "500" },
});
