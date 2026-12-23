"use client";

type ProductImageProps = {
  src: string;
  fallback: string;
  alt: string;
  className?: string;
  loading?: "eager" | "lazy";
};

export default function ProductImage({ src, fallback, alt, className, loading }: ProductImageProps) {
  function useFallback(event: React.SyntheticEvent<HTMLImageElement>) {
    const image = event.currentTarget;
    if (image.src !== new URL(fallback, window.location.href).href) {
      image.onerror = null;
      image.src = fallback;
    }
  }

  return <img src={src || fallback} alt={alt} className={className} loading={loading} onError={useFallback} />;
}
