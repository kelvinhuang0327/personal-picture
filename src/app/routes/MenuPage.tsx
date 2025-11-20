import React, { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { authService } from '@/modules/auth/authService';

export function MenuPage() {
  const navigate = useNavigate();
  const [currentUser, setCurrentUser] = React.useState(authService.getCurrentUser());

  useEffect(() => {
    // 檢查登入狀態
    if (!authService.isAuthenticated()) {
      console.log('[MenuPage] 未登入，導向登入頁');
      navigate('/login');
      return;
    }
    setCurrentUser(authService.getCurrentUser());
  }, [navigate]);

  const handleLogout = () => {
    if (confirm('確定要登出嗎？')) {
      authService.logout();
      navigate('/login');
    }
  };

  if (!currentUser) {
    return null;
  }

  const menuItems = [
    {
      id: 'gallery',
      title: '家庭相簿',
      description: '照片管理、人臉辨識',
      icon: '📸',
      color: '#3b82f6',
      gradient: 'linear-gradient(135deg, #3b82f6 0%, #2563eb 100%)',
      path: '/gallery',
      comingSoon: false,
    },
    {
      id: 'settings',
      title: '人物設定',
      description: '管理人物識別功能',
      icon: '👥',
      color: '#06b6d4',
      gradient: 'linear-gradient(135deg, #06b6d4 0%, #0891b2 100%)',
      path: '/settings',
      comingSoon: false,
    },
    {
      id: 'account',
      title: '帳號管理',
      description: '帳號權限、密碼變更',
      icon: '⚙️',
      color: '#8b5cf6',
      gradient: 'linear-gradient(135deg, #8b5cf6 0%, #7c3aed 100%)',
      path: '/account',
      comingSoon: false,
    },
    {
      id: 'accounting',
      title: '家庭記帳',
      description: '管理家庭收支、預算規劃',
      icon: '💰',
      color: '#10b981',
      gradient: 'linear-gradient(135deg, #10b981 0%, #059669 100%)',
      path: '/accounting',
      comingSoon: true,
    },
    {
      id: 'games',
      title: '幼兒遊戲',
      description: '適合兒童的互動遊戲',
      icon: '🎮',
      color: '#f59e0b',
      gradient: 'linear-gradient(135deg, #f59e0b 0%, #d97706 100%)',
      path: '/games',
      comingSoon: true,
    },
  ];

  return (
    <div style={{
      minHeight: '100vh',
      background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
      padding: '20px',
    }}>
      <div style={{
        maxWidth: '1200px',
        margin: '0 auto',
      }}>
        {/* Header */}
        <div style={{
          backgroundColor: 'white',
          borderRadius: '16px',
          padding: '24px 32px',
          marginBottom: '24px',
          boxShadow: '0 4px 12px rgba(0, 0, 0, 0.1)',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
        }}>
          <div>
            <h1 style={{
              fontSize: '28px',
              fontWeight: 'bold',
              color: '#1f2937',
              marginBottom: '4px',
            }}>
              🏠 家庭管理系統
            </h1>
            <p style={{
              fontSize: '14px',
              color: '#6b7280',
            }}>
              歡迎回來，{currentUser.name} {currentUser.role === 'admin' && '(管理員)'}
            </p>
          </div>
          <button
            onClick={handleLogout}
            style={{
              padding: '10px 20px',
              fontSize: '14px',
              fontWeight: '600',
              color: '#ef4444',
              backgroundColor: 'white',
              border: '2px solid #ef4444',
              borderRadius: '8px',
              cursor: 'pointer',
              transition: 'all 0.2s',
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.backgroundColor = '#ef4444';
              e.currentTarget.style.color = 'white';
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.backgroundColor = 'white';
              e.currentTarget.style.color = '#ef4444';
            }}
          >
            登出
          </button>
        </div>

        {/* Menu Grid */}
        <div style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))',
          gap: '24px',
        }}>
          {menuItems.map((item) => (
            <div
              key={item.id}
              onClick={() => {
                if (item.comingSoon) {
                  alert(`${item.title} 功能即將推出！`);
                } else {
                  navigate(item.path);
                }
              }}
              style={{
                backgroundColor: 'white',
                borderRadius: '16px',
                padding: '32px',
                cursor: 'pointer',
                transition: 'all 0.3s',
                boxShadow: '0 4px 12px rgba(0, 0, 0, 0.1)',
                position: 'relative',
                overflow: 'hidden',
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.transform = 'translateY(-8px)';
                e.currentTarget.style.boxShadow = '0 12px 24px rgba(0, 0, 0, 0.15)';
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.transform = 'translateY(0)';
                e.currentTarget.style.boxShadow = '0 4px 12px rgba(0, 0, 0, 0.1)';
              }}
            >
              {/* Coming Soon Badge */}
              {item.comingSoon && (
                <div style={{
                  position: 'absolute',
                  top: '16px',
                  right: '16px',
                  padding: '4px 12px',
                  backgroundColor: '#fef3c7',
                  color: '#92400e',
                  fontSize: '12px',
                  fontWeight: '600',
                  borderRadius: '12px',
                  border: '1px solid #fbbf24',
                }}>
                  即將推出
                </div>
              )}

              {/* Icon */}
              <div style={{
                fontSize: '64px',
                marginBottom: '20px',
                textAlign: 'center',
              }}>
                {item.icon}
              </div>

              {/* Title */}
              <h2 style={{
                fontSize: '24px',
                fontWeight: 'bold',
                color: '#1f2937',
                marginBottom: '8px',
                textAlign: 'center',
              }}>
                {item.title}
              </h2>

              {/* Description */}
              <p style={{
                fontSize: '14px',
                color: '#6b7280',
                textAlign: 'center',
                marginBottom: '16px',
              }}>
                {item.description}
              </p>

              {/* Action Button */}
              <div style={{
                padding: '12px',
                background: item.gradient,
                color: 'white',
                textAlign: 'center',
                borderRadius: '8px',
                fontWeight: '600',
                fontSize: '14px',
                opacity: item.comingSoon ? 0.6 : 1,
              }}>
                {item.comingSoon ? '敬請期待' : '進入'}
              </div>
            </div>
          ))}
        </div>

        {/* Quick Stats / Info */}
        <div style={{
          marginTop: '24px',
          backgroundColor: 'rgba(255, 255, 255, 0.95)',
          borderRadius: '16px',
          padding: '24px',
          boxShadow: '0 4px 12px rgba(0, 0, 0, 0.1)',
        }}>
          <h3 style={{
            fontSize: '18px',
            fontWeight: '600',
            color: '#1f2937',
            marginBottom: '12px',
          }}>
            系統資訊
          </h3>
          <div style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
            gap: '16px',
            fontSize: '14px',
            color: '#6b7280',
          }}>
            <div>
              <strong style={{ color: '#374151' }}>登入時間：</strong>
              {new Date().toLocaleString('zh-TW')}
            </div>
            <div>
              <strong style={{ color: '#374151' }}>帳號類型：</strong>
              {currentUser.role === 'admin' ? '管理員' : '一般用戶'}
            </div>
            <div>
              <strong style={{ color: '#374151' }}>系統版本：</strong>
              v1.0.0
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
