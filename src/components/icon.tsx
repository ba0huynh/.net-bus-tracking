import { HomeIcon } from "lucide-react-native";

type Name = "home";
export default function Icon({ name }: { name: Name }) {
	switch (name) {
		case "home":
			return <HomeIcon />;
		default:
			return null;
	}
}
