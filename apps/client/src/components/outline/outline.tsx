import { useEffect, useState } from "react";
import "./outline.css";

export function useOutline() {
  const [outline, setOutline] = useState(false);

  useEffect(() => {
    const root = document.documentElement;
    if (!root) return;

    if (outline && !root.classList.contains("outline")) {
      root.classList.add("outline");
    }
    if (!outline && root.classList.contains("outline")) {
      root.classList.remove("outline");
    }
  }, [outline]);

  useEffect(() => {
    const handleOutline = (e: KeyboardEvent) => {
      const shift = e.shiftKey;
      if (!shift) return;
      const keyD = e.key === "d" || e.key === "D";
      if (!keyD) return;

      e.preventDefault();

      setOutline((prev) => !prev);
    };
    window.addEventListener("keydown", handleOutline);

    return () => {
      window.removeEventListener("keydown", handleOutline);
    };
  }, []);

  /* useEffect(() => {
		if (!informed) {
			informed = true
			console.info(
				'Presioná las teclas [ Shift + D ] para ver el contorno de todos los elementos.',
			)
		}
	}, []) */

  return { outline, setOutline };
}
