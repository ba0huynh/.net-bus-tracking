const RegexEmail = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
const RegexPassword = /^(?=.*\d)(?=.*[!@#$%^&*])(?=.*[a-z])(?=.*[A-Z]).{8,}$/;
const RegexUsername = /^[a-z0-9_.]{5,15}$/;
const RegexUUID =
	/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const RegexPhoneVN = /^(0[3|5|7|8|9])+([0-9]{8})$/;
class Regex {
	static Email = RegexEmail;
	static Password = RegexPassword;
	static Username = RegexUsername;
	static UUID = RegexUUID;
	static PhoneVN = RegexPhoneVN;
	static isEmail(email: string): boolean {
		return RegexEmail.test(email);
	}
	static isPassword(password: string): boolean {
		return RegexPassword.test(password);
	}
	static isUsername(username: string): boolean {
		return RegexUsername.test(username);
	}
	static isUUID(uuid: string): boolean {
		return RegexUUID.test(uuid);
	}
	static isPhoneVN(phone: string): boolean {
		return RegexPhoneVN.test(phone);
	}
}
export default Regex;
