import { BrowserRouter, Routes, Route, Outlet } from "react-router-dom";
import NavBar from "./components/NavBar";
import Home from "./pages/Home";
import PlantType from "./pages/PlantType";
import Contact from "./pages/Contact";
import Login from "./components/Login";
import Signup from "./components/Signup";
import DashboardLayout from "./layouts/DashboardLayout";
import DashboardMain from "./pages/Dashboard/DashboardMain";
import Products from "./pages/dashboard/Products";
import Orders from "./pages/dashboard/Orders";
import Users from "./pages/dashboard/Users";
import Analytics from "./pages/dashboard/Analytics";
import Settings from "./pages/dashboard/Settings";
import AdminRoute from "./components/AdminRoute";
import ChatBot from "./components/ChatBot";
import NotFound from "./pages/NotFound";
import IndoorPlants from "./pages/IndoorPlants"
import OutdoorPlants from "./pages/OutdoorPlants"
import SucculentsPlants from "./pages/SucculentsPlants"
import { CartProvider } from "./context/CartContext";
import Cart from "./pages/Cart";
import Checkout from "./pages/Checkout";
import OrderConfirmation from "./pages/OrderConfirmation";

import OrderSuccess from "./pages/OrderSuccess";


// Layout component WITH NavBar (for public pages)
function LayoutWithNavBar() {
  return (
    <>
      <NavBar />
      <Outlet />
    </>
  );
}

function App() {
  return (
    <BrowserRouter>
     <CartProvider>
      <Routes>
        {/* Routes WITH NavBar (public pages) */}
        <Route element={<LayoutWithNavBar />}>
          <Route path="/" element={<Home />} />
          <Route path="/plant-type" element={<PlantType />} />
          <Route path="/contact" element={<Contact />} />
          <Route path="/login" element={<Login />} />
          <Route path="/signup" element={<Signup />} />
          <Route path="/cart" element={<Cart />} />   
          <Route path="/checkout" element={<Checkout />} /> 
          <Route path="/order-success" element={<OrderSuccess />} />
          <Route path="/order-confirmation/:id" element={<OrderConfirmation />} />
          <Route path="/indoorPlants" element={<IndoorPlants />} />
          <Route path="/OutdoorPlants" element={<OutdoorPlants />} />
          <Route path="/SucculentsPlants" element={<SucculentsPlants />} />
        </Route>
        
        {/* Routes WITHOUT NavBar (dashboard pages) */}
        <Route path="/dashboard" element={<DashboardLayout />}>
          <Route index element={<DashboardMain />} />
          
          <Route path="products" element={
            <AdminRoute>
              <Products />
            </AdminRoute>
          } />
          <Route path="orders" element={
            <AdminRoute>
              <Orders />
            </AdminRoute>
          } />
          <Route path="users" element={
            <AdminRoute>
              <Users />
            </AdminRoute>
          } />
          <Route path="analytics" element={
            <AdminRoute>
              <Analytics />
            </AdminRoute>
          } />
          <Route path="settings" element={
            <AdminRoute>
              <Settings />
            </AdminRoute>
          } />
        </Route>
        
        {/* 404 Route */}
        <Route path="*" element={<NotFound />} />
      </Routes>
      <ChatBot />
      </CartProvider>
    </BrowserRouter>
  );
}

export default App;