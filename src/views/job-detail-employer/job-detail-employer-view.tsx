import { router, useLocalSearchParams } from "expo-router";
import { ListChecks, Settings2, Tags, UsersRound } from "lucide-react-native";
import ManageLink from "@/components/employer/manage-link";
import ErrorPromptScreen from "@/components/screens/ErrorPrompt";
import LoadingScreen from "@/components/screens/Loading";
import Section from "@/components/section";
import AdBanner from "@/features/ads/components/ad-banner";
import { useAuth } from "@/features/auth/hooks/auth.context";
import JobApi from "@/features/job/api/job.api";
import JobForm from "@/features/job/components/job-form/job-form";
import ModerationBanner from "@/features/job/components/moderation-banner";
import type { JobForm as JobFormType } from "@/features/job/components/job-form/job-form.type";
import { refreshEmployerJobs } from "@/features/job/employer-jobs.keys";
import { updateEmployerJobDetail } from "@/features/job/job-detail-employer.keys";
import { useEmployerJobDetail } from "@/features/job/job-detail-employer.query";
import { notifyIfFlagged } from "@/features/job/job-moderation";
import { getPlaces } from "@/features/place/place.keys";
import type { PlaceItemType } from "@/features/place/place.type";
import useTranslate from "@/hooks/translate.hook";

export default function JobDetailEmployerView() {
	const { id: jobId } = useLocalSearchParams<{ id: string }>();
	const {
		state: { auth, isLoading: isLoadingAuth },
		showAuthModal,
	} = useAuth();
	const { t } = useTranslate("view:jobDetailEmployer.");
	const { data: job, isError, refetch } = useEmployerJobDetail(jobId);
	const isLoading = isLoadingAuth || (job === undefined && !isError && auth);

	async function handleSubmit(form: JobFormType) {
		if (!auth) {
			showAuthModal();
			return;
		}
		const jobUpsertPromise = JobApi.upsert({ placeId: form.placeId, ...form });
		// One after another, in the order shown: each new picture is stored when it
		// is posted, and the pictures show in that order. Then the saved order is
		// written, since a picture may only have been moved.
		const imagesPromise = (async () => {
			const saved: { id: string; url: string }[] = [];
			for (const image of form.images) {
				saved.push(
					"url" in image
						? image
						: await JobApi.postImage({
								token: auth.session.token,
								id: jobId,
								image,
							}),
				);
			}
			if (saved.length > 1)
				await JobApi.reorderImages({
					token: auth.session.token,
					id: jobId,
					ids: saved.map((image) => image.id),
				});
			return saved;
		})();
		const categoriesUpsertPromise = JobApi.upsertCategories({
			token: auth.session.token,
			id: jobId,
			categories: form.categories.map((c) => c.id),
		});
		// Any of these being refused throws, and nothing below runs: the screen
		// only shows what the server actually saved.
		const [jobRes, categoriesRes, imagesRes] = await Promise.all([
			jobUpsertPromise,
			categoriesUpsertPromise,
			imagesPromise,
		]);
		const allKnownPlaces = getPlaces();
		const nextPlaceIds = form.placeIds ?? (form.placeId ? [form.placeId] : []);
		const newPlaces = nextPlaceIds
			.map((id) => allKnownPlaces.find((p) => p.id === id))
			.filter(Boolean) as PlaceItemType[];
		const primaryPlace = newPlaces[0] ?? null;

		updateEmployerJobDetail(jobId, (j) => ({
			...j,
			...jobRes,
			placeId: nextPlaceIds[0] ?? null,
			place: primaryPlace,
			placeIds: nextPlaceIds,
			places: newPlaces,
			images: imagesRes,
			categories: categoriesRes,
		}));
		// Saved, but held back from search until reviewed: say so.
		notifyIfFlagged(jobRes.moderationStatus);
		// The home screen's card for this job shows its title too.
		refreshEmployerJobs();
		refetch();
	}
	if (isLoading) return <LoadingScreen />;
	// A read that failed, or a job that is not this account's: say so, with a
	// way to try again, rather than a blank screen.
	if (!job)
		return auth ? <ErrorPromptScreen onRetry={() => refetch()} /> : null;

	const initialPlaceId =
		job.placeId !== undefined
			? job.placeId
			: ((Array.isArray(job.place) ? job.place[0]?.id : job.place?.id) ?? null);
	const initialPlaceIds =
		job.placeIds !== undefined
			? job.placeIds
			: Array.isArray(job.places)
				? job.places.map((p) => (p as any).placeId ?? p.id)
				: Array.isArray(job.place) && job.place.length > 0
					? job.place.map((p) => p.id)
					: initialPlaceId
						? [initialPlaceId]
						: [];

	return (
		<JobForm
			onSubmit={handleSubmit}
			initialValues={{
				...job,
				placeId: initialPlaceId,
				placeIds: initialPlaceIds,
			}}
			// Last in the form, below every field. The margin keeps it off the
			// save bar that slides up once something is edited.
			footer={<AdBanner style={{ marginHorizontal: -16, marginBottom: 16 }} />}
		>
			{/* Held for review, or hidden by an admin — with the admin's note. */}
			<ModerationBanner
				status={job.moderationStatus}
				note={job.moderationNote}
			/>
			{/* Edit-only tools: these need a saved job to point at */}
			<Section title={t("manage")} Icon={Settings2}>
				<ManageLink
					Icon={ListChecks}
					label={t("applicationForm")}
					description={t("applicationFormDescription")}
					onPress={() => router.push(`/employer/jobs/${jobId}/form`)}
				/>
				<ManageLink
					Icon={UsersRound}
					label={t("workers")}
					description={t("workersDescription")}
					onPress={() =>
						router.push(`/employer/jobs/${jobId}/workers?from=job_detail`)
					}
				/>
				<ManageLink
					Icon={Tags}
					label={t("workerFields")}
					description={t("workerFieldsDescription")}
					onPress={() => router.push(`/employer/jobs/${jobId}/worker-fields`)}
				/>
			</Section>
		</JobForm>
	);
}
