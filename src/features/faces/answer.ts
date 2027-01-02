import type { Photo } from "@/features/gallery/album";

export type FoundPhoto = Photo & { album: string; sure: boolean };
export type FaceAnswer =
  | { state: "done"; photos: FoundPhoto[]; /** Photographs whose faces haven't been read yet. */ unread: number }
  | { state: "locked" | "enough" | "failed" };
