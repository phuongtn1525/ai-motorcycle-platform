import { useEffect } from "react";

/** Sets the browser tab title to "<title> · Elarus" (just "Elarus" when title is empty). */
export function usePageTitle(title?: string | null) {
  useEffect(() => {
    document.title = title ? `${title} · Elarus` : "Elarus";
  }, [title]);
}
