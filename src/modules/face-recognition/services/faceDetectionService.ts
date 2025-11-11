/**
 * Face Detection Service
 * 使用 BlazeFace 進行人臉檢測
 */

import * as blazeface from '@tensorflow-models/blazeface';
import '@tensorflow/tfjs-core';
import '@tensorflow/tfjs-converter';
import '@tensorflow/tfjs-backend-webgl';
import type { DetectedFace, FaceRecognitionResult } from '../types';

class FaceDetectionService {
  private model: blazeface.BlazeFaceModel | null = null;
  private initPromise: Promise<void> | null = null;

  /**
   * 初始化模型
   */
  async initialize(): Promise<void> {
    if (this.model) return;
    if (this.initPromise) return this.initPromise;

    this.initPromise = (async () => {
      console.log('[FaceDetection] Loading BlazeFace model...');
      const startTime = Date.now();

      this.model = await blazeface.load();

      const loadTime = Date.now() - startTime;
      console.log(`[FaceDetection] Model loaded in ${loadTime}ms`);
    })();

    return this.initPromise;
  }

  /**
   * 檢測圖片中的人臉
   * @param imageElement - HTMLImageElement 或 HTMLCanvasElement
   * @param photoId - 照片 ID（用於記錄）
   * @returns 檢測結果
   */
  async detectFaces(
    imageElement: HTMLImageElement | HTMLCanvasElement,
    photoId: string
  ): Promise<FaceRecognitionResult> {
    await this.initialize();
    if (!this.model) throw new Error('Model not initialized');

    const startTime = Date.now();

    try {
      // 使用 BlazeFace 檢測
      const predictions = await this.model.estimateFaces(imageElement, false);

      // 轉換為我們的格式
      const faces: DetectedFace[] = predictions.map((prediction) => {
        const [x, y] = prediction.topLeft as [number, number];
        const [x2, y2] = prediction.bottomRight as [number, number];

        const face: DetectedFace = {
          box: {
            x,
            y,
            width: x2 - x,
            height: y2 - y,
          },
          probability: prediction.probability ? prediction.probability[0] : 0.9,
        };

        // 加入關鍵點（如果有）
        if (prediction.landmarks) {
          face.landmarks = {
            leftEye: prediction.landmarks[0] as [number, number],
            rightEye: prediction.landmarks[1] as [number, number],
            nose: prediction.landmarks[2] as [number, number],
            mouth: prediction.landmarks[3] as [number, number],
          };
        }

        return face;
      });

      const processingTime = Date.now() - startTime;
      console.log(
        `[FaceDetection] Detected ${faces.length} face(s) in ${processingTime}ms for photo ${photoId}`
      );

      return {
        photoId,
        faces,
        processingTime,
      };
    } catch (error) {
      console.error('[FaceDetection] Detection failed:', error);
      throw error;
    }
  }

  /**
   * 從 Blob 檢測人臉
   */
  async detectFacesFromBlob(blob: Blob, photoId: string): Promise<FaceRecognitionResult> {
    const imageElement = await this.blobToImage(blob);
    return this.detectFaces(imageElement, photoId);
  }

  /**
   * 批次檢測多張照片
   */
  async detectFacesBatch(
    images: { blob: Blob; photoId: string }[]
  ): Promise<FaceRecognitionResult[]> {
    await this.initialize();

    const results: FaceRecognitionResult[] = [];

    for (const { blob, photoId } of images) {
      try {
        const result = await this.detectFacesFromBlob(blob, photoId);
        results.push(result);
      } catch (error) {
        console.error(`[FaceDetection] Failed to process photo ${photoId}:`, error);
        // 繼續處理其他照片
        results.push({
          photoId,
          faces: [],
          processingTime: 0,
        });
      }
    }

    return results;
  }

  /**
   * 檢查模型是否已載入
   */
  isReady(): boolean {
    return this.model !== null;
  }

  /**
   * 釋放模型資源
   */
  async dispose(): Promise<void> {
    if (this.model) {
      console.log('[FaceDetection] Disposing model');
      this.model = null;
      this.initPromise = null;
    }
  }

  // ============ Helper Methods ============

  /**
   * 將 Blob 轉換為 Image
   */
  private blobToImage(blob: Blob): Promise<HTMLImageElement> {
    return new Promise((resolve, reject) => {
      const url = URL.createObjectURL(blob);
      const img = new Image();

      img.onload = () => {
        URL.revokeObjectURL(url);
        resolve(img);
      };

      img.onerror = (error) => {
        URL.revokeObjectURL(url);
        reject(error);
      };

      img.src = url;
    });
  }
}

export const faceDetectionService = new FaceDetectionService();
