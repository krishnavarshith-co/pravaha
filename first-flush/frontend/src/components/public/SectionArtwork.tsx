import Image from "next/image";

/** Decorative artwork only. Interactive scenes live in the scene components. */
export function SectionArtwork({ variant = "wave" }: { variant?: "wave" | "ribbon" | "droplet" }) {
  return <div className={`section-artwork section-artwork-${variant}`} aria-hidden="true">
    <Image src={`/assets/reference/${variant === "droplet" ? "glass-droplet" : "flow-sculpture"}.webp`} alt="" fill sizes="40vw" />
  </div>;
}
