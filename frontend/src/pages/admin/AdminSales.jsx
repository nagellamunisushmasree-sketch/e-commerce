import { Button, Card, Table, Typography, Select } from 'antd';
import { useSearchParams } from 'react-router-dom';
import { useGetAdminSalesQuery } from '../../services/orderApi';
import Loader from '../../components/common/Loader';

const { Title } = Typography;

function AdminSales() {
  const [searchParams, setSearchParams] = useSearchParams();
  const selectedSeller = searchParams.get('sellerId') || 'all';
  const { data, isLoading, error } = useGetAdminSalesQuery(selectedSeller);

  if (isLoading) return <Loader />;
  if (error) return <p>Unable to load sales.</p>;

  const sales = data?.sales || [];

  const productMap = new Map(
    (data?.products || []).map((product) => [
      product.id,
      {
        productId: product.id,
        ownerId: product.adminId,
        isSeller: Boolean(product.admin?.sellerProfile?.fullName),
        ownerName:
          product.admin?.sellerProfile?.fullName ||
          product.admin?.username ||
          '-',
        productName: product.name,
        currentQuantity: product.quantity,
        soldCount: 0,
        ratingTotal: 0,
        ratingCount: 0,
      },
    ]),
  );

  sales.forEach((item) => {
    const key = item.product?.id ?? item.productId;
    const row = productMap.get(key);
    if (!row) return;

    row.soldCount += Number(item.quantity || 0);
    if (item.rating !== null && item.rating !== undefined) {
      row.ratingTotal += Number(item.rating);
      row.ratingCount += 1;
    }
  });

  const productSummary = Array.from(productMap.values()).map((row) => ({
    productId: row.productId,
    ownerId: row.ownerId,
    isSeller: row.isSeller,
    ownerName: row.ownerName,
    productName: row.productName,
    quantityLeft: row.currentQuantity ?? 0,
    soldCount: row.soldCount,
    ratingPoints: row.ratingCount
      ? (row.ratingTotal / row.ratingCount).toFixed(1)
      : '-',
  }));
  

  const sellerOptions = [
    { label: 'All Sellers', value: 'all' },
    ...(data?.owners || []).map((owner) => ({
      label: owner.name,
      value: String(owner.id),
    })),
  ];

  const productColumns = [
    {
      title: 'Seller',
      dataIndex: 'ownerName',
      render: (name, record) =>
        record.isSeller ? (
          <Button
            type="link"
            style={{ padding: 0 }}
            onClick={() =>
              setSearchParams({ sellerId: String(record.ownerId) })
            }
          >
            {name}
          </Button>
        ) : (
          name
        ),
    },
    { title: 'Product Name', dataIndex: 'productName' },
    { title: 'Stock Count', dataIndex: 'quantityLeft', sorter: (a, b) => a.quantityLeft - b.quantityLeft },
    { title: 'Sold Out Count', dataIndex: 'soldCount', sorter: (a, b) => a.soldCount - b.soldCount },
    { title: 'Rating Points', dataIndex: 'ratingPoints', 
      sorter: (a, b) => {
        const ratingA = Number(a.ratingPoints) || 0;
        const ratingB = Number(b.ratingPoints) || 0 ;
        return ratingA - ratingB;
      }, 
      sortDirections: ['ascend', 'descend'] },
  ];

  return (
    <Card>
      <Title level={2}>Admin Sales</Title>
      <Title level={4}>Product Summary</Title>
      <Select
        style={{ width: 280, marginBottom: 20 }}
        value={selectedSeller}
        options={sellerOptions}
        onChange={(value) =>
          setSearchParams(value === 'all' ? {} : { sellerId: value })
        }
      />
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