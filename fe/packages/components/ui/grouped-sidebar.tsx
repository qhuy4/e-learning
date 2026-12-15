import type { LucideIcon } from "lucide-react";
import { Link, useLocation } from "react-router";
import {
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from "./sidebar";

type SidebarLink = { title: string; url: string; icon?: LucideIcon };
export type SidebarNavGroup = {
  label?: string;
  items: SidebarLink[];
};

function matchesRoute(path: string, url: string) {
  return path === url || (url !== "/" && path.startsWith(url + "/"));
}

const activeLink =
  "data-active:bg-emerald-100 data-active:text-emerald-900 dark:data-active:bg-emerald-950/70 dark:data-active:text-emerald-300";

function MenuLink({
  item,
  activeUrl,
}: {
  item: SidebarLink;
  activeUrl?: string;
}) {
  const Icon = item.icon;
  const active = item.url === activeUrl;
  return (
    <SidebarMenuItem>
      <SidebarMenuButton
        isActive={active}
        tooltip={item.title}
        className={activeLink}
        render={
          <Link to={item.url} aria-current={active ? "page" : undefined} />
        }
      >
        {Icon && <Icon aria-hidden />}
        <span>{item.title}</span>
      </SidebarMenuButton>
    </SidebarMenuItem>
  );
}

export function GroupedSidebar({ groups }: { groups: SidebarNavGroup[] }) {
  const { pathname } = useLocation();
  const activeUrl = groups
    .flatMap((group) => group.items)
    .reduce<string | undefined>(
      (best, item) =>
        matchesRoute(pathname, item.url) &&
        (!best || item.url.length > best.length)
          ? item.url
          : best,
      undefined,
    );

  return (
    <nav aria-label="Menu quản lý">
      {groups.map(({ label, items }) => (
        <SidebarGroup key={label ?? items[0]?.url} className="py-1">
          {label && (
            <SidebarGroupLabel className="h-7 text-[11px] font-semibold uppercase tracking-wider">
              {label}
            </SidebarGroupLabel>
          )}
          <SidebarGroupContent>
            <SidebarMenu aria-label={label}>
              {items.map((item) => (
                <MenuLink key={item.url} item={item} activeUrl={activeUrl} />
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      ))}
    </nav>
  );
}
