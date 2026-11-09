import { useFocusEffect } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import { useForm, useSelector } from "@tanstack/react-form";
import AuthApi from "@/features/auth/api/auth.api";
import {
	PasswordErrorCodes,
	type PasswordStatus,
} from "@/features/auth/api/auth.api.type";
import useTranslate from "@/hooks/translate.hook";

/** Enforced client-side; the server answers a shorter one with a Zod dump. */
export const MIN_PASSWORD_LENGTH = 8;

/**
 * A resend silently kills the code in the email they are currently reading,
 * so the button stays out of reach for a moment after each send.
 */
const RESEND_COOLDOWN_SECONDS = 60;

/** Only used until the first response tells us the real length. */
const FALLBACK_CODE_LENGTH = 6;

export type ChangePasswordErrors = {
	currentPassword?: string;
	code?: string;
	newPassword?: string;
	confirmPassword?: string;
};

/**
 * Drives both ways of proving identity before a password is set or changed:
 * the current password for an account that has one, an emailed code for an
 * account that signed up with Google or Apple. See `docs/change-password.md`.
 */
export default function useChangePasswordView() {
	const { t } = useTranslate("view:changePassword.");

	const [status, setStatus] = useState<PasswordStatus | null>(null);
	const [isLoadingStatus, setIsLoadingStatus] = useState(true);
	const [statusFailed, setStatusFailed] = useState(false);

	const [errors, setErrors] = useState<ChangePasswordErrors>({});
	const [formError, setFormError] = useState<string | null>(null);

	const [codeSent, setCodeSent] = useState(false);
	const [expiresAt, setExpiresAt] = useState<number | null>(null);
	const [resendAt, setResendAt] = useState<number | null>(null);
	const [now, setNow] = useState(() => Date.now());

	const [isSendingCode, setIsSendingCode] = useState(false);
	const [isSubmitting, setIsSubmitting] = useState(false);
	const [isDone, setIsDone] = useState(false);

	const formInstance = useForm({
		defaultValues: {
			currentPassword: "",
			code: "",
			newPassword: "",
			confirmPassword: "",
		},
	});

	const formValues = useSelector(formInstance.store, (s) => s.values);

	const currentPassword = formValues.currentPassword;
	const code = formValues.code;
	const newPassword = formValues.newPassword;
	const confirmPassword = formValues.confirmPassword;

	const setCurrentPassword = (value: string) => {
		formInstance.setFieldValue("currentPassword", value);
		if (errors.currentPassword) {
			setErrors((prev) => ({ ...prev, currentPassword: undefined }));
		}
	};

	const setCode = (value: string) => {
		formInstance.setFieldValue("code", value);
		if (errors.code) {
			setErrors((prev) => ({ ...prev, code: undefined }));
		}
	};

	const setNewPassword = (value: string) => {
		formInstance.setFieldValue("newPassword", value);
		if (errors.newPassword) {
			setErrors((prev) => ({ ...prev, newPassword: undefined }));
		}
	};

	const setConfirmPassword = (value: string) => {
		formInstance.setFieldValue("confirmPassword", value);
		if (errors.confirmPassword) {
			setErrors((prev) => ({ ...prev, confirmPassword: undefined }));
		}
	};

	/**
	 * Refetched whenever the server contradicts us, not cached from login: the
	 * answer changes the moment a password is set — including by another device.
	 */
	const loadStatus = useCallback(async () => {
		try {
			const res = await AuthApi.getPasswordStatus();
			if (typeof res?.hasPassword !== "boolean") {
				setStatusFailed(true);
				return;
			}
			setStatus({
				hasPassword: res.hasPassword,
				email: res.email ?? null,
				providers: res.providers ?? [],
				codeLength: res.codeLength ?? FALLBACK_CODE_LENGTH,
			});
		} catch {
			setStatusFailed(true);
		} finally {
			setIsLoadingStatus(false);
		}
	}, []);

	useFocusEffect(
		useCallback(() => {
			(async () => {
				await loadStatus();
			})();
		}, [loadStatus]),
	);

	const reload = () => {
		setIsLoadingStatus(true);
		setStatusFailed(false);
		return loadStatus();
	};

	useEffect(() => {
		if (expiresAt === null && resendAt === null) return;
		const id = setInterval(() => setNow(Date.now()), 1000);
		return () => clearInterval(id);
	}, [expiresAt, resendAt]);

	const secondsUntilExpiry =
		expiresAt === null
			? null
			: Math.max(0, Math.ceil((expiresAt - now) / 1000));
	const secondsUntilResend =
		resendAt === null ? 0 : Math.max(0, Math.ceil((resendAt - now) / 1000));

	const clearFields = () => {
		formInstance.reset();
		setErrors({});
		setFormError(null);
	};

	/** Both 409s mean the same thing: our `hasPassword` was stale. */
	const resyncFlow = async () => {
		clearFields();
		setCodeSent(false);
		setExpiresAt(null);
		setResendAt(null);
		await reload();
	};

	async function handleSendCode() {
		if (isSendingCode || secondsUntilResend > 0) return;
		setFormError(null);
		setErrors((prev) => ({ ...prev, code: undefined }));
		setIsSendingCode(true);
		try {
			const res = await AuthApi.sendPasswordCode();

			if (res?.error === PasswordErrorCodes.PasswordAlreadySet) {
				await resyncFlow();
				return;
			}
			if (res?.error === PasswordErrorCodes.NoEmail) {
				setStatus((prev) => (prev ? { ...prev, email: null } : prev));
				return;
			}
			if (res?.error) {
				setFormError(res.message ?? t("errors.generic"));
				return;
			}

			formInstance.setFieldValue("code", "");
			setCodeSent(true);
			setExpiresAt(
				typeof res?.expiresInMinutes === "number"
					? Date.now() + res.expiresInMinutes * 60_000
					: null,
			);
			setResendAt(Date.now() + RESEND_COOLDOWN_SECONDS * 1000);
			setNow(Date.now());
			if (res?.email) {
				const email = res.email;
				setStatus((prev) => (prev ? { ...prev, email } : prev));
			}
		} catch {
			setFormError(t("errors.generic"));
		} finally {
			setIsSendingCode(false);
		}
	}

	function validate(hasPassword: boolean) {
		const {
			currentPassword: cur,
			code: c,
			newPassword: np,
			confirmPassword: cp,
		} = formInstance.state.values;
		const next: ChangePasswordErrors = {};
		if (hasPassword && !cur) {
			next.currentPassword = t("errors.currentPasswordRequired");
		}
		if (!hasPassword && !c.trim()) {
			next.code = t("errors.codeRequired");
		}
		if (np.length < MIN_PASSWORD_LENGTH) {
			next.newPassword = t("errors.passwordTooShort", {
				min: MIN_PASSWORD_LENGTH,
			});
		}
		if (cp !== np) {
			next.confirmPassword = t("errors.passwordsDontMatch");
		}
		setErrors(next);
		return Object.keys(next).length === 0;
	}

	async function handleSubmit() {
		if (!status || isSubmitting) return;
		setFormError(null);
		if (!validate(status.hasPassword)) return;

		const {
			currentPassword: cur,
			code: c,
			newPassword: np,
		} = formInstance.state.values;

		setIsSubmitting(true);
		try {
			const res = await AuthApi.setPassword(
				status.hasPassword
					? { currentPassword: cur, newPassword: np }
					: { code: c.trim(), newPassword: np },
			);

			if (res?.error) {
				switch (res.error) {
					case PasswordErrorCodes.InvalidCurrentPassword:
						setErrors({
							currentPassword:
								res.message ?? t("errors.invalidCurrentPassword"),
						});
						return;
					case PasswordErrorCodes.InvalidCode:
						setErrors({ code: res.message ?? t("errors.invalidCode") });
						return;
					case PasswordErrorCodes.TooManyAttempts:
						formInstance.setFieldValue("code", "");
						setCodeSent(false);
						setExpiresAt(null);
						setResendAt(null);
						setFormError(res.message ?? t("errors.tooManyAttempts"));
						return;
					case PasswordErrorCodes.PasswordAlreadySet:
					case PasswordErrorCodes.PasswordNotSet:
						await resyncFlow();
						return;
					case PasswordErrorCodes.NoEmail:
						setStatus((prev) => (prev ? { ...prev, email: null } : prev));
						return;
					default:
						setFormError(res.message ?? t("errors.generic"));
						return;
				}
			}

			const email = res?.email;
			setStatus((prev) =>
				prev
					? { ...prev, hasPassword: true, email: email ?? prev.email }
					: prev,
			);
			clearFields();
			setCodeSent(false);
			setExpiresAt(null);
			setResendAt(null);
			setIsDone(true);
		} catch {
			setFormError(t("errors.generic"));
		} finally {
			setIsSubmitting(false);
		}
	}

	return {
		formInstance,
		status,
		isLoadingStatus,
		statusFailed,
		reload,
		isUnavailable: !!status && !status.hasPassword && !status.email,
		isDone,

		codeSent,
		secondsUntilExpiry,
		secondsUntilResend,
		isSendingCode,
		handleSendCode,

		currentPassword,
		setCurrentPassword,
		code,
		setCode,
		newPassword,
		setNewPassword,
		confirmPassword,
		setConfirmPassword,

		errors,
		formError,
		isSubmitting,
		handleSubmit,
	};
}
