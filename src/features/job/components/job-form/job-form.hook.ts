import { router } from "expo-router";
import { useEffect, useEffectEvent, useRef, useState } from "react";
import { useForm, useSelector } from "@tanstack/react-form";
import {
	descriptionToPlainText,
	plainTextToDescription,
} from "@/common/functions/job-description";
import {
	type VisibilityType,
	VisibilityTypes,
} from "@/common/types/entity.type";
import Regex from "@/constants/regex";
import { useAuth } from "@/features/auth/hooks/auth.context";
import type { PlaceItemType } from "@/features/place/place.type";
import { onPlaceCreated } from "@/features/place/place-created.events";
import { isUserIdVerified } from "@/features/verification/verification-status";
import useTranslate from "@/hooks/translate.hook";
import type {
	JobForm,
	JobFormArgs,
	JobFormErrors,
	JobFormProps,
} from "./job-form.type";

function buildInitialValue(
	init: JobForm | undefined,
	isVerified: boolean,
): JobForm {
	const defaultVisibility = isVerified
		? init?.visibility || VisibilityTypes.Public
		: VisibilityTypes.Staff;
	const initialPlaceIds =
		init?.placeIds !== undefined
			? init.placeIds
			: init?.placeId
				? [init.placeId]
				: [];

	// The description is edited as plain text and kept as HTML.
	return init
		? {
				...init,
				placeId: initialPlaceIds[0] ?? null,
				placeIds: initialPlaceIds,
				description: descriptionToPlainText(init.description),
				visibility: defaultVisibility,
			}
		: {
				title: "",
				contactNumber: "",
				images: [],
				visibility: defaultVisibility,
				allowApplication: true,
				approvalRequired: true,
				requiresCheckIn: false,
				categories: [],
				placeId: null,
				placeIds: [],
			};
}

