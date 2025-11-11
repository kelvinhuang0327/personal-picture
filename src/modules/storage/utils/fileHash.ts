/**
 * File Hash Utility
 * 用於計算文件的 SHA-256 哈希值，以檢測重複文件
 */

/**
 * 計算 Blob 的 SHA-256 哈希值
 * @param blob 要計算哈希的文件
 * @returns 返回十六進制格式的哈希字符串
 */
export async function calculateFileHash(blob: Blob): Promise<string> {
  try {
    // 讀取文件內容為 ArrayBuffer
    const arrayBuffer = await blob.arrayBuffer();

    // 使用 Web Crypto API 計算 SHA-256
    const hashBuffer = await crypto.subtle.digest('SHA-256', arrayBuffer);

    // 轉換為十六進制字符串
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    const hashHex = hashArray.map(b => b.toString(16).padStart(2, '0')).join('');

    return hashHex;
  } catch (error) {
    console.error('[FileHash] Error calculating hash:', error);
    throw new Error('Failed to calculate file hash');
  }
}

/**
 * 批次計算多個文件的哈希值
 * @param blobs 要計算哈希的文件數組
 * @returns 返回哈希值數組，順序與輸入相同
 */
export async function calculateFileHashes(blobs: Blob[]): Promise<string[]> {
  return Promise.all(blobs.map(blob => calculateFileHash(blob)));
}

/**
 * 計算文件哈希並返回簡短版本（用於顯示）
 * @param blob 要計算哈希的文件
 * @returns 返回前12個字符的哈希值
 */
export async function calculateShortHash(blob: Blob): Promise<string> {
  const fullHash = await calculateFileHash(blob);
  return fullHash.substring(0, 12);
}
