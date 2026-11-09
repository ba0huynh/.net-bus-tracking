import { create } from "zustand";
import type { FormFields } from "@/common/interfaces/Job";
import type { PickedFile } from "@/components/field-upload-input";

/**
 * The bridge between the job detail screen and the application form page.
 *
 * The apply flow does not move to the form page with the UI: it depends on the
 * detail screen's own state — the shift being applied for, ID consent, how a
 * refusal is handled, the confirm dialogs that follow — and that screen stays
 * mounted underneath while the form is pushed on top. So the detail hook stays
 * the owner, and mirrors what the form needs here on every render, handlers
 * included, so the page never holds a stale copy.
 */
type ApplicationFormState = {
	jobId?: string;
	jobTitle?: string | null;
	fields: FormFields[];
	values: Record<string, string>;
	files: Record<string, PickedFile[]>;
	errors: Record<string, string>;
	isSubmitting: boolean;
	onFieldChange: (fieldId: string, value: string) => void;
	onFieldFilesChange: (fieldId: string, files: PickedFile[]) => void;
	onSubmit: () => void;
	/** Abandons the form; the detail hook clears it, which closes the page. */
	onClose: () => void;
	/**
	 * Whether the page is on screen. The detail screen reads this to know if a
	 * form that just emptied still has a page to pop — the user may already have
	 * swiped it away, and popping again would leave the job screen as well.
	 */
	isPageMounted: boolean;
};

const noop = () => {};

export const useApplicationFormStore = create<ApplicationFormState>(() => ({
	fields: [],
	values: {},
	files: {},
	errors: {},
	isSubmitting: false,
	onFieldChange: noop,
	onFieldFilesChange: noop,
	onSubmit: noop,
	onClose: noop,
	isPageMounted: false,
}));
