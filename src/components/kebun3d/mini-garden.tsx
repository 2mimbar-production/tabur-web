"use client";

import dynamic from "next/dynamic";
import { useEffect, useState } from "react";
import type { TreeView } from "@/features/kebun/service";
import { k } from "@/content/kamus";

const GardenCanvas = dynamic(() => import("./scene"), { ssr: false });

/** Pratinjau kebun 3D di beranda (tanpa interaksi). */
export function MiniGarden({
  name,
  cols,
  rows,
  trees,
}: {
  name: string;
  cols: number;
  rows: number;
  trees: TreeView[];
}) {
  const [ok, setOk] = useState<boolean | null>(null);
  const [reduce, setReduce] = useState(false);
  useEffect(() => {
    const c = document.createElement("canvas");
    // eslint-disable-next-line react-hooks/set-state-in-effect -- deteksi kemampuan peramban
    setOk(!!(c.getContext("webgl2") || c.getContext("webgl")));
    setReduce(matchMedia("(prefers-reduced-motion: reduce)").matches);
  }, []);
  return (
    <div className="relative aspect-[4/3] w-full overflow-hidden rounded-[24px] bg-[#cfe9f7]">
      {ok ? (
        <div className="pointer-events-none absolute inset-0">
          <GardenCanvas
            name={name}
            cols={cols}
            rows={rows}
            trees={trees}
            selectedId={null}
            onSelect={() => {}}
            asleep={false}
            wake={false}
            growId={null}
            reduceMotion={reduce}
            interactive={false}
          />
        </div>
      ) : (
        <div className="absolute inset-0 grid place-items-center text-sm font-semibold text-ink-soft">
          {ok === null ? k.kebun.menyiapkan : k.kebun.hitung.pohon(trees.length)}
        </div>
      )}
    </div>
  );
}
