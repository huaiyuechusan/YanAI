"use client";

import {
  ArrowUp,
  Aperture,
  BookOpen,
  Box,
  Camera,
  Check,
  ChevronDown,
  Clapperboard,
  Copy,
  ExternalLink,
  Glasses,
  ImagePlus,
  Images,
  LoaderCircle,
  Newspaper,
  NotebookPen,
  Search,
  Share2,
  Scissors,
  Sparkles,
  SunMedium,
  WandSparkles,
  X,
  type LucideIcon,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState, type ClipboardEvent, type RefObject } from "react";
import { toast } from "sonner";

import { ImageLightbox } from "@/components/image-lightbox";
import {
  ALL_PROMPT_CATEGORY,
  buildPromptCategoryGroups,
  formatPromptCategoryLabel,
  matchesPromptCategorySelection,
  PromptCategoryFilter,
  type PromptCategorySelection,
} from "@/components/prompt-category-filter";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Textarea } from "@/components/ui/textarea";
import { createPromptShare, fetchPromptLibrary, type PromptLibraryItem, type PromptLibraryPayload } from "@/lib/api";
import { resolveApiAssetUrl } from "@/lib/assets";
import type { ImageConversationMode } from "@/store/image-conversations";
import { cn } from "@/lib/utils";

const BANANA_PROMPTS_SNAPSHOT_VERSION = "2026-05-27-sfw";
const BANANA_PROMPTS_URL = `/banana-prompt-quicker/prompts.json?v=${BANANA_PROMPTS_SNAPSHOT_VERSION}`;
const BANANA_PROMPTS_ASSET_BASE_URL = "/banana-prompt-quicker/";
const PROMPT_LIBRARY_API_TIMEOUT_MS = 2200;
const QUICK_PROMPT_COUNT = 6;

const GLASSES_PROMPT = `
不知道自己适合佩戴什么样式的眼镜？

1. 面部特征分析：
“面部特征分析”。将人像置于中心位置。自动分析面部（不要使用固定的或预先写好的标签）。检测并标注脸型、眼睛、眉毛、鼻子、脸颊和嘴唇。添加指向每个特征的细箭头。针对每个特征，提供一个简短的标签（例如“柔和的椭圆脸”、“杏仁眼”），并根据图像提供 2–3 个简短的要点来描述实际特征。使用带有简单图标的小型圆角信息卡片。

2. 眼镜搭配指南：
“眼镜搭配指南”。使用上传的人像（100% 还原面部特征）作为主体，生成一张干净、现代的信息图海报。风格应极简、具有美感且以视觉呈现为主，采用清晰的排版、圆角卡片、细线条、微妙的阴影以及高级杂志风格。标题：“眼镜搭配指南”。自动分析脸型和比例，然后生成适合与不适合的眼镜推荐。使用同一张脸展示并排的眼镜试戴效果对比。
`.trim();

const HAIRSTYLE_PROMPT = `
不知道自己适合什么发型？

请根据用户上传的正面形象照片，生成一张横向4:3的高完成度「AI发型美学升级报告/发型升级前后报告」。用户上传的本人形象照片，是本次生成的核心参考。请严格保留用户本人身份相似度、五官结构、脸型比例、年龄感、皮肤真实轮廓、表情气质和原创穿搭，让人瞬间能认出是同一个人。本次升级重点放在发型设计、头发长度、刘海处理、层次结构、蓬松度、阶梯体积、发尾高度和发色建议上。不要改变五官、不要瘦脸、不要磨皮美颜、不要换衣服、不要靠妆容提升效果。
`.trim();

const NATURAL_BEAUTY_PROMPT = `
请对上传的人像照片做自然、真实的轻度美颜精修，目标是像专业摄影师完成的自然修图，而不是明显滤镜或换脸效果。

请严格保留同一个人的身份相似度、五官结构、脸型比例、年龄感、发型轮廓、表情、服装、背景和原始构图。优化重点：轻微均匀肤色、保留真实皮肤纹理与毛孔、轻微提亮眼神和面部高光、优化整体白平衡与曝光，让照片通透、干净、自然。
`.trim();

const PHOTO_ENHANCE_PROMPT = `
请对上传照片做专业摄影后期优化，使它看起来像原照片被更好的相机、更好的镜头和更稳的后期处理呈现出来。保持原始主体、人物身份、场景内容、构图、服装和背景不变，修正曝光与白平衡，增强材质细节与自然影调。
`.trim();

const BACKLIGHT_REPAIR_PROMPT = `
请修复这张暗光、逆光或曝光不均的照片，让主体更清楚，同时保留现场真实氛围。保持人物身份、五官结构、肤色基调与原场景构图不变，自然提亮主体暗部、压回过曝高光并平衡色温。
`.trim();

const DETAIL_RESTORE_PROMPT = `
请对上传照片做高清细节修复和轻度去模糊处理，让它更清晰、更干净，但仍然像同一张真实照片。严格保留原始人物身份、五官形状、服装与场景，恢复真实发丝、眼神与材质纹理，避免假纹理与过度锐化。
`.trim();

const PHOTO_PORTRAIT_V1_PROMPT = `
采用细腻皮肤真实质感风格，自然光半身人像摄影，柔和侧光勾勒轮廓，发丝与皮肤细节真实自然，胶片颗粒与柔和焦外虚化，保留人物原貌与比例。
`.trim();

const PHOTO_PORTRAIT_V2_PROMPT = `
暗调情绪时尚人像写真风格。采用大光圈拍摄，背景虚化成柔和光斑，自然侧顶光柔和勾勒面部轮廓与发丝高光，保留真实皮肤纹理与细腻胶片颗粒，保留人物原貌与比例。
`.trim();

const CUTIE_3D_STYLE_PROMPT = `
请将主体生成或重绘为极简 3D 插画风格：圆润柔和的几何轮廓、哑光陶瓷与木质低饱和材质、柔和顶侧漫反射光影、干净米白中性背景与柔和接触阴影。
`.trim();

