import type { ReactNode } from "react";
import { WorkspaceMobileHeader, WorkspaceSidebar } from "./workspace-navigation";
import { studioContent, studioShell } from "./workspace-style";

export function WorkspaceShell({ current, navigation, children }: {
  current: "reports" | "settings"; navigation?: { user: { name: string; email: string }; owner: boolean }; children: ReactNode;
}) {
  const nav = navigation && { user: navigation.user, current, canManageUsers: navigation.owner };
  return <div dir="rtl" className={studioShell}>
    {nav && <WorkspaceSidebar {...nav} />}
    <div className="min-w-0 flex-1">
      {nav && <WorkspaceMobileHeader {...nav} />}
      <main className={`${studioContent} pt-6 sm:pt-8`}>{children}</main>
    </div>
  </div>;
}

