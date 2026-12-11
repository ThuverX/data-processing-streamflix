import { Elysia } from "elysia";
import type { OpenAPIV3 } from "openapi-types";

// This fixes the openapi documentation to also list xml as an option
export const documentation = new Elysia({
	name: "documentation",
})
	.mapResponse(({ request, responseValue }) => {
		const url = new URL(request.url);
		if (
			url.pathname !== "/swagger/json" &&
			url.pathname !== "/openapi/json"
		)
			return;

		const spec = structuredClone(responseValue) as OpenAPIV3.Document;

		for (const [path, methods] of Object.entries(spec.paths)) {
			if (!path.startsWith("/api/")) continue;
			if (!methods) continue;

			for (const operation of Object.values(methods)) {
				if (typeof operation === "string") continue;
				if (!("responses" in operation)) continue;

				for (const response of Object.values(
					operation.responses ?? {},
				)) {
					if (!("content" in response)) continue;

					const content = response.content;

					if (!content?.["application/json"]) continue;

					const xml = structuredClone(content["application/json"]);

					xml.schema = {
						...xml.schema,
						xml: {
							name: "response",
						},
					};

					content["application/xml"] = xml;
				}
			}
		}

		return Response.json(spec);
	})
	.as("global");
