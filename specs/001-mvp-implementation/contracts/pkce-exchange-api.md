# PKCE 授權碼交換 API 合約 (Draft)

> 目的：前端使用 PKCE flow 與 Google 授權伺服器取得 `code` 後，將 `code` + `code_verifier` 送至本後端交換為 access token / refresh token，避免在前端暴露 client secret。
>
> 狀態：Draft（MVP 僅需 read-only scope）。

## Endpoint

`POST /api/auth/google/exchange`

## Request Headers

- `Content-Type: application/json`
- `X-Client-Version: <semver>` （選擇性，用於後端日誌區分版本）

## Request Body

```jsonc
{
  "code": "4/0AY0e-g6...",        // 必填，Google 授權伺服器回傳的授權碼
  "code_verifier": "<128-char>", // 必填，前端先前生成並保存在 sessionStorage 的原始 verifier
  "redirect_uri": "https://app.example.com/auth/callback", // 必填，必須與授權請求一致
  "client_hint": "web"           // 選擇性，可標示平台或來源
}
```

## Response 200 (成功)

```jsonc
{
  "access_token": "ya29.a0AfH6SMA...",
  "expires_in": 3599,          // 秒
  "scope": "https://www.googleapis.com/auth/photoslibrary.readonly",
  "token_type": "Bearer",
  "id_token": "eyJhbGciOiJSUzI1NiIs...",        // 若在 Google OAuth 設定中啟用 openid profile email
  "refresh_token": "1//0gabcdef..."              // 僅初次授權或使用 prompt=consent 時會回傳
}
```

## Error Responses

| 狀態碼 | 說明 | 範例 | 是否可重試 |
|--------|------|------|------------|
| 400 | 缺少必要欄位/驗證失敗 | `{ "error": "invalid_request", "message": "Missing code" }` | 否 |
| 401 | Google 回應未授權 | `{ "error": "unauthorized", "message": "Invalid code" }` | 視情況 |
| 429 | 交換頻率過高（自訂節流） | `{ "error": "rate_limited", "retry_after": 30 }` | 是（依 retry_after） |
| 500 | 內部伺服器錯誤 | `{ "error": "server_error", "trace_id": "abc123" }` | 是 |

## Security Notes

1. `client_secret` 僅保存在後端安全配置，不進入前端。
2. 建議對相同使用者短時間大量交換請求進行節流（避免攻擊或重複提交）。
3. `refresh_token` 必須加密靜態儲存（KMS / Vault），MVP 可選擇不儲存僅單次存活。
4. 後端應過濾與記錄 `error`, `error_description` 並返回通用錯誤碼防止資訊洩漏。
5. 回傳 `id_token` 時不於前端長期儲存；僅用於一次性使用者識別（email/name）。

## Rate Limit Proposal

- 基礎：每 IP 每分鐘最多 20 次交換。
- 同一 `code_verifier` 重複使用直接 400 拒絕。
- 針對大量 401 或 400 可暫時封鎖 60 秒（簡易 DoS 防護）。

## Example (Server Pseudocode)

```ts
// Node.js Express 範例（簡化）
app.post('/api/auth/google/exchange', async (req, res) => {
  const { code, code_verifier, redirect_uri } = req.body;
  if (!code || !code_verifier || !redirect_uri) {
    return res.status(400).json({ error: 'invalid_request', message: 'Missing fields' });
  }
  try {
    const tokenResp = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        code,
        code_verifier,
        redirect_uri,
        client_id: process.env.GOOGLE_CLIENT_ID!,
        client_secret: process.env.GOOGLE_CLIENT_SECRET!,
        grant_type: 'authorization_code'
      })
    });
    if (!tokenResp.ok) {
      return res.status(401).json({ error: 'unauthorized', message: 'Code exchange failed' });
    }
    const json = await tokenResp.json();
    // 過濾敏感欄位
    const { access_token, expires_in, scope, token_type, id_token, refresh_token } = json;
    return res.json({ access_token, expires_in, scope, token_type, id_token, refresh_token });
  } catch (e) {
    return res.status(500).json({ error: 'server_error', message: 'Internal error', trace_id: Date.now().toString(36) });
  }
});
```

## Frontend Integration Steps

1. 在授權前生成並暫存 `code_verifier` 至 `sessionStorage`。
2. 使用 `code_challenge` + 授權 URL 導向 Google。
3. 回調頁拿到 `code` 解析後，呼叫 `/api/auth/google/exchange` 送出 `code` + `code_verifier`。
4. 成功後寫入記憶體 `authStore`，若有 `refresh_token` 創建背景刷新排程。
5. 失敗：顯示錯誤並允許重新登入（清除舊 verifier）。

## Status

- [ ] 後端尚未實作（此為規格文件）
- [x] 前端可呼叫之 client 模組（待建立）

---
