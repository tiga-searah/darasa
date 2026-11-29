import {
	index,
	layout,
	type RouteConfig,
	route,
} from "@react-router/dev/routes";

export default [
	layout("routes/app-layout.tsx", [
		index("routes/home.tsx"),
		route("explore", "routes/explore.tsx"),
		route("hidden-gem", "routes/hidden-gem.tsx"),
		route("contribute", "routes/contribute.tsx"),
		route("contribute/add-place", "routes/contribute-add-place.tsx"),
		route("contribute/write-review", "routes/contribute-write-review.tsx"),
		route("contribute/update-info", "routes/contribute-update-info.tsx"),
		route("bookmarks", "routes/bookmarks.tsx"),
		route("more", "routes/more.tsx"),
		route("places/:slug", "routes/place-detail.tsx"),
		route("claim", "routes/claim.tsx"),
		route("owner", "routes/owner.tsx"),
		route("admin", "routes/admin.tsx"),
		route("admin/places/:slug/edit", "routes/admin-edit-place.tsx"),
		route("admin/users", "routes/admin-users.tsx"),
		route("admin/users/:userId", "routes/admin-user-detail.tsx"),
		route("settings", "routes/settings.tsx"),
	]),
	layout("routes/auth-layout.tsx", [
		route("login", "routes/login.tsx"),
		route("register", "routes/register.tsx"),
	]),
	route("resolve-maps-link", "routes/resolve-maps-link.ts"),
] satisfies RouteConfig;
