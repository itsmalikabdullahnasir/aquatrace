import { useSyncExternalStore } from "react";

const query = () => matchMedia("(max-width: 700px)");
const watch = (fn: () => void) => { const m = query(); m.addEventListener("change", fn); return () => m.removeEventListener("change", fn); };
/** True on a phone, so drawings can choose bigger text. */
export const useNarrow = () => useSyncExternalStore(watch, () => query().matches, () => false);
