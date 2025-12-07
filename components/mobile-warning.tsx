import { MonitorIcon } from "lucide-react";

export function MobileWarning() {
  return (
    <div className="flex h-screen w-screen items-center justify-center bg-background p-6 lg:hidden">
      <div className="max-w-md text-center">
        <MonitorIcon className="mx-auto mb-6 h-16 w-16 text-muted-foreground" />
        <h1 className="mb-4 font-bold text-2xl">
          Użyj urządzenia z większym ekranem
        </h1>
        <p className="text-muted-foreground">
          DecyzAI jest zoptymalizowana dla komputerów i tabletów. Aby uzyskać
          pełne doświadczenie, użyj urządzenia z ekranem o szerokości co
          najmniej 1025px.
        </p>
      </div>
    </div>
  );
}
