import type { ReactNode } from "react";

/** Kebun tampil selebar layar di antara header dan bilah bawah. */
export function GardenFrame({ children }: { children: ReactNode }) {
  return (
    <div className="relative left-1/2 -mt-6 h-[calc(100dvh-11rem)] min-h-[520px] w-screen -translate-x-1/2 md:h-[calc(100dvh-7.5rem)]">
      {children}
    </div>
  );
}
