import { Suspense, type ReactNode } from "react";
import { SettingsSkeleton } from "@/components/dashboard/settings-frame";
import { WorkspaceShell } from "@/components/dashboard/workspace-shell";
import { isPanelOwner } from "@/lib/server/panel-users";
import { getCurrentUser } from "@/lib/server/session";

export default function SettingsLayout({ children }: { children: ReactNode }) {
  return <Suspense fallback={<WorkspaceShell current="settings"><SettingsSkeleton /></WorkspaceShell>}>
    <OwnerNavigation>{children}</OwnerNavigation>
  </Suspense>;
}

async function OwnerNavigation({ children }: { children: ReactNode }) {
  // Individual pages keep their existing owner checks and their own sign-in return path.
  const user = await getCurrentUser();
  const navigation = user && isPanelOwner(user) ? { user, owner: true } : undefined;
  return <WorkspaceShell current="settings" navigation={navigation}>{children}</WorkspaceShell>;
}
