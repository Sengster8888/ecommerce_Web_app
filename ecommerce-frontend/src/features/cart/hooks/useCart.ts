import { useCartContext, exchangeRate } from '../../../context/CartContext';

export { exchangeRate };

export const useCart = () => {
  return useCartContext();
};
