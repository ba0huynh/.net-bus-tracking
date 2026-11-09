// Web stand-in for expo-callkit-telecom — CallKit / Telecom are native-only.
// Nothing rings, nothing is reported to a system call UI, no listeners fire.

const subscription = () => ({ remove() {} });

export const addCallEndedListener = subscription;
export const addCallAnsweredListener = subscription;
export const addSetMutedActionListener = subscription;

export const getActiveCallSession = async () => null;
export const registerVoIPPush = () => {};
export const useVoIPPushToken = () => null;

export const reportIncomingCall = async () => null;
export const startOutgoingCall = async () => null;
export const fulfillIncomingCallConnected = async () => {};
export const reportOutgoingCallConnected = async () => {};
export const reportCallEnded = async () => {};
export const endCall = async () => {};
