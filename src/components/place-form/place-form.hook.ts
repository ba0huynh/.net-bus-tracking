import { useMemo, useState } from "react";
import { useForm, useSelector } from "@tanstack/react-form";
import { useAuth } from "@/features/auth/hooks/auth.context";
import PlaceApi from "@/features/place/api/place.api";
import useTranslate from "@/hooks/translate.hook";
import type {
	PlaceForm,
	PlaceFormErrors,
	PlaceFormProps,
} from "./place-form.type";

export default function usePlaceForm({
	initialValue: init,
	onSubmitted,
}: PlaceFormProps) {
	const { token, showAuthModal } = useAuth();
	const { t } = useTranslate("comp:placeForm.");
	const isEdit = !!init?.id;

	const defaultValues: PlaceForm = useMemo(
		() => ({
			id: init?.id,
			name: init?.name ?? "",
			address: init?.address ?? "",
			location: init?.location,
		}),
		[
			init?.id,
			init?.name,
			init?.address,
			init?.location?.latitude,
			init?.location?.longitude,
		],
	);

	const [errors, setErrors] = useState<PlaceFormErrors>({});

	const formInstance = useForm({
		defaultValues,
		onSubmit: async ({ value }) => {
			if (!token) {
				showAuthModal();
				return;
			}
			const address = value.address?.trim();
			const location = value.location;
			const newErrors: PlaceFormErrors = {};
			let isValid = true;
			if (!address) {
				newErrors.address = t("error.address");
				isValid = false;
			}
			if (!location) {
				newErrors.location = t("error.location");
				isValid = false;
			}
			setErrors(newErrors);
			if (!isValid || !location || !address) {
				return;
			}

			const payload: Parameters<typeof PlaceApi.upsert>[0] = {
				token,
				address,
				location,
				name: value.name?.trim() || null,
				...(value.id ? { id: value.id } : {}),
			};

			const place = await PlaceApi.upsert(payload);
			onSubmitted(place);
			formInstance.reset(value);
		},
	});

	const formValues = useSelector(formInstance.store, (s) => s.values);
	const isSubmitting = useSelector(formInstance.store, (s) => s.isSubmitting);
	const isDirty = useSelector(formInstance.store, (s) => s.isDirty);

	function handleChange<K extends keyof PlaceForm>(key: K, value: PlaceForm[K]) {
		(formInstance.setFieldValue as any)(key, value);
		if (errors[key as keyof PlaceFormErrors]) {
			setErrors((prev) => ({ ...prev, [key]: undefined }));
		}
	}

	function clearError(key: keyof PlaceFormErrors) {
		if (errors[key]) {
			setErrors((prev) => ({ ...prev, [key]: undefined }));
		}
	}

	function reset() {
		formInstance.reset();
		setErrors({});
	}

	const canReset = isEdit && isDirty;

	return {
		formInstance,
		handleSubmit: formInstance.handleSubmit,
		handleChange,
		clearError,
		formValues,
		form: formValues,
		t,
		isSubmiting: isSubmitting,
		isSubmitting,
		errors,
		reset,
		isEdit,
		canReset,
		// A new place has nothing to compare against, so its footer is always offered.
		isDirty: isDirty || !isEdit,
	};
}
