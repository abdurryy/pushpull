// View component: reserves space for an image and shows its loading, ready or fallback state.
import { useState } from "react";
import "./imageSkeleton.css";

export function ImageSkeleton(props) {
  // Remount the image state when its source changes, including when a previous URL returns.
  return <ImageSkeletonContent key={props.src} {...props} />;
}

// stillSrc is optional: a still picture the browser shows instead of src when the player asks for reduced motion,
// for example a mode's SVG instead of its looping GIF (#540). The browser picks it through <picture>, so no JavaScript.
// <source> can't carry its own text, so stillAlt describes the still and is chosen here with the same media query (#569).
function ImageSkeletonContent({ src, stillSrc, alt, stillAlt, width, height, className = "", fallback, referrerPolicy, pending = false }) {
  const [status, setStatus] = useState("loading");
  const imageState = src ? status : "error";
  const state = pending ? "loading" : imageState;
  const showsStill = stillSrc && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  async function imageLoadedACB(event) {
    // Keep the placeholder visible until the browser has pixels ready to paint.
    try {
      await event.currentTarget.decode();
      setStatus("ready");
    } catch {
      setStatus("error");
    }
  }

  function imageFailedACB() {
    setStatus("error");
  }

  return (
    <span className={`image-skeleton ${className}`} style={{ width, height }} data-state={state}>
      {state === "error" ? (fallback ?? alt) : (
        <>
          {src && <picture>
            {stillSrc && <source srcSet={stillSrc} media="(prefers-reduced-motion: reduce)" />}
            <img
              className="image-skeleton-image"
              src={src}
              alt={showsStill ? stillAlt : alt}
              referrerPolicy={referrerPolicy}
              onLoad={imageLoadedACB}
              onError={imageFailedACB}
            />
          </picture>}
          <span className="image-skeleton-placeholder" aria-hidden="true" />
        </>
      )}
    </span>
  );
}
