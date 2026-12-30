"use client";

import * as React from "react";
import { Check, Loader2, Upload } from "lucide-react";
import { Label } from "@/components/ui/label";
import { useToast } from "@/components/toast-provider";
import {
  DREAM_PRESETS,
  type DreamCategory,
} from "@/lib/dreams";
import {
  ALLOWED_RECEIPT_MIME_TYPES,
  MAX_RECEIPT_SIZE_BYTES,
} from "@/lib/phase2/schemas";
import { createClient } from "@/utils/supabase/client";
import { cn } from "@/lib/utils";

interface CoverPickerProps {
  category: DreamCategory;
  coverImage: string;
  onChange: (next: {
    category: DreamCategory;
    coverImage: string;
    suggestedAmount?: number;
  }) => void;
  applySuggestedOnSelect?: boolean;
}

export function CoverPicker({
  category,
  coverImage,
  onChange,
  applySuggestedOnSelect = false,
}: CoverPickerProps) {
  const toast = useToast();
  const [uploading, setUploading] = React.useState(false);
  const fileInputRef = React.useRef<HTMLInputElement>(null);

  const isCustomCover =
    Boolean(coverImage) &&
    !DREAM_PRESETS.some((preset) => preset.coverImage === coverImage);

  const handleUploadCustomCover = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) {
      return;
    }

    if (!ALLOWED_RECEIPT_MIME_TYPES[file.type]) {
      toast.error("Chỉ hỗ trợ ảnh JPG, PNG, WEBP, GIF hoặc HEIC.");
      e.target.value = "";
      return;
    }

    if (file.size > MAX_RECEIPT_SIZE_BYTES) {
      toast.error("Ảnh bìa tối đa 5 MB. Vui lòng chọn ảnh nhẹ hơn.");
      e.target.value = "";
      return;
    }

    setUploading(true);
    try {
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) {
        toast.error("Vui lòng đăng nhập lại để tải ảnh bìa.");
        return;
      }

      const ext = ALLOWED_RECEIPT_MIME_TYPES[file.type] ?? "jpg";
      const filePath = `${user.id}/${crypto.randomUUID()}.${ext}`;

      const { error: uploadError } = await supabase.storage
        .from("goal-covers")
        .upload(filePath, file, {
          contentType: file.type,
          upsert: false,
        });

      if (uploadError) {
        toast.error(`Tải ảnh bìa thất bại: ${uploadError.message}`);
        return;
      }

      const { data: publicUrlData } = supabase.storage
        .from("goal-covers")
        .getPublicUrl(filePath);

      onChange({
        category,
        coverImage: publicUrlData.publicUrl,
      });
      toast.success("Đã tải ảnh bìa ước mơ của gia đình!");
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Chưa tải được ảnh bìa."
      );
    } finally {
      setUploading(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    }
  };

  return (
    <div className="space-y-2.5">
      <Label className="text-sm font-semibold">
        Chủ đề &amp; ảnh bìa ước mơ
      </Label>

      <div className="grid grid-cols-2 gap-2.5">
        {DREAM_PRESETS.map((preset) => {
          const isSelected = category === preset.id;
          const isActiveCover = coverImage === preset.coverImage;
          return (
            <button
              key={preset.id}
              type="button"
              onClick={() =>
                onChange({
                  category: preset.id,
                  coverImage: preset.coverImage,
                  suggestedAmount: applySuggestedOnSelect
                    ? preset.suggestedAmount
                    : undefined,
                })
              }
              className={cn(
                "group relative overflow-hidden rounded-xl border-2 text-left transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                isSelected || isActiveCover
                  ? "border-primary ring-2 ring-primary/20"
                  : "border-transparent hover:border-primary/40"
              )}
            >
              <div className="relative aspect-video w-full bg-slate-200 overflow-hidden">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={preset.coverImage}
                  alt={preset.label}
                  className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/20 to-transparent" />
                {isSelected && (
                  <span className="absolute top-2 right-2 flex size-5 items-center justify-center rounded-full bg-primary text-primary-foreground shadow">
                    <Check className="size-3.5" />
                  </span>
                )}
                <span className="absolute bottom-1.5 left-2 right-2 text-xs font-bold text-white leading-tight drop-shadow-sm">
                  {preset.label}
                </span>
              </div>
            </button>
          );
        })}
      </div>

      {/* Xem trước ảnh tự tải lên nếu có */}
      {isCustomCover && (
        <div className="relative aspect-video w-full overflow-hidden rounded-xl border-2 border-primary">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={coverImage}
            alt="Ảnh bìa gia đình tự tải lên"
            className="h-full w-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-transparent" />
          <span className="absolute bottom-2 left-3 text-xs font-bold text-white">
            Ảnh ước mơ riêng của gia đình
          </span>
        </div>
      )}

      {/* Nút tải ảnh ước mơ riêng lên bucket goal-covers */}
      <label
        className={cn(
          "flex h-10 w-full items-center justify-center gap-2 rounded-xl border border-dashed border-input bg-muted/30 px-3 text-xs sm:text-sm font-semibold text-muted-foreground hover:bg-accent hover:text-accent-foreground hover:border-primary/40 cursor-pointer transition-colors",
          uploading && "pointer-events-none opacity-60"
        )}
      >
        {uploading ? (
          <>
            <Loader2 className="size-4 animate-spin text-primary" />
            Đang tải ảnh bìa lên...
          </>
        ) : (
          <>
            <Upload className="size-4" />
            Tải ảnh ước mơ riêng (tối đa 5 MB)
          </>
        )}
        <input
          ref={fileInputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp,image/gif,image/heic"
          onChange={handleUploadCustomCover}
          className="sr-only"
        />
      </label>
    </div>
  );
}
