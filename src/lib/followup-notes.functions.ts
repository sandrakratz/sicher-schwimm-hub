// Notizen je Kind in der Verwaltung „Folgekurse“ (nur Vorstand/Administration, Tabelle followup_notes).
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { assertStaff } from "@/lib/auth-guards.server";

/** Notizen werden 6 Monate nach der letzten Änderung gelöscht (täglicher Lauf course-followup). */
export const FOLLOWUP_NOTE_MONTHS = 6;
export const FOLLOWUP_NOTE_MAX = 2000;

export type FollowupNote = { childKey: string; note: string; updatedAt: string };

/** Neue Tabelle, noch nicht in den generierten Typen. */
async function notesTable() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return (supabaseAdmin as any).from("followup_notes");
}

export const listFollowupNotes = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<FollowupNote[]> => {
    await assertStaff(context);
    const { data, error } = await (
      await notesTable()
    )
      .select("child_key,note,updated_at")
      .limit(5000);
    if (error) throw new Error(error.message);
    return ((data ?? []) as { child_key: string; note: string; updated_at: string }[]).map((r) => ({
      childKey: r.child_key,
      note: r.note,
      updatedAt: r.updated_at,
    }));
  });

const saveSchema = z.object({
  /** Schlüssel des Kindes in der Liste */
  childKey: z.string().trim().min(1).max(200),
  /** Alle Schreibweisen desselben Kindes; eine vorhandene Notiz unter einer davon wird ersetzt */
  aliases: z.array(z.string().trim().min(1).max(200)).max(20),
  childName: z.string().trim().min(1).max(160),
  childDob: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .nullable(),
  /** Leer = Notiz löschen */
  note: z.string().trim().max(FOLLOWUP_NOTE_MAX),
});

/** Notiz speichern; leerer Text löscht sie. Gibt die gespeicherte Notiz zurück (null = gelöscht). */
export const saveFollowupNote = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => saveSchema.parse(input))
  .handler(async ({ data, context }): Promise<FollowupNote | null> => {
    await assertStaff(context);
    const keys = Array.from(new Set([data.childKey, ...data.aliases]));
    const removeKeys = async (list: string[]) => {
      if (!list.length) return;
      const { error } = await (await notesTable()).delete().in("child_key", list);
      if (error) throw new Error(error.message);
    };
    if (!data.note) {
      await removeKeys(keys);
      return null;
    }
    // Erst unter dem aktuellen Schlüssel speichern, dann Reste unter anderen Schreibweisen entfernen
    const updatedAt = new Date().toISOString();
    const { error } = await (
      await notesTable()
    ).upsert(
      {
        child_key: data.childKey,
        child_name: data.childName,
        child_dob: data.childDob,
        note: data.note,
        updated_at: updatedAt,
        updated_by: context.userId,
      },
      { onConflict: "child_key" },
    );
    if (error) throw new Error(error.message);
    await removeKeys(keys.filter((k) => k !== data.childKey));
    return { childKey: data.childKey, note: data.note, updatedAt };
  });
