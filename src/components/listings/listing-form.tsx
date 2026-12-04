"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Check, ImagePlus, Trash2 } from "lucide-react";
import {
  CLOTHING_CATEGORIES,
  CLOTHING_CONDITIONS,
  MAX_ITEM_IMAGES,
  SIZES_BY_CATEGORY,
  STYLE_TAGS,
} from "@/lib/constants";
import {
  clothingItemSchema,
  validateImageFile,
} from "@/lib/validation";
import { createClient } from "@/lib/supabase/client";
import { getSupabaseConfig } from "@/lib/supabase/config";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";
import type { ClothingCategory, ClothingItemWithRelations } from "@/types/database";

type ListingFormValues = z.input<typeof clothingItemSchema>;

interface ExistingImage {
  id: string;
  storage_path: string;
  public_url: string;
  sort_order: number;
}

interface PendingImage {
  file: File;
  previewUrl: string;
}

interface ListingFormProps {
  userId: string;
  defaultCity?: string | null;
  defaultRegion?: string | null;
  item?: ClothingItemWithRelations;
}

export function ListingForm({
  userId,
  defaultCity,
  defaultRegion,
  item,
}: ListingFormProps) {
  const router = useRouter();
  const isEditing = Boolean(item);
  const isLocked =
    item?.availability_status === "reserved" || item?.availability_status === "exchanged";

  const [existingImages, setExistingImages] = useState<ExistingImage[]>(
    item?.images ? [...item.images].sort((a, b) => a.sort_order - b.sort_order) : []
  );
  const [removedImageIds, setRemovedImageIds] = useState<ExistingImage[]>([]);
  const [pendingImages, setPendingImages] = useState<PendingImage[]>([]);
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<ListingFormValues>({
    resolver: zodResolver(clothingItemSchema),
    defaultValues: {
      title: item?.title ?? "",
      description: item?.description ?? "",
      category: item?.category ?? "tops",
      size: item?.size ?? "M",
      condition: item?.condition ?? "gently_worn",
      brand: item?.brand ?? "",
      style_tags: item?.style_tags ?? [],
      city: item?.city ?? defaultCity ?? "",
      region: item?.region ?? defaultRegion ?? "",
      availability_status:
        item?.availability_status === "unavailable" ? "unavailable" : "available",
    },
  });

  const selectedCategory = (watch("category") ?? "tops") as ClothingCategory;
  const selectedStyles = watch("style_tags") ?? [];
  const totalImages = existingImages.length + pendingImages.length;

  function toggleStyle(tag: string) {
    if (selectedStyles.includes(tag)) {
      setValue(
        "style_tags",
        selectedStyles.filter((t) => t !== tag),
        { shouldDirty: true }
      );
      return;
    }
    if (selectedStyles.length >= 6) {
      toast.info("Select up to 6 style tags");
      return;
    }
    setValue("style_tags", [...selectedStyles, tag], { shouldDirty: true });
  }

  function handleFilesSelected(e: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files ?? []);
    if (files.length === 0) return;

    if (totalImages + files.length > MAX_ITEM_IMAGES) {
      toast.error(`You can upload up to ${MAX_ITEM_IMAGES} images per listing.`);
      return;
    }

    const validPending: PendingImage[] = [];
    for (const file of files) {
      const check = validateImageFile(file, "item");
      if (!check.valid) {
        toast.error(check.error);
        continue;
      }
      validPending.push({
        file,
        previewUrl: URL.createObjectURL(file),
      });
    }
    setPendingImages((prev) => [...prev, ...validPending]);
    e.target.value = "";
  }

  function removeExistingImage(img: ExistingImage) {
    setExistingImages((prev) => prev.filter((i) => i.id !== img.id));
    setRemovedImageIds((prev) => [...prev, img]);
  }

  function removePendingImage(index: number) {
    setPendingImages((prev) => {
      const copy = [...prev];
      const [removed] = copy.splice(index, 1);
      if (removed) URL.revokeObjectURL(removed.previewUrl);
      return copy;
    });
  }

  async function onSubmit(values: ListingFormValues) {
    setServerError(null);
    if (isLocked) {
      setServerError("Reserved or exchanged items cannot be edited.");
      return;
    }
    if (existingImages.length + pendingImages.length === 0) {
      setServerError("Add at least one clear photo of the garment.");
      return;
    }
    if (!getSupabaseConfig().isConfigured) {
      setServerError("Supabase is not configured.");
      return;
    }

    const parsed = clothingItemSchema.safeParse(values);
    if (!parsed.success) {
      setServerError(parsed.error.issues[0]?.message ?? "Check listing fields");
      return;
    }
    const data = parsed.data;
    const supabase = createClient();

    try {
      let itemId = item?.id;

      if (isEditing && itemId) {
        const { error: updateErr } = await supabase
          .from("clothing_items")
          .update({
            title: data.title,
            description: data.description,
            category: data.category,
            size: data.size,
            condition: data.condition,
            brand: data.brand || null,
            style_tags: data.style_tags,
            city: data.city || null,
            region: data.region || null,
            availability_status: data.availability_status,
          })
          .eq("id", itemId)
          .eq("owner_id", userId);

        if (updateErr) throw updateErr;
      } else {
        const { data: inserted, error: insertErr } = await supabase
          .from("clothing_items")
          .insert({
            owner_id: userId,
            title: data.title,
            description: data.description,
            category: data.category,
            size: data.size,
            condition: data.condition,
            brand: data.brand || null,
            style_tags: data.style_tags,
            city: data.city || null,
            region: data.region || null,
            availability_status: data.availability_status,
          })
          .select("id")
          .single();

        if (insertErr || !inserted) throw insertErr ?? new Error("Failed to create item");
        itemId = inserted.id;
      }

      // Remove deleted existing images
      if (removedImageIds.length > 0) {
        await supabase
          .from("clothing_item_images")
          .delete()
          .in(
            "id",
            removedImageIds.map((r) => r.id)
          );
        await supabase.storage
          .from("clothing-images")
          .remove(removedImageIds.map((r) => r.storage_path));
      }

      // Upload new images
      const baseSort = existingImages.length;
      for (let idx = 0; idx < pendingImages.length; idx += 1) {
        const p = pendingImages[idx];
        const ext = p.file.name.split(".").pop()?.toLowerCase() || "jpg";
        const storagePath = `${userId}/${itemId}/${Date.now()}-${idx}.${ext}`;

        const { error: uploadErr } = await supabase.storage
          .from("clothing-images")
          .upload(storagePath, p.file, { contentType: p.file.type });

        if (uploadErr) throw uploadErr;

        const {
          data: { publicUrl },
        } = supabase.storage.from("clothing-images").getPublicUrl(storagePath);

        const { error: imgRowErr } = await supabase.from("clothing_item_images").insert({
          item_id: itemId,
          storage_path: storagePath,
          public_url: publicUrl,
          sort_order: baseSort + idx,
        });
        if (imgRowErr) throw imgRowErr;
      }

      toast.success(isEditing ? "Listing updated" : "Listing added to your closet");
      router.push("/closet");
      router.refresh();
    } catch (err) {
      setServerError(err instanceof Error ? err.message : "Could not save listing");
    }
  }

  const sizeOptions = SIZES_BY_CATEGORY[selectedCategory] ?? SIZES_BY_CATEGORY.tops;

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-8" noValidate>
      {serverError && (
        <div
          role="alert"
          className="rounded-md border border-[#EDC2C2] bg-[#FBEAEA] px-4 py-3 text-sm text-[#9E1C1C]"
        >
          {serverError}
        </div>
      )}

      {/* Images */}
      <section className="rounded-lg border border-[#E4DDD1] bg-white p-6 space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="font-editorial text-2xl text-[#141210]">Garment Photos</h2>
            <p className="text-xs text-[#4E4942]">
              Upload 1–{MAX_ITEM_IMAGES} photos (JPEG, PNG, or WebP, max 5MB each).
            </p>
          </div>
          <span className="text-xs font-medium text-[#787168]">
            {totalImages}/{MAX_ITEM_IMAGES}
          </span>
        </div>

        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-5">
          {existingImages.map((img, i) => (
            <div
              key={img.id}
              className="group relative aspect-[4/5] overflow-hidden rounded-md border border-[#E4DDD1] bg-[#F2EDE4]"
            >
              <img
                src={img.public_url}
                alt={`Garment photo ${i + 1}`}
                className="h-full w-full object-cover"
              />
              <button
                type="button"
                onClick={() => removeExistingImage(img)}
                aria-label="Remove photo"
                className="absolute right-2 top-2 inline-flex h-7 w-7 items-center justify-center rounded-full bg-[#141210]/80 text-white hover:bg-[#9E1C1C] cursor-pointer"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          ))}

          {pendingImages.map((img, i) => (
            <div
              key={img.previewUrl}
              className="group relative aspect-[4/5] overflow-hidden rounded-md border border-[#D9381E]/50 bg-[#F2EDE4]"
            >
              <img
                src={img.previewUrl}
                alt={`New upload ${i + 1}`}
                className="h-full w-full object-cover"
              />
              <button
                type="button"
                onClick={() => removePendingImage(i)}
                aria-label="Remove photo"
                className="absolute right-2 top-2 inline-flex h-7 w-7 items-center justify-center rounded-full bg-[#141210]/80 text-white hover:bg-[#9E1C1C] cursor-pointer"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          ))}

          {totalImages < MAX_ITEM_IMAGES && (
            <label className="flex aspect-[4/5] cursor-pointer flex-col items-center justify-center gap-2 rounded-md border border-dashed border-[#CFC5B4] bg-[#FAF7F2] p-4 text-center text-xs text-[#4E4942] hover:border-[#141210] hover:bg-[#F2EDE4]/70 transition-colors">
              <ImagePlus className="h-5 w-5 text-[#D9381E]" />
              <span>Add photos</span>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                multiple
                className="sr-only"
                onChange={handleFilesSelected}
              />
            </label>
          )}
        </div>
      </section>

      {/* Details */}
      <section className="rounded-lg border border-[#E4DDD1] bg-white p-6 space-y-5">
        <h2 className="font-editorial text-2xl text-[#141210]">Garment Details</h2>

        <div className="space-y-1.5">
          <label htmlFor="title" className="text-sm font-medium text-[#141210]">
            Title *
          </label>
          <Input
            id="title"
            placeholder="e.g. Heavyweight Linen Chore Jacket"
            {...register("title")}
          />
          {errors.title && (
            <p className="text-xs text-[#9E1C1C]">{errors.title.message}</p>
          )}
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="space-y-1.5">
            <label htmlFor="category" className="text-sm font-medium text-[#141210]">
              Category *
            </label>
            <select
              id="category"
              {...register("category", {
                onChange: (e) => {
                  const cat = e.target.value as ClothingCategory;
                  const first = SIZES_BY_CATEGORY[cat]?.[0];
                  if (first) setValue("size", first);
                },
              })}
              className="h-10 w-full rounded-md border border-[#CFC5B4] bg-white px-3 text-sm text-[#141210]"
            >
              {CLOTHING_CATEGORIES.map((c) => (
                <option key={c.value} value={c.value}>
                  {c.label}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="size" className="text-sm font-medium text-[#141210]">
              Size *
            </label>
            <select
              id="size"
              {...register("size")}
              className="h-10 w-full rounded-md border border-[#CFC5B4] bg-white px-3 text-sm text-[#141210]"
            >
              {sizeOptions.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
            {errors.size && (
              <p className="text-xs text-[#9E1C1C]">{errors.size.message}</p>
            )}
          </div>

          <div className="space-y-1.5">
            <label htmlFor="condition" className="text-sm font-medium text-[#141210]">
              Condition *
            </label>
            <select
              id="condition"
              {...register("condition")}
              className="h-10 w-full rounded-md border border-[#CFC5B4] bg-white px-3 text-sm text-[#141210]"
            >
              {CLOTHING_CONDITIONS.map((cond) => (
                <option key={cond.value} value={cond.value}>
                  {cond.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="space-y-1.5">
            <label htmlFor="brand" className="text-sm font-medium text-[#141210]">
              Brand / Maker (optional)
            </label>
            <Input id="brand" placeholder="e.g. Toast, Vintage, Handmade" {...register("brand")} />
          </div>
          <div className="space-y-1.5">
            <label htmlFor="city" className="text-sm font-medium text-[#141210]">
              City (optional)
            </label>
            <Input id="city" placeholder="e.g. Portland" {...register("city")} />
          </div>
          <div className="space-y-1.5">
            <label htmlFor="availability_status" className="text-sm font-medium text-[#141210]">
              Availability
            </label>
            <select
              id="availability_status"
              {...register("availability_status")}
              className="h-10 w-full rounded-md border border-[#CFC5B4] bg-white px-3 text-sm text-[#141210]"
            >
              <option value="available">Available to swap</option>
              <option value="unavailable">Paused / Unavailable</option>
            </select>
          </div>
        </div>

        <div className="space-y-1.5">
          <label htmlFor="description" className="text-sm font-medium text-[#141210]">
            Description & fit notes *
          </label>
          <Textarea
            id="description"
            rows={4}
            placeholder="Describe fabric weight, measurements, fit, and any honest notes on wear..."
            {...register("description")}
          />
          {errors.description && (
            <p className="text-xs text-[#9E1C1C]">{errors.description.message}</p>
          )}
        </div>

        <div className="space-y-2">
          <p className="text-sm font-medium text-[#141210]">Style tags (up to 6)</p>
          <div className="flex flex-wrap gap-2">
            {STYLE_TAGS.map((tag) => {
              const active = selectedStyles.includes(tag);
              return (
                <button
                  key={tag}
                  type="button"
                  onClick={() => toggleStyle(tag)}
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition-colors cursor-pointer",
                    active
                      ? "border-[#D9381E] bg-[#D9381E] text-white"
                      : "border-[#CFC5B4] bg-white text-[#4E4942] hover:border-[#141210]"
                  )}
                >
                  {active && <Check className="h-3 w-3" />}
                  {tag}
                </button>
              );
            })}
          </div>
        </div>
      </section>

      <div className="flex items-center justify-end gap-3">
        <Button type="button" variant="outline" onClick={() => router.back()}>
          Cancel
        </Button>
        <Button type="submit" variant="accent" size="lg" disabled={isSubmitting || isLocked}>
          {isSubmitting ? "Saving..." : isEditing ? "Save changes" : "Publish to closet"}
        </Button>
      </div>
    </form>
  );
}
