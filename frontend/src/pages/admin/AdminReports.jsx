import { Button, Card, Table, Typography } from 'antd';
import { useNavigate } from 'react-router-dom';
import { useGetAdminReportsQuery } from '../../services/orderApi';
import Loader from '../../components/common/Loader';

const { Title } = Typography;

function AdminReports() {
  const navigate = useNavigate();
  const { data = [], isLoading, error } = useGetAdminReportsQuery();

  if (isLoading) return <Loader />;
  if (error) return <p>Unable to load product reports.</p>;

  const columns = [
    { title: 'Product Name', dataIndex: ['orderItem', 'product', 'name'] },
    {
      title: 'Seller Name',
      render: (_, report) => {
        const sellerName =
          report.orderItem?.product?.admin?.sellerProfile?.fullName;
        return sellerName ? (
          <Button
            type="link"
            style={{ padding: 0 }}
            onClick={() =>
              navigate(
                `/admin/sales?sellerId=${report.orderItem.product.adminId}`,
              )
            }
          >
            {sellerName}
          </Button>
        ) : (
          report.orderItem?.product?.admin?.username || '-'
        );
      },
    },
    { title: 'Report Message', dataIndex: 'report' },
    { title: 'Customer', dataIndex: ['user', 'username'] },
    { title: 'Order', dataIndex: ['orderItem', 'order', 'id'] },
    {
      title: 'Reported At',
      dataIndex: 'createdAt',
      render: (value) => (value ? new Date(value).toLocaleString() : '-'),
    },
  ];

  return (
    <Card>
      <Title level={2}>Product Reports</Title>
      <Table
        rowKey="id"
        columns={columns}
        dataSource={data}
        pagination={{
          defaultPageSize: 10,
          pageSizeOptions: ['10', '20', '50'],
          showSizeChanger: true,
        }}
        scroll={{ x: true }}
      />
    </Card>
  );
}

export default AdminReports;
