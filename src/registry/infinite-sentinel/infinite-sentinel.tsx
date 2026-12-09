import { useEffect, useRef } from "react";

export interface InfiniteSentinelProps {
  onVisible: () => void;
  disabled?: boolean;
  root?: Element | null;
  rootMargin?: string;
}

export function InfiniteSentinel({
  onVisible,
  disabled,
  root,
  rootMargin,
}: InfiniteSentinelProps) {
  const ref = useRef<HTMLDivElement>(null);
  const callback = useRef(onVisible);

  useEffect(() => {
    callback.current = onVisible;
  }, [onVisible]);

  useEffect(() => {
    const node = ref.current;
    if (!node || disabled || typeof IntersectionObserver === "undefined") return;

    const observer = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) callback.current();
    }, { root, rootMargin });

    observer.observe(node);
    return () => observer.disconnect();
  }, [disabled, root, rootMargin]);

  return <div aria-hidden="true" className="h-px" ref={ref} />;
}
