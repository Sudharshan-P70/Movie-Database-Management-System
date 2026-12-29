import { useEffect, useRef, useState } from "react";

// A sideways-scrolling shelf. Arrows appear only when there is more to see.
export default function Row({ title, children }) {
  const list = useRef();
  const [overflows, setOverflows] = useState(false);

  useEffect(() => {
    const check = () => setOverflows(list.current.scrollWidth > list.current.clientWidth + 1);
    check();
    const observer = new ResizeObserver(check);
    observer.observe(list.current);
    return () => observer.disconnect();
  }, [children]);

  const move = (direction) => list.current.scrollBy({ left: direction * list.current.clientWidth * 0.8, behavior: "smooth" });

  return (
    <section className="shelf">
      <h2>{title}</h2>
      <div className="shelf-body">
        {overflows && <button className="arrow left" aria-label={`Scroll ${title} back`} onClick={() => move(-1)}>‹</button>}
        <ul ref={list}>{children}</ul>
        {overflows && <button className="arrow right" aria-label={`Scroll ${title} forward`} onClick={() => move(1)}>›</button>}
      </div>
    </section>
  );
}
