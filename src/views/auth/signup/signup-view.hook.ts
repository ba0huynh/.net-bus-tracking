import { router } from "expo-router";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useForm, useSelector } from "@tanstack/react-form";
import Regex from "@/constants/regex";
import AuthApi from "@/features/auth/api/auth.api";
import { AuthErrorCodes } from "@/features/auth/api/auth.api.type";
import { useTheme } from "@/hooks/contexts/theme.context";

type SignupModalKind = "error" | null;
type SignupErrors = {
	name: string;
	email: string;
	password: string;
	confirmPassword: string;
};

export default function useSignupForm() {
	const { t } = useTranslation();
	const { colors } = useTheme();
	const [showEmailVerification, setShowEmailVerification] = useState("");
	const [modalKind, setModalKind] = useState<SignupModalKind>(null);
	const [alertMessage, setAlertMessage] = useState("");
	const [passwordStrength, setPasswordStrength] = useState(0);

	const showAlert = (message: string) => {
		setAlertMessage(message);
		setModalKind("error");
	};

	const formInstance = useForm({
		defaultValues: {
			name: "",
			email: "",
			password: "",
			confirmPassword: "",
		},
		onSubmit: async ({ value }) => {
			const { name, email, password, confirmPassword } = value;
			if (!name || !email || !password || !confirmPassword) {
				showAlert(t("screens.signup.fillAllFields"));
				return;
			}
			if (!Regex.isEmail(email)) {
				showAlert(t("screens.signup.invalidEmail"));
				return;
			}
			if (password !== confirmPassword) {
				showAlert(t("screens.signup.passwordsNotMatch"));
				return;
			}
			if (password.length < 8) {
				showAlert(t("screens.signup.passwordMinLength"));
				return;
			}

			const res = await AuthApi.signUp(value);
			if (res.error === AuthErrorCodes.AccountExists) {
				// They already have this account, so sign-in is the way forward —
				// with the email carried across rather than retyped.
				showAlert(res.message ?? t("screens.signup.accountExists"));
				router.replace({ pathname: "/signin", params: { email: value.email } });
				return;
			}
			if (res.error) {
				// Any other code, known or new: the server's message is already in the
				// user's language, so it beats a local guess at what went wrong.
				showAlert(res.message ?? t("screens.signup.invalidCredentials"));
				return;
			}
			setShowEmailVerification(value.email);
		},
	});

	const formValues = useSelector(formInstance.store, (s) => s.values);
	const isSubmitting = useSelector(formInstance.store, (s) => s.isSubmitting);

	const handleChange = (
		name: "name" | "email" | "password" | "confirmPassword",
		value: string,
	) => {
		formInstance.setFieldValue(name, value);
		if (name === "password") {
			checkPasswordStrength(value);
		}
	};

	const checkPasswordStrength = (pwd: string) => {
		let strength = 0;
		if (pwd.length >= 8) strength++;
		if (/[A-Z]/.test(pwd)) strength++;
		if (/[a-z]/.test(pwd)) strength++;
		if (/[0-9]/.test(pwd)) strength++;
		if (/[^A-Za-z0-9]/.test(pwd)) strength++;
		setPasswordStrength(strength);
	};

	const getStrengthColor = () => {
		if (passwordStrength <= 2) return colors.danger;
		if (passwordStrength === 3) return "#f59e0b"; // Warning/Amber
		if (passwordStrength === 4) return colors.primary;
		return colors.success;
	};

	function handleVerifyEmailAction() {
		setShowEmailVerification("");
	}

	const errors: SignupErrors = {
		name: "",
		email: "",
		password: "",
		confirmPassword: "",
	};

	return {
		formInstance,
		form: formValues,
		handleChange,
		handleSubmit: formInstance.handleSubmit,
		errors,
		isSubmiting: isSubmitting,
		getStrengthColor,
		checkPasswordStrength,
		passwordStrength,
		setModalKind,
		showEmailVerification,
		modalKind,
		handleVerifyEmailAction,
		alertMessage,
	};
}
