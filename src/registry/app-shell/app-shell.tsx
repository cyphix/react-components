import { Link } from "@tanstack/react-router";
import { LogOut, Settings, type LucideIcon } from "lucide-react";
import type { MouseEvent, ReactNode } from "react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuGroup, DropdownMenuItem,
  DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Sidebar, SidebarContent, SidebarFooter, SidebarGroup, SidebarGroupContent,
  SidebarGroupLabel, SidebarHeader, SidebarInset, SidebarMenu, SidebarMenuButton,
  SidebarMenuItem, SidebarProvider, SidebarRail, SidebarTrigger, useSidebar,
} from "@/components/ui/sidebar";

export interface AppShellNavItem {
  to: string;
  label: string;
  icon?: LucideIcon;
  exact?: boolean;
}

export interface AppShellProps {
  appName: string;
  homeTo?: string;
  logo?: ReactNode;
  groups?: { label: string; items: AppShellNavItem[] }[];
  footerItems?: AppShellNavItem[];
  sidebar?: ReactNode;
  sidebarFooter?: ReactNode;
  header?: ReactNode;
  headerActions?: ReactNode;
  account?: {
    username: string;
    avatarUrl?: string;
    settingsTo?: string;
    onSignOut?: () => void;
  };
  defaultOpen?: boolean;
  children: ReactNode;
}

export function AppShell({ defaultOpen, ...props }: AppShellProps) {
  const open = defaultOpen ?? (
    typeof document === "undefined" || !document.cookie.split(/;\s*/).includes("sidebar_state=false")
  );
  return <SidebarProvider defaultOpen={open}><AppShellContent {...props} /></SidebarProvider>;
}

function AppShellContent({
  appName, homeTo = "/", logo, groups = [], footerItems = [], sidebar, sidebarFooter, header,
  headerActions, account, children,
}: Omit<AppShellProps, "defaultOpen">) {
  const { isMobile, setOpenMobile } = useSidebar();
  const initials = account?.username.slice(0, 2).toUpperCase();

  function closeMobileSidebar(event: MouseEvent<HTMLAnchorElement>) {
    if (
      isMobile && !event.defaultPrevented && event.button === 0 &&
      !event.metaKey && !event.altKey && !event.ctrlKey && !event.shiftKey
    ) setOpenMobile(false);
  }

  return (
    <>
      {sidebar ?? (
        <Sidebar collapsible="icon">
          <SidebarHeader>
            <SidebarMenu>
              <SidebarMenuItem>
                <SidebarMenuButton size="lg" tooltip={appName} render={<Link to={homeTo} onClick={closeMobileSidebar} />}>
                  {logo}<span className="truncate font-semibold">{appName}</span>
                </SidebarMenuButton>
              </SidebarMenuItem>
            </SidebarMenu>
          </SidebarHeader>
          <SidebarContent>
            {groups.filter((group) => group.items.length > 0).map((group) => (
              <SidebarGroup key={group.label}>
                <SidebarGroupLabel className="group-data-[collapsible=icon]:pointer-events-none">{group.label}</SidebarGroupLabel>
                <SidebarGroupContent>
                  <NavMenu items={group.items} onNavigate={closeMobileSidebar} />
                </SidebarGroupContent>
              </SidebarGroup>
            ))}
          </SidebarContent>
          {(footerItems.length > 0 || sidebarFooter != null) && (
            <SidebarFooter>
              {footerItems.length > 0 && <NavMenu items={footerItems} onNavigate={closeMobileSidebar} />}
              {sidebarFooter != null && <div className="group-data-[collapsible=icon]:hidden">{sidebarFooter}</div>}
            </SidebarFooter>
          )}
          <SidebarRail />
        </Sidebar>
      )}
      <SidebarInset className="min-w-0">
        {header ?? (
          <header className="sticky top-0 z-40 border-b bg-background/95 backdrop-blur">
            <div className="mx-auto flex h-14 w-[80%] items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <SidebarTrigger className="-ml-1" />
                <Link className="font-semibold tracking-tight" to={homeTo}>{appName}</Link>
              </div>
              <div className="flex items-center gap-2">
                {headerActions}
                {account && (
                  <DropdownMenu modal={false}>
                    <DropdownMenuTrigger aria-label={`${initials}: Account menu for ${account.username}`} className="cursor-pointer rounded-full focus-visible:ring-2 focus-visible:ring-ring">
                      <Avatar>
                        {account.avatarUrl && <AvatarImage src={account.avatarUrl} alt="" />}
                        <AvatarFallback>{initials}</AvatarFallback>
                      </Avatar>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end" className="min-w-40">
                      <DropdownMenuGroup><DropdownMenuLabel>{account.username}</DropdownMenuLabel></DropdownMenuGroup>
                      <DropdownMenuSeparator />
                      {account.settingsTo && (
                        <DropdownMenuItem render={<Link to={account.settingsTo} />} nativeButton={false}>
                          <Settings /> Settings
                        </DropdownMenuItem>
                      )}
                      {account.onSignOut && (
                        <DropdownMenuItem onClick={account.onSignOut} variant="destructive"><LogOut /> Sign out</DropdownMenuItem>
                      )}
                    </DropdownMenuContent>
                  </DropdownMenu>
                )}
              </div>
            </div>
          </header>
        )}
        <div className="flex-1">{children}</div>
      </SidebarInset>
    </>
  );
}

function NavMenu({
  items, onNavigate,
}: { items: AppShellNavItem[]; onNavigate: (event: MouseEvent<HTMLAnchorElement>) => void }) {
  return (
    <SidebarMenu>
      {items.map(({ to, label, icon: Icon, exact }) => (
        <SidebarMenuItem key={to}>
          <SidebarMenuButton
            tooltip={label}
            render={<Link to={to} activeOptions={{ exact: exact ?? to === "/" }} onClick={onNavigate} />}
            className="data-[status=active]:bg-sidebar-accent data-[status=active]:font-medium data-[status=active]:text-sidebar-accent-foreground"
          >
            {Icon && <Icon />}<span>{label}</span>
          </SidebarMenuButton>
        </SidebarMenuItem>
      ))}
    </SidebarMenu>
  );
}
