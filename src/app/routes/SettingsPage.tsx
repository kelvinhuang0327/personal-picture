import { useNavigate } from 'react-router-dom';

export function SettingsPage() {
  const navigate = useNavigate();

  const settingsSections = [
    {
      id: 'people',
      title: '👥 人物識別管理',
      description: '管理相片中的人物、訓練人臉識別模型',
      path: '/people',
      icon: '👥',
      color: '#8b5cf6',
    },
    // 未來可以在這裡添加更多設定選項
    // {
    //   id: 'storage',
    //   title: '💾 儲存空間管理',
    //   description: '查看和管理儲存空間使用情況',
    //   path: '/settings/storage',
    //   icon: '💾',
    //   color: '#3b82f6',
    // },
  ];

  return (
    <div style={{ padding: '20px', maxWidth: '1200px', margin: '0 auto' }}>
      {/* Header */}
      <header style={{ marginBottom: '30px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '10px' }}>
          <button
            onClick={() => navigate('/menu')}
            style={{
              padding: '8px 16px',
              backgroundColor: '#6b7280',
              color: 'white',
              border: 'none',
              borderRadius: '6px',
              cursor: 'pointer',
              fontSize: '14px',
              fontWeight: '500',
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
            }}
          >
            🏠 主選單
          </button>
          <button
            onClick={() => navigate('/gallery')}
            style={{
              padding: '8px 16px',
              backgroundColor: '#3b82f6',
              color: 'white',
              border: 'none',
              borderRadius: '6px',
              cursor: 'pointer',
              fontSize: '14px',
              fontWeight: '500',
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
            }}
          >
            ← 返回相簿
          </button>
          <h1 style={{ fontSize: '28px', margin: 0 }}>👥 人物設定</h1>
        </div>
        <p style={{ fontSize: '14px', color: '#6b7280', margin: 0 }}>
          管理人物識別和相簿進階功能
        </p>
      </header>

      {/* Settings Grid */}
      <div style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))',
        gap: '20px',
        marginTop: '30px',
      }}>
        {settingsSections.map((section) => (
          <div
            key={section.id}
            onClick={() => navigate(section.path)}
            style={{
              padding: '24px',
              backgroundColor: '#ffffff',
              border: '2px solid #e5e7eb',
              borderRadius: '12px',
              cursor: 'pointer',
              transition: 'all 0.2s',
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.borderColor = section.color;
              e.currentTarget.style.boxShadow = `0 4px 12px rgba(0, 0, 0, 0.1)`;
              e.currentTarget.style.transform = 'translateY(-2px)';
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.borderColor = '#e5e7eb';
              e.currentTarget.style.boxShadow = 'none';
              e.currentTarget.style.transform = 'translateY(0)';
            }}
          >
            <div style={{
              fontSize: '48px',
              marginBottom: '16px',
              textAlign: 'center',
            }}>
              {section.icon}
            </div>
            <h3 style={{
              fontSize: '18px',
              fontWeight: '600',
              color: '#111827',
              marginBottom: '8px',
            }}>
              {section.title}
            </h3>
            <p style={{
              fontSize: '14px',
              color: '#6b7280',
              lineHeight: '1.5',
              margin: 0,
            }}>
              {section.description}
            </p>
          </div>
        ))}

        {/* 佔位符：未來功能 */}
        <div
          style={{
            padding: '24px',
            backgroundColor: '#f9fafb',
            border: '2px dashed #d1d5db',
            borderRadius: '12px',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            minHeight: '200px',
          }}
        >
          <div style={{ fontSize: '48px', marginBottom: '12px', opacity: 0.5 }}>
            🚧
          </div>
          <p style={{
            fontSize: '14px',
            color: '#9ca3af',
            textAlign: 'center',
            margin: 0,
          }}>
            更多功能即將推出...
          </p>
        </div>
      </div>

      {/* Info Section */}
      <div style={{
        marginTop: '40px',
        padding: '20px',
        backgroundColor: '#f0f9ff',
        border: '1px solid #bfdbfe',
        borderRadius: '8px',
      }}>
        <h3 style={{ fontSize: '16px', fontWeight: '600', color: '#1e40af', marginBottom: '8px' }}>
          ℹ️ 提示
        </h3>
        <p style={{ fontSize: '14px', color: '#1e40af', lineHeight: '1.6', margin: 0 }}>
          這是您的管理中心，可以訪問所有進階設定和管理功能。未來將會添加更多功能，如儲存空間管理、備份設定、隱私設定等。
        </p>
      </div>
    </div>
  );
}
