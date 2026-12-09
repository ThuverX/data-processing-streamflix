import { Elysia } from "elysia";
import type { PgTable } from "drizzle-orm/pg-core";
import { getTableName } from "drizzle-orm";
import { createSelectSchema, createInsertSchema, createUpdateSchema } from "drizzle-orm/zod";
import { successSchema, errorSchema, success } from "./response";
import { z } from "zod";

export type RouteLogic = "deny" | "allow" | (() => boolean | Promise<boolean>);

export interface CrudOptions<T extends PgTable, P extends string> {
	name?: P;
	table: T;
	tags?: string[];
	logic?: Partial<{
		create: RouteLogic;
		read: RouteLogic;
		update: RouteLogic;
		delete: RouteLogic;
	}>;
}

const commonResponses = {
	406: errorSchema,
	500: errorSchema,
} as const;

const validationResponses = {
	...commonResponses,
	422: errorSchema,
} as const;

export function crud<T extends PgTable, const P extends string>({ name, table, tags, logic = {} }: CrudOptions<T, P>) {
	const resource = (name ?? getTableName(table)).replace(/^\/+|\/+$/g, "");

	const path = `/${resource}`;
	const routeTags = tags ?? [resource];

	const app = new Elysia({ prefix: path });

	const selectSchema = createSelectSchema(table);
	const insertSchema = createInsertSchema(table);
	const updateSchema = createUpdateSchema(table).refine((data) => Object.keys(data).length > 0, {
		message: "At least one field must be provided.",
	});
	const paramsSchema = z.object({
		id: z.uuidv4(),
	});

	if (logic.read !== "deny") {
		app.get("/", () => success([]), {
			response: {
				200: successSchema(z.array(selectSchema)),
				...commonResponses,
			},
			detail: {
				summary: "List",
				tags: routeTags,
			},
		});

		app.get("/:id", () => {}, {
			params: paramsSchema,
			response: {
				200: successSchema(selectSchema),
				404: errorSchema,
				...validationResponses,
			},
			detail: {
				summary: "Read",
				tags: routeTags,
			},
		});
	}

	if (logic.create !== "deny") {
		app.post("/", () => {}, {
			body: insertSchema,
			response: {
				201: successSchema(selectSchema),
				400: errorSchema,
				409: errorSchema,
				...validationResponses,
			},
			detail: {
				summary: "Create",
				tags: routeTags,
			},
		});
	}

	if (logic.update !== "deny") {
		app.patch("/:id", () => {}, {
			params: paramsSchema,
			body: updateSchema,
			response: {
				200: successSchema(selectSchema),
				400: errorSchema,
				404: errorSchema,
				409: errorSchema,
				...validationResponses,
			},
			detail: {
				summary: "Update",
				tags: routeTags,
			},
		});
	}

	if (logic.delete !== "deny") {
		app.delete("/:id", () => {}, {
			params: paramsSchema,
			response: {
				200: successSchema(paramsSchema),
				404: errorSchema,
				409: errorSchema,
				...validationResponses,
			},
			detail: {
				summary: "Delete",
				tags: routeTags,
			},
		});
	}

	return app;
}
