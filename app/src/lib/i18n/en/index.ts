import { common } from "./common";
import { auth } from "./auth";
import { projects } from "./projects";
import { editor } from "./editor";
import { settings } from "./settings";
import { pricing } from "./pricing";
import { landing } from "./landing";
import { share } from "./share";
import { errors } from "./errors";

export const en = { common, auth, projects, editor, settings, pricing, landing, share, errors };
export type Dict = typeof en;
