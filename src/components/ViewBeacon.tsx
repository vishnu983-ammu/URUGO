"use client";

import { useEffect } from "react";
import { recordView } from "@/lib/client-visit";

export function ViewBeacon({ type, id }: { type: string; id: string }) {
  useEffect(() => {
    recordView(type, id);
  }, [type, id]);
  return null;
}
