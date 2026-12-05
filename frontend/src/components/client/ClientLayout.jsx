import { Outlet } from 'react-router-dom';
import ClientHeader from './ClientHeader';
import ChatWidget from './ChatWidget';

function ClientLayout() {
  return (
    <>
      <div className="market-shell">
        <ClientHeader />
        <main className="market-main">
          <Outlet />
        </main>
      </div>
      <ChatWidget />
    </>
  );
}

export default ClientLayout;