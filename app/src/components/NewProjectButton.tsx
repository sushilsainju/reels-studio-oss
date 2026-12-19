"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { api, Button } from "./ui";

export function NewProjectButton() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  return (
    <Button variant="primary" disabled={busy} onClick={async () => {
      setBusy(true);
      try { const { id } = await api<{ id: string }>("/api/projects", { method: "POST", json: {} }); router.push(`/projects/${id}`); }
      finally { setBusy(false); }
    }}>+ New reel</Button>
  );
}
