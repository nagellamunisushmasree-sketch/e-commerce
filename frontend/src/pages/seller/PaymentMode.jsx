import { Card, Table, Typography } from 'antd';
import { useGetSellerOrdersQuery } from '../../services/orderApi';
import Loader from '../../components/common/Loader';

const { Title } = Typography;

function getPaymentMethodLabel(method) {
  if (method === 'COD') return 'Cash on Delivery';
  if (method === 'ONLINE') return 'Pay Online';
  return 'Not recorded';
}

function PaymentMode() {
  const { data = [], isLoading, error } = useGetSellerOrdersQuery(
    undefined,
    {
      pollingInterval: 30000,
      skipPollingIfUnfocused: true,
    },
  );

  if (isLoading) return <Loader />;
  if (error) return <p>Unable to load payment details.</p>;

  const orders = Array.isArray(data) ? data : data?.orders || [];
  const columns = [
    {
      title: 'Customer',
      render: (_, order) => order.deliveryName || order.user?.username || '-',
    },
    { title: 'Order ID', dataIndex: 'id' },
    {
      title: 'Payment Type',
      dataIndex: 'paymentMethod',
      render: getPaymentMethodLabel,
    },
    {
      title: 'Your products total',
      dataIndex: 'totalAmount',
      render: (amount) => `₹${amount}`,
    },
  ];

  return (
    <Card>
      <Title level={2}>Payment Mode</Title>
      <Table
        rowKey="id"
        columns={columns}
        dataSource={orders}
        pagination={{
          defaultPageSize: 10,
          pageSizeOptions: ['10', '20', '50'],
          showSizeChanger: true,
        }}
        locale={{ emptyText: 'No customer payments yet' }}
      />
    </Card>
  );
}

export default PaymentMode;
