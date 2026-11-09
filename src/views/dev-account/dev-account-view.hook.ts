import * as Clipboard from "expo-clipboard";
import { useEffect, useState } from "react";
import Toast from "react-native-toast-message";
import AuthApi from "@/features/auth/api/auth.api";
import type { Auth } from "@/features/auth/auth.type";
import {
	authTokenStorageKey,
	useAuth,
} from "@/features/auth/hooks/auth.context";
import {
	type DevAccount,
	devAccountFromAuth,
	useDevAccountStore,
} from "@/features/dev-account/dev-account.store";
import storageHelper from "@/helpers/storage.helper";

/** Enough of a token to recognise a row by, without filling the screen. */
export const shortenToken = (token: string) =>
	token.length <= 14 ? token : `${token.slice(0, 6)}…${token.slice(-6)}`;

export const accountTitle = (account: DevAccount) =>
	account.note?.trim() ||
	account.name ||
	(account.username ? `@${account.username}` : shortenToken(account.token));

export default function useDevAccountView() {
	const {
		state: { auth },
		handleSigninSuccess,
		signOut,
	} = useAuth();
	const accounts = useDevAccountStore((state) => state.accounts);
	const [tokenInput, setTokenInput] = useState("");
	const [noteInput, setNoteInput] = useState("");
	const [isAdding, setIsAdding] = useState(false);
	/** The token of the row with a request in flight, if any. */
	const [busyToken, setBusyToken] = useState<string | null>(null);

	useEffect(() => {
		useDevAccountStore.getState().load();
	}, []);

	const activeToken = auth?.session.token ?? null;

	/** `null` for anything the server will not trade for a session. */
	const resolve = async (token: string): Promise<Auth | null> => {
		try {
			return await AuthApi.getSession(token);
		} catch {
			return null;
		}
	};

	const handlePaste = async () => {
		const text = (await Clipboard.getStringAsync())?.trim();
		if (text) setTokenInput(text);
	};

	const handleCopyToken = async (token: string) => {
		await Clipboard.setStringAsync(token);
		Toast.show({ type: "success", text1: "Token copied" });
	};

	const handleAdd = async () => {
		const token = tokenInput.trim();
		if (!token || isAdding) return;
		setIsAdding(true);
		const resolved = await resolve(token);
		setIsAdding(false);
		if (!resolved) {
			Toast.show({
				type: "error",
				text1: "Token rejected",
				text2: "The server returned no session for it.",
			});
			return;
		}
		await useDevAccountStore
			.getState()
			.save(devAccountFromAuth(resolved, noteInput.trim() || undefined));
		setTokenInput("");
		setNoteInput("");
		Toast.show({ type: "success", text1: `Saved ${resolved.user.name}` });
	};

	/**
	 * Puts the session already signed in into the list — the usual way to get a
	 * token in here is to sign in normally once per account.
	 */
	const handleSaveCurrent = async () => {
		if (!auth) return;
		await useDevAccountStore
			.getState()
			.save(devAccountFromAuth(auth, noteInput.trim() || undefined));
		setNoteInput("");
		Toast.show({ type: "success", text1: `Saved ${auth.user.name}` });
	};

	const handleSelect = async (account: DevAccount) => {
		if (busyToken) return;
		setBusyToken(account.token);
		const resolved = await resolve(account.token);
		if (!resolved) {
			setBusyToken(null);
			Toast.show({
				type: "error",
				text1: "Session expired",
				text2: "Sign in as that account again to refresh its token.",
			});
			return;
		}
		// Signed out first — without it the previous account's chats, shifts and
		// job lists stay in memory under the new one.
		if (auth) await signOut({ revoke: false });
		// Awaited, unlike the write inside `handleSigninSuccess`: the init pass
		// its callbacks kick off reads the token straight back out of storage.
		await storageHelper.set(authTokenStorageKey, account.token);
		await useDevAccountStore.getState().save({
			...devAccountFromAuth(resolved, account.note),
			savedAt: account.savedAt,
		});
		handleSigninSuccess(resolved, { navigateBack: false });
		setBusyToken(null);
		Toast.show({ type: "success", text1: `Now ${resolved.user.name}` });
	};

	/** Ends the session without revoking the token, so it can be selected again. */
	const handleDeselect = async () => {
		if (!auth || busyToken) return;
		setBusyToken(auth.session.token);
		await signOut({ revoke: false });
		setBusyToken(null);
		Toast.show({ type: "success", text1: "Signed out" });
	};

	const handleRemove = async (account: DevAccount) => {
		if (account.token === activeToken) await handleDeselect();
		await useDevAccountStore.getState().remove(account.token);
	};

	const isCurrentSaved = accounts.some((a) => a.token === activeToken);

	return {
		accounts,
		activeToken,
		auth,
		busyToken,
		handleAdd,
		handleCopyToken,
		handleDeselect,
		handlePaste,
		handleRemove,
		handleSaveCurrent,
		handleSelect,
		isAdding,
		isCurrentSaved,
		noteInput,
		setNoteInput,
		setTokenInput,
		tokenInput,
	};
}
