import { useState, useEffect } from 'react';
import { Card, Table, Tag, Space, Button, Modal, Drawer, Descriptions, Input, Form, message, Select } from 'antd';
import { CheckCircleOutlined, CloseCircleOutlined } from '@ant-design/icons';
import api from '@/services/api';
import dayjs from 'dayjs';

const { TextArea } = Input;
const { Option } = Select;

export default function RiskPointPage() {
  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(false);
  const [pagination, setPagination] = useState({ current: 1, pageSize: 10, total: 0 });
  const [bizOwners, setBizOwners] = useState([]);
  
  const [drawerVisible, setDrawerVisible] = useState(false);
  const [currentRecord, setCurrentRecord] = useState(null);
  const [form] = Form.useForm();
  
  const [reviewType, setReviewType] = useState('NO_RISK'); // 当前拟判定的风险类型

  const fetchRiskPoints = async (page = 1) => {
    try {
      setLoading(true);
      const res = await api.get('/risk-points', { params: { page, pageSize: pagination.pageSize, status: 'PENDING,REVIEWING' } });
      // 为了演示，前端做个简单过滤（后端其实没支持逗号分割IN，所以直接拉取前端过滤或后端调整，我们这里后端其实处理单一值，我把它拉出来前端看）
      const resData = await api.get('/risk-points', { params: { page, pageSize: pagination.pageSize } });
      const pendingData = resData.list.filter(item => ['PENDING', 'REVIEWING', 'HANDLING'].includes(item.status));
      setData(pendingData);
      setPagination({ ...pagination, current: page, total: resData.pagination.total }); // total 这里可能略有不准因前端过滤，先做展示
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  const fetchBizOwners = async () => {
    try {
      const res = await api.get('/users/biz-owners');
      setBizOwners(res);
    } catch (e) {
      console.error(e);
    }
  };

  useEffect(() => {
    fetchRiskPoints();
    fetchBizOwners();
  }, []);

  const handleReview = async (values) => {
    try {
      await api.post(`/risk-points/${currentRecord.id}/review`, {
        status: reviewType,
        note: values.note,
        bizOwnerId: values.bizOwnerId
      });
      message.success('审核已提交');
      setDrawerVisible(false);
      fetchRiskPoints(pagination.current);
    } catch (e) {
      console.error(e);
    }
  };

  const handleCloseRisk = async (values) => {
    try {
      await api.post(`/risk-points/${currentRecord.id}/close`, {
        note: values.note
      });
      message.success('复核通过，已执行闭环归档');
      setDrawerVisible(false);
      fetchRiskPoints(pagination.current);
    } catch (e) {
      console.error(e);
    }
  };

  const openDrawer = (record) => {
    setCurrentRecord({
      ...record,
      detailObj: record.detail ? JSON.parse(record.detail) : {}
    });
    form.resetFields();
    setDrawerVisible(true);
  };

  const getStatusColor = (status) => {
    const map = {
      'PENDING': 'default',
      'REVIEWING': 'processing',
      'NO_RISK': 'success',
      'HAS_RISK': 'error',
      'HANDLING': 'warning',
      'CLOSED': 'success',
    };
    return map[status] || 'default';
  };

  const columns = [
    { title: '批次号', dataIndex: 'batchNo', width: 180 },
    { title: '所属任务', dataIndex: ['task', 'name'], ellipsis: true },
    { title: '主题', dataIndex: 'subject', width: 250, ellipsis: true },
    { title: '业务线', dataIndex: 'bizLine' },
    { 
      title: '风险级别', 
      dataIndex: 'riskLevel',
      render: (level) => <Tag color={level === 'HIGH' ? 'red' : level === 'MEDIUM' ? 'orange' : 'blue'}>{level}</Tag>
    },
    { 
      title: '金额', 
      dataIndex: 'amount',
      render: (amt, record) => amt ? `${Number(amt).toLocaleString()} ${record.currency}` : '-'
    },
    { 
      title: '状态', 
      dataIndex: 'status',
      render: (s) => <Tag color={getStatusColor(s)}>{s}</Tag>
    },
    { title: '生成时间', dataIndex: 'createdAt', render: t => dayjs(t).format('MM-DD HH:mm') },
    {
      title: '操作',
      key: 'action',
      render: (_, record) => (
        <Button type="link" onClick={() => openDrawer(record)}>审核处理</Button>
      ),
    },
  ];

  return (
    <Card className="modern-card" title="风险点数据审核工作流 (风控专员工作台)">
      <Table 
        columns={columns} 
        dataSource={data} 
        rowKey="id" 
        loading={loading}
        pagination={pagination}
        onChange={(pag) => fetchRiskPoints(pag.current)}
      />

      <Drawer
        title="风险点详情与处置"
        width={600}
        onClose={() => setDrawerVisible(false)}
        open={drawerVisible}
        destroyOnClose
      >
        {currentRecord && (
          <div>
            <Descriptions title="风险基础信息" bordered column={1} size="small" style={{ marginBottom: 24 }}>
              <Descriptions.Item label="批次号">{currentRecord.batchNo}</Descriptions.Item>
              <Descriptions.Item label="来源模型">{currentRecord.task?.name}</Descriptions.Item>
              <Descriptions.Item label="风险分类">{currentRecord.riskType}</Descriptions.Item>
              <Descriptions.Item label="业务线">{currentRecord.bizLine}</Descriptions.Item>
              <Descriptions.Item label="金额特征">{currentRecord.amount ? `${Number(currentRecord.amount).toLocaleString()} ${currentRecord.currency}` : '无'}</Descriptions.Item>
            </Descriptions>

            <Descriptions title="侦测详细字段" bordered column={1} size="small" style={{ marginBottom: 24 }}>
              {Object.keys(currentRecord.detailObj).map(key => (
                <Descriptions.Item label={key} key={key}>
                  {typeof currentRecord.detailObj[key] === 'object' 
                    ? JSON.stringify(currentRecord.detailObj[key]) 
                    : String(currentRecord.detailObj[key])}
                </Descriptions.Item>
              ))}
            </Descriptions>

            <Divider />
            
            {(currentRecord.status === 'PENDING' || currentRecord.status === 'REVIEWING') && (
              <div style={{ background: '#f5f5f5', padding: 16, borderRadius: 8 }}>
                <h3 style={{ marginTop: 0 }}>风控专员审查判定</h3>
                <Space style={{ marginBottom: 16 }}>
                  <Button 
                    type={reviewType === 'NO_RISK' ? 'primary' : 'default'} 
                    style={{ background: reviewType === 'NO_RISK' ? '#52c41a' : undefined }}
                    icon={<CheckCircleOutlined />}
                    onClick={() => setReviewType('NO_RISK')}
                  >
                    判定无风险 (直接闭环)
                  </Button>
                  <Button 
                    type={reviewType === 'HAS_RISK' ? 'primary' : 'default'} danger
                    icon={<CloseCircleOutlined />}
                    onClick={() => setReviewType('HAS_RISK')}
                  >
                    判定有风险 (转派业务线)
                  </Button>
                </Space>

                <Form form={form} layout="vertical" onFinish={handleReview}>
                  {reviewType === 'HAS_RISK' && (
                    <Form.Item name="bizOwnerId" label="指派业务负责人" rules={[{ required: true, message: '必须指派人员跟进' }]}>
                      <Select placeholder="选择处理人">
                        {bizOwners.map(b => <Option key={b.id} value={b.id}>{b.realName} - {b.dept}</Option>)}
                      </Select>
                    </Form.Item>
                  )}
                  <Form.Item name="note" label="判定说明 / 审查意见" rules={[{ required: true, message: '请填写意见' }]}>
                    <TextArea rows={4} placeholder="详述判定理由或需业务同学配合提供什么材料..." />
                  </Form.Item>
                  <Button type="primary" htmlType="submit" block>提交审查结果</Button>
                </Form>
              </div>
            )}

            {currentRecord.status === 'HANDLING' && (
              <div style={{ background: '#e6f4ff', padding: 16, borderRadius: 8 }}>
                <h3 style={{ marginTop: 0 }}>业务已反馈（等待风控复核闭环）</h3>
                <p>业务同学已提交材料，请查看详情并决定是否闭环该风险。这里只展示核心复核闭环表单。</p>
                <Form form={form} layout="vertical" onFinish={handleCloseRisk}>
                  <Form.Item name="note" label="复核闭环意见" rules={[{ required: true, message: '请填写闭环意见' }]}>
                    <TextArea rows={3} placeholder="已经核对过证明材料，确认无风险予以闭环..." />
                  </Form.Item>
                  <Button type="primary" htmlType="submit" style={{ background: '#52c41a' }} block>通过并执行归档闭环</Button>
                </Form>
              </div>
            )}
            
            {['NO_RISK', 'CLOSED', 'HAS_RISK'].includes(currentRecord.status) && currentRecord.status !== 'HANDLING' && (
              <div style={{ textAlign: 'center', padding: 20 }}>
                <Tag color={getStatusColor(currentRecord.status)} style={{ padding: '8px 16px', fontSize: 16 }}>
                  当前状态不可变更: {currentRecord.status}
                </Tag>
              </div>
            )}
          </div>
        )}
      </Drawer>

    </Card>
  );
}
