import gsap from "gsap";
import { ChevronLeft, ChevronRight, Keyboard } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useLocation } from "react-router";
import { isNavItemActive } from "~/components/shell/nav-helpers";
import { ThemeToggle } from "~/components/shell/theme-toggle";
import { Badge } from "~/components/ui/badge";
import { Button } from "~/components/ui/button";
import { Image } from "~/components/ui/image";
import { Separator } from "~/components/ui/separator";
import {
	Sidebar,
	SidebarContent,
	SidebarFooter,
	SidebarGroup,
	SidebarHeader,
	SidebarMenu,
	SidebarMenuItem,
} from "~/components/ui/sidebar";
import { GITHUB_REPO_URL, type NavItem } from "~/data/nav-config";
import { cn } from "~/lib/utils";
import { GitHubMark } from "./github-mark";

interface DesktopSidebarProps {
	collapsed: boolean;
	onToggleCollapse: () => void;
	onOpenShortcuts: () => void;
	items: NavItem[];
	managementItems: NavItem[];
}

export function DesktopSidebar({
	collapsed,
	onToggleCollapse,
	onOpenShortcuts,
	items,
	managementItems,
}: DesktopSidebarProps) {
	const location = useLocation();
	const sidebarRef = useRef<HTMLElement>(null);
	const navContainerRef = useRef<HTMLElement>(null);
	const activeIndicatorRef = useRef<HTMLSpanElement>(null);
	const hasMountedSidebarRef = useRef(false);
	const hasPositionedPillRef = useRef(false);
	const [pillReady, setPillReady] = useState(false);

	const updateIndicator = useCallback((instant = false) => {
		const reduced = window.matchMedia(
			"(prefers-reduced-motion: reduce)",
		).matches;
		const nav = navContainerRef.current;
		const pill = activeIndicatorRef.current;
		if (!nav || !pill) return;

		const activeLink = nav.querySelector<HTMLElement>('[aria-current="page"]');
		if (!activeLink) {
			gsap.to(pill, { opacity: 0, duration: reduced ? 0 : 0.16 });
			return;
		}

		const navRect = nav.getBoundingClientRect();
		const linkRect = activeLink.getBoundingClientRect();
		if (linkRect.height <= 0) return;
		const topOffset = linkRect.top - navRect.top + nav.scrollTop;

		if (reduced || instant || !hasPositionedPillRef.current) {
			gsap.set(pill, {
				y: topOffset,
				height: linkRect.height,
				opacity: 1,
			});
			if (!hasPositionedPillRef.current) {
				hasPositionedPillRef.current = true;
				setPillReady(true);
			}
		} else {
			gsap.to(pill, {
				y: topOffset,
				height: linkRect.height,
				opacity: 1,
				duration: 0.28,
				ease: "power3.out",
				overwrite: "auto",
			});
		}
	}, []);

	useEffect(() => {
		const _syncKey = `${location.pathname}:${collapsed}:${items.length}:${managementItems.length}`;
		if (!_syncKey) return;
		const frame = window.requestAnimationFrame(() => updateIndicator());
		const settleTimer = window.setTimeout(() => updateIndicator(), 250);
		return () => {
			window.cancelAnimationFrame(frame);
			window.clearTimeout(settleTimer);
		};
	}, [
		updateIndicator,
		location.pathname,
		collapsed,
		items.length,
		managementItems.length,
	]);

	useEffect(() => {
		const handleResize = () => updateIndicator(true);
		window.addEventListener("resize", handleResize);
		return () => window.removeEventListener("resize", handleResize);
	}, [updateIndicator]);

	useEffect(() => {
		const sidebar = sidebarRef.current;
		if (!sidebar) return;
		if (!hasMountedSidebarRef.current) {
			hasMountedSidebarRef.current = true;
			return;
		}

		const reduced = window.matchMedia(
			"(prefers-reduced-motion: reduce)",
		).matches;
		const targetWidth = collapsed ? 80 : 256;

		if (reduced) {
			sidebar.style.width = `${targetWidth}px`;
			updateIndicator(true);
			return;
		}

		const ctx = gsap.context(() => {
			gsap.to(sidebar, {
				width: targetWidth,
				duration: 0.26,
				ease: "power3.out",
				onUpdate: () => updateIndicator(true),
				onComplete: () => updateIndicator(true),
			});
		}, sidebarRef);

		return () => {
			ctx.kill();
		};
	}, [collapsed, updateIndicator]);

	const renderNavItems = (navItems: NavItem[]) => (
		<SidebarMenu>
			{navItems.map((item) => {
				const Icon = item.icon;
				const isActive = isNavItemActive(item.to, location.pathname);
				return (
					<SidebarMenuItem key={item.to}>
						<Link
							to={item.to}
							aria-current={isActive ? "page" : undefined}
							aria-label={collapsed ? item.label : undefined}
							title={collapsed ? item.label : undefined}
							className={cn(
								"group relative z-10 flex min-h-11 items-center gap-3 overflow-hidden rounded-[10px] pl-4.5 pr-3 py-2 text-sm font-semibold transition-[color,transform,background-color] duration-200 active:scale-[0.98]",
								isActive
									? cn(
											"text-primary-foreground",
											!pillReady && "bg-primary shadow-xs",
										)
									: "text-foreground hover:bg-secondary/80 hover:text-secondary-foreground",
							)}
						>
							<span className="relative inline-flex shrink-0 items-center justify-center">
								<Icon
									className={cn(
										"size-5 shrink-0 transition-transform duration-200 group-hover:scale-105",
										isActive
											? "text-primary-foreground"
											: "text-muted-foreground group-hover:text-secondary-foreground",
									)}
									aria-hidden="true"
								/>
								{collapsed && item.badge ? (
									<span
										className={cn(
											"absolute -right-2 -top-1.5 inline-flex min-w-4 items-center justify-center rounded-full px-1 text-[9px] font-bold leading-4 tabular-nums",
											isActive
												? "bg-card text-primary"
												: "bg-primary text-primary-foreground",
										)}
									>
										{item.badge}
									</span>
								) : null}
							</span>
							<span
								aria-hidden={collapsed}
								className={cn(
									"flex min-w-0 flex-1 items-center justify-between gap-2 overflow-hidden whitespace-nowrap transition-[max-width,opacity] duration-200 motion-reduce:transition-none",
									collapsed ? "max-w-0 opacity-0" : "max-w-42.5 opacity-100",
								)}
							>
								<span className="truncate">{item.label}</span>
								{item.badge ? (
									<Badge
										variant={isActive ? "secondary" : "outline"}
										className="shrink-0 tabular-nums"
									>
										{item.badge}
									</Badge>
								) : null}
							</span>
						</Link>
					</SidebarMenuItem>
				);
			})}
		</SidebarMenu>
	);

	return (
		<Sidebar
			ref={sidebarRef}
			aria-label="Navigasi utama Darasa"
			className="hidden lg:flex w-[256px] shrink-0 flex-col justify-between sticky top-0 h-dvh overflow-x-hidden"
		>
			<SidebarHeader
				className={cn(
					"h-16 justify-center border-b border-sidebar-border py-0 transition-[padding] duration-200",
					collapsed ? "px-2" : "px-4",
				)}
			>
				<div
					className={cn(
						"flex items-center",
						collapsed ? "justify-center" : "justify-between gap-2",
					)}
				>
					<Link
						to="/"
						aria-label="Darasa Beranda"
						aria-hidden={collapsed}
						tabIndex={collapsed ? -1 : undefined}
						className={cn(
							"flex min-w-0 items-center gap-2.5 rounded-md p-1 transition-colors hover:bg-background",
							collapsed && "hidden",
						)}
					>
						<Image
							src="/images/darasa.webp"
							alt=""
							width={36}
							height={36}
							priority
							style={{ objectFit: "contain" }}
							className="size-9 shrink-0 object-contain"
						/>
						<span className="overflow-hidden whitespace-nowrap text-base font-bold tracking-tight text-foreground">
							Darasa
						</span>
					</Link>

					<Button
						variant="outline"
						size="icon"
						onClick={onToggleCollapse}
						aria-expanded={!collapsed}
						aria-label={collapsed ? "Perluas sidebar" : "Ciutkan sidebar"}
						title={collapsed ? "Perluas sidebar" : "Ciutkan sidebar"}
						className={cn(
							"shrink-0 transition-[width,height] duration-200",
							collapsed ? "size-8 rounded-[7px]" : "size-9",
						)}
					>
						{collapsed ? (
							<ChevronRight className="size-4" aria-hidden="true" />
						) : (
							<ChevronLeft className="size-5" aria-hidden="true" />
						)}
					</Button>
				</div>
			</SidebarHeader>

			<SidebarContent className="justify-between py-3">
				<nav
					ref={navContainerRef}
					aria-label="Menu utama"
					className="relative flex flex-col gap-2"
				>
					<span
						ref={activeIndicatorRef}
						aria-hidden="true"
						className="pointer-events-none absolute left-0 right-0 top-0 z-0 rounded-[10px] bg-primary opacity-0 shadow-xs"
					/>

					<SidebarGroup>{renderNavItems(items)}</SidebarGroup>

					{managementItems.length > 0 ? (
						<>
							<Separator className="my-1 bg-sidebar-border" />
							<SidebarGroup>{renderNavItems(managementItems)}</SidebarGroup>
						</>
					) : null}
				</nav>

				<SidebarGroup className="mt-auto space-y-1 pt-2">
					<button
						type="button"
						onClick={onOpenShortcuts}
						aria-label="Buka panduan pintasan keyboard (?)"
						title="Pintasan Keyboard (?)"
						className={cn(
							"group flex min-h-11 w-full items-center gap-3 overflow-hidden rounded-[10px] pl-4.5 pr-3 py-2 text-sm font-semibold text-foreground transition-colors hover:bg-secondary/80 hover:text-secondary-foreground",
						)}
					>
						<Keyboard
							className="size-5 shrink-0 text-muted-foreground transition-colors group-hover:text-secondary-foreground"
							aria-hidden="true"
						/>
						<span
							aria-hidden={collapsed}
							className={cn(
								"flex min-w-0 flex-1 items-center justify-between gap-2 overflow-hidden whitespace-nowrap transition-[max-width,opacity] duration-200 motion-reduce:transition-none",
								collapsed ? "max-w-0 opacity-0" : "max-w-42.5 opacity-100",
							)}
						>
							<span className="truncate">Pintasan</span>
							<kbd className="inline-flex items-center justify-center rounded border border-border bg-background px-1.5 py-0.5 font-mono text-[10px] font-semibold text-muted-foreground">
								?
							</kbd>
						</span>
					</button>
					<ThemeToggle collapsed={collapsed} />
				</SidebarGroup>
			</SidebarContent>

			<SidebarFooter className="bg-sidebar p-3">
				<div className="flex flex-col items-center gap-2 text-center">
					<a
						href={GITHUB_REPO_URL}
						target="_blank"
						rel="noopener noreferrer"
						aria-label="Repositori GitHub Darasa oleh Team Lorem Ipsum"
						title="GitHub Darasa"
						className="inline-flex size-9 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-background hover:text-foreground"
					>
						<GitHubMark className="size-5" />
					</a>
					<p className="whitespace-nowrap text-[11px] font-medium leading-tight text-muted-foreground">
						{collapsed ? "© 2026" : "© 2026 Team Lorem Ipsum"}
					</p>
				</div>
			</SidebarFooter>
		</Sidebar>
	);
}
