import { Navigate, Outlet } from 'react-router-dom';

function SellerProtectedRoute() {
  const token = localStorage.getItem('token');
  const role = localStorage.getItem('role');

  if (!token) {
    return <Navigate to="/login" replace />;
  }

  if (role !== 'SELLER') {
    return <Navigate to="/login" replace />;
  }

  return <Outlet />;
}

export default SellerProtectedRoute;