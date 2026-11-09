import * as Clipboard from "expo-clipboard";
import { createContext, type ReactNode, useContext, useState } from "react";

interface NotificationContextInterface {
	clipboard: string | null;
	handleCopy: (data: string) => Promise<void>;
	reset: () => void;
}
const NotificationContext = createContext<
	NotificationContextInterface | undefined
>(undefined);

export const useClipboard = () => {
	const context = useContext(NotificationContext);
	if (context === undefined) {
		throw new Error("useNotification must be used in a NotificationProvider");
	}
	return context;
};

interface NotificationContextProps {
	children: ReactNode;
}

export const ClipboardProvider: React.FC<NotificationContextProps> = ({
	children,
}) => {
	const [clipboard, setClipboard] = useState<string | null>(null);
	const handleCopy = async (data: string) => {
		await Clipboard.setImageAsync(data);
		setClipboard(data);
	};
	const reset = () => {
		setClipboard(null);
	};
	return (
		<NotificationContext.Provider value={{ handleCopy, clipboard, reset }}>
			{children}
		</NotificationContext.Provider>
	);
};
