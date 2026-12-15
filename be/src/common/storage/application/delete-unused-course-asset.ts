import type { EntityManager } from 'typeorm';
import type { FileStorage } from '../domain/interface/file-storage.interface';

export async function deleteUnusedCourseAsset(
  db: Pick<EntityManager, 'query'>,
  storage: FileStorage,
  key: string,
): Promise<void> {
  if (/^https?:\/\//i.test(key)) return;

  // Course versions share R2 keys when cloned. Keep the asset while any
  // version still references it, including archived and suspended versions.
  const [used] = await db.query(
    `SELECT 1 FROM (
      SELECT 1 FROM courses WHERE thumbnail=$1 AND deleted_at IS NULL
      UNION ALL
      SELECT 1 FROM lessons WHERE (thumbnail=$1 OR video_source=$1) AND deleted_at IS NULL
      UNION ALL
      SELECT 1 FROM lesson_materials WHERE file_key=$1
    ) references_to_asset LIMIT 1`,
    [key],
  );
  if (!used) await storage.delete(key);
}
