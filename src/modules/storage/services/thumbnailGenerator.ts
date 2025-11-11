/**
 * 縮圖生成器
 * 支援圖片與影片縮圖生成
 */

const THUMBNAIL_SIZE = 200; // 縮圖最大尺寸 (200x200)
const THUMBNAIL_QUALITY = 0.8; // JPEG 品質

/**
 * 為圖片生成縮圖
 */
export async function generateImageThumbnail(file: File): Promise<Blob> {
  // 使用 createImageBitmap 以獲得更好的效能
  const imageBitmap = await createImageBitmap(file);

  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('無法建立 Canvas context');

  // 計算縮放比例（保持比例）
  const scale = Math.min(
    THUMBNAIL_SIZE / imageBitmap.width,
    THUMBNAIL_SIZE / imageBitmap.height
  );

  canvas.width = Math.floor(imageBitmap.width * scale);
  canvas.height = Math.floor(imageBitmap.height * scale);

  // 繪製縮圖
  ctx.drawImage(imageBitmap, 0, 0, canvas.width, canvas.height);

  // 轉換為 Blob
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) {
          resolve(blob);
        } else {
          reject(new Error('無法生成縮圖 Blob'));
        }
      },
      'image/jpeg',
      THUMBNAIL_QUALITY
    );
  });
}

/**
 * 為影片生成縮圖（擷取第 1 秒畫面）
 */
export async function generateVideoThumbnail(file: File): Promise<Blob> {
  return new Promise((resolve, reject) => {
    const video = document.createElement('video');
    video.preload = 'metadata';
    video.muted = true;
    video.playsInline = true;

    const objectUrl = URL.createObjectURL(file);
    video.src = objectUrl;

    // 監聽 metadata 載入完成
    video.addEventListener('loadedmetadata', () => {
      // 跳到第 1 秒（或影片長度的 5%，取較小者）
      const seekTime = Math.min(1, video.duration * 0.05);
      video.currentTime = seekTime;
    });

    // 監聽 seek 完成
    video.addEventListener('seeked', async () => {
      try {
        const canvas = document.createElement('canvas');
        const ctx = canvas.getContext('2d');
        if (!ctx) throw new Error('無法建立 Canvas context');

        // 計算縮放比例
        const scale = Math.min(
          THUMBNAIL_SIZE / video.videoWidth,
          THUMBNAIL_SIZE / video.videoHeight
        );

        canvas.width = Math.floor(video.videoWidth * scale);
        canvas.height = Math.floor(video.videoHeight * scale);

        // 繪製影片畫面
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

        // 轉換為 Blob
        canvas.toBlob(
          (blob) => {
            URL.revokeObjectURL(objectUrl);

            if (blob) {
              resolve(blob);
            } else {
              reject(new Error('無法生成影片縮圖 Blob'));
            }
          },
          'image/jpeg',
          THUMBNAIL_QUALITY
        );
      } catch (error) {
        URL.revokeObjectURL(objectUrl);
        reject(error);
      }
    });

    // 錯誤處理
    video.addEventListener('error', () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error(`無法載入影片: ${video.error?.message || 'Unknown error'}`));
    });
  });
}

/**
 * 讀取圖片尺寸
 */
export async function getImageDimensions(
  file: File
): Promise<{ width: number; height: number }> {
  const imageBitmap = await createImageBitmap(file);
  return {
    width: imageBitmap.width,
    height: imageBitmap.height,
  };
}

/**
 * 讀取影片尺寸與時長
 */
export async function getVideoDimensions(
  file: File
): Promise<{ width: number; height: number; duration: number }> {
  return new Promise((resolve, reject) => {
    const video = document.createElement('video');
    video.preload = 'metadata';
    video.muted = true;

    const objectUrl = URL.createObjectURL(file);
    video.src = objectUrl;

    video.addEventListener('loadedmetadata', () => {
      URL.revokeObjectURL(objectUrl);

      resolve({
        width: video.videoWidth,
        height: video.videoHeight,
        duration: video.duration,
      });
    });

    video.addEventListener('error', () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('無法讀取影片元數據'));
    });
  });
}
