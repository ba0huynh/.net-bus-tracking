import { router } from "expo-router";
import { useEffect, useMemo, useState } from "react";
import Toast from "react-native-toast-message";
import { useForm, useSelector } from "@tanstack/react-form";
import { useAuth } from "@/features/auth/hooks/auth.context";
import { useSchedules } from "@/features/availability/schedule.query";
import useTranslate from "@/hooks/translate.hook";
import JobAlertApi from "@/views/job-alert/api/job-alert.api";
import { seedJobAlert } from "@/views/job-alert/job-alert.keys";
import { useJobAlertBannerStore } from "@/views/job-alert/job-alert-banner.store";
import { useNeedConfigureHintStore } from "@/views/job-alert/need-configure-hint.store";
import type {
	JobAlertError,
	JobAlertForm,
	JobAlertFormProps,
} from "../job-alert.type";

export default function useJobAlertForm({
	initialValues: init,
}: JobAlertFormProps) {
	const {
		state: { auth },
		showAuthModal,
	} = useAuth();
	// Stable across renders: the reset below runs whenever this changes, and a
	// fresh default object each render reset the form in a loop.
	const initialValue = useMemo<JobAlertForm>(
		() =>
			init || {
				radius: 5,
				categories: [],
				alwaysAvailable: true,
			},
		[init],
	);
	const { t } = useTranslate("view:jobAlert.");

	const form = useForm({
		defaultValues: initialValue,
		onSubmit: async ({ value }) => {
			if (!auth) return showAuthModal();
			const { radius } = value;
			const ja = await JobAlertApi.upsert({
				token: auth.session.token,
				...value,
				location: value.location ?? null,
				radius: radius * 1000,
			});
			const [categories, needConfigure] = await Promise.all([
				JobAlertApi.upsertCategory({
					token: auth.session.token,
					ids: value.categories.map((c) => c.id),
				}),
				JobAlertApi.getNeedConfigureCheck({
					token: auth.session.token,
				}),
			]);
			seedJobAlert({ ...ja, categories });
			// They know where alerts live now: the home prompt is retired for good.
			useJobAlertBannerStore.getState().hide(auth.user.id);
			useNeedConfigureHintStore.setState({ needConfigure });
		},
	});

	const formValues = useSelector(form.store, (s) => s.values);
	const isDirty = useSelector(form.store, (s) => s.isDirty);
	const isSubmitting = useSelector(form.store, (s) => s.isSubmitting);

	const handleChange = <K extends keyof JobAlertForm>(
		key: K,
		val: JobAlertForm[K],
	) => {
		(form.setFieldValue as any)(key, val);
	};

	const reset = () => {
		form.reset(initialValue);
	};

	// Only read once the alert leans on them: with "always available" on, the
	// schedules do not matter and whatever is cached is enough.
	const schedules =
		useSchedules({ fetch: !formValues.alwaysAvailable }).data ?? [];
	const availabilityIsConfigured =
		schedules.length > 0 || !!formValues.alwaysAvailable;

	useEffect(() => {
		form.reset(initialValue);
	}, [initialValue]);

	/**
	 * Removes the alert altogether: no more new-job notifications. The server
	 * drops its categories with it.
	 */
	const [isRemoving, setIsRemoving] = useState(false);
	const removeAlert = async () => {
		if (!auth) return;
		setIsRemoving(true);
		try {
			const res = await JobAlertApi.delete({ token: auth.session.token });
			if (!res?.ok) throw new Error("job alert not removed");
			seedJobAlert(null);
			useNeedConfigureHintStore.setState({ needConfigure: true });
			Toast.show({ type: "success", text1: t("remove.done") });
			router.back();
		} catch {
			Toast.show({ type: "error", text1: t("remove.failed") });
		} finally {
			setIsRemoving(false);
		}
	};

	return {
		form: formValues,
		formInstance: form,
		handleSubmit: () => form.handleSubmit(),
		t,
		errors: {} as JobAlertError,
		handleChange,
		availabilityIsConfigured,
		isDirty,
		isSaving: isSubmitting,
		reset,
		/** An alert is saved — there is something to remove. */
		hasAlert: !!init,
		removeAlert,
		isRemoving,
	};
}
