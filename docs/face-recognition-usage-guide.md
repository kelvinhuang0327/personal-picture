# 人臉識別與儲存功能使用指南

> **最後更新：2025-11-12**  
> **狀態：✅ 基礎功能完成，可正常使用**

## 📦 技術架構

### 使用技術
- **face-api.js**：人臉檢測 + 特徵提取 + 比對
- **模型**：SSD MobileNet (檢測) + FaceLandmark68 (關鍵點) + FaceRecognition (特徵向量)
- **模型大小**：約 12MB（本地執行，完全隱私）
- **特徵向量**：128 維 descriptor

### 資料結構

```typescript
// PhotoFace - 儲存在 FaceRecognitionDB
interface PhotoFace {
  id: string;
  photoId: string;         // 連結到原始照片
  detectedFace: {          // 臉部位置
    box: { x, y, width, height };
    probability: number;
    landmarks?: { leftEye, rightEye, nose, mouth };
  };
  descriptor?: number[];   // ✅ 128 維特徵向量（用於識別）
  thumbnail?: Blob;        // ✅ 臉部縮圖（用於顯示）
  confidence?: number;     // 檢測信心度
  personId?: string;       // 關聯的人物 ID
  createdAt: number;
}

// Person - 人物資訊
interface Person {
  id: string;
  name: string;
  faceIds: string[];       // 屬於此人的 PhotoFace IDs
  avatarPhotoId?: string;
  photoCount: number;
  createdAt: number;
  updatedAt: number;
}
```

---

## 🔧 核心功能

### 1. 初始化模型（首次使用）

```typescript
import { faceRecognitionService } from '@/modules/face-recognition';

// 自動載入模型（約 2-3 秒）
await faceRecognitionService.initialize();
// 模型從 /public/models/ 載入
```

### 2. 檢測人臉並儲存（完整流程）

```typescript
import { faceRecognitionService, faceStorage } from '@/modules/face-recognition';

// 檢測人臉（自動提取特徵向量）
const photo = await photoStorage.getPhoto(photoId);
const result = await faceRecognitionService.detectFacesFromBlob(photo.file, photoId);

// 儲存每個檢測到的臉
for (let i = 0; i < result.faces.length; i++) {
  const face = result.faces[i];
  const descriptor = result.descriptors?.[i];
  
  // 裁切臉部縮圖
  const thumbnail = await faceStorage.extractFaceThumbnail(photo.file, face.box);
  
  // 儲存完整資料
  await faceStorage.saveFace({
    photoId: photoId,
    detectedFace: face,
    descriptor: descriptor,      // ✅ 128 維特徵向量
    thumbnail: thumbnail,         // ✅ 臉部縮圖 Blob
    confidence: face.probability,
  });
}
```

### 2. 取得臉部資訊和原始照片

```typescript
// 取得照片的所有人臉
const faces = await faceStorage.getFacesByPhotoId(photoId);

// 顯示臉部縮圖
for (const face of faces) {
  const thumbnailUrl = URL.createObjectURL(face.thumbnail);
  // 渲染到 UI
  
  // 取得原始照片
  const photo = await photoStorage.getPhoto(face.photoId);
  
  // 使用特徵向量比對
  if (face.descriptor) {
    const distance = faceRecognitionService.calculateDistance(
      face.descriptor,
      targetDescriptor
    );
    const isSame = distance < 0.6; // 同一人
  }
}
```

### 3. 建立人物

```typescript
// 建立新人物（只接受 name 和 faceIds）
const person = await faceStorage.createPerson('張三', [face.id]);

// 設置頭像（需要額外調用 updatePerson）
await faceStorage.updatePerson(person.id, { avatarPhotoId: photoId });

// 將其他臉部加入此人物
await faceStorage.addFaceToPerson(person.id, anotherFaceId);
```

### 4. 自動識別（批次掃描）

```typescript
// 掃描整個相簿，找出特定人物
const targetPerson = await faceStorage.getPerson(personId);
const personFaces = await faceStorage.getPersonFaces(personId);

// 取得目標人物的平均特徵向量
const descriptors = personFaces
  .map(f => f.descriptor)
  .filter(d => d !== undefined);

// 掃描所有未識別的臉
const allFaces = await faceStorage.getAllFaces();
const unidentifiedFaces = allFaces.filter(f => !f.personId);

const matches = [];
for (const face of unidentifiedFaces) {
  if (!face.descriptor) continue;

  const bestMatch = faceRecognitionService.findBestMatch(
    face.descriptor,
    descriptors
  );

  if (bestMatch && bestMatch.distance < 0.6) {
    matches.push({
      faceId: face.id,
      photoId: face.photoId,
      confidence: 1 - bestMatch.distance,
    });
  }
}

// 顯示建議給使用者確認
```

---

