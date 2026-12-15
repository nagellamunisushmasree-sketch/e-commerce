import { Avatar, Button, Popover, Typography } from 'antd';
import {
  ShoppingCartOutlined,
  LogoutOutlined,
  UserOutlined,
} from '@ant-design/icons';
import { Link } from 'react-router-dom';
import { useAuth } from '../../hooks/useAuth';

function Header({ sellerName }) {
  const { logout, role } = useAuth();
  const isSeller = role === 'SELLER';
  const profileName = isSeller ? sellerName || 'Seller' : 'superadmin';

  return (
    <header className="header">
      <h2>{role === 'SELLER' ? 'Seller' : 'SHOPLY – Super Admin Portal'}</h2>

      <div className="header-actions">
        {(role === 'ADMIN' || isSeller) && (
          <Popover
            title="Profile"
            trigger="click"
            placement="bottomRight"
            content={
              <div className="market-profile-identity">
                <Avatar size={40} icon={<UserOutlined />} />
                <div>
                  <Typography.Text type="secondary">
                    {isSeller ? 'Full Name' : 'Username'}
                  </Typography.Text>
                  <Typography.Text strong>{profileName}</Typography.Text>
                </div>
              </div>
            }
          >
            <Button type="text" icon={<Avatar size="small" icon={<UserOutlined />} />}>
              {profileName}
            </Button>
          </Popover>
        )}

        {role === 'CLIENT' && (
          <Link to="/client/cart">
            <Button icon={<ShoppingCartOutlined />}>Cart</Button>
          </Link>
        )}

        <Button icon={<LogoutOutlined />} onClick={logout}>
          Logout
        </Button>
      </div>
    </header>
  );
}

export default Header;