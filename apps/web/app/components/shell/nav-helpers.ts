export function isNavItemActive(to: string, pathname: string): boolean {
	if (to === "/") return pathname === "/";
	if (to === "/admin") {
		return pathname === "/admin" || pathname.startsWith("/admin/places");
	}
	return pathname === to || pathname.startsWith(`${to}/`);
}
