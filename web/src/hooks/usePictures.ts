import { useSyncExternalStore } from "react";
import { current, subscribe } from "../lib/pictures";

/** What the visitor allowed to load from other servers. */
export const usePictures = () => useSyncExternalStore(subscribe, current, current);
