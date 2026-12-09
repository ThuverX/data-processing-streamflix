import { Elysia } from "elysia";
import { z } from "zod";
import { success, successSchema, errorSchema } from "../api/response";
import { contentNegotiation } from "../api/content-negotiation";

export const v1 = new Elysia({ prefix: "/api/v1" })
	.use(contentNegotiation)
	.get("/health", () => success({ status: "ok" as const }), {
		response: {
			200: successSchema(
				z.object({
					status: z.literal("ok"),
				}),
			),
			500: errorSchema,
		},
		detail: {
			summary: "Check API health",
			tags: ["System"],
		},
	});
