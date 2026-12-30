"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { AlertCircle, KeyRound, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { joinGoalByCodeAction } from "@/app/goals/actions";
import { useToast } from "@/components/toast-provider";

export function JoinGoalDialog({ fullWidth }: { fullWidth?: boolean }) {
  const router = useRouter();
  const toast = useToast();
  const [open, setOpen] = React.useState(false);
  const [code, setCode] = React.useState("");
  const [submitting, setSubmitting] = React.useState(false);
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setErrorMessage(null);

    const result = await joinGoalByCodeAction({ code });

    setSubmitting(false);

    if (result.status === "error") {
      const msg =
        result.fieldErrors?.code ??
        result.message ??
        "Mã mời chưa đúng. Bạn kiểm tra lại giúp nhé.";
      setErrorMessage(msg);
      toast.error(msg);
      return;
    }

    toast.success("Đã vào quỹ thành công!");
    setOpen(false);
    setCode("");
    if (result.data?.goalId) {
      router.push(`/goals/${result.data.goalId}`);
    } else {
      router.refresh();
    }
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        setOpen(nextOpen);
        if (!nextOpen) {
          setErrorMessage(null);
        }
      }}
    >
      <DialogTrigger
        render={
          <Button
            variant="outline"
            size="lg"
            className={
              fullWidth
                ? "w-full h-12 px-3 sm:px-5 bg-card text-sm sm:text-base font-bold rounded-xl"
                : "h-12 px-5 bg-card text-base font-bold rounded-xl"
            }
          />
        }
      >
        <KeyRound className="size-5" />
        Nhập mã vào quỹ
      </DialogTrigger>

      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="text-lg">Nhập mã vào quỹ</DialogTitle>
          <DialogDescription>
            Điền mã mời người nhà gửi cho bạn để xem và cùng góp vào quỹ.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          {errorMessage && (
            <div className="rounded-xl border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive flex items-start gap-2">
              <AlertCircle className="size-4 shrink-0 mt-0.5" />
              <span>{errorMessage}</span>
            </div>
          )}

          <div className="space-y-1.5">
            <Label htmlFor="invite-code" className="text-sm font-semibold">
              Mã mời
            </Label>
            <Input
              id="invite-code"
              required
              autoComplete="off"
              placeholder="Ví dụ: A7K9P2M4"
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase())}
              className="h-12 font-mono text-lg font-bold tracking-widest uppercase text-center"
            />
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setOpen(false)}
              disabled={submitting}
              className="h-11"
            >
              Hủy
            </Button>
            <Button
              type="submit"
              disabled={submitting}
              className="h-11 px-6 text-base font-bold"
            >
              {submitting ? (
                <>
                  <Loader2 className="size-4 animate-spin" />
                  Đang vào quỹ...
                </>
              ) : (
                "Vào quỹ ngay"
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
