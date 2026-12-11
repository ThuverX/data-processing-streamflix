import { crud } from "../../api/crud";
import { users } from "../../db/schema";

export const userRoutes = crud({
	table: users,
	tags: ["Users"],
	logic: {
		delete: "deny",
	},
	omit: ["password", "email"],
});
