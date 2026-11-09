import AsyncStorage from "@react-native-async-storage/async-storage";
import * as z from "zod";
import { create } from "zustand";
import { OrganizationUserStatusEnum } from "@/constants/DatabaseEnum";

export const OrgSchema = z.array(
	z.object({
		name: z.string(),
		id: z.string(),
		isOwner: z.boolean(),
		status: z.enum(OrganizationUserStatusEnum).nullable(),
	}),
);
type Organization = z.infer<typeof OrgSchema.element>;

/**
 * Which organization the employer is working in — a choice made on this
 * device and kept in storage. The organizations themselves, and their
 * members, are server data and live in the query cache: see
 * `features/organization/organization.query`.
 */
type OrganizationStore = {
	selectedOrganization: Organization | null;
	/**
	 * Invitations waiting on an answer, from employer init — what the badge
	 * shows until the list has been read. See `usePendingInvitationCount`.
	 */
	pendingInvitations: number;
	select: (org: Organization | null) => Promise<void>;
	reset: () => void;
};

export const useOrganizationStore = create<OrganizationStore>((set) => ({
	pendingInvitations: 0,
	selectedOrganization: null,
	select: async (org) => {
		set({ selectedOrganization: org });
		if (org)
			await AsyncStorage.setItem("selectedOrganization", JSON.stringify(org));
		else await AsyncStorage.removeItem("selectedOrganization");
	},
	reset: () => {
		set({ selectedOrganization: null, pendingInvitations: 0 });
		AsyncStorage.removeItem("selectedOrganization");
	},
}));
