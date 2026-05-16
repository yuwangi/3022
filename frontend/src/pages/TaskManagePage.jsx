import { useState, useEffect } from 'react';
import { Card, Table, Button, Space, Tag, Modal, Form, Input, Select, Switch, message, Tooltip, Row, Col } from 'antd';
import { PlusOutlined, PlayCircleOutlined, DeleteOutlined, EditOutlined, FileSearchOutlined } from '@ant-design/icons';
import api from '@/services/api';
import dayjs from 'dayjs';

const { Option } = Select;

export default function TaskManagePage() {
  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(false);
  const [pagination, setPagination] = useState({ current: 1, pageSize: 10, total: 0 });
  const [officers, setOfficers] = useState([]);
  
  // Modal states
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isLogModalOpen, setIsLogModalOpen] = useState(false);
  const [logs, setLogs] = useState([]);
  const [currentTask, setCurrentTask] = useState(null);
  const [form] = Form.useForm();

  const fetchTasks = async (page = 1) => {
    try {
      setLoading(true);
      const res = await api.get('/tasks', { params: { page, pageSize: pagination.pageSize } });
      setData(res.list);
      setPagination({ ...pagination, current: page, total: res.pagination.total });
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  const fetchOfficers = async () => {
    try {
      const res = await api.get('/users/risk-officers');
      setOfficers(res);
    } catch (e) {
      console.error(e);
    }
  };

  useEffect(() => {
    fetchTasks();
    fetchOfficers();
  }, []);

  const handleTableChange = (pag) => {
    fetchTasks(pag.current);
  };

  const handleCreateOrEdit = async (values) => {
    try {
      if (currentTask) {
        await api.put(`/tasks/${currentTask.id}`, values);
        message.success('更新任务成功');
      } else {
        await api.post('/tasks', values);
        message.success('创建任务成功');
      }
      setIsModalOpen(false);
      fetchTasks(1);
    } catch (e) {
      console.error(e);
    }
  };

  const toggleStatus = async (id, checked) => {
    try {
      await api.patch(`/tasks/${id}/status`, { isActive: checked });
      message.success(checked ? '任务已启动调度' : '任务已暂停调度');
      fetchTasks(pagination.current);
    } catch (e) {
      console.error(e);
    }
  };

  const executeNow = async (id) => {
    try {
      await api.post(`/tasks/${id}/execute`);
      message.success('已触发立即执行，请稍后查看日志');
    } catch (e) {
      console.error(e);
    }
  };

  const showDeleteConfirm = (id) => {
    Modal.confirm({
      title: '确认删除该任务吗？',
      content: '删除操作不可逆转，如果存在关联风险点会导致删除失败。',
      okText: '确认删除',
      okType: 'danger',
      cancelText: '取消',
      onOk: async () => {
        try {
          await api.delete(`/tasks/${id}`);
          message.success('删除成功');
          fetchTasks(1);
        } catch (e) {
          console.error(e);
        }
      },
    });
  };

  const viewLogs = async (taskId) => {
    try {
      const res = await api.get(`/tasks/${taskId}/logs`);
      setLogs(res.list);
      setIsLogModalOpen(true);
    } catch (e) {
      console.error(e);
    }
  };

  const columns = [
    { title: '任务名称', dataIndex: 'name', width: 220 },
    { title: '业务线', dataIndex: 'bizLine' },
    { title: '风险类型', dataIndex: 'riskType' },
    { 
      title: '优先级', 
      dataIndex: 'priority',
      render: (p) => (
        <Tag color={p === 'HIGH' ? 'red' : p === 'MEDIUM' ? 'orange' : 'green'}>
          {p}
        </Tag>
      )
    },
    { title: '调度周期', dataIndex: 'cronExpr' },
    { title: '执行专员', dataIndex: ['assignee', 'realName'] },
    { 
      title: '状态', 
      dataIndex: 'isActive',
      render: (active, record) => (
        <Switch 
          checked={active} 
          onChange={(c) => toggleStatus(record.id, c)} 
          checkedChildren="启用" 
          unCheckedChildren="暂停"
        />
      )
    },
    { 
      title: '上次执行', 
      dataIndex: 'lastRunAt', 
      render: (t) => t ? dayjs(t).format('YYYY-MM-DD HH:mm:ss') : '-' 
    },
    {
      title: '操作',
      key: 'action',
      render: (_, record) => (
        <Space size="middle">
          <Tooltip title="立即执行一次">
            <Button type="text" icon={<PlayCircleOutlined />} onClick={() => executeNow(record.id)} />
          </Tooltip>
          <Tooltip title="查看执行日志">
            <Button type="text" icon={<FileSearchOutlined />} onClick={() => viewLogs(record.id)} />
          </Tooltip>
          <Tooltip title="编辑">
            <Button type="text" icon={<EditOutlined />} onClick={() => {
              setCurrentTask(record);
              form.setFieldsValue(record);
              setIsModalOpen(true);
            }} />
          </Tooltip>
          <Tooltip title="删除">
            <Button type="text" danger icon={<DeleteOutlined />} onClick={() => showDeleteConfirm(record.id)} />
          </Tooltip>
        </Space>
      ),
    },
  ];

  return (
    <Card className="modern-card" title="任务调度与风控规则管理" extra={
      <Button type="primary" icon={<PlusOutlined />} onClick={() => {
        setCurrentTask(null);
        form.resetFields();
        setIsModalOpen(true);
      }}>
        新建任务
      </Button>
    }>
      <Table 
        columns={columns} 
        dataSource={data} 
        rowKey="id" 
        loading={loading}
        pagination={pagination}
        onChange={handleTableChange}
      />

      <Modal
        title={currentTask ? "编辑风控任务" : "新建风控任务"}
        open={isModalOpen}
        onCancel={() => setIsModalOpen(false)}
        width={800}
        footer={null}
        destroyOnClose
      >
        <Form
          form={form}
          layout="vertical"
          onFinish={handleCreateOrEdit}
          initialValues={{ priority: 'MEDIUM', isActive: true }}
        >
          <Row gutter={16}>
            <Col span={12}>
              <Form.Item name="name" label="任务名称" rules={[{ required: true }]}>
                <Input placeholder="输入任务名称" />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="priority" label="优先级" rules={[{ required: true }]}>
                <Select>
                  <Option value="HIGH">高 (HIGH)</Option>
                  <Option value="MEDIUM">中 (MEDIUM)</Option>
                  <Option value="LOW">低 (LOW)</Option>
                </Select>
              </Form.Item>
            </Col>
          </Row>
          
          <Row gutter={16}>
            <Col span={12}>
              <Form.Item name="riskType" label="风险分类" rules={[{ required: true }]}>
                <Input placeholder="例如: 大额交易风险" />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="bizLine" label="适用的业务线" rules={[{ required: true }]}>
                <Input placeholder="例如: 资金运营" />
              </Form.Item>
            </Col>
          </Row>

          <Row gutter={16}>
            <Col span={12}>
              <Form.Item name="cronExpr" label="调度执行周期 (Cron 表达式)" rules={[{ required: true }]}>
                <Input placeholder="例如: 0 8 * * * (每天早8点)" />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="assigneeId" label="指定处理的风控专员" rules={[{ required: true }]}>
                <Select placeholder="请选择专员">
                  {officers.map(o => <Option key={o.id} value={o.id}>{o.realName} - {o.dept}</Option>)}
                </Select>
              </Form.Item>
            </Col>
          </Row>

          <Form.Item name="description" label="任务描述">
            <Input.TextArea rows={2} placeholder="详细描述该风控模型的检测目的..." />
          </Form.Item>

          <Form.Item name="sqlContent" label="风控模型 SQL (用于拉取风险数据)" rules={[{ required: true }]}>
            <Input.TextArea rows={6} placeholder="SELECT * FROM ... (需返回字段中包含金额等信息，具体视业务而定)" style={{ fontFamily: 'monospace' }} />
          </Form.Item>

          <Form.Item style={{ textAlign: 'right', marginBottom: 0 }}>
            <Space>
              <Button onClick={() => setIsModalOpen(false)}>取消</Button>
              <Button type="primary" htmlType="submit">保存提交</Button>
            </Space>
          </Form.Item>

        </Form>
      </Modal>

      <Modal
        title="任务执行日志"
        open={isLogModalOpen}
        onCancel={() => setIsLogModalOpen(false)}
        width={800}
        footer={[<Button key="close" type="primary" onClick={() => setIsLogModalOpen(false)}>关闭</Button>]}
      >
        <Table 
          dataSource={logs} 
          rowKey="id" 
          size="small"
          pagination={{ pageSize: 5 }}
          columns={[
            { title: '执行类型', dataIndex: 'execType', render: t => <Tag color={t==='AUTO'?'blue':'purple'}>{t}</Tag> },
            { title: '状态', dataIndex: 'status', render: s => <Tag color={s==='SUCCESS'?'success':'error'}>{s}</Tag> },
            { title: '开始时间', dataIndex: 'startAt', render: t => dayjs(t).format('MM-DD HH:mm:ss') },
            { title: '耗时(ms)', dataIndex: 'duration' },
            { title: '发现风险数', dataIndex: 'resultCount' },
            { title: '错误', dataIndex: 'errorMsg', ellipsis: true },
          ]}
        />
      </Modal>

    </Card>
  );
}
