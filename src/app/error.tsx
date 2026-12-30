"use client";

import Link from "next/link";
import { AlertCircle, Home, RefreshCw } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export default function ErrorPage({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-background px-4 py-12">
      <div className="max-w-md w-full text-center space-y-5">
        <div className="mx-auto flex size-16 items-center justify-center rounded-2xl bg-rose-100 text-rose-600">
          <AlertCircle className="size-8" />
        </div>
        <div className="space-y-2">
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground">
            Có chút trục trặc nhỏ
          </h1>
          <p className="text-sm sm:text-base text-muted-foreground leading-relaxed">
            Trang chưa tải được lúc này. Bạn hãy thử bấm tải lại giúp nhé — dữ
            liệu của cả nhà vẫn an toàn.
          </p>
        </div>
        <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-1">
          <Button
            type="button"
            size="lg"
            onClick={() => reset()}
            className="w-full sm:w-auto h-12 px-6 text-base font-bold rounded-xl"
          >
            <RefreshCw className="size-4" />
            Thử lại
          </Button>
          <Link
            href="/"
            className={cn(
              buttonVariants({ variant: "outline", size: "lg" }),
              "w-full sm:w-auto h-12 px-6 text-base font-semibold rounded-xl bg-card"
            )}
          >
            <Home className="size-4" />
            Về trang chủ
          </Link>
        </div>
      </div>
    </div>
  );
}
