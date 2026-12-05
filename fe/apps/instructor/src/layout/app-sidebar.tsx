import * as React from "react"
import { navigation } from "@/config/navigation"

import { GroupedSidebar } from "@fe/components/ui/grouped-sidebar"
import { PortalBrand } from "@fe/components/ui/portal-brand"
import { NavSecondary } from "@/components/sidebar/nav-secondary.tsx"
import { NavUser } from "@/components/sidebar/nav-user.tsx"
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from "@fe/components/ui/sidebar.tsx"

export function AppSidebar({ ...props }: React.ComponentProps<typeof Sidebar>) {
  return (
    <Sidebar collapsible="offcanvas" {...props}>
      <SidebarHeader className="border-b border-sidebar-border">
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton
              className="data-[slot=sidebar-menu-button]:p-1.5! my-1 h-12 hover:bg-sidebar-accent"
              render={<a href="/" />}
            >
              <PortalBrand subtitle="Cổng giảng viên" />
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>
      <SidebarContent>
        <GroupedSidebar groups={navigation.main} />
        <NavSecondary groups={navigation.secondary} />
      </SidebarContent>
      <SidebarFooter>
        <NavUser />
      </SidebarFooter>
    </Sidebar>
  )
}
