import { Elysia } from "elysia";
import { openapi } from "@elysia/openapi";
import { v1 } from "./routes/v1";
import { z } from "zod";

import { errorHandler } from "./api/error-handler";
import { documentation } from "./api/documentation";
import scalarConfig from "./scalarConfig";

const app = new Elysia()

	.use(errorHandler)
	.use(documentation)

	.use(
		openapi({
			provider: "scalar",
			path: "/openapi",
			scalar: scalarConfig,
			mapJsonSchema: {
				zod: (schema: any) =>
					// fixes zod not wanting to turn dates into json strings
					z.toJSONSchema(schema, {
						unrepresentable: "any",
						override: ({ zodSchema, jsonSchema }) => {
							if (zodSchema._zod.def.type === "date") {
								jsonSchema.type = "string";
								jsonSchema.format = "date-time";
							}
						},
					}),
			},
			documentation: {
				info: {
					title: "Streamflix API",
					version: "1.0.0",
					description: "Streamflix REST API",
				},
			},
		}),
	)
	// For the rubric, in my own testing I mostly used /openapi
	.use(
		openapi({
			provider: "swagger-ui",
			path: "/swagger",
			mapJsonSchema: {
				zod: z.toJSONSchema,
			},
			documentation: {
				info: {
					title: "Streamflix API",
					version: "1.0.0",
					description: "Streamflix REST API",
				},
			},
		}),
	)
	.use(v1)
	.listen(3000);

export type App = typeof app;

console.log(`API running on port ${app.server?.port}`);
