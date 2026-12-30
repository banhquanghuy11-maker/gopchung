export default function Loading() {
  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-background px-4">
      <div className="flex flex-col items-center gap-4">
        <div className="flex size-14 items-center justify-center rounded-2xl bg-primary text-primary-foreground shadow-md shadow-primary/25 animate-pulse">
          <svg
            width="28"
            height="28"
            viewBox="0 0 24 24"
            fill="none"
            aria-hidden="true"
          >
            <path
              d="M4 17.5L9.5 12L13.5 15.5L20 8.5"
              stroke="currentColor"
              strokeWidth="2.4"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <path
              d="M15.5 8.5H20V13"
              stroke="currentColor"
              strokeWidth="2.4"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <circle cx="9.5" cy="12" r="1.5" fill="currentColor" />
          </svg>
        </div>
        <div className="text-center space-y-1">
          <p className="text-base font-bold text-foreground">Đang tải...</p>
          <p className="text-xs text-muted-foreground">
            Bạn chờ một chút nhé
          </p>
        </div>
      </div>
    </div>
  );
}
