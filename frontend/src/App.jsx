import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { useAuthStore } from '@/store/useAuthStore';
import { Layout, Menu, Button, Avatar, Dropdown } from 'antd';
import { LogoutOutlined, UserOutlined, DashboardOutlined, ScheduleOutlined, FileSearchOutlined, ToolOutlined, FileDoneOutlined } from '@ant-design/icons';

// 懒加载页面
import LoginPage from '@/pages/LoginPage';
import DashboardPage from '@/pages/DashboardPage';
import TaskManagePage from '@/pages/TaskManagePage';
import RiskPointPage from '@/pages/RiskPointPage';
import RiskHandlePage from '@/pages/RiskHandlePage';
import ArchivePage from '@/pages/ArchivePage';

const { Header, Sider, Content } = Layout;

// 保护路由组件
const ProtectedRoute = ({ children, allowedRoles }) => {
  const { user, token } = useAuthStore();
  
  if (!token || !user) {
    return <Navigate to="/login" replace />;
  }
  
  if (allowedRoles && !allowedRoles.includes(user.role)) {
    return <Navigate to="/" replace />;
  }
  
  return children;
};

// 全局主布局
const MainLayout = ({ children }) => {
  const { user, logout } = useAuthStore();
  
  const handleLogout = () => {
    logout();
    window.location.href = '/login';
  };

  const getMenuItems = () => {
    const role = user?.role;
    const items = [
      { key: '/', icon: <DashboardOutlined />, label: '工作台' }
    ];

    if (role === 'ADMIN' || role === 'RISK_OFFICER') {
      items.push({ key: '/tasks', icon: <ScheduleOutlined />, label: '风控任务调度' });
      items.push({ key: '/risk-points', icon: <FileSearchOutlined />, label: '风险点审核' });
    }

    if (role === 'ADMIN' || role === 'BIZ_OWNER' || role === 'RISK_OFFICER') {
      items.push({ key: '/risk-handles', icon: <ToolOutlined />, label: '风险处置' });
    }

    items.push({ key: '/archives', icon: <FileDoneOutlined />, label: '风控归档查询' });

    return items;
  };

  return (
    <Layout style={{ minHeight: '100vh', display: 'flex' }}>
      <Sider 
        theme="light" 
        width={240}
        style={{
          boxShadow: '2px 0 8px 0 rgba(29,35,41,.05)',
          zIndex: 10
        }}
      >
        <div style={{ height: 64, display: 'flex', alignItems: 'center', justifyContent: 'center', borderBottom: '1px solid #f0f0f0' }}>
          <h2 style={{ margin: 0, color: '#1677ff', fontSize: '18px', fontWeight: 'bold' }}>资金风控模型系统</h2>
        </div>
        <Menu
          mode="inline"
          defaultSelectedKeys={[window.location.pathname]}
          style={{ borderRight: 0, marginTop: 16 }}
          items={getMenuItems()}
          onClick={({ key }) => window.location.href = key}
        />
      </Sider>
      
      <Layout>
        <Header style={{ background: '#fff', padding: '0 24px', display: 'flex', justifyContent: 'flex-end', alignItems: 'center', boxShadow: '0 1px 4px rgba(0,21,41,.08)', zIndex: 9 }}>
          <Dropdown menu={{ items: [{ key: 'logout', icon: <LogoutOutlined />, label: '退出登录', onClick: handleLogout }] }}>
            <div style={{ display: 'flex', alignItems: 'center', cursor: 'pointer' }}>
              <Avatar icon={<UserOutlined />} style={{ backgroundColor: '#1677ff', marginRight: 8 }} />
              <span>{user?.realName} ({user?.dept || user?.role})</span>
            </div>
          </Dropdown>
        </Header>
        <Content style={{ margin: '24px', background: '#f5f7fa', borderRadius: '8px', overflow: 'initial' }}>
          {children}
        </Content>
      </Layout>
    </Layout>
  );
};

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        
        {/* 需要认证的路由 */}
        <Route path="/" element={
          <ProtectedRoute>
            <MainLayout><DashboardPage /></MainLayout>
          </ProtectedRoute>
        } />
        
        <Route path="/tasks" element={
          <ProtectedRoute allowedRoles={['ADMIN', 'RISK_OFFICER']}>
            <MainLayout><TaskManagePage /></MainLayout>
          </ProtectedRoute>
        } />
        
        <Route path="/risk-points" element={
          <ProtectedRoute allowedRoles={['ADMIN', 'RISK_OFFICER']}>
            <MainLayout><RiskPointPage /></MainLayout>
          </ProtectedRoute>
        } />
        
        <Route path="/risk-handles" element={
          <ProtectedRoute>
            <MainLayout><RiskHandlePage /></MainLayout>
          </ProtectedRoute>
        } />
        
        <Route path="/archives" element={
          <ProtectedRoute>
            <MainLayout><ArchivePage /></MainLayout>
          </ProtectedRoute>
        } />
        
        {/* 404 跳转 */}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
