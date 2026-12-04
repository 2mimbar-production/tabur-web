"use client";

/**
 * Memilih tampilan kebun: 3D low poly bila WebGL tersedia (dimuat malas, tanpa SSR,
 * supaya bundel three.js tidak ikut halaman lain), selain itu grid isometrik 2D.
 */
import dynamic from "next/dynamic";
import { useEffect, useState } from "react";
import Kebun2D, { type KebunProps } from "./kebun-2d";
import { k } from "@/content/kamus";

const Kebun3D = dynamic(() => import("./3d/kebun-3d"), {
  ssr: false,
  loading: () => <Memuat />,
});

function Memuat() {
  return (
    <div role="status" className="grid h-full w-full place-items-center text-sm font-semibold text-green-700/70">
      {k.kebun.menyiapkan}
    </div>
  );
}

function webglOk() {
  try {
    const c = document.createElement("canvas");
    return !!(c.getContext("webgl2") || c.getContext("webgl"));
  } catch {
    return false;
  }
}

export function TampilanKebun(p: KebunProps) {
  const [mode, setMode] = useState<"cek" | "3d" | "2d">("cek");
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- WebGL hanya bisa dicek di klien
    setMode(webglOk() ? "3d" : "2d");
  }, []);
  if (mode === "cek") return <Memuat />;
  return mode === "3d" ? <Kebun3D {...p} /> : <Kebun2D {...p} />;
}
