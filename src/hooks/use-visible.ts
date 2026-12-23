import { useEffect, useRef, useState } from "react";

/** True from the moment an element first comes near the screen. */
export function useVisible<T extends Element>(margin = "200px") {
  const ref = useRef<T>(null);
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    if (visible || !ref.current) return;
    const observer = new IntersectionObserver(([entry]) => entry.isIntersecting && setVisible(true), { rootMargin: margin });
    observer.observe(ref.current);
    return () => observer.disconnect();
  }, [visible, margin]);
  return [ref, visible] as const;
}
