import React from 'react';
import { useNavigate } from 'react-router-dom';
import type { Product } from '../../features/products/types/product.types';
import { MobileAppBar } from '../../components/layout/MobileAppBar';
import { useWishlist } from '../../features/wishlist/context/WishlistContext';
import { useCart } from '../../features/cart/hooks/useCart';
import { resolveColor } from '../../utils/color.utils';

interface MobileProductDetailPageProps {
  product: Product;
  selectedColor?: string;
  setSelectedColor?: (color: string) => void;
  selectedSize?: string;
  setSelectedSize?: (size: string) => void;
  onAddToCart: () => void;
}

export const MobileProductDetailPage: React.FC<MobileProductDetailPageProps> = ({
  product,
  selectedColor,
  setSelectedColor,
  selectedSize,
  setSelectedSize,
  onAddToCart,
}) => {
  const navigate = useNavigate();
  const { toggleWishlist, isWishlisted } = useWishlist();
  const { totalCount } = useCart();

  const primaryImage = product.images?.find((img) => img.isPrimary)?.imageUrl || product.images?.[0]?.imageUrl || 'https://placehold.co/600x600?text=No+Image';

  return (
    <div className="bg-surface min-h-screen text-on-surface font-sans pb-28">
      <MobileAppBar
        title="Product Details"
        showBackButton
        rightAction={
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => navigate('/cart')}
              aria-label="Open Cart"
              className="relative w-10 h-10 flex items-center justify-center rounded-full text-on-surface hover:bg-surface-container-high active:scale-95 transition-all"
            >
              <span className="material-symbols-outlined text-[23px]">shopping_bag</span>
              {totalCount > 0 && (
                <span className="absolute top-1 right-0.5 min-w-[17px] h-[17px] px-1 rounded-full bg-secondary-container text-on-secondary text-[10px] leading-none flex items-center justify-center font-bold shadow-sm">
                  {totalCount}
                </span>
              )}
            </button>
            <button onClick={() => toggleWishlist(product.id)} className={`relative w-10 h-10 flex items-center justify-center rounded-full hover:bg-black/5 active:scale-95 transition-all ${isWishlisted(product.id) ? 'text-error' : 'text-outline hover:text-error'}`}>
              <span className="material-symbols-outlined text-[24px]" style={{ fontVariationSettings: isWishlisted(product.id) ? '"FILL" 1' : '"FILL" 0' }}>
                favorite
              </span>
              {!isWishlisted(product.id) && (
                <span className="absolute top-2 right-2 w-2 h-2 bg-error rounded-full border border-surface"></span>
              )}
            </button>
          </div>
        }
      />

      <main className="px-5 mt-2 pt-16">
        {/* Product Image Card */}
        <div className="relative w-full aspect-[4/3] bg-surface-container-lowest rounded-3xl overflow-visible mb-6 flex items-center justify-center shadow-sm">
          <img src={primaryImage} alt={product.name} className="w-3/4 h-3/4 object-contain drop-shadow-xl" />
          
          {/* Pagination dots */}
          {product.images && product.images.length > 1 && (
            <div className="absolute -bottom-5 left-1/2 -translate-x-1/2 flex items-center gap-1.5 bg-surface-container px-2.5 py-1 rounded-full shadow-sm z-10">
              {product.images.map((_, idx) => (
                <div key={idx} className={`${idx === 0 ? 'w-2 h-2 bg-primary' : 'w-1.5 h-1.5 bg-primary/30'} rounded-full`}></div>
              ))}
            </div>
          )}

          {/* Rating Badge */}
          <div className="absolute -bottom-4 right-3 flex items-center gap-1 bg-surface-container-high px-3 py-1.5 rounded-full shadow-md z-10">
            <span className="text-secondary text-[14px]">★</span>
            <span className="font-bold text-sm text-on-surface">{product.rating ? product.rating.toFixed(1) : '0.0'}</span>
            <span className="text-xs text-on-surface-variant">({product.reviewCount || 0})</span>
          </div>
        </div>

        {/* Title & Price */}
        <h2 className="text-2xl font-bold leading-tight mb-2 tracking-tight text-on-surface">{product.name}</h2>
        <div className="flex items-baseline gap-2 mb-4">
          <span className="text-primary font-bold text-2xl">$ {product.price}</span>
          {product.discountPercentage ? (
            <span className="text-on-surface-variant line-through text-sm">${(Number(product.price) / (1 - product.discountPercentage / 100)).toFixed(2)}</span>
          ) : null}
        </div>

        {/* Color Selector */}
        {product.colors && product.colors.length > 0 && setSelectedColor && (
          <div className="mb-4">
            <div className="flex items-center justify-between text-xs font-semibold mb-2">
              <span className="text-on-surface">Color</span>
              <span className="text-primary">
                {selectedColor ? resolveColor(selectedColor).displayName : 'Choose'}
              </span>
            </div>
            <div className="flex flex-wrap gap-2">
              {product.colors.map((color) => {
                const isSelected = selectedColor === color;
                const resolved = resolveColor(color);
                return (
                  <button
                    key={color}
                    type="button"
                    onClick={() => setSelectedColor(color)}
                    className={`flex items-center gap-2 px-3 py-1.5 rounded-xl text-xs font-medium border transition-all ${
                      isSelected
                        ? 'bg-primary/10 border-primary text-primary font-bold'
                        : 'border-outline-variant text-on-surface hover:border-outline'
                    }`}
                  >
                    <span
                      className="w-3.5 h-3.5 rounded-full border border-black/15 shrink-0"
                      style={{ backgroundColor: resolved.hexCode }}
                    />
                    <span>{resolved.displayName}</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Size Selector */}
        {product.sizes && product.sizes.length > 0 && setSelectedSize && (
          <div className="mb-4">
            <div className="flex items-center justify-between text-xs font-semibold mb-2">
              <span className="text-on-surface">Size</span>
              <span className="text-primary">{selectedSize || 'Choose'}</span>
            </div>
            <div className="flex flex-wrap gap-2">
              {product.sizes.map((size) => {
                const isSelected = selectedSize === size;
                return (
                  <button
                    key={size}
                    type="button"
                    onClick={() => setSelectedSize(size)}
                    className={`min-w-[38px] px-3 py-1.5 rounded-xl text-xs font-medium border text-center transition-all ${
                      isSelected
                        ? 'bg-primary/10 border-primary text-primary font-bold'
                        : 'border-outline-variant text-on-surface hover:border-outline'
                    }`}
                  >
                    {size}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Description */}
        <p className="text-on-surface-variant text-sm leading-relaxed mb-6">
          {product.description}
        </p>

        {/* Feature Cards */}
        <div className="grid grid-cols-3 gap-3 mb-8">
          <div className="bg-surface-container rounded-2xl p-3 flex flex-col items-center justify-center shadow-[0_2px_10px_rgba(0,0,0,0.03)] border border-outline-variant">
            <div className="w-10 h-10 rounded-full border border-outline-variant flex items-center justify-center mb-2 text-primary">
              <span className="material-symbols-outlined text-[20px]">local_shipping</span>
            </div>
            <span className="font-bold text-xs text-on-surface mb-0.5 text-center">Delivery</span>
            <span className="text-[10px] text-on-surface-variant text-center leading-tight">Free Standard<br/>Shipping</span>
          </div>
          <div className="bg-surface-container rounded-2xl p-3 flex flex-col items-center justify-center shadow-[0_2px_10px_rgba(0,0,0,0.03)] border border-outline-variant">
            <div className="w-10 h-10 rounded-full border border-outline-variant flex items-center justify-center mb-2 text-primary">
              <span className="material-symbols-outlined text-[20px]">workspace_premium</span>
            </div>
            <span className="font-bold text-xs text-on-surface mb-0.5 text-center">Warranty</span>
            <span className="text-[10px] text-on-surface-variant text-center leading-tight">1 Year<br/>Coverage</span>
          </div>
          <div className="bg-surface-container rounded-2xl p-3 flex flex-col items-center justify-center shadow-[0_2px_10px_rgba(0,0,0,0.03)] border border-outline-variant">
            <div className="w-10 h-10 rounded-full border border-outline-variant flex items-center justify-center mb-2 text-primary">
              <span className="material-symbols-outlined text-[20px]">inventory_2</span>
            </div>
            <span className="font-bold text-xs text-on-surface mb-0.5 text-center">In Stock</span>
            <span className="text-[10px] text-on-surface-variant text-center leading-tight">{product.stock || 0} Units<br/>Available</span>
          </div>
        </div>
      </main>

      {/* Bottom Fixed Action Bar */}
      <div className="fixed bottom-0 w-full bg-surface pb-safe pt-2 px-5 shadow-[0_-10px_30px_rgba(0,0,0,0.03)] z-50">
        <div className="flex items-center gap-3 mb-4">
          <button
            onClick={() => {
              onAddToCart();
              navigate('/checkout');
            }}
            className="flex-1 bg-secondary-container hover:bg-secondary text-on-secondary-container hover:text-white h-14 rounded-2xl flex items-center justify-center gap-2 font-semibold text-lg transition-colors active:scale-95 shadow-md"
          >
            <span className="material-symbols-outlined">shopping_bag</span>
            Buy Now
          </button>
          <button onClick={onAddToCart} className="w-14 h-14 bg-primary hover:bg-primary/90 text-on-primary rounded-2xl flex items-center justify-center transition-colors active:scale-95 shadow-md">
            <span className="material-symbols-outlined">shopping_cart</span>
          </button>
        </div>
      </div>
    </div>
  );
};
