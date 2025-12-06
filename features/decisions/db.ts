import type { InferSelectModel } from "drizzle-orm";
import { pgTable, text, timestamp, uuid, varchar } from "drizzle-orm/pg-core";

import { administrativeCase } from "@/features/cases/db";

/**
 * Decyzja administracyjna - dane odpowiadające schematowi generowania DOCX
 */
export const decision = pgTable("Decision", {
  id: uuid("id").primaryKey().notNull().defaultRandom(),

  // Powiązanie ze sprawą
  caseId: uuid("caseId")
    .notNull()
    .references(() => administrativeCase.id, { onDelete: "cascade" }),

  // Znak i data decyzji
  znak: varchar("znak", { length: 100 }).notNull(), // Znak sprawy, np. DTT.123.456.2025
  dataDecyzji: varchar("dataDecyzji", { length: 20 }).notNull(), // Data decyzji, np. 2025-12-06

  // Dane ministra/organu
  ministerImieNazwisko: text("ministerImieNazwisko").notNull(),
  ministerStanowisko: text("ministerStanowisko").notNull(),

  // Strona i organ I instancji
  strona: text("strona").notNull(),
  organPierwszejInstancji: text("organPierwszejInstancji").notNull(),
  dataDecyzjiPierwszejInstancji: varchar("dataDecyzjiPierwszejInstancji", {
    length: 20,
  }).notNull(),
  znakDecyzjiPierwszejInstancji: varchar("znakDecyzjiPierwszejInstancji", {
    length: 100,
  }).notNull(),

  // Opis sprawy
  opisSprawyKrotki: text("opisSprawyKrotki").notNull(),

  // Podstawa prawna i sentencja
  podstawaPrawna: text("podstawaPrawna").notNull(),
  sentencja: text("sentencja").notNull(),

  // Stan faktyczny
  stanFaktyczny: text("stanFaktyczny").notNull(),

  // Odwołanie
  dataOdwolania: varchar("dataOdwolania", { length: 20 }).notNull(),
  terminowoscOdwolania: text("terminowoscOdwolania").notNull(),
  zadaniaStronyWOdwolaniu: text("zadaniaStronyWOdwolaniu").notNull(),

  // Uzasadnienie i pouczenie
  uzasadnieniePrawne: text("uzasadnieniePrawne").notNull(),
  pouczenie: text("pouczenie").notNull(),

  // Podpis
  podpisImieNazwisko: text("podpisImieNazwisko").notNull(),
  podpisStanowisko: text("podpisStanowisko").notNull(),

  // Dane pliku w S3
  s3Key: varchar("s3Key", { length: 500 }),
  s3Url: text("s3Url"),
  fileName: varchar("fileName", { length: 255 }),

  // Timestamps
  createdAt: timestamp("createdAt").notNull().defaultNow(),
  updatedAt: timestamp("updatedAt").notNull().defaultNow(),
});

export type Decision = InferSelectModel<typeof decision>;
