import { useState, useEffect } from 'react';
import { Card, Table, Tag, Button, Drawer, Descriptions, Input, Form, message, Upload, List, Avatar, Typography, Divider } from 'antd';
import { UploadOutlined, MessageOutlined, FileTextOutlined, CheckCircleOutlined } from '@ant-design/icons';
import api from '@/services/api';
import dayjs from 'dayjs';
import { useAuthStore } from '@/store/useAuthStore';

const { TextArea } = Input;
const { Text, Title } = Typography;

export default function RiskHandlePage() {
  const { user } = useAuthStore();
  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(false);
  const [pagination, setPagination] = useState({ current: 1, pageSize: 10, total: 0 });
  
  const [drawerVisible, setDrawerVisible] = useState(false);
  const [currentRecord, setCurrentRecord] = useState(null);
  
  // Detial tabs or sections
  const [comments, setComments] = useState([]);
  const [attachments, setAttachments] = useState([]);
  const [commentText, setCommentText] = useState('');
  
  const [form] = Form.useForm();

  const fetchRiskRecords = async (page = 1) => {
    try {
      setLoading(true);
      const res = await api.get('/risks', { params: { page, pageSize: pagination.pageSize } });
      setData(res.list);
      setPagination({ ...pagination, current: page, total: res.pagination.total });
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchRiskRecords();
  }, []);

  const loadRecordDetails = async (id) => {
    try {
      const detail = await api.get(`/risks/${id}`);
      setCurrentRecord(detail);
      setComments(detail.comments || []);
      setAttachments(detail.attachments || []);
      setDrawerVisible(true);
    } catch (e) {
      console.error(e);
    }
  };

  const handleStatusColor = (status) => {
    const map = {
      'PENDING': 'default',
      'HANDLING': 'processing',
      'SUBMITTED': 'warning',
      'APPROVED': 'success',
      'REJECTED': 'error',
    };
    return map[status] || 'default';
  };

  const submitHandleForm = async (values) => {
    try {
      await api.put(`/risks/${currentRecord.id}/handle`, values);
      message.success('处理方案与结果已提交，等待风控专员复核');
      loadRecordDetails(currentRecord.id);
      fetchRiskRecords(pagination.current);
    } catch (e) {
      console.error(e);
    }
  };

  const sendComment = async () => {
    if (!commentText.trim()) return;
    try {
      await api.post(`/risks/${currentRecord.id}/comments`, { content: commentText });
      setCommentText('');
      loadRecordDetails(currentRecord.id);
    } catch (e) {
      console.error(e);
    }
  };

  const handleUpload = async (options) => {
    const { file, onSuccess, onError } = options;
    const formData = new FormData();
    formData.append('file', file);
    try {
      await api.post(`/risks/${currentRecord.id}/upload`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });
      message.success('文件上传成功');
      onSuccess('Ok');
      loadRecordDetails(currentRecord.id);
    } catch (e) {
      onError(e);
      console.error(e);
    }
  };

  const columns = [
    { title: '批次号', dataIndex: ['riskPoint', 'batchNo'], width: 180 },
    { title: '业务线', dataIndex: ['riskPoint', 'bizLine'] },
    { title: '风险类型', dataIndex: ['riskPoint', 'riskType'] },
    { title: '主体内容', dataIndex: ['riskPoint', 'subject'], ellipsis: true },
    { 
      title: '状态', 
      dataIndex: 'status',
      render: (s) => <Tag color={handleStatusColor(s)}>{s}</Tag>
    },
    { title: '分派时间', dataIndex: 'createdAt', render: t => dayjs(t).format('MM-DD HH:mm') },
    {
      title: '操作',
      key: 'action',
      render: (_, record) => (
        <Button type="primary" size="small" onClick={() => loadRecordDetails(record.id)}>处理 / 追踪</Button>
      ),
    },
  ];

  return (
    <Card className="modern-card" title="业务风险处置协同平台">
      <Table 
        columns={columns} 
        dataSource={data} 
        rowKey="id" 
        loading={loading}
        pagination={pagination}
        onChange={(pag) => fetchRiskRecords(pag.current)}
      />

      <Drawer
        title={<span style={{ fontWeight: 'bold', fontSize: 18 }}>风险追踪与处置详情</span>}
        width={750}
        onClose={() => setDrawerVisible(false)}
        open={drawerVisible}
        destroyOnClose
      >
        {currentRecord && (
          <div style={{ display: 'flex', flexDirection: 'column', height: '100%', gap: 24 }}>
            {/* 上半部分：详情与表单 */}
            <div style={{ padding: 16, background: '#fafafa', borderRadius: 8, border: '1px solid #f0f0f0' }}>
              <Descriptions title={<><AlertOutlined style={{color: '#ff4d4f'}} /> 基础风险信息</>} bordered column={2} size="small">
                <Descriptions.Item label="批次号"><b>{currentRecord.riskPoint?.batchNo}</b></Descriptions.Item>
                <Descriptions.Item label="分类">{currentRecord.riskPoint?.riskType}</Descriptions.Item>
                <Descriptions.Item label="主题" span={2}>{currentRecord.riskPoint?.subject}</Descriptions.Item>
                {currentRecord.riskPoint?.amount && (
                  <Descriptions.Item label="金额特征">
                    <Text type="danger" strong>{Number(currentRecord.riskPoint.amount).toLocaleString()} {currentRecord.riskPoint.currency}</Text>
                  </Descriptions.Item>
                )}
                <Descriptions.Item label="状态"><Tag color={handleStatusColor(currentRecord.status)}>{currentRecord.status}</Tag></Descriptions.Item>
              </Descriptions>

              {user.role === 'BIZ_OWNER' && currentRecord.status !== 'APPROVED' && (
                <div style={{ marginTop: 24 }}>
                  <Divider orientation="left">提交处置方案 (业务线填写)</Divider>
                  <Form form={form} layout="vertical" onFinish={submitHandleForm} initialValues={{
                    handleNote: currentRecord.handleNote,
                    handleResult: currentRecord.handleResult
                  }}>
                    <Form.Item name="handleNote" label="调查排查与处置方案" rules={[{ required: true }]}>
                      <TextArea rows={3} placeholder="针对此风险点的内部排查过程..." />
                    </Form.Item>
                    <Form.Item name="handleResult" label="处理结论" rules={[{ required: true }]}>
                      <TextArea rows={2} placeholder="经过核实无洗钱风险，建议解控..." />
                    </Form.Item>
                    <Space>
                      <Button type="primary" icon={<CheckCircleOutlined />} htmlType="submit">
                        提交/更新处置方案
                      </Button>
                      
                      <Upload customRequest={handleUpload} showUploadList={false}>
                        <Button icon={<UploadOutlined />}>上传证明附件</Button>
                      </Upload>
                    </Space>
                  </Form>
                </div>
              )}
            </div>

            {/* 下半部分：附件与沟通 */}
            <div style={{ display: 'flex', gap: 24 }}>
              {/* 左侧附件 */}
              <div style={{ flex: 1, padding: 16, background: '#fff', borderRadius: 8, boxShadow: '0 1px 3px rgba(0,0,0,0.05)' }}>
                <Title level={5}><FileTextOutlined /> 证明材料 ({attachments.length})</Title>
                <List
                  size="small"
                  dataSource={attachments}
                  renderItem={item => (
                    <List.Item>
                      <List.Item.Meta
                        title={<a href={`${import.meta.env.VITE_API_URL || '/api'}${item.filePath}`} target="_blank" rel="noreferrer">{item.fileName}</a>}
                        description={`${(item.fileSize / 1024).toFixed(2)} KB`}
                      />
                    </List.Item>
                  )}
                  locale={{ emptyText: '暂无附件，请上传证明材料' }}
                />
              </div>

              {/* 右侧沟通记录 */}
              <div style={{ flex: 1, padding: 16, background: '#fff', borderRadius: 8, boxShadow: '0 1px 3px rgba(0,0,0,0.05)', display: 'flex', flexDirection: 'column' }}>
                <Title level={5}><MessageOutlined /> 沟通协同</Title>
                
                <div style={{ flex: 1, overflowY: 'auto', maxHeight: 300, marginBottom: 16, paddingRight: 8 }}>
                  {comments.length === 0 ? (
                    <Text type="secondary" style={{ display: 'block', textAlign: 'center', marginTop: 30 }}>暂无沟通记录</Text>
                  ) : (
                    comments.map(c => (
                      <div key={c.id} style={{ marginBottom: 16, display: 'flex', flexDirection: c.userId === user.id ? 'row-reverse' : 'row', gap: 8 }}>
                        <Avatar style={{ backgroundColor: c.user?.role === 'RISK_OFFICER' ? '#1677ff' : '#52c41a' }}>
                          {c.user?.realName?.[0]}
                        </Avatar>
                        <div style={{ maxWidth: '80%' }}>
                          <div style={{ fontSize: 12, color: '#999', textAlign: c.userId === user.id ? 'right' : 'left', marginBottom: 4 }}>
                            {c.user?.realName} ({c.user?.role === 'RISK_OFFICER' ? '风控' : '业务'}) · {dayjs(c.createdAt).format('HH:mm')}
                          </div>
                          <div style={{ 
                            background: c.userId === user.id ? '#e6f4ff' : '#f5f5f5', 
                            padding: '8px 12px', 
                            borderRadius: '8px',
                            borderTopRightRadius: c.userId === user.id ? 0 : 8,
                            borderTopLeftRadius: c.userId === user.id ? 8 : 0,
                          }}>
                            {c.content}
                          </div>
                        </div>
                      </div>
                    ))
                  )}
                </div>

                <div style={{ display: 'flex', gap: 8, marginTop: 'auto' }}>
                  <Input 
                    placeholder="说点什么..." 
                    value={commentText} 
                    onChange={e => setCommentText(e.target.value)}
                    onPressEnter={sendComment}
                  />
                  <Button type="primary" onClick={sendComment}>发送</Button>
                </div>
              </div>
            </div>

          </div>
        )}
      </Drawer>

    </Card>
  );
}

// Ensure icons used are defined if I missed import
import { AlertOutlined } from '@ant-design/icons';
