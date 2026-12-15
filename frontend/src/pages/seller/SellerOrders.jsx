import { useState } from 'react';
import {
  Button,
  Card,
  DatePicker,
  Modal,
  Table,
  Typography,
  message,
} from 'antd';
import {
  useAcceptOrderMutation,
  useGetSellerOrdersQuery,
} from '../../services/orderApi';
import { useRealtimeEvent } from '../../hooks/useRealtimeEvent';
import Loader from '../../components/common/Loader';
import { getOrderStatusLabel } from '../../utils/orderStatus';

const { Title } = Typography;

function SellerOrders() {
  const [orderToAccept, setOrderToAccept] = useState(null);
  const [deliveryDate, setDeliveryDate] = useState(null);
  const { data = [], isLoading, error, refetch, } = useGetSellerOrdersQuery();
  const [acceptOrder, { isLoading: accepting }] = useAcceptOrderMutation();
  useRealtimeEvent('orders:updated', () => {
    refetch();
  });

  if (isLoading) return <Loader />;
  if (error) return <p>Unable to load your orders.</p>;

  const orders = Array.isArray(data) ? data : data?.orders || [];
  const columns = [
    { title: 'Order ID', dataIndex: 'id' },
    { title: 'Customer', dataIndex: ['user', 'username'] },
    {
      title: 'products total',
      dataIndex: 'totalAmount',
      render: (amount) => `₹${amount}`,
    },
    {
      title: 'Status',
      render: (_, order) =>
        order.items?.map((item) => getOrderStatusLabel(item.status)).join(', '),
    },
    {
      title: 'Order date',
      dataIndex: 'createdAt',
      render: (date) => (date ? new Date(date).toLocaleDateString() : '-'),
    },
    {
      title: 'Expected Delivery',
      render: (_, order) =>
        order.items
          ?.map((item) =>
            item.deliveryDate
              ? `${item.product?.name}: ${new Date(item.deliveryDate).toLocaleDateString()}`
              : null,
          )
          .filter(Boolean)
          .join(', ') || 'Set on acceptance',
    },
    {
      title: 'Action',
      render: (_, order) =>
        order.items?.some((item) => item.status === 'PENDING') ? (
          <Button
            type="primary"
            onClick={() => {
              setOrderToAccept(order);
              setDeliveryDate(null);
            }}
          >
            Accept products
          </Button>
        ) : null,
    },
  ];

  const handleAccept = async () => {
    if (!orderToAccept || !deliveryDate) return;

    try {
      await acceptOrder({
        id: orderToAccept.id,
        deliveryDate: deliveryDate.format('YYYY-MM-DD'),
      }).unwrap();
      message.success('Your products in this order were accepted');
      setOrderToAccept(null);
      setDeliveryDate(null);
    } catch (requestError) {
      message.error(
        requestError?.data?.message || 'Unable to accept your products',
      );
    }
  };

  return (
    <Card>
      <Title level={2}>Order Details</Title>
      <Table
        rowKey="id"
        columns={columns}
        dataSource={orders}
        pagination={{
          defaultPageSize: 10,
          pageSizeOptions: ['10', '20', '50'],
          showSizeChanger: true,
        }}
        locale={{ emptyText: 'No orders for your products yet' }}
        expandable={{
          expandedRowRender: (order) => (
            <Table
              size="small"
              pagination={false}
              rowKey="id"
              dataSource={order.items || []}
              columns={[
                { title: 'Product', dataIndex: ['product', 'name'] },
                { title: 'Quantity', dataIndex: 'quantity' },
                {
                  title: 'Status',
                  dataIndex: 'status',
                  render: getOrderStatusLabel,
                },
                {
                  title: 'Unit price',
                  dataIndex: 'unitPrice',
                  render: (amount) => `₹${amount}`,
                },
              ]}
            />
          ),
        }}
      />
      <Modal
        title={`Accept products from order${orderToAccept ? ` #${orderToAccept.id}` : ''}`}
        open={Boolean(orderToAccept)}
        okText="Accept products"
        confirmLoading={accepting}
        okButtonProps={{ disabled: !deliveryDate }}
        onOk={handleAccept}
        onCancel={() => {
          setOrderToAccept(null);
          setDeliveryDate(null);
        }}
      >
        <p>Set an expected delivery date for your products in this order.</p>
        <DatePicker
          value={deliveryDate}
          format="DD/MM/YYYY"
          disabledDate={(date) => {
            const today = new Date();
            today.setHours(0, 0, 0, 0);
            return date && date.toDate() < today;
          }}
          onChange={setDeliveryDate}
          style={{ width: '100%' }}
        />
      </Modal>
    </Card>
  );
}

export default SellerOrders;
