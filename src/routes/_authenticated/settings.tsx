import { useEffect, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Trash2 } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { memoriesQuery, profileQuery, type Profile } from "@/hooks/use-aura";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";

export const Route = createFileRoute("/_authenticated/settings")({
  head: () => ({ meta: [{ title: "Personalize · AURA AI" }] }),
  component: Settings,
});

type Form = Pick<
  Profile,
  "display_name" | "ai_name" | "ai_persona" | "ai_mode" | "speaking_style" | "language" | "memory_enabled"
>;

const PERSONAS = [
  { value: "female", label: "Female" },
  { value: "male", label: "Male" },
];
const MODES = [
  { value: "friendly", label: "Friendly" },
  { value: "funny", label: "Funny" },
  { value: "professional", label: "Professional" },
];
const LANGUAGES = [
  { value: "auto", label: "Match me" },
  { value: "english", label: "English" },
  { value: "hindi", label: "हिंदी" },
  { value: "hinglish", label: "Hinglish" },
];

function Choice({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: { value: string; label: string }[];
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <fieldset>
      <legend className="text-sm font-medium">{label}</legend>
      <div className="mt-2 flex flex-wrap gap-2">
        {options.map((o) => (
          <button
            key={o.value}
            type="button"
            aria-pressed={value === o.value}
            onClick={() => onChange(o.value)}
            className={`rounded-full border px-4 py-1.5 text-sm transition-colors ${
              value === o.value
                ? "border-primary bg-primary text-primary-foreground"
                : "border-border text-muted-foreground hover:text-foreground"
            }`}
          >
            {o.label}
          </button>
        ))}
      </div>
    </fieldset>
  );
}

function Settings() {
  const queryClient = useQueryClient();
  const profile = useQuery(profileQuery);
  const memories = useQuery(memoriesQuery);
  const [form, setForm] = useState<Form | null>(null);
  const [newMemory, setNewMemory] = useState("");

  useEffect(() => {
    if (profile.data && !form) setForm(profile.data);
  }, [profile.data, form]);

  const save = useMutation({
    mutationFn: async (values: Form) => {
      if (!profile.data) throw new Error("Profile not loaded");
      const { error } = await supabase
        .from("profiles")
        .update({
          display_name: values.display_name.trim().slice(0, 60),
          ai_name: values.ai_name.trim().slice(0, 30) || "Aura",
          ai_persona: values.ai_persona,
          ai_mode: values.ai_mode,
          speaking_style: values.speaking_style.trim().slice(0, 300),
          language: values.language,
          memory_enabled: values.memory_enabled,
          updated_at: new Date().toISOString(),
        })
        .eq("id", profile.data.id);
      if (error) throw error;
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["profile"] });
      toast.success("Saved.");
    },
    onError: () => toast.error("Could not save your changes."),
  });

  const addMemory = useMutation({
    mutationFn: async (content: string) => {
      const { error } = await supabase.from("memories").insert({ content, status: "approved" });
      if (error) throw error;
    },
    onSuccess: async () => {
      setNewMemory("");
      await queryClient.invalidateQueries({ queryKey: ["memories"] });
    },
    onError: () => toast.error("Could not add that memory."),
  });

  const removeMemory = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("memories").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["memories"] }),
    onError: () => toast.error("Could not remove that memory."),
  });

  if (!form) {
    return <p className="p-8 text-sm text-muted-foreground">Loading…</p>;
  }
  const set = <K extends keyof Form>(key: K, value: Form[K]) => setForm({ ...form, [key]: value });
  const approved = (memories.data ?? []).filter((m) => m.status === "approved");

  return (
    <div className="mx-auto max-w-2xl px-4 py-8 md:px-8 md:py-12">
      <h1 className="font-display text-3xl font-semibold tracking-tight">Personalize</h1>
      <p className="mt-1 text-sm text-muted-foreground">Make your assistant feel like yours.</p>

      <form
        className="mt-8 space-y-6 rounded-2xl border border-border bg-card p-5 md:p-6"
        onSubmit={(e) => {
          e.preventDefault();
          save.mutate(form);
        }}
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="display_name">Your name</Label>
            <Input
              id="display_name"
              value={form.display_name}
              maxLength={60}
              onChange={(e) => set("display_name", e.target.value)}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="ai_name">Assistant's name</Label>
            <Input
              id="ai_name"
              value={form.ai_name}
              maxLength={30}
              onChange={(e) => set("ai_name", e.target.value)}
            />
          </div>
        </div>
        <Choice label="Personality" options={PERSONAS} value={form.ai_persona} onChange={(v) => set("ai_persona", v)} />
        <Choice label="Mode" options={MODES} value={form.ai_mode} onChange={(v) => set("ai_mode", v)} />
        <Choice label="Reply language" options={LANGUAGES} value={form.language} onChange={(v) => set("language", v)} />
        <div className="space-y-2">
          <Label htmlFor="speaking_style">Speaking style</Label>
          <Textarea
            id="speaking_style"
            value={form.speaking_style}
            maxLength={300}
            placeholder="e.g. Short answers, call me bhai, use simple words"
            onChange={(e) => set("speaking_style", e.target.value)}
          />
        </div>
        <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-4">
          <div className="min-w-0">
            <Label htmlFor="memory_enabled">Memory</Label>
            <p className="text-sm text-muted-foreground">
              Your assistant only remembers what you approve. Turn off to stop it using or suggesting memories.
            </p>
          </div>
          <Switch
            id="memory_enabled"
            checked={form.memory_enabled}
            onCheckedChange={(v) => set("memory_enabled", v)}
          />
        </div>
        <Button type="submit" disabled={save.isPending}>
          {save.isPending ? "Saving…" : "Save changes"}
        </Button>
      </form>

      <section className="mt-8 rounded-2xl border border-border bg-card p-5 md:p-6">
        <h2 className="font-display text-lg font-semibold">What your assistant remembers</h2>
        <form
          className="mt-4 flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            const value = newMemory.trim();
            if (value) addMemory.mutate(value);
          }}
        >
          <Input
            aria-label="Add a memory"
            value={newMemory}
            maxLength={300}
            placeholder="Add something to remember"
            onChange={(e) => setNewMemory(e.target.value)}
          />
          <Button type="submit" variant="secondary" disabled={addMemory.isPending || !newMemory.trim()}>
            Add
          </Button>
        </form>
        {approved.length === 0 ? (
          <p className="mt-4 text-sm text-muted-foreground">Nothing saved yet.</p>
        ) : (
          <ul className="mt-4 divide-y divide-border">
            {approved.map((m) => (
              <li key={m.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 py-2.5">
                <p className="min-w-0 text-sm">{m.content}</p>
                <Button
                  variant="ghost"
                  size="icon-sm"
                  aria-label={`Forget: ${m.content}`}
                  className="text-muted-foreground hover:text-destructive"
                  onClick={() => removeMemory.mutate(m.id)}
                >
                  <Trash2 className="size-4" />
                </Button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
