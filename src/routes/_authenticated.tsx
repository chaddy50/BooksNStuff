import { createFileRoute, Outlet, redirect } from "@tanstack/react-router";
import { checkSession } from "#/features/screens/auth/checkSession";
import { SearchAndAddProvider } from "#/features/searchAndAdd/useSearchAndAdd";

export const Route = createFileRoute("/_authenticated")({
	beforeLoad: async () => {
		const user = await checkSession();
		if (!user) {
			throw redirect({ to: "/login" });
		}
	},
	component: AuthenticatedLayout,
});

function AuthenticatedLayout() {
	return (
		<SearchAndAddProvider>
			<Outlet />
		</SearchAndAddProvider>
	);
}
