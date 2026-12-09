import { treaty } from "@elysiajs/eden";
import type { App } from "../src/";

export const api = treaty<App>("http://localhost:3000").api.v1;
