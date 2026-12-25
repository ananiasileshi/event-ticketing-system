import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { prepareZXingModule, Scanner, type IScannerError } from "@yudiel/react-qr-scanner";
import { Ban, Camera, CameraOff, CircleCheck, CircleX, RefreshCw, ScanLine, TriangleAlert, X } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useParams } from "react-router";
import { toast } from "sonner";
// The decoder ships with the scanner library. Serving it ourselves means
// scanning does not depend on a public CDN being reachable at the venue.
import decoderUrl from "zxing-wasm/reader/zxing_reader.wasm?url";
import { checkIn, listStaffEvents } from "../../api/checkin";
import { errorMessage } from "../../api/client";
import { PageHeader } from "../../components/layout/PageHeader";
import { Button, buttonClass } from "../../components/ui/Button";
import { Card } from "../../components/ui/Card";
import { EmptyState } from "../../components/ui/EmptyState";
import { ErrorState } from "../../components/ui/ErrorState";
import { Input } from "../../components/ui/Input";
import { SkeletonCheckIn } from "../../components/ui/Skeleton";
import { formatDateTime, hasEnded, normalizeCode } from "../../lib/format";
import type { CheckInResult, RefusalReason, StaffEvent } from "../../types";

prepareZXingModule({
  overrides: {
    locateFile: (path: string, prefix: string) => (path.endsWith(".wasm") ? decoderUrl : prefix + path),
  },
});

const reasons: Record<RefusalReason, string> = {
  ALREADY_USED: "Already used",
  NOT_FOUND: "Code not found",
  WRONG_EVENT: "Wrong event",
  EVENT_ENDED: "Event ended",
};

/** A scanned QR code is ignored until it has been out of view for this long. */
const SAME_SCAN_MS = 5000;

/** The library's default demands at least 640x640, which many webcams cannot do. */
const CAMERA: MediaTrackConstraints = { facingMode: "environment", width: { ideal: 1280 }, height: { ideal: 720 } };

const cameraProblems: Partial<Record<IScannerError["kind"], string>> = {
  "permission-denied": "Camera access was denied. Allow it in your browser's site settings, then try again.",
  "no-camera": "No camera was found on this device.",
  "in-use": "The camera is being used by another app. Close it, then try again.",
  "insecure-context": "Browsers only allow the camera on HTTPS or localhost.",
  unsupported: "This browser does not support camera scanning.",
};

export default function CheckIn() {
  const eventId = Number(useParams().id);
  const events = useQuery({ queryKey: ["staff", "events"], queryFn: listStaffEvents });
  const back = <Link to="/staff" className={buttonClass("secondary")}>Your events</Link>;

  if (events.isPending) return <SkeletonCheckIn />;
  if (!events.data) return <ErrorState error={events.error} onRetry={() => void events.refetch()} />;

  const event = events.data.find((item) => item.id === eventId);
  if (!event) {
    return <EmptyState icon={Ban} title="You are not assigned to this event" description="Ask the organizer to add you." action={back} />;
  }

  return (
    <div className="mx-auto max-w-md">
      <PageHeader
        title={event.title}
        back={{ to: "/staff", label: "Your events" }}
        description={
          <>
            {formatDateTime(event.starts_at)}
            <CheckedInProgress event={event} />
          </>
        }
      />
      <Desk key={event.id} eventId={event.id} />
    </div>
  );
}

/**
 * Lives on the existing count line in the header, so refreshing the count
 * never changes the header height or moves the ADMIT/REFUSE panel below it.
 */
function CheckedInProgress({ event }: { event: StaffEvent }) {
  const checkedIn = event.checked_in;
  const ticketsSold = event.tickets_sold;
  return (
    <span className="flex items-center gap-3">
      <span className="min-w-0 tabular-nums">
        Checked in {checkedIn} of {ticketsSold} tickets sold
        {hasEnded(event) && " · This event has ended"}
      </span>
      <progress
        aria-label="Tickets checked in"
        aria-valuetext={`Checked in ${checkedIn} of ${ticketsSold} tickets sold`}
        value={ticketsSold > 0 ? Math.min(checkedIn, ticketsSold) : 0}
        max={ticketsSold || 1}
        className="block h-1.5 min-w-12 flex-1 appearance-none overflow-hidden rounded-control bg-line [&::-moz-progress-bar]:bg-navy [&::-webkit-progress-bar]:bg-line [&::-webkit-progress-value]:bg-navy"
      />
    </span>
  );
}

