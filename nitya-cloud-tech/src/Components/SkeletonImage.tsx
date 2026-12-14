"use client";

import React, { useEffect, useRef, useState } from "react";

type SkeletonImageProps = Omit<React.ImgHTMLAttributes<HTMLImageElement>, "onLoad"> & {
  wrapperClassName?: string;
  skeletonClassName?: string;
};

export default function SkeletonImage({
  src,
  alt = "",
  className = "",
  wrapperClassName = "relative overflow-hidden",
  skeletonClassName = "",
  loading = "lazy",
  decoding = "async",
  ...rest
}: SkeletonImageProps) {
  const imgRef = useRef<HTMLImageElement>(null);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    const el = imgRef.current;
    if (el && el.complete && el.naturalWidth > 0) {
      const id = requestAnimationFrame(() => setLoaded(true));
      return () => cancelAnimationFrame(id);
    }
  }, [src]);

  return (
    <div className={wrapperClassName}>
      {!loaded && (
        <div
          aria-hidden="true"
          className={`skeleton-shimmer absolute inset-0 z-10 ${skeletonClassName}`}
        />
      )}
      <img
        ref={imgRef}
        src={src}
        alt={alt}
        onLoad={() => setLoaded(true)}
        onError={() => setLoaded(true)}
        className={`${className} transition-opacity duration-300 ${
          loaded ? "opacity-100" : "opacity-0"
        }`}
        loading={loading}
        decoding={decoding}
        {...rest}
      />
    </div>
  );
}
