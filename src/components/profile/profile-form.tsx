"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Camera, Check } from "lucide-react";
import {
  CLOTHING_CATEGORIES,
  SIZES_BY_CATEGORY,
  STYLE_TAGS,
} from "@/lib/constants";
import { onboardingSchema, validateImageFile } from "@/lib/validation";
import { createClient } from "@/lib/supabase/client";
import { getSupabaseConfig } from "@/lib/supabase/config";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";
import type { Profile, UserPreferences } from "@/types/database";

type ProfileFormValues = z.input<typeof onboardingSchema>;

interface ProfileFormProps {
  userId: string;
  mode: "onboarding" | "settings";
  initialProfile?: Profile | null;
  initialPreferences?: UserPreferences | null;
  suggestedDisplayName?: string | null;
  suggestedUsername?: string | null;
  suggestedAvatarUrl?: string | null;
}

export function ProfileForm({
  userId,
  mode,
  initialProfile,
  initialPreferences,
  suggestedDisplayName,
  suggestedUsername,
  suggestedAvatarUrl,
}: ProfileFormProps) {
  const router = useRouter();
  const [avatarUrl, setAvatarUrl] = useState<string | null>(
    initialProfile?.avatar_url ?? suggestedAvatarUrl ?? null
  );
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<ProfileFormValues>({
    resolver: zodResolver(onboardingSchema),
    defaultValues: {
      display_name: initialProfile?.display_name ?? suggestedDisplayName ?? "",
      username: initialProfile?.username ?? suggestedUsername ?? "",
      city: initialProfile?.city ?? "",
      region: initialProfile?.region ?? "",
      country: initialProfile?.country ?? "",
      bio: initialProfile?.bio ?? "",
      size_tops: initialPreferences?.size_tops ?? "",
      size_bottoms: initialPreferences?.size_bottoms ?? "",
      size_dresses: initialPreferences?.size_dresses ?? "",
      size_outerwear: initialPreferences?.size_outerwear ?? "",
      size_shoes: initialPreferences?.size_shoes ?? "",
      preferred_categories: initialPreferences?.preferred_categories ?? [],
      preferred_styles: initialPreferences?.preferred_styles ?? [],
    },
  });

  const selectedCategories = watch("preferred_categories") ?? [];
  const selectedStyles = watch("preferred_styles") ?? [];

  function toggleArrayValue(field: "preferred_categories" | "preferred_styles", value: string) {
    const current = field === "preferred_categories" ? selectedCategories : selectedStyles;
    const exists = current.includes(value);
    const next = exists ? current.filter((v) => v !== value) : [...current, value];
    setValue(field, next, { shouldDirty: true });
  }

  async function handleAvatarUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    const check = validateImageFile(file, "avatar");
    if (!check.valid) {
      toast.error(check.error);
      return;
    }
    if (!getSupabaseConfig().isConfigured) {
      toast.error("Supabase is not configured");
      return;
    }

    setUploadingAvatar(true);
    try {
      const supabase = createClient();
      const ext = file.name.split(".").pop()?.toLowerCase() || "jpg";
      const filePath = `${userId}/avatar-${Date.now()}.${ext}`;
      const { error: uploadError } = await supabase.storage
        .from("avatars")
        .upload(filePath, file, { upsert: true, contentType: file.type });

      if (uploadError) throw uploadError;

      const {
        data: { publicUrl },
      } = supabase.storage.from("avatars").getPublicUrl(filePath);

      setAvatarUrl(publicUrl);
      toast.success("Profile photo uploaded");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not upload photo");
    } finally {
      setUploadingAvatar(false);
    }
  }

  async function saveProfile(values: ProfileFormValues, skipOptional = false) {
    setServerError(null);
    if (!getSupabaseConfig().isConfigured) {
      setServerError("Supabase is not configured.");
      return;
    }

    const parsed = onboardingSchema.safeParse(values);
    if (!parsed.success) {
      setServerError(parsed.error.issues[0]?.message ?? "Check required fields");
      return;
    }

    const data = parsed.data;
    const supabase = createClient();

    const { error: profileError } = await supabase.from("profiles").upsert(
      {
        id: userId,
        display_name: data.display_name,
        username: data.username,
        avatar_url: avatarUrl,
        city: skipOptional ? null : data.city || null,
        region: skipOptional ? null : data.region || null,
        country: skipOptional ? null : data.country || null,
        bio: skipOptional ? null : data.bio || null,
        onboarding_completed: true,
      },
      { onConflict: "id" }
    );

    if (profileError) {
      if (profileError.code === "23505") {
        setServerError("That username is already taken. Choose another one.");
      } else {
        setServerError(profileError.message);
      }
      return;
    }

    const { error: prefsError } = await supabase.from("user_preferences").upsert(
      {
        user_id: userId,
        size_tops: skipOptional ? null : data.size_tops || null,
        size_bottoms: skipOptional ? null : data.size_bottoms || null,
        size_dresses: skipOptional ? null : data.size_dresses || null,
        size_outerwear: skipOptional ? null : data.size_outerwear || null,
        size_shoes: skipOptional ? null : data.size_shoes || null,
        preferred_categories: skipOptional ? [] : data.preferred_categories,
        preferred_styles: skipOptional ? [] : data.preferred_styles,
      },
      { onConflict: "user_id" }
    );

    if (prefsError) {
      setServerError(prefsError.message);
      return;
    }

    toast.success(
      mode === "onboarding" ? "Wardrobe profile ready!" : "Profile & preferences updated"
    );
    router.push(mode === "onboarding" ? "/dashboard" : `/u/${data.username}`);
    router.refresh();
  }

  return (
    <form
      onSubmit={handleSubmit((vals) => saveProfile(vals, false))}
      className="space-y-8"
      noValidate
    >
      {serverError && (
        <div
          role="alert"
          className="rounded-md border border-[#EDC2C2] bg-[#FBEAEA] px-4 py-3 text-sm text-[#9E1C1C]"
        >
          {serverError}
        </div>
      )}

      {/* Identity & Photo */}
      <section className="rounded-lg border border-[#E4DDD1] bg-white p-6 space-y-6">
        <div className="border-b border-[#F2EDE4] pb-3">
          <h2 className="font-editorial text-2xl text-[#141210]">Identity & Location</h2>
          <p className="text-sm text-[#4E4942]">
            Shown on your public wardrobe profile. Your email stays private.
          </p>
        </div>

        <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
          <div className="relative h-20 w-20 shrink-0 overflow-hidden rounded-full border border-[#CFC5B4] bg-[#F2EDE4]">
            {avatarUrl ? (
              <img
                src={avatarUrl}
                alt="Profile avatar"
                className="h-full w-full object-cover"
              />
            ) : (
              <div className="flex h-full w-full items-center justify-center text-xs font-medium text-[#787168]">
                Photo
              </div>
            )}
          </div>
          <div className="space-y-1.5">
            <label className="inline-flex cursor-pointer items-center gap-2 rounded-md border border-[#CFC5B4] bg-white px-3.5 py-2 text-xs font-medium text-[#141210] hover:bg-[#F2EDE4]">
              <Camera className="h-3.5 w-3.5" />
              {uploadingAvatar ? "Uploading..." : "Upload profile photo (optional)"}
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="sr-only"
                onChange={handleAvatarUpload}
                disabled={uploadingAvatar}
              />
            </label>
            <p className="text-xs text-[#787168]">JPEG, PNG, or WebP up to 2MB.</p>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <label htmlFor="display_name" className="text-sm font-medium text-[#141210]">
              Display name *
            </label>
            <Input
              id="display_name"
              placeholder="e.g. Maya Lin"
              {...register("display_name")}
            />
            {errors.display_name && (
              <p className="text-xs text-[#9E1C1C]">{errors.display_name.message}</p>
            )}
          </div>

          <div className="space-y-1.5">
            <label htmlFor="username" className="text-sm font-medium text-[#141210]">
              Username *
            </label>
            <Input
              id="username"
              placeholder="e.g. maya_lin"
              {...register("username")}
            />
            {errors.username && (
              <p className="text-xs text-[#9E1C1C]">{errors.username.message}</p>
            )}
          </div>

          <div className="space-y-1.5">
            <label htmlFor="city" className="text-sm font-medium text-[#141210]">
              City (optional)
            </label>
            <Input id="city" placeholder="e.g. Brooklyn" {...register("city")} />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="region" className="text-sm font-medium text-[#141210]">
              Neighbourhood / Region (optional)
            </label>
            <Input id="region" placeholder="e.g. NY" {...register("region")} />
          </div>
        </div>

        <div className="space-y-1.5">
          <label htmlFor="bio" className="text-sm font-medium text-[#141210]">
            Short bio (optional)
          </label>
          <Textarea
            id="bio"
            placeholder="Share your wardrobe philosophy, favourite fabrics, or swap preferences..."
            {...register("bio")}
          />
          {errors.bio && <p className="text-xs text-[#9E1C1C]">{errors.bio.message}</p>}
        </div>
      </section>

      {/* Clothing Sizes */}
      <section className="rounded-lg border border-[#E4DDD1] bg-white p-6 space-y-5">
        <div className="border-b border-[#F2EDE4] pb-3">
          <h2 className="font-editorial text-2xl text-[#141210]">Your Clothing Sizes</h2>
          <p className="text-sm text-[#4E4942]">
            Kept private and used solely to rank listings that fit you in Explore.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {(
            [
              { field: "size_tops", label: "Tops", options: SIZES_BY_CATEGORY.tops },
              { field: "size_bottoms", label: "Bottoms", options: SIZES_BY_CATEGORY.bottoms },
              { field: "size_dresses", label: "Dresses", options: SIZES_BY_CATEGORY.dresses },
              {
                field: "size_outerwear",
                label: "Outerwear",
                options: SIZES_BY_CATEGORY.outerwear,
              },
              { field: "size_shoes", label: "Shoes", options: SIZES_BY_CATEGORY.shoes },
            ] as const
          ).map((entry) => (
            <div key={entry.field} className="space-y-1.5">
              <label htmlFor={entry.field} className="text-sm font-medium text-[#141210]">
                {entry.label}
              </label>
              <select
                id={entry.field}
                {...register(entry.field)}
                className="h-10 w-full rounded-md border border-[#CFC5B4] bg-white px-3 text-sm text-[#141210]"
              >
                <option value="">Not specified</option>
                {entry.options.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            </div>
          ))}
        </div>
      </section>

      {/* Categories & Style Preferences */}
      <section className="rounded-lg border border-[#E4DDD1] bg-white p-6 space-y-6">
        <div className="border-b border-[#F2EDE4] pb-3">
          <h2 className="font-editorial text-2xl text-[#141210]">Style & Categories</h2>
          <p className="text-sm text-[#4E4942]">
            Pick what you love wearing so recommendations stay relevant.
          </p>
        </div>

        <div className="space-y-3">
          <p className="text-sm font-medium text-[#141210]">Preferred categories</p>
          <div className="flex flex-wrap gap-2">
            {CLOTHING_CATEGORIES.map((cat) => {
              const active = selectedCategories.includes(cat.value);
              return (
                <button
                  key={cat.value}
                  type="button"
                  onClick={() => toggleArrayValue("preferred_categories", cat.value)}
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-medium transition-colors cursor-pointer",
                    active
                      ? "border-[#141210] bg-[#141210] text-[#FAF7F2]"
                      : "border-[#CFC5B4] bg-white text-[#4E4942] hover:border-[#141210]"
                  )}
                >
                  {active && <Check className="h-3 w-3" />}
                  {cat.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="space-y-3">
          <p className="text-sm font-medium text-[#141210]">Preferred styles</p>
          <div className="flex flex-wrap gap-2">
            {STYLE_TAGS.map((style) => {
              const active = selectedStyles.includes(style);
              return (
                <button
                  key={style}
                  type="button"
                  onClick={() => toggleArrayValue("preferred_styles", style)}
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-medium transition-colors cursor-pointer",
                    active
                      ? "border-[#D9381E] bg-[#D9381E] text-white"
                      : "border-[#CFC5B4] bg-white text-[#4E4942] hover:border-[#141210]"
                  )}
                >
                  {active && <Check className="h-3 w-3" />}
                  {style}
                </button>
              );
            })}
          </div>
        </div>
      </section>

      <div className="flex flex-wrap items-center justify-between gap-3">
        {mode === "onboarding" ? (
          <Button
            type="button"
            variant="ghost"
            disabled={isSubmitting}
            onClick={handleSubmit((vals) => saveProfile(vals, true))}
          >
            Skip optional fields for now
          </Button>
        ) : (
          <div />
        )}

        <Button type="submit" variant="accent" size="lg" disabled={isSubmitting}>
          {isSubmitting
            ? "Saving..."
            : mode === "onboarding"
              ? "Complete onboarding"
              : "Save profile changes"}
        </Button>
      </div>
    </form>
  );
}
