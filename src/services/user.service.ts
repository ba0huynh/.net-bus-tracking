import * as z from "zod";
import env from "@/../env";
import { User } from "@/common/schemas/user.schema";
import { syncRelationship } from "@/features/profile/relationship.sync";
import api from "@/utils/api";

export default class UserService {
	public static async search({ query }: { query: string }) {
		return z.array(User).parse(
			await api.fetchJson(`${env.API_URL}/users/search?query=${query}`, {
				method: "GET",
			}),
		);
	}
	public static async handleRelationship({
		token,
		userId,
		isMuted,
		isFollowing,
		isBlocked,
	}: {
		token: string;
		userId: string;
		isMuted?: boolean;
		isBlocked?: boolean;
		isFollowing?: boolean;
	}) {
		await api.fetch(`${env.API_URL}/users/${userId}/relationship`, {
			method: "PUT",
			body: { isMuted, isBlocked, isFollowing },
			token,
		});
		syncRelationship(userId, { isMuted, isBlocked, isFollowing });
	}
}
