import { Avatar, Button, Menu, Popover, Typography } from 'antd';
import {
  DashboardOutlined,
  ShoppingOutlined,
  FileDoneOutlined,
  BarChartOutlined,
  ShoppingCartOutlined,
  HeartOutlined,
  FileTextOutlined,
  UserOutlined,
  DollarOutlined,
  RollbackOutlined,
  FlagOutlined,
  TagOutlined,
} from '@ant-design/icons';
import { useLocation, useNavigate } from 'react-router-dom';

function Sidebar({ type = 'admin', profile }) {
  const navigate = useNavigate();
  const location = useLocation();

  const adminItems = [
    { key: '/admin/dashboard', icon: <DashboardOutlined />, label: 'Dashboard' },
    { key: '/admin/products', icon: <ShoppingOutlined />, label: 'Manage Products' },
    { key: '/admin/sales', icon: <BarChartOutlined />, label: 'Sales' },
    { key: '/admin/sellers', icon: <UserOutlined />, label: 'Seller Management' },
    { key: '/admin/reports', icon: <FlagOutlined />, label: 'Reports' },
    { key: '/admin/coupons', icon: <TagOutlined />, label: 'Coupons' },
  ];

  const sellerItems = [
    { key: '/seller/dashboard', icon: <DashboardOutlined />, label: 'Dashboard' },
    { key: '/seller/products', icon: <ShoppingOutlined />, label: 'Products' },
    { key: '/seller/orders', icon: <FileDoneOutlined />, label: 'Orders' },
    { key: '/seller/payments', icon: <DollarOutlined />, label: 'Payment Mode' },
    { key: '/seller/returns', icon: <RollbackOutlined />, label: 'Returns & Refunds' },
  ];

  const clientItems = [
    { key: '/client/home', icon: <ShoppingOutlined />, label: 'Products' },
    { key: '/client/cart', icon: <ShoppingCartOutlined />, label: 'Cart' },
    { key: '/client/saved-items', icon: <HeartOutlined />, label: 'Saved Items' },
    { key: '/client/orders', icon: <FileTextOutlined />, label: 'My Orders' },
  ];

  return (
    <aside className={`sidebar${type === 'seller' ? ' seller-sidebar' : ''}`}>
      <Menu
        mode="inline"
        selectedKeys={[location.pathname]}
        items={
          type === 'admin'
            ? adminItems
            : type === 'seller'
              ? sellerItems
              : clientItems
        }
        onClick={({ key }) => navigate(key)}
      />
      {type === 'seller' && (
        <div className="sidebar-profile">
          <Popover
            trigger="click"
            placement="topLeft"
            title="Seller Profile"
            content={
              <div>
                <Typography.Text strong>
                  {profile?.fullName || 'Seller'}
                </Typography.Text>
                <br />
                <Typography.Text type="secondary">
                  {profile?.address || 'Location not provided'}
                </Typography.Text>
              </div>
            }
          >
            <Button className="sidebar-profile-button" type="text">
              <Avatar icon={<UserOutlined />} />
              <span>{profile?.fullName || 'Seller Profile'}</span>
            </Button>
          </Popover>
        </div>
      )}
    </aside>
  );
}

export default Sidebar;