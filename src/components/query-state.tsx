import type { UseQueryResult } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { ActivityIndicator, StyleSheet, View } from "react-native";
import { errorMessage } from "@/api/client";
import Button from "@/components/ui/button";
import Text from "@/components/ui/text";
import { useTheme } from "@/hooks/contexts/theme.context";

export function Loading({ label }: { label?: string }) {
	const { colors } = useTheme();
	return (
		<View style={styles.center}>
			<ActivityIndicator color={colors.primary} />
			{label ? <Text variant="muted">{label}</Text> : null}
		</View>
	);
}

export function ErrorState({
	error,
	onRetry,
}: {
	error: unknown;
	onRetry?: () => void;
}) {
	const { t } = useTranslation();
	return (
		<View style={styles.center}>
			<Text style={styles.title}>{t("errors.loadFailed")}</Text>
			<Text variant="muted" style={styles.message}>
				{errorMessage(error, t("errors.generic"))}
			</Text>
			{onRetry ? (
				<Button
					variant="outline"
					size="sm"
					label={t("common.retry")}
					onPress={onRetry}
				/>
			) : null}
		</View>
	);
}

export function EmptyState({
	title,
	description,
	action,
}: {
	title: string;
	description?: string;
	action?: ReactNode;
}) {
	return (
		<View style={styles.center}>
			<Text style={styles.title}>{title}</Text>
			{description ? (
				<Text variant="muted" style={styles.message}>
					{description}
				</Text>
			) : null}
			{action}
		</View>
	);
}

/**
 * Loading / error / empty / content for one query, so every screen handles
 * the four states the same way. Cached data stays on screen while it is
 * refetched; an error only replaces the content when there is nothing to show.
 */
export default function QueryState<T>({
	query,
	isEmpty,
	empty,
	children,
}: {
	query: UseQueryResult<T>;
	isEmpty?: (data: T) => boolean;
	empty?: ReactNode;
	children: (data: T) => ReactNode;
}) {
	if (query.data === undefined) {
		if (query.isError) {
			return <ErrorState error={query.error} onRetry={() => query.refetch()} />;
		}
		return <Loading />;
	}
	if (isEmpty?.(query.data)) return <>{empty}</>;
	return <>{children(query.data)}</>;
}

const styles = StyleSheet.create({
	center: {
		alignItems: "center",
		justifyContent: "center",
		paddingVertical: 32,
		paddingHorizontal: 16,
		gap: 10,
	},
	title: { fontSize: 16, fontWeight: "700", textAlign: "center" },
	message: { textAlign: "center", fontSize: 14 },
});
