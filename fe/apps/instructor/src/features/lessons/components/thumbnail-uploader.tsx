import type { ComponentProps } from "react";
import { ThumbnailUploader as SharedThumbnailUploader } from "@fe/components/lesson-media/thumbnail-uploader";

export function ThumbnailUploader(props: Omit<ComponentProps<typeof SharedThumbnailUploader>, "cropPreview">) {
  return <SharedThumbnailUploader {...props} cropPreview />;
}
