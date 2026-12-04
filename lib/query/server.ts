import "server-only";
import { cache } from "react";
import { makeQueryClient } from "./client";

/** The query client of the current server request, shared by its screens. */
export const getServerQueryClient = cache(makeQueryClient);
