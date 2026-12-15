import { Outlet } from 'react-router-dom';
import Header from '../common/Header';
import Sidebar from '../common/Sidebar';
import { useGetSellerProfileQuery } from '../../services/sellerApi';

function SellerLayout() {
  const { data: profile } = useGetSellerProfileQuery();

  return (
    <>
      <Header sellerName={profile?.fullName} />
      <div className="dashboard-layout">
        <Sidebar type="seller" profile={profile} />
        <main className="main-content">
          <Outlet />
        </main>
      </div>
    </>
  );
}

export default SellerLayout;