const XIAOHONGSHU_POSTER_PROMPT = `
设计一张小红书风格的竖版 3:4 拼贴感城市生活海报，柔和浅色调、手帐贴纸元素、精致中英混排主标题与清爽留白构图。
`.trim();

const HANDWRITTEN_NOTES_PROMPT = `
Create concise, visually structured handwritten study notes on clean archival paper with fountain-pen diagrams, subtle highlight markers, and crisp legible Chinese/English typography.
`.trim();

type ImagePromptPreset = {
  id: string;
  title: string;
  description: string;
  prompt: string;
  mode: ImageConversationMode;
  imageSize?: string;
  imageCount?: string;
  icon: LucideIcon;
};

const promptPresetOptions: ImagePromptPreset[] = [
  {
    id: "natural-beauty",
    title: "自然美颜精修",
    description: "保留本人五官 + 轻度肤质优化",
    prompt: NATURAL_BEAUTY_PROMPT,
    mode: "edit",
    imageCount: "1",
    icon: Sparkles,
  },
  {
    id: "photo-portrait-v1",
    title: "写真随机风格 V1",
    description: "真实质感自然光人像写真",
    prompt: PHOTO_PORTRAIT_V1_PROMPT,
    mode: "edit",
    imageSize: "3:4",
    imageCount: "1",
    icon: Aperture,
  },
  {
    id: "photo-portrait-v2",
    title: "写真随机风格 V2",
    description: "光影电影感商业人像写真",
    prompt: PHOTO_PORTRAIT_V2_PROMPT,
    mode: "edit",
    imageSize: "3:4",
    imageCount: "1",
    icon: Clapperboard,
  },
  {
    id: "photo-enhance",
    title: "照片质感优化",
    description: "曝光色彩 + 清晰度整体增强",
    prompt: PHOTO_ENHANCE_PROMPT,
    mode: "edit",
    imageCount: "1",
    icon: Camera,
  },
  {
    id: "backlight-repair",
    title: "暗光逆光修复",
    description: "自然补光 + 高光阴影恢复",
    prompt: BACKLIGHT_REPAIR_PROMPT,
    mode: "edit",
    imageCount: "1",
    icon: SunMedium,
  },
  {
    id: "detail-restore",
    title: "高清细节修复",
    description: "去糊去噪 + 保留真实纹理",
    prompt: DETAIL_RESTORE_PROMPT,
    mode: "edit",
    imageCount: "1",
    icon: WandSparkles,
  },
  {
    id: "hairstyle",
    title: "不知道适合什么发型？",
    description: "AI 发型美学升级对比报告",
    prompt: HAIRSTYLE_PROMPT,
    mode: "edit",
    imageSize: "4:3",
    imageCount: "1",
    icon: Scissors,
  },
  {
    id: "glasses",
    title: "不知道适合什么眼镜？",
    description: "面部特征分析 + 眼镜搭配指南",
    prompt: GLASSES_PROMPT,
    mode: "edit",
    imageCount: "1",
    icon: Glasses,
  },
  {
    id: "cutie-3d-style",
    title: "极简 3D 插画",
    description: "圆润质感 + 柔和漫反射光影",
    prompt: CUTIE_3D_STYLE_PROMPT,
    mode: "generate",
    imageSize: "1:1",
    imageCount: "1",
    icon: Box,
  },
  {
    id: "xiaohongshu-poster",
    title: "竖版生活海报",
    description: "清新拼贴风 + 3:4 排版",
    prompt: XIAOHONGSHU_POSTER_PROMPT,
    mode: "generate",
    imageSize: "3:4",
    imageCount: "1",
    icon: Newspaper,
  },
  {
    id: "handwritten-notes",
    title: "手写视觉笔记",
    description: "结构化手绘批注排版",
    prompt: HANDWRITTEN_NOTES_PROMPT,
    mode: "generate",
    imageCount: "1",
    icon: NotebookPen,
  },
];

type PromptPickerItem = Omit<PromptLibraryItem, "id"> & { id?: string };

const promptIconMap: Record<string, LucideIcon> = {
  aperture: Aperture,
  box: Box,
  camera: Camera,
  clapperboard: Clapperboard,
  glasses: Glasses,
  newspaper: Newspaper,
  "notebook-pen": NotebookPen,
  scissors: Scissors,
  sparkles: Sparkles,
  "sun-medium": SunMedium,
  "wand-sparkles": WandSparkles,
};

const defaultPromptIconById: Record<string, string> = {
  glasses: "glasses",
  hairstyle: "scissors",
  "natural-beauty": "sparkles",
  "photo-portrait-v1": "aperture",
  "photo-portrait-v2": "clapperboard",
  "cutie-3d-style": "box",
  "xiaohongshu-poster": "newspaper",
  "handwritten-notes": "notebook-pen",
  "photo-enhance": "camera",
  "backlight-repair": "sun-medium",
  "detail-restore": "wand-sparkles",
};

const defaultPromptItems: PromptPickerItem[] = promptPresetOptions.map((preset, index) => ({
  id: preset.id,
  title: preset.title,
  description: preset.description,
  prompt: preset.prompt,
  mode: preset.mode,
  image_size: preset.imageSize || "",
  image_count: preset.imageCount || "",
  icon: defaultPromptIconById[preset.id],
  quick_access: index < QUICK_PROMPT_COUNT,
  sort_order: (index + 1) * 10,
  category: "内置快捷",
}));

type BananaPromptStatus = "idle" | "loading" | "success" | "error";

function normalizePromptMode(value?: string): ImageConversationMode {
  const normalized = (value || "").toLowerCase();
  if (["edit", "image", "image-to-image", "i2i", "图生图"].includes(normalized)) {
    return "edit";
  }
  return "generate";
}

function getPromptModeLabel(value?: string) {
  return normalizePromptMode(value) === "edit" ? "图生图" : "文生图";
}

