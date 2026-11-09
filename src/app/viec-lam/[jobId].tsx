import { router, useLocalSearchParams } from "expo-router";

/**
 * Lands a `https://jobfling.com/viec-lam/:id` link on the worker job screen.
 *
 * The website's canonical job URL uses the Vietnamese slug while the app's own
 * screen is `/job/:id`, so the incoming path has nowhere to go without this —
 * the same reason `(redirect)/[locale]/job/[jobId]` exists for locale-prefixed
 * links. Replace, not push: the redirect should not sit in the back stack.
 */
export default function ViecLamRedirect() {
	const { jobId } = useLocalSearchParams<{ jobId: string }>();

	router.replace(`/job/${jobId}`);
	return <></>;
}
