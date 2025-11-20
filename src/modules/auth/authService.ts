/**
 * Authentication Service
 * 處理用戶登入、登出、權限管理
 */

export interface User {
  id: string;
  email: string;
  name: string;
  role: 'admin' | 'user';
  createdAt: number;
}

export interface LoginCredentials {
  email: string;
  password: string;
}

const STORAGE_KEY = 'personal_app_auth';
const USERS_KEY = 'personal_app_users';

// 初始管理員帳號（僅供開發使用）
const DEFAULT_ADMIN = {
  id: 'admin-1',
  email: 'admin@family.com',
  password: 'admin123', // 實際應用中應該加密
  name: '管理員',
  role: 'admin' as const,
  createdAt: Date.now(),
};

class AuthService {
  private currentUser: User | null = null;

  constructor() {
    this.loadCurrentUser();
    this.initializeDefaultUser();
  }

  /**
   * 初始化預設管理員帳號
   */
  private initializeDefaultUser() {
    const users = this.getAllUsers();
    if (users.length === 0) {
      localStorage.setItem(USERS_KEY, JSON.stringify([DEFAULT_ADMIN]));
      console.log('[AuthService] 已創建預設管理員帳號:', DEFAULT_ADMIN.email);
    }
  }

  /**
   * 從 localStorage 載入當前用戶
   */
  private loadCurrentUser() {
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      if (stored) {
        this.currentUser = JSON.parse(stored);
      }
    } catch (error) {
      console.error('[AuthService] Failed to load current user:', error);
      this.currentUser = null;
    }
  }

  /**
   * 獲取所有用戶（含密碼，僅內部使用）
   */
  private getAllUsers(): Array<User & { password: string }> {
    try {
      const stored = localStorage.getItem(USERS_KEY);
      return stored ? JSON.parse(stored) : [];
    } catch (error) {
      console.error('[AuthService] Failed to load users:', error);
      return [];
    }
  }

  /**
   * 登入
   */
  async login(credentials: LoginCredentials): Promise<{ success: boolean; error?: string; user?: User }> {
    const { email, password } = credentials;

    // 驗證輸入
    if (!email || !email.includes('@')) {
      return { success: false, error: '請輸入有效的 Email 地址' };
    }

    if (!password || password.length < 6) {
      return { success: false, error: '密碼至少需要 6 個字元' };
    }

    // 查找用戶
    const users = this.getAllUsers();
    const user = users.find(u => u.email.toLowerCase() === email.toLowerCase());

    if (!user) {
      return { success: false, error: 'Email 或密碼錯誤' };
    }

    // 驗證密碼（實際應用中應使用加密比對）
    if (user.password !== password) {
      return { success: false, error: 'Email 或密碼錯誤' };
    }

    // 登入成功，儲存用戶資訊（不含密碼）
    const { password: _, ...userWithoutPassword } = user;
    this.currentUser = userWithoutPassword;
    localStorage.setItem(STORAGE_KEY, JSON.stringify(userWithoutPassword));

    console.log('[AuthService] 登入成功:', userWithoutPassword.email);
    return { success: true, user: userWithoutPassword };
  }

  /**
   * 登出
   */
  logout() {
    this.currentUser = null;
    localStorage.removeItem(STORAGE_KEY);
    console.log('[AuthService] 已登出');
  }

  /**
   * 獲取當前用戶
   */
  getCurrentUser(): User | null {
    return this.currentUser;
  }

  /**
   * 檢查是否已登入
   */
  isAuthenticated(): boolean {
    return this.currentUser !== null;
  }

  /**
   * 檢查是否為管理員
   */
  isAdmin(): boolean {
    return this.currentUser?.role === 'admin';
  }

  /**
   * 註冊新用戶（僅管理員可用）
   */
  async register(email: string, password: string, name: string, role: 'admin' | 'user' = 'user'): Promise<{ success: boolean; error?: string }> {
    // 驗證輸入
    if (!email || !email.includes('@')) {
      return { success: false, error: '請輸入有效的 Email 地址' };
    }

    if (!password || password.length < 6) {
      return { success: false, error: '密碼至少需要 6 個字元' };
    }

    if (!name || name.trim().length === 0) {
      return { success: false, error: '請輸入用戶名稱' };
    }

    // 檢查 Email 是否已存在
    const users = this.getAllUsers();
    if (users.some(u => u.email.toLowerCase() === email.toLowerCase())) {
      return { success: false, error: '此 Email 已被註冊' };
    }

    // 創建新用戶
    const newUser = {
      id: `user-${Date.now()}`,
      email,
      password, // 實際應用中應該加密
      name: name.trim(),
      role,
      createdAt: Date.now(),
    };

    users.push(newUser);
    localStorage.setItem(USERS_KEY, JSON.stringify(users));

    console.log('[AuthService] 新用戶註冊成功:', email);
    return { success: true };
  }

  /**
   * 修改密碼
   */
  async changePassword(oldPassword: string, newPassword: string): Promise<{ success: boolean; error?: string }> {
    if (!this.currentUser) {
      return { success: false, error: '請先登入' };
    }

    if (!newPassword || newPassword.length < 6) {
      return { success: false, error: '新密碼至少需要 6 個字元' };
    }

    const users = this.getAllUsers();
    const userIndex = users.findIndex(u => u.id === this.currentUser!.id);

    if (userIndex === -1) {
      return { success: false, error: '找不到用戶資料' };
    }

    // 驗證舊密碼
    if (users[userIndex].password !== oldPassword) {
      return { success: false, error: '舊密碼錯誤' };
    }

    // 更新密碼
    users[userIndex].password = newPassword;
    localStorage.setItem(USERS_KEY, JSON.stringify(users));

    console.log('[AuthService] 密碼已更新');
    return { success: true };
  }

  /**
   * 獲取所有用戶列表（不含密碼，僅管理員可用）
   */
  async getUserList(): Promise<User[]> {
    if (!this.isAdmin()) {
      return [];
    }

    const users = this.getAllUsers();
    return users.map(({ password, ...user }) => user);
  }

  /**
   * 刪除用戶（僅管理員可用）
   */
  async deleteUser(userId: string): Promise<{ success: boolean; error?: string }> {
    if (!this.isAdmin()) {
      return { success: false, error: '權限不足' };
    }

    if (userId === this.currentUser?.id) {
      return { success: false, error: '無法刪除自己的帳號' };
    }

    const users = this.getAllUsers();
    const filteredUsers = users.filter(u => u.id !== userId);

    if (filteredUsers.length === users.length) {
      return { success: false, error: '找不到該用戶' };
    }

    localStorage.setItem(USERS_KEY, JSON.stringify(filteredUsers));
    console.log('[AuthService] 用戶已刪除:', userId);
    return { success: true };
  }
}

export const authService = new AuthService();
