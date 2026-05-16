import { useState } from 'react';
import { Form, Input, Button, Card, Typography, Space, message } from 'antd';
import { UserOutlined, LockOutlined, SafetyCertificateOutlined } from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import api from '@/services/api';
import { useAuthStore } from '@/store/useAuthStore';

const { Title, Text } = Typography;

export default function LoginPage() {
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();
  const { login } = useAuthStore();

  const onFinish = async (values) => {
    try {
      setLoading(true);
      const res = await api.post('/auth/login', values);
      login(res.user, res.token);
      message.success('登录成功！');
      navigate('/');
    } catch (error) {
      // 错误已在 api 拦截器中处理，这里只需捕获以防止白屏
      console.error('Login failed', error);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{
      minHeight: '100vh',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      background: 'linear-gradient(135deg, #f5f7fa 0%, #c3cfe2 100%)',
      padding: '24px'
    }}>
      <Card
        className="modern-card"
        style={{ width: '100%', maxWidth: 440, padding: '24px 12px', borderRadius: 16 }}
        bordered={false}
      >
        <div style={{ textAlign: 'center', marginBottom: 40 }}>
          <div style={{ display: 'inline-block', padding: 16, background: '#e6f4ff', borderRadius: '50%', marginBottom: 16 }}>
            <SafetyCertificateOutlined style={{ fontSize: 48, color: '#1677ff' }} />
          </div>
          <Title level={2} style={{ margin: 0, fontWeight: 700, color: '#1f1f1f' }}>资金风控模型系统</Title>
          <Text type="secondary">Fund Risk Control System</Text>
        </div>

        <Form
          name="login"
          initialValues={{ remember: true }}
          onFinish={onFinish}
          size="large"
          layout="vertical"
        >
          <Form.Item
            name="username"
            rules={[{ required: true, message: '请输入用户名' }]}
          >
            <Input 
              prefix={<UserOutlined style={{ color: '#bfbfbf' }} />} 
              placeholder="请输入用户名" 
            />
          </Form.Item>

          <Form.Item
            name="password"
            rules={[{ required: true, message: '请输入密码' }]}
          >
            <Input.Password 
              prefix={<LockOutlined style={{ color: '#bfbfbf' }} />} 
              placeholder="请输入密码" 
            />
          </Form.Item>

          <Form.Item style={{ marginTop: 24, marginBottom: 0 }}>
            <Button 
              type="primary" 
              htmlType="submit" 
              loading={loading}
              style={{ width: '100%', height: 48, fontSize: 16, borderRadius: 8, fontWeight: 600 }}
            >
              登 录
            </Button>
          </Form.Item>
        </Form>
        
        <div style={{ marginTop: 24, textAlign: 'center' }}>
          <Text type="secondary" style={{ fontSize: 12 }}>
            请使用分配给您的专属账号登录。<br/>
            如需测试账号，请参考项目 README 文档。
          </Text>
        </div>
      </Card>
    </div>
  );
}
