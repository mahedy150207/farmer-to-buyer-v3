"use client";

import { useState } from "react";

export default function ProductGallery({ images, name, fallback }: { images: Array<{ url: string; alt: string }>; name: string; fallback: string }) {
  const allImages = images.length ? images : [{ url: fallback, alt: name }];
  const [selected, setSelected] = useState(0);
  function useFallback(event: React.SyntheticEvent<HTMLImageElement>) {
    event.currentTarget.onerror = null;
    event.currentTarget.src = fallback;
  }
  return <div className="product-gallery">
    <div className="product-gallery-main"><img src={allImages[selected]?.url || fallback} alt={allImages[selected]?.alt ?? name} onError={useFallback} /></div>
    {allImages.length > 1 && <div className="product-gallery-thumbs">{allImages.map((image, index) => <button type="button" key={`${image.url}-${index}`} aria-label={`ছবি ${index + 1} দেখুন`} aria-pressed={selected === index} onClick={() => setSelected(index)}><img src={image.url || fallback} alt="" onError={useFallback} /></button>)}</div>}
  </div>;
}