function summarizeBananaPrompt(item: PromptPickerItem) {
  const cleaned = item.prompt
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/https?:\/\/\S+/g, " ")
    .replace(/[#*_`>\-[\]{}()【】「」]/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  const firstSentence =
    cleaned
      .split(/(?<=[。！？.!?])\s+/)
      .find((sentence) => sentence.length >= 10)
      ?.trim() || cleaned;

  if (!firstSentence) {
    return item.sub_category ? `${item.sub_category}类提示词，可一键填入当前输入框。` : "可一键填入当前输入框的创作提示词。";
  }

  return firstSentence.length > 86 ? `${firstSentence.slice(0, 86)}...` : firstSentence;
}

function getPromptCategoryLabel(item: PromptPickerItem) {
  return formatPromptCategoryLabel(item);
}

function getBananaPromptPreviewUrl(item: PromptPickerItem) {
  const candidate = item.preview || item.reference_image_urls?.[0];
  if (!candidate) {
    return "";
  }
  if (candidate.startsWith("/")) {
    return resolveApiAssetUrl(candidate);
  }

  try {
    const url = new URL(candidate);
    const jsDelivrPrefix = "/gh/glidea/banana-prompt-quicker@main/";
    if (url.hostname === "cdn.jsdelivr.net" && url.pathname.startsWith(jsDelivrPrefix)) {
      return resolveApiAssetUrl(`${BANANA_PROMPTS_ASSET_BASE_URL}${url.pathname.slice(jsDelivrPrefix.length)}`);
    }
    if (url.hostname === "raw.githubusercontent.com" && url.pathname.startsWith("/glidea/banana-prompt-quicker/main/")) {
      return resolveApiAssetUrl(`${BANANA_PROMPTS_ASSET_BASE_URL}${url.pathname.slice("/glidea/banana-prompt-quicker/main/".length)}`);
    }
    return resolveApiAssetUrl(candidate);
  } catch {
    return resolveApiAssetUrl(`${BANANA_PROMPTS_ASSET_BASE_URL}${candidate.replace(/^\.?\//, "")}`);
  }
}

function isBananaPromptItem(value: unknown): value is PromptPickerItem {
  if (!value || typeof value !== "object") {
    return false;
  }
  const item = value as Partial<PromptPickerItem>;
  return typeof item.title === "string" && typeof item.prompt === "string";
}

function normalizeBananaPromptsPayload(payload: unknown) {
  const maybeItems = Array.isArray(payload)
    ? payload
    : payload && typeof payload === "object" && "prompts" in payload && Array.isArray((payload as { prompts: unknown }).prompts)
      ? (payload as { prompts: unknown[] }).prompts
      : [];

  return maybeItems.filter(isBananaPromptItem);
}

function getPromptItemKey(item: PromptPickerItem, index = 0) {
  return item.id || `${item.title}-${item.created || item.prompt.slice(0, 32)}-${index}`;
}

function getPromptIdentityKey(item: PromptPickerItem) {
  return item.id || `${item.title}-${item.prompt}`;
}

function getPromptSortOrder(item: PromptPickerItem, index: number) {
  return typeof item.sort_order === "number" ? item.sort_order : 10000 + index;
}

function mergePromptItems(primaryItems: PromptPickerItem[], secondaryItems: PromptPickerItem[]) {
  const secondaryById = new Map(secondaryItems.filter((item) => item.id).map((item) => [item.id, item]));
  const merged = primaryItems.map((item) => (item.id && secondaryById.has(item.id) ? secondaryById.get(item.id)! : item));
  const seen = new Set(merged.map(getPromptIdentityKey));
  secondaryItems.forEach((item) => {
    const key = getPromptIdentityKey(item);
    if (!seen.has(key)) {
      seen.add(key);
      merged.push(item);
    }
  });
  return merged;
}

function uniquePromptItems(items: PromptPickerItem[]) {
  const seen = new Set<string>();
  return items.filter((item) => {
    const key = getPromptIdentityKey(item);
    if (seen.has(key)) {
      return false;
    }
    seen.add(key);
    return true;
  });
}

function sortPromptItems(items: PromptPickerItem[]) {
  return [...items].sort((a, b) => getPromptSortOrder(a, 0) - getPromptSortOrder(b, 0));
}

function getPromptIcon(item: PromptPickerItem) {
  const iconKey = item.icon || (item.id ? defaultPromptIconById[item.id] : "");
  return promptIconMap[iconKey || ""] || Images;
}

function getPromptDescription(item: PromptPickerItem) {
  return item.description || summarizeBananaPrompt(item);
}

function withTimeout<T>(promise: Promise<T>, timeoutMs: number) {
  let timeoutId: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<T>((_, reject) => {
    timeoutId = setTimeout(() => reject(new Error("提示词管理接口响应超时")), timeoutMs);
  });
  return Promise.race([promise, timeout]).finally(() => {
    if (timeoutId) {
      clearTimeout(timeoutId);
    }
  });
}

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
      // Fall back to clipboard
    }
  }
  await navigator.clipboard.writeText(shareUrl);
  return "copied";
}

type ImageComposerProps = {
  mode: ImageConversationMode;
  prompt: string;
  model: string;
  defaultModel: string;
  modelOptions: string[];
  modelSource?: string;
  isLoadingModels?: boolean;
  imageCount: string;
  imageSize: string;
  availableQuota: string;
  activeTaskCount: number;
  referenceImages: Array<{ name: string; dataUrl: string }>;
  textareaRef: RefObject<HTMLTextAreaElement | null>;
  fileInputRef: RefObject<HTMLInputElement | null>;
  onModeChange: (value: ImageConversationMode) => void;
  onPromptChange: (value: string) => void;
  onModelChange: (value: string) => void;
  onImageCountChange: (value: string) => void;
  onImageSizeChange: (value: string) => void;
  onSubmit: () => void | Promise<void>;
  onPickReferenceImage: () => void;
  onReferenceImageChange: (files: File[]) => void | Promise<void>;
  onRemoveReferenceImage: (index: number) => void;
};

