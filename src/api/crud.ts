import { Elysia } from "elysia";
import type {
	PgTable,
	PgUUID,
	PgColumn,
	PgUpdateSetSource,
	PgInsertValue,
} from "drizzle-orm/pg-core";
import {
	eq,
	getTableName,
	sql,
	InferSelectModel,
	getColumns,
} from "drizzle-orm";
import {
	createSelectSchema,
	createInsertSchema,
	createUpdateSchema,
} from "drizzle-orm/zod";
import {
	successSchema,
	errorSchema,
	success,
	asyncResult as asyncResult,
	failure,
} from "./response";
import { z } from "zod";
import { db, first, validateForeignKeys } from "../db";

export type IdentifiableResource = PgTable & {
	id: PgUUID;
	// this fixed an issue where PgTimestamp is coerced to a PgColumn
	deleted_at: PgColumn & {
		_: {
			data: Date;
			dataType: "object date";
		};
	};
};

export type RouteLogic = "deny" | "allow" | (() => boolean | Promise<boolean>);

type ColumnNames<T extends PgTable> = keyof T["_"]["columns"] & string;

export interface CrudOptions<
	T extends IdentifiableResource,
	P extends string,
	K extends ColumnNames<T>,
> {
	name?: P;
	table: T;
	tags?: string[];
	logic?: Partial<{
		create: RouteLogic;
		read: RouteLogic;
		update: RouteLogic;
		delete: RouteLogic;
	}>;
	omit?: K[];
}

const commonResponses = {
	406: errorSchema,
	500: errorSchema,
} as const;

const validationResponses = {
	...commonResponses,
	422: errorSchema,
} as const;

export function crud<
	T extends IdentifiableResource,
	const P extends string,
	K extends ColumnNames<T>,
>({ name, table, tags, omit, logic = {} }: CrudOptions<T, P, K>) {
	const resource = (name ?? getTableName(table)).replace(/^\/+|\/+$/g, "");

	const path = `/${resource}`;
	const routeTags = tags ?? [resource];

	const app = new Elysia({ prefix: path });

	const columns = { ...getColumns(table) };

	for (const key of omit ?? []) {
		delete columns[key];
	}

	const mask = Object.fromEntries(
		(omit ?? []).map((key) => [key as unknown, true as const]),
	);

	const selectSchema = createSelectSchema(table).omit(mask);

	// TODO: this sucks to have duplicated, but the types are annoying
	const insertSchema = createInsertSchema(table).superRefine(
		async (data, ctx) => {
			const errors = await validateForeignKeys(table, data);

			for (const [field, messages] of Object.entries(errors)) {
				for (const message of messages) {
					ctx.addIssue({
						code: "custom",
						path: [field],
						message,
					});
				}
			}
		},
	);

	const updateSchema = createUpdateSchema(table)
		.superRefine(async (data, ctx) => {
			const errors = await validateForeignKeys(table, data);

			for (const [field, messages] of Object.entries(errors)) {
				for (const message of messages) {
					ctx.addIssue({
						code: "custom",
						path: [field],
						message,
					});
				}
			}
		})
		.refine((data) => Object.keys(data).length > 0, {
			message: "At least one field must be provided.",
		});
	const paramsSchema = z.object({
		id: z.uuidv4(),
	});

	if (logic.read !== "deny") {
		app.get("/", (ctx) => asyncResult(db.select(columns).from(table)), {
			response: {
				200: successSchema(z.array(selectSchema)),
				404: errorSchema,
				...commonResponses,
			},
			detail: {
				summary: "List",
				tags: routeTags,
			},
		});

		app.get(
			"/:id",
			(ctx) =>
				asyncResult(
					(
						db
							.select(columns)
							.from(table)
							.where(eq(table.id, ctx.params.id)) as Promise<
							Omit<InferSelectModel<T>, K>[]
						>
					).then(first),
				),
			{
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
			},
		);
	}

	if (logic.create !== "deny") {
		app.post(
			"/",
			(ctx) =>
				(
					db
						.insert(table)
						.values(ctx.body as PgInsertValue<T>)
						.returning(columns) as Promise<InferSelectModel<T>[]>
				).then(first),
			{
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
			},
		);
	}

	if (logic.update !== "deny") {
		app.patch(
			"/:id",
			(ctx) =>
				asyncResult(
					(
						db
							.update(table)
							.set(ctx.body)
							.where(eq(table.id, ctx.params.id))
							.returning(columns) as Promise<
							InferSelectModel<T>[]
						>
					).then(first),
				),
			{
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
			},
		);
	}

	if (logic.delete !== "deny") {
		app.delete(
			"/:id",
			async (ctx) => {
				const returnValue = await db
					.update(table)
					.set({
						deleted_at: sql`NOW()`,
					} as PgUpdateSetSource<T>)
					.where(eq(table.id, ctx.params.id))
					.returning({ id: table.id })
					.then(first);

				return returnValue
					? success({
							id: returnValue.id as z.output<z.ZodUUID>,
						})
					: failure(
							"VALIDATION_ERROR",
							"Request validation failed.",
							{
								id: ["Invalid UUID"],
							},
						);
			},
			{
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
			},
		);
	}

	return app;
}
