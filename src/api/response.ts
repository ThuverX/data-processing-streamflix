import { z } from "zod";

// Basic response types, taken by zod, used in openapi

export const successSchema = <T extends z.ZodType>(data: T) =>
	z.object({
		success: z.literal(true),
		data,
	});

export const errorSchema = z.object({
	success: z.literal(false),
	error: z.object({
		code: z.string(),
		message: z.string(),
		fields: z.record(z.string(), z.array(z.string())).optional(),
	}),
});

export type ErrorResponse = z.infer<typeof errorSchema>;

export function success<T>(data: T) {
	return {
		success: true as const,
		data,
	};
}

export function failure(code: string, message: string, fields?: Record<string, string[]>): ErrorResponse {
	return {
		success: false,
		error: {
			code,
			message,
			fields,
		},
	};
}
