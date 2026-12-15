
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Card,
  Row,
  Col,
  Statistic,
  Table,
  Tag,
  Button,
  Space,
  Popconfirm,
  message,
  Typography,
} from 'antd';

import {
  UserOutlined,
  ClockCircleOutlined,
  CheckCircleOutlined,
  CloseCircleOutlined,
} from '@ant-design/icons';

import {
  useGetSellersQuery,
  useUpdateSellerStatusMutation,
} from '../../services/sellerApi';

const { Title, Text } = Typography;

function SellerManagement() {
  const navigate = useNavigate();
  const [statusFilter, setStatusFilter] = useState('ALL');

  const {
    data: sellersData = [],
    isLoading,
    isError,
  } = useGetSellersQuery();

  const [updateSellerStatus, { isLoading: isUpdating }] =
    useUpdateSellerStatusMutation();

  const sellers = Array.isArray(sellersData)
    ? sellersData
    : sellersData?.data || sellersData?.sellers || [];

  const pendingSellers = sellers.filter(
    (seller) => seller.status === 'PENDING'
  ).length;

  const approvedSellers = sellers.filter(
    (seller) => seller.status === 'APPROVED'
  ).length;

  const rejectedSellers = sellers.filter(
    (seller) => seller.status === 'REJECTED'
  ).length;

  const handleStatusChange = async (id, status) => {
    try {
      await updateSellerStatus({ id, status }).unwrap();

      message.success(
        status === 'APPROVED'
          ? 'Seller approved successfully'
          :status === 'REJECTED'
          ? 'Seller rejected successfully'
          :status === 'BLOCKED'
          ? 'Seller blocked successfully'
          : 'Seller unblocked successfully'
      );
    } catch (error) {
      const errorMessage = Array.isArray(error?.data?.message)
        ? error.data.message.join(', ')
        : error?.data?.message || 'Failed to update seller status';

      message.error(errorMessage);
    }
  };

  const columns = [
    {
      title: 'Seller Name',
      dataIndex: 'fullName',
      key: 'fullName',
      render: (name, record) => (
        <Button 
          type="link"
          style={{ padding: 0, fontWeight: 600 }}
          onClick={() => navigate(`/admin/sales?sellerId=${record.id}`)}>
            {name}
        </Button>
      )
    },
    {
      title: 'Email',
      dataIndex: 'email',
      key: 'email',
    },
    {
      title: 'Mobile Number',
      dataIndex: 'mobile',
      key: 'mobile',
    },
    {
      title: 'GST Number',
      dataIndex: 'gstNumber',
      key: 'gstNumber',
    },
    {
      title: 'Address',
      dataIndex: 'address',
      key: 'address',
      render: (address) => address || 'Not provided',
    },
    {
      title: 'Status',
      dataIndex: 'status',
      key: 'status',
      render: (status) => {
        const color =
          status === 'APPROVED'
            ? 'success'
            : status === 'REJECTED'
            ? 'error'
            : status === 'BLOCKED'
            ? 'default'
            : 'warning';

        return <Tag color={color}>{status}</Tag>;
      },
    },
    {
      title: 'Action',
      key: 'action',
      render: (_, record) => (
        <Space>
          {record.status === 'PENDING' && (
            <>
              <Popconfirm
                title="Approve this seller?"
                onConfirm={() =>
                  handleStatusChange(record.id, 'APPROVED')
                }
                okText="Yes"
                cancelText="No"
              >
                <Button
                  type="primary"
                  size="small"
                  loading={isUpdating}
                >
                  Approve
                </Button>
              </Popconfirm>

              <Popconfirm
                title="Reject this seller?"
                onConfirm={() =>
                  handleStatusChange(record.id, 'REJECTED')
                }
                okText="Yes"
                cancelText="No"
              >
                <Button
                  danger
                  size="small"
                  loading={isUpdating}
                >
                  Reject
                </Button>
              </Popconfirm>
            </>
          )}

          {record.status === 'APPROVED' && (
            <Popconfirm 
              title="Block this seller?"
              description="This seller will lose access to the seller account."
              onConfirm={() =>
                handleStatusChange(record.id, 'BLOCKED')
              }
              okText="Yes, Block"
              cancelText="Cancel"
            >
              <Button danger size="small" loading={isUpdating}>
                Block
              </Button>
            </Popconfirm>
          )}

          {record.status === 'REJECTED' && (
            <Tag color="error">Rejected</Tag>
          )}

          {record.status === 'BLOCKED' && (
            <Popconfirm
              title="Unblock this seller?"
              onConfirm={() =>
                handleStatusChange(record.id, 'APPROVED')
              }
              okText="Yes, Unblock"
              cancelText="Cancel"
            >
              <Button type="primary" size="small" loading={isUpdating}>
                Unblock
              </Button>
            </Popconfirm>
          )}
        </Space>
      ),
    },
  ];

  const filteredSellers =
    statusFilter === 'ALL'
      ? sellers
      : sellers.filter((seller) => seller.status === statusFilter);

  if (isError) {
    return (
      <div style={{ padding: 24 }}>
        <Title level={3}>Seller Management</Title>
        <Text type="danger">
          Failed to load sellers. Please check your backend API.
        </Text>
      </div>
    );
  }

  return (
    <div style={{ padding: 24 }}>
      <div style={{ marginBottom: 24 }}>
        <Title level={2}>Seller Management</Title>
        <Text type="secondary">
          View seller registrations and manage seller applications.
        </Text>
      </div>

      <Row gutter={[16, 16]} style={{ marginBottom: 24 }}>
        <Col xs={24} sm={12} lg={6}>
          <Card>
            <Statistic
              title="Total Sellers"
              value={sellers.length}
              prefix={<UserOutlined />}
            />
          </Card>
        </Col>

        <Col xs={24} sm={12} lg={6}>
          <Card>
            <Statistic
              title="Pending Applications"
              value={pendingSellers}
              valueStyle={{ color: '#d48806' }}
              prefix={<ClockCircleOutlined />}
            />
          </Card>
        </Col>

        <Col xs={24} sm={12} lg={6}>
          <Card>
            <Statistic
              title="Approved Sellers"
              value={approvedSellers}
              valueStyle={{ color: '#389e0d' }}
              prefix={<CheckCircleOutlined />}
            />
          </Card>
        </Col>

        <Col xs={24} sm={12} lg={6}>
          <Card>
            <Statistic
              title="Rejected Sellers"
              value={rejectedSellers}
              valueStyle={{ color: '#cf1322' }}
              prefix={<CloseCircleOutlined />}
            />
          </Card>
        </Col>
      </Row>

      <Card
        title="Seller Applications"
        extra={
          <Space wrap>
            <Button
              type={statusFilter === 'ALL' ? 'primary' : 'default'}
              onClick={() => setStatusFilter('ALL')}
            >
              All
            </Button>

            <Button
              type={statusFilter === 'PENDING' ? 'primary' : 'default'}
              onClick={() => setStatusFilter('PENDING')}
            >
              Pending
            </Button>

            <Button
              type={statusFilter === 'APPROVED' ? 'primary' : 'default'}
              onClick={() => setStatusFilter('APPROVED')}
            >
              Approved
            </Button>
            <Button
              type={statusFilter === 'BLOCKED' ? 'primary' : 'default'}
              onClick={() => setStatusFilter('BLOCKED')}
            >
              Blocked
            </Button>

            <Button
              type={statusFilter === 'REJECTED' ? 'primary' : 'default'}
              onClick={() => setStatusFilter('REJECTED')}
            >
              Rejected
            </Button>
          </Space>
        }
      >
        <Table
          rowKey="id"
          columns={columns}
          dataSource={filteredSellers}
          loading={isLoading}
          pagination={{ pageSize: 5 }}
          scroll={{ x: 1100 }}
          locale={{
            emptyText: 'No seller applications found',
          }}
        />
      </Card>
    </div>
  );
}

export default SellerManagement;
