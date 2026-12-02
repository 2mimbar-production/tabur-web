"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { k } from "@/content/kamus";
import { checkInAction } from "@/features/tiket/actions";
import { Button, Input, Notice } from "@/components/ui";

type Detector = { detect: (src: CanvasImageSource) => Promise<{ rawValue: string }[]> };

/** Check-in: ketik kode atau scan QR dengan kamera (BarcodeDetector bila tersedia). */
export function CheckinForm() {
  const [state, action, pending] = useActionState(checkInAction, null);
  const [code, setCode] = useState("");
  const [scanning, setScanning] = useState(false);
  const [unsupported, setUnsupported] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (!scanning) return;
    const W = window as unknown as { BarcodeDetector?: new (o: { formats: string[] }) => Detector };
    if (!W.BarcodeDetector) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- fitur peramban hanya bisa dicek di klien
      setUnsupported(true);
      setScanning(false);
      return;
    }
    const detector = new W.BarcodeDetector({ formats: ["qr_code"] });
    let stream: MediaStream | null = null;
    let raf = 0;
    let stop = false;
    navigator.mediaDevices
      .getUserMedia({ video: { facingMode: "environment" } })
      .then(async (s) => {
        stream = s;
        if (!videoRef.current) return;
        videoRef.current.srcObject = s;
        await videoRef.current.play();
        const tick = async () => {
          if (stop || !videoRef.current) return;
          const found = await detector.detect(videoRef.current).catch(() => []);
          if (found[0]?.rawValue) {
            setCode(found[0].rawValue);
            setScanning(false);
            setTimeout(() => formRef.current?.requestSubmit(), 50);
            return;
          }
          raf = requestAnimationFrame(tick);
        };
        tick();
      })
      .catch(() => {
        setUnsupported(true);
        setScanning(false);
      });
    return () => {
      stop = true;
      cancelAnimationFrame(raf);
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, [scanning]);

  return (
    <div className="space-y-3">
      <form ref={formRef} action={action} className="flex flex-col gap-2 sm:flex-row">
        <label htmlFor="kode" className="sr-only">
          {k.host.checkin.kode}
        </label>
        <Input
          id="kode"
          name="code"
          value={code}
          onChange={(e) => setCode(e.target.value.toUpperCase())}
          placeholder="TBR-XXXXXX"
          autoComplete="off"
          className="font-mono uppercase"
        />
        <Button disabled={pending || !code.trim()}>{k.host.checkin.tombol}</Button>
        <Button type="button" variant="secondary" onClick={() => setScanning((s) => !s)}>
          {scanning ? k.host.checkin.berhentiScan : k.host.checkin.scan}
        </Button>
      </form>
      {scanning && (
        <video
          ref={videoRef}
          className="w-full max-w-sm rounded-2xl bg-black"
          muted
          playsInline
          aria-label={k.host.checkin.scan}
        />
      )}
      {unsupported && <Notice>{k.host.checkin.scanTidakDidukung}</Notice>}
      {state?.ok && <Notice tone="mint">{state.ok}</Notice>}
      {state?.error && <Notice tone="red">{state.error}</Notice>}
    </div>
  );
}
