import Image from "next/image";
import type { ReactNode } from "react";
import { cx } from "@/components/ui";

/**
 * Kerangka laman bentang penuh (keputusan #120, #121): bagian-bagian selebar layar
 * dengan isi di wadah tengah, seperti beranda. Dipakai laman publik lain
 * (seminar, kelas, toko, Amal Club).
 */

export const wadah = "mx-auto w-full max-w-6xl px-5 sm:px-8";
export const kicker = "font-display text-xs tracking-[0.12em] uppercase sm:text-sm";
export const tombolBesar = "min-h-13 px-6 text-base";

export function HalamanPenuh({ children }: { children: ReactNode }) {
  return <div className="halaman-penuh font-sans">{children}</div>;
}

type Nada = "sage" | "perak" | "hutan" | "arang";
const nada: Record<Nada, string> = {
  sage: "bg-sage text-arang",
  perak: "bg-perak text-arang",
  hutan: "bg-hutan text-sage",
  arang: "bg-arang text-sage",
};

/** Bagian selebar layar. `pola` menambah tekstur huruf Arab (terang/gelap mengikuti nada). */
export function Bagian({
  tone = "sage",
  pola = false,
  className,
  innerClassName,
  children,
  ...p
}: {
  tone?: Nada;
  pola?: boolean;
  className?: string;
  innerClassName?: string;
  children: ReactNode;
  "aria-label"?: string;
  "aria-labelledby"?: string;
  id?: string;
}) {
  const gelap = tone === "hutan" || tone === "arang";
  return (
    <section
      className={cx(
        nada[tone],
        pola && "relative overflow-hidden",
        pola && (gelap ? "bg-pola-gelap" : "bg-pola-terang"),
        className,
      )}
      {...p}
    >
      <div className={cx(wadah, pola && "relative", "py-12 sm:py-20", innerClassName)}>{children}</div>
    </section>
  );
}

/**
 * Pembuka laman: arang dengan tekstur huruf Arab dan kaligrafi kuas, judul Lexend besar.
 * `aside` tampil di kanan pada layar lebar (mis. gambar acara dalam bingkai kertas).
 */
export function HeroHalaman({
  atas,
  label,
  title,
  tekan,
  lede,
  children,
  aside,
  kaligrafi = true,
}: {
  atas?: ReactNode;
  label?: ReactNode;
  title: ReactNode;
  tekan?: ReactNode;
  lede?: ReactNode;
  children?: ReactNode;
  aside?: ReactNode;
  kaligrafi?: boolean;
}) {
  return (
    <section className="bg-hero relative overflow-hidden text-sage">
      {kaligrafi && !aside && (
        <Image
          src="/gambar/merek/kaligrafi-putih.png"
          alt=""
          aria-hidden
          width={328}
          height={228}
          priority
          className="pointer-events-none kaligrafi-lembut absolute -right-16 bottom-0 w-64 opacity-20 select-none sm:w-96 md:top-6 md:bottom-auto md:w-[34rem] md:max-w-[50%] md:opacity-70"
        />
      )}
      <div className={cx(wadah, "relative flex flex-wrap items-center gap-10 pt-10 pb-12 sm:pt-16 sm:pb-20")}>
        <div className="flex min-w-0 flex-[999_1_420px] flex-col gap-5">
          {atas}
          {label && <span className={`${kicker} text-kabut`}>{label}</span>}
          <h1 className="font-display max-w-3xl text-4xl leading-[1.05] font-medium sm:text-6xl">
            {title}
            {tekan && (
              <>
                {" "}
                <em className="font-bold">{tekan}</em>
              </>
            )}
          </h1>
          {lede && <div className="max-w-xl text-base leading-relaxed text-kabut sm:text-lg">{lede}</div>}
          {children}
        </div>
        {aside && <div className="flex min-w-0 flex-[1_1_280px] justify-center">{aside}</div>}
      </div>
    </section>
  );
}

/** Gambar acara di bingkai kertas miring, seperti kartu "save the date" di beranda. */
export function BingkaiKertas({ imageId }: { imageId: string | null }) {
  return (
    <div className="w-full max-w-[20rem] -rotate-2 bg-kertas p-3.5 pb-10 shadow-[0_24px_48px_rgba(0,0,0,0.35)]">
      {imageId ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={`/api/gambar/${imageId}`} alt="" className="aspect-[4/5] w-full object-cover" />
      ) : (
        <div className="relative aspect-[4/5] w-full overflow-hidden bg-[#e4dcc2]">
          <Image
            src="/gambar/merek/kaligrafi-hitam.png"
            alt=""
            aria-hidden
            fill
            sizes="320px"
            className="object-cover opacity-80"
          />
        </div>
      )}
    </div>
  );
}

/** Baris keterangan acara (pembicara, tanggal, tempat) di latar gelap. */
export function KeteranganGelap({ items }: { items: { label: ReactNode; value: ReactNode }[] }) {
  return (
    <dl className="grid grid-cols-1 gap-5 border-y border-sage/15 py-6 sm:grid-cols-3">
      {items.map((it, i) => (
        <div key={i} className="flex flex-col gap-1">
          <dt className="text-sm text-[#9fa99c]">{it.label}</dt>
          <dd className="font-display">{it.value}</dd>
        </div>
      ))}
    </dl>
  );
}
