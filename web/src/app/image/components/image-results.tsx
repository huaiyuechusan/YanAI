"use client";

import { useEffect, useMemo, useState } from "react";
import { ArrowUpRight, Clock3, Copy, LoaderCircle, Share2, Sparkles } from "lucide-react";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { createPromptShare, fetchPromptLibrary, type PromptLibraryItem, type PromptLibraryPayload } from "@/lib/api";
import { resolveApiAssetUrl } from "@/lib/assets";
import { cn } from "@/lib/utils";
import type {
  ImageConversation,
  ImageConversationMode,
  ImageTurnStatus,
  StoredImage,
  StoredReferenceImage,
} from "@/store/image-conversations";

export type ImageLightboxItem = {
  id: string;
  src: string;
  sizeLabel?: string;
  dimensions?: string;
};

export type InspirationPresetPayload = {
  title: string;
  prompt: string;
  mode: ImageConversationMode;
  imageSize?: string;
};

type ImageResultsProps = {
  selectedConversation: ImageConversation | null;
  onOpenLightbox: (images: ImageLightboxItem[], index: number) => void;
  onContinueEdit: (conversationId: string, image: StoredImage | StoredReferenceImage) => void;
  onApplyInspiration?: (preset: InspirationPresetPayload) => void;
  formatConversationTime: (value: string) => string;
};

type EmptyStatePromptSource = {
  id?: string;
  title?: string;
  label: string;
  tag: string;
  fallbackTitle: string;
  fallbackPrompt: string;
  fallbackMode: ImageConversationMode;
  fallbackSize?: string;
  fallbackPreview: string;
};

const curationSources: EmptyStatePromptSource[] = [
  {
    id: "natural-beauty",
    label: "人像精修",
    tag: "图生图",
    fallbackTitle: "自然美颜精修",
    fallbackPrompt:
      "请对上传的人像照片做自然、真实的轻度美颜精修：严格保留本人五官与真实皮肤纹理，轻微均匀肤色、淡化临时瑕疵与油光，提亮眼神并优化通透白平衡，拒绝网红脸与塑料磨皮。",
    fallbackMode: "edit",
    fallbackSize: "3:4",
    fallbackPreview: "/showcase/natural-beauty.jpg",
  },
  {
    id: "photo-portrait-v2",
    label: "电影写真",
    tag: "图生图",
    fallbackTitle: "写真随机风格 V2",
    fallbackPrompt:
      "暗调情绪时尚人像写真风格，自然光透过百叶窗在面颊投下柔和光影，大光圈虚化背景，细腻胶片颗粒与真实肤质纹理，保留人物原貌与比例。",
    fallbackMode: "edit",
    fallbackSize: "3:4",
    fallbackPreview: "/showcase/photo-portrait-v2.jpg",
  },
  {
    id: "backlight-repair",
    label: "逆光补光",
    tag: "图生图",
    fallbackTitle: "暗光逆光修复",
    fallbackPrompt:
      "修复暗光、逆光或曝光不均的人像照片：自然提亮面部与主体暗部细节，压回过曝天空高光，平衡冷暖色温并降低暗部噪点，保持人物五官与现场氛围真实不变。",
    fallbackMode: "edit",
    fallbackSize: "4:3",
    fallbackPreview: "/showcase/backlight-repair.jpg",
  },
  {
    id: "photo-enhance",
    label: "质感调色",
    tag: "图生图",
    fallbackTitle: "照片质感优化",
    fallbackPrompt:
      "对上传人像照片做专业摄影级后期优化：修正曝光与白平衡，增强微对比和材质纹理清晰度，恢复高光与阴影层次，呈现自然通透的相机直出质感。",
    fallbackMode: "edit",
    fallbackSize: "4:3",
    fallbackPreview: "/showcase/photo-enhance.jpg",
  },
  {
    id: "photo-portrait-v1",
    label: "氛围写真",
    tag: "图生图",
    fallbackTitle: "写真随机风格 V1",
    fallbackPrompt:
      "细腻皮肤真实质感人像写真，自然柔和日光氛围，微风发丝与轻微胶片颗粒，清晰通透影调，保留人物原貌与比例。",
    fallbackMode: "edit",
    fallbackSize: "3:4",
    fallbackPreview: "/showcase/photo-portrait-v1.jpg",
  },
  {
    id: "detail-restore",
    label: "高清还原",
    tag: "图生图",
    fallbackTitle: "高清细节修复",
    fallbackPrompt:
      "对上传人像照片做高清细节修复与轻度去模糊：恢复眼神高光、睫毛、发丝与真实皮肤纹理，去除压缩噪点与涂抹感，保持原人物特征不变。",
    fallbackMode: "edit",
    fallbackSize: "3:4",
    fallbackPreview: "/showcase/detail-restore.jpg",
  },
  {
    id: "hairstyle",
    label: "发型美学",
    tag: "图生图 · 4:3",
    fallbackTitle: "不知道适合什么发型？",
    fallbackPrompt:
      "根据上传正面人像生成横向 4:3「AI 发型美学升级报告」：保留本人五官与穿搭不变，对比升级前后造型，给出 4 款适合发型推荐与避雷分析及日常打理指南。",
    fallbackMode: "edit",
    fallbackSize: "4:3",
    fallbackPreview: "https://cdn3.ldstatic.com/optimized/4X/c/6/a/c6a8f3afa94dea0f901bffc283281933e1398dfc_2_999x750.jpeg",
  },
  {
    id: "glasses",
    label: "眼镜搭配",
    tag: "图生图 · 3:4",
    fallbackTitle: "不知道适合什么眼镜？",
    fallbackPrompt:
      "根据上传人像进行面部特征分析并生成极简杂志风「眼镜搭配指南」：100% 还原面部特征，分析脸型与比例并并排对比推荐款与避雷款试戴效果。",
    fallbackMode: "edit",
    fallbackSize: "3:4",
    fallbackPreview: "https://cdn3.ldstatic.com/optimized/4X/f/d/3/fd350eb34e18b9bd60706b1820a89bf03730f824_2_600x750.jpeg",
  },
];

