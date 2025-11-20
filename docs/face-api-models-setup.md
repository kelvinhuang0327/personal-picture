# Face-API.js 模型安裝指南

> **狀態：✅ 已完成** - 模型已下載到 `public/models/`

## � 檔案結構

```
public/
  models/
    ssd_mobilenetv1_model-weights_manifest.json
    ssd_mobilenetv1_model-shard1
    ssd_mobilenetv1_model-shard2
    face_landmark_68_model-weights_manifest.json
    face_landmark_68_model-shard1
    face_recognition_model-weights_manifest.json
    face_recognition_model-shard1
    face_recognition_model-shard2
```

**總大小：約 12 MB**

## 🔄 重新下載（如需要）

```bash
cd public/models

# SSD MobileNet V1 (人臉檢測)
curl -LO https://raw.githubusercontent.com/justadudewhohacks/face-api.js/master/weights/ssd_mobilenetv1_model-weights_manifest.json
curl -LO https://raw.githubusercontent.com/justadudewhohacks/face-api.js/master/weights/ssd_mobilenetv1_model-shard1
curl -LO https://raw.githubusercontent.com/justadudewhohacks/face-api.js/master/weights/ssd_mobilenetv1_model-shard2

# Face Landmark 68 (關鍵點)
curl -LO https://raw.githubusercontent.com/justadudewhohacks/face-api.js/master/weights/face_landmark_68_model-weights_manifest.json
curl -LO https://raw.githubusercontent.com/justadudewhohacks/face-api.js/master/weights/face_landmark_68_model-shard1

# Face Recognition (特徵向量)
curl -LO https://raw.githubusercontent.com/justadudewhohacks/face-api.js/master/weights/face_recognition_model-weights_manifest.json
curl -LO https://raw.githubusercontent.com/justadudewhohacks/face-api.js/master/weights/face_recognition_model-shard1
curl -LO https://raw.githubusercontent.com/justadudewhohacks/face-api.js/master/weights/face_recognition_model-shard2
```

## ✅ 驗證安裝

啟動開發伺服器後，檢查瀏覽器控制台：

```
[FaceRecognition] Loading face-api.js models...
[FaceRecognition] Models loaded in XXXms
```

## � 常見問題

**Q: 模型載入失敗？**
- 確認 `public/models/` 所有 8 個檔案都存在
- 重新啟動開發伺服器

**Q: 可以使用較小的模型嗎？**
- 可改用 Tiny Face Detector（約 190 KB），但準確度較低
- 修改 `faceRecognitionService.ts` 的載入程式碼

**Q: 模型會上傳到伺服器嗎？**
- 不會，所有處理在瀏覽器本地執行，完全隱私
