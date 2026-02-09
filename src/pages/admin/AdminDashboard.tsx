import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import { Skeleton } from '@/components/ui/skeleton';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import {
  Plus,
  Pencil,
  Trash2,
  Star,
  ShoppingBag,
  Gem,
  ImageIcon,
} from 'lucide-react';
import {
  fetchAdminProducts,
  deleteProduct,
  toggleProductField,
  getAdminImageUrl,
  ADMIN_ROUTE_BASE,
} from '@/lib/sanity-admin';
import type { Product } from '@/lib/sanity-products';
import { cn } from '@/lib/utils';

type Tab = 'sarees' | 'jewelry';

export default function AdminDashboard() {
  const [searchParams] = useSearchParams();
  const initialTab = (searchParams.get('tab') as Tab) || 'sarees';
  
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<Tab>(initialTab);
  const [deleteTarget, setDeleteTarget] = useState<{ id: string; name: string } | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [togglingIds, setTogglingIds] = useState<Set<string>>(new Set());

  useEffect(() => {
    (async () => {
      try {
        const data = await fetchAdminProducts();
        setProducts(data);
      } catch (error) {
        console.error('Failed to load products:', error);
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const filtered = products.filter((p) => {
    if (activeTab === 'sarees') return p.category === 'sarees';
    return p.category === 'jewelry';
  });

  const sareeCount = products.filter((p) => p.category === 'sarees').length;
  const jewelryCount = products.filter((p) => p.category === 'jewelry').length;

  const handleToggle = async (id: string, field: 'featured' | 'inStock', value: boolean) => {
    setTogglingIds((prev) => new Set(prev).add(id));
    try {
      await toggleProductField(id, field, value);
      setProducts((prev) => prev.map((p) => (p._id === id ? { ...p, [field]: value } : p)));
    } catch (error) {
      console.error(`Failed to toggle ${field}:`, error);
    } finally {
      setTogglingIds((prev) => {
        const next = new Set(prev);
        next.delete(id);
        return next;
      });
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await deleteProduct(deleteTarget.id);
      setProducts((prev) => prev.filter((p) => p._id !== deleteTarget.id));
    } catch (error) {
      console.error('Failed to delete product:', error);
    } finally {
      setDeleting(false);
      setDeleteTarget(null);
    }
  };

  const addUrl =
    activeTab === 'sarees'
      ? `${ADMIN_ROUTE_BASE}/products/new?category=sarees`
      : `${ADMIN_ROUTE_BASE}/products/new?category=jewelry&collection=Panchaloha`;

  return (
    <div className="space-y-6">
      {/* Greeting */}
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold text-gray-900">My Products</h1>
        <p className="text-gray-500 mt-1">Add, edit or remove your products here.</p>
      </div>

      {/* ── Two big category tabs ── */}
      <div className="grid grid-cols-2 gap-3 sm:gap-4">
        <button
          onClick={() => setActiveTab('sarees')}
          className={cn(
            'relative flex flex-col items-center gap-2 rounded-2xl border-2 p-5 sm:p-6 transition-all text-center',
            activeTab === 'sarees'
              ? 'border-pink-400 bg-pink-50 shadow-md'
              : 'border-gray-200 bg-white hover:border-pink-200 hover:bg-pink-50/40'
          )}
        >
          <ShoppingBag className={cn('w-8 h-8 sm:w-10 sm:h-10', activeTab === 'sarees' ? 'text-pink-600' : 'text-gray-400')} />
          <span className={cn('font-semibold text-base sm:text-lg', activeTab === 'sarees' ? 'text-pink-800' : 'text-gray-600')}>
            Sarees
          </span>
          <span className="text-xs sm:text-sm text-gray-400">
            {loading ? '...' : `${sareeCount} product${sareeCount !== 1 ? 's' : ''}`}
          </span>
        </button>

        <button
          onClick={() => setActiveTab('jewelry')}
          className={cn(
            'relative flex flex-col items-center gap-2 rounded-2xl border-2 p-5 sm:p-6 transition-all text-center',
            activeTab === 'jewelry'
              ? 'border-amber-400 bg-amber-50 shadow-md'
              : 'border-gray-200 bg-white hover:border-amber-200 hover:bg-amber-50/40'
          )}
        >
          <Gem className={cn('w-8 h-8 sm:w-10 sm:h-10', activeTab === 'jewelry' ? 'text-amber-600' : 'text-gray-400')} />
          <span className={cn('font-semibold text-base sm:text-lg', activeTab === 'jewelry' ? 'text-amber-800' : 'text-gray-600')}>
            Panchaloha Jewelry
          </span>
          <span className="text-xs sm:text-sm text-gray-400">
            {loading ? '...' : `${jewelryCount} product${jewelryCount !== 1 ? 's' : ''}`}
          </span>
        </button>
      </div>

      {/* ── Add New button — big, obvious, single action ── */}
      <Link to={addUrl} className="block">
        <Button className="w-full h-14 text-base sm:text-lg gap-3 bg-amber-700 hover:bg-amber-800 text-white rounded-xl shadow-md">
          <Plus className="w-6 h-6" />
          {activeTab === 'sarees' ? 'Add New Saree' : 'Add New Panchaloha Jewelry'}
        </Button>
      </Link>

      {/* ── Product Cards Grid ── */}
      {loading ? (
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="rounded-2xl overflow-hidden bg-white border border-gray-100">
              <Skeleton className="aspect-square w-full" />
              <div className="p-3 space-y-2">
                <Skeleton className="h-4 w-3/4" />
                <Skeleton className="h-4 w-1/2" />
              </div>
            </div>
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="text-center py-16 px-4">
          <ImageIcon className="w-16 h-16 mx-auto text-gray-300 mb-4" />
          <p className="text-lg font-medium text-gray-500">
            No {activeTab === 'sarees' ? 'sarees' : 'jewelry'} yet
          </p>
          <p className="text-sm text-gray-400 mt-1 mb-6">
            Tap the button above to add your first product!
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
          {filtered.map((product) => (
            <div
              key={product._id}
              className="group bg-white rounded-2xl border border-gray-100 overflow-hidden shadow-sm hover:shadow-lg transition-shadow"
            >
              {/* Product Image */}
              <div className="relative aspect-square bg-gray-50">
                <img
                  src={getAdminImageUrl(product.images?.[0], 400)}
                  alt={product.name}
                  className="w-full h-full object-cover"
                />
                {/* Out of stock overlay */}
                {!product.inStock && (
                  <div className="absolute inset-0 bg-black/40 flex items-center justify-center">
                    <span className="bg-red-600 text-white text-xs font-bold px-3 py-1.5 rounded-full">
                      OUT OF STOCK
                    </span>
                  </div>
                )}
                {/* Featured star */}
                {product.featured && (
                  <div className="absolute top-2 left-2">
                    <Star className="w-6 h-6 text-amber-400 fill-amber-400 drop-shadow" />
                  </div>
                )}
              </div>

              {/* Product Info */}
              <div className="p-3 sm:p-4 space-y-3">
                <div>
                  <h3 className="font-semibold text-gray-900 text-sm sm:text-base leading-tight line-clamp-2">
                    {product.name}
                  </h3>
                  <p className="text-amber-700 font-bold text-base sm:text-lg mt-1">
                    ₹{product.price?.toLocaleString('en-IN')}
                  </p>
                </div>

                {/* Toggle Switches — big and clear */}
                <div className="space-y-2 pt-1 border-t border-gray-100">
                  <div className="flex items-center justify-between">
                    <span className="text-xs text-gray-500">In Stock</span>
                    <Switch
                      checked={!!product.inStock}
                      disabled={togglingIds.has(product._id)}
                      onCheckedChange={(val) => handleToggle(product._id, 'inStock', val)}
                    />
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-xs text-gray-500">Featured</span>
                    <Switch
                      checked={!!product.featured}
                      disabled={togglingIds.has(product._id)}
                      onCheckedChange={(val) => handleToggle(product._id, 'featured', val)}
                    />
                  </div>
                </div>

                {/* Action Buttons — big touch targets */}
                <div className="flex gap-2 pt-1">
                  <Link to={`${ADMIN_ROUTE_BASE}/products/${product._id}/edit`} className="flex-1">
                    <Button
                      variant="outline"
                      className="w-full h-10 gap-2 text-amber-700 border-amber-200 hover:bg-amber-100 hover:text-amber-900 hover:border-amber-300"
                    >
                      <Pencil className="w-4 h-4" />
                      Edit
                    </Button>
                  </Link>
                  <Button
                    variant="outline"
                    className="h-10 px-3 text-red-500 border-red-200 hover:bg-red-100 hover:text-red-700 hover:border-red-300"
                    onClick={() => setDeleteTarget({ id: product._id, name: product.name })}
                  >
                    <Trash2 className="w-4 h-4" />
                  </Button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Delete Confirmation */}
      <AlertDialog open={!!deleteTarget} onOpenChange={(open) => !open && setDeleteTarget(null)}>
        <AlertDialogContent className="max-w-sm">
          <AlertDialogHeader>
            <AlertDialogTitle className="text-lg">Delete this product?</AlertDialogTitle>
            <AlertDialogDescription className="text-base">
              <strong>"{deleteTarget?.name}"</strong> will be permanently removed. This cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="flex-col sm:flex-row gap-2">
            <AlertDialogCancel disabled={deleting} className="h-12 text-base">
              No, Keep It
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDelete}
              disabled={deleting}
              className="h-12 text-base bg-red-600 hover:bg-red-700 text-white"
            >
              {deleting ? 'Deleting...' : 'Yes, Delete'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
