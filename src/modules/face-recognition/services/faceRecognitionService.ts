/**
 * Face Recognition Service
 * 使用 face-api.js 進行人臉檢測與識別
 * 提供臉部特徵向量 (128維) 用於人臉比對
 */

import * as faceapi from 'face-api.js';
import type { DetectedFace, FaceRecognitionResult } from '../types';

class FaceRecognitionService {
  private modelsLoaded = false;
  private initPromise: Promise<void> | null = null;

  /**
   * 初始化模型
   * 載入 SSD MobileNet (檢測) + FaceLandmark68Net (關鍵點) + FaceRecognitionNet (識別)
   */
  async initialize(): Promise<void> {
    if (this.modelsLoaded) return;
    if (this.initPromise) return this.initPromise;

    this.initPromise = (async () => {
      console.log('[FaceRecognition] Loading face-api.js models...');
      const startTime = Date.now();

      // 模型檔案路徑 (需要放在 public/models/)
      const MODEL_URL = '/models';

      try {
        // 載入必要的模型
        await Promise.all([
          faceapi.nets.ssdMobilenetv1.loadFromUri(MODEL_URL), // 人臉檢測
          faceapi.nets.faceLandmark68Net.loadFromUri(MODEL_URL), // 關鍵點檢測
          faceapi.nets.faceRecognitionNet.loadFromUri(MODEL_URL), // 人臉識別 (提供 128 維特徵向量)
        ]);

        this.modelsLoaded = true;
        const loadTime = Date.now() - startTime;
        console.log(`[FaceRecognition] Models loaded in ${loadTime}ms`);
      } catch (error) {
        console.error('[FaceRecognition] Failed to load models:', error);
        throw new Error(
          'Failed to load face recognition models. Please ensure model files are in public/models/'
        );
      }
    })();

    return this.initPromise;
  }

  /**
   * 檢測圖片中的人臉並提取特徵向量
   * @param imageElement - HTMLImageElement 或 HTMLCanvasElement
   * @param photoId - 照片 ID（用於記錄）
   * @returns 檢測結果，包含臉部資訊和特徵向量
   */
  async detectFaces(
    imageElement: HTMLImageElement | HTMLCanvasElement,
    photoId: string
  ): Promise<FaceRecognitionResult> {
    await this.initialize();
    if (!this.modelsLoaded) throw new Error('Models not loaded');

    const startTime = Date.now();

    try {
      // 檢測人臉 + 關鍵點 + 特徵向量
      const detections = await faceapi
        .detectAllFaces(imageElement)
        .withFaceLandmarks()
        .withFaceDescriptors();

      // 轉換為我們的格式
      const faces: DetectedFace[] = detections.map((detection) => {
        const box = detection.detection.box;

        const face: DetectedFace = {
          box: {
            x: box.x,
            y: box.y,
            width: box.width,
            height: box.height,
          },
          probability: detection.detection.score,
        };

        // 加入關鍵點
        if (detection.landmarks) {
          const positions = detection.landmarks.positions;
          face.landmarks = {
            leftEye: [positions[36].x, positions[36].y], // 左眼
            rightEye: [positions[45].x, positions[45].y], // 右眼
            nose: [positions[30].x, positions[30].y], // 鼻尖
            mouth: [positions[48].x, positions[48].y], // 嘴巴左側
          };
        }

        return face;
      });

      const processingTime = Date.now() - startTime;
      console.log(
        `[FaceRecognition] Detected ${faces.length} face(s) in ${processingTime}ms for photo ${photoId}`
      );

      // 提取特徵向量
      const descriptors = detections.map((d) => (d.descriptor ? Array.from(d.descriptor) : []));

      return {
        photoId,
        faces,
        processingTime,
        descriptors,
      };
    } catch (error) {
      console.error('[FaceRecognition] Detection failed:', error);
      throw error;
    }
  }

