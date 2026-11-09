import { api } from "../client";
import type {
	CreateDriverRequest,
	CreateVehicleRequest,
	Driver,
	Paged,
	SearchParams,
	UpdateDriverRequest,
	UpdateVehicleRequest,
	Uuid,
	Vehicle,
} from "../types";

/** FleetWorkforce — vehicles and drivers. Reads need operations.read.all. */
export const fleetApi = {
	listVehicles: (params: SearchParams) =>
		api.get<Paged<Vehicle>>("/api/v1/admin/vehicles", params),
	getVehicle: (id: number) => api.get<Vehicle>(`/api/v1/admin/vehicles/${id}`),
	createVehicle: (body: CreateVehicleRequest) =>
		api.post<Vehicle>("/api/v1/admin/vehicles", body),
	updateVehicle: (id: number, body: UpdateVehicleRequest) =>
		api.patch<Vehicle>(`/api/v1/admin/vehicles/${id}`, body),

	listDrivers: (params: SearchParams) =>
		api.get<Paged<Driver>>("/api/v1/admin/drivers", params),
	getDriver: (userId: Uuid) =>
		api.get<Driver>(`/api/v1/admin/drivers/${userId}`),
	createDriver: (body: CreateDriverRequest) =>
		api.post<Driver>("/api/v1/admin/drivers", body),
	updateDriver: (userId: Uuid, body: UpdateDriverRequest) =>
		api.patch<Driver>(`/api/v1/admin/drivers/${userId}`, body),
};
