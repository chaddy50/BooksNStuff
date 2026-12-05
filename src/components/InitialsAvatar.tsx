interface InitialsAvatarProps {
	name: string;
	size?: "default" | "sm";
}

const SIZE_CLASS_NAMES: Record<"default" | "sm", string> = {
	default: "size-14 text-lg",
	sm: "size-7 text-xs",
};

export function InitialsAvatar({
	name,
	size = "default",
}: InitialsAvatarProps) {
	return (
		<div
			aria-hidden="true"
			className={`flex shrink-0 items-center justify-center rounded-full bg-primary font-semibold text-primary-foreground ${SIZE_CLASS_NAMES[size]}`}
		>
			{getInitials(name)}
		</div>
	);
}

function getInitials(name: string): string {
	const segments = name.split(/\s+/).filter((segment) => segment.length > 0);

	if (segments.length === 0) {
		return "";
	}

	if (segments.length === 1) {
		return segments[0].slice(0, 2).toUpperCase();
	}

	const first = segments[0];
	const last = segments[segments.length - 1];
	return `${first[0]}${last[0]}`.toUpperCase();
}