function buildPromptShareTitle(prompt: string) {
  const cleaned = prompt.replace(/\s+/g, " ").trim();
  if (!cleaned) {
    return "未命名提示词";
  }
  return cleaned.length > 24 ? `${cleaned.slice(0, 24)}...` : cleaned;
}

function shareUrlFromId(shareId: string) {
  if (typeof window === "undefined") {
    return `/prompt-manager?share=${encodeURIComponent(shareId)}`;
  }
  return `${window.location.origin}/prompt-manager?share=${encodeURIComponent(shareId)}`;
}

async function sharePromptPayload(payload: PromptLibraryPayload) {
  const data = await createPromptShare(payload);
  const shareUrl = shareUrlFromId(data.share_id);
  if (navigator.share) {
    try {
      await navigator.share({ title: payload.title, text: payload.description || payload.title, url: shareUrl });
      return "shared";
    } catch {
      // Fall back to clipboard below when native sharing is cancelled or unavailable.
    }
  }
  await navigator.clipboard.writeText(shareUrl);
  return "copied";
}

function normalizePromptMode(value?: string): ImageConversationMode {
  const normalized = (value || "").toLowerCase();
  if (["edit", "image", "image-to-image", "i2i", "图生图"].includes(normalized)) {
    return "edit";
  }
  return "generate";
}

