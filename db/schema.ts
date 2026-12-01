import {
  mysqlTable,
  mysqlEnum,
  serial,
  varchar,
  text,
  int,
  timestamp,
} from "drizzle-orm/mysql-core";

// Latest validity-gate result per registered public source. One row per
// source key — the pipeline upserts on every refresh cycle.
export const sourceChecks = mysqlTable("source_checks", {
  id: serial("id").primaryKey(),
  sourceKey: varchar("source_key", { length: 64 }).notNull().unique(),
  name: varchar("name", { length: 255 }).notNull(),
  url: varchar("url", { length: 512 }).notNull(),
  status: mysqlEnum("status", ["live", "degraded", "unknown"]).notNull(),
  httpStatus: int("http_status"),
  bytes: int("bytes"),
  note: text("note"),
  checkedAt: timestamp("checked_at").notNull().defaultNow(),
});