function Desk({ eventId }: { eventId: number }) {
  const queryClient = useQueryClient();
  const [code, setCode] = useState("");
  const [fieldError, setFieldError] = useState("");
  const [result, setResult] = useState<CheckInResult | null>(null);
  const [failed, setFailed] = useState<{ code: string; message: string } | null>(null);
  const [camera, setCamera] = useState(false);
  const [cameraError, setCameraError] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);
  const nextRef = useRef<HTMLButtonElement>(null);
  // Refs, not state: two camera frames can arrive before React re-renders.
  const busy = useRef(false);
  const lastScan = useRef({ code: "", at: 0 });

  const scan = useMutation({
    mutationFn: (value: string) => checkIn(eventId, value),
    onSuccess: (data) => {
      setResult(data);
      if (data.result === "ADMITTED") {
        toast.success("Admitted");
        navigator.vibrate?.(100);
      } else {
        toast.error(`Refused: ${reasons[data.reason!]}`);
        navigator.vibrate?.([100, 80, 100]);
      }
    },
    onError: (error, value) => {
      setFailed({ code: value, message: errorMessage(error) });
      toast.error("The ticket was not checked.");
    },
    onSettled: (_data, _error, value) => {
      busy.current = false;
      lastScan.current = { code: value, at: Date.now() };
      // Refresh the counts after every check-in attempt. The result is already
      // on screen and must never wait for this request.
      void queryClient.invalidateQueries({ queryKey: ["staff", "events"] });
    },
  });

  const submit = useCallback(
    (raw: string) => {
      const value = normalizeCode(raw);
      if (!value || busy.current) return;
      busy.current = true;
      setResult(null); // Never leave the previous ADMIT on screen.
      setFailed(null);
      setFieldError("");
      setCode("");
      scan.mutate(value.slice(0, 64));
    },
    [scan.mutate],
  );

  const showingOutcome = result !== null || failed !== null;

  // Manual entry: ready for the next code. Camera: focus "Scan next" instead,
  // so the phone keyboard does not cover the screen.
  useEffect(() => {
    if (camera) nextRef.current?.focus();
    else inputRef.current?.focus();
  }, [camera, showingOutcome]);

  function next() {
    setResult(null);
    setFailed(null);
    setFieldError("");
    setCode("");
    lastScan.current.at = Date.now();
    if (!camera) inputRef.current?.focus();
  }

  function toggleCamera() {
    setCameraError("");
    if (camera) return setCamera(false);
    if (!window.isSecureContext) return setCameraError(cameraProblems["insecure-context"]!);
    if (!navigator.mediaDevices?.getUserMedia) return setCameraError(cameraProblems.unsupported!);
    next();
    setCamera(true);
  }

  return (
    <div className="space-y-4">
      {/* Always present, so screen readers announce each new result. */}
      <div aria-live="assertive" aria-atomic="true">
        {scan.isPending && (
          <Card className="text-center font-medium">Checking ticket…</Card>
        )}
        {result && <ResultPanel result={result} />}
        {failed && (
          <div className="rounded-panel border-4 border-warning bg-surface p-6 text-center">
            <TriangleAlert aria-hidden className="mx-auto size-12 text-warning" />
            <p className="mt-2 text-3xl font-semibold text-warning">NOT CHECKED</p>
            <p className="mt-1 text-sm">{failed.message}</p>
            <p className="mt-1 text-sm font-medium">Do not admit until you get a result.</p>
            <Button variant="secondary" className="mt-4 min-h-12 w-full" onClick={() => submit(failed.code)}>
              <RefreshCw aria-hidden className="size-4" /> Check again
            </Button>
          </div>
        )}
      </div>

      {showingOutcome && (
        <Button ref={nextRef} variant="secondary" className="min-h-12 w-full text-base" onClick={next}>
          {camera ? <ScanLine aria-hidden className="size-4" /> : <X aria-hidden className="size-4" />}
          {camera ? "Scan next ticket" : "Clear result"}
        </Button>
      )}

      {camera && (
        <div className={`overflow-hidden rounded-panel border border-line bg-ink ${showingOutcome ? "hidden" : ""}`}>
          <Scanner
            formats={["qr_code"]}
            constraints={CAMERA}
            paused={showingOutcome || scan.isPending}
            allowMultiple
            scanDelay={500}
            onScan={(codes) => {
              const value = normalizeCode(codes[0]?.rawValue ?? "");
              const repeat = value === lastScan.current.code && Date.now() - lastScan.current.at < SAME_SCAN_MS;
              // While the same code stays in view, keep pushing the window forward.
              if (repeat) lastScan.current.at = Date.now();
              else if (value && !showingOutcome) submit(value);
            }}
            onError={(error) => {
              setCameraError(cameraProblems[error.kind] ?? "The camera could not be started.");
              setCamera(false);
            }}
          />
        </div>
      )}

      {cameraError && (
        <p role="alert" className="rounded-panel border border-warning bg-surface p-4 text-sm text-warning">
          <strong>Camera unavailable.</strong> {cameraError} You can still type the code below.
        </p>
      )}

      <Card>
        <form
          noValidate
          onSubmit={(event) => {
            event.preventDefault();
            if (!normalizeCode(code) && !busy.current) setFieldError("Enter the code printed on the ticket.");
            else submit(code);
          }}
          className="space-y-4"
        >
          <Input
            ref={inputRef}
            label="Ticket code"
            value={code}
            onChange={(event) => {
              setCode(event.target.value);
              setFieldError("");
            }}
            placeholder="XXXX-XXXX-XXXX"
            autoCapitalize="characters"
            autoComplete="off"
            autoCorrect="off"
            spellCheck={false}
            enterKeyHint="go"
            maxLength={32}
            error={fieldError}
            className="h-14 font-mono !text-xl font-semibold uppercase"
          />
          <Button type="submit" loading={scan.isPending} className="min-h-12 w-full text-base">
            <ScanLine aria-hidden className="size-4" /> Check ticket
          </Button>
        </form>
      </Card>

      <Button variant="secondary" className="min-h-12 w-full" onClick={toggleCamera}>
        {camera ? <CameraOff aria-hidden className="size-4" /> : <Camera aria-hidden className="size-4" />}
        {camera ? "Close camera" : "Scan with camera"}
      </Button>
    </div>
  );
}

/** Icon, word, border and text all say the same thing: colour is only extra. */
function ResultPanel({ result }: { result: CheckInResult }) {
  const admitted = result.result === "ADMITTED";
  const Icon = admitted ? CircleCheck : CircleX;
  return (
    <div className={`rounded-panel border-4 p-4 text-center text-white sm:p-6 ${admitted ? "border-success bg-success" : "border-danger bg-danger"}`}>
      <Icon aria-hidden className="mx-auto size-12 sm:size-16" />
      <p className="mt-1 text-4xl font-semibold tracking-wide sm:mt-2 sm:text-5xl">{admitted ? "ADMIT" : "REFUSE"}</p>
      {result.reason && <p className="mt-2 text-lg font-semibold sm:text-xl">{reasons[result.reason]}</p>}
      <p className="mt-1">{result.message}</p>
      {result.reason === "ALREADY_USED" && result.checked_in_at && (
        <p className="mt-1 font-medium">First checked in {formatDateTime(result.checked_in_at)}.</p>
      )}
      {result.holder_name && <p className="mt-3 text-base break-words sm:mt-4 sm:text-lg">{result.holder_name}</p>}
      {result.code && <p className="font-mono text-sm">{result.code}</p>}
    </div>
  );
}
