import { status } from "elysia";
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

export async function asyncResult<T>(promise: PromiseLike<unknown>) {
	const data = await promise;

	if (data === undefined) {
		return status(404, failure("NOT_FOUND", "Resource not found."));
	}

	return success(data as T);
}

export function failure(
	code: string,
	message: string,
	fields?: Record<string, string[]>,
): ErrorResponse {
	return {
		success: false,
		error: {
			code,
			message,
			fields,
		},
	};
}