const imageSizeOptions = [
  { value: "", label: "自动比例", short: "自动", boxClass: "h-3 w-3 border-dashed" },
  { value: "1:1", label: "1:1 正方形", short: "1:1", boxClass: "h-3 w-3" },
  { value: "4:3", label: "4:3 横版", short: "4:3", boxClass: "h-2.5 w-3.5" },
  { value: "3:4", label: "3:4 竖版", short: "3:4", boxClass: "h-3.5 w-2.5" },
  { value: "16:9", label: "16:9 宽屏", short: "16:9", boxClass: "h-2 w-3.5" },
  { value: "9:16", label: "9:16 手机竖屏", short: "9:16", boxClass: "h-3.5 w-2" },
];

export function ImageComposer({
  mode,
  prompt,
  model,
  defaultModel,
  modelOptions,
  modelSource,
  isLoadingModels = false,
  imageCount,
  imageSize,
  activeTaskCount,
  referenceImages,
  textareaRef,
  fileInputRef,
  onModeChange,
  onPromptChange,
  onModelChange,
  onImageCountChange,
  onImageSizeChange,
  onSubmit,
  onPickReferenceImage,
  onReferenceImageChange,
  onRemoveReferenceImage,
}: ImageComposerProps) {
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [lightboxIndex, setLightboxIndex] = useState(0);
  const [isSizeMenuOpen, setIsSizeMenuOpen] = useState(false);
  const [isModelMenuOpen, setIsModelMenuOpen] = useState(false);
  const [modelQuery, setModelQuery] = useState("");
  const [isQuickPresetOpen, setIsQuickPresetOpen] = useState(false);
  const [isPromptLibraryOpen, setIsPromptLibraryOpen] = useState(false);
  const [bananaPromptStatus, setBananaPromptStatus] = useState<BananaPromptStatus>("idle");
  const [bananaPromptError, setBananaPromptError] = useState("");
  const [bananaPrompts, setBananaPrompts] = useState<PromptPickerItem[]>(defaultPromptItems);
  const [bananaPromptQuery, setBananaPromptQuery] = useState("");
  const [bananaPromptCategory, setBananaPromptCategory] = useState<PromptCategorySelection>(ALL_PROMPT_CATEGORY);
  const [bananaPromptRetryKey, setBananaPromptRetryKey] = useState(0);

  const lightboxImages = useMemo(
    () => referenceImages.map((image, index) => ({ id: `${image.name}-${index}`, src: image.dataUrl })),
    [referenceImages],
  );

  const activeSizeOption = imageSizeOptions.find((option) => option.value === imageSize) || imageSizeOptions[0];
  const displayModel = (model || defaultModel || modelOptions[0] || "gpt-image-2").trim() || "gpt-image-2";
  const filteredModelOptions = useMemo(() => {
    const query = modelQuery.trim().toLowerCase();
    if (!query) {
      return modelOptions;
    }
    return modelOptions.filter((option) => option.toLowerCase().includes(query));
  }, [modelOptions, modelQuery]);

  const quickPromptItems = useMemo(() => {
    const selected = sortPromptItems(bananaPrompts.filter((item) => item.quick_access)).slice(0, QUICK_PROMPT_COUNT);
    if (selected.length >= QUICK_PROMPT_COUNT) {
      return selected;
    }
    const selectedIds = new Set(selected.map((item) => item.id).filter(Boolean));
    const fallbackItems = defaultPromptItems
      .filter((item) => !item.id || !selectedIds.has(item.id))
      .slice(0, QUICK_PROMPT_COUNT - selected.length);
    return [...selected, ...fallbackItems];
  }, [bananaPrompts]);

  const morePromptItems = useMemo(
    () => uniquePromptItems([...quickPromptItems, ...bananaPrompts]),
    [bananaPrompts, quickPromptItems],
  );

  const bananaPromptCategoryGroups = useMemo(
    () => buildPromptCategoryGroups(morePromptItems),
    [morePromptItems],
  );

  const effectiveBananaPromptCategory = useMemo<PromptCategorySelection>(() => {
    if (!bananaPromptCategory.category) {
      return ALL_PROMPT_CATEGORY;
    }
    const group = bananaPromptCategoryGroups.find((entry) => entry.category === bananaPromptCategory.category);
    if (!group) {
      return ALL_PROMPT_CATEGORY;
    }
    if (
      bananaPromptCategory.subCategory &&
      !group.subCategories.some((sub) => sub.name === bananaPromptCategory.subCategory)
    ) {
      return { category: group.category, subCategory: null };
    }
    return bananaPromptCategory;
  }, [bananaPromptCategory, bananaPromptCategoryGroups]);

  const filteredBananaPrompts = useMemo(() => {
    const query = bananaPromptQuery.trim().toLowerCase();
    return morePromptItems.filter((item) => {
      if (!matchesPromptCategorySelection(item, effectiveBananaPromptCategory)) {
        return false;
      }
      if (!query) {
        return true;
      }
      return [item.title, item.description, item.prompt, item.category, item.sub_category, item.author]
        .filter(Boolean)
        .some((value) => String(value).toLowerCase().includes(query));
    });
  }, [bananaPromptQuery, effectiveBananaPromptCategory, morePromptItems]);

  const handleBananaPromptSelect = (item: PromptPickerItem) => {
    onModeChange(normalizePromptMode(item.mode));
    onPromptChange(item.prompt);
    if (item.image_size) {
      onImageSizeChange(item.image_size);
    }
    if (item.image_count) {
      onImageCountChange(item.image_count);
    }
    setIsQuickPresetOpen(false);
    setIsPromptLibraryOpen(false);
    window.requestAnimationFrame(() => textareaRef.current?.focus());
  };

  const handleClearPrompt = () => {
    onPromptChange("");
    window.requestAnimationFrame(() => textareaRef.current?.focus());
  };

  const handleCopyPrompt = async () => {
    const cleaned = prompt.trim();
    if (!cleaned) {
      toast.error("没有可复制的提示词");
      return;
    }
    await navigator.clipboard.writeText(cleaned);
    toast.success("提示词已复制");
  };

  const handleSharePrompt = async () => {
    const cleaned = prompt.trim();
    if (!cleaned) {
      toast.error("没有可分享的提示词");
      return;
    }
    try {
      const result = await sharePromptPayload({
        title: buildPromptShareTitle(cleaned),
        description: mode === "edit" ? "图生图提示词" : "文生图提示词",
        prompt: cleaned,
        mode,
        image_size: imageSize,
        image_count: imageCount,
      });
      toast.success(result === "shared" ? "分享已打开" : "分享链接已复制");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "分享失败");
    }
  };

  useEffect(() => {
    const controller = new AbortController();
    const loadBananaPrompts = async () => {
      setBananaPromptStatus("loading");
      setBananaPromptError("");
      try {
        let items: PromptPickerItem[] = [];
        let apiErrorMessage = "";
        try {
          const payload = await withTimeout(fetchPromptLibrary(), PROMPT_LIBRARY_API_TIMEOUT_MS);
          items = normalizeBananaPromptsPayload(payload);
        } catch (error) {
          apiErrorMessage = error instanceof Error ? error.message : "";
          items = [];
        }
        if (items.length === 0) {
          const response = await fetch(BANANA_PROMPTS_URL, {
            signal: controller.signal,
            cache: "no-store",
          });
          if (!response.ok) {
            throw new Error(`本地资源返回 ${response.status}`);
          }
          items = normalizeBananaPromptsPayload(await response.json());
        }
        if (items.length === 0) {
          throw new Error("未读取到可用提示词");
        }
        setBananaPrompts(sortPromptItems(mergePromptItems(defaultPromptItems, items)));
        setBananaPromptError(apiErrorMessage);
        setBananaPromptStatus("success");
      } catch (error) {
        if (controller.signal.aborted) {
          return;
        }
        const message = error instanceof Error ? error.message : "提示词加载失败";
        setBananaPromptError(message);
        setBananaPrompts(defaultPromptItems);
        setBananaPromptStatus("error");
      }
    };

    void loadBananaPrompts();
    return () => {
      controller.abort();
    };
  }, [bananaPromptRetryKey]);

  const handleTextareaPaste = (event: ClipboardEvent<HTMLTextAreaElement>) => {
    const imageFiles = Array.from(event.clipboardData.files).filter((file) => file.type.startsWith("image/"));
    if (imageFiles.length === 0) {
      return;
    }

    event.preventDefault();
    void onReferenceImageChange(imageFiles);
  };

  const canSubmit = Boolean(prompt.trim()) && (mode !== "edit" || referenceImages.length > 0);
  const countRef = useRef<HTMLInputElement>(null);

  return (
    <>
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        multiple
        className="hidden"
        onChange={(event) => {
          void onReferenceImageChange(Array.from(event.target.files || []));
        }}
      />

      <ImageLightbox
        images={lightboxImages}
        currentIndex={lightboxIndex}
        open={lightboxOpen}
        onOpenChange={setLightboxOpen}
        onIndexChange={setLightboxIndex}
      />

      {/* Floating Gallery Prompt Dock */}
      <div className="yan-dock mx-auto w-full max-w-[940px] rounded-2xl backdrop-blur-md transition-[border-color,box-shadow] focus-within:border-foreground/35">
        {/* Reference Image Strip (when reference images exist or edit mode needs an upload) */}
        {referenceImages.length > 0 ? (
          <div className="flex flex-wrap items-center gap-2 border-b border-border/80 px-4 py-2.5">
            {referenceImages.map((image, index) => (
              <div key={`${image.name}-${index}`} className="relative size-12">
                <button
                  type="button"
                  onClick={() => {
                    setLightboxIndex(index);
                    setLightboxOpen(true);
                  }}
                  className="size-12 cursor-zoom-in overflow-hidden rounded-lg border border-border bg-secondary"
                  aria-label={`预览参考图 ${image.name || index + 1}`}
                >
                  <img
                    src={image.dataUrl}
                    alt={image.name || `参考图 ${index + 1}`}
                    className="h-full w-full object-cover"
                  />
                </button>
                <button
                  type="button"
                  onClick={() => onRemoveReferenceImage(index)}
                  className="absolute -top-1.5 -right-1.5 inline-flex size-4 cursor-pointer items-center justify-center rounded-full border border-border bg-card text-muted-foreground shadow-xs transition-colors hover:border-red-300 hover:text-[#b42d19]"
                  aria-label={`移除参考图 ${image.name || index + 1}`}
                >
                  <X className="size-2.5" />
                </button>
              </div>
            ))}
            <button
              type="button"
              onClick={onPickReferenceImage}
              className="inline-flex h-12 cursor-pointer items-center gap-1.5 rounded-lg border border-dashed border-border px-3 text-xs font-medium text-muted-foreground transition-colors hover:border-foreground/35 hover:bg-secondary/60 hover:text-foreground"
            >
              <ImagePlus className="size-3.5" />
              继续添加
            </button>
          </div>
        ) : mode === "edit" ? (
          <div className="flex items-center justify-between gap-3 border-b border-border/80 bg-background/60 px-4 py-2 text-xs">
            <span className="text-muted-foreground">图生图模式需要先添加至少 1 张参考图（也可直接 Ctrl+V 粘贴）</span>
            <Button type="button" variant="outline" size="sm" className="h-7 rounded-md px-2.5" onClick={onPickReferenceImage}>
              <ImagePlus className="size-3.5" />
              选择参考图
            </Button>
          </div>
        ) : null}

        {/* Textarea Prompt Field */}
        <div
          className="relative flex items-start gap-2 px-4 pt-3 pb-2"
          onClick={() => textareaRef.current?.focus()}
        >
          <Textarea
            ref={textareaRef}
            value={prompt}
            onChange={(event) => onPromptChange(event.target.value)}
            onPaste={handleTextareaPaste}
            rows={2}
            placeholder={
              mode === "edit"
                ? "描述你希望如何修改参考图（Enter 发送，Shift+Enter 换行，支持粘贴图片）"
                : "输入你想生成的画面描述（Enter 发送，Shift+Enter 换行，也可直接粘贴参考图）"
            }
            onKeyDown={(event) => {
              if (event.key === "Enter" && !event.shiftKey) {
                event.preventDefault();
                void onSubmit();
              }
            }}
            className="min-h-[54px] max-h-[168px] flex-1 resize-none border-0 bg-transparent px-0 py-0.5 text-sm leading-6 text-foreground shadow-none placeholder:text-muted-foreground focus-visible:ring-0"
          />

          {prompt ? (
            <div className="flex shrink-0 items-center gap-0.5 pt-0.5">
              <button
                type="button"
                onClick={(event) => {
                  event.stopPropagation();
                  void handleCopyPrompt();
                }}
                aria-label="复制当前提示词"
                title="复制提示词"
                className="inline-flex size-7 cursor-pointer items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
              >
                <Copy className="size-3.5" />
              </button>
              <button
                type="button"
                onClick={(event) => {
                  event.stopPropagation();
                  void handleSharePrompt();
                }}
                aria-label="分享当前提示词"
                title="分享提示词"
                className="inline-flex size-7 cursor-pointer items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
              >
                <Share2 className="size-3.5" />
              </button>
              <button
                type="button"
                onClick={(event) => {
                  event.stopPropagation();
                  handleClearPrompt();
                }}
                aria-label="清空提示词"
                title="清空"
                className="inline-flex size-7 cursor-pointer items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
              >
                <X className="size-3.5" />
              </button>
            </div>
          ) : null}
        </div>

        {/* Bottom Dock Controls Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border/75 px-3 py-2.5 sm:px-4">
          <div className="flex flex-wrap items-center gap-1.5">
            {/* Mode Switch */}
            <div role="tablist" aria-label="创作模式" className="inline-flex rounded-lg bg-secondary p-0.5">
              <ModeButton active={mode === "generate"} onClick={() => onModeChange("generate")}>
                文生图
              </ModeButton>
              <ModeButton active={mode === "edit"} onClick={() => onModeChange("edit")}>
                图生图
              </ModeButton>
            </div>

            {/* Always-accessible reference image button */}
            <button
              type="button"
              onClick={onPickReferenceImage}
              className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg border border-border bg-card px-2.5 text-xs font-medium text-foreground transition-colors hover:border-[var(--yan-border-strong)] hover:bg-secondary"
              title="上传参考图"
            >
              <ImagePlus className="size-3.5 text-muted-foreground" />
              <span className="hidden sm:inline">参考图</span>
              {referenceImages.length > 0 ? (
                <span className="font-mono text-[11px] tabular-nums text-muted-foreground">({referenceImages.length})</span>
              ) : null}
            </button>

            {/* Visual Aspect Ratio Popover */}
            <Popover open={isSizeMenuOpen} onOpenChange={setIsSizeMenuOpen}>
              <PopoverTrigger asChild>
                <button
                  type="button"
                  className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg border border-border bg-card px-2.5 text-xs font-medium text-foreground transition-colors hover:border-[var(--yan-border-strong)] hover:bg-secondary"
                  aria-label="选择画面比例"
                >
                  <span className={cn("inline-block rounded-[2px] border border-foreground/70", activeSizeOption.boxClass)} />
                  <span className="font-mono tabular-nums">{activeSizeOption.short}</span>
                  <ChevronDown className="size-3 text-muted-foreground" />
                </button>
              </PopoverTrigger>
              <PopoverContent align="start" side="top" sideOffset={8} className="w-52 p-1.5">
                <div className="space-y-0.5">
                  {imageSizeOptions.map((option) => {
                    const active = option.value === imageSize;
                    return (
                      <button
                        key={option.label}
                        type="button"
                        onClick={() => {
                          onImageSizeChange(option.value);
                          setIsSizeMenuOpen(false);
                        }}
                        className={cn(
                          "flex w-full cursor-pointer items-center justify-between rounded-lg px-2.5 py-2 text-left text-xs transition-colors",
                          active ? "bg-primary font-medium text-primary-foreground" : "text-foreground hover:bg-secondary",
                        )}
                      >
                        <span className="flex items-center gap-2.5">
                          <span
                            className={cn(
                              "inline-block rounded-[2px] border",
                              option.boxClass,
                              active ? "border-white" : "border-foreground/65",
                            )}
                          />
                          <span>{option.label}</span>
                        </span>
                        {active ? <Check className="size-3.5" /> : null}
                      </button>
                    );
                  })}
                </div>
              </PopoverContent>
            </Popover>

            {/* Count Input */}
            <div
              onClick={() => countRef.current?.focus()}
              className="inline-flex h-8 cursor-text items-center gap-1 rounded-lg border border-border bg-card px-2.5 text-xs"
            >
              <label htmlFor="composer-image-count" className="text-muted-foreground">
                张数
              </label>
              <input
                ref={countRef}
                id="composer-image-count"
                type="number"
                min="1"
                max="10"
                step="1"
                value={imageCount}
                onChange={(event) => onImageCountChange(event.target.value)}
                className="w-7 bg-transparent text-center font-mono text-xs font-semibold tabular-nums text-foreground outline-none"
              />
            </div>

            {/* Quick Presets Popover (cleanly replaces the old awkward 3-card orphan grid) */}
            <Popover open={isQuickPresetOpen} onOpenChange={setIsQuickPresetOpen}>
              <PopoverTrigger asChild>
                <button
                  type="button"
                  className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg border border-border bg-card px-2.5 text-xs font-medium text-foreground transition-colors hover:border-[var(--yan-border-strong)] hover:bg-secondary"
                >
                  <Sparkles className="size-3.5 text-muted-foreground" />
                  <span>快捷预设</span>
                </button>
              </PopoverTrigger>
              <PopoverContent align="start" side="top" sideOffset={8} className="w-[340px] p-2.5 sm:w-[400px]">
                <div className="mb-2 flex items-center justify-between px-1">
                  <span className="text-xs font-semibold text-foreground">快捷创作预设</span>
                  <button
                    type="button"
                    onClick={() => {
                      setIsQuickPresetOpen(false);
                      setIsPromptLibraryOpen(true);
                    }}
                    className="cursor-pointer text-xs font-medium text-muted-foreground hover:text-foreground hover:underline"
                  >
                    全部提示词库 →
                  </button>
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  {quickPromptItems.map((item, index) => {
                    const PresetIcon = getPromptIcon(item);
                    return (
                      <button
                        key={getPromptItemKey(item, index)}
                        type="button"
                        onClick={() => handleBananaPromptSelect(item)}
                        className="flex cursor-pointer items-center gap-2 rounded-xl border border-transparent p-2 text-left transition-colors hover:border-border hover:bg-secondary/75"
                      >
                        <span className="grid size-7 shrink-0 place-items-center rounded-lg bg-secondary text-foreground">
                          <PresetIcon className="size-3.5" />
                        </span>
                        <span className="min-w-0">
                          <span className="block truncate text-xs font-semibold text-foreground">{item.title}</span>
                          <span className="block truncate text-[11px] text-muted-foreground">
                            {getPromptDescription(item)}
                          </span>
                        </span>
                      </button>
                    );
                  })}
                </div>
              </PopoverContent>
            </Popover>

            {/* Full Prompt Library Modal Trigger */}
            <button
              type="button"
              onClick={() => setIsPromptLibraryOpen(true)}
              className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg border border-border bg-card px-2.5 text-xs font-medium text-foreground transition-colors hover:border-[var(--yan-border-strong)] hover:bg-secondary"
            >
              <BookOpen className="size-3.5 text-muted-foreground" />
              <span>提示词库</span>
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {activeTaskCount > 0 ? (
              <span className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[#feece8] px-2.5 text-xs font-medium tabular-nums text-[#b42d19]">
                <LoaderCircle className="size-3.5 animate-spin" />
                {activeTaskCount} 进行中
              </span>
            ) : null}

            {/* Model Selector Popover */}
            <Popover
              open={isModelMenuOpen}
              onOpenChange={(open) => {
                setIsModelMenuOpen(open);
                if (!open) {
                  setModelQuery("");
                }
              }}
            >
              <PopoverTrigger asChild>
                <button
                  type="button"
                  className="inline-flex h-8 max-w-[180px] cursor-pointer items-center gap-1.5 rounded-lg border border-border bg-card px-2.5 text-xs font-medium text-foreground transition-colors hover:border-[var(--yan-border-strong)] hover:bg-secondary sm:max-w-[230px]"
                  aria-label="选择生图模型"
                  title={displayModel}
                >
                  <span className="truncate font-mono text-[11px]">
                    {isLoadingModels && modelOptions.length === 0 ? "加载模型..." : displayModel}
                  </span>
                  <ChevronDown className="size-3 shrink-0 text-muted-foreground" />
                </button>
              </PopoverTrigger>
              <PopoverContent align="end" side="top" sideOffset={8} className="w-64 p-2">
                <div className="mb-1.5 flex items-center justify-between gap-2 px-1.5">
                  <span className="text-xs font-semibold text-foreground">选择生图模型</span>
                  <span className="font-mono text-[11px] tabular-nums text-muted-foreground">
                    {modelSource === "personal_channel" ? "个人渠道 · " : ""}
                    {modelOptions.length} 个可用
                  </span>
                </div>
                {modelOptions.length > 8 ? (
                  <div className="relative mb-1.5">
                    <Search className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground" />
                    <input
                      value={modelQuery}
                      onChange={(event) => setModelQuery(event.target.value)}
                      placeholder="搜索模型名"
                      aria-label="搜索生图模型"
                      className="h-8 w-full rounded-lg border border-input bg-background pr-2.5 pl-8 font-mono text-xs text-foreground outline-none transition-colors placeholder:font-sans placeholder:text-muted-foreground focus:border-primary focus:bg-card"
                    />
                  </div>
                ) : null}
                {isLoadingModels ? (
                  <div className="flex items-center justify-center gap-2 py-5 text-xs text-muted-foreground">
                    <LoaderCircle className="size-3.5 animate-spin" />
                    正在加载渠道模型...
                  </div>
                ) : filteredModelOptions.length === 0 ? (
                  <div className="px-2 py-4 text-center text-xs leading-5 text-muted-foreground">
                    {modelOptions.length === 0 ? "当前暂无已启用渠道的可用模型" : "没有匹配的模型"}
                  </div>
                ) : (
                  <div className="max-h-60 space-y-0.5 overflow-y-auto">
                    {filteredModelOptions.map((option) => {
                      const active = option === displayModel;
                      const isDefault = option === defaultModel;
                      return (
                        <button
                          key={option}
                          type="button"
                          onClick={() => {
                            onModelChange(option);
                            setIsModelMenuOpen(false);
                            setModelQuery("");
                          }}
                          className={cn(
                            "flex w-full cursor-pointer items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left text-xs transition-colors",
                            active ? "bg-primary font-medium text-primary-foreground" : "text-foreground hover:bg-secondary",
                          )}
                        >
                          <span className="flex min-w-0 items-center gap-1.5">
                            <span className="truncate font-mono text-[11px]" title={option}>
                              {option}
                            </span>
                            {isDefault ? (
                              <span
                                className={cn(
                                  "shrink-0 rounded px-1 py-0.5 text-[10px] leading-none",
                                  active
                                    ? "bg-primary-foreground/15 text-primary-foreground"
                                    : "bg-secondary text-muted-foreground",
                                )}
                              >
                                默认
                              </span>
                            ) : null}
                          </span>
                          {active ? <Check className="size-3.5 shrink-0" /> : null}
                        </button>
                      );
                    })}
                  </div>
                )}
              </PopoverContent>
            </Popover>

            <Button
              type="button"
              onClick={() => void onSubmit()}
              disabled={!canSubmit}
              className="h-9 rounded-xl px-4"
              aria-label={mode === "edit" ? "编辑图片" : "生成图片"}
            >
              <ArrowUp className="size-4" />
              <span>{mode === "edit" ? "编辑图片" : "生成图片"}</span>
            </Button>
          </div>
        </div>
      </div>

      {/* Prompt Library Modal (100% preserved) */}
      <Dialog open={isPromptLibraryOpen} onOpenChange={setIsPromptLibraryOpen}>
        <DialogContent className="flex h-[84vh] w-[min(94vw,1060px)] max-w-none flex-col overflow-hidden rounded-2xl p-0">
          <DialogHeader className="border-b border-border px-5 pt-5 pb-4 sm:px-6">
            <div className="flex flex-col gap-3 pr-10 sm:flex-row sm:items-start sm:justify-between sm:pr-12">
              <div className="min-w-0">
                <DialogTitle>提示词库</DialogTitle>
                <DialogDescription className="mt-1 leading-6">
                  已加载 {morePromptItems.length} 条创作提示词，点击使用将自动填入并切换文生图或图生图模式。
                </DialogDescription>
              </div>
              <Button type="button" asChild variant="outline" size="sm" className="shrink-0">
                <a href="/prompt-manager">
                  <ExternalLink className="size-3.5" />
                  管理提示词
                </a>
              </Button>
            </div>
            <div className="mt-3 flex flex-col gap-2.5">
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <div className="relative min-w-0 flex-1">
                  <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    value={bananaPromptQuery}
                    onChange={(event) => setBananaPromptQuery(event.target.value)}
                    placeholder="搜索标题、作者、分类或提示词内容"
                    className="h-9 pl-9 shadow-none"
                  />
                </div>
                <div className="shrink-0 text-xs tabular-nums text-muted-foreground">
                  当前 {filteredBananaPrompts.length} / {morePromptItems.length} 条
                </div>
              </div>
              <PromptCategoryFilter
                groups={bananaPromptCategoryGroups}
                totalCount={morePromptItems.length}
                value={effectiveBananaPromptCategory}
                onChange={setBananaPromptCategory}
                compact
              />
            </div>
          </DialogHeader>

          <div className="min-h-0 flex-1 overflow-y-auto bg-background px-4 py-4 sm:px-6">
            {bananaPromptStatus === "loading" || bananaPromptStatus === "idle" ? (
              <div className="flex h-full min-h-[260px] items-center justify-center">
                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                  <LoaderCircle className="size-4 animate-spin text-foreground" />
                  正在读取提示词库
                </div>
              </div>
            ) : bananaPromptStatus === "error" ? (
              <div className="flex h-full min-h-[260px] items-center justify-center text-center">
                <div className="max-w-sm">
                  <div className="text-base font-semibold text-foreground">提示词库加载失败</div>
                  <p className="mt-2 text-sm leading-6 text-muted-foreground">{bananaPromptError || "请稍后重试。"}</p>
                  <Button
                    type="button"
                    variant="outline"
                    className="mt-4"
                    onClick={() => {
                      setBananaPromptStatus("idle");
                      setBananaPromptRetryKey((key) => key + 1);
                    }}
                  >
                    重新加载
                  </Button>
                </div>
              </div>
            ) : filteredBananaPrompts.length === 0 ? (
              <div className="flex h-full min-h-[260px] items-center justify-center text-sm text-muted-foreground">
                没有匹配的提示词
              </div>
            ) : (
              <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
                {filteredBananaPrompts.map((item, index) => {
                  const previewUrl = getBananaPromptPreviewUrl(item);
                  return (
                    <article
                      key={`${item.title}-${item.created || index}`}
                      className="flex flex-col overflow-hidden rounded-xl border border-border bg-card shadow-[var(--yan-shadow-rest)]"
                    >
                      <div className="aspect-[4/3] bg-secondary">
                        {previewUrl ? (
                          <img
                            src={previewUrl}
                            alt={`${item.title} 示例图`}
                            loading="lazy"
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <div className="flex h-full items-center justify-center text-muted-foreground">
                            <Images className="size-8" />
                          </div>
                        )}
                      </div>
                      <div className="flex flex-1 flex-col gap-3 p-4">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <Badge variant={normalizePromptMode(item.mode) === "edit" ? "info" : "success"}>
                            {getPromptModeLabel(item.mode)}
                          </Badge>
                          <Badge variant="outline">{getPromptCategoryLabel(item)}</Badge>
                        </div>
                        <div className="min-w-0">
                          <h3 className="line-clamp-2 text-sm font-semibold leading-5 text-foreground">{item.title}</h3>
                          <p className="mt-1.5 line-clamp-3 text-xs leading-5 text-muted-foreground">
                            {getPromptDescription(item)}
                          </p>
                        </div>
                        <div className="mt-auto flex items-center justify-between gap-3 border-t border-border/60 pt-3">
                          <div className="min-w-0 truncate text-xs text-muted-foreground">
                            {item.author ? `作者 ${item.author}` : "提示词库"}
                          </div>
                          <Button
                            type="button"
                            size="sm"
                            className="shrink-0"
                            onClick={() => handleBananaPromptSelect(item)}
                          >
                            使用
                          </Button>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}

function ModeButton({
  active,
  children,
  onClick,
}: {
  active: boolean;
  children: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      role="tab"
      aria-selected={active}
      onClick={onClick}
      className={cn(
        "h-7 cursor-pointer rounded-md px-2.5 text-xs font-medium transition-colors outline-none focus-visible:ring-2 focus-visible:ring-primary/35",
        active ? "bg-card font-semibold text-foreground shadow-xs" : "text-muted-foreground hover:text-foreground",
      )}
    >
      {children}
    </button>
  );
}
