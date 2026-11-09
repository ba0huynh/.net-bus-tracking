import { Plus, Search } from "lucide-react-native";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { View } from "react-native";
import { adminCapabilities, useAdminList } from "@/api/queries/admin.queries";
import type { AdminResource } from "@/api/queries/admin.queries";
import Screen from "@/components/layout/screen";
import QueryState, { EmptyState } from "@/components/query-state";
import StatusBadge from "@/components/status-badge";
import Button from "@/components/ui/button";
import Input from "@/components/ui/input";
import ListRow from "@/components/ui/list-row";
import Segmented from "@/components/ui/segmented";
import Text from "@/components/ui/text";
import { RESOURCES } from "@/features/admin/resources";
import { useTheme } from "@/hooks/contexts/theme.context";
import { useDebounce } from "@/hooks/useDebounce";
import ResourceForm from "./resource-form";

// biome-ignore lint/suspicious/noExplicitAny: items of any admin resource
type Item = any;

const PAGE_SIZE = 20;

/** Search, filter, page through and open any admin resource. */
export default function ResourceListView({
	resource,
}: {
	resource: AdminResource;
}) {
	const { t } = useTranslation();
	const { colors } = useTheme();
	const config = RESOURCES[resource];
	const caps = adminCapabilities(resource);
	const [text, setText] = useState("");
	const q = useDebounce(text.trim(), 300);
	const [status, setStatus] = useState("");
	const [page, setPage] = useState(1);
	const [open, setOpen] = useState<{ item: Item | null } | null>(null);
	const list = useAdminList<Item>(resource, {
		q: q || undefined,
		status: status || undefined,
		page,
		pageSize: PAGE_SIZE,
	});

	return (
		<Screen
			back="/admin/manage"
			title={t(config.title)}
			subtitle={t(config.description)}
			onRefresh={() => list.refetch()}
			refreshing={list.isRefetching}
			right={
				caps.canCreate ? (
					<Button
						size="sm"
						icon={<Plus size={16} color="#fff" />}
						label={t("admin.new")}
						onPress={() => setOpen({ item: null })}
					/>
				) : undefined
			}
		>
			{resource !== "roles" ? (
				<Input
					value={text}
					onChangeText={(v) => {
						setText(v);
						setPage(1);
					}}
					placeholder={t("admin.search")}
					leftIcon={<Search size={18} color={colors.textMuted} />}
					autoCapitalize="none"
				/>
			) : null}
			{config.statusFilters ? (
				<Segmented
					scrollable
					value={status}
					onChange={(v) => {
						setStatus(v);
						setPage(1);
					}}
					options={[
						{ value: "", label: t("common.all") },
						...config.statusFilters.map((s) => ({
							value: s,
							label: t(`status.${s}`, { defaultValue: s }),
						})),
					]}
				/>
			) : null}

			<QueryState
				query={list}
				isEmpty={(d) => d.items.length === 0}
				empty={<EmptyState title={t("admin.empty")} />}
			>
				{(data) => (
					<View>
						{data.items.map((item) => (
							<ListRow
								key={String(config.idOf(item))}
								title={config.titleOf(item)}
								subtitle={config.subtitleOf?.(item)}
								right={<StatusBadge status={config.statusOf?.(item)} />}
								onPress={() => setOpen({ item })}
							/>
						))}
						{data.pagination.totalPages > 1 ? (
							<View
								style={{
									flexDirection: "row",
									alignItems: "center",
									gap: 10,
									marginTop: 12,
								}}
							>
								<Button
									size="sm"
									variant="outline"
									label="‹"
									disabled={page <= 1}
									onPress={() => setPage((p) => p - 1)}
								/>
								<Text variant="muted" style={{ flex: 1, textAlign: "center" }}>
									{t("common.page", {
										page: data.pagination.page,
										total: data.pagination.totalPages,
										count: data.pagination.totalCount,
									})}
								</Text>
								<Button
									size="sm"
									variant="outline"
									label="›"
									disabled={page >= data.pagination.totalPages}
									onPress={() => setPage((p) => p + 1)}
								/>
							</View>
						) : null}
					</View>
				)}
			</QueryState>

			<ResourceForm
				config={config}
				item={open?.item ?? null}
				visible={!!open}
				onClose={() => setOpen(null)}
			/>
		</Screen>
	);
}
