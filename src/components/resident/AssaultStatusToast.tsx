import type { AlertStatus } from "./types";

type AssaultStatusToastProps = {
  status: AlertStatus;
  onDismiss: () => void;
};

export default function AssaultStatusToast({ status, onDismiss }: AssaultStatusToastProps) {
  if (!status.type) {
    return null;
  }

  return (
    <div className="fixed inset-x-0 bottom-5 z-[9999] flex justify-center px-4">
      <div
        role="status"
        aria-live="polite"
        className={`w-full max-w-md rounded-2xl border p-4 shadow-2xl animate-in slide-in-from-bottom-5 duration-300 ${
          status.type === "success"
            ? "border-green-200 bg-white"
            : status.type === "error"
              ? "border-red-200 bg-white"
              : status.type === "partial"
                ? "border-amber-200 bg-white"
                : "border-blue-200 bg-white"
        }`}
      >
        <div className="flex items-start gap-3">
          <div
            className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full ${
              status.type === "success"
                ? "bg-green-100 text-green-600"
                : status.type === "error"
                  ? "bg-red-100 text-red-600"
                  : status.type === "partial"
                    ? "bg-amber-100 text-amber-700"
                    : "bg-blue-100 text-blue-600"
            }`}
          >
            {status.type === "loading" ? (
              <div className="h-6 w-6 animate-spin rounded-full border-[3px] border-blue-600 border-t-transparent" />
            ) : status.type === "success" ? (
              <svg
                className="h-6 w-6"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.5"
                viewBox="0 0 24 24"
              >
                <path strokeLinecap="round" strokeLinejoin="round" d="M5 12l4 4L19 6" />
              </svg>
            ) : (
              <svg
                className="h-6 w-6"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M12 9v4m0 4h.01M10.3 3.86L1.82 18a2 2 0 001.7 3h16.96a2 2 0 001.7-3L13.7 3.86a2 2 0 00-3.4 0z"
                />
              </svg>
            )}
          </div>

          <div className="min-w-0 flex-1">
            <h3
              className={`font-bold ${
                status.type === "success"
                  ? "text-green-700"
                  : status.type === "error"
                    ? "text-red-700"
                    : status.type === "partial"
                      ? "text-amber-800"
                      : "text-blue-700"
              }`}
            >
              {status.title ||
                (status.type === "loading"
                  ? "A enviar alerta"
                  : status.type === "success"
                    ? "Alerta enviado"
                    : status.type === "partial"
                      ? "Alerta parcialmente enviado"
                      : "Falha no envio")}
            </h3>
            <p className="mt-1 text-sm leading-relaxed text-gray-600">{status.message}</p>
            {status.type === "loading" && (
              <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-blue-100">
                <div className="h-full w-1/2 animate-pulse rounded-full bg-blue-600" />
              </div>
            )}
          </div>

          {status.type !== "loading" && (
            <button
              type="button"
              onClick={onDismiss}
              className="rounded-full p-1 text-gray-400 transition hover:bg-gray-100 hover:text-gray-700"
              aria-label="Fechar notificação"
            >
              <svg
                className="h-5 w-5"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                viewBox="0 0 24 24"
              >
                <path strokeLinecap="round" strokeLinejoin="round" d="M6 6l12 12M18 6L6 18" />
              </svg>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
