import { useState, useEffect } from 'react';
import { Card, Table, Tag, Form, Row, Col, Input, Select, Button, DatePicker } from 'antd';
import { SearchOutlined, ClearOutlined, DownloadOutlined } from '@ant-design/icons';
import api from '@/services/api';
import dayjs from 'dayjs';

const { Option } = Select;
const { RangePicker } = DatePicker;

export default function ArchivePage() {
  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(false);
  const [pagination, setPagination] = useState({ current: 1, pageSize: 10, total: 0 });
  const [form] = Form.useForm();

  const fetchArchives = async (page = 1, filters = {}) => {
    try {
      setLoading(true);
      const res = await api.get('/archives', { 
        params: { 
          page, 
          pageSize: pagination.pageSize,
          ...filters
        } 
      });
      setData(res.list);
      setPagination({ ...pagination, current: page, total: res.pagination.total });
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchArchives();
  }, []);

  const onSearch = (values) => {
    const filters = {
      riskType: values.riskType,
      bizLine: values.bizLine,
      riskLevel: values.riskLevel,
    };
    if (values.timeRange && values.timeRange.length === 2) {
      filters.startDate = values.timeRange[0].format('YYYY-MM-DD 00:00:00');
      filters.endDate = values.timeRange[1].format('YYYY-MM-DD 23:59:59');
    }
    fetchArchives(1, filters);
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

  const columns = [
    { title: '归档编号', dataIndex: 'id', width: 100, render: id => `ARCH-${id}` },
    { title: '批次号', dataIndex: ['riskPoint', 'batchNo'], width: 180 },
    { title: '风险分类', dataIndex: 'riskType' },
    { title: '业务线', dataIndex: 'bizLine' },
    { title: '风险标的', dataIndex: 'subject', ellipsis: true },
    { title: '评级', dataIndex: 'riskLevel', render: getRiskLevelTag },
    { title: '最终结论', dataIndex: 'finalStatus', render: s => <Tag color="success">{s}</Tag> },
    { title: '处置耗时', dataIndex: 'duration', render: d => d !== null ? `${d}天` : '-' },
    { title: '归档时间', dataIndex: 'archivedAt', render: t => dayjs(t).format('YYYY-MM-DD HH:mm:ss') }
  ];

  return (
    <Card className="modern-card" title="历史归档记录检索查询库">
      <div style={{ marginBottom: 24, padding: 16, background: '#fafafa', borderRadius: 8 }}>
        <Form form={form} layout="inline" onFinish={onSearch}>
          <Form.Item name="timeRange" label="归档时间">
            <RangePicker />
          </Form.Item>
          <Form.Item name="riskType" label="风险类型">
            <Input placeholder="输入风险类别搜索" allowClear />
          </Form.Item>
          <Form.Item name="bizLine" label="业务线">
            <Input placeholder="输入业务线搜索" allowClear />
          </Form.Item>
          <Form.Item name="riskLevel" label="风险等级">
            <Select style={{ width: 120 }} allowClear placeholder="全选">
              <Option value="HIGH">高风险</Option>
              <Option value="MEDIUM">中等风险</Option>
              <Option value="LOW">低风险</Option>
            </Select>
          </Form.Item>
          <Form.Item>
            <Button type="primary" htmlType="submit" icon={<SearchOutlined />}>搜索</Button>
            <Button style={{ marginLeft: 8 }} icon={<ClearOutlined />} onClick={() => {
              form.resetFields();
              fetchArchives(1);
            }}>重置</Button>
          </Form.Item>
        </Form>
      </div>

      <Table 
        columns={columns} 
        dataSource={data} 
        rowKey="id" 
        loading={loading}
        pagination={pagination}
        onChange={(pag) => {
          const vals = form.getFieldsValue();
          onSearch(vals);
        }}
        expandable={{
          expandedRowRender: record => (
            <div style={{ margin: 0, padding: 16, background: '#fff', border: '1px solid #f0f0f0', borderRadius: 4 }}>
              <p><b>处理详细结论：</b>{record.handleResult || '无详细结论'}</p>
            </div>
          ),
        }}
        title={() => (
          <div style={{ display: 'flex', justifyContent: 'space-between' }}>
            <span>已归档数据表</span>
            <Button icon={<DownloadOutlined />}>导出当前视图结果为 Excel</Button>
          </div>
        )}
      />
    </Card>
  );
}
