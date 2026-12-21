import { createContext } from "react";
import type { WorkspaceStore } from "../utils/workspaceStore.ts";

export const WorkspaceStoreContext = createContext<WorkspaceStore | null>(null);
