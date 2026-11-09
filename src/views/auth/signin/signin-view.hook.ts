import { useLocalSearchParams } from "expo-router";
import { useTranslation } from "react-i18next";
import Toast from "react-native-toast-message";
import Regex from "@/constants/regex";
import AuthApi from "@/features/auth/api/auth.api";
import { useAuth } from "@/features/auth/hooks/auth.context";
import useForm from "@/hooks/form.hook";

type Error = {
	email: string;
	password: string;
};

export default function useSigninView() {
	const { handleSigninSuccess } = useAuth();
	// Sign-up hands the address across when the account already exists, so it is
	// not retyped on arrival.
	const { email: prefilledEmail } = useLocalSearchParams<{ email?: string }>();
	const { t } = useTranslation();

	const { handleChange, errors, form, handleSubmit, isSubmiting } = useForm({
		// The inputs are controlled (`value={form.x}`) but the form keeps values in
		// a ref. Without a re-render per keystroke the prop never changes, and
		// TextInput snaps the field back to it — typed text never appeared.
		watchAll: true,
		onSubmit: async (form) => {
			// A network failure or a non-JSON reply throws; without this the tap
			// ends with nothing on screen at all.
			const res = await AuthApi.signIn(form).catch(() => null);
			if (!res) {
				Toast.show({
					type: "error",
					text1: t("screens.signin.somethingWentWrong"),
				});
				return;
			}
			// The toast — success or the reason it failed — is already on screen:
			// utils/api shows the server's `message`. Only the outcome matters here.
			if (res.ok && res.data) handleSigninSuccess(res.data);
		},
		initialValue: { email: prefilledEmail ?? "", password: "" },
		validate: ({ email, password }) => {
			const errors: Error = {
				email: "",
				password: "",
			};
			if (!email || !Regex.isEmail(email)) {
				errors.email = t("screens.signin.invalidEmail");
			}

			if (!password) {
				errors.password = t("screens.signin.passwordEmpty");
			}
			// useForm treats any returned object as "has errors" and stops. Returning
			// the all-empty object on a valid form meant the Sign in button cleared
			// the messages and never called the API.
			if (!errors.email && !errors.password) return;
			return errors;
		},
		errors: {
			email: "",
			password: "",
		},
	});

	return {
		handleChange,
		errors,
		form,
		handleSubmit,
		isSubmiting,
	};
}
