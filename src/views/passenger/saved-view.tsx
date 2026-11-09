import { router } from "expo-router";
import { MapPin, Trash2 } from "lucide-react-native";
import { useTranslation } from "react-i18next";
import { Pressable, View } from "react-native";
import {
	useDeleteSubscription,
	useFavorites,
	useRemoveFavorite,
	useSaveSubscription,
	useSubscriptions,
} from "@/api/queries/passenger.queries";
import { useStops } from "@/api/queries/public.queries";
import Screen from "@/components/layout/screen";
import QueryState, { EmptyState } from "@/components/query-state";
import RouteBadge from "@/components/route-badge";
import { RequireSignIn } from "@/components/screens/access-gates";
import Card from "@/components/ui/card";
import ListRow from "@/components/ui/list-row";
import { Switch } from "@/components/ui/switch";
import Text from "@/components/ui/text";
import { useRouteLookup } from "@/features/network/network.hooks";
import { useTheme } from "@/hooks/contexts/theme.context";

/** The passenger's favourites and notification subscriptions. */
export default function SavedView() {
	const { t } = useTranslation();
	const favorites = useFavorites();
	const subs = useSubscriptions();
	return (
		<Screen
			title={t("nav.saved")}
			onRefresh={() => {
				void favorites.refetch();
				void subs.refetch();
			}}
		>
			<RequireSignIn message={t("saved.signInHint")}>
				<Favorites />
				<Subscriptions />
			</RequireSignIn>
		</Screen>
	);
}

function Favorites() {
	const { t } = useTranslation();
	const { colors } = useTheme();
	const favorites = useFavorites();
	const remove = useRemoveFavorite();
	const routes = useRouteLookup();
	const stops = useStops();
	const stopName = (id: number) =>
		stops.data?.items.find((s) => s.id === id)?.name;

	return (
		<Card>
			<Text variant="subheading" style={{ fontWeight: "800" }}>
				{t("favorites.title")}
			</Text>
			<QueryState
				query={favorites}
				isEmpty={(d) => d.items.length === 0}
				empty={
					<EmptyState
						title={t("favorites.none")}
						description={t("favorites.noneHint")}
					/>
				}
			>
				{(data) => (
					<View>
						{data.items.map((f) => {
							const route = f.routeId ? routes.get(f.routeId) : undefined;
							return (
								<ListRow
									key={f.id}
									left={
										route ? (
											<RouteBadge code={route.code} color={route.color} />
										) : (
											<MapPin size={22} color={colors.primary} />
										)
									}
									title={
										route?.name ??
										(f.stopId
											? (stopName(f.stopId) ??
												t("alerts.stop", { id: f.stopId }))
											: "")
									}
									subtitle={
										f.type === "Route"
											? t("favorites.route")
											: t("favorites.stop")
									}
									right={
										<Pressable
											hitSlop={10}
											onPress={() => remove.mutate(f.id)}
											accessibilityLabel={t("favorites.remove")}
										>
											<Trash2 size={18} color={colors.textMuted} />
										</Pressable>
									}
									onPress={() =>
										f.routeId
											? router.push(`/route/${f.routeId}`)
											: f.stopId
												? router.push(`/stop/${f.stopId}`)
												: undefined
									}
								/>
							);
						})}
					</View>
				)}
			</QueryState>
		</Card>
	);
}

function Subscriptions() {
	const { t } = useTranslation();
	const { colors } = useTheme();
	const subs = useSubscriptions();
	const save = useSaveSubscription();
	const remove = useDeleteSubscription();
	const routes = useRouteLookup();

	return (
		<Card>
			<Text variant="subheading" style={{ fontWeight: "800" }}>
				{t("subscriptions.title")}
			</Text>
			<Text variant="caption">{t("subscriptions.hint")}</Text>
			<QueryState
				query={subs}
				isEmpty={(d) => d.items.length === 0}
				empty={<EmptyState title={t("subscriptions.none")} />}
			>
				{(data) => (
					<View>
						{data.items.map((s) => {
							const route = s.routeId ? routes.get(s.routeId) : undefined;
							return (
								<ListRow
									key={s.id}
									left={
										route ? (
											<RouteBadge
												code={route.code}
												color={route.color}
												size="sm"
											/>
										) : undefined
									}
									title={
										route?.name ??
										(s.stopId ? t("alerts.stop", { id: s.stopId }) : "—")
									}
									subtitle={`${t(`subscriptions.type.${s.subscriptionType}`, { defaultValue: s.subscriptionType })} · ${s.channel}`}
									right={
										<View
											style={{
												flexDirection: "row",
												alignItems: "center",
												gap: 12,
											}}
										>
											<Switch
												checked={s.isEnabled}
												onCheckedChange={(isEnabled) =>
													save.mutate({
														id: s.id,
														body: {
															routeId: s.routeId,
															stopId: s.stopId,
															subscriptionType: s.subscriptionType,
															channel: s.channel,
															isEnabled,
														},
													})
												}
											/>
											<Pressable
												hitSlop={10}
												onPress={() => remove.mutate(s.id)}
											>
												<Trash2 size={18} color={colors.textMuted} />
											</Pressable>
										</View>
									}
								/>
							);
						})}
					</View>
				)}
			</QueryState>
		</Card>
	);
}
