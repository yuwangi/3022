import { useState, useEffect } from 'react';
import { Row, Col, Card, Statistic, Typography, Divider, Table, Tag } from 'antd';
import { SafetyCertificateOutlined, AlertOutlined, CheckCircleOutlined, FieldTimeOutlined } from '@ant-design/icons';
import api from '@/services/api';
import { useAuthStore } from '@/store/useAuthStore';

const { Title, Text } = Typography;

export default function DashboardPage() {
  const { user } = useAuthStore();
  const [stats, setStats] = useState(null);
  const [recentRisks, setRecentRisks] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchDashboardData();
  }, [user]);

  const fetchDashboardData = async () => {
    try {
      setLoading(true);
      // 获取统计数据 (简化处理，直接调用 archive stats 和 risk points 列表做组合)
      const archiveRes = await api.get('/archives/stats');
      const pointRes = await api.get('/risk-points', { params: { pageSize: 5 } });
      
      setStats(archiveRes);
      setRecentRisks(pointRes.list || []);
    } catch (error) {
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  const getRiskLevelTag = (level) => {
    const map = {
      'HIGH': { color: 'error', text: '高风险' },
      'MEDIUM': { color: 'warning', text: '中风险' },
      'LOW': { color: 'processing', text: '低风险' },
    };
    const conf = map[level] || { color: 'default', text: level };
    return <Tag color={conf.color}>{conf.text}</Tag>;
  };

  const getStatusTag = (status) => {
    const map = {
      'PENDING': { color: 'default', text: '待审核' },
      'REVIEWING': { color: 'processing', text: '审核中' },
      'NO_RISK': { color: 'success', text: '无风险' },
      'HAS_RISK': { color: 'error', text: '有风险' },
      'HANDLING': { color: 'warning', text: '处置中' },
      'CLOSED': { color: 'success', text: '已闭环' },
    };
    const conf = map[status] || { color: 'default', text: status };
    return <Tag color={conf.color}>{conf.text}</Tag>;
  };

  return (
    <div>
      <div style={{ marginBottom: 24 }}>
        <Title level={4}>欢迎回来, {user?.realName} 👋</Title>
        <Text type="secondary">今天是美好的一天，以下是您的风控数据概览。</Text>
      </div>

      <Row gutter={[24, 24]}>
        <Col xs={24} sm={12} md={6}>
          <Card bordered={false} className="modern-card">
            <Statistic
              title="待处理风险"
              value={recentRisks.filter(r => r.status === 'PENDING' || r.status === 'REVIEWING').length}
              prefix={<AlertOutlined style={{ color: '#faad14' }} />}
              valueStyle={{ color: '#faad14', fontWeight: 'bold' }}
            />
          </Card>
        </Col>
        <Col xs={24} sm={12} md={6}>
          <Card bordered={false} className="modern-card">
            <Statistic
              title="处置中"
              value={recentRisks.filter(r => r.status === 'HANDLING').length}
              prefix={<FieldTimeOutlined style={{ color: '#1677ff' }} />}
              valueStyle={{ color: '#1677ff', fontWeight: 'bold' }}
            />
          </Card>
        </Col>
        <Col xs={24} sm={12} md={6}>
          <Card bordered={false} className="modern-card">
            <Statistic
              title="安全闭环"
              value={stats?.byLevel?.reduce((acc, curr) => acc + curr._count.id, 0) || 0}
              prefix={<CheckCircleOutlined style={{ color: '#52c41a' }} />}
              valueStyle={{ color: '#52c41a', fontWeight: 'bold' }}
            />
          </Card>
        </Col>
        <Col xs={24} sm={12} md={6}>
          <Card bordered={false} className="modern-card">
            <Statistic
              title="健康度评估"
              value="良"
              prefix={<SafetyCertificateOutlined style={{ color: '#52c41a' }} />}
              valueStyle={{ color: '#52c41a', fontWeight: 'bold' }}
            />
          </Card>
        </Col>
      </Row>

      <Row gutter={[24, 24]} style={{ marginTop: 24 }}>
        <Col span={24}>
          <Card title="最近风险点预警" bordered={false} className="modern-card">
            <Table
              loading={loading}
              dataSource={recentRisks}
              rowKey="id"
              pagination={false}
              columns={[
                { title: '批次号', dataIndex: 'batchNo' },
                { title: '业务线', dataIndex: 'bizLine' },
                { 
                  title: '风险标题', 
                  dataIndex: 'subject',
                  render: (text) => <Text strong>{text}</Text>
                },
                { 
                  title: '风险等级', 
                  dataIndex: 'riskLevel',
                  render: getRiskLevelTag
                },
                { 
                  title: '状态', 
                  dataIndex: 'status',
                  render: getStatusTag
                },
                { title: '生成时间', dataIndex: 'createdAt', render: (t) => new Date(t).toLocaleString() }
              ]}
            />
          </Card>
        </Col>
      </Row>
    </div>
  );
}
