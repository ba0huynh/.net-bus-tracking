import * as z from "zod";
import { ShiftUserStatusTypes } from "@/common/types/entity.type";

export const ShiftUserSchema = z.object({
	shiftId: z.string(),
	userId: z.string(),
	status: z.enum(ShiftUserStatusTypes),
	slotId: z.string().nullable(),
	/**
	 * The worker dismissed this shift from their own feed. Their business, not
	 * the employer's — unlike the exits below it says nothing about whether they
	 * are still on the shift.
	 */
	hiddenAt: z.string().nullable(),
	/**
	 * When and how the worker came off the shift. All null means they are on it,
	 * and at most one is ever set — the server clears the others when it writes
	 * one, so re-joining wipes the lot. Branch on which one is set, not on the
	 * status: the status is deliberately left behind so it is there to come back
	 * to. See `ShiftUserExitTypes`.
	 */
	leftAt: z.string().nullable(),
	deniedAt: z.string().nullable(),
	kickAt: z.string().nullable(),
});
