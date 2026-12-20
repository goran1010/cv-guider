import { createContext } from "react";
import type { WorkspaceStore } from "./store.ts";

export const WorkspaceStoreContext = createContext<WorkspaceStore | null>(null);
