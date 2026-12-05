import { Card, Table, Typography } from 'antd';
import { useGetAdminSalesQuery } from '../../services/orderApi';
import Loader from '../../components/common/Loader';

const { Title } = Typography;

function AdminSales() {
  const { data, isLoading, error } = useGetAdminSalesQuery();

  if (isLoading) return <Loader />;
  if (error) return <p>Unable to load sales.</p>;

  const sales = data?.sales || [];

  // One summary row per product, built from the sales items already loaded.
  const productMap = new Map();
  sales.forEach((item) => {
    const key = item.product?.id ?? item.productId;
    if (!productMap.has(key)) {
      productMap.set(key, {
        productId: key,
        productName: item.product?.name ?? '-',
        orderIds: new Set(),
        ratings: [],
        currentQuantity: item.product?.quantity ?? null,
      });
    }
    const row = productMap.get(key);
    row.orderIds.add(item.orderId);
    if (item.rating !== null && item.rating !== undefined) {
      row.ratings.push(item.rating);
    }
  });

  const productSummary = Array.from(productMap.values()).map((row) => ({
    productId: row.productId,
    productName: row.productName,
    // Remaining stock of the product (Product.quantity), shown under the "Quantity Sold" title.
    quantityLeft: row.currentQuantity ?? 0,
    // Number of distinct orders that include this product, shown under the "Sold Out Count" title.
    orderCount: row.orderIds.size,
    rating: row.ratings.length
      ? (row.ratings.reduce((total, r) => total + r, 0) / row.ratings.length).toFixed(1)
      : '-',
  }));

  const productColumns = [
    { title: 'Product Name', dataIndex: 'productName' },
    { title: 'Quantity', dataIndex: 'quantityLeft' },
    { title: 'Order Count', dataIndex: 'orderCount' },
    { title: 'Rating', dataIndex: 'rating' },
  ];

  return (
    <Card>
      <Title level={2}>Admin Sales</Title>
      <Title level={4}>Product Summary</Title>
      <Table
        rowKey="productId"
        columns={productColumns}
        dataSource={productSummary}
        pagination={{
          defaultPageSize: 10,
          pageSizeOptions: ['10', '20', '50'],
          showSizeChanger: true,
        }}
        style={{ marginBottom: 32 }}
      />
    </Card>
  );
}

export default AdminSales;