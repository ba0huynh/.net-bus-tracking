import type { PlaceType } from "@/entities/place.entity";

type CreatePayload = {
	token: string;
	name?: string | null;
	address: string;
	location: { latitude: number; longitude: number };
};
type GetListPayload = {
	token: string;
};
type GetDetailPayload = {
	id: string;
	token: string;
};
type UpsertPayload = {
	token: string;
} & Pick<PlaceType, "location" | "address"> &
	Partial<Pick<PlaceType, "name" | "id">>;
type DeletePayload = {
	id: string;
	token: string;
};
type PlaceApiTypes = {
	getList: {
		payload: GetListPayload;
	};
	getDetail: {
		payload: GetDetailPayload;
	};
	upsert: {
		payload: UpsertPayload;
	};
	delete: {
		payload: DeletePayload;
	};
};
export default PlaceApiTypes;
