import { router } from "expo-router";
import { ListChecks, Settings2, Tags } from "lucide-react-native";
import { useEffect } from "react";
import AiJobBanner from "@/components/employer/ai-job-banner";
import ManageLink from "@/components/employer/manage-link";
import Section from "@/components/section";
import { useAuth } from "@/features/auth/hooks/auth.context";
import JobApi from "@/features/job/api/job.api";
import JobForm from "@/features/job/components/job-form/job-form";
import type { JobForm as JobFormType } from "@/features/job/components/job-form/job-form.type";
import { refreshEmployerJobs } from "@/features/job/employer-jobs.keys";
import { notifyIfFlagged } from "@/features/job/job-moderation";
import { saveJobFormFields } from "@/features/job/job-form-fields.keys";
import {
	DRAFT_JOB_ID,
	useJobFormDraftStore,
} from "@/features/job/stores/job-form-draft.store";
import { saveJobWorkerFields } from "@/features/job-worker-field/job-worker-field.keys";
import {
	ensureSellerTerms,
	SellerTermsDeclinedError,
} from "@/features/seller-terms/seller-terms.store";
import useTranslate from "@/hooks/translate.hook";

export default function JobCreateView() {
	const { t } = useTranslate("view:jobDetailEmployer.");
	const { token } = useAuth();
	const draftFields = useJobFormDraftStore((state) => state.fields);
	const draftWorkerFields = useJobFormDraftStore((state) => state.workerFields);

	// Leaving the create screen abandons the job, and the questions written for
	// it go with it — otherwise they would attach themselves to whatever job is
	// created next. Pushing the form editor does not unmount this screen, so
	// this only fires on the way out.
	useEffect(() => () => useJobFormDraftStore.getState().clear(), []);

	async function handleSubmit(form: JobFormType) {
		// The seller commitment comes before the first job. Put off ("Để sau"),
		// nothing is created; thrown so the form keeps its unsaved changes.
		if (!(await ensureSellerTerms())) throw new SellerTermsDeclinedError();
		const job = await JobApi.upsert(form);
		// The form could not be saved while it was written — there was no job to
		// attach it to — so it is sent here, with the id the job just came back
		// with. Awaited: the next screen is one back-swipe from the job, and a
		// form still in flight would be missing from it.
		// Worker fields first: a question linked to one carries its local id,
		// which becomes the server's id here.
		const workerFields = useJobFormDraftStore.getState().workerFields;
		const workerFieldIds = new Map<string, string>();
		if (workerFields.length > 0 && token) {
			const saved = await saveJobWorkerFields({
				jobId: job.id,
				token,
				fields: workerFields.map((f) => ({ name: f.name, type: f.type })),
			}).catch(() => []);
			// The answer comes back in the order sent.
			if (saved.length === workerFields.length)
				workerFields.forEach((f, i) => {
					workerFieldIds.set(f.id, saved[i].id);
				});
		}
		const fields = useJobFormDraftStore.getState().fields;
		if (fields.length > 0 && token)
			await saveJobFormFields(
				token,
				fields.map((field) => ({
					...field,
					jobId: job.id,
					workerFieldId: field.workerFieldId
						? (workerFieldIds.get(field.workerFieldId) ?? null)
						: null,
				})),
			).catch(() => {
				// The job itself exists by now. Failing the whole submit here would
				// leave the form open, and a second tap would create the job twice —
				// the questions can be added from the job's own page instead.
			});
		useJobFormDraftStore.getState().clear();
		// Created, but held back from search until reviewed: say so.
		notifyIfFlagged(job.moderationStatus);
		// The new job belongs on the home screen's list.
		refreshEmployerJobs();
		router.replace(`/employer/jobs/${job.id}/add-shifts`);
	}

	return (
		<JobForm onSubmit={handleSubmit}>
			<AiJobBanner />
			{/* The one manage tool that does not need a saved job: the questions are
          held on the device and sent with it. */}
			<Section title={t("manage")} Icon={Settings2}>
				<ManageLink
					Icon={ListChecks}
					label={t("applicationForm")}
					description={
						draftFields.length > 0
							? t("applicationFormDraftCount", { count: draftFields.length })
							: t("applicationFormDescription")
					}
					onPress={() => router.push(`/employer/jobs/${DRAFT_JOB_ID}/form`)}
				/>
				<ManageLink
					Icon={Tags}
					label={t("workerFields")}
					description={
						draftWorkerFields.length > 0
							? t("workerFieldsDraftCount", { count: draftWorkerFields.length })
							: t("workerFieldsDescription")
					}
					onPress={() =>
						router.push(`/employer/jobs/${DRAFT_JOB_ID}/worker-fields`)
					}
				/>
			</Section>
		</JobForm>
	);
}
