// Web stand-in for react-native-agora — voice calls are native-only.
// Only what chat-call-view.hook.ts uses. Every engine call is a no-op, so the
// call screen renders but never connects on web.

export const ChannelProfileType = { ChannelProfileCommunication: 0 };
export const ClientRoleType = { ClientRoleBroadcaster: 1 };

export function createAgoraRtcEngine() {
  const noop = () => 0;
  return {
    initialize: noop,
    enableAudio: noop,
    joinChannel: noop,
    leaveChannel: noop,
    registerEventHandler: noop,
    unregisterEventHandler: noop,
    setEnableSpeakerphone: noop,
    release: noop,
  };
}
