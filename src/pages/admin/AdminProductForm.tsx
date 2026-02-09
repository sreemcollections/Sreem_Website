import type React from 'react';
import { useEffect, useState, useRef } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import {
  ArrowLeft,
  X,
  ImagePlus,
  Loader2,
  Check,
} from 'lucide-react';
import {
  createProduct,
  updateProduct,
  fetchAdminProductById,
  getAdminImageUrl,
  validateImageFiles,
  ADMIN_ROUTE_BASE,
} from '@/lib/sanity-admin';
import type { ProductFormData } from '@/lib/sanity-admin';
import { toast } from 'sonner';

interface ImageItem {
  id: string;
  type: 'existing' | 'new';
  assetRef?: string;
  url?: string;
  file?: File;
  preview?: string;
}

export default function AdminProductForm() {
  const { id } = useParams();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const isEdit = !!id;

  const [loading, setLoading] = useState(isEdit);
  const [saving, setSaving] = useState(false);
  const [images, setImages] = useState<ImageItem[]>([]);

  // Auto-detect category from URL params (no dropdown needed!)
  const categoryFromUrl = (searchParams.get('category') as 'sarees' | 'jewelry') || 'sarees';
  const collectionFromUrl = searchParams.get('collection') || '';

  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [price, setPrice] = useState('');
  const [originalPrice, setOriginalPrice] = useState('');
  const [category, setCategory] = useState<'sarees' | 'jewelry'>(categoryFromUrl);
  const [collection, setCollection] = useState(collectionFromUrl);
  const [material, setMaterial] = useState(collectionFromUrl || '');
  const [fabric, setFabric] = useState('');
  const [featured, setFeatured] = useState(false);
  const [inStock, setInStock] = useState(true);

  // Load existing product for editing
  useEffect(() => {
    if (!isEdit) return;
    (async () => {
      try {
        const product = await fetchAdminProductById(id!);
        if (!product) {
          toast.error('Product not found');
          navigate(ADMIN_ROUTE_BASE);
          return;
        }
        setName(product.name || '');
        setDescription(product.description || '');
        setPrice(product.price?.toString() || '');
        setOriginalPrice(product.originalPrice?.toString() || '');
        setCategory(product.category || 'sarees');
        setCollection(product.collection || '');
        setMaterial(product.material || '');
        setFabric(product.fabric || '');
        setFeatured(!!product.featured);
        setInStock(product.inStock !== false);

        if (product.images && product.images.length > 0) {
          setImages(
            product.images.map((img: any, idx: number) => ({
              id: `existing-${idx}`,
              type: 'existing' as const,
              assetRef: img.asset?._ref || img.asset?._id,
              url: getAdminImageUrl(img, 400),
            }))
          );
        }
      } catch (error) {
        toast.error('Failed to load product');
        console.error(error);
      } finally {
        setLoading(false);
      }
    })();
  }, [id, isEdit, navigate]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []) as File[];

    // Validate files before adding
    const errors = validateImageFiles(files);
    if (errors.length > 0) {
      errors.forEach((err) => toast.error(`${err.file}: ${err.error}`));
      if (fileInputRef.current) fileInputRef.current.value = '';
      return;
    }

    const newImages: ImageItem[] = files.map((file: File, idx: number) => ({
      id: `new-${Date.now()}-${idx}`,
      type: 'new' as const,
      file,
      preview: URL.createObjectURL(file),
    }));
    setImages((prev) => [...prev, ...newImages]);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const removeImage = (imgId: string) => {
    setImages((prev) => {
      const item = prev.find((i) => i.id === imgId);
      if (item?.preview) URL.revokeObjectURL(item.preview);
      return prev.filter((i) => i.id !== imgId);
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!name.trim()) return toast.error('Please enter a product name');
    if (!price || Number(price) <= 0) return toast.error('Please enter a valid price');
    if (images.length === 0) return toast.error('Please add at least one photo');

    setSaving(true);
    try {
      const formData: ProductFormData = {
        name: name.trim(),
        description: description.trim(),
        price: Number(price),
        originalPrice: originalPrice ? Number(originalPrice) : undefined,
        category,
        collection: category === 'jewelry' ? (collection || 'Panchaloha') : undefined,
        material: category === 'jewelry' ? (material || 'Panchaloha') : undefined,
        fabric: category === 'sarees' ? fabric : undefined,
        featured,
        inStock,
      };

      const newFiles = images.filter((i) => i.type === 'new').map((i) => i.file!);
      const existingRefs = images.filter((i) => i.type === 'existing').map((i) => i.assetRef!);

      if (isEdit) {
        await updateProduct(id!, formData, newFiles, existingRefs);
        toast.success('Product updated!');
      } else {
        await createProduct(formData, newFiles);
        toast.success('Product added!');
      }

      // Navigate back to dashboard with the same category tab selected
      const tabParam = category === 'jewelry' ? 'jewelry' : 'sarees';
      navigate(`${ADMIN_ROUTE_BASE}?tab=${tabParam}`);
    } catch (error) {
      console.error('Save failed:', error);
      toast.error('Something went wrong. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  const categoryLabel = category === 'sarees' ? 'Saree' : 'Panchaloha Jewelry';

  if (loading) {
    return (
      <div className="max-w-lg mx-auto space-y-6">
        <Skeleton className="h-10 w-48" />
        <Skeleton className="h-64 rounded-2xl" />
        <Skeleton className="h-12 rounded-xl" />
        <Skeleton className="h-12 rounded-xl" />
        <Skeleton className="h-12 rounded-xl" />
      </div>
    );
  }

  return (
    <div className="max-w-lg mx-auto pb-10">
      {/* Header */}
      <div className="flex items-center gap-3 mb-6">
        <Button
          type="button"
          variant="ghost"
          size="icon"
          onClick={() => navigate(ADMIN_ROUTE_BASE)}
          className="rounded-full h-10 w-10 text-gray-500 hover:text-gray-700"
        >
          <ArrowLeft className="w-5 h-5" />
        </Button>
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-gray-900">
            {isEdit ? `Edit ${categoryLabel}` : `Add New ${categoryLabel}`}
          </h1>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* ── Step 1: Photos (most visual, goes first) ── */}
        <section className="space-y-3">
          <Label className="text-base font-semibold text-gray-800">
            📸 Photos <span className="text-red-400">*</span>
          </Label>

          {/* Image thumbnails */}
          {images.length > 0 && (
            <div className="flex gap-3 overflow-x-auto pb-2">
              {images.map((img, idx) => (
                <div
                  key={img.id}
                  className="relative flex-shrink-0 w-24 h-24 sm:w-28 sm:h-28 rounded-xl overflow-hidden border-2 border-gray-200"
                >
                  <img
                    src={img.type === 'existing' ? img.url : img.preview}
                    alt={`Photo ${idx + 1}`}
                    className="w-full h-full object-cover"
                  />
                  {idx === 0 && (
                    <span className="absolute bottom-0 inset-x-0 bg-amber-600 text-white text-[10px] font-bold text-center py-0.5">
                      MAIN
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={() => removeImage(img.id)}
                    className="absolute top-1 right-1 w-6 h-6 rounded-full bg-red-500 text-white flex items-center justify-center shadow-md"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}

          {/* Upload area */}
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="w-full border-2 border-dashed border-gray-300 rounded-2xl p-8 sm:p-10 text-center hover:border-amber-400 hover:bg-amber-50/30 transition-colors cursor-pointer"
          >
            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp,image/gif"
              multiple
              onChange={handleFileChange}
              className="hidden"
            />
            <ImagePlus className="w-10 h-10 mx-auto text-gray-400 mb-2" />
            <p className="text-sm font-medium text-gray-600">
              {images.length === 0 ? 'Tap to add product photos' : 'Tap to add more photos'}
            </p>
            <p className="text-xs text-gray-400 mt-1">First photo will be the main image</p>
          </button>
        </section>

        {/* ── Step 2: Product Name ── */}
        <section className="space-y-2">
          <Label htmlFor="name" className="text-base font-semibold text-gray-800">
            Product Name <span className="text-red-400">*</span>
          </Label>
          <Input
            id="name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder={category === 'sarees' ? 'e.g., Kanchipuram Silk Saree' : 'e.g., Panchaloha Lakshmi Pendant'}
            className="h-12 text-base rounded-xl"
          />
        </section>

        {/* ── Step 3: Price ── */}
        <section className="space-y-2">
          <Label htmlFor="price" className="text-base font-semibold text-gray-800">
            Price (₹) <span className="text-red-400">*</span>
          </Label>
          <Input
            id="price"
            type="number"
            min="0"
            step="1"
            value={price}
            onChange={(e) => setPrice(e.target.value)}
            placeholder="e.g., 15000"
            className="h-12 text-base rounded-xl"
          />
        </section>

        {/* ── Step 4: Original Price (optional, shown simply) ── */}
        <section className="space-y-2">
          <Label htmlFor="originalPrice" className="text-base font-semibold text-gray-800">
            Original Price / MRP (₹)
            <span className="text-xs text-gray-400 font-normal ml-2">optional</span>
          </Label>
          <Input
            id="originalPrice"
            type="number"
            min="0"
            step="1"
            value={originalPrice}
            onChange={(e) => setOriginalPrice(e.target.value)}
            placeholder="Leave empty if no discount"
            className="h-12 text-base rounded-xl"
          />
          {originalPrice && price && Number(originalPrice) > Number(price) && (
            <p className="text-sm text-green-600 font-medium">
              ✓ {Math.round(((Number(originalPrice) - Number(price)) / Number(originalPrice)) * 100)}% discount will be shown
            </p>
          )}
        </section>

        {/* ── Step 5: Description (optional) ── */}
        <section className="space-y-2">
          <Label htmlFor="description" className="text-base font-semibold text-gray-800">
            Description
            <span className="text-xs text-gray-400 font-normal ml-2">optional</span>
          </Label>
          <Textarea
            id="description"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Add a short description..."
            rows={3}
            className="text-base rounded-xl"
          />
        </section>

        {/* ── Step 6: Category-specific field (just one) ── */}
        {category === 'sarees' && (
          <section className="space-y-2">
            <Label htmlFor="fabric" className="text-base font-semibold text-gray-800">
              Fabric Type
              <span className="text-xs text-gray-400 font-normal ml-2">optional</span>
            </Label>
            <Input
              id="fabric"
              value={fabric}
              onChange={(e) => setFabric(e.target.value)}
              placeholder="e.g., Silk, Cotton, Georgette"
              className="h-12 text-base rounded-xl"
            />
          </section>
        )}

        {category === 'jewelry' && (
          <section className="space-y-2">
            <Label htmlFor="material" className="text-base font-semibold text-gray-800">
              Material
              <span className="text-xs text-gray-400 font-normal ml-2">optional</span>
            </Label>
            <Input
              id="material"
              value={material}
              onChange={(e) => setMaterial(e.target.value)}
              placeholder="e.g., Panchaloha"
              className="h-12 text-base rounded-xl"
            />
          </section>
        )}

        {/* ── Step 7: Simple toggles ── */}
        <section className="bg-white rounded-2xl border border-gray-100 p-4 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="font-medium text-gray-800">Available (In Stock)</p>
              <p className="text-xs text-gray-400">Customers can see this product</p>
            </div>
            <Switch checked={inStock} onCheckedChange={setInStock} />
          </div>
          <div className="border-t border-gray-100" />
          <div className="flex items-center justify-between">
            <div>
              <p className="font-medium text-gray-800">Featured ⭐</p>
              <p className="text-xs text-gray-400">Show on homepage</p>
            </div>
            <Switch checked={featured} onCheckedChange={setFeatured} />
          </div>
        </section>

        {/* ── Big Save Button ── */}
        <Button
          type="submit"
          disabled={saving}
          className="w-full h-14 text-lg gap-3 bg-amber-700 hover:bg-amber-800 text-white rounded-xl shadow-lg"
        >
          {saving ? (
            <>
              <Loader2 className="w-6 h-6 animate-spin" />
              {isEdit ? 'Saving Changes...' : 'Adding Product...'}
            </>
          ) : (
            <>
              <Check className="w-6 h-6" />
              {isEdit ? 'Save Changes' : 'Add Product'}
            </>
          )}
        </Button>
      </form>
    </div>
  );
}
