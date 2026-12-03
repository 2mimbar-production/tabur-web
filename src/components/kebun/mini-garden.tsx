"use client";

import { useEffect, useState } from "react";
import type { TreeView } from "@/features/kebun/service";
import Kebun2D from "./kebun-2d";

/** Pratinjau kebun di beranda (tanpa interaksi). */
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
  const [reduce, setReduce] = useState(false);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- preferensi hanya tersedia di klien
    setReduce(matchMedia("(prefers-reduced-motion: reduce)").matches);
  }, []);
  return (
    <div className="relative aspect-[4/3] w-full overflow-hidden rounded-[24px] bg-[#cfe9f7] p-3">
      <Kebun2D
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
  );
}
