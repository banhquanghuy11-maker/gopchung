"use client";

import * as React from "react";
import { Mail, MessageSquareHeart } from "lucide-react";
import { FeedbackDialog } from "@/components/FeedbackDialog";
import { Button, buttonVariants } from "@/components/ui/button";
import { createClient } from "@/utils/supabase/client";
import { cn } from "@/lib/utils";

export function AboutFeedbackAction({ mailtoHref }: { mailtoHref: string }) {
  const [loggedIn, setLoggedIn] = React.useState(false);
  const [open, setOpen] = React.useState(false);

  React.useEffect(() => {
    let cancelled = false;
    const check = async () => {
      try {
        const supabase = createClient();
        const {
          data: { user },
        } = await supabase.auth.getUser();
        if (!cancelled) {
          setLoggedIn(Boolean(user));
        }
      } catch {
        // Fallback mailto nếu chưa đăng nhập
      }
    };
    void check();
    return () => {
      cancelled = true;
    };
  }, []);

  if (loggedIn) {
    return (
      <>
        <Button
          type="button"
          size="sm"
          onClick={() => setOpen(true)}
          className="h-10 rounded-xl px-4 font-semibold"
        >
          <MessageSquareHeart className="size-4" />
          Góp ý / Báo lỗi
        </Button>
        <FeedbackDialog open={open} onOpenChange={setOpen} />
      </>
    );
  }

  return (
    <a
      href={mailtoHref}
      className={cn(
        buttonVariants({ variant: "default", size: "sm" }),
        "h-10 rounded-xl px-4 font-semibold"
      )}
    >
      <Mail className="size-4" />
      Gửi góp ý qua email
    </a>
  );
}