export function ImageResults({
  selectedConversation,
  onOpenLightbox,
  onContinueEdit,
  onApplyInspiration,
  formatConversationTime,
}: ImageResultsProps) {
  const [imageDimensions, setImageDimensions] = useState<Record<string, string>>({});
  const [promptLibraryItems, setPromptLibraryItems] = useState<PromptLibraryItem[]>([]);

  useEffect(() => {
    if (selectedConversation) {
      return;
    }

    let cancelled = false;
    void fetchPromptLibrary()
      .then((data) => {
        if (!cancelled) {
          setPromptLibraryItems(data.items || data.prompts || []);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setPromptLibraryItems([]);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [selectedConversation]);

  const inspirationCards = useMemo(() => {
    const resolvedCurated = curationSources.map((source) => {
      const matched = promptLibraryItems.find(
        (item) => (source.id ? item.id === source.id : false) || (source.title ? item.title === source.title : false),
      );
      const mode = matched ? normalizePromptMode(matched.mode) : source.fallbackMode;
      const size = matched?.image_size || source.fallbackSize || "";
      return {
        key: source.id || source.title || source.label,
        label: source.label,
        title: matched?.title || source.fallbackTitle,
        tag: `${mode === "edit" ? "图生图" : "文生图"}${size ? ` · ${size}` : ""}`,
        prompt: matched?.prompt || source.fallbackPrompt,
        mode,
        imageSize: size,
        preview: resolveApiAssetUrl(matched?.preview || source.fallbackPreview),
      };
    });

    const usedKeys = new Set(resolvedCurated.map((item) => item.key));
    const usedPreviews = new Set(resolvedCurated.map((item) => item.preview));
    const extras = promptLibraryItems
      .filter((item) => Boolean(item.preview) && !usedKeys.has(item.id || item.title))
      .map((item) => {
        const preview = resolveApiAssetUrl(item.preview || "");
        const mode = normalizePromptMode(item.mode);
        return {
          key: item.id || item.title,
          label: item.category || "提示词库",
          title: item.title,
          tag: `${mode === "edit" ? "图生图" : "文生图"}${item.image_size ? ` · ${item.image_size}` : ""}`,
          prompt: item.prompt,
          mode,
          imageSize: item.image_size || "",
          preview,
        };
      })
      .filter((item) => item.preview && !usedPreviews.has(item.preview))
      .slice(0, 4);

    return [...resolvedCurated, ...extras];
  }, [promptLibraryItems]);

  const updateImageDimensions = (id: string, width: number, height: number) => {
    const dimensions = formatImageDimensions(width, height);
    setImageDimensions((current) => {
      if (current[id] === dimensions) {
        return current;
      }
      return { ...current, [id]: dimensions };
    });
  };

  const copyTurnPrompt = async (prompt: string) => {
    const cleaned = prompt.trim();
    if (!cleaned) {
      toast.error("没有可复制的提示词");
      return;
    }
    await navigator.clipboard.writeText(cleaned);
    toast.success("提示词已复制");
  };

  const shareTurnPrompt = async (turn: { prompt: string; mode: string; size: string; count: number }) => {
    const cleaned = turn.prompt.trim();
    if (!cleaned) {
      toast.error("没有可分享的提示词");
      return;
    }
    try {
      const result = await sharePromptPayload({
        title: buildPromptShareTitle(cleaned),
        description: turn.mode === "edit" ? "图生图提示词" : "文生图提示词",
        prompt: cleaned,
        mode: turn.mode,
        image_size: turn.size,
        image_count: String(turn.count),
      });
      toast.success(result === "shared" ? "分享已打开" : "分享链接已复制");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "分享失败");
    }
  };

  if (!selectedConversation) {
    return (
      <div className="mx-auto w-full max-w-[1380px] space-y-6">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 className="text-xl font-semibold tracking-tight text-foreground sm:text-2xl">
              上传照片开始美颜精修，或点选下方模板一键体验
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              专注自然美颜精修、胶片写真风格化、暗光逆光修复与造型美学，支持直接粘贴参考图连续编辑
            </p>
          </div>
          <span className="shrink-0 font-mono text-xs tabular-nums text-muted-foreground">
            {inspirationCards.length} 组精选模板
          </span>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {inspirationCards.map((item) => (
            <button
              key={item.key}
              type="button"
              onClick={() =>
                onApplyInspiration?.({
                  title: item.title,
                  prompt: item.prompt,
                  mode: item.mode,
                  imageSize: item.imageSize,
                })
              }
              className="group flex cursor-pointer flex-col overflow-hidden rounded-2xl border border-border bg-card text-left shadow-[var(--yan-shadow-rest)] transition-[transform,box-shadow,border-color] duration-200 hover:-translate-y-0.5 hover:border-[var(--yan-border-strong)] hover:shadow-[var(--yan-shadow-lift)] focus-visible:ring-2 focus-visible:ring-primary/35 focus-visible:outline-none"
            >
              <div className="relative aspect-[4/3] w-full overflow-hidden bg-secondary">
                <img
                  src={item.preview}
                  alt={item.title}
                  loading="lazy"
                  className="h-full w-full object-cover transition-transform duration-300 ease-out group-hover:scale-[1.03]"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#141413]/55 via-transparent to-transparent opacity-0 transition-opacity duration-200 group-hover:opacity-100" />
                <span className="absolute right-3 bottom-3 inline-flex translate-y-1 items-center gap-1 rounded-full bg-card/95 px-2.5 py-1 text-[11px] font-medium text-foreground opacity-0 shadow-xs backdrop-blur-sm transition-all duration-200 group-hover:translate-y-0 group-hover:opacity-100">
                  填入提示词
                  <ArrowUpRight className="size-3" />
                </span>
              </div>
              <div className="flex flex-1 flex-col justify-between gap-2 p-3.5">
                <div className="line-clamp-1 text-sm font-medium text-foreground">{item.title}</div>
                <div className="flex items-center justify-between gap-2 text-[11px] text-muted-foreground">
                  <span className="truncate">{item.label}</span>
                  <span className="shrink-0 font-mono tabular-nums">{item.tag}</span>
                </div>
              </div>
            </button>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-[940px] space-y-8">
      {selectedConversation.turns.map((turn, turnIndex) => {
        const referenceLightboxImages = turn.referenceImages.map((image, index) => ({
          id: `${turn.id}-reference-${index}`,
          src: image.dataUrl,
        }));
        const successfulTurnImages = turn.images.flatMap((image) => {
          const imageSrc = getStoredImageSrc(image);
          return image.status === "success" && imageSrc
            ? [
                {
                  id: image.id,
                  src: imageSrc,
                  sizeLabel: image.b64_json && !image.url ? formatBase64ImageSize(image.b64_json) : undefined,
                  dimensions: imageDimensions[image.id],
                },
              ]
            : [];
        });

        const statusVariant =
          turn.status === "success"
            ? "success"
            : turn.status === "error"
              ? "danger"
              : turn.status === "queued"
                ? "warning"
                : "info";

        const gridColsClass =
          turn.images.length === 1
            ? cn("mx-auto w-full grid-cols-1", getSingleImageMaxWidthClass(turn.size))
            : turn.images.length === 2 || turn.images.length === 4
              ? "grid-cols-1 sm:grid-cols-2"
              : "grid-cols-1 sm:grid-cols-2 lg:grid-cols-3";

        return (
          <section key={turn.id} className="space-y-4">
            {/* Editorial Prompt Caption Bar */}
            <div className="space-y-2.5 border-b border-border/85 pb-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span className="font-mono text-[11px] font-semibold tabular-nums text-muted-foreground">
                    #{String(turnIndex + 1).padStart(2, "0")}
                  </span>
                  <Badge variant={turn.mode === "edit" ? "info" : "outline"}>
                    {turn.mode === "edit" ? "图生图" : "文生图"}
                  </Badge>
                  <Badge variant={statusVariant}>{getTurnStatusLabel(turn.status)}</Badge>
                  {turn.model ? (
                    <span className="rounded-md bg-secondary px-1.5 py-0.5 font-mono text-[11px] text-muted-foreground">
                      {turn.model}
                    </span>
                  ) : null}
                  {turn.size ? (
                    <span className="font-mono text-[11px] tabular-nums text-muted-foreground">{turn.size}</span>
                  ) : null}
                  <span className="font-mono text-[11px] tabular-nums text-muted-foreground">
                    {turn.count} 张 · {formatConversationTime(turn.createdAt)}
                  </span>
                </div>

                <div className="flex shrink-0 items-center gap-1.5">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => void copyTurnPrompt(turn.prompt)}
                  >
                    <Copy className="size-3.5" />
                    复制
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => void shareTurnPrompt(turn)}
                  >
                    <Share2 className="size-3.5" />
                    分享
                  </Button>
                </div>
              </div>

              <p className="w-full whitespace-pre-wrap break-words text-sm leading-6 text-foreground">{turn.prompt}</p>
            </div>

            {turn.referenceImages.length > 0 ? (
              <div className="flex flex-wrap items-center gap-3">
                <span className="text-xs font-medium text-muted-foreground">参考图</span>
                {turn.referenceImages.map((image, index) => (
                  <div
                    key={`${turn.id}-${image.name}-${index}`}
                    className="flex items-center gap-2 rounded-xl border border-border bg-card p-1.5 pr-2.5"
                  >
                    <button
                      type="button"
                      onClick={() => onOpenLightbox(referenceLightboxImages, index)}
                      className="group relative size-11 cursor-zoom-in overflow-hidden rounded-lg bg-secondary"
                      aria-label={`预览参考图 ${image.name || index + 1}`}
                    >
                      <img
                        src={image.dataUrl}
                        alt={image.name || `参考图 ${index + 1}`}
                        className="absolute inset-0 h-full w-full object-cover transition duration-200 group-hover:scale-105"
                      />
                    </button>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-7 px-2 text-xs"
                      onClick={() => onContinueEdit(selectedConversation.id, image)}
                    >
                      <Sparkles className="size-3" />
                      加入编辑
                    </Button>
                  </div>
                ))}
              </div>
            ) : null}

            {/* Artwork Gallery Plate Grid */}
            <div className={cn("grid gap-4", gridColsClass)}>
              {turn.images.map((image, index) => {
                if (image.status === "success" && (image.b64_json || image.url)) {
                  const currentIndex = successfulTurnImages.findIndex((item) => item.id === image.id);
                  const imageSrc = getStoredImageSrc(image);
                  const sizeLabel = image.b64_json && !image.url ? formatBase64ImageSize(image.b64_json) : "";
                  const dimensions = imageDimensions[image.id];
                  const imageMeta = [dimensions, sizeLabel].filter(Boolean).join(" · ");

                  return (
                    <figure
                      key={image.id}
                      className="group overflow-hidden rounded-2xl border border-border bg-card shadow-[var(--yan-shadow-rest)] transition-shadow hover:shadow-[var(--yan-shadow-lift)]"
                    >
                      <button
                        type="button"
                        onClick={() => onOpenLightbox(successfulTurnImages, Math.max(0, currentIndex))}
                        aria-label={`放大预览结果 ${index + 1}`}
                        className={cn(
                          "block w-full cursor-zoom-in overflow-hidden bg-secondary",
                          getImageAspectClass(turn.size),
                        )}
                      >
                        <img
                          src={imageSrc}
                          alt={`生成结果 ${index + 1}`}
                          className="h-full w-full object-cover transition-transform duration-300 ease-out group-hover:scale-[1.02]"
                          loading="lazy"
                          decoding="async"
                          onLoad={(event) => {
                            updateImageDimensions(
                              image.id,
                              event.currentTarget.naturalWidth,
                              event.currentTarget.naturalHeight,
                            );
                          }}
                        />
                      </button>
                      <figcaption className="flex items-center justify-between gap-2 px-3.5 py-2.5">
                        <div className="min-w-0 truncate text-xs tabular-nums text-muted-foreground">
                          <span className="font-medium text-foreground">图 {index + 1}</span>
                          {imageMeta ? <span className="ml-2 font-mono text-[11px]">{imageMeta}</span> : null}
                        </div>
                        <Button
                          variant="outline"
                          size="sm"
                          className="h-7 shrink-0 rounded-md px-2.5 text-xs"
                          onClick={() => onContinueEdit(selectedConversation.id, image)}
                        >
                          <Sparkles className="size-3" />
                          继续编辑
                        </Button>
                      </figcaption>
                    </figure>
                  );
                }

                if (image.status === "error") {
                  return (
                    <div
                      key={image.id}
                      className={cn(
                        "overflow-hidden rounded-2xl border border-red-200 bg-[#feece8]",
                        getImageAspectClass(turn.size),
                      )}
                    >
                      <div className="flex h-full items-center justify-center px-6 py-8 text-center text-sm leading-6 text-[#b42d19]">
                        {image.error || "生成失败"}
                      </div>
                    </div>
                  );
                }

                return (
                  <div
                    key={image.id}
                    className={cn(
                      "overflow-hidden rounded-2xl border border-border bg-card",
                      getImageAspectClass(turn.size),
                    )}
                  >
                    <div className="flex h-full flex-col items-center justify-center gap-3 px-6 py-8 text-center text-muted-foreground">
                      <div className="rounded-xl border border-border bg-background p-3 text-foreground">
                        {turn.status === "queued" ? (
                          <Clock3 className="size-5" />
                        ) : (
                          <LoaderCircle className="size-5 animate-spin" />
                        )}
                      </div>
                      <p className="text-sm">{turn.status === "queued" ? "已加入对话队列..." : "正在绘制画面..."}</p>
                    </div>
                  </div>
                );
              })}
            </div>

            {turn.status === "queued" ? (
              <div className="rounded-xl border border-amber-200/80 bg-[#fef4e4] px-4 py-2.5 text-sm text-[#9a5a08]">
                正在等待当前对话中的前序任务完成
              </div>
            ) : null}

            {turn.status === "error" && turn.error ? (
              <div className="rounded-xl border border-red-200/80 bg-[#feece8] px-4 py-2.5 text-sm text-[#b42d19]">
                {turn.error}
              </div>
            ) : null}
          </section>
        );
      })}
    </div>
  );
}

function getImageAspectClass(size: string) {
  if (size === "1:1") return "aspect-square";
  if (size === "16:9") return "aspect-video";
  if (size === "9:16") return "aspect-[9/16]";
  if (size === "4:3") return "aspect-[4/3]";
  if (size === "3:4") return "aspect-[3/4]";
  return "aspect-[4/3]";
}

function getSingleImageMaxWidthClass(size: string) {
  if (size === "9:16") return "max-w-[420px]";
  if (size === "3:4") return "max-w-[560px]";
  if (size === "1:1") return "max-w-[620px]";
  if (size === "16:9") return "max-w-[840px]";
  return "max-w-[720px]";
}

function getStoredImageSrc(image: StoredImage) {
  if (image.url) {
    return resolveApiAssetUrl(image.url);
  }
  if (image.b64_json) {
    return `data:image/png;base64,${image.b64_json}`;
  }
  return "";
}

function getTurnStatusLabel(status: ImageTurnStatus) {
  if (status === "queued") return "排队中";
  if (status === "generating") return "绘制中";
  if (status === "success") return "已完成";
  return "失败";
}

function formatBase64ImageSize(base64: string) {
  const normalized = base64.replace(/\s/g, "");
  const padding = normalized.endsWith("==") ? 2 : normalized.endsWith("=") ? 1 : 0;
  const bytes = Math.max(0, Math.floor((normalized.length * 3) / 4) - padding);

  if (bytes >= 1024 * 1024) return `${(bytes / 1024 / 1024).toFixed(2)} MB`;
  if (bytes >= 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${bytes} B`;
}

function formatImageDimensions(width: number, height: number) {
  return `${width} × ${height}`;
}
