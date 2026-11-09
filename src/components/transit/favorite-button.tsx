import { router } from "expo-router";
import { Star } from "lucide-react-native";
import { useTranslation } from "react-i18next";
import { Pressable } from "react-native";
import {
	useAddFavorite,
	useFavoriteFor,
	useRemoveFavorite,
} from "@/api/queries/passenger.queries";
import { useSession } from "@/features/auth/session";
import { useTheme } from "@/hooks/contexts/theme.context";

/** Star toggle for a route or stop. Guests are sent to sign in. */
export default function FavoriteButton({
	kind,
	id,
}: {
	kind: "Route" | "Stop";
	id: number;
}) {
	const { t } = useTranslation();
	const { colors } = useTheme();
	const { isSignedIn } = useSession();
	const favorite = useFavoriteFor(kind, id);
	const add = useAddFavorite();
	const remove = useRemoveFavorite();
	const busy = add.isPending || remove.isPending;

	const toggle = () => {
		if (!isSignedIn) return router.push("/signin");
		if (favorite) remove.mutate(favorite.id);
		else
			add.mutate(
				kind === "Route"
					? { type: "Route", routeId: id }
					: { type: "Stop", stopId: id },
			);
	};

	return (
		<Pressable
			onPress={toggle}
			disabled={busy}
			hitSlop={10}
			accessibilityRole="button"
			accessibilityLabel={favorite ? t("favorites.remove") : t("favorites.add")}
		>
			<Star
				size={24}
				color={favorite ? "#F59E0B" : colors.textMuted}
				fill={favorite ? "#F59E0B" : "transparent"}
			/>
		</Pressable>
	);
}
