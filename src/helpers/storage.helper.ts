import AsyncStorage from "@react-native-async-storage/async-storage";

async function get(key: string) {
	return await AsyncStorage.getItem(key);
}

async function set(key: string, value: any) {
	await AsyncStorage.setItem(
		key,
		typeof value === "string" ? value : JSON.stringify(value),
	);
}
async function remove(key: string) {
	await AsyncStorage.removeItem(key);
}
async function getParse(key: string) {
	const value = await get(key);
	return value ? JSON.parse(value) : value;
}

const storageHelper = {
	set,
	remove,
	getParse,
	get,
} as const;

export default storageHelper;
