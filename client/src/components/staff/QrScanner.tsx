import jsQR from "jsqr";
import { useEffect, useRef, useState } from "react";
import "../../styles/notifications.css";

interface Props {
  onScan: (text: string) => void;
}

export function QrScanner({ onScan }: Props) {
  const video = useRef<HTMLVideoElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const onScanRef = useRef(onScan);
  onScanRef.current = onScan;
  const [error, setError] = useState("");

  useEffect(() => {
    let stream: MediaStream | null = null;
    let frame = 0;
    let stopped = false;

    async function start() {
      try {
        const cameraStream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: "environment" },
          audio: false,
        });

        if (stopped) {
          cameraStream.getTracks().forEach((track) => track.stop());
          return;
        }

        stream = cameraStream;

        const v = video.current;
        if (!v) {
          stream.getTracks().forEach((track) => track.stop());
          return;
        }

        v.muted = true;
        v.playsInline = true;
        v.autoplay = true;
        v.srcObject = stream;

        await v.play();

        if (stopped || video.current !== v) return;

        const tick = () => {
          if (stopped) return;

          const c = canvas.current;
          const ctx = c?.getContext("2d", {
            willReadFrequently: true,
          });

          if (ctx && v.readyState === v.HAVE_ENOUGH_DATA) {
            c!.width = v.videoWidth;
            c!.height = v.videoHeight;

            ctx.drawImage(v, 0, 0, c!.width, c!.height);

            const img = ctx.getImageData(0, 0, c!.width, c!.height);
            const code = jsQR(img.data, img.width, img.height, {
              inversionAttempts: "dontInvert",
            });

            if (code?.data) {
              onScanRef.current(code.data);
              return;
            }
          }

          frame = requestAnimationFrame(tick);
        };

        tick();
      } catch (e) {
        if (stopped) return;

        console.error("MyTurn camera error:", e);
        setError(
          e instanceof Error
            ? `Camera error: ${e.name} - ${e.message}`
            : "Could not open the camera."
        );
      }
    }

    void start();

    return () => {
      stopped = true;
      cancelAnimationFrame(frame);
      stream?.getTracks().forEach((track) => track.stop());

      if (video.current) {
        video.current.srcObject = null;
      }
    };
  }, []);

  if (error) {
    return (
      <p className="small" role="alert" style={{ color: "#e5484d" }}>
        {error}
      </p>
    );
  }

  return (
    <div className="qr-scanner-inline">
      <video
        ref={video}
        className="qr-video"
        muted
        playsInline
        autoPlay
        aria-label="Camera preview for scanning a QR code"
      />

      <canvas ref={canvas} hidden />

      <p className="muted small" style={{ marginTop: 6 }}>
        Hold the student's QR code in front of the camera.
      </p>
    </div>
  );
}