export default function useJobForm({
	onSubmit,
	initialValues: init,
}: JobFormProps) {
	const { t } = useTranslate("comp:jobForm.");
	const {
		state: { auth },
		showAuthModal,
	} = useAuth();
	const isEdit = !!init?.id;
	const isVerified = isUserIdVerified(auth?.user);

	const [defaultValues, setDefaultValues] = useState<JobForm>(() =>
		buildInitialValue(init, isVerified),
	);
	const [savedRawDescription, setSavedRawDescription] = useState(
		init?.description,
	);
	const prevJobIdRef = useRef(init?.id);

	const [errors, setErrors] = useState<JobFormErrors>({});
	const [showNoPlaceConfirm, setShowNoPlaceConfirm] = useState(false);
	const [showVerifyNoticeModal, setShowVerifyNoticeModal] = useState(false);

	const form = useForm({
		defaultValues,
		onSubmit: async ({ value }) => {
			const nextPlaceIds =
				value.placeIds ?? (value.placeId ? [value.placeId] : []);
			const nextPlaceId = nextPlaceIds[0] ?? null;
			// Untouched, it goes back exactly as it came: converting it would
			// drop the bold, lists and links of one written in the old
			// rich-text editor just because the title was changed.
			const nextRawDescription =
				value.description === defaultValues.description
					? savedRawDescription
					: plainTextToDescription(value.description);
			const savedValue: JobForm = {
				...value,
				placeId: nextPlaceId,
				placeIds: nextPlaceIds,
			};
			try {
				await onSubmit({
					...savedValue,
					description: nextRawDescription,
				});
			} catch {
				// Not saved — the server's reason is already a toast. The form
				// stays as it is, still marked as having unsaved changes, so
				// the employer can try again.
				return;
			}
			// The caller has persisted these values; update `defaultValues` alongside
			// `form.reset(savedValue)` so TanStack Form's layout-effect `formApi.update`
			// does not see a stale `defaultValues` prop and revert the form back to
			// its pre-save state.
			setSavedRawDescription(nextRawDescription);
			setDefaultValues(savedValue);
			form.reset(savedValue);
		},
	});

	const formValues = useSelector(form.store, (s) => s.values);
	const isSubmitting = useSelector(form.store, (s) => s.isSubmitting);
	const isDirty = useSelector(form.store, (s) => s.isDirty);

	function validate(values: JobForm, args?: JobFormArgs) {
		const { placeConfirm = false } = args || {};
		let isValid = true;
		const newErrors: JobFormErrors = {};
		if (!values.title && !values.description?.trim()) {
			newErrors.title = t("errors.titleOrDescriptionRequired");
			newErrors.description = t("errors.titleOrDescriptionRequired");
			isValid = false;
		}
		if (values.contactNumber && !Regex.isPhoneVN(values.contactNumber)) {
			newErrors.contactNumber = t("errors.contactNumberInvalid");
			isValid = false;
		}
		setErrors(newErrors);
		if (!isValid) return false;

		const hasPlace =
			(values.placeIds && values.placeIds.length > 0) || !!values.placeId;
		if (!hasPlace && !placeConfirm) {
			setShowNoPlaceConfirm(true);
			return false;
		}
		if (!auth) {
			showAuthModal();
			return false;
		}
		return true;
	}

	function handleChange<K extends keyof JobForm>(key: K, value: JobForm[K]) {
		(form.setFieldValue as any)(key, value);
		if (errors[key as keyof JobFormErrors]) {
			setErrors((prev) => ({ ...prev, [key]: undefined }));
		}
	}

	function handleSubmit(args?: JobFormArgs) {
		if (!validate(formValues, args)) return;
		form.handleSubmit();
	}

	function handleVisibilityChange(visibility: VisibilityType) {
		const wasPublic = formValues.visibility === VisibilityTypes.Public;
		handleChange("visibility", visibility);
		// Every time it is switched to public, not just the first: public jobs only
		// reach the search once the identity is verified, and that is easy to
		// forget. Pressing Public while it already is public is not a switch.
		if (
			visibility === VisibilityTypes.Public &&
			!wasPublic &&
			!isUserIdVerified(auth?.user)
		) {
			setShowVerifyNoticeModal(true);
		}
	}

	function handleVerifyConfirm() {
		setShowVerifyNoticeModal(false);
		router.push("/verification");
	}

	function handleVerifyCancel() {
		setShowVerifyNoticeModal(false);
	}

	function handlePlaceConfirm(action: "confirm" | "cancel") {
		if (action === "confirm") {
			handleSubmit({ placeConfirm: true });
		}
		setShowNoPlaceConfirm(false);
	}

	// Key on the edited job's id, not on `defaultValues`: in create mode `init` is
	// undefined so `buildInitialValue` would produce a fresh object literal on every
	// render, which would re-run this effect forever and wipe the form on each keystroke.
	useEffect(() => {
		if (prevJobIdRef.current === init?.id) return;
		prevJobIdRef.current = init?.id;
		const next = buildInitialValue(init, isVerified);
		setSavedRawDescription(init?.description);
		setDefaultValues(next);
		form.reset(next);
	}, [init?.id]);

	// Creating a place happens on another screen; select it as soon as we come back.
	const handlePlaceCreated = useEffectEvent((place: PlaceItemType) => {
		const nextIds = Array.from(new Set([...(formValues.placeIds ?? []), place.id]));
		handleChange("placeIds", nextIds);
		handleChange("placeId", nextIds[0]);
	});
	useEffect(() => onPlaceCreated((place) => handlePlaceCreated(place)), []);

	return {
		form: formValues,
		formInstance: form,
		handleChange,
		handleVisibilityChange,
		isSubmiting: isSubmitting,
		handleSubmit,
		errors,
		showNoPlaceConfirm,
		handlePlaceConfirm,
		isEdit,
		isDirty: isDirty || !isEdit,
		reset: () => form.reset(),
		showVerifyNoticeModal,
		handleVerifyConfirm,
		handleVerifyCancel,
	};
}
