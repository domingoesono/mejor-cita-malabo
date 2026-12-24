import AppShell from "@/components/AppShell";
import { SessionProvider } from "@/components/session";

export const dynamic = "force-dynamic";

export default function HomePage() {
  return (
    <SessionProvider>
      <AppShell />
    </SessionProvider>
  );
}
