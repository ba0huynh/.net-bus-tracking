import PostHog from "posthog-react-native";

/**
 * Product analytics (PostHog): which screens people reach and where new users
 * drop off.
 *
 * Off unless `EXPO_PUBLIC_POSTHOG_KEY` is set, so a dev build or a build made
 * without the key sends nothing and every call below is a no-op. The key is a
 * public project token (`phc_…`), not a secret: it is baked into the bundle.
 *
 * Identified by the user id only, the same `distinctId` the backend uses for
 * its own events (`backend/src/common/lib/analytics.ts`), so PostHog joins the
 * app's screens and the server's business events into one person. Never send
 * names, phone numbers, e-mail, CCCD data or exact locations here.
 */
const projectToken = process.env.EXPO_PUBLIC_POSTHOG_KEY?.trim();
const host =
	process.env.EXPO_PUBLIC_POSTHOG_HOST?.trim() || "https://us.i.posthog.com";

/**
 * Null when there is no key, or when the client fails to start: the app must
 * run exactly as before without analytics, never crash because of it.
 */
function createClient(): PostHog | null {
	if (!projectToken) return null;
	try {
		return new PostHog(projectToken, {
			host,
			// Installed / Updated / Opened / Backgrounded: what tells a first open
			// from a returning one.
			captureAppLifecycleEvents: true,
		});
	} catch (error) {
		console.warn("[analytics] PostHog failed to start, analytics off", error);
		return null;
	}
}
const client = createClient();

type Properties = Record<
	string,
	string | number | boolean | null | undefined | string[]
>;
type Sent = Record<string, string | number | boolean | null | string[]>;

/** PostHog takes JSON only; an `undefined` property is simply left out. */
function clean(properties?: Properties): Sent | undefined {
	if (!properties) return undefined;
	const out: Sent = {};
	for (const [key, value] of Object.entries(properties))
		if (value !== undefined) out[key] = value;
	return out;
}

/** Never let analytics break the app: a failed call is logged and dropped. */
function safely(fn: (ph: PostHog) => void) {
	if (!client) return;
	try {
		fn(client);
	} catch (error) {
		console.warn("[analytics]", error);
	}
}

const analytics = {
	isEnabled: client !== null,
	capture: (event: string, properties?: Properties) =>
		safely((ph) => ph.capture(event, clean(properties))),
	screen: (name: string, properties?: Properties) =>
		safely((ph) => void ph.screen(name, clean(properties))),
	identify: (userId: string, properties?: Properties) =>
		safely((ph) => ph.identify(userId, clean(properties))),
	/** Super properties: sent with every later event from this device. */
	register: (properties: Properties) =>
		safely((ph) => void ph.register(clean(properties) ?? {})),
	/** On sign-out, so the next account on this device starts fresh. */
	reset: () => safely((ph) => ph.reset()),
};

export default analytics;