## 🔄 完整工作流程

### 場景 1：從照片建立新人物

```typescript
// 1️⃣ 上傳照片並偵測
const photo = await uploadPhoto(file);
const result = await faceRecognitionService.detectFacesFromBlob(photo.file, photo.id);

// 2️⃣ 儲存所有檢測到的臉
const savedFaces = [];
for (let i = 0; i < result.faces.length; i++) {
  const thumbnail = await faceStorage.extractFaceThumbnail(
    photo.file,
    result.faces[i].box
  );
  
  const face = await faceStorage.saveFace({
    photoId: photo.id,
    detectedFace: result.faces[i],
    descriptor: result.descriptors[i],
    thumbnail: thumbnail,
  });
  
  savedFaces.push(face);
}

// 3️⃣ 使用者選擇一個臉並命名
const selectedFace = savedFaces[0];
const person = await faceStorage.createPerson('媽媽', [selectedFace.id]);

// 設置頭像
await faceStorage.updatePerson(person.id, { avatarPhotoId: photo.id });

// 4️⃣ 自動標記照片（可選）
// 先創建標籤（如果不存在）
const tag = await tagStorage.createTag('媽媽', '#FF6B9D');
// 再關聯到照片
await tagStorage.addTagToPhoto(photo.id, tag.id);
```

### 場景 2：查看某個人物的所有照片

```typescript
// 1️⃣ 取得人物資訊
const person = await faceStorage.getPerson(personId);

// 2️⃣ 取得所有臉部記錄
const faces = await faceStorage.getPersonFaces(personId);

// 3️⃣ 取得唯一的照片 IDs
const photoIds = [...new Set(faces.map(f => f.photoId))];

// 4️⃣ 載入照片
const photos = await Promise.all(
  photoIds.map(id => photoStorage.getPhoto(id))
);

// 5️⃣ 顯示照片網格
photos.forEach(photo => {
  const url = URL.createObjectURL(photo.file);
  // 渲染到 UI
});
```

### 場景 3：批次識別新上傳的照片

```typescript
// 1️⃣ 上傳多張照片
const photos = await uploadMultiplePhotos(files);

// 2️⃣ 批次檢測人臉
const results = await faceRecognitionService.detectFacesBatch(
  photos.map(p => ({ blob: p.file, photoId: p.id }))
);

// 3️⃣ 儲存所有臉部並自動比對
for (const result of results) {
  for (let i = 0; i < result.faces.length; i++) {
    const thumbnail = await faceStorage.extractFaceThumbnail(
      photos.find(p => p.id === result.photoId).file,
      result.faces[i].box
    );
    
    const face = await faceStorage.saveFace({
      photoId: result.photoId,
      detectedFace: result.faces[i],
      descriptor: result.descriptors[i],
      thumbnail: thumbnail,
    });
    
    // 自動比對已知人物
    if (result.descriptors[i]) {
      const allPeople = await faceStorage.getAllPeople();
      
      for (const person of allPeople) {
        const personFaces = await faceStorage.getPersonFaces(person.id);
        const descriptors = personFaces
          .map(f => f.descriptor)
          .filter(d => d !== undefined);
        
        const match = faceRecognitionService.findBestMatch(
          result.descriptors[i],
          descriptors
        );
        
        if (match && match.distance < 0.6) {
          // 自動關聯（或建議給使用者確認）
          // addFaceToPerson 內部已經調用 updateFacePersonId，不需要重複
          await faceStorage.addFaceToPerson(person.id, face.id);
          break;
        }
      }
    }
  }
}
```

---

## 📊 API 參考

### FaceRecognitionService

| 方法 | 說明 | 回傳 |
|------|------|------|
| `detectFaces(img, photoId)` | 偵測人臉並提取特徵 | `{ faces, descriptors, processingTime }` |
| `detectFacesFromBlob(blob, photoId)` | 從 Blob 偵測 | 同上 |
| `calculateDistance(d1, d2)` | 計算特徵向量距離 | `number` (0-1) |
| `isSamePerson(d1, d2, threshold)` | 判斷是否同一人 | `boolean` |
| `findBestMatch(target, candidates)` | 找最相似的臉 | `{ index, distance }` |

### FaceStorage

| 方法 | 說明 |
|------|------|
| `saveFace(data)` | 儲存人臉（含 descriptor + thumbnail） |
| `getFacesByPhotoId(photoId)` | 取得照片的所有人臉 |
| `createPerson(name, faceIds)` | 建立新人物（只接受 name 和 faceIds 兩個參數） |
| `updatePerson(personId, updates)` | 更新人物資訊（包括 avatarPhotoId） |
| `addFaceToPerson(personId, faceId)` | 將臉加入人物（內部會自動調用 updateFacePersonId） |
| `getPersonFaces(personId)` | 取得人物的所有臉 |
| `extractFaceThumbnail(blob, box)` | 裁切臉部縮圖 |
| `calculateFaceDistance(d1, d2)` | 計算距離 |
| `findMostSimilarFace(descriptor, faceIds)` | 找最相似臉 |

