import "server-only";
import { unstable_cache } from "next/cache";
import { cache } from "react";
import { databaseReady, db } from "@/server/db";
import type { Issue } from "./issue";

const stored = unstable_cache(() => db<Issue[]>("list_issues"), ["issues"], { revalidate: 60, tags: ["issues"] });

/** Every published issue, newest first. None without a database. */
export const getIssues = cache(async (): Promise<Issue[]> => (databaseReady() ? stored() : []));
