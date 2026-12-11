import { Elysia } from "elysia";
import XMLBuilder from "fast-xml-builder";
import Negotiator from "negotiator";
import { ApiError } from "./error";

// This file adds support for allowing application/xml.
// Negotiator handles the checking of the media type, so things like */* also get accepted

const xml = new XMLBuilder({
	format: true,
	indentBy: "\t",
	suppressEmptyNode: true,
});

export function getMediaType(request: Request) {
	return new Negotiator({
		headers: {
			accept: request.headers.get("accept") ?? "*/*",
		},
	}).mediaType(["application/json", "application/xml"]);
}

export function toXml(data: unknown): string {
	return (
		'<?xml version="1.0" encoding="UTF-8"?>\n' +
		xml.build({ response: data })
	);
}

export const contentNegotiation = new Elysia({
	name: "content-negotiation",
})
	.onBeforeHandle(({ request, set }) => {
		set.headers["vary"] = "Accept";

		if (!getMediaType(request)) {
			throw new ApiError(
				406,
				"NOT_ACCEPTABLE",
				"Supported formats are application/json and application/xml.",
			);
		}
	})
	.mapResponse(({ request, responseValue, set }) => {
		if (
			responseValue === null ||
			typeof responseValue !== "object" ||
			!("success" in responseValue)
		) {
			return;
		}

		if (getMediaType(request) === "application/xml") {
			set.headers["content-type"] = "application/xml; charset=utf-8";

			return new Response(toXml(responseValue));
		}
	})
	.as("scoped");
