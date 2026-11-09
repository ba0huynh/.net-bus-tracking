import { useQueryClient } from "@tanstack/react-query";
import { router } from "expo-router";
import { useEffect } from "react";
import { qk } from "@/api/query-keys";
import { Loading } from "@/components/query-state";

/**
 * Where the backend sends the browser after Google sign-in. The session
 * cookie is set by then: read the user again and go home.
 */
export default function AuthCallback() {
	const queryClient = useQueryClient();
	useEffect(() => {
		void queryClient.invalidateQueries({ queryKey: qk.me }).finally(() => {
			router.replace("/");
		});
	}, [queryClient]);
	return <Loading />;
}
