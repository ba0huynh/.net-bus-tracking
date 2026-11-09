import type React from "react";
import {
	createContext,
	type ReactNode,
	useContext,
	useEffect,
	useEffectEvent,
	useRef,
	useState,
} from "react";
import env from "@/../env";
import { useAuth } from "../auth/hooks/auth.context";
import SocketManager from "./socket.maneger";
import type {
	SocketActions,
	SocketCallback,
	SocketEvents,
} from "./socket.type";

interface NativeSocketWrapper {
	emit: (action: SocketActions, payload?: Record<string, any>) => void;
	on: (event: SocketEvents | string, callback: SocketCallback) => void;
	off: (event: SocketEvents | string, callback: SocketCallback) => void;
}

interface KeyboardContextInterface {
	socket: NativeSocketWrapper;
	isConnected: boolean;
}

const KeyboardContext = createContext<KeyboardContextInterface | undefined>(
	undefined,
);

export const useSocket = (): KeyboardContextInterface => {
	const context = useContext(KeyboardContext);
	if (!context) {
		return {
			socket: {
				emit: () => console.warn("[SOCKET] Offline fallback emit dropped."),
				on: () => {},
				off: () => {},
			},
			isConnected: false,
		};
	}
	return context;
};

interface KeyboardContextProps {
	children: ReactNode;
}

let activeGlobalWs: WebSocket | null = null;

if (__DEV__ && (module as any).hot) {
	(module as any).hot.dispose(() => {
		if (activeGlobalWs) {
			try {
				activeGlobalWs.onopen = null;
				activeGlobalWs.onmessage = null;
				activeGlobalWs.onerror = null;
				activeGlobalWs.onclose = null;
				activeGlobalWs.close();
			} catch {}
			activeGlobalWs = null;
		}
	});
}

export const SocketProvider: React.FC<KeyboardContextProps> = ({
	children,
}) => {
	const [isConnected, setIsConnected] = useState(false);
	const [ws, setWs] = useState<null | WebSocket>(null);
	const wsRef = useRef<WebSocket | null>(null);
	const explicitlyDisconnectedRef = useRef(false);

	const reconnectTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(
		null,
	);
	const reconnectAttemptsRef = useRef(0);

	const {
		state: { auth },
		signOut,
	} = useAuth();

	// Keep a mutable mirror of the auth state that stays updated on every render

	const managerRef = useRef<SocketManager>(
		new SocketManager(
			() => {
				if (!auth) {
					throw new Error(
						"[SOCKET MANAGER] Auth requested while session offline.",
					);
				}
				return auth;
			},
			() => {
				if (!wsRef.current) {
					throw new Error(
						"[SOCKET MANAGER] Write request attempted while pipeline offline.",
					);
				}
				return wsRef.current;
			},
		),
	);

	const sessionToken = auth?.session.token;
	const handleSignout = useEffectEvent(signOut);
	const handleDisconnect = useEffectEvent(() => {
		if (wsRef.current) {
			try {
				wsRef.current.onopen = null;
				wsRef.current.onmessage = null;
				wsRef.current.onerror = null;
				wsRef.current.onclose = null;
				wsRef.current.close();
			} catch {}
			wsRef.current = null;
		}
		activeGlobalWs = null;
		setWs(null);
		setIsConnected(false);
	});
	const handleConnect = useEffectEvent(
		(isEffectAlive: boolean, token: string) => {
			const connect = () => {
				if (!isEffectAlive) return;
				explicitlyDisconnectedRef.current = false; // ← reset on each new connect

				// Close any pre-existing socket instance before opening a new one
				if (wsRef.current) {
					try {
						wsRef.current.onopen = null;
						wsRef.current.onmessage = null;
						wsRef.current.onerror = null;
						wsRef.current.onclose = null;
						wsRef.current.close();
					} catch {}
					wsRef.current = null;
				}

				const socket = new WebSocket(`${env.API_URL}/ws?token=${token}`);
				wsRef.current = socket;
				activeGlobalWs = socket;
				setWs(socket);

				socket.onopen = () => {
					if (!isEffectAlive || wsRef.current !== socket) {
						try {
							socket.close();
						} catch {}
						return;
					}
					setIsConnected(true);
					reconnectAttemptsRef.current = 0;
				};

				socket.onmessage = (messageEvent) => {
					if (!isEffectAlive || wsRef.current !== socket) return;
					try {
						const packet = JSON.parse(messageEvent.data);
						const { event, data } = packet;
						managerRef.current?.handleIncomingPacket(event, data);
					} catch {}
				};

				socket.onclose = (closeEvent) => {
					if (wsRef.current === socket) {
						wsRef.current = null;
						activeGlobalWs = null;
						setWs(null);
						setIsConnected(false);
					}

					if (!isEffectAlive || explicitlyDisconnectedRef.current) return;

					if (closeEvent.reason?.includes("Authentication error")) {
						console.error("Socket connection error:", closeEvent.reason);
						handleSignout();
						return;
					}

					const maxReconnectTimeout = 5000;
					const retryDelay = Math.min(
						1000 * 1.5 ** reconnectAttemptsRef.current,
						maxReconnectTimeout,
					);
					reconnectAttemptsRef.current++;
					reconnectTimeoutRef.current = setTimeout(connect, retryDelay);
				};

				socket.onerror = () => {
					console.log(
						"Socket connection error: Underlying network error flagged.",
					);
				};
			};

			connect();
		},
	);
	useEffect(() => {
		if (!sessionToken) return;

		let isEffectAlive = true;
		handleConnect(isEffectAlive, sessionToken);

		return () => {
			isEffectAlive = false;
			explicitlyDisconnectedRef.current = true; // ← set BEFORE close()

			if (reconnectTimeoutRef.current) {
				clearTimeout(reconnectTimeoutRef.current);
				reconnectTimeoutRef.current = null;
			}
			handleDisconnect();
		};
	}, [sessionToken]);
	const socketEmitterAPI: NativeSocketWrapper = {
		emit: (action, payload = {}) => {
			const active = wsRef.current;
			if (active && active.readyState === WebSocket.OPEN) {
				active.send(JSON.stringify({ action, ...payload }));
			} else {
				console.warn(
					`[NATIVE SOCKET] Dropped action "${action}". Connection unavailable.`,
				);
			}
		},
		on: (event, callback) => managerRef.current?.addListener(event, callback),
		off: (event, callback) =>
			managerRef.current?.removeListener(event, callback),
	};

	return (
		<KeyboardContext.Provider value={{ socket: socketEmitterAPI, isConnected }}>
			{children}
		</KeyboardContext.Provider>
	);
};
