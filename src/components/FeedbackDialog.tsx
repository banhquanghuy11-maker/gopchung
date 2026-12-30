"use client";

import * as React from "react";
import { Loader2, MessageSquareHeart, Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { useToast } from "@/components/toast-provider";
import {
  FEEDBACK_CATEGORIES,
  FEEDBACK_CATEGORY_LABELS,
  type FeedbackCategory,
} from "@/lib/adminHelpers";
import { createClient } from "@/utils/supabase/client";

interface FeedbackDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function FeedbackDialog({ open, onOpenChange }: FeedbackDialogProps) {
  const toast = useToast();
  const [category, setCategory] = React.useState<FeedbackCategory>("FEATURE");
  const [message, setMessage] = React.useState("");
  const [submitting, setSubmitting] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = message.trim();
    if (trimmed.length < 5) {
      setError("Vui lòng nhập nội dung tối thiểu 5 ký tự.");
      return;
    }
    if (trimmed.length > 2000) {
      setError("Nội dung tối đa 2.000 ký tự.");
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) {
        setError("Vui lòng đăng nhập để gửi góp ý trực tiếp trong app.");
        return;
      }

      const pageUrl =
        typeof window !== "undefined" ? window.location.pathname : null;

      const { error: insertError } = await supabase
        .from("feedback_reports")
        .insert({
          user_id: user.id,
          category,
          message: trimmed,
          page_url: pageUrl,
        });

      if (insertError) {
        setError(`Chưa gửi được góp ý: ${insertError.message}`);
        return;
      }

      setMessage("");
      setCategory("FEATURE");
      onOpenChange(false);
      toast.success("Cảm ơn bạn đã góp ý! Huy đã nhận được thông tin.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md rounded-3xl">
        <DialogHeader>
          <DialogTitle className="text-lg flex items-center gap-2">
            <MessageSquareHeart className="size-5 text-primary" />
            Góp ý &amp; Báo lỗi
          </DialogTitle>
          <DialogDescription>
            Ý kiến của bạn giúp CoNest ngày càng dễ dùng hơn cho mọi gia đình.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          {error && (
            <p className="rounded-xl border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive">
              {error}
            </p>
          )}

          <div className="space-y-1.5">
            <Label htmlFor="fb-category" className="text-sm font-semibold">
              Loại góp ý
            </Label>
            <select
              id="fb-category"
              value={category}
              onChange={(e) => setCategory(e.target.value as FeedbackCategory)}
              className="h-11 w-full rounded-xl border border-input bg-background px-3 text-sm font-medium"
            >
              {FEEDBACK_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {FEEDBACK_CATEGORY_LABELS[cat]}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <Label htmlFor="fb-message" className="text-sm font-semibold">
                Nội dung (5–2.000 ký tự) *
              </Label>
              <span className="text-xs text-muted-foreground tabular-nums">
                {message.length}/2000
              </span>
            </div>
            <textarea
              id="fb-message"
              required
              rows={4}
              maxLength={2000}
              placeholder="Mô tả lỗi bạn gặp hoặc tính năng muốn CoNest bổ sung..."
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              className="w-full rounded-xl border border-input bg-background px-3 py-2.5 text-sm outline-none focus:ring-2 focus:ring-ring"
            />
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              disabled={submitting}
              onClick={() => onOpenChange(false)}
            >
              Hủy
            </Button>
            <Button
              type="submit"
              disabled={submitting || message.trim().length < 5}
              className="font-bold rounded-xl"
            >
              {submitting ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <>
                  <Send className="size-4" />
                  Gửi góp ý
                </>
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
