import { useEffect, useRef } from "react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { HOBBIES } from "../content";

export default function OffThePitch() {
  const sectionRef = useRef<HTMLElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const counterRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    gsap.registerPlugin(ScrollTrigger);
    ScrollTrigger.config({ ignoreMobileResize: true });

    let scrollRefreshTimer: number | undefined;
    let layoutObserver: ResizeObserver | undefined;
    let bodyObserver: ResizeObserver | undefined;
    let cleanupMotion: (() => void) | undefined;

    const debouncedRefresh = () => {
      window.clearTimeout(scrollRefreshTimer);
      scrollRefreshTimer = window.setTimeout(() => {
        ScrollTrigger.refresh();
        requestAnimationFrame(() => {
          ScrollTrigger.refresh();
        });
      }, 100);
    };

    const onProjectLayoutChange = () => {
      requestAnimationFrame(() => {
        ScrollTrigger.refresh();
      });
      debouncedRefresh();
    };

    const setupMotion = () => {
      const section = sectionRef.current;
      const list = listRef.current;
      const counter = counterRef.current;
      const projectsSection = document.getElementById("match-film");
      const projectsContent = projectsSection?.querySelector<HTMLElement>(
        '[data-transition="projects-out"]',
      );
      const hobbiesContent = section?.querySelector<HTMLElement>(
        '[data-transition="hobbies-in"]',
      );
      if (!section || !list || !counter) return;

      const items = Array.from(list.children) as HTMLLIElement[];
      const lastIndex = items.length - 1;
      let previousActive = -1;

      const update = (progress: number) => {
        const position = progress * lastIndex;
        const activeIndex = Math.round(position);

        items.forEach((item, index) => {
          const distance = Math.abs(index - position);
          const emphasis = 1 - Math.min(distance, 1) * 0.8;
          item.style.opacity = String(Math.max(0.15, emphasis));
          item.style.filter = index === activeIndex ? "brightness(1.2)" : "brightness(1)";
          item.style.transform = `scale(${index === activeIndex ? 1.03 : 1})`;
        });

        if (activeIndex !== previousActive) {
          counter.textContent = `${String(activeIndex + 1).padStart(2, "0")}/${String(items.length).padStart(2, "0")}`;
          previousActive = activeIndex;
        }
      };

      update(0);
      let tween: gsap.core.Tween | undefined;
      tween = gsap.to(list, {
        y: () => -lastIndex * items[0].getBoundingClientRect().height,
        ease: "none",
        onUpdate: () => update(tween?.progress() ?? 0),
        scrollTrigger: {
          trigger: section,
          start: "top top",
          end: "bottom bottom",
          scrub: 0.3,
          invalidateOnRefresh: true,
          onToggle: (trigger) => {
            counter.style.visibility = trigger.isActive ? "visible" : "hidden";
          },
        },
      });

      const setWillChange = (element: HTMLElement | null, enabled: boolean) => {
        if (element) element.style.willChange = enabled ? "transform, opacity" : "";
      };
      if (projectsSection && projectsContent) {
        gsap.to(projectsContent, {
          x: () => (window.innerWidth < 768 ? "-8vw" : "-14vw"),
          opacity: 0.35,
          ease: "none",
          scrollTrigger: {
            trigger: projectsSection,
            start: "bottom 85%",
            end: "bottom 10%",
            scrub: 0.5,
            invalidateOnRefresh: true,
            onEnter: () => setWillChange(projectsContent, true),
            onEnterBack: () => setWillChange(projectsContent, true),
            onLeave: () => setWillChange(projectsContent, false),
            onLeaveBack: () => setWillChange(projectsContent, false),
          },
        });
      }

      if (hobbiesContent) {
        const setVisibility = (progress: number) => {
          hobbiesContent.style.visibility = progress > 0.1 ? "visible" : "hidden";
        };
        gsap.fromTo(
          hobbiesContent,
          { x: () => (window.innerWidth < 768 ? "60vw" : "100vw") },
          {
            x: 0,
            ease: "power2.out",
            scrollTrigger: {
              trigger: section,
              start: "top 95%",
              end: "top 15%",
              scrub: 0.5,
              invalidateOnRefresh: true,
              onUpdate: (trigger) => setVisibility(trigger.progress),
              onRefresh: (trigger) => setVisibility(trigger.progress),
              onEnter: () => setWillChange(hobbiesContent, true),
              onEnterBack: () => setWillChange(hobbiesContent, true),
              onLeave: () => {
                setVisibility(1);
                setWillChange(hobbiesContent, false);
              },
              onLeaveBack: () => {
                setVisibility(0);
                setWillChange(hobbiesContent, false);
              },
            },
          },
        );
      }

      if (projectsSection) {
        layoutObserver = new ResizeObserver(() => debouncedRefresh());
        layoutObserver.observe(projectsSection);
      }
      bodyObserver = new ResizeObserver(() => debouncedRefresh());
      bodyObserver.observe(document.body);

      window.addEventListener("projects-layout-change", onProjectLayoutChange);
      window.addEventListener("load", debouncedRefresh);
      document.addEventListener("DOMContentLoaded", debouncedRefresh);
      document.fonts?.ready.then(() => debouncedRefresh());

      const refreshFromImages = () => debouncedRefresh();
      document.querySelectorAll("img").forEach((img) => {
        img.addEventListener("load", refreshFromImages, { once: true });
      });

      return () => {
        window.removeEventListener("projects-layout-change", onProjectLayoutChange);
        window.removeEventListener("load", debouncedRefresh);
        document.removeEventListener("DOMContentLoaded", debouncedRefresh);
        document.querySelectorAll("img").forEach((img) => {
          img.removeEventListener("load", refreshFromImages);
        });
        layoutObserver?.disconnect();
        bodyObserver?.disconnect();
        window.clearTimeout(scrollRefreshTimer);
        if (projectsContent) projectsContent.style.willChange = "";
        if (hobbiesContent) {
          hobbiesContent.style.willChange = "";
          hobbiesContent.style.visibility = "";
        }
      };
    };

    const context = gsap.context(() => {
      if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
        cleanupMotion = setupMotion();
      }
    });

    return () => {
      cleanupMotion?.();
      context.revert();
      layoutObserver?.disconnect();
      bodyObserver?.disconnect();
      window.clearTimeout(scrollRefreshTimer);
    };
  }, []);

  return (
    <section ref={sectionRef} id="off-the-pitch" className="offpitch-section">
      <div className="offpitch-stage">
        <div className="offpitch-transition-content" data-transition="hobbies-in">
          <div className="offpitch-center">
            <span className="display offpitch-love">i love</span>
            <div className="offpitch-reel-column">
              <span className="display offpitch-reel-sizer" aria-hidden="true">
                {HOBBIES.reduce(
                  (widest, hobby) => (hobby.name.length > widest.length ? hobby.name : widest),
                  HOBBIES[0].name,
                )}
              </span>
              <ul ref={listRef} className="offpitch-list" aria-label="Hobbies">
                {HOBBIES.map((hobby, index) => (
                  <li
                    className="offpitch-item display"
                    key={hobby.name}
                    style={{
                      color: `oklch(0.78 0.2 ${130 + (100 * index) / (HOBBIES.length - 1)})`,
                    }}
                  >
                    <span>{hobby.name}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
          <span ref={counterRef} className="mono offpitch-counter" aria-live="polite" aria-atomic="true">
            01/07
          </span>
        </div>
      </div>
    </section>
  );
}
