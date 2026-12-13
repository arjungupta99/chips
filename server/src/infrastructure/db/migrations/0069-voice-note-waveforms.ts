/**
 * ADR 0305: a voice note's spectrum, measured when it arrives from the samples it is heard by.
 *
 * One column on the `uploads` registry: how loud the sound is along its length, as a JSON list of
 * up to 64 levels from 0 to 100. Null for anything that is not sound, sound that could not be
 * decoded, and sound that arrived before this.
 */

import type { Kysely } from "kysely";

// biome-ignore lint/suspicious/noExplicitAny: a migration runs against the schema of its moment.
type Db = Kysely<any>;

export const name = "0069-voice-note-waveforms";

export async function up(db: Db): Promise<void> {
  await db.schema.alterTable("uploads").addColumn("waveform", "text").execute();
}

export async function down(db: Db): Promise<void> {
  await db.schema.alterTable("uploads").dropColumn("waveform").execute();
}
