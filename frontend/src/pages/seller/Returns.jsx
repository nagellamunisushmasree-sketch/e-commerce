import { useState } from 'react';
import { Button, Card, DatePicker, Modal, Table, Typography, message } from 'antd';
import { useGetSellerOrdersQuery, useAcceptOrderItemReturnMutation } from '../../services/orderApi';
import Loader from '../../components/common/Loader';

const { Title } = Typography;

function formatDateOnly(value) {
  if (!value) return '-';
  const [year, month, day] = value.slice(0, 10).split('-').map(Number);
  return new Date(year, month - 1, day).toLocaleDateString();
}

function getLocalDateOnly() {
  const today = new Date();
  const month = String(today.getMonth() + 1).padStart(2, '0');
  const day = String(today.getDate()).padStart(2, '0');
  return `${today.getFullYear()}-${month}-${day}`;
}

function Returns() {
  const [returnTarget, setReturnTarget] = useState(null);
  const [returnDate, setReturnDate] = useState(null);
  const { data = [], isLoading, error } = useGetSellerOrdersQuery();
  const [acceptReturn, { isLoading: accepting }] =
    useAcceptOrderItemReturnMutation();

  if (isLoading) return <Loader />;
  if (error) return <p>Unable to load return requests.</p>;

  const orders = Array.isArray(data) ? data : data?.orders || [];
  const returns = orders.flatMap((order) =>
    (order.items || [])
      .filter((item) => item.returnRequestedAt)
      .map((item) => ({
        ...item,
        orderId: order.id,
        customer: order.deliveryName || order.user?.username || '-',
      })),
  );

  const handleAcceptReturn = async () => {
    if (!returnTarget || !returnDate) return;

    try {
      await acceptReturn({
        orderId: returnTarget.orderId,
        itemId: returnTarget.id,
        returnDate: returnDate.format('YYYY-MM-DD'),
      }).unwrap();
      message.success('Return accepted and refund date saved');
      setReturnTarget(null);
      setReturnDate(null);
    } catch (requestError) {
      message.error(
        requestError?.data?.message || 'Unable to accept this return',
      );
    }
  };

  const columns = [
    { title: 'Order ID', dataIndex: 'orderId' },
    { title: 'Customer', dataIndex: 'customer' },
    { title: 'Product', dataIndex: ['product', 'name'] },
    { title: 'Reason', dataIndex: 'returnReason' },
    {
      title: 'Requested',
      dataIndex: 'returnRequestedAt',
      render: (date) => (date ? new Date(date).toLocaleDateString() : '-'),
    },
    {
      title: 'Refund Date / Status',
      render: (_, item) => {
        if (!item.returnAcceptedAt) return 'Waiting for your review';
        if (!item.returnDate) return 'Refund date not set';
        const refundDate = item.returnDate.slice(0, 10);
        return refundDate <= getLocalDateOnly()
          ? 'Refund date reached'
          : `Scheduled ${formatDateOnly(refundDate)}`;
      },
    },
    {
      title: 'Action',
      render: (_, item) =>
        item.returnAcceptedAt ? null : (
          <Button
            type="primary"
            onClick={() => {
              setReturnTarget(item);
              setReturnDate(null);
            }}
          >
            Accept Return
          </Button>
        ),
    },
  ];

  return (
    <Card>
      <Title level={2}>Returns & Refunds</Title>
      <Table
        rowKey={(item) => `${item.orderId}-${item.id}`}
        columns={columns}
        dataSource={returns}
        locale={{ emptyText: 'No return requests for your products' }}
      />
      <Modal
        title={`Accept return${returnTarget ? ` for ${returnTarget.product?.name}` : ''}`}
        open={Boolean(returnTarget)}
        okText="Accept Return"
        confirmLoading={accepting}
        okButtonProps={{ disabled: !returnDate }}
        onOk={handleAcceptReturn}
        onCancel={() => {
          setReturnTarget(null);
          setReturnDate(null);
        }}
      >
        <p>Choose the refund date to display to the customer in order tracking.</p>
        <DatePicker
          value={returnDate}
          format="DD/MM/YYYY"
          disabledDate={(date) => {
            const today = new Date();
            today.setHours(0, 0, 0, 0);
            return date && date.toDate() < today;
          }}
          onChange={setReturnDate}
          style={{ width: '100%' }}
        />
      </Modal>
    </Card>
  );
}

export default Returns;
