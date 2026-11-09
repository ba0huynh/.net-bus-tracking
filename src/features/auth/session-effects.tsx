import { type Href, router, usePathname } from "expo-router";
import { useEffect, useRef } from "react";
import {
	AccountModes,
	MODE_HOME,
	useAccountModeStore,
} from "@/features/account-mode/account-mode.store";
import { availableModes } from "@/features/account-mode/use-account-mode";
import { useGpsPublisher } from "@/features/driver/gps-publisher.store";
import { trackingHub } from "@/features/realtime/tracking-hub";
import {
	applyPreferredLanguage,
	installSessionHandlers,
	useSession,
} from "./session";

installSessionHandlers();

/**
 * App-wide reactions to who is signed in. Renders nothing.
 *
 * - Applies the profile's preferred language.
 * - Reconnects the tracking hub when the user changes (new cookie).
 * - Stops GPS sharing after sign-out.
 * - At launch, opens the side the user last used (driver / admin) when the
 *   app starts on the passenger home and the user still has that role.
 */
export default function SessionEffects() {
	const { user, isLoading } = useSession();
	const pathname = usePathname();
	const userId = user?.id ?? null;
	const previousUser = useRef<string | null | undefined>(undefined);
	const redirected = useRef(false);

	useEffect(() => {
		if (isLoading) return;
		applyPreferredLanguage(user);
		if (previousUser.current !== undefined && previousUser.current !== userId) {
			void trackingHub.restart();
			if (!userId) useGpsPublisher.getState().stop();
		}
		previousUser.current = userId;
	}, [userId, isLoading, user]);

	useEffect(() => {
		if (isLoading || redirected.current) return;
		const go = () => {
			redirected.current = true;
			const stored = useAccountModeStore.getState().mode;
			if (
				stored !== AccountModes.Passenger &&
				availableModes(user).includes(stored) &&
				(pathname === "/" || pathname === "")
			) {
				router.replace(MODE_HOME[stored] as Href);
			}
		};
		if (useAccountModeStore.persist.hasHydrated()) go();
		else return useAccountModeStore.persist.onFinishHydration(go);
	}, [isLoading, user, pathname]);

	return null;
}
