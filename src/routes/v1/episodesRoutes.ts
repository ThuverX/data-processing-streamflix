import { crud } from "../../api/crud";
import { episodes } from "../../db/schema";

export const episodesRoutes = crud({
	table: episodes,
	tags: ["Episodes"],
});
