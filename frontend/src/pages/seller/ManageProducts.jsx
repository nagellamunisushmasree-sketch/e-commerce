import { useState } from 'react';
import {
  Card,
  Table,
  Button,
  Typography,
  Space,
  Tag,
  Popconfirm,
  message,
  Modal,
} from 'antd';
import {
  PlusOutlined,
  EditOutlined,
  DeleteOutlined,
} from '@ant-design/icons';
import ProductForm from '../../components/admin/ProductFrom';
import {
  useGetAdminProductsQuery,
  useAddProductMutation,
  useUpdateProductMutation,
  useDeleteProductMutation,
} from '../../services/productApi';
import Loader from '../../components/common/Loader';

const { Title } = Typography;

function ManageProducts() {
  const [open, setOpen] = useState(false);
  const [selectedProduct, setSelectedProduct] = useState(null);
  const [pagination, setPagination] = useState({ current: 1, pageSize: 20 });
  const { data, isLoading, isFetching, error } = useGetAdminProductsQuery({
    page: pagination.current,
    pageSize: pagination.pageSize,
  });
  const  [addProduct, { isLoading: adding }] = useAddProductMutation();
  const [updateProduct, { isLoading: updating }] = useUpdateProductMutation();
  const [deleteProduct] = useDeleteProductMutation();

  const products = data?.products || [];

  const handleSave = async (values) => {
    try {
      if (selectedProduct) {
        await updateProduct({ id: selectedProduct.id, ...values }).unwrap();
        message.success('Product updated successfully');
      } else {
        await addProduct(values).unwrap();
        message.success('Product added successfully');
      }
      setOpen(false);
      setSelectedProduct(null);
    } catch (requestError) {
      message.error(requestError?.data?.message || 'Unable to save product');
    }
  };

  const handleDelete = async (id) => {
    try {
      await deleteProduct(id).unwrap();
      message.success('Product deleted successfully');
    } catch (requestError) {
      message.error(requestError?.data?.message || 'Unable to delete product');
    }
  };

  const columns = [
    {
      title: 'Product Name',
      dataIndex: 'name',
      key: 'name',
    },
    {
      title: 'Category',
      dataIndex: 'category',
      key: 'category',
    },
    {
      title: 'Price',
      dataIndex: 'price',
      key: 'price',
      render: (price) => `₹${price}`,
    },
    {
      title: 'Stock',
      dataIndex: 'quantity',
      key: 'quantity',
    },
    {
      title: 'Status',
      dataIndex: 'isActive',
      key: 'status',
      render: (isActive) => (
        <Tag color={isActive ? 'green' : 'red'}>
          {isActive ? 'Active' : 'Inactive'}
        </Tag>
      ),
    },
    {
      title: 'Actions',
      key: 'actions',
      render: (_, record) => (
        <Space>
          <Button
            icon={<EditOutlined />}
            onClick={() => {
              setSelectedProduct(record);
              setOpen(true);
            }}
          >
            Edit
          </Button>

          <Popconfirm
            title="Delete this product?"
            onConfirm={() => handleDelete(record.id)}
            okText="Yes"
            cancelText="No"
          >
            <Button danger icon={<DeleteOutlined />}>Delete</Button>
          </Popconfirm>
        </Space>
      ),
    },
  ];

  if (isLoading) return <Loader />;
  if (error) return <p>Unable to load your products.</p>;

  return (
    <div style={{ padding: 24 }}>
      <Card>
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            marginBottom: 24,
          }}
        >
          <Title level={2}>Manage Products</Title>

          <Button
            type="primary"
            icon={<PlusOutlined />}
            onClick={() => {
              setSelectedProduct(null);
              setOpen(true);
            }}
          >
            Add Product
          </Button>
        </div>

        <Table
          columns={columns}
          dataSource={products}
          rowKey="id"
          loading={isFetching}
          pagination={{
            current: pagination.current,
            pageSize: pagination.pageSize,
            total: data?.total || 0,
            pageSizeOptions: ['10', '20', '50', '100'],
            showSizeChanger: true,
            onChange: (page, size) => {
              setPagination((previous) => ({
                current: Number(size) !== previous.pageSize ? 1 : page,
                pageSize: Number(size),
              }));
            },
          }}
          locale={{ emptyText: 'No products found' }}
        />
      </Card>

      <Modal
        title={selectedProduct ? 'Edit Product' : 'Add Product'}
        open={open}
        onCancel={() => {
          setOpen(false);
          setSelectedProduct(null);
        }}
        footer={null}
        destroyOnHidden
      >
        <ProductForm
          onSubmit={handleSave}
          loading={adding || updating}
          initialValues={selectedProduct || {}}
        />
      </Modal>
    </div>
  );
}

export default ManageProducts;
