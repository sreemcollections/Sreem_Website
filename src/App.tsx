import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import { MainLayout } from "@/components/layouts/MainLayout";
import ScrollToTop from "@/components/shared/ScrollToTop";
import PageLoader from "@/components/shared/PageLoader";
import Home from "./pages/Home";
import Sarees from "./pages/Sarees";
import Jewelry from "./pages/Jewelry";
import JewelryCollections from "./pages/JewelryCollections";
import ProductDetail from "./pages/ProductDetail";
import SilverRedirect from "./pages/SilverRedirect";
import HelpFAQ from "./pages/HelpFAQ";
import ReturnsExchange from "./pages/ReturnsExchange";
import CareGuide from "./pages/CareGuide";
import SizeGuide from "./pages/SizeGuide";
import NotFound from "./pages/NotFound";

// Admin Pages
import AdminLogin from "./pages/admin/AdminLogin";
import AdminLayout from "./pages/admin/AdminLayout";
import AdminDashboard from "./pages/admin/AdminDashboard";
import AdminProductForm from "./pages/admin/AdminProductForm";

const App = () => (
  <TooltipProvider>
    <Toaster />
    <Sonner />
    <BrowserRouter>
      <ScrollToTop />
      <PageLoader />
      <Routes>
        {/* Main Layout Routes */}
        <Route path="/" element={<MainLayout />}>
          <Route index element={<Home />} />
          <Route path="sarees" element={<Sarees />} />
          <Route path="jewelry" element={<JewelryCollections />} />
          <Route path="jewelry/silver" element={<SilverRedirect />} />
          <Route path="jewelry/:collection" element={<Jewelry />} />
          <Route path="product/:slug" element={<ProductDetail />} />
          <Route path="artisans" element={<div>Artisans (Phase 9)</div>} />
          <Route path="help" element={<HelpFAQ />} />
          <Route path="returns" element={<ReturnsExchange />} />
          <Route path="care-guide" element={<CareGuide />} />
          <Route path="size-guide" element={<SizeGuide />} />
        </Route>

        {/* Admin Routes — obscured path */}
        <Route path="/sreem-manage-9x2k/login" element={<AdminLogin />} />
        <Route path="/sreem-manage-9x2k" element={<AdminLayout />}>
          <Route index element={<AdminDashboard />} />
          <Route path="products/new" element={<AdminProductForm />} />
          <Route path="products/:id/edit" element={<AdminProductForm />} />
        </Route>

        {/* Catch-all route */}
        <Route path="*" element={<NotFound />} />
      </Routes>
    </BrowserRouter>
  </TooltipProvider>
);

export default App;
