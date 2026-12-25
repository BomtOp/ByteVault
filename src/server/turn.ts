import "server-only";
import { cookies } from "next/headers";
import { cache } from "react";
import { readTurn, turnCookie } from "@/features/gallery/turns";

/** This load's turn. Kept for the whole request, so a first visit has one starting point. */
export const currentTurn = cache(async () => readTurn((await cookies()).get(turnCookie)?.value));