  /**
   * 從 Blob 檢測人臉
   * 優化：縮小圖片尺寸以加速處理
   */
  async detectFacesFromBlob(blob: Blob, photoId: string): Promise<FaceRecognitionResult> {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();

      reader.onload = async (e) => {
        try {
          const dataUrl = e.target?.result as string;
          const img = new Image();

          img.onload = async () => {
            try {
              const { width, height } = img;
              console.log('[FaceRecognition] Original image size:', { width, height });

              // 優化：如果圖片太大，縮小到最大 1024px 以加速處理
              const maxSize = 1024;
              let processImg = img;

              if (width > maxSize || height > maxSize) {
                const scale = Math.min(maxSize / width, maxSize / height);
                const scaledWidth = Math.floor(width * scale);
                const scaledHeight = Math.floor(height * scale);

                // 建立縮小版本的 canvas
                const canvas = document.createElement('canvas');
                canvas.width = scaledWidth;
                canvas.height = scaledHeight;
                const ctx = canvas.getContext('2d');

                if (ctx) {
                  ctx.drawImage(img, 0, 0, scaledWidth, scaledHeight);
                  processImg = canvas as any; // canvas 可以當作 HTMLImageElement 使用
                  console.log('[FaceRecognition] Scaled image to:', { width: scaledWidth, height: scaledHeight });
                }
              }

              const result = await this.detectFaces(processImg, photoId);

              // 如果圖片被縮放，需要將座標還原到原始尺寸
              if (processImg !== img) {
                const scale = width / (processImg as any).width;
                result.faces = result.faces.map(face => ({
                  ...face,
                  box: {
                    x: face.box.x * scale,
                    y: face.box.y * scale,
                    width: face.box.width * scale,
                    height: face.box.height * scale,
                  },
                  landmarks: face.landmarks ? {
                    leftEye: [face.landmarks.leftEye[0] * scale, face.landmarks.leftEye[1] * scale],
                    rightEye: [face.landmarks.rightEye[0] * scale, face.landmarks.rightEye[1] * scale],
                    nose: [face.landmarks.nose[0] * scale, face.landmarks.nose[1] * scale],
                    mouth: [face.landmarks.mouth[0] * scale, face.landmarks.mouth[1] * scale],
                  } : undefined,
                }));
              }

              resolve(result);
            } catch (error) {
              reject(error);
            }
          };

          img.onerror = () => reject(new Error('Failed to load image from DataURL'));
          img.src = dataUrl;
        } catch (error) {
          reject(error);
        }
      };

      reader.onerror = () => reject(new Error('Failed to read blob'));
      reader.readAsDataURL(blob);
    });
  }

  /**
   * 從檢測結果提取臉部特徵向量 (128 維)
   * @param detection - face-api.js 的檢測結果
   * @returns 128 維特徵向量
   */
  extractDescriptor(detection: faceapi.WithFaceDescriptor<any>): number[] {
    if (!detection.descriptor) {
      throw new Error('No descriptor found in detection');
    }
    return Array.from(detection.descriptor);
  }

  /**
   * 從圖片和邊界框提取臉部特徵向量
   * 用於已知臉部位置的情況
   */
  async extractDescriptorFromBox(
    imageElement: HTMLImageElement | HTMLCanvasElement,
    box: { x: number; y: number; width: number; height: number }
  ): Promise<number[] | null> {
    await this.initialize();

    try {
      // 裁切臉部區域
      const canvas = document.createElement('canvas');
      canvas.width = box.width;
      canvas.height = box.height;
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('Failed to get canvas context');

      ctx.drawImage(imageElement, box.x, box.y, box.width, box.height, 0, 0, box.width, box.height);

      // 檢測並提取特徵
      const detection = await faceapi
        .detectSingleFace(canvas)
        .withFaceLandmarks()
        .withFaceDescriptor();

      if (!detection) return null;

      return this.extractDescriptor(detection);
    } catch (error) {
      console.error('[FaceRecognition] Failed to extract descriptor:', error);
      return null;
    }
  }

  /**
   * 計算兩個特徵向量的歐氏距離
   * @returns 距離值，越小表示越相似 (通常 < 0.6 表示同一人)
   */
  calculateDistance(descriptor1: number[], descriptor2: number[]): number {
    if (descriptor1.length !== descriptor2.length) {
      throw new Error('Descriptors must have the same length');
    }

    return faceapi.euclideanDistance(descriptor1, descriptor2);
  }

  /**
   * 比對兩張臉是否為同一人
   * @param threshold 相似度門檻 (預設 0.6)
   * @returns true 表示可能是同一人
   */
  isSamePerson(descriptor1: number[], descriptor2: number[], threshold = 0.6): boolean {
    const distance = this.calculateDistance(descriptor1, descriptor2);
    return distance < threshold;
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
        console.error(`[FaceRecognition] Failed to process photo ${photoId}:`, error);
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
   * 從人臉列表中找出最相似的人臉
   * @param targetDescriptor 目標特徵向量
   * @param candidateDescriptors 候選特徵向量列表
   * @returns { index, distance } 最相似的索引和距離
   */
  findBestMatch(
    targetDescriptor: number[],
    candidateDescriptors: number[][]
  ): { index: number; distance: number } | null {
    if (candidateDescriptors.length === 0) return null;

    let bestMatch: { index: number; distance: number } | null = null;

    candidateDescriptors.forEach((descriptor, index) => {
      const distance = this.calculateDistance(targetDescriptor, descriptor);

      if (!bestMatch || distance < bestMatch.distance) {
        bestMatch = { index, distance };
      }
    });

    return bestMatch;
  }

  /**
   * 檢查模型是否已載入
   */
  isReady(): boolean {
    return this.modelsLoaded;
  }

  /**
   * 釋放模型資源
   */
  async dispose(): Promise<void> {
    console.log('[FaceRecognition] Disposing resources');
    this.modelsLoaded = false;
    this.initPromise = null;
  }

  // ============ Helper Methods ============

  /**
   * 將 Blob 轉換為 Image
   * 確保圖片完全載入後才 resolve
   */
  private blobToImage(blob: Blob): Promise<HTMLImageElement> {
    return new Promise((resolve, reject) => {
      const url = URL.createObjectURL(blob);
      const img = new Image();

      img.onload = () => {
        // 確保圖片完全載入
        if (img.complete && img.naturalWidth > 0) {
          // 延遲撤銷 URL，確保 face-api.js 有時間處理
          setTimeout(() => URL.revokeObjectURL(url), 100);
          resolve(img);
        } else {
          URL.revokeObjectURL(url);
          reject(new Error('Image failed to load properly'));
        }
      };

      img.onerror = (error) => {
        URL.revokeObjectURL(url);
        reject(error);
      };

      img.src = url;
    });
  }
}

export const faceRecognitionService = new FaceRecognitionService();
