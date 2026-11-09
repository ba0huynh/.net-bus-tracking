import { router } from "expo-router";
import { Search } from "lucide-react-native";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { View } from "react-native";
import { useRoutes, useStops } from "@/api/queries/public.queries";
import Screen from "@/components/layout/screen";
import QueryState, { EmptyState } from "@/components/query-state";
import RouteBadge from "@/components/route-badge";
import FavoriteButton from "@/components/transit/favorite-button";
import Input from "@/components/ui/input";
import ListRow from "@/components/ui/list-row";
import Segmented from "@/components/ui/segmented";
import Text from "@/components/ui/text";
import { useTheme } from "@/hooks/contexts/theme.context";
import { useDebounce } from "@/hooks/useDebounce";

/** Browse and search the published routes and stops. */
export default function RoutesView() {
	const { t } = useTranslation();
	const { colors } = useTheme();
	const [tab, setTab] = useState<"routes" | "stops">("routes");
	const [text, setText] = useState("");
	const q = useDebounce(text.trim(), 300);
	const routes = useRoutes(q ? { q } : {});
	const stops = useStops(q ? { q } : {}, tab === "stops");

	return (
		<Screen
			title={t("nav.routes")}
			onRefresh={() => (tab === "routes" ? routes.refetch() : stops.refetch())}
			refreshing={routes.isRefetching || stops.isRefetching}
		>
			<Input
				value={text}
				onChangeText={setText}
				placeholder={t("routes.searchPlaceholder")}
				leftIcon={<Search size={18} color={colors.textMuted} />}
				autoCorrect={false}
			/>
			<Segmented
				value={tab}
				onChange={setTab}
				options={[
					{ value: "routes", label: t("routes.tabRoutes") },
					{ value: "stops", label: t("routes.tabStops") },
				]}
			/>

			{tab === "routes" ? (
				<QueryState
					query={routes}
					isEmpty={(d) => d.items.length === 0}
					empty={<EmptyState title={t("routes.noRoutes")} />}
				>
					{(data) => (
						<View>
							{data.items.map((r) => (
								<ListRow
									key={r.id}
									left={<RouteBadge code={r.code} color={r.color} />}
									title={r.name}
									right={<FavoriteButton kind="Route" id={r.id} />}
									onPress={() => router.push(`/route/${r.id}`)}
								/>
							))}
						</View>
					)}
				</QueryState>
			) : (
				<QueryState
					query={stops}
					isEmpty={(d) => d.items.length === 0}
					empty={<EmptyState title={t("routes.noStops")} />}
				>
					{(data) => (
						<View>
							{data.items.map((s) => (
								<ListRow
									key={s.id}
									title={s.name}
									subtitle={[s.code, s.address].filter(Boolean).join(" · ")}
									right={<FavoriteButton kind="Stop" id={s.id} />}
									onPress={() => router.push(`/stop/${s.id}`)}
								/>
							))}
							{data.pagination.totalCount > data.items.length ? (
								<Text
									variant="caption"
									style={{ textAlign: "center", marginTop: 8 }}
								>
									{t("routes.refineSearch", {
										count: data.pagination.totalCount,
									})}
								</Text>
							) : null}
						</View>
					)}
				</QueryState>
			)}
		</Screen>
	);
}
