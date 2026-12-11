import { Elysia, ValidationError, NotFoundError, ParseError } from "elysia";
import { ApiError } from "./error";
import { failure } from "./response";

export const errorHandler = new Elysia({
	name: "error-handler",
}).onError({ as: "global" }, ({ error, set }) => {
	if (error instanceof ApiError) {
		set.status = error.status;

		return failure(error.code, error.message, error.fields);
	}

	if (error instanceof ValidationError && error.status === 422) {
		const fields: Record<string, string[]> = Object.create(null);

		let issues = error.all;

		if (!issues.length) {
			try {
				issues = JSON.parse(error.message).errors ?? [];
			} catch {}
		}

		for (const issue of issues) {
			const field =
				(Array.isArray(issue.path)
					? issue.path.join(".")
					: issue.path) || "_root";

			(fields[field] ??= []).push(issue.message);
		}

		set.status = 422;

		return failure(
			"VALIDATION_ERROR",
			"Request validation failed.",
			fields,
		);
	}

	if (error instanceof NotFoundError) {
		set.status = 404;

		return failure("NOT_FOUND", "Resource not found.");
	}

	if (error instanceof ParseError) {
		set.status = 400;

		return failure("PARSE_ERROR", "Malformed request body.");
	}

	console.error(error);

	set.status = 500;

	return failure("INTERNAL_ERROR", "An unexpected error occurred.");
});
