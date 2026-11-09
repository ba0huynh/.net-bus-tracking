import type { ImagePickerAsset } from "expo-image-picker";
import type { ReactNode } from "react";
import type { CategoryType } from "@/entities/category.entity";
import { Auth } from "@/features/auth/auth.type";
import type JobApiTypes from "@/features/job/api/job.api.type";

export type JobForm = Omit<JobApiTypes["upsert"]["payload"], "token"> & {
	images: (ImagePickerAsset | { id: string; url: string })[];
	categories: CategoryType[];
};
export type JobFormErrors = {
	title?: string;
	description?: string;
	contactNumber?: string;
};
export type JobFormArgs = { placeConfirm?: boolean };

export type JobFormProps = {
	onSubmit: (form: JobForm) => Promise<void>;
	initialValues?: JobForm;
	/** Extra content rendered above the form sections (e.g. edit-only links). */
	children?: ReactNode;
	/** Extra content rendered below the last section (e.g. an ad on the edit screen). */
	footer?: ReactNode;
};
