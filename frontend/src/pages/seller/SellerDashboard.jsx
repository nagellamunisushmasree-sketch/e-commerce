import {
  Alert,
  Card,
  Row,
  Col,
  Typography,
  Button,
  Space,
} from 'antd';
import {
  ShoppingOutlined,
  ShoppingCartOutlined,
  DollarOutlined,
  AppstoreOutlined,
} from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import { useGetAdminProductsQuery } from '../../services/productApi';
import { useGetSellerOrdersQuery } from '../../services/orderApi';
import { useGetSellerDashboardQuery } from '../../services/sellerApi';
import Loader from '../../components/common/Loader';

const { Title, Text } = Typography;

function SellerDashboard() {
  const navigate = useNavigate();
  const {
    data: productData,
    isLoading: productsLoading,
    error: productsError,
  } = useGetAdminProductsQuery(undefined, 
    { pollingInterval: 30000, skipPollingIfUnfocused: true },
  );
  const {
  data: dashboardData,
  isLoading: dashboardLoading,
  error: dashboardError,
} = useGetSellerDashboardQuery(undefined, {
  pollingInterval: 30000,
  skipPollingIfUnfocused: true,
});

  const {
    data: orderData = [],
    isLoading: ordersLoading,
    error: ordersError,
  } = useGetSellerOrdersQuery(undefined, {
    pollingInterval: 30000,
    skipPollingIfUnfocused: true,
  });

  if (productsLoading || dashboardLoading || ordersLoading) return <Loader />;

  const orders = Array.isArray(orderData) ? orderData : orderData?.orders || [];
  const totalSales =
    dashboardData?.totalSales ??
    orders.reduce(
      (total, order) => total + Number(order.totalAmount || 0),
      0,
    );
  const ordersInProgress = orders.filter(
    (order) => order.status === 'PROCESSING' || order.status === 'SHIPPED',
  ).length;

  return (
    <div style={{ padding: 24 }}>
      <Title level={2}>Seller Dashboard</Title>
      <Text type="secondary">
        Welcome to your seller dashboard. Manage your products and orders here.
      </Text>

      {(productsError || dashboardError || ordersError) && (
        <Alert
          type="error"
          showIcon
          message="Some dashboard data could not be loaded."
          style={{ marginTop: 16 }}
        />
      )}

      <Row gutter={[16, 16]} style={{ marginTop: 24 }}>
        <Col xs={24} sm={12} lg={6}>
          <Card>
            <ShoppingOutlined style={{ fontSize: 28, color: '#1677ff' }} />
            <Title level={3}>
              {dashboardData?.totalProducts ?? productData?.total ?? 0}
            </Title>
            <Text>Total Products</Text>
          </Card>
        </Col>

        <Col xs={24} sm={12} lg={6}>
          <Card>
            <ShoppingCartOutlined style={{ fontSize: 28, color: '#52c41a' }} />
            <Title level={3}>{dashboardData?.totalOrders ?? orders.length}</Title>
            <Text>Total Orders</Text>
          </Card>
        </Col>

        <Col xs={24} sm={12} lg={6}>
          <Card>
            <DollarOutlined style={{ fontSize: 28, color: '#faad14' }} />
            <Title level={3}>
              ₹{new Intl.NumberFormat('en-IN', {
                maximumFractionDigits: 2,
              }).format(totalSales)}
            </Title>
            <Text>Total Sales</Text>
          </Card>
        </Col>

        <Col xs={24} sm={12} lg={6}>
          <Card>
            <AppstoreOutlined style={{ fontSize: 28, color: '#722ed1' }} />
            <Title level={3}>
              {dashboardData?.pendingOrders ?? ordersInProgress}
            </Title>
            <Text>Pending Orders</Text>
          </Card>
        </Col>
      </Row>

      <Card title="Quick Actions" style={{ marginTop: 24 }}>
        <Space wrap>
          <Button
            type="primary"
            onClick={() => navigate('/seller/products')}
          >
            Manage Products
          </Button>

          <Button
            onClick={() => navigate('/seller/orders')}
          >
            View Orders
          </Button>
        </Space>
      </Card>
    </div>
  );
}

export default SellerDashboard;