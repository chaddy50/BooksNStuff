import { InitialsAvatar } from "#/components/InitialsAvatar";

interface CreatorAvatarProps {
	name: string;
	portraitUrl?: string | null;
	size?: "default" | "sm";
}

const PORTRAIT_SIZE_CLASS_NAMES: Record<"default" | "sm", string> = {
	default: "size-14",
	sm: "size-7",
};

export function CreatorAvatar({
	name,
	portraitUrl,
	size = "default",
}: CreatorAvatarProps) {
	if (portraitUrl) {
		return (
			<img
				src={portraitUrl}
				alt={name}
				className={`shrink-0 rounded-full object-cover ${PORTRAIT_SIZE_CLASS_NAMES[size]}`}
			/>
		);
	}

	return <InitialsAvatar name={name} size={size} />;
}
