import { drizzle } from "drizzle-orm/pglite";
import { relations } from "./schema";

export const db = drizzle("./data/dev-db", { relations });

export function first<T>(rows: readonly T[]): T | undefined {
	return rows[0];
}

import { eq, getColumns } from "drizzle-orm";
import { getTableConfig, type PgTable } from "drizzle-orm/pg-core";

export async function validateForeignKeys(
	table: PgTable,
	data: Record<string, unknown>,
) {
	const errors: Record<string, string[]> = {};
	const columns = getColumns(table);

	for (const fk of getTableConfig(table).foreignKeys) {
		const ref = fk.reference();

		// Only handle single-column foreign keys
		if (ref.columns.length !== 1) continue;

		const field = Object.keys(columns).find(
			(key) => columns[key] === ref.columns[0],
		);

		if (!field || data[field] == null) continue;

		const result = await db
			.select()
			.from(ref.foreignTable)
			.where(eq(ref.foreignColumns[0]!, data[field]))
			.limit(1);

		if (!result.length) {
			errors[field] = ["Referenced resource does not exist"];
		}
	}

	return errors;
}
