export interface ShiftTime {
	id: string;
	day: Date;
	shifts: { in: Date; out: Date; id: string }[];
}
