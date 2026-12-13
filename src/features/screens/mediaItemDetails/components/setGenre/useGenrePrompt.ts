import { useRouter, useRouterState } from "@tanstack/react-router";
import { useState } from "react";

interface UseGenrePromptArgs {
	mediaItemId: number;
	genreId: number | null;
}

export function useGenrePrompt({ mediaItemId, genreId }: UseGenrePromptArgs) {
	const router = useRouter();
	const locationState = useRouterState({
		select: (state) => state.location.state,
	});
	const suggestedGenres = locationState?.genreSuggestions ?? [];

	function computeIsOpen() {
		return locationState?.genreSuggestions !== undefined && genreId === null;
	}

	const [promptedMediaItemId, setPromptedMediaItemId] = useState(mediaItemId);
	const [isOpen, setIsOpen] = useState(computeIsOpen);

	if (mediaItemId !== promptedMediaItemId) {
		setPromptedMediaItemId(mediaItemId);
		setIsOpen(computeIsOpen());
	}

	function close() {
		setIsOpen(false);
		router.invalidate();
	}

	return { isOpen, suggestedGenres, close };
}
