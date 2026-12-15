
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button, Card, Modal, Table } from 'antd';
import { useGetAdminProductsQuery } from '../../services/productApi';
import Loader from '../../components/common/Loader';

function ManageProducts() {
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [selectedProduct, setSelectedProduct] = useState(null);
  const [pagination, setPagination] = useState({
    current: 1,
    pageSize: 20,
  });

  // Fetch all products for Super Admin to view.
  const { data, isLoading, isFetching } = useGetAdminProductsQuery({
    page: pagination.current,
    pageSize: pagination.pageSize,
  });

  const products = Array.isArray(data)
    ? data
    : data?.products || [];

  const totalProducts = Array.isArray(data)
    ? products.length
    : data?.total || 0;

  // Product table columns
  const columns = [
    {
      title: 'Name',
      dataIndex: 'name',
      width: 180,
      ellipsis: true,
    },
    {
      title: 'Category',
      dataIndex: 'category',
      width: 130,
      ellipsis: true,
    },
    {
      title: 'Seller',
      width: 180,
      ellipsis: true,
      render: (_, record) => {
        const sellerName = record.admin?.sellerProfile?.fullName;
        return sellerName ? (
          <Button
            type="link"
            title={sellerName}
            style={{
              padding: 0,
              fontSize: 12,
              maxWidth: '100%',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap',
            }}
            onClick={() =>
              navigate(`/admin/sales?sellerId=${record.adminId}`)
            }
          >
            {sellerName}
          </Button>
        ) : (
          record.admin?.username || '-'
        );
      },
    },
    {
      title: 'Description',
      dataIndex: 'description',
      width: 250,
      ellipsis: true,
    },
    {
      title: 'Price',
      dataIndex: 'price',
      width: 100,
      render: (price) => `₹${price}`,
    },
    {
      title: 'Quantity',
      dataIndex: 'quantity',
      width: 100,
    },
    {
      title: 'Actions',
      width: 90,
      render: (_, record) => (
        <Button
          type="primary"
          ghost
          onClick={() => {
            setSelectedProduct(record);
            setOpen(true);
          }}
        >
          View
        </Button>
      ),
    },
  ];

  if (isLoading) return <Loader />;

  return (
    <Card title="Manage Products">
      <Table
        rowKey="id"
        columns={columns}
        dataSource={products}
        loading={isFetching}
        style={{ marginTop: 20 }}
        tableLayout="fixed"
        scroll={{ x: 1030 }}
        pagination={{
          current: pagination.current,
          pageSize: pagination.pageSize,
          total: totalProducts,
          pageSizeOptions: ['10', '20', '50', '100'],
          showSizeChanger: true,
          onChange: (page, size) => {
            setPagination((prev) => ({
              current:
                Number(size) !== prev.pageSize ? 1 : page,
              pageSize: Number(size),
            }));
          },
        }}
      />

      {/* View Product Details Modal */}
      <Modal
        title="Product Details"
        open={open}
        onCancel={() => {
          setOpen(false);
          setSelectedProduct(null);
        }}
        footer={[
          <Button
            key="close"
            onClick={() => {
              setOpen(false);
              setSelectedProduct(null);
            }}
          >
            Close
          </Button>,
        ]}
        destroyOnHidden
      >
        {selectedProduct && (
          <div>
            <p>
              <strong>Name:</strong> {selectedProduct.name}
            </p>

            <p>
              <strong>Category:</strong> {selectedProduct.category}
            </p>

            <p>
              <strong>Seller:</strong>{' '}
              {selectedProduct.admin?.sellerProfile?.fullName ||
                selectedProduct.admin?.username ||
                '-'}
            </p>

            <p>
              <strong>Description:</strong>{' '}
              {selectedProduct.description}
            </p>

            <p>
              <strong>Price:</strong> ₹{selectedProduct.price}
            </p>

            <p>
              <strong>Quantity:</strong> {selectedProduct.quantity}
            </p>
          </div>
        )}
      </Modal>
    </Card>
  );
}

export default ManageProducts;
