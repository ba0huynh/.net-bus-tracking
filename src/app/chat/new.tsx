import { router, Stack } from "expo-router";
import NewChat from "@/components/screens/NewChat";
import { withRequireAuth } from "@/components/screens/RequireAuth";
import { useAuth } from "@/features/auth/hooks/auth.context";
import { useChatRoomStore } from "@/features/chat/stores/chat-room.store";
import {
	useViewModeStore,
	ViewModes,
} from "@/features/view-mode/view-mode.store";
import useDefaultScreenOptions from "@/hooks/useDefaultScreenOptions";

const Page = () => {
	const token = useAuth().state.auth?.session.token;
	const handleBack = () => {
		if (router.canGoBack()) {
			router.back();
		} else {
			const isEmployer =
				useViewModeStore.getState().mode === ViewModes.Employer;
			router.replace(isEmployer ? "/employer/chat" : "/chat");
		}
	};

	return (
		<>
			{/* Back comes from the stack header (iOS only, per the hook) rather than
					a header rendered inside the screen. */}
			<Stack.Screen options={useDefaultScreenOptions({ onBack: handleBack })} />
			<NewChat
				onBack={handleBack}
				onCreate={async ({ name, image }) => {
					if (!name.trim() || !token) return;
					await useChatRoomStore.getState().post({ name: name, image, token });
					router.back();
				}}
			/>
		</>
	);
};

export default withRequireAuth(Page);
