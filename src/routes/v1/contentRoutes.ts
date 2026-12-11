import { crud } from "../../api/crud";
import { content } from "../../db/schema";

export const contentRoutes = crud({
	table: content,
	tags: ["Content"],
});
