import type { ComponentType, ReactNode } from "react";
import LoginPromptScreen from "@/components/screens/LoginPrompt";
import { useAuth } from "@/features/auth/hooks/auth.context";

/**
 * Shows `children` to a signed-in user and the sign-in prompt to everyone else.
 *
 * For screens that cannot work without an account and are reachable from
 * outside (a link, a notification, a refreshed page): left alone they wait for
 * data a guest can never load, and the spinner never ends. The prompt covers
 * the start-up wait itself (it shows the mascot while the saved session is
 * checked), so a signed-in user is never told to sign in. `skip` lets a layout
 * leave some of its routes open.
 *
 * The children are not rendered for a guest, so their hooks never run — wrap
 * the screen, don't add the check inside it.
 */
export default function RequireAuth({
	children,
	skip = false,
}: {
	children: ReactNode;
	skip?: boolean;
}) {
	const {
		state: { auth, isLoading },
	} = useAuth();
	if (skip) return <>{children}</>;
	if (isLoading || !auth) return <LoginPromptScreen />;
	return <>{children}</>;
}

/** `export default withRequireAuth(Page)` — the page behind `RequireAuth`. */
export function withRequireAuth<P extends object>(Page: ComponentType<P>) {
	const Guarded = (props: P) => (
		<RequireAuth>
			<Page {...props} />
		</RequireAuth>
	);
	Guarded.displayName = `withRequireAuth(${Page.displayName ?? Page.name ?? "Page"})`;
	return Guarded;
}