---

## 🎨 UI 整合（PeopleManagementPage）

### 實作重點（2025-11-12）

1. **使用 faceRecognitionService**（替代舊的 faceDetectionService）
2. **自動儲存縮圖**：檢測時立即儲存 descriptor + thumbnail
3. **顯示實際縮圖**：UI 顯示真實臉部圖片，而非固定圖示

```typescript
// PeopleManagementPage.tsx 關鍵實作

// State
const [savedFaces, setSavedFaces] = useState<PhotoFace[]>([]);

// 檢測並儲存
const handleSelectPhoto = async (photo: PhotoRecord) => {
  const result = await faceRecognitionService.detectFacesFromBlob(photo.file, photo.id);
  
  const saved: PhotoFace[] = [];
  for (let i = 0; i < result.faces.length; i++) {
    const thumbnail = await faceStorage.extractFaceThumbnail(photo.file, result.faces[i].box);
    const savedFace = await faceStorage.saveFace({
      photoId: photo.id,
      detectedFace: result.faces[i],
      descriptor: result.descriptors?.[i],
      thumbnail: thumbnail,
    });
    saved.push(savedFace);
  }
  setSavedFaces(saved);
};

// UI 顯示
{savedFaces.map((face, index) => {
  const thumbnailUrl = face.thumbnail ? URL.createObjectURL(face.thumbnail) : null;
  return (
    <img src={thumbnailUrl} alt={`Face ${index}`} />
  );
})}
```

---

## ✅ 完成狀態

| 功能 | 狀態 | 說明 |
|------|------|------|
| 臉部檢測 | ✅ | face-api.js SSD MobileNet |
| 特徵向量提取 | ✅ | 128 維 descriptor |
| 臉部縮圖裁切 | ✅ | 自動裁切並儲存 Blob |
| 原始照片連結 | ✅ | photoId 連結到 PersonalPictureDB |
| 人物管理 UI | ✅ | 建立、編輯、刪除人物 |
| 縮圖顯示 | ✅ | UI 顯示實際臉部縮圖 |
| 特徵比對工具 | ✅ | calculateDistance、isSamePerson |
| 批次自動識別 | ⏳ | 待實作 |
| 人臉群組建議 | ⏳ | 待實作 |

---

## 📝 待辦事項

1. **批次自動識別**：掃描所有照片，自動比對已知人物
2. **人臉群組建議**：自動群組相似臉部，建議建立新人物
3. **性能優化**：大量照片時的檢測效能優化
4. **UI 改進**：人物詳情頁、照片網格顯示

---

## 🐛 已知問題與修正

### 修正歷史

**2025-11-12 19:20 - 修正 `t2.toFloat is not a function` 錯誤（最終方案 - 版本兼容性）**
- **問題**：face-api.js 拋出 `TypeError: t2.toFloat is not a function`
- **根本原因**：TensorFlow.js 版本不兼容
  - face-api.js 0.22.2 依賴 `@tensorflow/tfjs-core: 1.7.0`
  - 專案安裝的是 `@tensorflow/tfjs-core: 4.22.0`（版本差距過大）
- **解決方案**：移除手動安裝的 TensorFlow.js 依賴，讓 face-api.js 自動管理
  ```json
  // package.json - 移除這些依賴
  - "@tensorflow-models/blazeface": "^0.1.0"  // 已不使用
  - "@tensorflow/tfjs-backend-webgl": "^4.22.0"  // 版本衝突
  - "@tensorflow/tfjs-converter": "^4.22.0"  // 版本衝突
  - "@tensorflow/tfjs-core": "^4.22.0"  // 版本衝突
  
  // 只保留 face-api.js，它會自動安裝兼容的 tfjs-core 1.7.0
  "face-api.js": "^0.22.2"
  ```
- **修正步驟**：
  1. 更新 `package.json`（移除所有 TensorFlow.js 依賴）
  2. 執行 `npm install`
  3. 重啟開發伺服器（`npm run dev`）
  4. 強制刷新瀏覽器（Cmd+Shift+R）
- **影響檔案**：`package.json`

**失敗嘗試（2025-11-12 18:30 - 19:10）**
- ❌ 延遲 Blob URL 撤銷 → 無效
- ❌ Canvas 替代 Image → 同樣錯誤
- ❌ Tensor 預處理 → `expandDims` 錯誤
- ❌ DataURL 替代 Blob URL → 同樣錯誤
- ✅ **修正依賴版本** → 問題解決

---

**最後更新：2025-11-12 19:20**
