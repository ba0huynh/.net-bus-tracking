import type { RecurrenceAction } from "@/common/types/action.type";

type DeleteSlotPayload = {
	type?: RecurrenceAction;
	slotIds: string[];
	token: string;
};

type PostSlotPayload = {
	shiftId: string;
	type?: RecurrenceAction;
	data: {
		title: string;
		amount: number | null;
	}[];
	token: string;
};

type PatchSlotPayload = {
	type?: RecurrenceAction;
	token: string;
	data: {
		title: string;
		amount: number | null;
		id: string;
	}[];
};

type SlotApiTypes = {
	patch: {
		payload: PatchSlotPayload;
	};
	post: {
		payload: PostSlotPayload;
	};
	delete: {
		payload: DeleteSlotPayload;
	};
};
export default SlotApiTypes;
