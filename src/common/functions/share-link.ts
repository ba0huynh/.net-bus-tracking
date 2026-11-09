import { useAppLinksStore } from "@/features/init/app-links.store";

/**
 * The web app when init has said where it is, the website otherwise.
 *
 * The web app is the one the app claims for universal / app links, so a phone
 * with JobFling installed opens the link in the app and one without opens the
 * same screen in the browser. The website serves the same paths, so falling
 * back to it still gives a working link — it just will not open the app.
 */
function shareBase() {
	const { webAppUrl, websiteUrl } = useAppLinksStore.getState();
	const base = webAppUrl || websiteUrl || "";
	return base.replace(/\/+$/, "");
}

/** A share record's link: works for private jobs too, and names the sharer. */
export function jobShareLink(shareId: string) {
	return `${shareBase()}/chia-se-viec-lam/${encodeURIComponent(shareId)}`;
}

/** A group chat's invite link: opens the join screen, in the app or the web app. */
export function chatInviteLink(code: string) {
	return `${shareBase()}/chat/invite/${encodeURIComponent(code)}`;
}

/**
 * A plain link to the job, for someone who is not signed in.
 *
 * A share record needs an account to hang off, so a guest links to the job
 * itself — which is all a guest can see anyway, since they only reach public
 * jobs.
 */
export function jobLink(jobId: string) {
	return `${shareBase()}/job/${encodeURIComponent(jobId)}`;
}
