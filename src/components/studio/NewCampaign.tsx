"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Plus } from "lucide-react";
import { Button, Input, Select } from "@/components/ui";
import { api, ErrorBox, useRun } from "./shared";

export function NewCampaign({ worlds }: { worlds: { id: string; name: string }[] }) {
  const router = useRouter();
  const [name, setName] = useState("");
  const [worldId, setWorldId] = useState("");
  const { busy, error, run } = useRun();
  return (
    <form
      className="flex flex-wrap items-center gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        run(async () => {
          const r = await api<{ id: string }>("/api/studio/campaigns", "POST", { name, worldId: worldId || null });
          router.push(`/studio/${r.id}`);
        }, false);
      }}
    >
      <Input className="w-56" value={name} maxLength={80} placeholder="Yeni kampanyanın adı" onChange={(e) => setName(e.target.value)} aria-label="Kampanya adı" required />
      <Select className="w-44" value={worldId} onChange={(e) => setWorldId(e.target.value)} aria-label="Dünya">
        <option value="">dünya yok</option>
        {worlds.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}
      </Select>
      <Button type="submit" disabled={busy || !name.trim()}><Plus size={14} /> Kampanya oluştur</Button>
      {error && <div className="w-full"><ErrorBox error={error} /></div>}
    </form>
  );
}
