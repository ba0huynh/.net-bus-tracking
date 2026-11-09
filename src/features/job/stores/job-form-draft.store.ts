import { create } from "zustand";
import type { FormFields } from "@/common/interfaces/Job";
import type { JobFieldType } from "@/common/types/job-field.type";

/**
 * Stands in for the job id while the job is still being written. The form
 * editor is a `[id]` route, so a draft needs *some* id to open under, and this
 * is the value every draft-mode branch keys off.
 */
export const DRAFT_JOB_ID = "new";

/** A worker field named on the create screen; the id is only local. */
export type DraftWorkerField = { id: string; name: string; type?: JobFieldType };

type JobFormDraftStore = {
	/** Carries `DRAFT_JOB_ID` as `jobId` until the real job exists. */
	fields: FormFields[];
	/** The employer's own worker columns, created with the job. */
	workerFields: DraftWorkerField[];
	setFields: (fields: FormFields[]) => void;
	setWorkerFields: (workerFields: DraftWorkerField[]) => void;
	clear: () => void;
};

/**
 * The application form and worker fields drafted alongside a job that has not
 * been created yet.
 *
 * They cannot be saved when they are written — there is no job to attach them
 * to — so they wait here and are sent the moment the job comes back with an id.
 * Left behind, they would attach themselves to whatever job was created next,
 * so leaving the create screen clears them.
 */
export const useJobFormDraftStore = create<JobFormDraftStore>((set) => ({
	fields: [],
	workerFields: [],
	setFields: (fields) => set({ fields }),
	setWorkerFields: (workerFields) => set({ workerFields }),
	clear: () => set({ fields: [], workerFields: [] }),
}));

export default useJobFormDraftStore;
